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
    this.ft = (this.ft || 0) + dt;
    if (this.ft >= 1 / 20 && this.fxq && this.fxq.length) { this.ft = 0; const a = this.fxq; this.fxq = []; if (this.role === 'host') this.bcast({ t:'fxb', a }); else this.send({ t:'fxb', a }); }
  },
};
// effects (shots, tracers, explosions…) are batched and sent 20 times a second in one message instead of one message each
M.netFx = fx => { if (NET.role === 'off') return; fx.by = M.gid(fx.by || 'me'); const q = NET.fxq || (NET.fxq = []); q.push(fx); if (q.length > 80) { const k = q.findIndex(x => x.k === 'tr'); q.splice(k >= 0 ? k : 0, 1); } };
const r2 = v => Math.round(v * 100) / 100;
function entState(e) { return [r2(e.pos.x), r2(e.pos.y), r2(e.pos.z), r2(e.yaw), r2(e.pitch), (e.alive ? 1 : 0) | (e.onGround ? 2 : 0) | (e.scoped ? 4 : 0) | (e.crouch ? 8 : 0) | ((e === ME ? ME.slide > 0 : e.slide) ? 16 : 0) | (e.out ? 32 : 0) | (e.burnT > 0 ? 64 : 0) | (e.frozeT > 0 ? 128 : 0) | (e.shield > 0 ? 256 : 0), e.w, e.camo, r2(e.vel.x), r2(e.vel.y), r2(e.vel.z)]; }
function applyState(e, s) {
  if (!e.tgt) { e.tgt = new V3(); e.pos.set(s[0], s[1], s[2]); }
  e.tgt.set(s[0], s[1], s[2]); e.tgtYaw = s[3]; e.tgtPitch = s[4]; e.tgtV = new V3(s[8], s[9], s[10]);
  const f = s[5]; const was = e.alive; e.alive = !!(f & 1); e.onGround = !!(f & 2); e.air = !e.onGround; e.scoped = !!(f & 4); e.crouch = !!(f & 8); e.slide = !!(f & 16); e.out = !!(f & 32); e.burnVis = !!(f & 64); e.frozeVis = !!(f & 128); e.shieldVis = !!(f & 256);
  if (!was && e.alive) { e.pos.copy(e.tgt); e.prot = 1.2; }
  if (WBY[s[6]]) e.w = s[6]; if (s[7]) e.camo = s[7];
}
const meta = e => ({ id:M.gid(e.id), name:e.name, team:e.team, col:e.col, w:e.w, camo:e.camo, bot:!!e.bot, sk:typeof SKIN_OF !== 'undefined' ? SKIN_OF[e.name] || '' : '' });
function snapshot() {
  const sc = {}; for (const [id, s] of M.sc) sc[M.gid(id)] = [s.k, s.d, s.hs, Math.floor(s.s)];
  return { t:'st', tl:Math.round(G.timeLeft), ts:M.ts.map(Math.floor), h:M.holder, e:[...M.ents.values()].map(e => [M.gid(e.id), ...entState(e)]), sc };
}
function upsertEnt(m) {
  const id = M.lid(m.id); if (id === 'me') { ME.team = m.team; return; }
  if (typeof SKIN_OF !== 'undefined' && /^([a-r]|x-[a-z]+|q-[a-z-]{2,30})$/.test(m.sk || '')) SKIN_OF[m.name] = m.sk;
  let e = M.ents.get(id);
  if (!e) e = makeEnt(id, { name:m.name, team:m.team, col:m.col, w:m.w, camo:m.camo, alive:false, isBot:!!m.bot });
  else if (e.team !== m.team || e.name !== m.name) { e.team = m.team; e.name = m.name; disposeOp(e.av); e.av = buildOperator(G.rules.teams ? TEAM_COLS[e.team] : e.col, e.name, e.w, e.camo); }
  return e;
}
function renderFx(m) {
  const by = M.lid(m.by); if (by === 'me') return;
  const w = WBY[m.w];
  if (m.k === 'shot' || m.k === 'tr') { const fe = M.ents.get(by); if (fe && w && !w.silent) fe.firedAt = performance.now(); }
  if (m.k === 'shot' && w) {
    const o = new V3(m.o[0], m.o[1], m.o[2]); sfxAt(w.snd, o, w.silent ? .25 : .9);
    if (!w.silent && !w.melee) burst(o, 0xffc860, 3, 1.5, .08, .7);
    if (w.proj && m.d) { const d = new V3(m.d[0], m.d[1], m.d[2]); const sp = w.proj.speed * (m.p == null ? 1 : lerp(.35, 1, m.p)); spawnProj(by, w, o.clone().addScaledVector(d, w.slot === 'util' ? .5 : .6), d.multiplyScalar(sp), m.p); }
  } else if (m.k === 'tr') { const a = new V3(...m.a), b = new V3(...m.b); if (m.s && w) { sfxAt(w.snd, a, w.silent ? .25 : .9); if (!w.silent) burst(a, 0xffc860, 2, 1.5, .08, .7); } tracer(a, b, w && w.beam ? w.beam : w && w.rail ? 0x7cf7ff : w && w.chain ? 0x8fb4ff : w && w.id === 'grapple' ? 0xd8dde6 : 0xfff2a8, w && w.rail ? .5 : w && w.id === 'grapple' ? 1 : .2); burst(b, 0xfff2a8, 3, 3, .2, .5);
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
const ICE = [
  { urls:['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
  // a TURN relay (for very strict networks) can be added here: { urls:[…], username, credential }
];
function netOpenPeer(Peer, id) {
  return new Promise(res => {
    const opt = { debug:0, config:{ iceServers:ICE } };
    let done = false; const p = id ? new Peer(id, opt) : new Peer(opt);
    const fin = v => { if (done) return; done = true; clearTimeout(to); res(v); };
    const to = setTimeout(() => { try { p.destroy(); } catch (e) {} fin({ err:'timeout' }); }, 9000);
    p.on('open', () => fin({ peer:p }));
    p.on('error', e => { if (done) return; try { p.destroy(); } catch (_) {} fin({ err:(e && e.type) || 'error' }); });
  });
}
const PID = code => 'dpro-' + code.toLowerCase();
/* ---------- relay: when a direct link can't be made (school wifi, phones, strict home routers) messages go through
   the game's Supabase server instead (a websocket, which almost every network allows). Same shape as a PeerJS connection. ---------- */
class RelayConn {
  constructor(ch, me, peer) { this.ch = ch; this.me = me; this.peer = peer; this.open = true; this.h = {}; }
  on(ev, fn) { (this.h[ev] = this.h[ev] || []).push(fn); return this; }
  emit(ev, a) { for (const f of this.h[ev] || []) try { f(a); } catch (e) { console.warn(e); } }
  send(d) { if (this.open) this.ch.send({ type:'broadcast', event:'m', payload:{ to:this.peer, from:this.me, d } }); }
  close() { if (!this.open) return; this.open = false; try { this.ch.send({ type:'broadcast', event:'m', payload:{ to:this.peer, from:this.me, bye:1 } }); } catch (e) {} this.emit('close'); }
}
async function relayOpen(code) {
  const sb = window.SOC_ADAPTER && await window.SOC_ADAPTER.getClient().catch(() => null); if (!sb) return null;
  const ch = sb.channel('dpro-relay-' + code.toLowerCase(), { config:{ broadcast:{ self:false, ack:false } } });
  const ok = await new Promise(res => { const to = setTimeout(() => res(false), 8000); ch.subscribe(st => { if (st === 'SUBSCRIBED') { clearTimeout(to); res(true); } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { clearTimeout(to); res(false); } }); });
  if (!ok) { try { sb.removeChannel(ch); } catch (e) {} return null; }
  ch._kill = () => { try { sb.removeChannel(ch); } catch (e) {} };
  return ch;
}
// host side: every guest that says hello on the relay becomes a connection
async function relayHost(code) {
  const ch = await relayOpen(code); if (!ch) return null;
  const conns = new Map();
  ch.on('broadcast', { event:'m' }, ({ payload:p }) => {
    if (!p || p.to !== 'host' || typeof p.from !== 'string') return;
    let c = conns.get(p.from);
    if (p.bye) { if (c) { c.open = false; conns.delete(p.from); c.emit('close'); } return; }
    if (!c) { if (!p.d || p.d.t !== 'hello') return; c = new RelayConn(ch, 'host', p.from); conns.set(p.from, c); c.on('close', () => conns.delete(p.from)); hostConn(c); }
    c.emit('data', p.d);
  });
  return ch;
}
// guest side: one connection to the host of this code
async function relayGuest(code) {
  const ch = await relayOpen(code); if (!ch) return null;
  const me = 'r' + Math.random().toString(36).slice(2, 10), c = new RelayConn(ch, me, 'host');
  ch.on('broadcast', { event:'m' }, ({ payload:p }) => { if (!p || p.from !== 'host' || p.to !== me) return; if (p.bye) { c.open = false; c.emit('close'); return; } c.emit('data', p.d); });
  c.ch = ch; return c;
}
function newCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[(Math.random() * A.length) | 0]; return s; }
function netLeave(why) {
  const was = NET.role;
  try { if (NET.host) NET.host.close(); } catch (e) {}
  for (const c of NET.conns.values()) try { c.close(); } catch (e) {}
  try { if (NET.peer) NET.peer.destroy(); } catch (e) {}
  try { if (NET.relay) NET.relay._kill(); } catch (e) {}
  Object.assign(NET, { role:'off', myId:null, peer:null, host:null, code:'', pub:false, relay:null }); NET.conns = new Map();
  if (why && was !== 'off') UI.toast(why);
}

/* ---------- host ---------- */
async function netHost(code, mode, rules, pub) {
  netLeave();
  UI.busy('Opening your lobby…');
  let Peer = null; try { Peer = await netLoadLib(); } catch (e) {}
  const r = Peer ? await netOpenPeer(Peer, PID(code)) : { err:'lib' };
  if (r.err === 'unavailable-id') { UI.busy(null); return 'taken'; }
  const relay = await relayHost(code);
  UI.busy(null);
  if (!r.peer && !relay) { UI.toast('Could not open an online lobby. Check your internet.'); return Peer ? 'error' : 'lib'; }
  Object.assign(NET, { role:'host', peer:r.peer || null, myId:PID(code), code, pub:!!pub, relay }); NET.conns = new Map();
  if (r.peer) { r.peer.on('connection', c => hostConn(c)); r.peer.on('disconnected', () => { try { r.peer.reconnect(); } catch (e) {} }); }
  startMatch(mode, rules, true);
  return 'ok';
}
function hostWelcome(c, m, adm) {
      if (NET.conns.has(c.peer) || !c.open) return;
      NET.conns.set(c.peer, c);
      const tc = teamCounts(); const hum = [0, 0]; for (const e of M.ents.values()) if (!e.bot) hum[e.team]++;
      const team = G.rules.teams ? (hum[0] <= hum[1] ? 0 : 1) : 0;
      const name = String(m.name || 'Player').replace(/[^A-Za-z0-9_ ]/g, '').slice(0, 16) || 'Player';
      if (typeof SKIN_OF !== 'undefined' && /^([a-r]|x-[a-z]+|q-[a-z-]{2,30})$/.test(m.sk || '')) SKIN_OF[name] = m.sk;
      const e = makeEnt(c.peer, { name, team, col:OP_COLS[(M.ents.size * 5) % OP_COLS.length], w:WBY[m.w] ? m.w : 'scout', camo:String(m.camo || 'none').slice(0, 10), alive:false });
      fillBots();
      c.send({ t:'welcome', you:c.peer, team, mode:G.mode, rules:G.rules, tl:G.timeLeft, hill:M.hillI, ents:[...M.ents.values()].filter(o => o !== e).map(meta), code:NET.code });
      NET.bcast({ t:'join', m:meta(e) }, c.peer);
      e.admin = !!adm; UI.toast(adm ? `🛡 Admin ${name} joined` : `${name} joined`);
}
function hostConn(c) {
  c._seen = performance.now();
  c.on('data', m => {
    if (!m || typeof m !== 'object') return;
    c._seen = performance.now();
    if (m.t === 'hello') {
      if (NET.conns.has(c.peer) || c._checking) return;
      const humans = [...M.ents.values()].filter(e => !e.bot).length, closed = humans >= (G.rules.duel ? 2 : 12) || G.state === 'over';
      const no = () => { c.send({ t:'full' }); setTimeout(() => c.close(), 300); };
      // full or finished: only an admin with a real pass from the server (checked there, not trusted from the message) gets in
      if (closed && !m.adm) return no();
      if (m.adm) { c._checking = true; const chk = typeof window.krCheckTicket === 'function' ? window.krCheckTicket(m.adm, NET.code) : Promise.resolve(false);
        chk.then(ok => { c._checking = false; if (ok) hostWelcome(c, m, true); else if (closed) no(); else hostWelcome(c, m, false); }); return; }
      hostWelcome(c, m, false); return;
    }
    const from = c.peer, e = M.ents.get(from); if (!e) return;
    if (m.t === 'p' && Array.isArray(m.s)) applyState(e, m.s);
    else if (m.t === 'fx') { m.by = from; renderFx(m); NET.bcast(m, from); }
    else if (m.t === 'fxb' && Array.isArray(m.a)) { for (const f of m.a) { f.by = from; renderFx(f); } NET.bcast(m, from); }
    else if (m.t === 'dmg') { const to = M.lid(m.to); if (M.owns(to)) applyDamage(M.ents.get(to), from, clamp(+m.dmg || 0, 0, 250), m.i || {}); else { const tc = NET.conns.get(m.to); if (tc && tc.open) tc.send(Object.assign(m, { from })); } }
    else if (m.t === 'ko') { if (M.lid(m.v) !== from) return; onKO(m); NET.bcast(m, from); }
    else if (m.t === 'spawn') { e.alive = true; e.hp = 100; e.prot = 1.2; NET.bcast({ t:'spawn', id:from }, from); }
    else if (NETX[m.t]) NETX[m.t](m, from, e);
  });
  const gone = () => { if (!NET.conns.has(c.peer)) return; NET.conns.delete(c.peer); const e = M.ents.get(c.peer); if (e) UI.toast(`${e.name} left`); removeEnt(c.peer); NET.bcast({ t:'leave', id:c.peer }); if (G.state === 'play') fillBots(); };
  c._gone = gone; c.on('close', gone); c.on('error', gone);
}

/* ---------- guest ---------- */
// join one lobby, or knock on several at once (Quick Play) and take whichever answers first
function netJoin(code, quiet, wait) {
  const codes = Array.isArray(code) ? code : [code];
  return new Promise(async res => {
    netLeave();
    if (!quiet) UI.busy('Joining ' + codes[0] + '…');
    let Peer = null; try { Peer = await netLoadLib(); } catch (e) {}
    const r = Peer ? await netOpenPeer(Peer) : { err:'lib' };
    let done = false, dead = 0, full = 0; const conns = [], relays = [];
    const total = codes.length * 2;   // each lobby can answer directly or through the relay
    const fin = v => { if (done) return; done = true; clearTimeout(to); if (!quiet || v === 'ok') UI.busy(null);
      if (v !== 'ok') { try { r.peer && r.peer.destroy(); } catch (e) {} for (const c of relays) if (c.ch) c.ch._kill(); } res(v); };
    const to = setTimeout(() => fin(full ? 'full' : 'timeout'), (wait || 9000) + (quiet ? 1000 : 3000));
    const gone = () => { if (dead + full >= total) fin(full ? 'full' : 'none'); };
    if (r.peer) r.peer.on('error', e => { if (e && e.type === 'peer-unavailable') { dead++; gone(); } }); else dead += codes.length;
    const adm = window.KR_ADMIN && codes.length === 1 && typeof window.krAdminTicket === 'function' ? await window.krAdminTicket(codes[0]) : null;
    const hello = c => c.send({ t:'hello', adm:adm || undefined, name:PROG.name(), w:PROG.loadout().primary, camo:PROG.camoFor(PROG.loadout().primary), sk:typeof SHOP !== 'undefined' ? SHOP.get('outfit') : '' });
    const wire = (c, cd) => {
      c.on('data', m => {
        if (!m || typeof m !== 'object') return;
        if (!done && m.t === 'full') { full++; try { c.close(); } catch (e) {} return gone(); }
        if (!done && m.t === 'welcome') {
          for (const o of conns.concat(relays)) if (o !== c) try { o.close(); if (o.ch) o.ch._kill(); } catch (e) {}
          if (c instanceof RelayConn) { try { r.peer && r.peer.destroy(); } catch (e) {} }
          Object.assign(NET, { role:'guest', peer:c instanceof RelayConn ? null : r.peer, host:c, myId:m.you, code:m.code || cd, pub:/^PUB/.test(cd), relay:c instanceof RelayConn ? c.ch : null });
          startMatch(m.mode, m.rules, true);
          ME.team = m.team; G.timeLeft = m.tl; M.hillI = m.hill || 0; if (G.rules.koth) { M.hill = HILLS[M.hillI]; hillMesh(); }
          for (const x of m.ents) { const e = upsertEnt(x); if (e) e.alive = false; }
          spawnEnt(ME); HUD.board();
          return fin('ok');
        }
        if (done && NET.host === c) guestMsg(m);
      });
      c.on('close', () => { if (done && NET.host === c) { netLeave(); if (G.state === 'play' || G.state === 'paused') { UI.toast('The host left the match.'); leaveMatch(); } } });
      c.on('error', () => { if (!done) { dead++; gone(); } });
    };
    if (r.peer) for (const cd of codes) { const c = r.peer.connect(PID(cd), { reliable:true, serialization:'json' }); conns.push(c); c.on('open', () => hello(c)); wire(c, cd); }
    // the relay at the same time (only for a few codes: quick play knocks on four)
    for (const cd of codes) relayGuest(cd).then(c => { if (!c) { dead++; return gone(); } if (done) { c.ch._kill(); return; } relays.push(c); wire(c, cd); hello(c); setTimeout(() => { if (!done && NET.host !== c) { dead++; gone(); } }, wait || 9000); });
  });
}
function guestMsg(m) {
  if (m.t === 'st') {
    G.timeLeft = m.tl; M.ts = m.ts || M.ts; M.holder = m.h;
    for (const s of m.e) { const id = M.lid(s[0]); if (id === 'me') continue; const e = M.ents.get(id); if (e) applyState(e, s.slice(1)); }
    for (const g in m.sc) { const s = M.score(M.lid(g)), v = m.sc[g]; s.k = v[0]; s.d = v[1]; s.hs = v[2]; s.s = v[3]; }
  }
  else if (m.t === 'fx') renderFx(m);
  else if (m.t === 'fxb' && Array.isArray(m.a)) for (const f of m.a) renderFx(f);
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
  // lobbies are grouped by time zone (the same clock offset = roughly the same part of the world = less lag).
  // No location is asked for or shared: only the clock offset every browser already knows.
  const tz = 'Z' + (-new Date().getTimezoneOffset()).toString().replace('-', 'M');
  const t0 = performance.now(), codes = [1, 2, 3].map(n => 'PUB' + mode.toUpperCase() + tz + 'N' + n);
  // 1) knock on the public lobbies for your part of the world for a few seconds; the first host that answers lets you in
  const r = await netJoin(codes, true, 3500);
  if (r === 'ok') return;
  if (r === 'lib') return;
  // 2) nobody answered: open the first free public lobby yourself (bots fill it until people arrive)
  if (r !== 'error') { await new Promise(res => setTimeout(res, 300 + Math.random() * 1500)); const r2 = await netJoin(codes, true, 1500); if (r2 === 'ok') return; }   // one more quick look: a friend may have just opened one
  if (r !== 'error') for (const code of codes) {
    if (performance.now() - t0 > 22000) break;
    UI.busy('Opening a new match…');
    const h = await netHost(code, mode, {}, true);
    if (h === 'ok') { UI.toast('Playing with bots. Anyone near you who presses Quick Play joins this match and takes a bot\'s place.'); return; }
    if (h === 'lib' || h === 'error') break;
    // someone opened this lobby a moment ago (two friends pressed Quick Play together): join them instead of opening another
    if (h === 'taken') { UI.busy('Joining a match that just opened…'); const j = await netJoin([code], true, 4000); if (j === 'ok') return; }
  }
  // 3) online play is unreachable right now: play with bots straight away
  UI.busy(null);
  UI.toast('Online play is busy or blocked on this network. Starting a match with bots instead.');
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
