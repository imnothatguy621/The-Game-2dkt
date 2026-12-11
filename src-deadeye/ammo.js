/* ================= limited ammo in Battle Royale: five kinds, spare ammo shown next to your magazine,
   ammo found next to guns, in chests, in green ammo boxes and dropped by knocked-out players ================= */
const AMMO = {
  light:{ n:'Light', c:0x6fb2ff, css:'#6fb2ff', m:'b-clip-small', drop:36, max:999 },
  medium:{ n:'Medium', c:0x5fdc7a, css:'#5fdc7a', m:'b-clip-large', drop:30, max:999 },
  heavy:{ n:'Heavy', c:0xff7a6e, css:'#ff7a6e', m:'b-clip-large', drop:8, max:120 },
  shells:{ n:'Shells', c:0xffc04d, css:'#ffc04d', m:'b-clip-small', drop:10, max:200 },
  rockets:{ n:'Rockets', c:0xb9c2cc, css:'#b9c2cc', m:'b-clip-large', drop:3, max:30 },
};
const AMMO_CAT = { side:'light', auto:'medium', sniper:'heavy', close:'shells', heavy:'rockets' };
function ammoOn() { return !!(G.rules && G.rules.br && BR.on && !G.rules.test); }
function ammoType(w) { if (!w || w.fire === 'melee' || w.energy || w.slot === 'util' || w.id === 'axe' || /^(heal_|mob_)/.test(w.id)) return null; return AMMO_CAT[w.cat] || 'medium'; }
function ammoGive(t, n) { if (!AMMO[t] || !BR.ammo) return 0; const before = BR.ammo[t]; BR.ammo[t] = Math.min(AMMO[t].max, before + n); return BR.ammo[t] - before; }

/* reloading takes from your spare ammo */
function ammoFill(w) {
  const cur = WEAP.ammo[w.id] || 0, t = ammoOn() && ammoType(w); if (!t) return w.mag;
  const take = Math.min(w.mag - cur, BR.ammo[t] || 0); BR.ammo[t] -= take; return cur + take;
}
{
  const _sr = startReload;
  startReload = function () {
    const w = WEAP.cur(), t = ammoOn() && ammoType(w);
    if (t && !(BR.ammo[t] > 0) && WEAP.reloadT <= 0 && (WEAP.ammo[w.id] || 0) < w.mag) { if (!AMMO.warnT || performance.now() - AMMO.warnT > 1500) { AMMO.warnT = performance.now(); HUD.pop('No ' + AMMO[t].n.toLowerCase() + ' ammo', 'find some'); sfx('click', .5); } return; }
    return _sr.apply(this, arguments);
  };
  // the magazine counter: "24 / 90" with the spare ammo in the ammo's colour
  const _am = HUD.ammo;
  HUD.ammo = function () {
    _am.apply(this, arguments); const w = WEAP.cur(), t = ammoOn() && ammoType(w);
    if (t && WEAP.reloadT <= 0) $('ammo').innerHTML = `${WEAP.ammo[w.id] ?? 0}<small style="color:${AMMO[t].css}">/${BR.ammo[t] || 0} ${AMMO[t].n}</small>`;
  };
}

/* ---------- ammo lying on the ground ---------- */
{
  const _lm = brLootMesh;
  brLootMesh = function (it) {
    if (it.kind !== 'ammo') return _lm(it);
    const A = AMMO[it.a] || AMMO.medium, g = new THREE.Group();
    let core = kClone(A.m, .42, true); if (core) kTint(core, A.c); else core = new THREE.Mesh(new THREE.BoxGeometry(.3, .2, .15), new THREE.MeshStandardMaterial({ color:A.c }));
    const holder = new THREE.Group(); holder.add(core); holder.position.y = .55; g.add(holder);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.32, .42, 24), new THREE.MeshBasicMaterial({ color:A.c, transparent:true, opacity:.7, side:THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .04; g.add(ring);
    g.position.set(it.x, it.y, it.z); scene.add(g); it.g = g; it.core = holder;
  };
  // walking over ammo picks it up
  const _give = brGive;
  brGive = function (it) {
    if (it.kind !== 'ammo') return _give(it);
    const got = ammoGive(it.a, it.n); if (got <= 0) return false;
    HUD.pop('+' + got + ' ' + AMMO[it.a].n + ' ammo', ''); sfx('click', .6); HUD.ammo(); return true;
  };
  // every gun on the floor comes with some of its ammo
  const _drop = brDrop;
  brDrop = function (it) {
    const r = _drop(it);
    if (it && it.kind === 'gun' && !it.noAmmo && ammoOn()) { const t = ammoType(WBY[it.id]); if (t) _drop({ kind:'ammo', a:t, n:AMMO[t].drop, x:it.x + .7, y:it.y, z:it.z + .4 }); }
    return r;
  };
  // chests: two kinds of ammo as well
  const _oc = brOpenChest;
  brOpenChest = function (c, who) {
    const r = _oc(c, who);
    if (who === ME && ammoOn()) { const ks = Object.keys(AMMO); for (const k of [pick(ks.slice(0, 2)), pick(ks)]) brDrop({ kind:'ammo', a:k, n:AMMO[k].drop, x:c.x + rnd(-.9, .9), y:c.y, z:c.z - .9 }); }
    return r;
  };
}

/* ---------- green ammo boxes: walk up to one and it bursts open ---------- */
const ABOX = { list:[], t:0 };
function aboxMesh(b) {
  const g = kClone('b-crate-medium', .75, true) || new THREE.Mesh(new THREE.BoxGeometry(.8, .5, .5), new THREE.MeshStandardMaterial({ color:0x3f8f4f }));
  kTint(g, 0x7fd38a); g.position.set(b.x, b.y, b.z); g.rotation.y = b.rot; scene.add(g); b.g = g;
}
function aboxOpen(b) {
  b.open = true; if (b.g) { burst(b.g.position.clone().setY(b.y + .5), 0x7fd38a, 12, 3, .4, .9); b.g.removeFromParent(); disposeTree(b.g); b.g = null; }
  sfxAt('power', new V3(b.x, b.y, b.z), .5);
  const ks = Object.keys(AMMO); for (const k of [pick(ks.slice(0, 2)), pick(ks.slice(0, 4))]) brDrop({ kind:'ammo', a:k, n:Math.round(AMMO[k].drop * 1.5), x:b.x + rnd(-.8, .8), y:b.y, z:b.z + rnd(-.8, .8) });
}
function aboxTick(dt) {
  ABOX.t -= dt; if (ABOX.t > 0 || !ammoOn()) return; ABOX.t = .2;
  const cx = camera.position.x, cz = camera.position.z;
  for (const b of ABOX.list) {
    if (b.open) continue; const d = Math.hypot(b.x - cx, b.z - cz);
    if (!b.g && d < 120) aboxMesh(b); else if (b.g && d > 150) { b.g.removeFromParent(); disposeTree(b.g); b.g = null; }
    if (ME.alive && !ME.sky && !ME.inBus && Math.abs(b.x - ME.pos.x) < 1.5 && Math.abs(b.z - ME.pos.z) < 1.5 && Math.abs(b.y - ME.pos.y) < 1.5) aboxOpen(b);
  }
}
{
  // a match starts: empty pockets, and ammo boxes round the island
  const _sm = startMatch;
  startMatch = function () {
    for (const b of ABOX.list) if (b.g) { b.g.removeFromParent(); disposeTree(b.g); } ABOX.list = [];
    const r = _sm.apply(this, arguments);
    if (G.rules.br) {
      BR.ammo = { light:0, medium:0, heavy:0, shells:0, rockets:0 };
      for (const s of BR.spots || []) if (Math.random() < .14) { const a = Math.random() * 6.28; ABOX.list.push({ x:s.x + Math.cos(a) * 1.6, y:WORLD.hills ? Math.max(s.y || 0, terrainH(s.x, s.z)) : s.y || 0, z:s.z + Math.sin(a) * 1.6, rot:Math.random() * 6, open:false, g:null }); }
      HUD.ammo();
    }
    return r;
  };
  const _st = brStormTick; brStormTick = function (dt) { _st(dt); aboxTick(dt); };
  // knocked-out players drop some ammo
  const _ko = onKO;
  onKO = function (m) {
    const r = _ko.apply(this, arguments);
    try { if (ammoOn() && M.authority) { const v = M.ents.get(M.lid(m.v)); if (v && v !== ME) { const k = pick(Object.keys(AMMO).slice(0, 4)); brDrop({ kind:'ammo', a:k, n:AMMO[k].drop, x:v.pos.x + .6, y:v.pos.y, z:v.pos.z }); } } } catch (e) {}
    return r;
  };
}
