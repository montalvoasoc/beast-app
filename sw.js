// Copia completa y versionada de la app: se descarga entera o no se activa. Funciona sin conexión.
const V = '40', CACHE = 'beast-v' + V;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['styles.css', 'splash.js', 'ui.js', 'exercises.js', 'storage.js', 'analytics.js', 'charts.js', 'body.js', 'workout.js', 'progress.js', 'routine.js', 'setup.js', 'app.js'].map(f => f + '?v=' + V)];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('beast-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // la página siempre sale con los archivos de su misma versión; si algo falta en la copia, va a la red
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: e.request.mode === 'navigate' })).then(r => r || fetch(e.request)));
});
