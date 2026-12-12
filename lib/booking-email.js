import {randomUUID} from 'node:crypto';
export const statusEvent={awaiting_deposit:'deposit',confirmed:'confirmed',rejected:'rejected',cancelled:'cancelled'};
const templates={
 business_request:['Νέο αίτημα / New request','Νέο αίτημα κράτησης. Ελέγξτε το διαχειριστικό.','New booking request. Review it in the admin panel.'],
 customer_request:['Παραλαβή αιτήματος / Request received','Λάβαμε το αίτημά σας. Θα σας απαντήσουμε σε 1–2 ώρες με επιβεβαίωση διαθεσιμότητας και οδηγίες προκαταβολής. Δεν αποτελεί επιβεβαίωση κράτησης.','We received your request. We will reply within 1–2 hours with availability confirmation and deposit instructions. This is not a confirmed booking.'],
 deposit:['Προκαταβολή / Deposit request','Για να προχωρήσει η κράτηση, καταβάλετε την προκαταβολή σύμφωνα με τις οδηγίες που θα σας δοθούν από την επιχείρηση. Η κράτηση δεν έχει οριστικοποιηθεί.','To proceed, pay the deposit following the payment instructions provided by the business. Your reservation is not yet confirmed.'],
 confirmed:['Επιβεβαίωση / Booking confirmed','Η κράτησή σας επιβεβαιώθηκε.','Your booking is confirmed.'],
 rejected:['Μη αποδοχή / Request declined','Δυστυχώς δεν μπορούμε να εξυπηρετήσουμε το αίτημά σας.','Unfortunately we cannot accommodate your request.'],
 cancelled:['Ακύρωση / Booking cancelled','Η κράτησή σας ακυρώθηκε.','Your booking has been cancelled.']
};
const localized={
 el:{customer_request:['Παραλαβή αιτήματος','Λάβαμε το αίτημά σας. Θα επικοινωνήσουμε μαζί σας για τη διαθεσιμότητα. Δεν αποτελεί επιβεβαίωση κράτησης.'],deposit:['Προκαταβολή','Για την οριστικοποίηση απαιτείται προκαταβολή ίση με την αξία της πρώτης ημέρας πριν από εκπτώσεις. Η επιχείρηση θα σας στείλει χωριστά τις οδηγίες πληρωμής.'],confirmed:['Επιβεβαίωση κράτησης','Η κράτησή σας επιβεβαιώθηκε.'],rejected:['Μη αποδοχή αιτήματος','Δυστυχώς δεν μπορούμε να εξυπηρετήσουμε το αίτημά σας.'],cancelled:['Ακύρωση κράτησης','Η κράτησή σας ακυρώθηκε.'],labels:['Κωδικός','Παραλαβή','Επιστροφή','Σύνολο','Προκαταβολή','Ανεξόφλητο υπόλοιπο'],cancel:'Η προκαταβολή επιστρέφεται για ακύρωση τουλάχιστον 7 ημέρες πριν την παραλαβή. Για μεταγενέστερη ακύρωση δεν επιστρέφεται.',locale:'el-GR'},
 en:{customer_request:['Request received','We received your request. We will contact you about availability. This is not a confirmed booking.'],deposit:['Deposit request','A deposit equal to the first day’s rental rate before discounts is required. We will send payment instructions separately.'],confirmed:['Booking confirmed','Your booking is confirmed.'],rejected:['Request declined','Unfortunately we cannot accommodate your request.'],cancelled:['Booking cancelled','Your booking has been cancelled.'],labels:['Reference','Pickup','Return','Total','Deposit','Outstanding balance'],cancel:'The deposit is refundable for cancellations at least 7 days before pickup. For later cancellations it is non-refundable.',locale:'en-GB'},
 it:{customer_request:['Richiesta ricevuta','Abbiamo ricevuto la tua richiesta. Ti contatteremo per verificare la disponibilità. Non si tratta di una prenotazione confermata.'],deposit:['Richiesta di acconto','Per confermare la prenotazione è necessario un acconto pari alla tariffa del primo giorno, prima degli sconti. Ti invieremo separatamente le istruzioni di pagamento.'],confirmed:['Prenotazione confermata','La tua prenotazione è confermata.'],rejected:['Richiesta non accolta','Purtroppo non possiamo soddisfare la tua richiesta.'],cancelled:['Prenotazione annullata','La tua prenotazione è stata annullata.'],labels:['Riferimento','Ritiro','Riconsegna','Totale','Acconto','Saldo residuo'],cancel:'L’acconto è rimborsabile in caso di annullamento almeno 7 giorni prima del ritiro. Per annullamenti successivi non è rimborsabile.',locale:'it-IT'},
 fr:{customer_request:['Demande reçue','Nous avons reçu votre demande. Nous vous contacterons au sujet de la disponibilité. Il ne s’agit pas d’une réservation confirmée.'],deposit:['Demande d’acompte','Un acompte égal au tarif du premier jour avant remise est nécessaire pour confirmer la réservation. Nous vous enverrons séparément les instructions de paiement.'],confirmed:['Réservation confirmée','Votre réservation est confirmée.'],rejected:['Demande refusée','Nous ne pouvons malheureusement pas donner suite à votre demande.'],cancelled:['Réservation annulée','Votre réservation a été annulée.'],labels:['Référence','Prise en charge','Retour','Total','Acompte','Solde restant'],cancel:'L’acompte est remboursable en cas d’annulation au moins 7 jours avant la prise en charge. Passé ce délai, il n’est pas remboursable.',locale:'fr-FR'}
};
export function renderCustomerEmail(b,event){
 const l=localized[b.customer_language]||localized.en;
 const [subject,message]=l[event];
 const date=v=>new Intl.DateTimeFormat(l.locale,{timeZone:'Europe/Athens',dateStyle:'short',timeStyle:'short'}).format(new Date(v));
 const money=v=>new Intl.NumberFormat(l.locale,{style:'currency',currency:'EUR'}).format(Number(v));
 const values=[b.booking_reference,date(b.pickup_datetime),date(b.return_datetime),money(b.total_price),money(b.deposit_amount),money(Number(b.total_price)-Number(b.deposit_received||0))];
 return {subject,text:['TEST ONLY — Syra Rent',message,...l.labels.map((x,i)=>x+': '+values[i]),...(['deposit','confirmed'].includes(event)?[l.cancel]:[])].join('\n\n')};
}
export async function getBooking(db,filter){const r=await db(`bookings?${filter}&select=id,booking_reference,status,pickup_datetime,return_datetime,total_price,deposit_amount,deposit_received,customer_language&limit=1`);if(!r.ok)throw Error('Booking lookup failed');return (await r.json())[0];}
export async function sendBookingEmail(db,b,event,{retry=false}={}){
 if(!templates[event]||!b)throw Error('Invalid email event');
 const key=`${b.id}/${event}/${retry?randomUUID():'auto'}`;
 const insert=await db('booking_email_log',{method:'POST',headers:{Prefer:'return=representation,resolution=ignore-duplicates'},body:JSON.stringify({booking_id:b.id,event,event_key:key})});
 if(!insert.ok)throw Error('Email log unavailable');const [entry]=await insert.json();if(!entry){const r=await db(`booking_email_log?event_key=eq.${encodeURIComponent(key)}&select=status`);return {status:r.ok?((await r.json())[0]?.status||'unknown'):'unknown'};}
 let status='failed',provider_id=null,error=null;
 try{
  // Deliberately test-only: no real recipient, real payment link or customer PII.
  if(!process.env.RESEND_API_KEY||!process.env.RESEND_TEST_TO)throw Error('Missing test email configuration');
  const [subject,el,en]=templates[event];
  const date=v=>new Intl.DateTimeFormat('el-GR',{timeZone:'Europe/Athens',dateStyle:'short',timeStyle:'short'}).format(new Date(v));
  const money=v=>Number(v).toFixed(2)+' EUR';
  const details=['Κωδικός / Reference: '+b.booking_reference,'Παραλαβή / Pickup: '+date(b.pickup_datetime),'Επιστροφή / Return: '+date(b.return_datetime),'Σύνολο / Total: '+money(b.total_price),'Προκαταβολή / Deposit: '+money(b.deposit_amount),'Υπόλοιπο / Balance: '+money(Number(b.total_price)-Number(b.deposit_received||0))];
  if(['deposit','confirmed'].includes(event))details.push('Δωρεάν ακύρωση έως 7 ημέρες πριν την παραλαβή. Εντός 7 ημερών η προκαταβολή δεν επιστρέφεται. / Free cancellation up to 7 days before pickup. Within 7 days the deposit is non-refundable.');
  if(event==='business_request')details.push('Διαχείριση: https://syrarent.vercel.app/admin/calendar.html?tab=requests');
  const content=event==='business_request'?{subject,text:['ΔΟΚΙΜΗ / TEST ONLY — Business notification',el,en,...details].join('\n\n')}:renderCustomerEmail(b,event);
  status='unknown';
  const r=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(8000),headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':`syrarent/${entry.id}`},body:JSON.stringify({from:'Syra Rent Test <onboarding@resend.dev>',to:[process.env.RESEND_TEST_TO],subject:'[TEST] Syra Rent — '+content.subject,text:content.text})});
  if(r.ok){status='accepted';provider_id=(await r.json().catch(()=>({}))).id||null;}else{status=r.status>=500?'unknown':'failed';error='Resend HTTP '+r.status;}
 }catch(e){error=status==='unknown'?'Network/timeout: check Resend before retrying':e.message;}
 const update=await db(`booking_email_log?id=eq.${entry.id}`,{method:'PATCH',body:JSON.stringify({status,provider_id,error})});
 if(!update.ok)return {status:'unknown'};
 return {status};
}
