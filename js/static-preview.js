// Static staging site: only the new booking page submits requests.
(()=>{
const locale=()=>{const l=document.documentElement.lang.toLowerCase().slice(0,2);return ['el','en','it','fr'].includes(l)?l:'en';};
const greek=()=>locale()==='el';
const local=(el,en,it,fr)=>({el,en,it,fr})[locale()];
const booking=()=>{const u=new URL('/booking/index.html',location.origin);u.searchParams.set('lang',locale());return u;};
const loc={'1':'airport','2':'office','3':'port','4':'hotel'};
function dateTime(date,time){date=(date||'').trim();time=(time||'').trim();const m=date.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(m)date=`${m[3]}-${m[2]}-${m[1]}`;return /^2027-\d{2}-\d{2}$/.test(date)&&/^\d{2}:\d{2}$/.test(time)?date+'T'+time:'';}
document.addEventListener('submit',function(e){
 e.preventDefault();e.stopImmediatePropagation();const f=e.target,d=f.dataset;
 if(d.staticForm==='language'){const v=f.querySelector('[name=app_lang]')?.value;if(v&&v.startsWith('/')&&!v.startsWith('//'))location.href=v;else location.href=v==='el'?d.staticEl:d.staticEn;return;}
 if(d.staticForm!=='catalogue')return;
 const get=n=>f.elements[n]?.value||'';const start=dateTime(get('pick_up_date'),get('pick_up_time')),end=dateTime(get('drop_off_date'),get('drop_off_time'));
 const pickup=loc[get('pick_up_location')],ret=f.elements.same_drop_off_location?.checked?pickup:loc[get('drop_off_location')];
 if(!pickup||!ret||!start||!end||end<=start){alert(local('Επίλεξε σημεία παραλαβής και επιστροφής και έγκυρες ημερομηνίες του 2027.','Choose pickup and return locations and valid 2027 dates.','Scegli i luoghi di ritiro e riconsegna e date valide del 2027.','Choisissez les lieux de prise en charge et de restitution et des dates valides en 2027.'));return;}
 const u=booking();for(const [k,v] of Object.entries({start,end,pickup,return_location:ret}))u.searchParams.set(k,v);location.href=u.href;
},true);
document.addEventListener('DOMContentLoaded',()=>{
 const el=greek();
 for(const a of document.querySelectorAll('a[href]')){const label=a.textContent.trim().replace(/\s+/g,' ').toUpperCase();if(['BOOK','BOOK NOW','ΚΡΑΤΗΣΗ','ΚΡΑΤΗΣΗ ΤΩΡΑ','ΚΆΝΕ ΚΡΆΤΗΣΗ','PRENOTA ORA','RÉSERVER'].includes(label))a.href=booking().href;}
 for(const f of document.querySelectorAll('form[data-static-form="catalogue"]')){
  // Native date/time inputs avoid the legacy calendar's frozen 2026 dates.
  for(const name of ['pick_up_date','drop_off_date','pick_up_time','drop_off_time']){
   const old=f.elements[name];if(!old)continue;const input=old.cloneNode(false);for(const attr of [...input.attributes])if(attr.name.startsWith('@')||attr.name.startsWith('x-'))input.removeAttribute(attr.name);
   input.removeAttribute('readonly');input.removeAttribute('value');input.classList.remove('datepickerWithoutTime','datepickerOnlyTime');input.type=name.endsWith('_date')?'date':'time';input.required=true;
   if(input.type==='date'){input.min='2027-01-01';input.max='2027-12-31';input.value='';}else input.value='11:00';old.replaceWith(input);window.SyraDateFields?.enhance(input);
  }
  const c=f.querySelector('#cts');if(c){const o=new Option('Scooter 125cc','scooters',true,true);c.replaceChildren(o);c.value='scooters';}
  const b=f.querySelector('button[type=submit]');if(b)b.textContent=local('ΣΥΝΕΧΕΙΑ ΚΡΑΤΗΣΗΣ','CONTINUE BOOKING','CONTINUA LA PRENOTAZIONE','CONTINUER LA RÉSERVATION');
 }
 for(const n of document.querySelectorAll('[role=note]'))if(n.textContent.includes('Static preview'))n.textContent=local('Δοκιμαστική λειτουργία – Οι κρατήσεις δεν είναι πραγματικές.','Test mode – No actual reservations are made.','Sito di prova – Le prenotazioni non sono reali.','Site de test – Les réservations ne sont pas réelles.');
});
})();
