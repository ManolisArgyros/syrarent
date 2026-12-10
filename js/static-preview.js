// Static preview: no submissions or backend requests.
document.addEventListener('submit', function(e) {
  e.preventDefault(); e.stopImmediatePropagation();
  const f=e.target, d=f.dataset;
  if(d.staticForm==='language') { location.href=(f.querySelector('[name=app_lang]')?.value==='el'?d.staticEl:d.staticEn); }
  else if(d.staticForm==='catalogue') { const c=f.querySelector('#cts')?.value; location.href=c==='cars'?d.staticCars:c==='scooters'?d.staticScooters:d.staticTarget; }
}, true);
// Remove legacy cookie banner from static preview
document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[x-data]').forEach(function (element) {
        if (element.getAttribute('x-data').includes('showCookieBar')) {
            element.remove();
        }
    });

    document.body.classList.remove('overflow-hidden');
});