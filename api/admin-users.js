export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 const fail=(n,error)=>res.status(n).json({error});
 const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_SECRET_KEY, pub=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key||!pub)return fail(500,'Λείπει η ρύθμιση του server.');
 if(!['GET','POST'].includes(req.method))return fail(405,'Μη επιτρεπτή μέθοδος.');
 const call=(path,opt={})=>fetch(url+path,{...opt,headers:{apikey:key,'Content-Type':'application/json',Accept:'application/json',...opt.headers}});
 const db=(p,o)=>call('/rest/v1/'+p,o);
 const authAdmin=(p,o)=>call('/auth/v1/admin/users'+p,o);
 const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
 try{
 if(req.method==='POST'&&(req.headers.origin!==`https://${req.headers.host}`||!String(req.headers['content-type']||'').startsWith('application/json')))return fail(403,'Μη επιτρεπτό αίτημα.');
 const c=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('__Host-admin_session='));
 if(!c)return fail(401,'Απαιτείται σύνδεση.');
 const ar=await fetch(url+'/auth/v1/user',{headers:{apikey:pub,Authorization:'Bearer '+decodeURIComponent(c.slice('__Host-admin_session='.length))}});
 if(!ar.ok)return fail(401,'Η σύνδεση έληξε.');
 const actor=await ar.json();
 if(!uuid(actor.id))return fail(401,'Μη έγκυρη σύνδεση.');
 const r=await db(`admin_users?user_id=eq.${actor.id}&active=eq.true&role=eq.admin&is_superadmin=eq.true&select=user_id`);
 if(!r.ok)return fail(502,'Αδυναμία ελέγχου δικαιωμάτων.');
 if(!(await r.json()).length)return fail(403,'Μόνο ο υπερδιαχειριστής έχει πρόσβαση.');
 if(req.method==='GET'){
 if(req.query?.check==='1')return res.json({allowed:true,reset_enabled:process.env.STAGING_ALLOW_RESET==='true'&&req.headers.host==='syrarent.vercel.app'});
 const lr=await db('admin_users?select=user_id,role,active,is_superadmin&order=created_at');
 if(!lr.ok)return fail(502,'Αδυναμία ανάγνωσης λίστας.');
 const rows=await lr.json();
 const users=await Promise.all(rows.map(async x=>{const a=await authAdmin('/'+x.user_id);if(!a.ok)throw Error('lookup');const j=await a.json();return {...x,email:(j.user||j).email||''};}));
 return res.json({users});
 }
 const p=req.body;
 if(!p||typeof p!=='object'||Array.isArray(p)||typeof p.password!=='string'||p.password.length<14||p.password.length>128)return fail(400,'Χρειάζεται νέος κωδικός 14–128 χαρακτήρων.');
 if(p.action==='create'){
 const email=typeof p.email==='string'?p.email.trim().toLowerCase():'';
 if(email.length>254||!/^\S+@\S+\.\S+$/.test(email))return fail(400,'Μη έγκυρο email.');
 const a=await authAdmin('',{method:'POST',body:JSON.stringify({email,password:p.password,email_confirm:true})});
 if(!a.ok)return fail(400,'Αδυναμία δημιουργίας χρήστη. Ελέγξτε αν το email υπάρχει ήδη ή τον κωδικό.');
 const j=await a.json(), id=(j.user||j).id;
 if(!uuid(id))return fail(502,'Ο χρήστης ίσως δημιουργήθηκε στο Auth. Ελέγξτε τη Supabase.');
 const ins=await db('admin_users',{method:'POST',body:JSON.stringify({user_id:id,role:'admin',active:true,is_superadmin:false})});
 if(!ins.ok)return fail(502,'Ο χρήστης δημιουργήθηκε στο Auth αλλά δεν έχει δικαιώματα. Ελέγξτε τη Supabase.');
 return res.status(201).json({success:true});
 }
 if(p.action==='reset'){
 if(!uuid(p.user_id)||p.user_id===actor.id)return fail(400,'Μη επιτρεπτός χρήστης.');
 const t=await db(`admin_users?user_id=eq.${p.user_id}&is_superadmin=eq.false&role=eq.admin&select=user_id`);
 if(!t.ok)return fail(502,'Αδυναμία ελέγχου χρήστη.');
 if(!(await t.json()).length)return fail(403,'Δεν επιτρέπεται η αλλαγή αυτού του χρήστη.');
 const a=await authAdmin('/'+p.user_id,{method:'PUT',body:JSON.stringify({password:p.password})});
 if(!a.ok)return fail(400,'Η αλλαγή κωδικού απέτυχε.');
 return res.json({success:true});
 }
 return fail(400,'Μη έγκυρη ενέργεια.');
 }catch{return fail(500,'Σφάλμα επικοινωνίας.');}
}
