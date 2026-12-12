import {bookingsWorkbook,zipFiles} from '../lib/backup-files.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const limit=4*1024*1024;
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store, max-age=0');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 const fail=(n,error)=>res.status(n).json({error});
 if(req.method!=='POST'){res.setHeader('Allow','POST');return fail(405,'Μη επιτρεπτή μέθοδος.');}
 if(req.headers.origin!==`https://${req.headers.host}`||!/^application\/json(?:;|$)/i.test(String(req.headers['content-type']||'')))return fail(403,'Μη επιτρεπτό αίτημα.');
 const url=process.env.SUPABASE_URL,pub=process.env.SUPABASE_PUBLISHABLE_KEY,key=process.env.SUPABASE_SECRET_KEY;
 if(!url||!pub||!key)return fail(503,'Η υπηρεσία δεν είναι διαθέσιμη.');
 const p=req.body;
 if(p?.month!==undefined&&(p.kind!=='excel'||!Number.isInteger(p.year)||typeof p.month!=='string'||! /^(0[1-9]|1[0-2])$/.test(p.month)))return fail(400,'Μη έγκυρος μήνας.');
 const reset=p?.kind==='reset';
 const enabled=process.env.STAGING_ALLOW_RESET==='true'&&req.headers.host==='syrarent.vercel.app';
 if(reset&&(!enabled||p.confirmation!=='ΔΙΑΓΡΑΦΗ'))return fail(403,'Ο καθαρισμός δεν επιτρέπεται.');
 if(!reset&&(!p||!['excel','business'].includes(p.kind)||!(p.year===null||(Number.isInteger(p.year)&&p.year>=2000&&p.year<=2100))||(p.kind==='business'&&p.year!==null)))return fail(400,'Μη έγκυρη επιλογή.');
 try{
 const cookie=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-admin_session='));
 if(!cookie)return fail(401,'Απαιτείται σύνδεση.');
 let token;try{token=decodeURIComponent(cookie.slice('__Host-admin_session='.length));}catch{return fail(401,'Μη έγκυρη σύνδεση.');}
 const ar=await fetch(url+'/auth/v1/user',{headers:{apikey:pub,Authorization:'Bearer '+token},signal:AbortSignal.timeout(8000)});
 if(!ar.ok)return fail(401,'Η σύνδεση έληξε.');
 const actor=await ar.json();if(!uuid.test(String(actor.id)))return fail(401,'Μη έγκυρη σύνδεση.');
 const db=(path,opt={})=>fetch(url+'/rest/v1/'+path,{...opt,headers:{apikey:key,'Content-Type':'application/json',Accept:'application/json'},signal:AbortSignal.timeout(20000)});
 const access=await db(`admin_users?user_id=eq.${actor.id}&active=eq.true&role=eq.admin&select=user_id`);
 if(!access.ok)return fail(502,'Αδυναμία ελέγχου πρόσβασης.');
 if(!(await access.json()).length)return fail(403,'Δεν επιτρέπεται η πρόσβαση.');
 if(reset){const sup=await db(`admin_users?user_id=eq.${actor.id}&active=eq.true&role=eq.admin&is_superadmin=eq.true&select=user_id`);if(!sup.ok||!(await sup.json()).length)return fail(403,'Μόνο ο υπερδιαχειριστής.');const rr=await db('rpc/admin_reset_test_data',{method:'POST',body:JSON.stringify({p_actor:actor.id,p_confirmation:p.confirmation})});if(!rr.ok)return fail(409,'Ο καθαρισμός απέτυχε. Δεν ολοκληρώθηκε η συναλλαγή.');return res.json({success:true,deleted:await rr.json()});}
 const r=await db('rpc/admin_export_backup',{method:'POST',body:JSON.stringify({p_kind:p.kind,p_year:p.year,p_actor:actor.id})});
 if(!r.ok)return fail(502,'Η δημιουργία αντιγράφου απέτυχε. Ελέγξτε το SQL migration.');
 const raw=await r.text();const result=JSON.parse(raw);
 const stamp=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Athens',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(result.created_at)).replace(' ','_').replaceAll(':','-');
 let file,name,mime;
 if(p.kind==='excel'){
   const localMonth=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Athens',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
   let rows=result.rows;if(p.month){const start=`${p.year}-${p.month}-01 00:00:00`,end=new Date(Date.UTC(p.year,Number(p.month),1)).toISOString().slice(0,10)+' 00:00:00';rows=rows.filter(b=>localMonth.format(new Date(b.pickup_datetime))<end&&localMonth.format(new Date(b.return_datetime))>start);}
   file=bookingsWorkbook(rows);name=`SyraRent_Bookings_${p.year??'ALL'}${p.month?'-'+p.month:''}_${stamp}.xlsx`;mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
 }else{
   if(result.format!=='syrarent-business-data-v1'||!result.tables)throw Error('Invalid snapshot');
   file=zipFiles({'business-data.json':raw,'README.txt':'Syra Rent — Επιχειρησιακό αντίγραφο δεδομένων\n\nΠεριέχει 12 πίνακες επιχειρησιακών δεδομένων, μαζί με πληροφορίες στηλών και περιορισμών. Δεν είναι pg_dump και δεν επαναφέρει αυτόνομα τη δομή της βάσης. Δεν περιλαμβάνει Supabase Auth, λογαριασμούς διαχειριστών, συνεδρίες, προσωρινούς μηχανισμούς προστασίας, μυστικά Vercel ή αρχεία Storage.\nΓια επαναφορά χρειάζονται το συμβατό σχήμα, αντιστοίχιση χρηστών Auth, έλεγχος ξένων κλειδιών και ακολουθιών, και δοκιμή σε ξεχωριστή βάση.\nΠεριέχει προσωπικά δεδομένα. Φυλάξτε το σε προστατευμένο χώρο.\n'});
   name=`SyraRent_Business_Data_${stamp}.zip`;mime='application/zip';
 }
 if(file.length>limit)return fail(413,'Το αρχείο υπερβαίνει το όριο λήψης. Για μεγάλο αντίγραφο χρησιμοποιήστε τοπικό pg_dump ή Excel ανά έτος.');
 res.setHeader('Content-Type',mime);res.setHeader('Content-Disposition',`attachment; filename="${name}"`);res.setHeader('Content-Length',String(file.length));return res.status(200).send(file);
 }catch{return fail(500,'Αδυναμία δημιουργίας αντιγράφου.');}
}
