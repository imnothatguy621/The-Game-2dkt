/* ================= people: the two heroes, pedestrians and police officers (Kenney Blocky Characters, CC0).
   Nobody bleeds: knocked-down people fall over with dizzy stars and get back up. ================= */
const CHAR_K = .58;   // Kenney's animated characters are about 3.1 units tall -> about 1.8 m
const PEOPLE = [], CHARMAT = {};
// body type for each outfit (Kenney Animated Characters: Protagonists, CC0)
const FEM = { 'skater-feminine':1, 'cyborg-feminine':1, 'ped-b':1, 'ped-e':1 };
function charMat(skin) {
  if (CHARMAT[skin]) return CHARMAT[skin];
  const t = TEXL.load(ASSETS.base + 'people/' + skin + '.jpg'); t.encoding = THREE.sRGBEncoding; t.flipY = false; t.anisotropy = 4;
  return CHARMAT[skin] = new THREE.MeshStandardMaterial({ map:t, roughness:.7, metalness:0, skinning:true });
}
function makeChar(skin, opts) {
  opts = opts || {};
  const root = new THREE.Group(), src = ASSETS.ppl && (ASSETS.ppl.bodies[FEM[skin] ? 'ch-fem' : 'ch-large']);
  let body, mixer = null, acts = {}, hand = null;
  if (src) {
    body = THREE.SkeletonUtils.clone(src); body.scale.setScalar(CHAR_K);
    body.traverse(o => { if (o.isSkinnedMesh || o.isMesh) { o.material = charMat(skin); o.castShadow = renderer.shadowMap.enabled; o.frustumCulled = false; } if (o.isBone && o.name === 'RightHand') hand = o; });
    mixer = new THREE.AnimationMixer(body);
    for (const [k, clip] of Object.entries(ASSETS.ppl.clips)) { const a = mixer.clipAction(clip); acts[k] = a; if (k === 'death' || k === 'jump' || k === 'punch') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
    acts.idle.play();
  } else { body = new THREE.Mesh(new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(.35, 1.1, 4, 8) : new THREE.CylinderGeometry(.35, .35, 1.8, 10), new THREE.MeshStandardMaterial({ color:0xff8a3d })); body.position.y = .9; }
  root.add(body);
  // a police cap for officers
  if (opts.cop && src) { const head = body.getObjectByName('Head'); if (head) { const capM = new THREE.MeshStandardMaterial({ color:0x18224f, roughness:.55 });
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(.36, .4, .26, 20), capM); cap.position.set(0, .62, .02);
      const peak = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .04, 20, 1, false, -Math.PI / 2.2, Math.PI / 1.1), capM); peak.position.set(0, .5, .06);
      const badge = new THREE.Mesh(new THREE.CircleGeometry(.07, 12), new THREE.MeshBasicMaterial({ color:new THREE.Color(1.8, 1.5, .5), toneMapped:false })); badge.position.set(0, .64, .37);
      const g = new THREE.Group(); g.add(cap, peak, badge); g.scale.setScalar(1 / CHAR_K * .58); head.add(g); } }
  // dizzy stars while knocked down
  const dz = new THREE.Group(); for (let k = 0; k < 3; k++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(.11), new THREE.MeshBasicMaterial({ color:new THREE.Color(2, 1.8, .3), toneMapped:false })); s.position.set(Math.cos(k * 2.1) * .4, 0, Math.sin(k * 2.1) * .4); dz.add(s); }
  dz.visible = false; root.add(dz);
  // a soft dark patch on the ground under each person (contact shadow)
  root.add(blobShadow(.7));
  scene.add(root);
  return { root, body, mixer, acts, cur:'idle', hand, P:{}, dz, pos:new V3(), vel:new V3(), yaw:0, down:0, skin, lod:0 };
}
function charPlay(c, k, fade) { if (!c.mixer || c.cur === k || !c.acts[k]) return; const a = c.acts[k], b = c.acts[c.cur]; a.reset(); a.play(); if (b) a.crossFadeFrom(b, fade || .2, false); c.cur = k; }
function animChar(c, dt, speed, opts) {
  opts = opts || {};
  c.root.position.copy(c.pos); c.root.rotation.set(0, c.yaw, 0);
  let k;
  if (c.down > 0) { k = 'death'; c.dz.visible = true; c.dz.rotation.y += dt * 4; c.dz.position.y = .7; }
  else { c.dz.visible = false; k = opts.air ? 'jump' : opts.hands ? 'crouch' : opts.aim && speed < 1 ? 'shoot' : speed < .3 ? 'idle' : speed < 4.8 ? 'walk' : 'run'; }
  charPlay(c, k, k === 'death' ? .15 : .22);
  if (c.mixer) { if (k === 'walk' || k === 'run') c.acts[k].timeScale = clamp(speed / (k === 'walk' ? 2.2 : 6.5), .6, 1.6);
    // people far away animate less often (keeps iPads smooth)
    const far = camera.position.distanceToSquared(c.pos) > 60 * 60; c.lod = (c.lod || 0) + dt; if (!far || c.lod > .1) { c.mixer.update(c.lod); c.lod = 0; } }
}
function charRemove(c) { c.root.removeFromParent(); if (c.mixer) c.mixer.stopAllAction(); }
// contact shadow: a soft round dark patch
let BLOBM = null;
function blobShadow(r) {
  if (!BLOBM) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    BLOBM = new THREE.MeshBasicMaterial({ map:new THREE.CanvasTexture(cv), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 }); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), BLOBM); m.rotation.x = -Math.PI / 2; m.position.y = .03; m.renderOrder = 1; return m;
}

/* ---------- the heroes ---------- */
const HEROES = [
  { n:'Max', skin:'criminal-masculine', col:'#ff3fa4', c:null, pos:new V3(), yaw:0, car:null, cash:0, stars:0, starT:0, seen:0, lostT:0 },
  { n:'Rosa', skin:'skater-feminine', col:'#2fe6ff', c:null, pos:new V3(), yaw:0, car:null, cash:0, stars:0, starT:0, seen:0, lostT:0 },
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
function heroGun() { const g = PLAYER.gun; if (!g) return; g.removeFromParent(); const hand = HERO.c && HERO.c.hand; if (hand) { hand.add(g); g.position.set(0, .25, .1); g.rotation.set(0, -Math.PI / 2, -Math.PI / 2); g.scale.setScalar(.38 / CHAR_K); } }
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
  c.pos.copy(h.pos); c.yaw = h.yaw; animChar(c, dt, hs, { aim:PLAYER.aimT > 0, hands:h.busted, air:!PLAYER.onGround && V.y > -3 });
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
const PED_SKINS = ['adventurer', 'skater-masculine', 'cyborg-feminine', 'ped-a', 'ped-b', 'ped-c', 'ped-d', 'ped-e'];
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
