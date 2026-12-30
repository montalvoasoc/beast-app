/* Animación de apertura. Solo en arranque en frío; la app carga debajo sin esperar. */
(function () {
  var el = document.getElementById('splash'), go = true;
  try {
    if (sessionStorage.getItem('beast.splash') || localStorage.getItem('beast.nosplash') === '1') go = false;
    if (Date.now() - (+localStorage.getItem('beast.hid') || 0) < 6e5) go = false;       // volvió hace menos de 10 min
    var d = localStorage.getItem('beast.v1'); if (d && JSON.parse(d).active) go = false; // entreno en curso: acceso inmediato
    sessionStorage.setItem('beast.splash', '1');
  } catch (e) { go = false; }
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) go = false;
  if (!go) { el.remove(); return; }
  el.className += ' on';
  var end = function () { if (el.parentNode) el.remove(); };
  el.addEventListener('click', end); setTimeout(end, 1250);
})();
