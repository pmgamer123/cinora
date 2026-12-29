/* Hält die App-Dateien für den Start ohne Netz bereit.
   Mit Netz wird immer die neueste Version geladen, ohne Netz (oder wenn der Server
   länger als 4 Sekunden braucht) die zuletzt gespeicherte. TMDB-Daten verwaltet js/core.js. */
const BOX = 'cinora-app-1';
const FILES = ['./', 'css/app.css', 'fonts/outfit.woff2', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png',
  ...['core', 'layers', 'providers', 'lib', 'query', 'parts', 'home', 'tonight', 'news', 'search', 'mine', 'detail', 'settings', 'app'].map(n => `js/${n}.js`)];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(BOX).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cinora-app-') && k !== BOX).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? new URL('./', self.registration.scope).href : u.origin + u.pathname;
  e.respondWith((async () => {
    const c = await caches.open(BOX);
    const net = fetch(e.request.mode === 'navigate' ? u.href : e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(key, r.clone()); return r; });
    const old = await c.match(key);
    if (!old) return net;
    net.catch(() => {});
    return Promise.race([net.then(r => r.ok ? r : old).catch(() => old), new Promise(r => setTimeout(() => r(old), 4000))]);
  })());
});
