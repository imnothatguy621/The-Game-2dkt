// Skywarden offline support: keeps the game and its fonts on the device so it runs with no connection.
const VERSION = 'sw-2026-12-11e';
const CORE = ['./manifest.webmanifest', './icon-192.png', './icon-512.png'];   // pages are saved as you visit them
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k.startsWith('sw-')).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  // only this site's own files; accounts, online play, CDNs and anything else go straight to the network
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(u.host);
  if (u.origin !== self.location.origin && !fonts) return;
  if (u.pathname.startsWith('/api/')) return;
  // the page itself: network first so updates arrive, the saved copy only when offline (or after 10 s on a bad connection)
  if (r.mode === 'navigate') {
    e.respondWith(new Promise(res => {
      let done = false; const fall = () => caches.match(r, { ignoreSearch:true }).then(m => { if (m && !done) { done = true; res(m); } });   // only this page's own saved copy, never a different game
      const t = setTimeout(fall, 10000);
      fetch(r).then(net => { clearTimeout(t); if (net && net.ok) { const cp = net.clone(); caches.open(VERSION).then(c => c.put(r, cp)); } if (!done) { done = true; res(net); } }).catch(() => { clearTimeout(t); fall().then(() => { if (!done) { done = true; res(Response.error()); } }); });
    }));
    return;
  }
  // static files (models, textures, icons, fonts): saved copy first, refreshed in the background
  if (!fonts && !/\.(png|jpe?g|webp|glb|gltf|bin|svg|ico|woff2?|ttf|mp3|ogg|wav|mp4|json|webmanifest|js|css)$/i.test(u.pathname)) return;
  e.respondWith(caches.match(r).then(hit => {
    const net = fetch(r).then(res => { if (res && res.ok) { const cp = res.clone(); caches.open(VERSION).then(c => c.put(r, cp)); } return res; }).catch(() => hit || Response.error());
    return hit || net;
  }));
});
