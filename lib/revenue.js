const cents=v=>Math.round(Number(v||0)*100);
const monthFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Athens',year:'numeric',month:'2-digit'});
const monthOf=v=>monthFormat.format(new Date(v));
export function revenueReport(bookings,vehicles,year,month){
 const months=Array.from({length:12},(_,i)=>`${year}-${String(i+1).padStart(2,'0')}`).filter(m=>!month||m.endsWith('-'+month));
 const rows=new Map();const retired=id=>id!=null&&!vehicles.some(v=>v.id===id&&v.status==='active');const key=(id,m)=>`${retired(id)?'retired':id??'unassigned'}/${m}`;
 const make=(id,m)=>{const k=key(id,m);if(!rows.has(k))rows.set(k,{plate:id==null?'Χωρίς ανάθεση':retired(id)?'Ιστορικές εισπράξεις εκτός ενεργού στόλου':vehicles.find(v=>v.id===id).registration_number,month:m,booked:0,received:0,outstanding:0,bank:0,cash:0,card:0,unknown:0});return rows.get(k);};
 for(const v of vehicles.filter(v=>v.status==='active'))for(const m of months)make(v.id,m);
 let undated=0,refunded=0;
 for(const b of bookings){const id=b.vehicle_id,paid=cents(b.deposit_received),balance=cents(b.balance_paid),deposit=paid-balance,total=cents(b.total_price),pickup=monthOf(b.pickup_datetime);
  if(b.payment_status==='refunded'){refunded+=paid;continue;}
  if(months.includes(pickup)&&['confirmed','active','completed'].includes(b.status)){const r=make(id,pickup);r.booked+=total;r.outstanding+=Math.max(0,total-paid);}
  for(const [amount,date,method] of [[deposit,b.deposit_date,b.deposit_method],[balance,b.balance_date,b.balance_method]]){if(amount<=0)continue;if(!date){undated+=amount;continue;}const m=date.slice(0,7);if(!months.includes(m))continue;const r=make(id,m);r.received+=amount;r[['bank','cash','card'].includes(method)?method:'unknown']+=amount;}
 }
 const amounts=['booked','received','outstanding','bank','cash','card','unknown'];
 const result=[...rows.values()].sort((a,b)=>a.month.localeCompare(b.month)||a.plate.localeCompare(b.plate,'el')).map(r=>({...r,...Object.fromEntries(amounts.map(k=>[k,r[k]/100]))}));
 return {rows:result,undated:undated/100,refunded:refunded/100};
}
export const revenueColumns=[['Μήνας',r=>r.month,15],['Πινακίδα',r=>r.plate,20],['Αξία κρατήσεων (€)',r=>r.booked,24,3],['Εισπράξεις (€)',r=>r.received,22,3],['Ανεξόφλητο (€)',r=>r.outstanding,22,3],['Τράπεζα (€)',r=>r.bank,20,3],['Μετρητά (€)',r=>r.cash,20,3],['Κάρτα (€)',r=>r.card,20,3],['Άγνωστος τρόπος (€)',r=>r.unknown,26,3]];
