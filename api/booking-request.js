const TZ='Europe/Athens';
const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const local=t=>fmt.format(new Date(t)).replace(' ','T');
function utc(s){if(typeof s!=='string'||!/^2027-\d\d-\d\dT\d\d:\d\d$/.test(s))throw Error('dates');const base=Date.parse(s+'Z');const matches=[2,3].map(h=>base-h*3600000).filter(t=>Number.isFinite(t)&&local(t)===s);if(matches.length!==1)throw Error('dates');return matches[0];}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');const fail=(n,error)=>res.status(n).json({error});
 const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_SECRET_KEY,pub=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key||!pub)return fail(500,'Server configuration missing');
 const db=(p,o={})=>fetch(`${url}/rest/v1/${p}`,{...o,headers:{apikey:key,'Content-Type':'application/json',Accept:'application/json'}});
 try{
 if(req.method==='GET'){
 const rr=await db('scooter_rates?select=start_date,end_date,daily_rate&order=start_date');if(!rr.ok)return fail(502,'Pricing unavailable');return res.json({rates:await rr.json()});}
 if(req.method!=='POST')return fail(405,'Method not allowed');
 if(req.headers.origin!==`https://${req.headers.host}`||!String(req.headers['content-type']).startsWith('application/json'))return fail(403,'Request denied');
 // Staging only: no anonymous writes until anti-abuse and email are configured.
 const c=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-admin_session='));if(!c)return fail(401,'Admin sign-in required for staging submission');
 const ar=await fetch(`${url}/auth/v1/user`,{headers:{apikey:pub,Authorization:`Bearer ${decodeURIComponent(c.slice('__Host-admin_session='.length))}`}});if(!ar.ok)return fail(401,'Session expired');const u=await ar.json();
 const cr=await db(`admin_users?user_id=eq.${encodeURIComponent(u.id)}&active=eq.true&role=eq.admin&select=role`);if(!cr.ok||!(await cr.json()).length)return fail(403,'Access denied');
 const p=req.body;if(!p||typeof p!=='object'||Array.isArray(p))return fail(400,'Invalid data');
 for(const k of ['first_name','last_name','email','phone','country','license_type'])if(typeof p[k]!=='string'||!p[k].trim()||p[k].length>(k==='email'?254:k==='phone'?50:100))return fail(400,'Missing or invalid: '+k);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)||p.consent!==true||!['office','port','airport','hotel'].includes(p.pickup)||!['office','port','airport','hotel'].includes(p.return_location)||!['','SYRA2027'].includes(p.promo)||typeof p.request_id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(p.request_id))return fail(400,'Invalid request');
 let a,z;try{a=utc(p.start);z=utc(p.end);}catch{return fail(400,'Invalid date or ambiguous local time');}if(a<Date.now()||z<=a||z-a>90*86400000)return fail(400,'Invalid rental interval (maximum 90 days)');
 const r=await db('rpc/staging_create_booking_request',{method:'POST',body:JSON.stringify({p:{...Object.fromEntries(['first_name','last_name','email','phone','country','license_type','pickup','return_location','promo','request_id'].map(k=>[k,p[k].trim()])),start:new Date(a).toISOString(),end:new Date(z).toISOString()},actor:u.id})});
 if(!r.ok)return fail(400,'Unable to save request. Check dates, rates and locations.');const reference=await r.json();
 // Staging: fixed recipient, never the address submitted by a customer.
 let email_sent=false;
 if(process.env.RESEND_API_KEY&&process.env.RESEND_TEST_TO){
  try{
   const mail=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(8000),headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':`syrarent-staging/${reference}`},body:JSON.stringify({from:'Syra Rent Test <onboarding@resend.dev>',to:[process.env.RESEND_TEST_TO],subject:'Syra Rent — δοκιμαστικό αίτημα κράτησης',text:`Αποθηκεύτηκε δοκιμαστικό αίτημα.\nΚωδικός: ${reference}\nΔιαχείριση: https://syrarent.vercel.app/admin/calendar.html\nΔεν αποτελεί επιβεβαίωση κράτησης.`})});
   email_sent=mail.ok;
   if(!mail.ok)console.warn('Resend staging email rejected',mail.status);
  }catch{console.warn('Resend staging email unavailable');}
 }
 return res.status(201).json({reference,email_sent});
 }catch{return fail(500,'Connection error');}
}
