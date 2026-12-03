/* BuckBase service worker — offline app shell. Bump VERSION on every deploy. */
const VERSION = 'bb-v0.14';
const SHELL = ['./', 'index.html', 'css/app.css', 'css/maplibre-gl.css', 'js/engine.js', 'js/ui.js', 'js/geo.js', 'js/data.js', 'js/app.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.startsWith('/api/')) return; // never cache the API
  // Weather, map tiles and other live data go straight to the network.
  if (url.origin !== location.origin && url.host !== 'cdnjs.cloudflare.com' && !url.host.endsWith('gstatic.com') && !url.host.endsWith('googleapis.com')) return;
  // App files: network first so updates arrive, cache as fallback for weak signal at camp.
  e.respondWith(fetch(req).then(res => {
    if (res.ok && (url.origin === location.origin || url.host.endsWith('gstatic.com') || url.host.endsWith('googleapis.com') || url.host === 'cdnjs.cloudflare.com')) {
      const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy));
    }
    return res;
  }).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
});
