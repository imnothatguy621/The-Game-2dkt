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
