(()=>{'use strict';
const key='syra_consent_v1', greek=document.documentElement.lang.toLowerCase().startsWith('el') || location.pathname.startsWith('/el/') || location.pathname==='/el.html' || new URLSearchParams(location.search).get('lang')==='el';
const t=greek?{title:'Ρυθμίσεις cookies',desc:'Χρησιμοποιούμε απαραίτητη αποθήκευση για τη λειτουργία της ιστοσελίδας. Τα προαιρετικά στατιστικά ενεργοποιούνται μόνο με τη συγκατάθεσή σας. Στη δοκιμαστική έκδοση δεν λειτουργεί το Google Analytics.',yes:'Αποδοχή όλων',no:'Μόνο απαραίτητα',settings:'Ρυθμίσεις cookies',privacy:'Πολιτική απορρήτου'}:{title:'Cookie preferences',desc:'We use essential storage to operate the website. Optional analytics require your consent. Google Analytics is disabled on this test website.',yes:'Accept all',no:'Essential only',settings:'Cookie settings',privacy:'Privacy policy'};
function read(){try{const x=JSON.parse(localStorage.getItem(key));return x&&typeof x.analytics==='boolean'&&Date.now()-x.time<15552000000?x:null}catch{return null}}
function save(analytics){try{localStorage.setItem(key,JSON.stringify({analytics,time:Date.now()}))}catch{};panel.hidden=true;window.dispatchEvent(new CustomEvent('syra:consent',{detail:{analytics}}));}
const panel=document.createElement('section');panel.id='syra-cookie-panel';panel.setAttribute('aria-label',t.title);panel.style.cssText='position:fixed;left:12px;right:12px;bottom:40px;max-width:720px;margin:auto;z-index:2147483646;background:white;color:#222;padding:16px;border:1px solid #ccc;border-radius:8px;box-shadow:0 3px 20px #0003;font:15px/1.5 system-ui;max-height:70vh;overflow:auto';
const title=document.createElement('strong');title.textContent=t.title;panel.append(title);const desc=document.createElement('p');desc.textContent=t.desc;panel.append(desc);
const privacy=document.createElement('a');privacy.href=greek?'/el/privacy.html':'/privacy.html';privacy.textContent=t.privacy;privacy.style.cssText='text-decoration:underline;color:#222';panel.append(privacy);
const actions=document.createElement('div');actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin-top:12px';for(const [label,value] of [[t.no,false],[t.yes,true]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='flex:1 1 150px;border:1px solid #a34d30;background:#fff;color:#71351f;border-radius:5px;padding:12px;cursor:pointer;font:inherit';b.onclick=()=>save(value);actions.append(b)}panel.append(actions);document.body.append(panel);panel.hidden=!!read();
const settings=document.createElement('button');settings.type='button';settings.textContent=t.settings;settings.style.cssText='display:block;margin:10px auto 35px;padding:8px 12px;color:inherit;text-decoration:underline;background:transparent;border:0;cursor:pointer;font:inherit';settings.onclick=()=>{panel.hidden=false;panel.querySelector('button').focus()};const footer=document.querySelector('footer');
if(footer){
 const copyright='© 2027 Syrarent.gr • All rights reserved.';
 const credit='Κατασκευή ιστοσελίδας Μανώλης Αργυρός';
 const row=[...footer.querySelectorAll('div')].find(el=>el.children.length===2 && el.children[0].textContent.trim()===copyright && el.children[1].textContent.includes('Μανώλης Αργυρός'));
 const bottom=row||document.createElement('div');
 bottom.className='syra-footer-bottom';
 const left=document.createElement('span');left.textContent=copyright;
 const right=document.createElement('span');right.textContent=credit;
 settings.style.cssText='display:inline-block;margin:0;padding:4px 0;color:inherit;text-decoration:underline;background:transparent;border:0;cursor:pointer;font:inherit;white-space:nowrap';
 bottom.replaceChildren(left,settings,right);
 if(!row){const previous=[...footer.querySelectorAll('p')].find(el=>el.textContent.includes(copyright)&&el.textContent.includes('Μανώλης Αργυρός'));if(previous)previous.replaceWith(bottom);else footer.append(bottom);}
 const style=document.createElement('style');style.textContent='.syra-footer-bottom{box-sizing:border-box;width:100%;max-width:1280px;margin:0 auto;padding:12px 16px;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;font-size:13px;line-height:1.5}.syra-footer-bottom>span:first-child{text-align:left}.syra-footer-bottom>span:last-child{text-align:right}@media(max-width:700px){.syra-footer-bottom{grid-template-columns:1fr;gap:6px;justify-items:center}.syra-footer-bottom>span:first-child,.syra-footer-bottom>span:last-child{text-align:center}}';document.head.append(style);
}else document.body.append(settings);
// Analytics intentionally not loaded. Final launch requires measurement ID, CSP review and consent-gated loader.
})();