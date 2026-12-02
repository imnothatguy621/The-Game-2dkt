/* ================= online play: PeerJS star (host relays + runs bots), public quick play, private lobbies ================= */
const NETX = {};   // extra message handlers (fx.js)
const NET = {
  role:'off', myId:null, peer:null, conns:new Map(), host:null, code:'', pub:false, t:0, err:'', names:new Map(),
  send(msg) {
    if (this.role === 'host') { if (msg.t === 'dmg') { const c = this.conns.get(msg.to); if (c && c.open) c.send(msg); } else this.bcast(msg); }
    else if (this.role === 'guest' && this.host && this.host.open) this.host.send(msg);
  },
  bcast(msg, except) { if (this.role !== 'host') return; for (const [id, c] of this.conns) if (id !== except && c.open) try { c.send(msg); } catch (e) {} },
  tick(dt) {
    if (this.role === 'off') return;
    this.t += dt;
    if (this.role === 'host' && this.t >= 1 / 15) {
      this.t = 0; if (this.conns.size) this.bcast(snapshot());
      // drop players we have not heard from for 10 seconds
      const now = performance.now(); for (const [id, c] of this.conns) if (now - (c._seen || now) > 10000) { try { c.close(); } catch (e) {} c._gone && c._gone(); }
    }
    if (this.role === 'guest' && this.t >= 1 / 20) { this.t = 0; this.send({ t:'p', s:entState(ME) }); }
  },
};
M.netFx = fx => { if (NET.role === 'off') return; fx.by = M.gid(fx.by || 'me'); NET.send(Object.assign({ t:'fx' }, fx)); };
const r2 = v => Math.round(v * 100) / 100;
function entState(e) { return [r2(e.pos.x), r2(e.pos.y), r2(e.pos.z), r2(e.yaw), r2(e.pitch), (e.alive ? 1 : 0) | (e.onGround ? 2 : 0) | (e.scoped ? 4 : 0) | (e.crouch ? 8 : 0) | ((e === ME ? ME.slide > 0 : e.slide) ? 16 : 0) | (e.out ? 32 : 0) | (e.burnT > 0 ? 64 : 0) | (e.frozeT > 0 ? 128 : 0) | (e.shield > 0 ? 256 : 0), e.w, e.camo, r2(e.vel.x), r2(e.vel.y), r2(e.vel.z)]; }
function applyState(e, s) {
  if (!e.tgt) { e.tgt = new V3(); e.pos.set(s[0], s[1], s[2]); }
  e.tgt.set(s[0], s[1], s[2]); e.tgtYaw = s[3]; e.tgtPitch = s[4]; e.tgtV = new V3(s[8], s[9], s[10]);
  const f = s[5]; const was = e.alive; e.alive = !!(f & 1); e.onGround = !!(f & 2); e.air = !e.onGround; e.scoped = !!(f & 4); e.crouch = !!(f & 8); e.slide = !!(f & 16); e.out = !!(f & 32); e.burnVis = !!(f & 64); e.frozeVis = !!(f & 128); e.shieldVis = !!(f & 256);
  if (!was && e.alive) { e.pos.copy(e.tgt); e.prot = 1.2; }
  if (WBY[s[6]]) e.w = s[6]; if (s[7]) e.camo = s[7];
}
const meta = e => ({ id:M.gid(e.id), name:e.name, team:e.team, col:e.col, w:e.w, camo:e.camo, bot:!!e.bot });
function snapshot() {
  const sc = {}; for (const [id, s] of M.sc) sc[M.gid(id)] = [s.k, s.d, s.hs, Math.floor(s.s)];
  return { t:'st', tl:Math.round(G.timeLeft), ts:M.ts.map(Math.floor), h:M.holder, e:[...M.ents.values()].map(e => [M.gid(e.id), ...entState(e)]), sc };
}
function upsertEnt(m) {
  const id = M.lid(m.id); if (id === 'me') { ME.team = m.team; return; }
  let e = M.ents.get(id);
  if (!e) e = makeEnt(id, { name:m.name, team:m.team, col:m.col, w:m.w, camo:m.camo, alive:false, isBot:!!m.bot });
  else if (e.team !== m.team || e.name !== m.name) { e.team = m.team; e.name = m.name; disposeOp(e.av); e.av = buildOperator(G.rules.teams ? TEAM_COLS[e.team] : e.col, e.name, e.w, e.camo); }
  return e;
}
function renderFx(m) {
  const by = M.lid(m.by); if (by === 'me') return;
  const w = WBY[m.w];
  if (m.k === 'shot' && w) {
    const o = new V3(m.o[0], m.o[1], m.o[2]); sfxAt(w.snd, o, w.silent ? .25 : .9);
    if (!w.silent && !w.melee) burst(o, 0xffc860, 3, 1.5, .08, .7);
    if (w.proj && m.d) { const d = new V3(m.d[0], m.d[1], m.d[2]); const sp = w.proj.speed * (m.p == null ? 1 : lerp(.35, 1, m.p)); spawnProj(by, w, o.clone().addScaledVector(d, w.slot === 'util' ? .5 : .6), d.multiplyScalar(sp), m.p); }
  } else if (m.k === 'tr') { const a = new V3(...m.a), b = new V3(...m.b); tracer(a, b, w && w.beam ? w.beam : w && w.rail ? 0x7cf7ff : w && w.chain ? 0x8fb4ff : w && w.id === 'grapple' ? 0xd8dde6 : 0xfff2a8, w && w.rail ? .5 : w && w.id === 'grapple' ? 1 : .2); burst(b, 0xfff2a8, 3, 3, .2, .5);
    // a near miss whizzes past you
    const ab = b.clone().sub(a), t = clamp(camera.position.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1); if (a.clone().addScaledVector(ab, t).distanceTo(camera.position) < 2.2 && ME.alive) sfx('whiz', .5);
  } else if (m.k === 'zap') zap(new V3(...m.a), new V3(...m.b), m.c);
  else if (m.k === 'flame') flameFx(new V3(...m.o), new V3(...m.d));
  else if (m.k === 'wall') buildWall(m.p[0], m.p[1], m.p[2], m.y, by);
  else if (m.k === 'jpad') dropPad(m.p[0], m.p[1], m.p[2]);
  else if (m.k === 'horn') sfxAt('horn', new V3(...m.o), 1);
}

/* ---------- connection plumbing ---------- */
function netLoadLib() {
  const get = () => window.Peer || (window.peerjs && (window.peerjs.Peer || window.peerjs.default));
  if (get()) return Promise.resolve(get());
  const urls = ['https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'];
  return new Promise((res, rej) => {
    let i = 0;
    const next = () => { if (i >= urls.length) { rej(new Error('lib')); return; } const sc = document.createElement('script'); sc.src = urls[i++]; sc.async = true; sc.onload = () => get() ? res(get()) : next(); sc.onerror = () => { sc.remove(); next(); }; document.head.appendChild(sc); };
    next();
  });
}
function netOpenPeer(Peer, id) {
  return new Promise(res => {
    let done = false; const p = id ? new Peer(id, { debug:0 }) : new Peer({ debug:0 });
    const fin = v => { if (done) return; done = true; clearTimeout(to); res(v); };
    const to = setTimeout(() => { try { p.destroy(); } catch (e) {} fin({ err:'timeout' }); }, 14000);
    p.on('open', () => fin({ peer:p }));
    p.on('error', e => { if (done) return; try { p.destroy(); } catch (_) {} fin({ err:(e && e.type) || 'error' }); });
  });
}
const PID = code => 'dpro-' + code.toLowerCase();
function newCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[(Math.random() * A.length) | 0]; return s; }
function netLeave(why) {
  const was = NET.role;
  try { if (NET.host) NET.host.close(); } catch (e) {}
  for (const c of NET.conns.values()) try { c.close(); } catch (e) {}
  try { if (NET.peer) NET.peer.destroy(); } catch (e) {}
  Object.assign(NET, { role:'off', myId:null, peer:null, host:null, code:'', pub:false }); NET.conns = new Map();
  if (why && was !== 'off') UI.toast(why);
}

/* ---------- host ---------- */
async function netHost(code, mode, rules, pub) {
  netLeave();
  UI.busy('Opening your lobby…');
  let Peer; try { Peer = await netLoadLib(); } catch (e) { UI.busy(null); UI.toast('Could not load online play. Check your internet.'); return 'lib'; }
  const r = await netOpenPeer(Peer, PID(code));
  UI.busy(null);
  if (!r.peer) return r.err === 'unavailable-id' ? 'taken' : 'error';
  Object.assign(NET, { role:'host', peer:r.peer, myId:PID(code), code, pub:!!pub }); NET.conns = new Map();
  r.peer.on('connection', c => hostConn(c));
  r.peer.on('disconnected', () => { try { r.peer.reconnect(); } catch (e) {} });
  startMatch(mode, rules, true);
  return 'ok';
}
function hostConn(c) {
  c._seen = performance.now();
  c.on('data', m => {
    if (!m || typeof m !== 'object') return;
    c._seen = performance.now();
    if (m.t === 'hello') {
      const humans = [...M.ents.values()].filter(e => !e.bot).length;
      if (humans >= (G.rules.duel ? 2 : 12) || G.state === 'over') { c.send({ t:'full' }); setTimeout(() => c.close(), 300); return; }
      NET.conns.set(c.peer, c);
      const tc = teamCounts(); const hum = [0, 0]; for (const e of M.ents.values()) if (!e.bot) hum[e.team]++;
      const team = G.rules.teams ? (hum[0] <= hum[1] ? 0 : 1) : 0;
      const name = String(m.name || 'Player').replace(/[^A-Za-z0-9_ ]/g, '').slice(0, 16) || 'Player';
      const e = makeEnt(c.peer, { name, team, col:OP_COLS[(M.ents.size * 5) % OP_COLS.length], w:WBY[m.w] ? m.w : 'scout', camo:String(m.camo || 'none').slice(0, 10), alive:false });
      fillBots();
      c.send({ t:'welcome', you:c.peer, team, mode:G.mode, rules:G.rules, tl:G.timeLeft, hill:M.hillI, ents:[...M.ents.values()].filter(o => o !== e).map(meta), code:NET.code });
      NET.bcast({ t:'join', m:meta(e) }, c.peer);
      UI.toast(`${name} joined`);
      return;
    }
    const from = c.peer, e = M.ents.get(from); if (!e) return;
    if (m.t === 'p' && Array.isArray(m.s)) applyState(e, m.s);
    else if (m.t === 'fx') { m.by = from; renderFx(m); NET.bcast(m, from); }
    else if (m.t === 'dmg') { const to = M.lid(m.to); if (M.owns(to)) applyDamage(M.ents.get(to), from, clamp(+m.dmg || 0, 0, 250), m.i || {}); else { const tc = NET.conns.get(m.to); if (tc && tc.open) tc.send(Object.assign(m, { from })); } }
    else if (m.t === 'ko') { if (M.lid(m.v) !== from) return; onKO(m); NET.bcast(m, from); }
    else if (m.t === 'spawn') { e.alive = true; e.hp = 100; e.prot = 1.2; NET.bcast({ t:'spawn', id:from }, from); }
    else if (NETX[m.t]) NETX[m.t](m, from);
  });
  const gone = () => { if (!NET.conns.has(c.peer)) return; NET.conns.delete(c.peer); const e = M.ents.get(c.peer); if (e) UI.toast(`${e.name} left`); removeEnt(c.peer); NET.bcast({ t:'leave', id:c.peer }); if (G.state === 'play') fillBots(); };
  c._gone = gone; c.on('close', gone); c.on('error', gone);
}

/* ---------- guest ---------- */
function netJoin(code, quiet) {
  return new Promise(async res => {
    netLeave();
    if (!quiet) UI.busy('Joining ' + code + '…');
    let Peer; try { Peer = await netLoadLib(); } catch (e) { UI.busy(null); UI.toast('Could not load online play. Check your internet.'); return res('lib'); }
    const r = await netOpenPeer(Peer);
    if (!r.peer) { UI.busy(null); return res('error'); }
    let done = false; const fin = v => { if (done) return; done = true; clearTimeout(to); if (!quiet || v === 'ok') UI.busy(null); if (v !== 'ok') { try { r.peer.destroy(); } catch (e) {} } res(v); };
    const to = setTimeout(() => fin('timeout'), 9000);
    r.peer.on('error', e => { if (e && e.type === 'peer-unavailable') fin('none'); });
    const c = r.peer.connect(PID(code), { reliable:true });
    c.on('open', () => c.send({ t:'hello', name:PROG.name(), w:PROG.loadout().primary, camo:PROG.camoFor(PROG.loadout().primary) }));
    c.on('data', m => {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'full') return fin('full');
      if (m.t === 'welcome') {
        Object.assign(NET, { role:'guest', peer:r.peer, host:c, myId:m.you, code:m.code || code, pub:/^PUB/.test(code) });
        startMatch(m.mode, m.rules, true);
        ME.team = m.team; G.timeLeft = m.tl; M.hillI = m.hill || 0; if (G.rules.koth) { M.hill = HILLS[M.hillI]; hillMesh(); }
        for (const x of m.ents) { const e = upsertEnt(x); if (e) e.alive = false; }
        spawnEnt(ME); HUD.board();
        return fin('ok');
      }
      guestMsg(m);
    });
    c.on('close', () => { if (done && NET.host === c) { netLeave(); if (G.state === 'play' || G.state === 'paused') { UI.toast('The host left the match.'); leaveMatch(); } } else fin('closed'); });
  });
}
function guestMsg(m) {
  if (m.t === 'st') {
    G.timeLeft = m.tl; M.ts = m.ts || M.ts; M.holder = m.h;
    for (const s of m.e) { const id = M.lid(s[0]); if (id === 'me') continue; const e = M.ents.get(id); if (e) applyState(e, s.slice(1)); }
    for (const g in m.sc) { const s = M.score(M.lid(g)), v = m.sc[g]; s.k = v[0]; s.d = v[1]; s.hs = v[2]; s.s = v[3]; }
  }
  else if (m.t === 'fx') renderFx(m);
  else if (m.t === 'dmg') { if (M.lid(m.to) === 'me') applyDamage(ME, M.lid(m.from), clamp(+m.dmg || 0, 0, 250), m.i || {}); }
  else if (m.t === 'ko') onKO(m);
  else if (m.t === 'spawn') { const e = M.ents.get(M.lid(m.id)); if (e) { e.alive = true; e.prot = 1.2; } }
  else if (m.t === 'join') { upsertEnt(m.m); HUD.board(); }
  else if (m.t === 'leave') { removeEnt(M.lid(m.id)); HUD.board(); }
  else if (m.t === 'hill') { M.hillI = m.i; M.hill = HILLS[m.i]; hillMesh(); HUD.big('HILL MOVED', 'Follow the beacon'); }
  else if (m.t === 'end') endMatch(typeof m.win === 'number' ? m.win : m.win);
  else if (NETX[m.t]) NETX[m.t](m);
}
// add 'join' for bots the host creates
const _addBot = addBot;
addBot = function (team) { const e = _addBot(team); if (NET.role === 'host') NET.bcast({ t:'join', m:meta(e) }); return e; };

/* ---------- quick play: join a public lobby for the mode, or open one ---------- */
async function quickPlay(mode) {
  UI.busy('Finding a match…');
  for (let n = 1; n <= 4; n++) {
    const code = 'PUB' + mode.toUpperCase() + n;
    const r = await netJoin(code, true);
    if (r === 'ok') return;
    if (r === 'lib') return;
    if (r === 'none' || r === 'timeout') {
      UI.busy('Opening a new match…');
      const h = await netHost(code, mode, {}, true);
      if (h === 'ok') { UI.toast('You opened a public match. Players will drop in, bots fill the empty spots.'); return; }
      if (h === 'lib') return;
    }
  }
  UI.busy(null);
  UI.toast('Online play is busy. Starting a match with bots instead.');
  startMatch(mode, {}, false);
}
function leaveMatch() {
  netLeave();
  for (const id of [...M.ents.keys()]) if (id !== 'me') removeEnt(id);
  for (const p of PROJ) if (p.mesh) p.mesh.removeFromParent(); PROJ.length = 0; clearFx();
  if (HILL.mesh) HILL.mesh.removeFromParent(); HILL.mesh = null; M.hill = null;
  G.state = 'menu'; $('hud').hidden = true; $('board').hidden = true; $('koBan').classList.remove('on');
  if (document.pointerLockElement) document.exitPointerLock();
  UI.show('menu');
}
