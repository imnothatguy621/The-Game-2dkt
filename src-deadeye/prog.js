/* ================= progression: credits, Armory, mastery camos, reticles, stats, cloud save, leaderboards ================= */
const RET_SHAPES = ['cross', 'dot', 'circle', 'chevron', 'mil'];
const RET_COLS = ['#ffffff', '#4ea1ff', '#ff8a3d', '#ffc83d', '#4ade80', '#f05252'];
const PROG = (() => {
  const KEY = 'dp_prog';
  const fresh = () => ({ v:1, credits:300, owned:['scout', 'revolver', 'karambit'], lo:{ primary:'scout', secondary:'revolver', melee:'karambit', util:'frag' }, camo:{}, ws:{}, ret:{ shape:'cross', color:'#ffffff', zoom:0 }, tot:{ kills:0, deaths:0, hs:0, wins:0, matches:0, longest:0, best:0, air:0 }, t:0 });
  let D = fresh();
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.v === 1) D = Object.assign(fresh(), s); } catch (e) {}
  let pushT = null;
  const P = {
    get data() { return D; },
    save() { D.t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} clearTimeout(pushT); pushT = setTimeout(() => P.push(), 2500); },
    name() { return (window.SOC && SOC.username && SOC.username()) || D.guest || (D.guest = 'Player' + (1000 + ((Math.random() * 9000) | 0))); },
    loadout() { const L = D.lo; if (!L.melee || !WBY[L.melee]) L.melee = 'karambit'; if (!L.util || !WBY[L.util]) L.util = 'frag'; if (!WBY[L.primary] || WBY[L.primary].slot !== 'pri') L.primary = 'scout'; if (!WBY[L.secondary] || WBY[L.secondary].slot !== 'sec') L.secondary = 'revolver'; return L; },
    credits() { return D.credits; },
    owns(id) { return D.owned.includes(id) || WBY[id].cost === 0; },
    buy(id) { const w = WBY[id]; if (P.owns(id) || D.credits < w.cost) return false; D.credits -= w.cost; D.owned.push(id); P.save(); return true; },
    equip(id) { const w = WBY[id]; if (!P.owns(id)) return; D.lo[{ pri:'primary', sec:'secondary', mel:'melee', util:'util' }[w.slot]] = id; P.save(); },
    ws(id) { return D.ws[id] || (D.ws[id] = { k:0, hs:0, air:0 }); },
    camoOk(id, c) { const C = CAMOS.find(x => x.id === c); if (!C || !C.need) return true; const s = P.ws(id); return (C.need.kills == null || s.k >= C.need.kills) && (C.need.hs == null || s.hs >= C.need.hs) && (C.need.air == null || s.air >= C.need.air); },
    camoFor(id) { const c = D.camo[id] || 'none'; return P.camoOk(id, c) ? c : 'none'; },
    setCamo(id, c) { if (P.camoOk(id, c)) { D.camo[id] = c; P.save(); } },
    reticle() { return D.ret; },
    setRet(k, v) { D.ret[k] = v; P.save(); },
    onKill(w, info) {
      if (!WBY[w]) return; P.chal('kill', Object.assign({ w:WBY[w] }, info)); const s = P.ws(w); s.k++; if (info.head) s.hs++; if (info.air) s.air++;
      // announce a camo the moment it unlocks
      for (const C of CAMOS) if (C.need) { const n = C.need.kills ? s.k === C.need.kills : C.need.hs ? info.head && s.hs === C.need.hs : info.air && s.air === C.need.air; if (n) HUD.big(C.n.toUpperCase() + ' UNLOCKED', WBY[w].n + ' mastery camo'); }
    },
    endMatch(S) {
      D.credits += S.credits; P.chal('match', { win:S.win, kills:S.kills }); const T = D.tot;
      T.kills += S.kills; T.deaths += S.deaths; T.hs += S.hs; T.air += S.air; T.matches++; if (S.win) T.wins++; T.longest = Math.max(T.longest, S.longest); T.best = Math.max(T.best, S.best);
      P.save();
      if (window.SOC && SOC.sb && SOC.user && (performance.now() - S.t0) > 50000)
        SOC.sb.rpc('dp_submit', { m:{ kills:S.kills, deaths:S.deaths, headshots:S.hs, longest:Math.round(S.longest * 10) / 10, streak:S.best, win:!!S.win } }).then(() => {}, () => {});
    },
    // cloud save: the Armory, camos and stats follow the account
    async pull(u) {
      const c = window.SOC && SOC.sb; if (!c) return;
      const { data, error } = await c.from('profiles').select('deadeye').eq('id', u.id).maybeSingle(); if (error) return;
      const cl = data && data.deadeye;
      const mine = localStorage.getItem('dp_uid') === u.id;
      if (cl && cl.d && cl.d.v === 1 && (cl.t > (D.t || 0) || !mine)) {
        // a different account on this device: keep the bigger progress so nobody loses unlocks
        if (!mine && D.tot.matches > (cl.d.tot ? cl.d.tot.matches : 0)) { localStorage.setItem('dp_uid', u.id); P.push(); return; }
        D = Object.assign(fresh(), cl.d); try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {}
        if (window.UI) UI.refresh();
      }
      localStorage.setItem('dp_uid', u.id); P.push();
    },
    async push() {
      const c = window.SOC && SOC.sb; if (!c || !SOC.user || localStorage.getItem('dp_uid') !== SOC.user.id) return;
      try { await c.rpc('soc_save_deadeye', { data:{ d:D, t:D.t || Date.now() } }); } catch (e) {}
    },
    async board(metric, period, scope) {
      const c = window.SOC && SOC.sb; if (!c || !SOC.user) return { err:'signin' };
      const { data, error } = await c.rpc('dp_leaderboard', { metric, period, scope });
      return error ? { err:error.message } : { rows:data || [] };
    },
    /* ---------- daily challenges: 3 new ones every day, credits when done ---------- */
    daily() {
      const day = new Date().toISOString().slice(0, 10);
      if (!D.daily || D.daily.day !== day) {
        let h = 0; for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const rng = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296;
        const pool = CHALLENGES.slice(), list = [];
        while (list.length < 3 && pool.length) { const c = pool.splice(Math.floor(rng() * pool.length), 1)[0]; if (!list.some(x => x.k === c.k)) list.push({ id:c.id, k:c.k, n:c.n, goal:c.goal, r:c.r, p:0, done:false }); }
        D.daily = { day, list }; P.save();
      }
      return D.daily.list;
    },
    chal(kind, x) {
      if (window.MOD && MOD.S && Object.keys(MOD.S).some(k => k !== 'unlock' && MOD.S[k]) && MOD.admin && MOD.admin()) return;   // no challenge progress with hacks on
      let changed = false;
      for (const c of P.daily()) {
        if (c.done) continue; const def = CHALLENGES.find(d => d.id === c.id); if (!def) continue;
        const add = def.test(kind, x || {}); if (!add) continue;
        c.p = def.max ? Math.max(c.p, add) : c.p + add; changed = true;
        if (c.p >= c.goal) { c.p = c.goal; c.done = true; D.credits += c.r; if (window.HUD && HUD.big) HUD.big('CHALLENGE DONE', c.n + ' · +' + c.r + ' credits'); if (typeof sfx === 'function') sfx('streak', .7); }
      }
      if (changed) P.save();
    },
    /* ---------- rank: points from every bot or online match (not custom lobbies, Test Range or with mods on) ---------- */
    rank(rp) { rp = rp == null ? (D.rp || 0) : rp; let t = RANKS[0]; for (const r of RANKS) if (rp >= r.at) t = r; const nx = RANKS[RANKS.indexOf(t) + 1]; return { t, nx, rp }; },
    // how tough ranked bots are for this rank: 0 (Easy) at Bronze I up to 3 (Deadeye) at Unreal
    rankLevel(rp) { const R = P.rank(rp), i = RANKS.indexOf(R.t); return Math.min(3, .25 + i * (2.75 / (RANKS.length - 1))); },
    rankMatch(S, place, n) {
      const before = D.rp || 0, idx = RANKS.indexOf(P.rank(before).t);
      // placement + KOs; like Fortnite, climbing gets slower and drops get bigger the higher you are
      let d = place === 1 ? 40 : place <= Math.ceil(n / 3) ? 20 : place <= Math.ceil(n * 2 / 3) ? 2 : -10;
      d += Math.min(12, S.kills) * 2 - Math.min(10, S.deaths);
      d = d > 0 ? d * Math.max(.4, 1 - idx * .035) : d * (1 + idx * .06); d = Math.round(d);
      if (before + d < 0) d = -before;
      D.rp = before + d; P.save();
      const a = P.rank(before), b = P.rank(D.rp);
      return { d, rp:D.rp, before, up:b.t !== a.t && D.rp > before, down:b.t !== a.t && D.rp < before, rank:b, prev:a };
    },
    reticleSVG(shape, col, scope) {
      const sw = scope ? .55 : 2.5;
      const L = (x1, y1, x2, y2, w) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${w || sw}" stroke-linecap="round"/>`;
      let g = '';
      if (shape === 'dot') g = `<circle cx="50" cy="50" r="${scope ? 1.1 : 3.2}" fill="${col}"/>`;
      else if (shape === 'circle') g = `<circle cx="50" cy="50" r="${scope ? 9 : 12}" fill="none" stroke="${col}" stroke-width="${sw}"/><circle cx="50" cy="50" r="1.6" fill="${col}"/>`;
      else if (shape === 'chevron') g = `<polyline points="${scope ? '42,58 50,50 58,58' : '40,60 50,50 60,60'}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      else if (shape === 'mil') { g = L(50, 2, 50, 98, scope ? .35 : 1) + L(2, 50, 98, 50, scope ? .35 : 1); for (const d of [-30, -20, -10, 10, 20, 30]) g += `<circle cx="${50 + d}" cy="50" r="${scope ? .8 : 1.4}" fill="${col}"/><circle cx="50" cy="${50 + d}" r="${scope ? .8 : 1.4}" fill="${col}"/>`; }
      else g = scope ? L(50, 4, 50, 46.5) + L(50, 53.5, 50, 96) + L(4, 50, 46.5, 50) + L(53.5, 50, 96, 50) + L(50, 4, 50, 30, 1.6) + L(50, 70, 50, 96, 1.6) + L(4, 50, 30, 50, 1.6) + L(70, 50, 96, 50, 1.6) + `<circle cx="50" cy="50" r=".6" fill="${col}"/>` : L(50, 30, 50, 43) + L(50, 57, 50, 70) + L(30, 50, 43, 50) + L(57, 50, 70, 50);
      return `<svg viewBox="0 0 100 100" style="filter:drop-shadow(0 0 2px rgba(0,0,0,.9))">${g}</svg>`;
    },
  };
  return P;
})();

const CHALLENGES = [
  { id:'k10', k:'kills', n:'Get 10 KOs', goal:10, r:200, test:(k) => k === 'kill' ? 1 : 0 },
  { id:'k25', k:'kills', n:'Get 25 KOs', goal:25, r:400, test:(k) => k === 'kill' ? 1 : 0 },
  { id:'hs5', k:'hs', n:'Land 5 headshot KOs', goal:5, r:250, test:(k, x) => k === 'kill' && x.head ? 1 : 0 },
  { id:'hs12', k:'hs', n:'Land 12 headshot KOs', goal:12, r:450, test:(k, x) => k === 'kill' && x.head ? 1 : 0 },
  { id:'win1', k:'win', n:'Win a match', goal:1, r:300, test:(k, x) => k === 'match' && x.win ? 1 : 0 },
  { id:'win2', k:'win', n:'Win 2 matches', goal:2, r:500, test:(k, x) => k === 'match' && x.win ? 1 : 0 },
  { id:'play3', k:'play', n:'Finish 3 matches', goal:3, r:200, test:(k) => k === 'match' ? 1 : 0 },
  { id:'snip', k:'cat', n:'5 KOs with a sniper', goal:5, r:250, test:(k, x) => k === 'kill' && x.w && x.w.cat === 'sniper' ? 1 : 0 },
  { id:'shot', k:'cat', n:'5 KOs with a shotgun', goal:5, r:250, test:(k, x) => k === 'kill' && x.w && x.w.pellets ? 1 : 0 },
  { id:'auto', k:'cat', n:'8 KOs with an automatic gun', goal:8, r:250, test:(k, x) => k === 'kill' && x.w && (x.w.fire === 'auto' || x.w.fire === 'spin') ? 1 : 0 },
  { id:'mel', k:'mel', n:'3 melee KOs', goal:3, r:300, test:(k, x) => k === 'kill' && x.w && x.w.fire === 'melee' ? 1 : 0 },
  { id:'air', k:'air', n:'2 mid-air KOs', goal:2, r:300, test:(k, x) => k === 'kill' && x.air ? 1 : 0 },
  { id:'far', k:'far', n:'A KO from 40 m or further', goal:1, r:250, test:(k, x) => k === 'kill' && x.dist >= 40 ? 1 : 0 },
  { id:'st5', k:'streak', n:'Get a 5 KO streak', goal:5, r:350, max:true, test:(k, x) => k === 'streak' ? x.n : 0 },
  { id:'m15', k:'match', n:'10 KOs in one match', goal:10, r:350, max:true, test:(k, x) => k === 'match' ? x.kills : 0 },
];
// Fortnite-style ranks: 5 tiers with 3 divisions each (100 RP per division), then Elite, Champion and Unreal
const RANKS = (() => {
  const T = [['Bronze', '#c98a52', '🥉'], ['Silver', '#c9d3de', '🥈'], ['Gold', '#ffc83d', '🥇'], ['Platinum', '#5fe0d0', '💠'], ['Diamond', '#6fa8ff', '💎']], R = [];
  T.forEach(([n, c, i], k) => ['I', 'II', 'III'].forEach((dv, j) => R.push({ n:n + ' ' + dv, tier:n, at:(k * 3 + j) * 100, c, i })));
  R.push({ n:'Elite', tier:'Elite', at:1500, c:'#b06bff', i:'🔮' }, { n:'Champion', tier:'Champion', at:1800, c:'#ff8a3d', i:'🔥' }, { n:'Unreal', tier:'Unreal', at:2200, c:'#ff4fa8', i:'👑' });
  return R;
})();
