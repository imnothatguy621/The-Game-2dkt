// Offline support for every game on the site. Open a game once while online and it keeps working with no connection:
// - pages: network first (so updates arrive), the saved copy when offline
// - when a game page opens online, every file that game needs (models, textures, people...) is saved in the background
//   from offline.json, so modes and maps you haven't opened yet still work offline later
// - files are kept between updates (they refresh in the background), so a new version doesn't wipe your offline games
const VERSION = 'sw-2026-12-16a';
const PAGES = 'gs-pages', FILES = 'gs-files';
const CORE = ['/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/offline.json'];
const CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
const GAME_OF = p => /^\/(deadeye)(\.html)?$/.test(p) ? 'deadeye' : /^\/(gts)(\.html)?$/.test(p) ? 'gts' : /^\/(skywarden)(\.html)?$/.test(p) ? 'skywarden' : /^\/(games)(\.html)?$/.test(p) ? 'games' : /^\/(index(\.html)?)?$/.test(p) ? 'kickoff' : null;

self.addEventListener('install', e => { e.waitUntil(caches.open(FILES).then(c => c.addAll(CORE).catch(() => {})).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sw-')).map(k => caches.delete(k)))).then(() => self.clients.claim())); });

// save everything one game needs (only what isn't saved yet), plus all the game pages so the hub links work offline
const busy = {};
// a page that came through a redirect can't be handed back for a navigation, so keep a clean copy
const clean = async r => r && r.redirected ? new Response(await r.blob(), { status:r.status, statusText:r.statusText, headers:r.headers }) : r;
async function saveGame(game) {
  if (!game || busy[game]) return; busy[game] = true;
  try {
    const list = await (await fetch('/offline.json', { cache:'no-store' })).json();
    const want = [...(list.pages || []), ...(list.common || []), ...(list[game] || [])];
    const fc = await caches.open(FILES), pc = await caches.open(PAGES);
    for (let i = 0; i < want.length; i += 1) await Promise.all(want.slice(i, i + 1).map(async u => {   // one at a time: gentle on slow WiFi
      const isPage = !/\.[a-z0-9]+$/i.test(new URL(u, self.location.origin).pathname) || /\.html$/.test(u);
      const c = isPage ? pc : fc; if (!isPage && await c.match(u)) return;
      try { const r = await fetch(u, { cache:'no-cache' }); if (r && (r.ok || r.type === 'opaque')) await c.put(u, await clean(r)); } catch (e) {}
    }));
  } catch (e) {} finally { busy[game] = false; }
}
self.addEventListener('message', e => {
  if (!(e.data && e.data.t === 'save-offline')) return;
  // the page that asked was opened before this worker was watching: save it too
  const src = e.source && e.source.url ? new URL(e.source.url) : null, page = src && src.origin === self.location.origin ? src.origin + src.pathname : null;
  e.waitUntil(Promise.all([saveGame(e.data.game), page ? fetch(page).then(async r => r.ok && caches.open(PAGES).then(async c => c.put(page, await clean(r)))).catch(() => {}) : null]));
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(u.host), cdn = r.url === CDN;
  if (u.origin !== self.location.origin && !fonts && !cdn) return;   // accounts, online play and other sites always go to the network
  if (u.pathname.startsWith('/api/') || u.pathname === '/version.json' || u.pathname === '/sw.js') return;   // version checks always ask the server
  if (r.mode === 'navigate') {
    const game = GAME_OF(u.pathname);
    e.respondWith(new Promise(res => {
      let done = false; const fall = () => caches.match(r, { ignoreSearch:true, cacheName:PAGES }).then(m => m || caches.match(u.pathname.replace(/\.html$/, ''), { cacheName:PAGES })).then(m => { if (m && !done) { done = true; res(m); } });
      // slow WiFi: after 8 s show the saved copy, but when the new version arrives, tell the page so it can reload into it
      const t = setTimeout(fall, 8000);
      fetch(r).then(net => { clearTimeout(t); if (net && net.ok) { const cp = net.clone(); caches.open(PAGES).then(async c => { await c.put(r, await clean(cp)); if (done) { const cl = await self.clients.matchAll({ type:'window' }); for (const w of cl) if (new URL(w.url).pathname === u.pathname) w.postMessage({ t:'kr-updated' }); } }); } if (!done) { done = true; res(net); } })
        .catch(() => { clearTimeout(t); fall().then(() => { if (!done) { done = true; res(Response.error()); } }); });
    }));
    // (offline files are saved only when the page asks, 30 s after it has loaded, so they never slow the first load)
    return;
  }
  if (!fonts && !cdn && !/\.(png|jpe?g|webp|glb|gltf|bin|svg|ico|woff2?|ttf|mp3|ogg|wav|mp4|json|webmanifest|js|css)$/i.test(u.pathname)) return;
  // files: the saved copy first (instant, works offline), refreshed in the background
  e.respondWith(caches.match(r, { ignoreSearch:!cdn }).then(hit => {
    const net = fetch(r).then(res => { if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(FILES).then(c => c.put(r, cp)); } return res; }).catch(() => hit || Response.error());
    return hit || net;
  }));
});
