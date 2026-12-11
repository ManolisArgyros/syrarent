import {randomUUID} from 'node:crypto';
export const statusEvent={awaiting_deposit:'deposit',confirmed:'confirmed',rejected:'rejected',cancelled:'cancelled'};
const templates={
 business_request:['Νέο αίτημα / New request','Νέο αίτημα κράτησης. Ελέγξτε το διαχειριστικό.','New booking request. Review it in the admin panel.'],
 customer_request:['Παραλαβή αιτήματος / Request received','Λάβαμε το αίτημά σας. Θα σας απαντήσουμε σε 1–2 ώρες με επιβεβαίωση διαθεσιμότητας και σύνδεσμο προκαταβολής. Δεν αποτελεί επιβεβαίωση κράτησης.','We received your request. We will reply within 1–2 hours with availability confirmation and a deposit link. This is not a confirmed booking.'],
 deposit:['Προκαταβολή / Deposit request','Για να προχωρήσει η κράτηση, καταβάλετε την προκαταβολή μέσω του τραπεζικού συνδέσμου. Η κράτηση δεν έχει οριστικοποιηθεί.','To proceed, pay the deposit using the bank payment link. Your reservation is not yet confirmed.'],
 confirmed:['Επιβεβαίωση / Booking confirmed','Η κράτησή σας επιβεβαιώθηκε.','Your booking is confirmed.'],
 rejected:['Μη αποδοχή / Request declined','Δυστυχώς δεν μπορούμε να εξυπηρετήσουμε το αίτημά σας.','Unfortunately we cannot accommodate your request.'],
 cancelled:['Ακύρωση / Booking cancelled','Η κράτησή σας ακυρώθηκε.','Your booking has been cancelled.']
};
export function validLink(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!!u.hostname&&s.length<=2000;}catch{return false;}}
export async function getBooking(db,filter){const r=await db(`bookings?${filter}&select=id,booking_reference,status,pickup_datetime,return_datetime,total_price,deposit_amount,deposit_received,payment_link&limit=1`);if(!r.ok)throw Error('Booking lookup failed');return (await r.json())[0];}
export async function sendBookingEmail(db,b,event,{retry=false}={}){
 if(!templates[event]||!b)throw Error('Invalid email event');
 const key=`${b.id}/${event}/${retry?randomUUID():'auto'}`;
 const insert=await db('booking_email_log',{method:'POST',headers:{Prefer:'return=representation,resolution=ignore-duplicates'},body:JSON.stringify({booking_id:b.id,event,event_key:key})});
 if(!insert.ok)throw Error('Email log unavailable');const [entry]=await insert.json();if(!entry){const r=await db(`booking_email_log?event_key=eq.${encodeURIComponent(key)}&select=status`);return {status:r.ok?((await r.json())[0]?.status||'unknown'):'unknown'};}
 let status='failed',provider_id=null,error=null;
 try{
  // Deliberately test-only: no real recipient, real payment link or customer PII.
  if(!process.env.RESEND_API_KEY||!process.env.RESEND_TEST_TO)throw Error('Missing test email configuration');
  if(event==='deposit'&&!validLink(b.payment_link))throw Error('Missing valid bank payment link');
  const [subject,el,en]=templates[event];
  const date=v=>new Intl.DateTimeFormat('el-GR',{timeZone:'Europe/Athens',dateStyle:'short',timeStyle:'short'}).format(new Date(v));
  const money=v=>Number(v).toFixed(2)+' EUR';
  const details=['Κωδικός / Reference: '+b.booking_reference,'Παραλαβή / Pickup: '+date(b.pickup_datetime),'Επιστροφή / Return: '+date(b.return_datetime),'Σύνολο / Total: '+money(b.total_price),'Προκαταβολή / Deposit: '+money(b.deposit_amount),'Υπόλοιπο / Balance: '+money(Number(b.total_price)-Number(b.deposit_received||0))];
  if(event==='deposit')details.push('Τραπεζικός σύνδεσμος / Bank link: [TEST — πραγματικός σύνδεσμος δεν αποστέλλεται]');
  if(['deposit','confirmed'].includes(event))details.push('Δωρεάν ακύρωση έως 7 ημέρες πριν την παραλαβή. Εντός 7 ημερών η προκαταβολή δεν επιστρέφεται. / Free cancellation up to 7 days before pickup. Within 7 days the deposit is non-refundable.');
  if(event==='business_request')details.push('Διαχείριση: https://syrarent.vercel.app/admin/calendar.html?tab=requests');
  status='unknown';
  const r=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(8000),headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':`syrarent/${entry.id}`},body:JSON.stringify({from:'Syra Rent Test <onboarding@resend.dev>',to:[process.env.RESEND_TEST_TO],subject:'[TEST] Syra Rent — '+subject,text:['ΔΟΚΙΜΗ / TEST ONLY — '+(event==='business_request'?'Business notification':'Customer notification'),el,en,...details].join('\n\n')})});
  if(r.ok){status='accepted';provider_id=(await r.json().catch(()=>({}))).id||null;}else{status=r.status>=500?'unknown':'failed';error='Resend HTTP '+r.status;}
 }catch(e){error=status==='unknown'?'Network/timeout: check Resend before retrying':e.message;}
 const update=await db(`booking_email_log?id=eq.${entry.id}`,{method:'PATCH',body:JSON.stringify({status,provider_id,error})});
 if(!update.ok)return {status:'unknown'};
 return {status};
}
