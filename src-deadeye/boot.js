/* ================= boot + shared account adapter ================= */
setupPost(); dynInit(); resize();
try { loadMap(SET.map && SET.map !== 'random' && MAPS[SET.map] ? SET.map : 'foundry'); } catch (e) { console.warn('map', e); }
M.ents.set('me', ME);
UI.show('menu');
loadAssets();
requestAnimationFrame(frame);
{ const bt = document.getElementById('boot'); if (bt) bt.remove(); }
// touch extras: pause and scoreboard buttons
$('tPause').addEventListener('click', () => openPause());
$('tBoard').addEventListener('touchstart', e => { IN.board = true; e.preventDefault(); }, { passive:false });
$('tBoard').addEventListener('touchend', () => { IN.board = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play' && !G.online) openPause(); });
// a hidden tab gets no animation frames; keep an online match running (you might be the host) on a timer instead
let hidT = performance.now();
setInterval(() => { const now = performance.now(); if (document.hidden && NET.role !== 'off') { let dt = (now - hidT) / 1000; while (dt > 0) { const s = Math.min(.05, dt); simStep(s, now); dt -= s; } } hidT = now; }, 100);
window.__DP = { G, M, ME, NET, UI, PROG, WEAP, startMatch, leaveMatch, SET };

(() => {
  const SB_URL = 'https://drfazxushjlsmumphpkb.supabase.co', SB_KEY = 'sb_publishable_pX_ztQJ49PakWIihig4m1g_exzN71Ie';
  let acct = null;
  const loadSupabase = () => window.supabase ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js'; s.async = true; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  window.SOC_ADAPTER = {
    game:'deadeye',
    async getClient() {
      if (acct) return acct;
      await loadSupabase();
      acct = window.supabase.createClient(SB_URL, SB_KEY, { auth:{ persistSession:true, autoRefreshToken:true, detectSessionInUrl:true } });
      if (/access_token|code=/.test(location.hash + location.search)) setTimeout(() => history.replaceState(null, '', location.pathname + (new URLSearchParams(location.search).get('room') ? '?room=' + new URLSearchParams(location.search).get('room') : '')), 1500);
      return acct;
    },
    visible:() => G.state === 'menu' && UI.cur === 'menu',
    myRoom:() => NET.role !== 'off' && !NET.pub ? NET.code : '',
    specRoom:() => NET.role !== 'off' ? NET.code : '',   // public rooms too: the admin can spectate any match
    roomPlayers:() => [...M.ents.values()].filter(e => e !== ME && !e.bot && !e.isBot).map(e => e.name),
    async host() {
      if (NET.role === 'host' && !NET.pub) return NET.code;
      if (G.state !== 'menu') leaveMatch();
      const code = newCode(); UI.show(null);
      const r = await netHost(code, UI.custom.mode, UI.customRules(), false);
      if (r !== 'ok') { UI.show('menu'); return ''; }
      return code;
    },
    async join(code) { if (G.state !== 'menu') leaveMatch(); UI.show(null); const r = await netJoin(code); if (r !== 'ok') { UI.show('menu'); UI.toast('Could not join that lobby.'); } },
    onSignedIn(u) { PROG.pull(u).then(() => UI.refresh(), () => {}); setTimeout(() => UI.refresh(), 600); },
    onSignedOut() { try { localStorage.removeItem('dp_uid'); } catch (e) {} UI.refresh(); },
  };
})();
