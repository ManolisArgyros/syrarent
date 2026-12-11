(()=>{
 const nav=document.getElementById('adminNav'); if(!nav)return;
 const items=[['Αρχική','/admin/index.html'],['Ημερολόγιο','/admin/calendar.html'],['Αιτήματα','/admin/calendar.html?tab=requests'],['Επιβεβαιωμένες','/admin/calendar.html?tab=confirmed'],['Ιστορικό','/admin/calendar.html?tab=history'],['Μηχανάκια','/admin/vehicles.html'],['Έσοδα','/admin/revenue.html'],['Τιμοκατάλογος','/admin/calendar.html?tab=pricing'],['Φόρμα κράτησης','/booking/index.html'],['Αντίγραφα ασφαλείας','/admin/backups.html']];
 const current=new URL(location.href);const path=current.pathname==='/admin/'?'/admin/index.html':current.pathname;
 for(const [label,href] of items){const a=document.createElement('a');a.textContent=label;a.href=href;const target=new URL(href,location.origin);if(path===target.pathname&&current.searchParams.get('tab')===target.searchParams.get('tab'))a.setAttribute('aria-current','page');nav.append(a);}
 fetch('/api/admin-users?check=1',{cache:'no-store'}).then(r=>{if(!r.ok)return;const a=document.createElement('a');a.textContent='Διαχειριστές';a.href='/admin/users.html';if(path==='/admin/users.html')a.setAttribute('aria-current','page');nav.append(a);}).catch(()=>{});
 if(path==='/admin/calendar.html'){
 const tab=current.searchParams.get('tab');if(['requests','confirmed','history'].includes(tab)&&typeof setTab==='function')setTab(tab);
 if(tab==='pricing'){const observer=new MutationObserver(()=>{if(typeof data!=='undefined'&&data?.pricing){observer.disconnect();document.getElementById('rateBtn').click();}});const message=document.getElementById('message');if(typeof data!=='undefined'&&data?.pricing)document.getElementById('rateBtn').click();else if(message)observer.observe(message,{childList:true,subtree:true,characterData:true});}
 document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{const u=new URL(location.href);if(b.dataset.tab==='calendar')u.searchParams.delete('tab');else u.searchParams.set('tab',b.dataset.tab);history.replaceState(null,'',u);for(const a of nav.querySelectorAll('a')){const t=new URL(a.href);if(t.pathname===u.pathname&&t.searchParams.get('tab')===u.searchParams.get('tab'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}}));
 }
})();
