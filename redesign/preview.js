'use strict';
const frame=document.getElementById('booking-frame');
frame.addEventListener('load',()=>{
 try{
  const doc=frame.contentDocument;
  if(!doc||!doc.body)return;
  const lang=document.documentElement.lang;
  const notice=doc.querySelector('.notice');
  if(notice){notice.dataset.el='Δοκιμαστική έκδοση — μόνο διαχειριστές μπορούν να υποβάλουν αίτημα. Τα email αποστέλλονται μόνο στο δοκιμαστικό Gmail.';notice.dataset.en='Staging — only administrators can submit. Emails go only to the configured test Gmail.';notice.textContent=notice.dataset[lang];}
  if(doc.documentElement.lang!==lang)doc.getElementById('lang')?.click();
  const update=()=>{const content=doc.querySelector('main')||doc.body;frame.style.height=Math.ceil(content.getBoundingClientRect().height+32)+'px';};
  update();new ResizeObserver(update).observe(doc.querySelector('main')||doc.body);
 }catch(e){/* Existing standalone form remains available via the link. */}
});
