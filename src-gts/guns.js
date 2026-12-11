/* ================= guns: real-looking firearms (Quaternius "Ultimate Gun Pack", CC0) held properly with both hands.
   No blood: anyone who is taken out falls over and fades away. ================= */
const GUNS = {
  fists:   { n:'Fists', icon:'👊', melee:true, dmg:22, rate:.5, loud:0 },
  pistol:  { n:'Pistol', icon:'🔫', m:'handgun', s:.14, grip:[-.05, -.35], muz:[1.51, .55], dmg:26, rate:.2, mag:12, rel:1.2, spread:.012, range:90, loud:55, ammo:'p', one:true },
  silenced:{ n:'Silenced Pistol', icon:'🤫', m:'handgun', sil:true, s:.14, grip:[-.05, -.35], muz:[3.1, .55], dmg:24, rate:.24, mag:12, rel:1.3, spread:.01, range:80, loud:6, ammo:'p', one:true },
  revolver:{ n:'Revolver', icon:'🤠', m:'revolver', s:.15, grip:[-.1, -.3], muz:[1.74, .4], dmg:62, rate:.55, mag:6, rel:2, spread:.008, range:100, loud:75, ammo:'p', one:true },
  smg:     { n:'SMG', icon:'⚡', m:'uzi', s:.15, grip:[-.1, -.4], fore:[.9, -.1], muz:[2.25, .55], dmg:13, rate:.075, auto:true, mag:30, rel:1.6, spread:.035, range:60, loud:55, ammo:'s' },
  shotgun: { n:'Shotgun', icon:'💥', m:'shotgun', s:.2, grip:[-.2, -.3], fore:[1.6, -.2], muz:[3.8, .2], dmg:13, pellets:8, rate:.85, mag:6, rel:2.4, spread:.075, range:38, loud:80, ammo:'g' },
  rifle:   { n:'Assault Rifle', icon:'🎯', m:'ar', s:.2, grip:[-.25, -.3], fore:[1.8, -.1], muz:[3.82, .35], dmg:22, rate:.11, auto:true, mag:30, rel:2, spread:.02, range:130, loud:90, ammo:'r' },
  sniper:  { n:'Sniper Rifle', icon:'🔭', m:'scout', s:.18, grip:[-.25, -.3], fore:[1.7, -.05], muz:[5.25, .3], dmg:150, rate:1.3, mag:5, rel:2.6, spread:.002, range:280, loud:110, ammo:'n', zoom:true },
};
const GUN_ORDER = ['fists', 'pistol', 'silenced', 'revolver', 'smg', 'shotgun', 'rifle', 'sniper'];
const AMMO = { p:{ n:'Pistol bullets', amt:36, price:60 }, s:{ n:'SMG bullets', amt:90, price:90 }, g:{ n:'Shotgun shells', amt:16, price:90 }, r:{ n:'Rifle bullets', amt:90, price:120 }, n:{ n:'Sniper bullets', amt:10, price:150 } };
// what you own: guns, spare ammo, bullets in each magazine
const INV = { guns:{ fists:1, pistol:1 }, ammo:{ p:48, s:0, g:0, r:0, n:0 }, mag:{}, cur:'pistol' };
try { const s = JSON.parse(localStorage.getItem('gts_inv') || 'null'); if (s) Object.assign(INV, s); } catch (e) {}
for (const k in GUNS) if (INV.mag[k] == null) INV.mag[k] = GUNS[k].mag || 0;
function saveInv() { try { localStorage.setItem('gts_inv', JSON.stringify(INV)); } catch (e) {} }
function giveGun(id, ammo) { const had = INV.guns[id]; INV.guns[id] = 1; const G = GUNS[id]; if (G.ammo) INV.ammo[G.ammo] += ammo != null ? ammo : G.mag * 3; INV.mag[id] = G.mag; if (!had) { INV.cur = id; heroGun(); } saveInv(); }

/* ---------- the gun models: dark polymer, steel, wood ---------- */
const GUNMAT = {};
function gunMat(k) {
  if (GUNMAT[k]) return GUNMAT[k];
  const o = { poly:{ color:0x22252b, roughness:.55, metalness:.15 }, tan:{ color:0x8a7a58, roughness:.6, metalness:.05 }, steel:{ color:0x8d949d, roughness:.28, metalness:.85 }, dark:{ color:0x2c3036, roughness:.35, metalness:.7 }, wood:{ color:0x6e4428, roughness:.55, metalness:0 }, glass:{ color:0x1d2d4a, roughness:.05, metalness:.6 } }[k];
  return GUNMAT[k] = new THREE.MeshStandardMaterial(o);
}
function gunMats(root, id) {
  root.traverse(o => { if (!o.isMesh) return; const n = (o.material.name || '').toLowerCase();
    o.material = gunMat(/glass/.test(n) ? 'glass' : /wood/.test(n) ? (id === 'rifle' ? 'tan' : 'wood') : /lightmetal/.test(n) ? 'steel' : /black|dark|metal/.test(n) ? 'dark' : id === 'rifle' ? 'tan' : 'poly');
    o.castShadow = renderer.shadowMap.enabled; });
}
// a gun ready to hold: the grip is at the group's origin and the barrel points along +x
function gunModel(id) {
  const G = GUNS[id]; if (!G || !G.m || !ASSETS.parts[G.m]) return null;
  const g = new THREE.Group(), inner = ASSETS.parts[G.m].clone(true); inner.position.set(-G.grip[0], -G.grip[1], 0); inner.rotation.set(0, 0, 0); gunMats(inner, id); g.add(inner);
  if (G.sil && ASSETS.parts.silencer) { const s = ASSETS.parts.silencer.clone(true); gunMats(s, id); s.position.set(1.45, .6, 0); inner.add(s); }
  g.scale.setScalar(G.s); g.userData.id = id;
  g.userData.muz = new V3(G.muz[0] - G.grip[0], G.muz[1] - G.grip[1], 0);
  g.userData.fore = G.fore ? new V3(G.fore[0] - G.grip[0], G.fore[1] - G.grip[1], 0) : null;
  scene.add(g); return g;
}

/* ---------- holding a gun: arms bent with a little two-bone IK so both hands are on it ---------- */
const _ta = new V3(), _tb = new V3(), _tc = new V3(), _td = new V3(), _te = new V3(), _tf = new V3(), _tq = new THREE.Quaternion(), _tq2 = new THREE.Quaternion(), _UPY = new V3(0, 1, 0), _M4 = new THREE.Matrix4();
// which way a bone runs (towards its first child): +y in most rigs, +x in Unreal-style ones
function boneAxis(b) { if (b.userData.ax) return b.userData.ax; const ch = b.children.find(o => o.isBone); return b.userData.ax = ch && ch.position.lengthSq() > 1e-10 ? ch.position.clone().normalize() : _UPY.clone(); }
const _tq3 = new THREE.Quaternion();
function boneAim(b, to) {   // turn bone b so it points at world point `to`, keeping as much of its twist as possible
  b.getWorldPosition(_ta); _tb.copy(to).sub(_ta); if (_tb.lengthSq() < 1e-8) return; _tb.normalize();
  b.getWorldQuaternion(_tq3); const cur = boneAxis(b).clone().applyQuaternion(_tq3);
  _tq2.setFromUnitVectors(cur, _tb); _tq3.premultiply(_tq2);   // the smallest turn from where it points now
  b.parent.getWorldQuaternion(_tq).invert(); b.quaternion.copy(_tq).multiply(_tq3); b.updateMatrixWorld(true);
}
function twoBone(up, lo, hand, T, pole) {
  const S = up.getWorldPosition(new V3()), E0 = lo.getWorldPosition(new V3()), H0 = hand.getWorldPosition(new V3());
  const la = S.distanceTo(E0), lb = E0.distanceTo(H0), d0 = _tc.copy(T).sub(S), d = clamp(d0.length(), .05, (la + lb) * .995); d0.normalize();
  const cosA = clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  _td.copy(pole).addScaledVector(d0, -pole.dot(d0)); if (_td.lengthSq() < 1e-6) _td.set(0, -1, 0); _td.normalize();
  const elbow = _te.copy(S).addScaledVector(d0, cosA * la).addScaledVector(_td, sinA * la), tgt = _tf.copy(S).addScaledVector(d0, d);
  boneAim(up, elbow); boneAim(lo, tgt);
}
function charBones(c) {
  if (c.bones) return c.bones; const B = {}; c.body.traverse(o => { if (o.isBone) B[o.name] = o; }); return c.bones = B;
}
// pose the arms and put the gun in the hands. aimDir: where they're aiming (null = holding it low and ready)
function holdGun(c, gun, aimDir) {
  if (!gun || !c.body) return; const B = charBones(c); if (!B.RightArm || !B.LeftArm) return;
  const G = GUNS[gun.userData.id], k = CHAR_K / .58, yaw = c.yaw, fwd = _tf.set(Math.sin(yaw), 0, Math.cos(yaw)).clone(), right = new V3(-Math.cos(yaw), 0, Math.sin(yaw)), down = new V3(0, -1, 0);
  c.root.updateMatrixWorld(true);
  const SR = B.RightArm.getWorldPosition(new V3()), SL = B.LeftArm.getWorldPosition(new V3());
  let dir, handT;
  if (aimDir) { dir = aimDir.clone().normalize();
    handT = SR.clone().addScaledVector(dir, (G.one ? .46 : .3) * k).addScaledVector(right, G.one ? -.13 * k : 0).addScaledVector(down, G.one ? .03 : .05 * k);
  } else { // low ready: muzzle down and forward, rifles across the body
    dir = fwd.clone().multiplyScalar(G.one ? .9 : .75).addScaledVector(down, G.one ? .5 : .28).addScaledVector(right, G.one ? -.1 : -.62).normalize();
    handT = SR.clone().addScaledVector(fwd, (G.one ? .3 : .22) * k).addScaledVector(down, (G.one ? .3 : .26) * k).addScaledVector(right, -.03 * k);
  }
  twoBone(B.RightArm, B.RightForeArm, B.RightHand, handT, down.clone().addScaledVector(right, .7));
  const H = B.RightHand.getWorldPosition(new V3());
  // the gun: grip in the right hand, barrel along dir, kept upright
  const z = new V3().crossVectors(dir, _UPY); if (z.lengthSq() < 1e-4) z.set(1, 0, 0); z.normalize(); const y = new V3().crossVectors(z, dir);
  _M4.makeBasis(dir, y, z); gun.quaternion.setFromRotationMatrix(_M4); gun.position.copy(H).addScaledVector(dir, .03).addScaledVector(y, -.02);
  if (gun.userData.kick > 0) { gun.position.addScaledVector(dir, -gun.userData.kick * .12); gun.userData.kick *= .8; }
  gun.updateMatrixWorld(true);
  boneAim(B.RightHand, H.clone().addScaledVector(dir, 1).addScaledVector(y, c.human ? 0 : .35));
  // the left hand: on the front grip (rifles) or cupping the right hand (pistols)
  const L = gun.userData.fore ? gun.userData.fore.clone().applyMatrix4(gun.matrixWorld) : H.clone().addScaledVector(right, .04 * k).addScaledVector(dir, .02).addScaledVector(y, -.04);
  if (aimDir || !G.one) twoBone(B.LeftArm, B.LeftForeArm, B.LeftHand, L, down.clone().addScaledVector(right, -.7));
}
function muzzlePos(gun) { gun.updateMatrixWorld(true); return gun.userData.muz.clone().applyMatrix4(gun.matrixWorld); }

/* ---------- the hero's gun ---------- */
function heroGun() {
  if (PLAYER.gun) { PLAYER.gun.removeFromParent(); PLAYER.gun = null; }
  if (!INV.guns[INV.cur]) INV.cur = 'fists';
  PLAYER.gun = gunModel(INV.cur); PLAYER.reload = 0;
}
function gunSwitch(id) {
  if (!INV.guns[id] || INV.cur === id) return; INV.cur = id; heroGun(); SFX.click(); PLAYER.fireCd = .35; saveInv();
}
function gunCycle(n) { const own = GUN_ORDER.filter(k => INV.guns[k]); const i = own.indexOf(INV.cur); gunSwitch(own[(i + n + own.length) % own.length]); }
function gunReload() {
  const id = INV.cur, G = GUNS[id]; if (!G.mag || PLAYER.reload > 0 || INV.mag[id] >= G.mag || INV.ammo[G.ammo] <= 0) return;
  PLAYER.reload = G.rel; SFX.reload();
}
function gunTick(dt) {
  const h = HERO, id = INV.cur, G = GUNS[id];
  for (let k = 1; k <= 8; k++) if (pressed('Digit' + k)) { const g = GUN_ORDER[k - 1]; if (g && INV.guns[g]) gunSwitch(g); }
  if (pressed('KeyQ')) gunCycle(1); if (pressed('KeyR')) gunReload();
  if (PLAYER.reload > 0) { PLAYER.reload -= dt; if (PLAYER.reload <= 0) { const need = G.mag - INV.mag[id], got = Math.min(need, INV.ammo[G.ammo]); INV.mag[id] += got; INV.ammo[G.ammo] -= got; saveInv(); } }
  if (PLAYER.gun) PLAYER.gun.visible = !h.car && CAM.swap <= 0 && !h.busted;
  PLAYER.ads = !h.car && !h.busted && (IN.aim || IN.tbtn.tAim) && !G.melee;
  if (PLAYER.ads) PLAYER.aimT = Math.max(PLAYER.aimT, .3);
}
// where the crosshair points, with a little spread
function aimRay(spread) {
  const dir = new V3(); camera.getWorldDirection(dir);
  if (spread) { const r = new V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(spread); dir.add(r).normalize(); }
  return dir;
}
// how far a shot gets before a wall (steps along the line)
const WALLN = new V3();
function shotWall(a, dir, range) {
  const hitAt = (t0, test) => { let lo = Math.max(0, t0 - 1.2), hi = t0; for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (test(m)) hi = m; else lo = m; } return hi; };
  for (let t = 1; t < range; t += 1.2) { const x = a.x + dir.x * t, y = a.y + dir.y * t, z = a.z + dir.z * t;
    if (y < floorY(x, z) - .05) { WALLN.set(0, 1, 0); return hitAt(t, m => a.y + dir.y * m < floorY(a.x + dir.x * m, a.z + dir.z * m)); }
    for (const b of colNear(x, z)) if (b.tag !== 'tree' && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y < b.y1) {
      const th = hitAt(t, m => { const X = a.x + dir.x * m, Y = a.y + dir.y * m, Z = a.z + dir.z * m; return X > b.x0 && X < b.x1 && Z > b.z0 && Z < b.z1 && Y < b.y1; });
      const X = a.x + dir.x * th, Y = a.y + dir.y * th, Z = a.z + dir.z * th, d = [X - b.x0, b.x1 - X, Z - b.z0, b.z1 - Z, b.y1 - Y], mi = d.indexOf(Math.min(...d));
      WALLN.set(mi === 0 ? -1 : mi === 1 ? 1 : 0, mi === 4 ? 1 : 0, mi === 2 ? -1 : mi === 3 ? 1 : 0); return th; } }
  WALLN.set(0, 0, 0); return range;
}
// everyone a shot can hit
function targets() { const L = []; for (const p of PEOPLE) L.push(p); for (const p of COPS) L.push(p); if (typeof ENEMIES !== 'undefined') for (const p of ENEMIES) L.push(p); if (typeof MIS !== 'undefined' && MIS && MIS.lenny && !MIS.lenny.dead) L.push(MIS.lenny); return L; }
function heroShoot() {
  const h = HERO, id = INV.cur, G = GUNS[id];
  if (PLAYER.fireCd > 0 || h.car || h.c.down > 0 || h.busted) return;
  if (G.melee) { heroPunch(); return; }
  if (PLAYER.reload > 0) return;
  if (INV.mag[id] <= 0) { if (INV.ammo[G.ammo] > 0) gunReload(); else { SFX.click(); toast('No ammo: buy more at the gun shop 🔫'); PLAYER.fireCd = .5; } return; }
  INV.mag[id]--; PLAYER.fireCd = G.rate; PLAYER.aimT = 1.4; CAM.shake = Math.max(CAM.shake, G.dmg > 60 ? .25 : .08); CAM.kick = (CAM.kick || 0) + (G.dmg > 60 ? .05 : .015);
  const from = camera.position.clone(), muz = PLAYER.gun ? muzzlePos(PLAYER.gun) : h.pos.clone().setY(h.pos.y + 1.4);
  if (PLAYER.gun) PLAYER.gun.userData.kick = 1;
  SFX.gun(G); flash(muz, G.sil); shellEject(PLAYER.gun, Object.assign({ id }, G));
  const spread = G.spread * (PLAYER.ads ? .45 : 1) * (Math.hypot(PLAYER.vel.x, PLAYER.vel.z) > 3 ? 1.8 : 1);
  for (let k = 0; k < (G.pellets || 1); k++) {
    const dir = aimRay(spread), wall = shotWall(from, dir, G.range);
    let best = null, bt = wall, head = false;
    for (const p of targets()) { const c = p.c; if (p.dead || p.friend) continue;
      for (const [hy, r, hd] of [[1.55 * CHAR_K / .58, .2, true], [1.05 * CHAR_K / .58, .38, false], [.5, .3, false]]) {
        const cp = _ta.set(c.pos.x, c.pos.y + (c.down > 0 ? .3 : hy), c.pos.z).sub(from), t = cp.dot(dir); if (t < 0 || t > bt) continue;
        if (cp.addScaledVector(dir, -t).length() < r) { best = p; bt = t; head = hd && c.down <= 0; break; } } }
    // cars in the way take the hit (and stop it)
    let car = null; for (const v of CARS) { if (v.dead || v === h.car) continue; const cp = _ta.copy(v.pos).setY(v.pos.y + .8).sub(from), t = cp.dot(dir); if (t < 0 || t > bt) continue; if (cp.addScaledVector(dir, -t).length() < v.T.hw * 1.1) { car = v; bt = t; best = null; } }
    { const pb = planeShot(from, dir, bt, G.dmg); if (pb < bt) { bt = pb; best = null; car = null; } }
    const end = from.clone().addScaledVector(dir, bt);
    tracer(muz, end, G.sil);
    if (best) hitPerson(best, G.dmg * (head ? 2.2 : 1) * (G.pellets && bt > 15 ? .5 : 1), h.pos, head);
    else if (car) { carHurt(car, G.dmg * 1.5); spark(end); bulletHole(end, end.clone().sub(car.pos).setY(0).normalize(), car.g); }
    else if (bt < G.range - .5) { spark(end); if (WALLN.lengthSq() > 0) bulletHole(end, WALLN.clone()); }
  }
  // the sound: people nearby run, and anyone in earshot may call it in (a silencer keeps it quiet)
  if (G.loud > 10) { panic(h.pos.x, h.pos.z, G.loud * .6); gunHeard(h.pos, G.loud); }
  if (typeof enemyHear === 'function') enemyHear(h.pos, G.loud);
}
function heroPunch() {
  const h = HERO; PLAYER.fireCd = GUNS.fists.rate; charPlay(h.c, 'punch', .1); h.c.punchT = .45; SFX.hit();
  const f = new V3(Math.sin(h.yaw), 0, Math.cos(h.yaw));
  for (const p of targets()) { if (p.dead) continue; const d = p.c.pos.clone().sub(h.pos); if (d.length() < 1.6 && d.normalize().dot(f) > .4) { hitPerson(p, GUNS.fists.dmg, h.pos, false, true); break; } }
}
// a person got hit
function hitPerson(p, dmg, from, head, quietHit) {
  if (p.dead) return; if (p.armor && !head) dmg *= .6; p.hp = (p.hp == null ? 100 : p.hp) - dmg; SFX.hit(); p.hitT = .15;
  if (p.onHit) p.onHit(from);
  const crimeStars = p.cop ? 3 : p.enemy ? 0 : 2;
  if (p.hp <= 0) { kill(p, from); if (crimeStars) crimeSeen(crimeStars, p.c.pos, p.cop ? 'Officer down' : 'Someone was taken out', false, quietHit || GUNS[INV.cur].sil ? 8 : 45); if (p.onDie) p.onDie(); }
  else { p.c.hitT = .35; if (!p.enemy) p.flee = 12; if (crimeStars) crimeSeen(Math.max(1, crimeStars - 1), p.c.pos, p.cop ? 'You attacked a cop' : 'Assault', false, quietHit || GUNS[INV.cur].sil ? 8 : 45); if (!p.cop && !p.enemy) p.c.down = Math.max(p.c.down, quietHit ? 2.5 : 0); }
}
// taken out: falls over, then fades away (no blood, nobody left lying around)
const FADING = [];
function kill(p, from) {
  p.dead = true; p.hp = 0; const c = p.c; c.down = 999; if (from) c.yaw = Math.atan2(from.x - c.pos.x, from.z - c.pos.z);   // fall away from the shot if (c.gun) { c.gun.removeFromParent(); c.gun = null; }
  FADING.push({ p, t:2.4 }); if (p.cash) { cashDrop(c.pos, p.cash); p.cash = 0; }
}
function fadeTick(dt) {
  for (let i = FADING.length - 1; i >= 0; i--) { const f = FADING[i], c = f.p.c; f.t -= dt;
    if (f.t < 1 && !c.faded) { c.faded = true; c.body.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; } }); }
    if (c.faded) c.body.traverse(o => { if (o.isMesh) o.material.opacity = Math.max(0, f.t); });
    if (f.t <= 0) { burst(c.pos.clone().setY(c.pos.y + .5), 0xffffff, 8, 2, .6); charRemove(c); FADING.splice(i, 1);
      for (const L of [PEOPLE, COPS, typeof ENEMIES !== 'undefined' ? ENEMIES : []]) { const k = L.indexOf(f.p); if (k >= 0) L.splice(k, 1); } } }
}
// dropped cash you can pick up
const PICKUPS = [];
function cashDrop(p, amt) { const m = new THREE.Mesh(new THREE.BoxGeometry(.4, .12, .22), new THREE.MeshStandardMaterial({ color:0x3fae5a, roughness:.6, emissive:0x0a3a14 })); m.position.copy(p).setY(p.y + .3); scene.add(m); PICKUPS.push({ m, amt, t:60 }); }
function pickupTick(dt) {
  for (let i = PICKUPS.length - 1; i >= 0; i--) { const k = PICKUPS[i]; k.t -= dt; k.m.rotation.y += dt * 2; k.m.position.y = .3 + Math.sin(G.t * 3) * .08;
    if (!HERO.car && k.m.position.distanceTo(HERO.pos.clone().setY(.3)) < 1.4) { HERO.cash += k.amt; SFX.cash(); toast('+$' + k.amt); k.t = 0; }
    if (k.t <= 0) { k.m.removeFromParent(); PICKUPS.splice(i, 1); } }
}
// a gunshot was heard at p: police in earshot raise your stars
function gunHeard(p, loud) {
  if (HERO.stars > 0) return;
  const near = COPCARS.some(c => !c.dead && c.pos.distanceTo(p) < loud * 1.4) || COPS.some(c => !c.dead && c.c.pos.distanceTo(p) < loud * 1.4);
  if (near) setStars(1, 'The police heard gunshots');
  else if (PEOPLE.some(q => !q.dead && q.c.pos.distanceTo(p) < loud * .5)) LATER.push({ t:G.t + 6, f:(h => () => { if (HERO === h && h.stars === 0) setStars(1, 'Someone reported gunshots'); })(HERO) });
}

/* ---------- effects: tracers, muzzle flash, sparks ---------- */
const TRC = [];
function tracer(a, b, quiet) {
  const g = new THREE.BufferGeometry().setFromPoints([a, b]), l = new THREE.Line(g, new THREE.LineBasicMaterial({ color:quiet ? new THREE.Color(.9, .9, .8) : new THREE.Color(2.4, 1.9, 1.1), toneMapped:false, transparent:true, opacity:quiet ? .35 : .9 })); scene.add(l); TRC.push({ o:l, t:.06 });
}
let FLM = null;
function flash(p, quiet) {
  if (quiet) return; if (!FLM) FLM = new THREE.SpriteMaterial({ map:canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,250,220,1)'); r.addColorStop(.35, 'rgba(255,190,80,.8)'); r.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), color:new THREE.Color(2, 1.8, 1.4), toneMapped:false, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending });
  const s = new THREE.Sprite(FLM); s.position.copy(p); s.scale.setScalar(rnd(.45, .7)); s.material.rotation = Math.random() * 6; scene.add(s); TRC.push({ o:s, t:.05 });
}
function spark(p) { burst(p, 0xffd27a, 4, 3, .25); }
function trcTick(dt) { for (let i = TRC.length - 1; i >= 0; i--) { const f = TRC[i]; f.t -= dt; if (f.grow) { const k = 1 - f.t / .35; f.o.scale.setScalar(1 + k * f.grow); f.o.material.opacity = 1 - k; } if (f.t <= 0) { f.o.removeFromParent(); if (f.o.geometry && !f.o.isSprite) f.o.geometry.dispose(); TRC.splice(i, 1); } } }

/* ---------- people who shoot back (police and the Vipers) ---------- */
// p.gunId, p.fireCd; returns true if a shot was fired
function npcShoot(p, dt, acc, onHit) {
  const c = p.c, G = GUNS[p.gunId || 'pistol'], tp = HERO.car ? HERO.car.pos.clone().setY(HERO.car.pos.y + 1) : HERO.pos.clone().setY(HERO.pos.y + 1.2);
  p.fireCd = (p.fireCd || rnd(.4, 1.2)) - dt; if (p.fireCd > 0) return false;
  p.fireCd = G.auto ? (p.burst = ((p.burst || 0) + 1) % 4) ? G.rate * 1.6 : rnd(.9, 1.6) : G.rate * rnd(2.2, 3.5);
  const muz = c.gun ? muzzlePos(c.gun) : c.pos.clone().setY(c.pos.y + 1.4);
  if (!colRay(muz, tp, 1.2)) return false;
  if (c.gun) c.gun.userData.kick = 1;
  if (typeof heroCover === 'function' && heroCover(muz)) acc *= .2;   // you're behind cover
  const hit = Math.random() < acc, miss = new V3(rnd(-1, 1), rnd(-.3, 1), rnd(-1, 1)).multiplyScalar(hit ? 0 : 1.6), end = tp.clone().add(miss);
  flash(muz, G.sil); tracer(muz, end, false); if (camera.position.distanceTo(muz) < 70) SFX.gun(G, camera.position.distanceTo(muz)); if (c.gun && camera.position.distanceTo(muz) < 30) shellEject(c.gun, Object.assign({ id:p.gunId }, G));
  if (hit) onHit(G); else if (Math.random() < .5) spark(end);
  panic(c.pos.x, c.pos.z, 25);
  return true;
}
// the hero takes a hit: armour soaks up most of it
function heroHurt(dmg) {
  const h = HERO; if (h.busted || h.dead) return;
  if (h.car) { carHurt(h.car, dmg * 3); dmg *= .25; }
  const soak = Math.min(h.armor || 0, dmg * .65); h.armor = (h.armor || 0) - soak; h.hp -= dmg - soak; h.hurtT = G.t;
  $('hurt').classList.remove('on'); void $('hurt').offsetWidth; $('hurt').classList.add('on'); CAM.shake = Math.max(CAM.shake, .12);
  if (h.hp <= 0) heroDie();
}
function heroDie() {
  const h = HERO; if (h.dead) return; h.dead = true; h.hp = 0; if (h.car) heroExit(true); h.c.down = 999; SFX.busted();
  big('TAKEN OUT', h.cash ? 'You dropped $' + h.cash.toLocaleString() : 'Off to the hospital'); h.cash = 0; h.stars = 0;
  if (typeof storyFail === 'function') storyFail('You were taken out');
  LATER.push({ t:G.t + 2.2, f:() => $('fade').classList.add('on') });
  LATER.push({ t:G.t + 3.2, f:() => { const P = [WORLD.places.hospital].concat(HOUSES.filter(H => JOBS.owned[H.id])).sort((a, b) => Math.hypot(a.x - h.pos.x, a.z - h.pos.z) - Math.hypot(b.x - h.pos.x, b.z - h.pos.z))[0]; h.pos.set(P.x, floorY(P.x, P.z), P.z); PLAYER.vel.set(0, 0, 0); h.dead = false; h.hp = 100; h.c.down = 0; copsClear(); $('fade').classList.remove('on');
    const fee = Math.min(MONEY.bank, 200); if (fee) { MONEY.bank -= fee; saveMoney(); } hint('You woke up at the hospital' + (fee ? ' (bill: $' + fee + ')' : '') + '.'); } });
}
function heroHeal(dt) { const h = HERO; if (h.dead) return; if (G.t - (h.hurtT || -99) > 6 && h.hp < 100) h.hp = Math.min(100, h.hp + dt * (h.stars ? 2 : 6)); }
