/* ================= 1v1 Duels: rounds, first to 5. Each round both players get the same random loadout, one life each ================= */
const DUEL_MAPS = ['arena', 'brawl', 'onyx', 'editor', 'sandbox', 'playground', 'backrooms', 'chess', 'graveyard', 'museum', 'delta', 'iceberg'];
const DUEL_PRI = ['scout', 'viper', 'ar', 'burst', 'shotgun', 'minigun', 'rpg', 'glauncher', 'flamer', 'energy', 'paint', 'longbow', 'permafrost', 'phantom', 'bow', 'apex'];
const DUEL_SEC = ['revolver', 'handgun', 'burstp', 'uzi', 'shorty', 'daggers', 'flare', 'exogun', 'epist', 'sling'];
const DUEL_MEL = ['karambit', 'fists', 'katana', 'scythe', 'axe', 'spear', 'maul', 'trowel'];
const DUEL_UTIL = ['frag', 'molotov', 'smoke', 'flash', 'jpad', 'medkit', 'warp', 'grapple'];
MODES.duel = { n:'1v1 Duel', s:'Rounds, first to 5. Same random loadout for both', rules:{ duel:true, size:2, score:999, time:75, rounds:5 } };
const DUEL = { n:0, wins:{}, phase:'off', t:0, lo:null, ids:'' };
const duelSide = id => { const g = [...M.ents.keys()].map(i => M.gid(i)).sort(); return g.indexOf(M.gid(id)) % 2 ? 1 : -1; };
{
  // each duelist starts at the far end of their side, facing the other
  const _sp = spawnPoint;
  spawnPoint = function (e) {
    if (!G.rules.duel || !SPAWNS.length) return _sp(e);
    const ax = WORLD.teamAxis === 'z' ? 2 : 0, side = duelSide(e.id);
    const tgt = (ax ? WORLD.hz : WORLD.hx) * .42, list = SPAWNS.filter(s => s[ax] * side > 2).sort((a, b) => Math.abs(a[ax] * side - tgt) - Math.abs(b[ax] * side - tgt));
    const s = (list.length ? list : SPAWNS)[(Math.random() * Math.min(3, list.length || SPAWNS.length)) | 0];
    return new V3(s[0], s[1], s[2]);
  };
  const _rw = resetWeapons;
  resetWeapons = function (oitc) {
    _rw(oitc);
    if (G.rules.duel && DUEL.lo) { WEAP.slots = DUEL.lo.slice(0, 3); WEAP.ammo = {}; for (const id of WEAP.slots) WEAP.ammo[id] = WBY[id].mag; WEAP.slot = 0; WEAP.util = DUEL.lo[3]; WEAP.utilN = WBY[WEAP.util].util.n; WEAP.utilT = 0; equipVM(); HUD.util(); }
  };
  const _ko = onKO;
  onKO = function (ev) {
    _ko(ev);
    if (!G.rules.duel) return;
    const v = M.lid(ev.v), a = M.lid(ev.a), V = M.ents.get(v);
    if (V) V.out = true;                                   // no respawns inside a round
    if (v === 'me') $('koBan').innerHTML = `<b>Round lost</b><small>Next round in a moment…</small>`;
    if (!M.authority || DUEL.phase !== 'fight') return;
    let win = a && a !== v ? a : [...M.ents.keys()].find(id => id !== v);   // a fall or a self-KO gives the round away
    duelRoundOver(win);
  };
  const _mt = matchTick;
  matchTick = function (dt) {
    if (!G.rules.duel) return _mt(dt);
    if (M.authority) {
      // a new opponent joined (or left): start the duel over
      const ids = [...M.ents.keys()].sort().join();
      if (ids !== DUEL.ids && M.ents.size >= 2) { DUEL.ids = ids; duelReset(); }
      if (DUEL.phase === 'fight' && G.timeLeft - dt <= 0) { G.timeLeft = 0; duelRoundOver(null); }
      if (DUEL.phase === 'break') { DUEL.t -= dt; if (DUEL.t <= 0) duelNextRound(); }
      if (DUEL.phase === 'final') { DUEL.t -= dt; if (DUEL.t <= 0) { DUEL.phase = 'off'; return endMatch(M.ents.has(DUEL.winner) ? DUEL.winner : 'me'); } }
      G.timeLeft = Math.max(0.01, G.timeLeft);
    }
    const tl = G.timeLeft; G.timeLeft = Math.max(G.timeLeft, 1);   // the base timer never ends a duel
    _mt(dt);
    if (G.state === 'play') G.timeLeft = Math.max(0, tl - (M.authority ? dt : 0));
  };
}
function duelReset() { DUEL.n = 0; DUEL.wins = {}; for (const s of M.sc.values()) { s.s = 0; } duelNextRound(); }
function duelRoundOver(win) {
  DUEL.phase = 'break'; DUEL.t = 3.2;
  if (win) DUEL.wins[M.gid(win)] = (DUEL.wins[M.gid(win)] || 0) + 1;
  const msg = { t:'rend', w:win ? M.gid(win) : null, wins:DUEL.wins };
  NET.send(msg); duelShowEnd(msg);
  if (win && DUEL.wins[M.gid(win)] >= (G.rules.rounds || 5)) { DUEL.phase = 'final'; DUEL.t = 1.6; DUEL.winner = win; }
}
function duelShowEnd(m) {
  for (const [g, n] of Object.entries(m.wins || {})) { const id = M.lid(g); if (M.ents.has(id)) M.score(id).s = n; }
  HUD.board();
  const w = m.w ? M.lid(m.w) : null;
  if (!w) HUD.big('DRAW', 'Time ran out'); else if (w === 'me') { HUD.big('ROUND WON', duelScore()); sfx('medal', .7); } else HUD.big('ROUND LOST', duelScore());
}
const duelScore = () => { const me = M.score('me').s || 0; let them = 0; for (const [id, s] of M.sc) if (id !== 'me' && M.ents.has(id)) them = Math.max(them, s.s || 0); return `${me} – ${them} · first to ${G.rules.rounds || 5}`; };
function duelNextRound() {
  DUEL.n++;
  const lo = [pick(DUEL_PRI), pick(DUEL_SEC), pick(DUEL_MEL), pick(DUEL_UTIL)];
  const msg = { t:'rnd', n:DUEL.n, lo, wins:DUEL.wins };
  NET.send(msg); duelRound(msg);
}
function duelRound(m) {
  DUEL.n = m.n; DUEL.lo = m.lo; DUEL.wins = m.wins || {}; DUEL.phase = 'fight';
  G.timeLeft = G.rules.time || 75;
  for (const p of PROJ) if (p.mesh) p.mesh.removeFromParent(); PROJ.length = 0; clearFx();
  for (const e of M.ents.values()) { e.out = false; if (e.bot) e.w = m.lo[0]; if (M.owns(e.id)) spawnEnt(e); }
  for (const [g, n] of Object.entries(DUEL.wins)) { const id = M.lid(g); if (M.ents.has(id)) M.score(id).s = n; }
  HUD.board();
  HUD.big('ROUND ' + m.n, m.lo.slice(0, 3).map(id => WBY[id].n).join(' · '));
}
NETX.rnd = m => { DUEL.phase = 'fight'; duelRound(m); };
NETX.rend = m => { DUEL.phase = 'break'; duelShowEnd(m); };
{
  // duels pick small maps, start their first round, and skip power-ups
  const _sm = startMatch;
  startMatch = function (mode, rules, online) {
    if (mode === 'duel') { rules = Object.assign({}, rules || {}); if (!rules.map) rules.map = pick(DUEL_MAPS.filter(m => m !== WORLD.id)); }
    DUEL.phase = 'off'; DUEL.ids = ''; DUEL.lo = null; DUEL.wins = {};
    const r = _sm(mode, rules, online);
    if (G.rules.duel) { PU.clear(); if (M.authority) { DUEL.ids = [...M.ents.keys()].sort().join(); duelReset(); } }
    return r;
  };
  const _rm = rematch;
  rematch = function (map) { _rm(map); if (G.rules.duel) { PU.clear(); DUEL.phase = 'off'; if (M.authority) { DUEL.ids = [...M.ents.keys()].sort().join(); duelReset(); } } };
}
