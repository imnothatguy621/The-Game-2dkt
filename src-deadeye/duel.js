/* ================= 1v1 Duels: rounds, first to 5. Each round both players get the same random loadout, one life each ================= */
const DUEL_MAPS = ['crossfire', 'crossfire', 'crossfire', 'arena', 'brawl', 'onyx', 'editor', 'sandbox', 'playground', 'backrooms', 'chess', 'graveyard', 'museum', 'delta', 'iceberg'];
const DUEL_PRI = ['scout', 'viper', 'ar', 'burst', 'shotgun', 'minigun', 'rpg', 'glauncher', 'flamer', 'energy', 'paint', 'longbow', 'permafrost', 'phantom', 'bow', 'apex'];
const DUEL_SEC = ['revolver', 'handgun', 'burstp', 'uzi', 'shorty', 'daggers', 'flare', 'exogun', 'epist', 'sling'];
const DUEL_MEL = ['karambit', 'fists', 'katana', 'scythe', 'axe', 'spear', 'maul', 'trowel'];
const DUEL_UTIL = ['frag', 'molotov', 'smoke', 'flash', 'jpad', 'medkit', 'warp', 'grapple'];
// Crossfire Court: built for 1v1. Mirrored front-to-back and side-to-side, so neither spawn has an edge.
// A raised middle you reach by jump pads or ramps, two-storey towers in the corners, side catwalks and plenty of cover.
function buildCrossfire() {
  const hx = 22, hz = 30, W = MAT.wall, T = MAT.trim;
  floorMesh(hx, hz); perim(hx, hz, 6, W, MAT.orange);
  // the middle: a 3 m platform with ramps up both open sides and low walls to fight over
  bx(-4, 4, 0, 3, -4, 4, MAT.blue, { cap:MAT.white });
  rp(4, 11, -1.6, 1.6, 'x', 3, 0, T); rp(-11, -4, -1.6, 1.6, 'x', 0, 3, T);
  for (const b of [1, -1]) cover(0, b * 3.4, 4, 'x', 1.1, MAT.dark);
  sym4((a, b) => {
    // corner towers: a box you can stand in, a flat roof, a ramp up the back
    bx(a * 11, a * 17, 0, 3.2, b * 12, b * 13, W, { cap:T }); bx(a * 16.6, a * 17, 0, 3.2, b * 13, b * 17, W);
    slab(a * 10.6, a * 17.4, b * 12, b * 17.4, 3.5, MAT.metal, .3);
    { const z0 = Math.min(b * 14.2, b * 16.6), z1 = Math.max(b * 14.2, b * 16.6); if (a > 0) rp(17.6, 21.6, z0, z1, 'x', 3.5, 0, T); else rp(-21.6, -17.6, z0, z1, 'x', 0, 3.5, T); }   // ramp up the outside to the roof
    bx(a * 10.6, a * 17.4, 3.5, 4.5, b * 17.1, b * 17.4, MAT.orange, { curb:false });   // railing at the back of the roof
    // side catwalks from the towers toward the middle
    slab(a * 17.4, a * 21.6, b * 3, b * 13, 3.2, MAT.metal, .3);   // joins the tower roof
    // cover: crates by the spawns, pillars along the lanes
    bc(a * 6, b * 21, 2.4, 1.2, 0, 1.3, MAT.crate); bc(a * 2.6, b * 16, 1.2, 1.2, 0, 2.6, MAT.dark);
    bc(a * 13, b * 6, 1.3, 1.3, 0, 2.2, MAT.teal); cover(a * 7, b * 9, 3, 'z', 1.2, MAT.dark);
  });
  // jump pads on each side launch you onto the middle
  for (const b of [1, -1]) { padTo(0, b * 19, 0, 0, b * 1.5, 3, 2.5); padTo(b * 9, b * 23.5, 0, b * 19.8, b * 7, 3.2, 2); }
  for (const b of [1, -1]) for (const x of [-6, 0, 6]) sp(x, 0, b * 26);
}
defMap('crossfire', 'Crossfire Court', '1v1 court: mirrored, jump pads to a raised middle, corner towers and catwalks', 'clean', { hx:22, hz:30, teamAxis:'z' }, buildCrossfire);
MODES.duel = { n:'1v1 Duel', s:'Rounds, first to 5. Pick your loadout before every round', rules:{ duel:true, size:2, score:999, time:75, rounds:5 } };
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
  const lo = [pick(DUEL_PRI), pick(DUEL_SEC), pick(DUEL_MEL), pick(DUEL_UTIL)];   // what bots (and anyone who picks nothing new) get
  const msg = { t:'rnd', n:DUEL.n, lo, wins:DUEL.wins, pick:10 };
  NET.send(msg); duelRound(msg);
}
function duelRound(m) {
  DUEL.n = m.n; DUEL.wins = m.wins || {}; DUEL.phase = m.pick ? 'pick' : 'fight'; DUEL.t = m.pick || 0; DUEL.end = performance.now() + DUEL.t * 1000; DUEL.ready = new Set();
  DUEL.lo = m.pick ? duelMyLo(m.lo) : m.lo;
  G.timeLeft = G.rules.time || 75;
  for (const p of PROJ) if (p.mesh) p.mesh.removeFromParent(); PROJ.length = 0; clearFx();
  for (const e of M.ents.values()) { e.out = false; if (e.bot) e.w = pick(DUEL_PRI); if (M.owns(e.id)) spawnEnt(e); }
  for (const [g, n] of Object.entries(DUEL.wins)) { const id = M.lid(g); if (M.ents.has(id)) M.score(id).s = n; }
  HUD.board();
  if (DUEL.phase === 'pick') duelPickOpen(); else HUD.big('ROUND ' + m.n, DUEL.lo.slice(0, 3).map(id => WBY[id].n).join(' · '));
}
/* ---------- the 10 second loadout pick before every round ---------- */
const DUEL_ROWS = [['Primary', DUEL_PRI], ['Secondary', DUEL_SEC], ['Melee', DUEL_MEL], ['Utility', DUEL_UTIL]];
// your last pick is remembered; anything missing is filled from the round's random loadout
function duelMyLo(fallback) { let lo = null; try { lo = JSON.parse(localStorage.getItem('dp_duelLo')); } catch (e) {} return DUEL_ROWS.map(([, L], i) => lo && L.includes(lo[i]) && WBY[lo[i]] ? lo[i] : fallback[i]); }
function duelPickOpen() {
  let el = $('duelPick'); if (!el) { el = document.createElement('div'); el.id = 'duelPick'; document.body.appendChild(el);
    el.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; ev.stopPropagation();
      if (b.dataset.r != null) { DUEL.lo[+b.dataset.r] = b.dataset.id; try { localStorage.setItem('dp_duelLo', JSON.stringify(DUEL.lo)); } catch (e) {} sfx('click', .4); duelPickDraw(); }
      if (b.dataset.go) duelReady(); }); }
  if (!TOUCH && document.pointerLockElement) document.exitPointerLock();
  el.hidden = false; duelPickDraw();
}
function duelPickDraw() {
  const el = $('duelPick'); if (!el) return;
  el.innerHTML = `<div class="dpHead"><b>ROUND ${DUEL.n}</b><span>Pick your loadout</span><i id="dpT">${Math.ceil(DUEL.t)}</i></div>` +
    DUEL_ROWS.map(([nm, L], r) => `<div class="dpRow"><h4>${nm}</h4><div>${L.filter(id => WBY[id]).map(id => `<button data-r="${r}" data-id="${id}" class="${DUEL.lo[r] === id ? 'on' : ''}">${WBY[id].n}</button>`).join('')}</div></div>`).join('') +
    `<button class="dpGo" data-go="1">${DUEL.ready && DUEL.ready.has('me') ? 'Waiting for the other player…' : 'READY'}</button>`;
}
function duelPickClose() { const el = $('duelPick'); if (el) el.hidden = true; }
function duelReady() {
  if (!DUEL.ready || DUEL.phase !== 'pick') return; DUEL.ready.add('me'); duelPickDraw();
  if (!TOUCH) lockPointer();
  if (!M.authority) NET.send({ t:'dready' });
}
// everyone ready (bots always are) or time is up: fight
function duelAllReady() { for (const e of M.ents.values()) { if (e.bot) continue; if (e === ME ? !DUEL.ready.has('me') : !DUEL.ready.has(M.gid(e.id))) return false; } return true; }
function duelGo() {
  if (DUEL.phase !== 'pick') return; DUEL.phase = 'fight'; G.timeLeft = G.rules.time || 75; duelPickClose();
  resetWeapons(false); HUD.ammo(); HUD.big('FIGHT!', DUEL.lo.slice(0, 3).map(id => WBY[id].n).join(' · ')); sfx('medal', .6);
}
NETX.dready = (m, from) => { if (DUEL.ready && from) DUEL.ready.add(from); };
NETX.dgo = () => duelGo();
{
  // while picking: stand still and hold fire; bots wait too
  const _mp = movePlayer; movePlayer = function (dt, pad) { if (G.rules.duel && DUEL.phase === 'pick') { ME.vel.set(0, ME.vel.y, 0); IN.jumpPress = false; return _mp(dt, null); } return _mp(dt, pad); };
  const _wt = weaponTick; weaponTick = function (dt) { if (G.rules.duel && DUEL.phase === 'pick') { IN.fire = false; IN.firePress = false; IN.meleePress = false; IN.utilPress = false; return; } return _wt(dt); };
  const _bt = botThink; botThink = function (e, dt) { if (G.rules.duel && DUEL.phase === 'pick') return; return _bt(e, dt); };
  const _op = openPause; openPause = function () { if (G.rules && G.rules.duel && DUEL.phase === 'pick') return; return _op(); };
  // the countdown: the host starts the fight
  const _mt = matchTick; matchTick = function (dt) {
    if (G.rules.duel && DUEL.phase === 'pick') {
      DUEL.t = (DUEL.end - performance.now()) / 1000; G.t += dt; if (!TOUCH && document.pointerLockElement && !DUEL.ready.has('me')) document.exitPointerLock();   // free the mouse to pick const t = $('dpT'); if (t) t.textContent = Math.max(0, Math.ceil(DUEL.t));
      if (M.authority && (DUEL.t <= 0 || duelAllReady())) { NET.send({ t:'dgo' }); duelGo(); }
      G.timeLeft = G.rules.time || 75; return;
    }
    return _mt(dt);
  };
  const _em = endMatch; endMatch = function () { duelPickClose(); return _em.apply(this, arguments); };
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
