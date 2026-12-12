import {revenueReport,revenueColumns} from '../lib/revenue.js';
import {bookingsWorkbook} from '../lib/backup-files.js';
import {getBooking,sendBookingEmail,statusEvent} from '../lib/booking-email.js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 const fail=(n,error)=>res.status(n).json({error});
 if(!['GET','POST'].includes(req.method))return fail(405,'Μη επιτρεπτή μέθοδος');
 const url=process.env.SUPABASE_URL, secret=process.env.SUPABASE_SECRET_KEY, pub=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!secret||!pub)return fail(500,'Λείπει η ρύθμιση του server');
 try{
 if(req.method==='POST'&&(req.headers.origin!==`https://${req.headers.host}`||!String(req.headers['content-type']).startsWith('application/json')))return fail(403,'Μη επιτρεπτό αίτημα');
 const cookie=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-admin_session='));
 if(!cookie)return fail(401,'Απαιτείται σύνδεση');
 const auth=await fetch(`${url}/auth/v1/user`,{headers:{apikey:pub,Authorization:`Bearer ${decodeURIComponent(cookie.slice('__Host-admin_session='.length))}`}});
 if(!auth.ok)return fail(401,'Η σύνδεση έληξε');
 const user=await auth.json();
 const db=(path,opt={})=>fetch(`${url}/rest/v1/${path}`,{...opt,headers:{apikey:secret,'Content-Type':'application/json',Accept:'application/json',...opt.headers}});
 const check=await db(`admin_users?user_id=eq.${encodeURIComponent(user.id)}&active=eq.true&role=eq.admin&select=role`);
 if(!check.ok)return fail(502,'Αδυναμία ελέγχου δικαιωμάτων');
 if(!(await check.json()).length)return fail(403,'Δεν επιτρέπεται η πρόσβαση');
 if(req.method==='GET'){
 if(req.query?.revenue){
 const year=req.query.revenue,month=req.query.revenue_month||'';
 if(typeof year!=='string'||!/^20\d{2}$/.test(year)||typeof month!=='string'||(month&&!/^(0[1-9]|1[0-2])$/.test(month)))return fail(400,'Μη έγκυρη περίοδος');
 const vr=await db('vehicles?select=id,registration_number,status&order=id');if(!vr.ok)return fail(502,'Αδυναμία ανάγνωσης στόλου');const vehicles=await vr.json();if(vehicles.length>=1000)return fail(409,'Υπέρβαση ορίου στόλου');
 const bookings=[];for(let offset=0;;offset+=500){const rr=await db(`bookings?select=id,vehicle_id,status,payment_status,pickup_datetime,total_price,deposit_received,balance_paid,deposit_date,deposit_method,balance_date,balance_method&order=id&limit=500&offset=${offset}`);if(!rr.ok)return fail(502,'Αδυναμία ανάγνωσης οικονομικών στοιχείων — ελέγξτε το SQL');const batch=await rr.json();bookings.push(...batch);if(batch.length<500)break;if(bookings.length>=20000)return fail(409,'Υπέρβαση ορίου αναφοράς');}
 const report=revenueReport(bookings,vehicles,year,month);
 if(req.query.format==='xlsx'){const extra=[{month:'Όλες οι περίοδοι',plate:'Χωρίς ημερομηνία πληρωμής',received:report.undated},{month:'Όλες οι περίοδοι',plate:'Επιστραφείσες: εξαιρούνται',received:report.refunded}];const file=bookingsWorkbook([...report.rows,...extra],revenueColumns,'Έσοδα');res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition',`attachment; filename="SyraRent_Revenue_${year}${month?'-'+month:''}.xlsx"`);return res.status(200).send(file);}
 return res.json(report);
 }

 if(req.query?.email_history){const id=Number(req.query.email_history);if(!Number.isSafeInteger(id)||id<1)return fail(400,'Μη έγκυρη κράτηση');const r=await db(`booking_email_log?booking_id=eq.${id}&select=id,event,status,error,provider_id,created_at&order=created_at.desc&limit=100`);if(!r.ok)return fail(502,'Αδυναμία ανάγνωσης ιστορικού email');return res.json({history:await r.json()});}
 const month=req.query?.month;
 if(typeof month!=='string'||!/^20\d\d-(0[1-9]|1[0-2])$/.test(month))return fail(400,'Μη έγκυρος μήνας');
 const [y,m]=month.split('-').map(Number), next=new Date(Date.UTC(y,m,1)).toISOString().slice(0,10);
 // Broad UTC bounds; browser filters calendar cells in Athens time.
 const lo=new Date(Date.UTC(y,m-1,1)-86400000).toISOString(), hi=new Date(Date.parse(next)+86400000).toISOString();
 const paths=[`bookings?select=*,customers(first_name,last_name,email,phone,country,license_type)&pickup_datetime=lt.${hi}&return_datetime=gt.${lo}&order=pickup_datetime`, 'vehicles?select=id,registration_number,brand,model,status,category_id,fleet_colour,vehicle_categories!inner(vehicle_type,active)&vehicle_categories.vehicle_type=eq.scooter&vehicle_categories.active=eq.true&status=eq.active&order=registration_number','vehicle_categories?select=id,name&active=eq.true&vehicle_type=eq.scooter','locations?select=id,name&active=eq.true&order=id','scooter_rates?select=start_date,end_date,daily_rate&order=start_date'];
 const results=await Promise.all(paths.map(p=>db(p)));
 if(results.some(r=>!r.ok))return fail(502,'Αδυναμία ανάγνωσης βάσης — ελέγξτε το SQL migration');
 const [bookings,vehicles,categories,locations,pricing]=await Promise.all(results.map(r=>r.json()));
 if(bookings.length>=1000)return fail(409,'Πάρα πολλές κρατήσεις για αυτή την προβολή');
 // Fetch all bookings independently of the selected calendar month.
 if(req.query.format==='calendar-xlsx'){
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Athens',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 const count=new Date(Date.UTC(y,m,0)).getUTCDate(), days=Array.from({length:count},(_,i)=>`${month}-${String(i+1).padStart(2,'0')}`);
 const normalized=bookings.map(b=>({...b,a:fmt.format(new Date(b.pickup_datetime)),z:fmt.format(new Date(b.return_datetime))}));
 const active=b=>['confirmed','active'].includes(b.status), overlap=(b,d)=>b.a<new Date(Date.parse(d+'T00:00Z')+86400000).toISOString().slice(0,10)+' 00:00:00'&&b.z>d+' 00:00:00';
 const rows=[{plate:'Αιτήματα',cells:days.map(d=>normalized.filter(b=>['pending','awaiting_deposit'].includes(b.status)&&overlap(b,d)).length)},...vehicles.map(v=>({plate:v.registration_number,cells:days.map(d=>normalized.some(b=>active(b)&&b.vehicle_id===v.id&&overlap(b,d))?'Δεσμευμένο':v.status==='active'?'Ελεύθερο':'Μη ενεργό')})),{plate:'Ελεύθερα όλη μέρα',cells:days.map(d=>vehicles.filter(v=>v.status==='active'&&!normalized.some(b=>active(b)&&b.vehicle_id===v.id&&overlap(b,d))).length)}];
 const columns=[['Πινακίδα',r=>r.plate,25],...days.map((d,i)=>[d.split('-').reverse().join('/'),r=>r.cells[i],17])];
 const file=bookingsWorkbook(rows,columns,'Ημερολόγιο');res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition',`attachment; filename="SyraRent_Calendar_${month}.xlsx"`);return res.status(200).send(file);
 }
 const allBookings=[];
 for(let offset=0;;offset+=500){
   const r=await db(`bookings?select=*,customers(first_name,last_name,email,phone,country,license_type)&order=id&limit=500&offset=${offset}`);
   if(!r.ok)return fail(502,'Αδυναμία ανάγνωσης λίστας κρατήσεων');
   const batch=await r.json();
   allBookings.push(...batch);
   if(batch.length<500)break;
   if(allBookings.length>=20000)return fail(409,'Η λίστα υπερβαίνει το όριο προβολής· απαιτείται σελιδοποίηση.');
 }
 return res.json({bookings,allBookings,vehicles,categories,locations,pricing});
 }
 const p=req.body;
 if(p?.action==='email_retry'){
 if(!Number.isSafeInteger(p.id)||p.id<1||!['business_request','customer_request','deposit','confirmed','rejected','cancelled'].includes(p.event))return fail(400,'Μη έγκυρη επιλογή email');
 const b=await getBooking(db,`id=eq.${p.id}`);if(!b)return fail(404,'Δεν βρέθηκε κράτηση');
 if(['business_request','customer_request'].includes(p.event)?b.status!=='pending':statusEvent[b.status]!==p.event)return fail(409,'Η κατάσταση κράτησης δεν επιτρέπει αυτό το email');
 return res.json(await sendBookingEmail(db,b,p.event,{retry:true}));
 }
 if(p?.action==='rates'){
 const rates=p.rates;
 if(!Array.isArray(rates)||!rates.length||rates.length>100||rates.some(x=>!/^\d{4}-\d{2}-\d{2}$/.test(x.start_date)||!/^\d{4}-\d{2}-\d{2}$/.test(x.end_date)||x.start_date>x.end_date||typeof x.daily_rate!=='number'||!Number.isFinite(x.daily_rate)||x.daily_rate<0||x.daily_rate>99999))return fail(400,'Μη έγκυρες τιμές');
 const r=await db('rpc/admin_replace_rates',{method:'POST',body:JSON.stringify({p:rates,actor:user.id})});
 return r.ok?res.json({success:true}):fail(400,'Αποτυχία: ελέγξτε επικαλύψεις περιόδων');
 }
 if(p?.promo_code && p.promo_code!=='SYRA2027')return fail(400,'Μη έγκυρος κωδικός');
 if(!p||typeof p!=='object'||Array.isArray(p))return fail(400,'Μη έγκυρα στοιχεία');
 const fields=['first_name','last_name','email','phone','country','license_type','notes'];
 for(const k of fields){if(typeof p[k]!=='string'||p[k].length>(k==='notes'?4000:255))return fail(400,'Μη έγκυρο πεδίο: '+k);}
 if(!p.first_name.trim()||!p.last_name.trim()||!/^\S+@\S+\.\S+$/.test(p.email))return fail(400,'Συμπληρώστε όνομα και έγκυρο email');
 for(const k of ['id','vehicle_id','requested_category_id','pickup_location_id','return_location_id'])if(!(p[k]===null&&['id','vehicle_id'].includes(k))&&(!Number.isSafeInteger(p[k])||p[k]<1))return fail(400,'Μη έγκυρη επιλογή');
 for(const k of ['total_price','delivery_fee','deposit_amount','deposit_received','balance_paid'])if(typeof p[k]!=='number'||!Number.isFinite(p[k])||p[k]<0||p[k]>999999)return fail(400,'Μη έγκυρο ποσό');
 if(!['pending','awaiting_deposit','confirmed','active','completed','cancelled','rejected'].includes(p.status)||!Number.isFinite(Date.parse(p.pickup_datetime))||!Number.isFinite(Date.parse(p.return_datetime))||Date.parse(p.return_datetime)<=Date.parse(p.pickup_datetime))return fail(400,'Μη έγκυρες ημερομηνίες ή κατάσταση');
 for(const k of ['deposit','balance']){if(!['','bank','cash','card'].includes(p[k+'_method'])||typeof p[k+'_date']!=='string'||(p[k+'_date']&&!/^\d{4}-\d{2}-\d{2}$/.test(p[k+'_date'])))return fail(400,'Μη έγκυρα στοιχεία πληρωμής');}
 if(p.balance_paid>p.deposit_received||p.deposit_received>p.total_price)return fail(400,'Οι πληρωμές υπερβαίνουν το σύνολο ή δεν συμφωνούν.');
 const previous=p.id?await getBooking(db,`id=eq.${p.id}`):null;
 const r=await db('rpc/admin_save_booking_finance',{method:'POST',body:JSON.stringify({p,actor:user.id})});
 if(!r.ok){const e=await r.json().catch(()=>({})); return fail(e.code==='23P01'?409:400,e.code==='23P01'?'Το μηχανάκι έχει ήδη επιβεβαιωμένη κράτηση σε αυτό το διάστημα.':e.message==='VEHICLE_INACTIVE'?'Το μηχανάκι δεν είναι ενεργό. Επιλέξτε άλλο.':e.message==='Deposit method and date required'?'Συμπληρώστε τρόπο και ημερομηνία προκαταβολής.':e.message==='Balance method and date required'?'Συμπληρώστε τρόπο και ημερομηνία εξόφλησης.':'Η αποθήκευση απέτυχε. Ελέγξτε όχημα, ποσά και ημερομηνίες.');}
 const id=await r.json();let email_status=null;
 if(statusEvent[p.status]&&previous?.status!==p.status){try{const b=await getBooking(db,`id=eq.${id}`);if(b?.status===p.status)email_status=(await sendBookingEmail(db,b,statusEvent[p.status])).status;}catch{email_status='unknown';}}
 return res.json({id,email_status});
 }catch{return fail(500,'Σφάλμα επικοινωνίας');}
}
