// Startet die App aus dem Zwischenspeicher, auch offline. Neue Versionen holt app.js (update) in denselben Speicher.
const CACHE = 'trackfit';
const FILES = ['./', 'app.js', 'logic.js', 'basics.js', 'fastfood.js', 'portions.js', 'gym.js', 'foods.txt', 'style.css', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('trackfit-')).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), scanner = url.host === 'cdn.jsdelivr.net';
  if (e.request.method !== 'GET' || url.searchParams.has('neu') || (!scanner && !url.href.startsWith(self.registration.scope))) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    const r = await fetch(e.request);
    if (scanner && r.ok) e.waitUntil(c.put(e.request, r.clone()));
    return r;
  }));
});
