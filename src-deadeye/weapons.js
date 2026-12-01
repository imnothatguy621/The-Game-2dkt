/* ================= weapons: data, quick-scope firing, projectiles, chain lightning, wall-bangs, viewmodels ================= */
const WDEF = [
  // bolt-action
  { id:'scout', n:'Scout .308', cat:'bolt', cost:0, body:100, head:150, cycle:1.0, mag:5, reload:2.1, move:.93, zoom:[30, 16], scopeT:.13, hip:.085, snd:'sniper', col:0x2b3346, acc:0x00e5ff, len:1.0, desc:'One-shot body kills. The classic.' },
  { id:'apex', n:'Apex Heavy', cat:'bolt', cost:1500, body:125, head:200, cycle:1.3, mag:4, reload:2.5, move:.86, zoom:[26, 12], scopeT:.17, hip:.1, snd:'sniper', col:0x3a2d22, acc:0xff8a1a, len:1.15, desc:'Hits harder, longer zoom, heavier to carry.' },
  { id:'rail', n:'Rail-Bolt X', cat:'bolt', cost:4000, body:100, head:150, cycle:.72, mag:6, reload:2.0, move:.95, zoom:[30, 16], scopeT:.12, hip:.08, snd:'sniper', col:0x1a2433, acc:0x7cf7ff, len:1.05, rail:true, desc:'Fast bolt and a glowing rail tracer.' },
  // semi-auto marksman
  { id:'viper', n:'Viper DMR', cat:'semi', cost:1000, body:55, head:110, cycle:.3, mag:10, reload:1.8, move:1.0, zoom:[46, 32], scopeT:.08, hip:.05, snd:'dmr', col:0x23302a, acc:0x7cff6b, len:.85, desc:'Two body shots or one headshot. Light and quick.' },
  { id:'phantom', n:'Phantom 21', cat:'semi', cost:2500, body:52, head:105, cycle:.24, mag:12, reload:1.7, move:1.03, zoom:[50, 36], scopeT:.07, hip:.045, snd:'dmr', col:0x2a2236, acc:0xc08bff, len:.8, desc:'Fastest marksman rifle. Rewards tracking.' },
  { id:'pulse', n:'Pulse Carbine', cat:'semi', cost:5000, body:36, head:72, cycle:.5, mag:18, reload:1.9, move:1.02, zoom:[52, 38], scopeT:.08, hip:.04, snd:'dmr', col:0x1c2c33, acc:0x00ffc8, len:.78, burst:3, gap:.065, desc:'Three-round burst. Shreds at mid range.' },
  // exotic
  { id:'bow', n:'Crossbow', cat:'exotic', cost:3000, body:100, head:150, cycle:1.0, mag:1, reload:.85, move:1.0, zoom:[42, 28], scopeT:.1, hip:.05, snd:'bow', col:0x3b2a1c, acc:0xffd23f, len:.9, proj:{ speed:58, grav:9.8 }, silent:true, desc:'Silent. Bolts drop over distance. Lead your shots.' },
  { id:'tesla', n:'Tesla Rifle', cat:'exotic', cost:6000, body:70, head:120, cycle:.9, mag:6, reload:2.2, move:.97, zoom:[40, 26], scopeT:.12, hip:.06, snd:'tesla', col:0x1b1f3a, acc:0x6ea8ff, len:.95, chain:{ dmg:40, r:7, n:2 }, desc:'Lightning jumps to two more players nearby.' },
  { id:'cannon', n:'Anti-Materiel Cannon', cat:'exotic', cost:8000, body:130, head:220, cycle:1.8, mag:3, reload:3.0, move:.8, zoom:[24, 11], scopeT:.2, hip:.12, snd:'cannon', col:0x30343a, acc:0xff3b5c, len:1.3, pen:2, desc:'Shoots through walls and crates (wall-bangs).' },
  // sidearms & melee
  { id:'revolver', n:'Tactical Revolver', cat:'side', cost:0, body:45, head:95, cycle:.42, mag:6, reload:1.7, move:1.12, zoom:[62], scopeT:.05, hip:.018, snd:'pistol', col:0x2e2e33, acc:0xffd23f, len:.35, pistol:true, desc:'Finish off wounded players. Fast to carry.' },
  { id:'burstp', n:'Burst Pistol', cat:'side', cost:800, body:22, head:46, cycle:.42, mag:15, reload:1.5, move:1.12, zoom:[62], scopeT:.05, hip:.025, snd:'pistol', col:0x24303a, acc:0x00e5ff, len:.33, pistol:true, burst:3, gap:.06, desc:'Three quick rounds per pull.' },
  { id:'karambit', n:'Karambit Knife', cat:'side', cost:0, body:100, head:100, cycle:.55, mag:0, reload:0, move:1.2, zoom:[62], melee:{ range:2.5 }, snd:'knife', col:0x22222a, acc:0xff2bd6, len:.25, desc:'One hit. Run faster with it out.' },
];
const WBY = {}; for (const w of WDEF) WBY[w.id] = w;
const CAMOS = [
  { id:'none', n:'Factory' },
  { id:'carbon', n:'Carbon Fiber', need:{ kills:25 }, hint:'25 KOs' },
  { id:'gold', n:'Gold', need:{ hs:100 }, hint:'100 headshots' },
  { id:'neon', n:'Neon Wireframe', need:{ air:50 }, hint:'50 mid-air KOs' },
];

/* ---------- viewmodel meshes ---------- */
const carbonTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#1c1c22' : '#2b2b33'; g.fillRect(x * 8, y * 8, 8, 8); } const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return t; })();
function camoMat(w, camo, part) {
  if (camo === 'gold') return new THREE.MeshStandardMaterial({ color:part === 'acc' ? 0xfff2a8 : 0xd4a017, metalness:.95, roughness:.22 });
  if (camo === 'carbon') return new THREE.MeshStandardMaterial({ map:carbonTex, color:part === 'acc' ? w.acc : 0xffffff, metalness:.4, roughness:.35 });
  if (camo === 'neon') return new THREE.MeshBasicMaterial({ color:new THREE.Color(part === 'acc' ? 0xffffff : w.acc).multiplyScalar(part === 'acc' ? 3 : 1.6), wireframe:part !== 'acc' });
  return part === 'acc' ? new THREE.MeshBasicMaterial({ color:new THREE.Color(w.acc).multiplyScalar(2.6) }) : new THREE.MeshStandardMaterial({ color:w.col, metalness:.55, roughness:.45 });
}
function gunMesh(w, camo, third) {
  const g = new THREE.Group(), B = camoMat(w, camo, 'body'), A = camoMat(w, camo, 'acc'), D = new THREE.MeshStandardMaterial({ color:0x15161c, metalness:.6, roughness:.5 });
  const add = (geo, m, x, y, z, rx) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; g.add(o); return o; };
  const L = w.len;
  if (w.melee) {
    add(new THREE.BoxGeometry(.035, .05, .14), D, 0, 0, .05);
    const blade = add(new THREE.TorusGeometry(.09, .016, 6, 14, Math.PI * .9), B, 0, .02, -.08); blade.rotation.y = Math.PI / 2;
    add(new THREE.TorusGeometry(.025, .007, 6, 12), A, 0, -.01, .13);
  } else if (w.pistol) {
    add(new THREE.BoxGeometry(.05, .07, .26), B, 0, .03, -.07); add(new THREE.BoxGeometry(.045, .13, .06), D, 0, -.06, .03, -.25);
    add(new THREE.CylinderGeometry(.013, .013, .12, 10), D, 0, .045, -.24, Math.PI / 2); add(new THREE.BoxGeometry(.052, .008, .2), A, 0, .068, -.07);
    if (w.id === 'revolver') add(new THREE.CylinderGeometry(.034, .034, .07, 10), D, 0, .02, -.02, Math.PI / 2);
  } else {
    add(new THREE.BoxGeometry(.065, .09, L * .62), B, 0, 0, -L * .2);                                    // receiver
    add(new THREE.CylinderGeometry(.017, .02, L * .62, 10), D, 0, .01, -L * .72, Math.PI / 2);          // barrel
    add(new THREE.BoxGeometry(.06, .12, .26), B, 0, -.02, L * .22);                                     // stock
    add(new THREE.BoxGeometry(.045, .13, .055), D, 0, -.1, -.02, -.3);                                  // grip
    add(new THREE.BoxGeometry(.05, .08, .07), D, 0, -.08, -L * .22);                                    // mag
    add(new THREE.BoxGeometry(.068, .012, L * .5), A, 0, .05, -L * .2);                                // neon strip
    if (!w.proj) { add(new THREE.CylinderGeometry(.032, .032, .32, 14), D, 0, .095, -L * .2, Math.PI / 2); add(new THREE.CylinderGeometry(.04, .036, .04, 14), A, 0, .095, -L * .2 - .17, Math.PI / 2); }
    if (w.proj) { const lim = add(new THREE.BoxGeometry(.5, .02, .03), B, 0, .02, -L * .62); add(new THREE.BoxGeometry(.02, .02, .32), A, 0, .045, -L * .5); }
    if (w.chain) for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(.04, .008, 6, 12), A, 0, .01, -L * .55 - i * .07);
    if (w.pen) add(new THREE.BoxGeometry(.09, .05, .1), D, 0, .01, -L * 1.0);
  }
  if (!third) g.traverse(o => { if (o.isMesh) { o.renderOrder = 10; } });
  return g;
}

/* ---------- weapon state ---------- */
const WEAP = {
  slots:['scout', 'revolver'], slot:0, ammo:{}, cd:0, reloadT:0, holdT:0, holding:false, scope:0, zoomLvl:0, burstQ:0, burstT:0, vm:null, vmW:null, swapT:0, recoil:0, meleeT:0,
  cur() { return WBY[this.slots[this.slot]]; },
  scoped() { return this.scope > .5; },
  scopeK() { return this.scope; },
};
const VM = new THREE.Group(); vmScene.add(VM); vmScene.add(vmCam);
const FLASH = new THREE.Sprite(new THREE.SpriteMaterial({ map:(() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(.3, 'rgba(255,190,80,.8)'); gr.addColorStop(1, 'rgba(255,120,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })(), transparent:true, blending:THREE.AdditiveBlending, depthWrite:false }));
FLASH.scale.setScalar(.25); FLASH.visible = false; vmScene.add(FLASH);
function equipVM() {
  const w = WEAP.cur(); if (WEAP.vm) VM.remove(WEAP.vm);
  WEAP.vm = gunMesh(w, PROG.camoFor(w.id)); WEAP.vm.scale.setScalar(w.pistol || w.melee ? .75 : .5); WEAP.vmW = w.id; VM.add(WEAP.vm);
  WEAP.swapT = .3; WEAP.scope = 0; WEAP.holding = false;
  if (WEAP.ammo[w.id] == null) WEAP.ammo[w.id] = w.mag;
  HUD.weapon();
}
function resetWeapons(oitc) {
  WEAP.ammo = {}; WEAP.cd = 0; WEAP.reloadT = 0; WEAP.burstQ = 0; WEAP.slot = 0; WEAP.holding = false; WEAP.scope = 0;
  const L = PROG.loadout();
  let pri = L.primary, sec = L.secondary;
  const R = G.rules;
  if (R.only) pri = R.only;
  if (oitc) { sec = 'karambit'; }
  WEAP.slots = [pri, sec];
  for (const id of WEAP.slots) WEAP.ammo[id] = WBY[id].mag;
  if (oitc) WEAP.ammo[pri] = 1;
  equipVM();
}

/* ---------- firing ---------- */
const _dir = new V3(), _org = new V3(), _q = new THREE.Quaternion(), _eul = new THREE.Euler(0, 0, 0, 'YXZ');
function aimDir(spread) {
  _eul.set(ME.pitch + CAMK.kick, ME.yaw, 0); _dir.set(0, 0, -1).applyEuler(_eul);
  if (spread > 0) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread; const right = new V3(1, 0, 0).applyEuler(_eul), up = new V3(0, 1, 0).applyEuler(_eul); _dir.addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize(); }
  return _dir.clone();
}
function muzzleWorld() { const w = WEAP.cur(); _eul.set(ME.pitch, ME.yaw, 0); return camera.position.clone().add(new V3(.14, -.12, -.5 - (w.len || .5) * .4).applyEuler(_eul)); }
// generic hitscan used by players and bots: returns { ent, head, d, point, walls }
function hitscan(org, dir, maxD, shooterId, pen) {
  const wallHits = rayWorld(org, dir, maxD, true);
  let wallsPassed = 0, limit = maxD;
  for (const h of wallHits) { if (pen && wallsPassed < pen && h.s.pen !== 0 && !h.s.floor) { wallsPassed++; continue; } limit = h.d; break; }
  let best = null;
  for (const e of M.ents.values()) {
    if (!e.alive || e.id === shooterId || (G.rules.teams && shooterId && M.sameTeam(e.id, shooterId))) continue;
    const ey = e.pos.y + e.eyeH, hc = new V3(e.pos.x, ey, e.pos.z);
    const th = raySphere(org, dir, hc, .23, limit);
    const tb = rayCyl(org, dir, e.pos.x, e.pos.z, .34, e.pos.y, ey - .16, limit);
    let t = -1, head = false;
    if (th >= 0 && (tb < 0 || th <= tb + .05)) { t = th; head = true; } else if (tb >= 0) t = tb;
    if (t >= 0 && (!best || t < best.d)) best = { ent:e, head, d:t };
  }
  const walls = best ? wallHits.filter(h => h.d < best.d && h.s.pen !== 0 && !h.s.floor).length : wallsPassed;
  if (best) { best.point = org.clone().addScaledVector(dir, best.d); best.walls = walls; return best; }
  const end = limit < maxD ? limit : maxD;
  return { ent:null, d:end, point:org.clone().addScaledVector(dir, end), wall:limit < maxD, walls:wallsPassed };
}
const PROJ = [];
function fireWeapon(scopedShot) {
  const w = WEAP.cur();
  if (WEAP.cd > 0 || WEAP.reloadT > 0 || WEAP.swapT > 0 || !ME.alive) return false;
  if (w.melee) { meleeSwing(w); return true; }
  if (WEAP.ammo[w.id] <= 0) { sfx('click', .5); if (!G.rules.oitc) startReload(); else if (WEAP.slot === 0) { WEAP.slot = 1; equipVM(); } return false; }
  const prog = WEAP.scope;
  // quick-scope accuracy: full accuracy once the scope has settled, hip-fire otherwise
  let spread = scopedShot ? lerp(w.hip * .55, 0, clamp((prog - .5) / .5, 0, 1)) : w.hip;
  if (!ME.onGround) spread += .006;
  if (w.burst) { WEAP.burstQ = w.burst; WEAP.burstT = 0; WEAP.burstSpread = spread; }
  else shootOnce(w, spread);
  WEAP.cd = w.cycle;
  if (w.cat === 'bolt' || w.id === 'cannon') { WEAP.scope = 0; WEAP.holding = false; setTimeout(() => { if (WEAP.cur() === w) sfx('bolt', .5); }, 260); }
  return true;
}
function shootOnce(w, spread) {
  if (WEAP.ammo[w.id] <= 0) return;
  if (!G.rules.infinite || G.rules.oitc) WEAP.ammo[w.id]--;
  const org = camera.position.clone(), dir = aimDir(spread), mz = muzzleWorld();
  sfx(w.snd, w.silent ? .35 : 1);
  CAMK.kick += w.cat === 'bolt' ? .045 : w.id === 'cannon' ? .08 : .02; WEAP.recoil = 1;
  FLASH.visible = !w.silent; FLASH.material.rotation = Math.random() * 6;
  M.netFx({ k:'shot', w:w.id, o:[mz.x, mz.y, mz.z], d:[dir.x, dir.y, dir.z] });
  if (w.proj) { PROJ.push({ pos:org.clone().addScaledVector(dir, .6), vel:dir.clone().multiplyScalar(w.proj.speed), w, owner:'me', t:0, mesh:boltMesh() }); HUD.ammo(); return; }
  const h = hitscan(org, dir, 300, 'me', w.pen || 0);
  tracer(mz, h.point, w.rail ? 0x7cf7ff : w.chain ? 0x8fb4ff : 0xfff2a8, w.rail ? .5 : .2);
  M.netFx({ k:'tr', w:w.id, a:[mz.x, mz.y, mz.z], b:[h.point.x, h.point.y, h.point.z] });
  if (h.ent) {
    let dmg = h.head ? w.head : w.body; if (h.walls) dmg *= Math.pow(.72, h.walls);
    M.damage('me', h.ent.id, Math.round(dmg), { head:h.head, dist:h.d, w:w.id, air:!ME.onGround, walls:h.walls });
    burst(h.point, h.head ? 0xffd23f : 0x00e5ff, h.head ? 10 : 6, 5, .35);
    if (w.chain) chainLightning(h.ent, w, 'me');
  } else burst(h.point, 0xfff2a8, 5, 3.5, .3, .6);
  HUD.ammo();
}
function chainLightning(from, w, owner) {
  let src = from, hit = [from.id];
  for (let i = 0; i < w.chain.n; i++) {
    let next = null, nd = w.chain.r;
    for (const e of M.ents.values()) { if (!e.alive || hit.includes(e.id) || e.id === owner || (G.rules.teams && M.sameTeam(e.id, owner))) continue; const d = e.pos.distanceTo(src.pos); if (d < nd) { nd = d; next = e; } }
    if (!next) break;
    const a = src.pos.clone().setY(src.pos.y + 1.1), b = next.pos.clone().setY(next.pos.y + 1.1);
    zap(a, b); M.netFx({ k:'zap', a:[a.x, a.y, a.z], b:[b.x, b.y, b.z] });
    M.damage(owner, next.id, w.chain.dmg, { head:false, dist:0, w:w.id, chain:true });
    hit.push(next.id); src = next;
  }
}
function zap(a, b) {
  const pts = [a.clone()]; const n = 8;
  for (let i = 1; i < n; i++) { const p = a.clone().lerp(b, i / n); p.x += rnd(-.35, .35); p.y += rnd(-.35, .35); p.z += rnd(-.35, .35); pts.push(p); }
  pts.push(b.clone());
  for (let i = 0; i < pts.length - 1; i++) tracer(pts[i], pts[i + 1], 0x8fb4ff, .3);
}
function boltMesh() { const m = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .55, 6), new THREE.MeshBasicMaterial({ color:new THREE.Color(0xffd23f).multiplyScalar(2.5) })); scene.add(m); return m; }
function projTick(dt) {
  for (let i = PROJ.length - 1; i >= 0; i--) {
    const p = PROJ[i]; p.t += dt;
    const g = p.w.proj.grav * (G.rules.gravity || 1);
    const step = p.vel.clone().multiplyScalar(dt); step.y -= .5 * g * dt * dt;
    const L = step.length(), d = step.clone().divideScalar(L);
    const h = hitscan(p.pos, d, L, p.owner, 0);
    if (h.ent || h.d < L - 1e-4) {
      if (h.ent) { if (p.owner === 'me' || M.isAuthority(p.owner)) M.damage(p.owner, h.ent.id, h.head ? p.w.head : p.w.body, { head:h.head, dist:p.t * p.w.proj.speed, w:p.w.id, air:p.owner === 'me' && !ME.onGround }); burst(h.point, 0xffd23f, 8, 4, .3); p.mesh.removeFromParent(); }
      else { p.mesh.position.copy(h.point); setTimeout(() => p.mesh.removeFromParent(), 4000); burst(h.point, 0xffd23f, 4, 2, .25, .6); }
      PROJ.splice(i, 1); continue;
    }
    p.pos.add(step); p.vel.y -= g * dt;
    p.mesh.position.copy(p.pos); p.mesh.quaternion.setFromUnitVectors(new V3(0, 1, 0), p.vel.clone().normalize());
    if (p.t > 6) { p.mesh.removeFromParent(); PROJ.splice(i, 1); }
  }
}
function meleeSwing(w) {
  WEAP.cd = w.cycle; WEAP.meleeT = .3; sfx('knife', .7);
  const org = camera.position.clone(), dir = aimDir(0);
  let best = null, bd = w.melee ? w.melee.range : 2.2;
  for (const e of M.ents.values()) {
    if (!e.alive || e.id === 'me' || (G.rules.teams && M.sameTeam(e.id, 'me'))) continue;
    const c = e.pos.clone().setY(e.pos.y + 1), to = c.clone().sub(org), d = to.length();
    if (d < bd + .4 && to.normalize().dot(dir) > .55) { bd = d; best = e; }
  }
  if (best) { const back = new V3(Math.sin(best.yaw), 0, Math.cos(best.yaw)).dot(new V3(Math.sin(ME.yaw), 0, Math.cos(ME.yaw))) > .4; M.damage('me', best.id, w.melee ? 100 : (back ? 100 : 55), { head:false, dist:bd, w:w.melee ? w.id : 'karambit', melee:true }); burst(best.pos.clone().setY(best.pos.y + 1.1), 0xff2bd6, 8, 4, .3); }
  // a lunge forward makes knife play feel snappy
  if (w.melee) { const f = new V3(-Math.sin(ME.yaw), 0, -Math.cos(ME.yaw)); ME.vel.addScaledVector(f, ME.onGround ? 2.5 : 1); }
}
function startReload() {
  const w = WEAP.cur(); if (w.melee || G.rules.oitc || WEAP.reloadT > 0 || WEAP.ammo[w.id] >= w.mag) return;
  WEAP.reloadT = w.reload; WEAP.scope = 0; WEAP.holding = false; sfx('click', .5); HUD.ammo();
}
function weaponTick(dt) {
  const w = WEAP.cur();
  WEAP.cd = Math.max(0, WEAP.cd - dt); WEAP.swapT = Math.max(0, WEAP.swapT - dt); WEAP.meleeT = Math.max(0, WEAP.meleeT - dt);
  if (WEAP.reloadT > 0) { WEAP.reloadT -= dt; if (WEAP.reloadT <= 0) { WEAP.reloadT = 0; WEAP.ammo[w.id] = w.mag; HUD.ammo(); } }
  if (IN.swapPress) { const k = IN.swapPress; IN.swapPress = false; const to = k === 'Digit1' ? 0 : k === 'Digit2' ? 1 : 1 - WEAP.slot; if (to !== WEAP.slot) { WEAP.slot = to; WEAP.reloadT = 0; equipVM(); } }
  if (IN.reloadPress) { IN.reloadPress = false; startReload(); }
  if (IN.zoomPress) { IN.zoomPress = false; WEAP.zoomLvl = (WEAP.zoomLvl + 1) % Math.max(1, w.zoom.length); }
  if (IN.meleePress) { IN.meleePress = false; if (WEAP.cd <= 0 && ME.alive) meleeSwing({ cycle:.5, melee:null }); }
  if (!ME.alive || G.state !== 'play') { IN.firePress = IN.fireRelease = false; WEAP.holding = false; WEAP.scope = Math.max(0, WEAP.scope - dt * 8); return; }
  const canScope = !w.melee && !w.pistol;
  // hold to scope, release to fire; aim button scopes without firing (then a press fires at once)
  if (IN.firePress) {
    IN.firePress = false;
    if (w.melee || w.pistol) { fireWeapon(false); }
    else if (IN.aim && WEAP.scope > .5) { fireWeapon(true); WEAP.holding = false; }
    else { WEAP.holding = true; WEAP.holdT = 0; }
  }
  if (WEAP.holding) WEAP.holdT += dt;
  if (IN.fireRelease) {
    IN.fireRelease = false;
    if (WEAP.holding) { WEAP.holding = false; const quickTap = WEAP.holdT < .11; fireWeapon(!quickTap); }
  }
  // burst queue
  if (WEAP.burstQ > 0) { WEAP.burstT -= dt; if (WEAP.burstT <= 0) { shootOnce(w, WEAP.burstSpread || 0); WEAP.burstQ--; WEAP.burstT = w.gap || .06; } }
  const wantScope = canScope && WEAP.cd <= (w.cat === 'bolt' ? .05 : w.cycle) && WEAP.reloadT <= 0 && WEAP.swapT <= 0 && ((WEAP.holding && WEAP.holdT > .07) || IN.aim);
  const rate = 1 / Math.max(.05, w.scopeT || .1);
  WEAP.scope = clamp(WEAP.scope + (wantScope ? dt * rate : -dt * 9), 0, 1);
  // viewmodel motion
  const vm = WEAP.vm; if (!vm) return;
  WEAP.recoil = Math.max(0, WEAP.recoil - dt * 6);
  const hs = Math.hypot(ME.vel.x, ME.vel.z), t = performance.now() / 1000;
  const bobX = ME.onGround ? Math.sin(ME.bob) * .012 * Math.min(1, hs / 7) : 0, bobY = ME.onGround ? Math.abs(Math.cos(ME.bob)) * .014 * Math.min(1, hs / 7) : .01;
  const swap = WEAP.swapT / .3, rel = WEAP.reloadT > 0 ? Math.sin(Math.min(1, (w.reload - WEAP.reloadT) / w.reload) * Math.PI) : 0;
  const mel = WEAP.meleeT > 0 ? Math.sin((1 - WEAP.meleeT / .3) * Math.PI) : 0;
  const breathe = Math.sin(t * 1.6) * .004;
  vm.position.set(.19 + bobX - mel * .12, -.18 - bobY - swap * .25 - rel * .12 + breathe + (ME.slide > 0 ? -.03 : 0), -.36 - (w.pistol ? -.04 : 0) + WEAP.recoil * .06);
  vm.rotation.set(WEAP.recoil * .18 - rel * .5 - swap * .6 + mel * .2, mel * .9, ME.slide > 0 ? .15 : rel * .3);
  vm.visible = WEAP.scope < .6;
  FLASH.position.set(.2, -.14, -.4 - w.len * .45);
  if (FLASH.visible && WEAP.recoil < .6) FLASH.visible = false;
  // scope overlay
  HUD.scope(WEAP.scope, w);
}
