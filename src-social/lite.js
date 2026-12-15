/* iPad Safari zooms the whole page in when you tap a text box with writing smaller than 16px, and it stays zoomed.
   Text boxes are 16px everywhere, so that never happens. */
(function () { try { var st = document.createElement('style'); st.textContent = 'html{-webkit-text-size-adjust:100%;text-size-adjust:100%}input,select,textarea{font-size:16px!important}'; (document.head || document.documentElement).appendChild(st); } catch (e) {} })();
/* Lite mode for older iPads. If a game page crashed while loading last time (usually the iPad ran out of memory),
   the next load turns on the lightest graphics in every game. It stays on for this device;
   the note at the top lets you switch it off again. */
(function () {
  try {
    var K = 'kr_boot', now = Date.now(), page = location.pathname, ls = localStorage;
    var q = /[?&]lite=(1|0)/.exec(location.search); if (q) ls.setItem('kr_lite', q[1]);
    var prev = null; try { prev = JSON.parse(ls.getItem(K) || 'null'); } catch (e) {}
    var crashed = prev && prev.p === page && now - prev.t < 300000 && !prev.ok;
    var fresh = false;
    if (crashed && ls.getItem('kr_lite') !== '1' && ls.getItem('kr_lite') !== '0') { ls.setItem('kr_lite', '1'); fresh = true; }
    window.KR_LITE = ls.getItem('kr_lite') === '1';
    // marked as "loading" until the page has run for a while; a crash leaves the mark behind
    ls.setItem(K, JSON.stringify({ p:page, t:now }));
    var ok = function () { try { ls.setItem(K, JSON.stringify({ p:page, t:now, ok:1 })); } catch (e) {} };
    setTimeout(ok, 45000); addEventListener('pagehide', ok);
    if (window.KR_LITE) addEventListener('DOMContentLoaded', function () {
      var d = document.createElement('div');
      d.style.cssText = 'position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:99999;background:rgba(20,24,32,.92);color:#fff;font:600 14px system-ui,sans-serif;padding:9px 14px;border-radius:12px;box-shadow:0 4px 14px rgba(0,0,0,.4);max-width:92vw;text-align:center';
      d.innerHTML = (fresh ? 'This iPad ran out of memory, so <b>Lite mode</b> is on now. ' : '<b>Lite mode</b> is on (lighter graphics). ') + '<u style="cursor:pointer">Turn off</u> <span style="opacity:.6;margin-left:8px;cursor:pointer">✕</span>';
      d.querySelector('u').onclick = function () { ls.setItem('kr_lite', '0'); location.reload(); };
      d.querySelector('span').onclick = function () { d.remove(); };
      document.body.appendChild(d); setTimeout(function () { d.remove(); }, fresh ? 15000 : 6000);
    });
  } catch (e) {}
})();
/* Loading helper: if something goes wrong or loading gets stuck, show what it was on screen,
   so it can be read off any device (no developer tools needed). */
(function () {
  try {
    var errs = [], pend = {}, done = 0, t0 = Date.now(), box = null;
    var short = function (u) { u = String(u); return u.replace(location.origin, '').split('?')[0].slice(-60); };
    var show = function (title) {
      if (!document.body) return;
      if (!box) { box = document.createElement('div'); box.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:100000;background:rgba(120,10,20,.94);color:#fff;font:13px/1.4 ui-monospace,Menlo,monospace;padding:10px 12px;border-radius:10px;max-height:45vh;overflow:auto;white-space:pre-wrap'; box.onclick = function () { box.remove(); box = null; }; document.body.appendChild(box); }
      var p = Object.keys(pend);
      box.textContent = title + '\n' + navigator.userAgent.replace(/.*OS ([\d_]+).*/, 'iOS $1') + ' · ' + Math.round((Date.now() - t0) / 1000) + 's · files done ' + done +
        (p.length ? '\nStill loading: ' + p.slice(0, 6).map(short).join(', ') : '') + (errs.length ? '\nErrors:\n- ' + errs.slice(-6).join('\n- ') : '') + '\n(tap to hide)';
    };
    window.krDiag = show;
    addEventListener('error', function (e) {
      if (e.target && e.target !== window && (e.target.src || e.target.href)) errs.push('file failed: ' + short(e.target.src || e.target.href));
      else errs.push((e.message || 'error') + (e.filename ? ' @' + short(e.filename) + ':' + e.lineno : ''));
      show('⚠ Something went wrong');
    }, true);
    addEventListener('unhandledrejection', function (e) { var r = e.reason; errs.push('promise: ' + (r && (r.message || r.type) || String(r)).slice(0, 160)); show('⚠ Something went wrong'); });
    var track = function (u) { pend[u] = 1; return function (ok) { delete pend[u]; done++; if (ok === false) { errs.push('file failed: ' + short(u)); } }; };
    var X = XMLHttpRequest.prototype, oo = X.open, os = X.send;
    X.open = function (m, u) { this.__u = u; return oo.apply(this, arguments); };
    X.send = function () { var fin = track(this.__u), x = this; x.addEventListener('loadend', function () { fin(x.status > 0 && x.status < 400); }); return os.apply(this, arguments); };
    if (window.fetch) { var of = window.fetch; window.fetch = function (r) { var u = typeof r === 'string' ? r : r && r.url, fin = track(u); return of.apply(this, arguments).then(function (res) { fin(res.ok || res.type === 'opaque'); return res; }, function (er) { fin(false); throw er; }); }; }
    // if the page is still loading files after 40 seconds, say which ones
    setTimeout(function () { var p = Object.keys(pend).filter(function (u) { return !/supabase|realtime|\/api\//.test(u); }); if (p.length || errs.length) show('⏳ Loading is taking very long'); }, 40000);
  } catch (e) {}
})();
/* Safari "Page Zoom" set above 100% for this site makes the whole game too big. A page can't undo that,
   but it can notice it (the page is narrower than the screen) and say how to fix it. */
(function () {
  try {
    var check = function () {
      var land = innerWidth > innerHeight, sw = land ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
      var z = sw / innerWidth; if (!(z > 1.12) || document.getElementById('krZoom')) return;
      var d = document.createElement('div'); d.id = 'krZoom';
      d.style.cssText = 'position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:100002;background:#ffd23f;color:#1a1200;font:700 15px system-ui,sans-serif;padding:10px 14px;border-radius:12px;box-shadow:0 6px 20px rgba(0,0,0,.4);max-width:94vw;text-align:center';
      d.innerHTML = '🔍 Safari is zoomed in to about ' + Math.round(z * 100) + '% on this site.<br>Tap <b>aA</b> in the address bar, then the small <b>A</b> until it says <b>100%</b>. <u style="cursor:pointer;margin-left:6px">OK</u>';
      d.querySelector('u').onclick = function () { d.remove(); };
      document.body.appendChild(d);
    };
    addEventListener('load', function () { setTimeout(check, 1500); });
  } catch (e) {}
})();
/* updates are required: when a new version is out, everyone moves to it (a short notice, then the page reloads) */
(function () {
  // never interrupt a game in progress: wait until they're back on a menu (or the match ends)
  function busy() {
    try {
      if (document.hidden) return false;
      if (typeof G !== 'undefined' && G && typeof G.state === 'string' && /play|talk|cut|count|drive|race|pause/.test(G.state)) return true;
      if (typeof S !== 'undefined' && S && typeof S.state === 'string' && /play|kickoff|goal|half|setpiece|replay/.test(S.state)) return true;
    } catch (e) {}
    return false;
  }
  var waiting = null;
  function go(ver) {
    if (busy()) {
      if (!waiting) { waiting = setInterval(function () { if (!busy()) { clearInterval(waiting); waiting = null; go(ver); } }, 3000);
        var c = document.createElement('div'); c.id = 'krUpdChip'; c.textContent = '✨ Update ready: it installs when you finish this game';
        c.style.cssText = 'position:fixed;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:100006;background:rgba(10,14,30,.85);color:#fff;font:700 13px system-ui,sans-serif;padding:7px 14px;border-radius:20px;pointer-events:none';
        (document.body || document.documentElement).appendChild(c); setTimeout(function () { c.remove(); }, 6000); }
      return;
    }
    if (document.getElementById('krUpd')) return;
    // never loop: reload at most once a minute (slow WiFi can make the page look "old" again right after reloading)
    var last = 0, lastV = ''; try { last = +sessionStorage.getItem('kr_upd_t') || 0; lastV = sessionStorage.getItem('kr_upd_v') || ''; } catch (e) {}
    if (Date.now() - last < 60000 || (ver && ver === lastV)) return;
    try { sessionStorage.setItem('kr_upd_t', String(Date.now())); if (ver) sessionStorage.setItem('kr_upd_v', ver); } catch (e) {}
    var d = document.createElement('div'); d.id = 'krUpd';
    d.style.cssText = 'position:fixed;inset:0;z-index:100006;background:rgba(10,14,30,.94);color:#fff;font:800 20px system-ui,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:20px';
    d.innerHTML = '✨ Updating to the new version…<br><small style="font-weight:600;font-size:14px;opacity:.8">Your saved progress is kept</small>';
    (document.body || document.documentElement).appendChild(d);
    setTimeout(function () { location.reload(); }, 2500);
  }
  // (the offline helper's "you got the saved copy" note no longer forces a reload: on slow WiFi that fired every time a big game loaded.
  //  Only a real new version, put online while you're playing, moves everyone over.)
  // also check every few minutes (and when you come back to the tab) whether a newer version has been put online.
  // Every page carries the stamp of the build it came from (KR_BUILD); version.json has the newest one.
  var busy = false;
  function check() {
    if (busy || navigator.onLine === false || !window.KR_BUILD) return; busy = true;
    fetch('/version.json?t=' + Date.now(), { cache:'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      busy = false; if (!j || !j.v || j.v === window.KR_BUILD) return;
      try { navigator.serviceWorker && navigator.serviceWorker.getRegistration().then(function (g) { g && g.update(); }); } catch (e) {}
      go(j.v);
    }).catch(function () { busy = false; });
  }
  setTimeout(check, 4000); setInterval(check, 180000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
})();

/* "Forget this device": signs out and wipes everything the games saved on this device (for a borrowed iPad).
   Progress saved to your account stays safe and comes back when you sign in somewhere else. */
window.KR_FORGET = async function () {
  if (!confirm('Forget this device?\n\nThis signs you out and deletes everything the games saved on THIS device (saves, settings, offline copies). Anything saved to your account stays safe.')) return;
  try { const c = window.KR_CLI ? await window.KR_CLI() : (window.SOC && SOC.sb); if (c && c.auth) await c.auth.signOut(); } catch (e) {}
  try { localStorage.clear(); } catch (e) {} try { sessionStorage.clear(); } catch (e) {}
  try { if (indexedDB.databases) { const dbs = await indexedDB.databases(); await Promise.all(dbs.map(d => new Promise(r => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = () => r(); }))); } } catch (e) {}
  try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch (e) {}
  try { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.unregister())); } catch (e) {}
  try { document.cookie.split(';').forEach(c => { document.cookie = c.split('=')[0].trim() + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/'; }); } catch (e) {}
  document.body.innerHTML = '<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#0b1020;color:#fff;font:800 22px system-ui;text-align:center;padding:20px">✅ This device has been forgotten.<br><small style="font-weight:600;font-size:15px;opacity:.8">You are signed out and nothing from the games is left on it. You can close this tab.</small></div>';
};
if (/[?&]forget=1/.test(location.search)) addEventListener('load', () => setTimeout(() => window.KR_FORGET(), 300));
