// FullMark service worker.
// It only handles the home page (network first, cached copy as offline fallback) and the app icons.
// Everything else (lecture files, Firebase, fonts) goes straight to the network untouched.
const CACHE = 'fullmark-shell-v1';
const ROOT = new URL('./', self.registration.scope).href;
const ASSETS = ['icon-192.png', 'icon-512.png', 'manifest.json'].map(p => new URL(p, self.registration.scope).href);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([ROOT, ...ASSETS])).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  if(url.origin !== self.location.origin) return;
  const isHome = req.mode === 'navigate' && (url.href.split('?')[0] === ROOT || url.pathname === new URL('index.html', ROOT).pathname);
  if(isHome){ e.respondWith(homeNetworkFirst(req)); return; }
  if(ASSETS.includes(url.href.split('?')[0])){ e.respondWith(caches.match(url.href.split('?')[0]).then(r => r || fetch(req))); }
});
async function homeNetworkFirst(req){
  const cache = await caches.open(CACHE);
  const cached = await cache.match(ROOT);
  const net = fetch(req).then(res => { if(res && res.ok) cache.put(ROOT, res.clone()); return res; });
  if(!cached) return net;
  net.catch(() => {});
  try{ return await Promise.race([net, new Promise((_, rej) => setTimeout(rej, 4000))]); }
  catch(e){ return cached; }
}
