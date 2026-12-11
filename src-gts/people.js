/* ================= people: the two heroes, pedestrians and police officers (Kenney Blocky Characters, CC0).
   Nobody bleeds: knocked-down people fall over with dizzy stars and get back up. ================= */
const CHAR_K = .68;   // the Kenney character is about 2.7 units tall -> about 1.85 m
const PEOPLE = [], CHARMAT = {};    // everyone walking around (not the heroes)
function makeChar(skin, opts) {
  opts = opts || {};
  const root = new THREE.Group(); let body = null;
  if (ASSETS.char) { body = ASSETS.char.clone(true); const tex = skinTex(skin);
    const mk = 'm' + skin + (opts.tint || ''), mat = CHARMAT[mk] || (CHARMAT[mk] = new THREE.MeshStandardMaterial({ map:tex, roughness:.72, metalness:0, color:opts.tint || 0xffffff }));
    body.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = renderer.shadowMap.enabled; } });
    body.scale.setScalar(CHAR_K); root.add(body); }
  else { body = new THREE.Mesh(new THREE.BoxGeometry(.8, 1.8, .5), new THREE.MeshStandardMaterial({ color:0xff8a3d })); body.position.y = .9; root.add(body); }
  const P = {}; root.traverse(o => { if (/^(leg-left|leg-right|arm-left|arm-right|head|torso)$/.test(o.name) && !P[o.name]) P[o.name] = o; });
  // a police hat for officers
  if (opts.cop && P.head) { const hat = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 1.6, 16), new THREE.MeshStandardMaterial({ color:0x1e2a6e, roughness:.6 })); hat.position.y = 8.4; P.head.add(hat);
    const peak = new THREE.Mesh(new THREE.BoxGeometry(8.2, .4, 3), hat.material); peak.position.set(0, 7.7, 4.4); P.head.add(peak);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, .3), new THREE.MeshBasicMaterial({ color:new THREE.Color(1.6, 1.4, .4), toneMapped:false })); badge.position.set(0, 8.4, 4.5); P.head.add(badge); }
  // dizzy stars, shown while knocked down
  const dz = new THREE.Group(); for (let k = 0; k < 3; k++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(.13), new THREE.MeshBasicMaterial({ color:new THREE.Color(2, 1.8, .3), toneMapped:false })); s.position.set(Math.cos(k * 2.1) * .45, 0, Math.sin(k * 2.1) * .45); dz.add(s); }
  dz.position.y = 2.1; dz.visible = false; root.add(dz);
  scene.add(root);
  return { root, body, P, dz, walk:0, pos:new V3(), vel:new V3(), yaw:0, down:0, skin };
}
function animChar(c, dt, speed, opts) {
  opts = opts || {}; const P = c.P;
  c.root.position.copy(c.pos); c.root.rotation.set(0, c.yaw, 0);
  if (c.down > 0) {   // knocked down: lying on the ground, stars spinning
    c.body.rotation.x = lerp(c.body.rotation.x, -Math.PI / 2, Math.min(1, dt * 10)); c.body.position.y = .25; c.dz.visible = true; c.dz.rotation.y += dt * 4; c.dz.position.y = .8;
    return;
  }
  c.body.rotation.x = lerp(c.body.rotation.x, 0, Math.min(1, dt * 8)); c.body.position.y = 0; c.dz.visible = false;
  c.walk += dt * speed * 1.6; const sw = Math.sin(c.walk) * Math.min(1, speed / 3) * (speed > 6 ? .9 : .6);
  if (P['leg-left']) { P['leg-left'].rotation.x = sw; P['leg-right'].rotation.x = -sw; }
  if (P['arm-left']) {
    if (opts.aim) { P['arm-right'].rotation.x = -1.45; P['arm-left'].rotation.x = -1.2; P['arm-left'].rotation.z = -.4; }
    else if (opts.hands) { P['arm-right'].rotation.x = P['arm-left'].rotation.x = -2.9; P['arm-left'].rotation.z = 0; }   // hands up (busted)
    else { P['arm-left'].rotation.x = -sw; P['arm-right'].rotation.x = sw; P['arm-left'].rotation.z = 0; }
  }
}
function charRemove(c) { c.root.removeFromParent(); }

/* ---------- the heroes ---------- */
const HEROES = [
  { n:'Max', skin:'d', col:'#ff3fa4', c:null, pos:new V3(), yaw:0, car:null, cash:0, stars:0, starT:0, seen:0, lostT:0 },
  { n:'Rosa', skin:'f', col:'#2fe6ff', c:null, pos:new V3(), yaw:0, car:null, cash:0, stars:0, starT:0, seen:0, lostT:0 },
];
let HERO = HEROES[0];
const CAM = { yaw:0, pitch:-.12, dist:5.5, swap:0 };
const PLAYER = { vel:new V3(), onGround:true, sprint:false, fireCd:0, aimT:0, gun:null };
function heroesInit() {
  const H = WORLD.places.hideout;
  HEROES.forEach((h, i) => { if (h.c) charRemove(h.c); h.c = makeChar(h.skin); h.pos.set(H.x + (i ? 4 : -4), floorY(H.x, H.z + 9), H.z + 9); h.c.pos.copy(h.pos); h.car = null; h.yaw = Math.PI; });
  HERO = HEROES[0];
  // the stun blaster in the active hero's hand
  const g = model('blaster-g', 1.1); if (g) { PLAYER.gun = g; g.traverse(o => { if (o.isMesh) o.castShadow = false; }); }
  heroGun();
}
function heroGun() { const g = PLAYER.gun; if (!g) return; g.removeFromParent(); const arm = HERO.c && HERO.c.P['arm-right']; if (arm) { arm.add(g); g.position.set(-.2, -1.05, .35); g.rotation.set(Math.PI / 2, Math.PI, 0); g.scale.setScalar(1.1 / CHAR_K); } }
// walking around as the hero
function heroMove(dt) {
  const h = HERO, c = h.c, V = PLAYER.vel;
  let fx = 0, fz = 0; const K = IN.keys;
  if (K.KeyW || K.ArrowUp) fz -= 1; if (K.KeyS || K.ArrowDown) fz += 1; if (K.KeyA || K.ArrowLeft) fx -= 1; if (K.KeyD || K.ArrowRight) fx += 1;
  if (IN.stick) { fx = IN.tx; fz = IN.tz; }
  const m = Math.hypot(fx, fz); if (m > 1) { fx /= m; fz /= m; }
  const s = Math.sin(CAM.yaw), co = Math.cos(CAM.yaw), wx = fx * co + fz * s, wz = -fx * s + fz * co;
  const sprint = K.ShiftLeft || K.ShiftRight || IN.tbtn.tSprint || (IN.stick && Math.hypot(IN.tx, IN.tz) > .92);
  const sp = (sprint ? 8.5 : 4.6) * (c.down > 0 ? 0 : 1) * (h.busted ? 0 : 1) * (isSea(h.pos.x, h.pos.z) ? .45 : 1);
  V.x = lerp(V.x, wx * sp, Math.min(1, dt * 10)); V.z = lerp(V.z, wz * sp, Math.min(1, dt * 10));
  if ((pressed('Space') || pressed('tJump')) && PLAYER.onGround && c.down <= 0) { V.y = 6.5; PLAYER.onGround = false; }
  V.y -= 22 * dt;
  h.pos.x += V.x * dt; h.pos.z += V.z * dt; h.pos.y += V.y * dt;
  colPush(h.pos, .45, h.pos.y + .5);
  const f = Math.max(floorY(h.pos.x, h.pos.z), -1.2); if (h.pos.y <= f) { h.pos.y = f; V.y = 0; PLAYER.onGround = true; }
  const hs = Math.hypot(V.x, V.z); if (hs > .3) h.yaw = lerp(h.yaw, h.yaw + angDiff(Math.atan2(V.x, V.z), h.yaw), Math.min(1, dt * 12));
  if (PLAYER.aimT > 0) h.yaw = CAM.yaw + Math.PI;   // face where you're aiming
  c.pos.copy(h.pos); c.yaw = h.yaw; animChar(c, dt, hs, { aim:PLAYER.aimT > 0, hands:h.busted });
}
// the stun blaster: knocks people down for a few seconds (police too). Shooting people is a crime.
const BOLTS = [];
function heroShoot() {
  if (PLAYER.fireCd > 0 || HERO.car || HERO.c.down > 0) return; PLAYER.fireCd = .32; PLAYER.aimT = 1.2; SFX.zap();
  const dir = new V3(); camera.getWorldDirection(dir);
  const from = HERO.pos.clone().setY(HERO.pos.y + 1.35);
  // what is under the crosshair: the nearest person along the camera ray
  let best = null, bd = 70;
  for (const p of PEOPLE.concat(typeof COPS !== 'undefined' ? COPS : [])) { if (p.c.down > 0) continue;
    const c = p.c.pos.clone().setY(p.c.pos.y + 1.1), toC = c.clone().sub(camera.position), t = toC.dot(dir); if (t < 0 || t > bd) continue;
    const miss = toC.clone().addScaledVector(dir, -t).length(); if (miss < .9 && colRay(from, c, 1)) { best = p; bd = t; } }
  const end = best ? best.c.pos.clone().setY(best.c.pos.y + 1.1) : camera.position.clone().addScaledVector(dir, 60);
  const g = new THREE.BufferGeometry().setFromPoints([from, end]), l = new THREE.Line(g, new THREE.LineBasicMaterial({ color:new THREE.Color(.6, 2, 2.4), toneMapped:false })); scene.add(l); BOLTS.push({ l, t:.12 });
  if (best) { best.c.down = best.cop ? 7 : 5; SFX.hit(); if (typeof crimeSeen === 'function') crimeSeen(best.cop ? 2 : 1, best.c.pos, best.cop ? 'stunned a cop' : 'zapped someone'); if (!best.cop) best.flee = 12; }
}
function boltTick(dt) { for (let i = BOLTS.length - 1; i >= 0; i--) { const b = BOLTS[i]; b.t -= dt; if (b.t <= 0) { b.l.removeFromParent(); b.l.geometry.dispose(); BOLTS.splice(i, 1); } } }

/* ---------- pedestrians: walk round the blocks, run away from trouble ---------- */
const PED_SKINS = 'abcdefghi'.split('');
function pedSpawn(nearX, nearZ) {
  const cands = WORLD.blocks.filter(B => Math.hypot(B.cx - nearX, B.cz - nearZ) < 220 && Math.hypot(B.cx - nearX, B.cz - nearZ) > 60); if (!cands.length) return;
  const B = pick(cands), side = (Math.random() * 4) | 0, t = rnd(-26, 26), R = 27.5;
  const p = { B, c:makeChar(pick(PED_SKINS)), side, dir:Math.random() < .5 ? 1 : -1, flee:0, speed:rnd(1.3, 1.9) };
  const [x, z] = pedPoint(B, side, t); p.c.pos.set(x, .2, z); p.t = t; PEOPLE.push(p);
}
function pedPoint(B, side, t) { const R = 27.5; return side === 0 ? [B.cx + t, B.cz - R] : side === 1 ? [B.cx + R, B.cz + t] : side === 2 ? [B.cx - t, B.cz + R] : [B.cx - R, B.cz - t]; }
function pedTick(dt) {
  const hx = HERO.pos.x, hz = HERO.pos.z;
  while (PEOPLE.length < (SET.q >= 2 ? 34 : 18)) { const n = PEOPLE.length; pedSpawn(hx, hz); if (PEOPLE.length === n) break; }
  for (let i = PEOPLE.length - 1; i >= 0; i--) {
    const p = PEOPLE[i], c = p.c, d = Math.hypot(c.pos.x - hx, c.pos.z - hz);
    if (d > 260) { charRemove(c); PEOPLE.splice(i, 1); continue; }
    if (c.down > 0) { c.down -= dt; animChar(c, dt, 0); continue; }
    let vx = 0, vz = 0, sp = p.speed;
    if (p.flee > 0) { p.flee -= dt; sp = 7; const ax = c.pos.x - (p.fx != null ? p.fx : hx), az = c.pos.z - (p.fz != null ? p.fz : hz), L = Math.hypot(ax, az) || 1; vx = ax / L; vz = az / L; }
    else { // walk along the pavement round the block, turning at the corners
      p.t += p.dir * sp * dt; if (p.t > 27.5 && p.dir > 0) { p.side = (p.side + 1) % 4; p.t = -27.5; } else if (p.t < -27.5 && p.dir < 0) { p.side = (p.side + 3) % 4; p.t = 27.5; }
      const [x, z] = pedPoint(p.B, p.side, p.t); vx = x - c.pos.x; vz = z - c.pos.z; const L = Math.hypot(vx, vz); if (L > .01) { vx /= L; vz /= L; } sp = Math.min(sp, L / dt); }
    c.pos.x += vx * sp * dt; c.pos.z += vz * sp * dt; colPush(c.pos, .4, 1); c.pos.y = floorY(c.pos.x, c.pos.z);
    if (vx || vz) c.yaw = lerp(c.yaw, c.yaw + angDiff(Math.atan2(vx, vz), c.yaw), Math.min(1, dt * 8));
    animChar(c, dt, sp);
  }
}
// something scary happened here: people nearby run away
function panic(x, z, r) { for (const p of PEOPLE) if (Math.hypot(p.c.pos.x - x, p.c.pos.z - z) < r) { p.flee = rnd(6, 10); p.fx = x; p.fz = z; } }
