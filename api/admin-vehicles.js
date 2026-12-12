export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const publishable = process.env.SUPABASE_PUBLISHABLE_KEY;
  const fail = (status, error) => res.status(status).json({error});
  if (!['GET','POST','PATCH'].includes(req.method)) return fail(405,'Method not allowed');
  if (!url || !secret || !publishable) return fail(500,'Server configuration missing');
  try {
    if (req.method !== 'GET') {
      const origin = req.headers.origin;
      if (!origin || new URL(origin).host !== req.headers.host || new URL(origin).protocol !== 'https:') return fail(403,'Invalid origin');
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) return fail(415,'JSON required');
    }
    const cookie = (req.headers.cookie || '').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-admin_session='));
    if (!cookie) return fail(401,'Not authenticated');
    const token = decodeURIComponent(cookie.slice('__Host-admin_session='.length));
    const auth = await fetch(`${url}/auth/v1/user`, {headers:{apikey:publishable,Authorization:`Bearer ${token}`}});
    if (!auth.ok) return fail(401,'Invalid session');
    const user = await auth.json();
    const db = (path, options={}) => fetch(`${url}/rest/v1/${path}`, {...options,headers:{apikey:secret,Accept:'application/json','Content-Type':'application/json',...options.headers}});
    const check = await db(`admin_users?user_id=eq.${encodeURIComponent(user.id)}&active=eq.true&role=eq.admin&select=role`);
    if (!check.ok) return fail(502,'Authorization check failed');
    if (!(await check.json()).length) return fail(403,'Access denied');
    if (req.method === 'GET') {
      const results = await Promise.all([db('vehicles?select=*&order=id'),db('vehicle_categories?select=id,name,active&order=name'),db('locations?select=id,name,active&order=name')]);
      if (results.some(r=>!r.ok)) return fail(502,'Unable to load fleet');
      const [vehicles,categories,locations] = await Promise.all(results.map(r=>r.json()));
      return res.status(200).json({vehicles,categories,locations});
    }
    const b = req.body;
    if (!b || typeof b !== 'object' || Array.isArray(b)) return fail(400,'Invalid body');
    const id = Number(b.id);
    if (req.method === 'PATCH' && (!Number.isSafeInteger(id) || id<1)) return fail(400,'Invalid ID');
    const str = (v,max) => typeof v==='string' && v.trim().length<=max ? v.trim() : null;
    const integer = (v,min,max) => Number.isInteger(v) && v>=min && v<=max;
    const brand=str(b.brand,100), model=str(b.model,100), plate=str(b.registration_number,30);
    if (!brand || !model || plate===null || !integer(b.category_id,1,Number.MAX_SAFE_INTEGER) || (b.location_id!==null && !integer(b.location_id,1,Number.MAX_SAFE_INTEGER)) || !['manual','automatic'].includes(b.transmission) || !['active','inactive'].includes(b.status) || !integer(b.seats,1,100) || !integer(b.doors,0,20) || typeof b.air_condition!=='boolean') return fail(400,'Invalid vehicle fields');
    const fuel=str(b.fuel_type,30), description=str(b.description,5000), image=str(b.image_url,1000);
    if (fuel===null || description===null || image===null) return fail(400,'Invalid text fields');
    if (image && !/^https:\/\/[^\s]+$/.test(image) && !/^\/(?!\/)[a-zA-Z0-9_./%\-]+$/.test(image)) return fail(400,'Use an HTTPS image URL or local path');
    const reason=str(b.inactive_reason??'',1000);if(reason===null||(b.status==='inactive'&&!reason))return fail(400,'Συμπληρώστε αιτιολογία απενεργοποίησης.');
    const colour=b.fleet_colour??'';if(!['','white','grey'].includes(colour))return fail(400,'Invalid colour');
    const data={fleet_colour:colour||null,inactive_reason:b.status==='inactive'?reason:null,brand,model,registration_number:plate||null,category_id:b.category_id,location_id:b.location_id,transmission:b.transmission,status:b.status,seats:b.seats,doors:b.doors,air_condition:b.air_condition,fuel_type:fuel||null,description:description||null,image_url:image||null};
    const result=await db(req.method==='PATCH'?`vehicles?id=eq.${id}`:'vehicles',{method:req.method,headers:{Prefer:'return=representation'},body:JSON.stringify(data)});
    if (!result.ok){const e=await result.json().catch(()=>({}));if(e.message==='VEHICLE_HAS_BOOKINGS')return fail(409,'Υπάρχουν ενεργές ή μελλοντικές επιβεβαιωμένες κρατήσεις. Αναθέστε τις σε άλλο μηχανάκι πρώτα.');return fail(result.status===409?409:400,result.status===409?'Duplicate registration number':'Unable to save vehicle; check category, location and values');}
    const rows=await result.json();
    if (!rows.length) return fail(404,'Vehicle not found');
    return res.status(req.method==='POST'?201:200).json({vehicle:rows[0]});
  } catch { return fail(500,'Server error'); }
}
