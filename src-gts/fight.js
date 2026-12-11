/* ================= better fights: cover, grenades, tougher Vipers, smarter police (flanking, roadblocks, SWAT) ================= */

/* ---------- cover: crouch behind something solid and most shots miss ---------- */
function heroCover(from) {
  const h = HERO; if (h.car || !h.c.sneak) return false;
  const dx = from.x - h.pos.x, dz = from.z - h.pos.z, L = Math.hypot(dx, dz) || 1;
  for (let t = .5; t <= 2.2; t += .35) { const x = h.pos.x + dx / L * t, z = h.pos.z + dz / L * t;
    for (const b of colNear(x, z)) if (x > b.x0 - .2 && x < b.x1 + .2 && z > b.z0 - .2 && z < b.z1 + .2 && b.y1 >= h.pos.y + .8) return true; }
  for (const v of CARS) if (v !== h.car && !v.T.heli && v.pos.distanceTo(h.pos) < 3.2 && (v.pos.x - h.pos.x) * dx + (v.pos.z - h.pos.z) * dz > 0) return true;   // a car between you and them
  return false;
}

/* ---------- grenades ---------- */
const NADES = [];
let NADEG = null, NADEM = null;
if (INV.nades == null) INV.nades = 2;
function throwNade(from, dir, power, owner) {
  if (!NADEG) { NADEG = new THREE.SphereGeometry(.11, 10, 8); NADEM = new THREE.MeshStandardMaterial({ color:0x3a4a2a, roughness:.5, metalness:.4 }); }
  const m = new THREE.Mesh(NADEG, NADEM); m.position.copy(from); m.castShadow = true; scene.add(m);
  NADES.push({ m, v:dir.clone().multiplyScalar(power).add(new V3(0, power * .35, 0)), t:2.4, owner, bounced:0 });
  SFX.click();
}
function heroThrow() {
  const h = HERO; if (h.car || h.dead || h.busted || (INV.nades || 0) <= 0 || (PLAYER.nadeCd || 0) > G.t) { if ((INV.nades || 0) <= 0) toast('No grenades: buy some at the gun shop'); return; }
  INV.nades--; saveInv(); PLAYER.nadeCd = G.t + .9; charPlay(h.c, 'punch', .1); h.c.punchT = .5;
  const dir = aimRay(0); throwNade(h.pos.clone().setY(h.pos.y + 1.6).addScaledVector(dir, .6), dir, 17, 'hero');
}
function nadeTick(dt) {
  for (let i = NADES.length - 1; i >= 0; i--) { const n = NADES[i], p = n.m.position; n.t -= dt; n.v.y -= 18 * dt;
    const np = p.clone().addScaledVector(n.v, dt), c = np.clone();
    if (colPush(c, .12, np.y)) { const d = c.sub(np); if (Math.abs(d.x) > Math.abs(d.z)) n.v.x *= -.45; else n.v.z *= -.45; np.x = p.x; np.z = p.z; }
    const f = floorY(np.x, np.z) + .11; if (np.y < f) { np.y = f; n.v.y *= -.38; n.v.x *= .65; n.v.z *= .65; if (n.bounced++ < 3 && camera.position.distanceTo(np) < 30) SFX.tink(); }
    p.copy(np); n.m.rotation.x += dt * 8;
    if (n.t <= 0) { n.m.removeFromParent(); NADES.splice(i, 1); explode(p.clone(), 7, 140, n.owner); } }
}
// a blast: hurts people and cars nearby (less further out), throws them about, no gore
function explode(p, R, dmg, owner) {
  burst(p.clone().setY(p.y + .5), 0xffa040, 26, 9, 1.1); burst(p.clone().setY(p.y + 1), 0x555555, 18, 4, 2.2); flash(p.clone().setY(p.y + .8), false); flash(p.clone().setY(p.y + 1.2), false);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.5, 1, 32), new THREE.MeshBasicMaterial({ color:new THREE.Color(2, 1.4, .6), transparent:true, toneMapped:false, side:THREE.DoubleSide, depthWrite:false })); ring.rotation.x = -Math.PI / 2; ring.position.copy(p).setY(floorY(p.x, p.z) + .1); scene.add(ring);
  TRC.push({ o:ring, t:.35, grow:R * 2.5 });
  bulletHole(p.clone().setY(floorY(p.x, p.z) + .02), new V3(0, 1, 0)); const sc = HOLES.list[HOLES.list.length - 1]; if (sc) sc.scale.setScalar(14);   // a scorch mark
  const d0 = camera.position.distanceTo(p); CAM.shake = Math.max(CAM.shake, clamp(1 - d0 / 60, 0, 1) * .6);
  noiseShot(.7 * clamp(1 - d0 / 140, .1, 1), .9, 900, 'echo'); beep(55, .5, 'sine', .25 * clamp(1 - d0 / 120, .1, 1), 30);
  for (const q of targets()) { const d = q.c.pos.distanceTo(p); if (d < R && !q.dead) { const k = 1 - d / R; hitPerson(q, dmg * k, p, false); if (!q.dead) q.c.down = Math.max(q.c.down, 2 * k); } }
  for (const v of CARS) { const d = v.pos.distanceTo(p); if (d < R * 1.4) { const k = 1 - d / (R * 1.4); v.hitPt = p.clone(); carHurt(v, dmg * 3 * k); v.lat += (v.pos.x - p.x) * k * 2; } }
  const h = HERO, hd = (h.car ? h.car.pos : h.pos).distanceTo(p); if (hd < R && owner !== 'hero-safe') heroHurt(dmg * .55 * (1 - hd / R));
  if (owner === 'hero') { panic(p.x, p.z, 40); gunHeard(p, 120); if (typeof enemyHear === 'function') enemyHear(p, 120); }
}

/* ---------- tougher Vipers ---------- */
const KINDS = {
  heavy:{ hp:260, gun:'rifle', speed:.6, scale:1.12, acc:.9, label:'HEAVY', outfit:{ shirt:0x2a2a2e, pants:0x1a1a1a, sleeve:'long', hair:'bald', beard:'full' } },
  rusher:{ hp:70, gun:'shotgun', speed:1.6, scale:.98, acc:1, label:'', outfit:{ shirt:0x57e07a, pants:0x24304a, sleeve:'short' } },
  sniper:{ hp:60, gun:'sniper', speed:.4, scale:1, acc:1.35, label:'SNIPER', outfit:{ shirt:0x3a4a2a, pants:0x3a4a2a, sleeve:'long', hair:'buzz' } },
};
function spawnKind(kind, x, z, o) {
  const K = KINDS[kind]; o = Object.assign({ gun:K.gun, hp:K.hp }, o || {});
  const p = spawnViper(x, z, o); p.kind = kind; p.speedK = K.speed; p.accK = K.acc;
  if (K.scale !== 1) p.c.body.scale.multiplyScalar(K.scale);
  // dress them for their job (keeps the green bandana)
  const M = p.c.mat; if (M && M.onBeforeCompile) { const oo = Object.assign({}, p.c.outfit, K.outfit), nm = humMat(oo); p.c.body.traverse(b => { if (b.isSkinnedMesh) b.material = nm; }); p.c.mat = nm; }
  if (K.label) p.label = K.label;
  if (kind === 'heavy') p.armor = true;
  return p;
}

/* ---------- smarter police ---------- */
// each officer on foot goes for a different side of you instead of all running in a line
function copFlank(p, hp) { if (p.flank == null) p.flank = (COPS.indexOf(p) % 4) * Math.PI / 2 + rnd(-.4, .4); const r = 9; return { x:hp.x + Math.cos(p.flank) * r, z:hp.z + Math.sin(p.flank) * r }; }
// roadblocks: two police cars across the road ahead of you, officers behind them
const BLOCKS = [];
function roadblockTick(dt) {
  const h = HERO, v = h.car;
  for (let i = BLOCKS.length - 1; i >= 0; i--) { const B = BLOCKS[i]; B.t -= dt; if (B.t < 0 || h.stars < 2 || Math.hypot(B.x - h.pos.x, B.z - h.pos.z) > 400) { for (const c of B.cars) carRemove(c); for (const c of B.cops) { const k = COPS.indexOf(c); if (k >= 0) COPS.splice(k, 1); if (!c.dead) charRemove(c.c); } BLOCKS.splice(i, 1); } }
  if (h.stars < 3 || !v || Math.abs(v.speed) < 12 || BLOCKS.length >= 2 || (G.t - (roadblockTick.last || 0)) < 22) return;
  // the next junction ahead on your street
  const f = carFwd(v), L = WORLD.lines, near = a => L.reduce((b, l) => Math.abs(l - a) < Math.abs(b - a) ? l : b, L[0]);
  const ax = Math.abs(f.x) > Math.abs(f.z) ? 'x' : 'z', ahead = v.pos.clone().addScaledVector(f, 140);
  if (ahead.x < WORLD.lo || ahead.x > WORLD.hi || ahead.z < WORLD.lo || ahead.z > WORLD.hi) return;
  const x = ax === 'x' ? near(ahead.x) + Math.sign(-f.x) * 14 : near(v.pos.x), z = ax === 'z' ? near(ahead.z) + Math.sign(-f.z) * 14 : near(v.pos.z);
  roadblockTick.last = G.t;
  const B = { x, z, t:50, cars:[], cops:[] }, across = ax === 'z' ? Math.PI / 2 : 0;
  for (const s of [-1, 1]) { const cx = x + (ax === 'z' ? s * 2.6 : 0), cz = z + (ax === 'x' ? s * 2.6 : 0); const c = carMake('police', cx, cz, across + (s > 0 ? Math.PI : 0), { cop:true, block:true }); c.lightOn = true; B.cars.push(c);
    const o = makeChar('police', { cop:true }); o.pos.set(cx - (ax === 'x' ? Math.sign(-f.x) * 4 : 0), 0, cz - (ax === 'z' ? Math.sign(-f.z) * 4 : 0)); const p = { c:o, cop:true, t:0, hp:110, block:true }; COPS.push(p); B.cops.push(p); }
  BLOCKS.push(B); toast('🚧 Roadblock ahead!');
}
// SWAT: at 5 stars a black van arrives with four armoured officers carrying rifles
function swatTick() {
  const h = HERO; if (h.stars < 5 || h.dead || (G.t - (swatTick.last || -99)) < 45) return; swatTick.last = G.t;
  const hp = h.car ? h.car.pos : h.pos, a = Math.random() * 6.28, x = hp.x + Math.cos(a) * 45, z = hp.z + Math.sin(a) * 45;
  const van = carMake('van', x, z, Math.atan2(-(hp.x - x), -(hp.z - z)), { cop:true, swat:true }); van.g.traverse(o => { if (o.isMesh && o.material && !o.userData.swat) { o.material = o.material.clone(); o.material.color.multiplyScalar(.18); o.userData.swat = 1; } });
  for (let k = 0; k < 4; k++) { const c = makeChar('police', { cop:true, outfit:{ shirt:0x16181c, pants:0x16181c, shoes:0x101010, cap:true } }); c.pos.set(x + rnd(-3, 3), floorY(x, z), z + rnd(-3, 3)); const p = { c, cop:true, t:0, hp:220, swat:true, gunId:'rifle' }; c.gun = gunModel('rifle'); COPS.push(p); }
  toast('🚨 SWAT is here!'); SFX.busted && 0;
}
function fightTick(dt) {
  nadeTick(dt); roadblockTick(dt); swatTick();
  if (pressed('KeyG') || IN.press.tNade) { IN.press.tNade = false; heroThrow(); }
}
