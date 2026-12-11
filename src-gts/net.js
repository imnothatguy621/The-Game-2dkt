/* ================= online: play in the same Neon Bay with friends.
   Everyone in a room (a 5-letter code) sends where they are and what they're driving a few times a second
   through the game's Supabase realtime server. Each player has their own police chase; you see your friends
   (characters, cars, boats, helicopters and their stars). No chat. ================= */
const NETG = { room:null, ch:null, sb:null, peers:new Map(), id:'p' + Math.random().toString(36).slice(2, 9), sendT:0 };
function newRoomCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[(Math.random() * A.length) | 0]; return s; }
async function netStart(code) {
  netStop(); NETG.room = code;
  const sb = window.SOC_ADAPTER && await window.SOC_ADAPTER.getClient().catch(() => null);
  if (!sb) { toast('⚠ Could not reach the online server: playing on your own'); NETG.room = null; return false; }
  const ch = sb.channel('gts-room-' + code.toLowerCase(), { config:{ broadcast:{ self:false, ack:false } } });
  ch.on('broadcast', { event:'s' }, ({ payload:m }) => netRecv(m));
  ch.on('broadcast', { event:'bye' }, ({ payload:m }) => { const p = m && NETG.peers.get(m.id); if (p) netDrop(m.id); });
  const ok = await new Promise(res => { const to = setTimeout(() => res(false), 9000); ch.subscribe(st => { if (st === 'SUBSCRIBED') { clearTimeout(to); res(true); } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { clearTimeout(to); res(false); } }); });
  if (!ok) { try { sb.removeChannel(ch); } catch (e) {} toast('⚠ Could not open the room: playing on your own'); NETG.room = null; return false; }
  NETG.ch = ch; NETG.sb = sb; G.online = true; toast('👥 Room ' + code + ': friends join with this code'); return true;
}
function netStop() {
  if (NETG.ch) { try { NETG.ch.send({ type:'broadcast', event:'bye', payload:{ id:NETG.id } }); } catch (e) {} try { NETG.sb.removeChannel(NETG.ch); } catch (e) {} }
  for (const id of [...NETG.peers.keys()]) netDrop(id); NETG.ch = null; NETG.room = null; G.online = false;
}
function netName() { return (window.SOC && SOC.username && SOC.username()) || 'Player'; }
function netTick(dt) {
  if (!NETG.ch) return;
  if ((NETG.sendT -= dt) <= 0) { NETG.sendT = .1; const h = HERO, v = h.car, p = v ? v.pos : h.pos, r = x => Math.round(x * 100) / 100;
    NETG.ch.send({ type:'broadcast', event:'s', payload:{ id:NETG.id, n:netName().slice(0, 16), sk:h.skin, p:[r(p.x), r(p.y), r(p.z)], y:r(v ? v.yaw : h.yaw), car:v ? v.type : '', sp:r(v ? v.speed : Math.hypot(PLAYER.vel.x, PLAYER.vel.z)), st:h.stars, dn:h.c.down > 0 ? 1 : 0, bu:h.busted ? 1 : 0 } }); }
  const now = performance.now();
  for (const [id, q] of NETG.peers) {
    if (now - q.t > 6000) { netDrop(id); continue; }
    q.pos.lerp(q.tgt, Math.min(1, dt * 10)); q.yaw += angDiff(q.tyaw, q.yaw) * Math.min(1, dt * 10);
    if (q.car) { q.car.position.copy(q.pos); q.car.rotation.set(0, q.yaw + Math.PI, 0); q.c.root.visible = false; if (q.rotor) q.rotor.rotation.y += .9; }
    else { q.c.root.visible = true; q.c.pos.copy(q.pos); q.c.yaw = q.yaw; q.c.down = q.dn ? 1 : 0; animChar(q.c, dt, q.sp, { hands:q.bu }); }
    q.tag.position.copy(q.pos).setY(q.pos.y + (q.car ? 3.6 : 2.5));
  }
}
function netRecv(m) {
  if (!m || typeof m.id !== 'string' || m.id === NETG.id || !Array.isArray(m.p)) return;
  let q = NETG.peers.get(m.id);
  if (!q) { q = { id:m.id, pos:new V3(...m.p), tgt:new V3(...m.p), yaw:m.y || 0, tyaw:0, c:makeChar(/^(criminal-masculine|skater-feminine|adventurer|skater-masculine|cyborg-feminine|ped-[a-e])$/.test(m.sk) ? m.sk : 'adventurer'), car:null, carType:'', t:0, n:'' }; NETG.peers.set(m.id, q); toast('👋 ' + String(m.n || 'A friend').slice(0, 16) + ' is in Neon Bay'); }
  q.t = performance.now(); q.tgt.set(+m.p[0] || 0, +m.p[1] || 0, +m.p[2] || 0); q.tyaw = +m.y || 0; q.sp = +m.sp || 0; q.dn = !!m.dn; q.bu = !!m.bu;
  const name = String(m.n || 'Player').replace(/[^\w .-]/g, '').slice(0, 16) + (m.st ? ' ' + '★'.repeat(clamp(m.st | 0, 0, 5)) : '');
  if (q.n !== name) { q.n = name; if (q.tag) q.tag.removeFromParent(); q.tag = nameTag(name); scene.add(q.tag); }
  const ct = VT[m.car] ? m.car : '';
  if (ct !== q.carType) { if (q.car) q.car.removeFromParent(); q.car = null; q.rotor = null; q.carType = ct;
    if (ct) { const o = model(VT[ct].m, VT[ct].sc); q.car = new THREE.Group(); if (o) q.car.add(o); scene.add(q.car); } }
}
function netDrop(id) { const q = NETG.peers.get(id); if (!q) return; charRemove(q.c); if (q.car) q.car.removeFromParent(); if (q.tag) q.tag.removeFromParent(); NETG.peers.delete(id); }
function nameTag(t) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = 'rgba(16,12,30,.75)'; g.fillRect(0, 8, 256, 48);
  g.font = 'bold 30px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd23f'; g.fillText(t, 128, 33);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:new THREE.CanvasTexture(cv), depthTest:false })); s.scale.set(3, .75, 1); return s;
}
addEventListener('pagehide', () => netStop());
