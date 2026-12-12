import {createHmac} from 'node:crypto';
import {isIP} from 'node:net';
import {getBooking,sendBookingEmail} from '../lib/booking-email.js';
const TZ='Europe/Athens';
const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const local=t=>fmt.format(new Date(t)).replace(' ','T');
function utc(s){if(typeof s!=='string'||!/^2027-\d\d-\d\dT\d\d:\d\d$/.test(s))throw Error('dates');const base=Date.parse(s+'Z');const matches=[2,3].map(h=>base-h*3600000).filter(t=>Number.isFinite(t)&&local(t)===s);if(matches.length!==1)throw Error('dates');return matches[0];}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');const fail=(n,error)=>res.status(n).json({error});
 const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_SECRET_KEY,pub=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key||!pub)return fail(500,'Server configuration missing');
 const db=(p,o={})=>fetch(`${url}/rest/v1/${p}`,{signal:AbortSignal.timeout(8000),...o,headers:{apikey:key,'Content-Type':'application/json',Accept:'application/json',...o.headers}});
 const publicTest=process.env.STAGING_PUBLIC_BOOKINGS==='true'&&req.headers.host==='syrarent.vercel.app';
 try{
 if(req.method==='GET'){
 const rr=await db('scooter_rates?select=start_date,end_date,daily_rate&order=start_date');if(!rr.ok)return fail(502,'Pricing unavailable');return res.json({rates:await rr.json(),site_key:process.env.TURNSTILE_SITE_KEY||null,public_test:publicTest});}
 if(req.method!=='POST')return fail(405,'Method not allowed');
 if(req.headers.origin!==`https://${req.headers.host}`||!String(req.headers['content-type']).startsWith('application/json'))return fail(403,'Request denied');
 let actor=null, bucket=null;
 if(publicTest){
  const ip=req.headers['x-forwarded-for'];
  if(typeof ip!=='string'||!isIP(ip.trim()))return fail(503,'Verification unavailable');
  const h=createHmac('sha256',key).update('public-booking:'+ip.trim()).digest('hex').slice(0,32);
  bucket=[h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');
 }else{
 // Staging only: no anonymous writes until anti-abuse and email are configured.
 const c=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-admin_session='));if(!c)return fail(401,'Admin sign-in required for staging submission');
 const ar=await fetch(`${url}/auth/v1/user`,{headers:{apikey:pub,Authorization:`Bearer ${decodeURIComponent(c.slice('__Host-admin_session='.length))}`}});if(!ar.ok)return fail(401,'Session expired');const u=await ar.json(); actor=u.id;
 const cr=await db(`admin_users?user_id=eq.${encodeURIComponent(u.id)}&active=eq.true&role=eq.admin&select=role`);if(!cr.ok||!(await cr.json()).length)return fail(403,'Access denied');
 }
 const p=req.body;if(p&&JSON.stringify(p).length>8192)return fail(413,'Request too large');if(!p||typeof p!=='object'||Array.isArray(p))return fail(400,'Invalid data');
 for(const k of ['first_name','last_name','email','phone','country','license_type'])if(typeof p[k]!=='string'||!p[k].trim()||p[k].length>(k==='email'?254:k==='phone'?50:100))return fail(400,'Missing or invalid: '+k);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email.trim())||!/^\+?[0-9 ().-]+$/.test(p.phone.trim())||!/^\d{7,15}$/.test(p.phone.replace(/[^0-9]/g,''))||p.consent!==true||!['office','port','airport','hotel'].includes(p.pickup)||!['office','port','airport','hotel'].includes(p.return_location)||!['','SYRA2027'].includes(p.promo)||typeof p.request_id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(p.request_id))return fail(400,'Invalid request');
 const language=p.customer_language??null;if(language!==null&&!['el','en','it','fr'].includes(language))return fail(400,'Invalid language');
 const colour=p.colour_preference??'any';if(!['any','white','grey'].includes(colour))return fail(400,'Invalid colour preference');
 const secret=process.env.TURNSTILE_SECRET_KEY;
 if(!secret||!process.env.TURNSTILE_SITE_KEY)return fail(503,'Verification unavailable');
 if(typeof p.turnstile_token!=='string'||!p.turnstile_token||p.turnstile_token.length>2048)return fail(400,'Complete the security verification / Ολοκληρώστε τον έλεγχο ασφαλείας.');
 let verification;try{const vr=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret,response:p.turnstile_token}),signal:AbortSignal.timeout(8000)});if(!vr.ok)return fail(503,'Verification unavailable');verification=await vr.json();}catch{return fail(503,'Verification unavailable');}
 if(verification.success!==true||verification.hostname!=='syrarent.vercel.app'||verification.action!=='booking_request')return fail(403,'Security verification failed / Αποτυχία ελέγχου ασφαλείας.');
 let a,z;try{a=utc(p.start);z=utc(p.end);}catch{return fail(400,'Invalid date or ambiguous local time');}if(a<Date.now()||z<=a||z-a>90*86400000)return fail(400,'Invalid rental interval (maximum 90 days)');
 const r=await db(publicTest?'rpc/staging_public_booking_colour':'rpc/staging_admin_booking_colour',{method:'POST',body:JSON.stringify({p:{...Object.fromEntries(['first_name','last_name','email','phone','country','license_type','pickup','return_location','promo','request_id'].map(k=>[k,p[k].trim()])),colour_preference:colour,customer_language:language,start:new Date(a).toISOString(),end:new Date(z).toISOString()},...(publicTest?{p_bucket:bucket,p_token_hash:createHmac('sha256',key).update('turnstile:'+p.turnstile_token).digest('hex')}:{actor})})});
 if(!r.ok){const e=await r.json().catch(()=>({}));if(e.message==='BOOKING_RATE_LIMIT'){res.setHeader('Retry-After','600');return fail(429,'Too many requests / Πολλά αιτήματα. Δοκιμάστε αργότερα.');}return fail(400,'Unable to save request. Check dates, rates and locations.');}const reference=await r.json();
 if(publicTest)return res.status(201).json({reference,test_only:true,email_sent:false});
 const results=[];
 try{const b=await getBooking(db,`booking_reference=eq.${encodeURIComponent(reference)}`);
 for(const event of ['business_request','customer_request']){try{results.push(await sendBookingEmail(db,b,event));}catch{results.push({status:'unknown'});}}}catch{results.push({status:'unknown'});}
 return res.status(201).json({reference,email_sent:results.length===2&&results.every(x=>x.status==='accepted'),email_results:results.map(x=>x.status)});
 }catch{return fail(500,'Connection error');}
}
