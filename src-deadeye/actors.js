/* ================= operators (stylised avatars), nav graph, bots ================= */
const OP_COLS = [0x3b82f6, 0xef4444, 0xf59e0b, 0x22c55e, 0x8b5cf6, 0xec4899, 0x14b8a6, 0xf97316, 0x64748b, 0x84cc16, 0x0ea5e9, 0xa855f7];
const TEAM_COLS = [0x2f6fdf, 0xd8343f];
function nameSprite(name, col) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
  g.font = '800 30px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(name, 128, 34); g.fillStyle = '#' + new THREE.Color(col).getHexString(); g.fillText(name, 128, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:new THREE.CanvasTexture(cv), depthTest:true, transparent:true })); s.scale.set(1.6, .4, 1); return s;
}
// blocky operator (classic block-avatar proportions) with softly rounded edges
const OPM = {};
const opMat = (k, c, r) => OPM[k] || (OPM[k] = new (SET.q >= 1 ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial)(SET.q >= 1 ? { color:c, roughness:r == null ? .6 : r, metalness:0 } : { color:c }));
let FACE = null;
function faceTex() {
  if (FACE) return FACE;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
  g.fillStyle = '#1d1d1f'; g.beginPath(); g.ellipse(22, 26, 4, 6, 0, 0, Math.PI * 2); g.ellipse(42, 26, 4, 6, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#1d1d1f'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.arc(32, 36, 12, .25 * Math.PI, .75 * Math.PI); g.stroke();
  FACE = new THREE.CanvasTexture(cv); FACE.encoding = THREE.sRGBEncoding; return FACE;
}
const U = .355;   // one block unit in metres (character is about 1.85 m tall)
function buildOperator(col, name, wid, camo) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const key = new THREE.Color(col).getHexString();
  const shirt = opMat('shirt' + key, col, .55), pants = opMat('pants', 0x34405a, .7), skin = opMat('skin', 0xffd447, .5), shoe = opMat('shoe', 0x24272d, .6);
  const shadow = SET.shadows;
  const add = (geo, mat, x, y, z, parent) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = shadow; (parent || body).add(o); return o; };
  const legs = [];
  for (const sd of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sd * U / 2, 2 * U, 0); body.add(hip);
    add(chamferBox(U * .98, 2 * U - .06, U * .98, .035), pants, 0, -U + .03, 0, hip);
    add(chamferBox(U * 1.0, .07, U * 1.02, .02), shoe, 0, -2 * U + .035, -.005, hip);
    legs.push(hip);
  }
  const torso = new THREE.Group(); torso.position.y = 2 * U; body.add(torso);
  add(chamferBox(2 * U, 2 * U, U, .04), shirt, 0, U, 0, torso);
  add(chamferBox(2 * U + .01, .1, U + .01, .02), pants, 0, .05, 0, torso);               // belt line
  const head = new THREE.Group(); head.position.y = 2 * U; torso.add(head);
  add(chamferBox(1.15 * U, 1.05 * U, 1.15 * U, .1), skin, 0, .52 * U, 0, head);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.9 * U, .9 * U), new THREE.MeshBasicMaterial({ map:faceTex(), transparent:true, depthWrite:false }));
  face.position.set(0, .52 * U, -.58 * U - .002); face.rotation.y = Math.PI; head.add(face);
  const arms = [];
  for (const sd of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sd * 1.5 * U, 1.8 * U, 0); torso.add(sh);
    add(chamferBox(U * .98, 1.6 * U, U * .98, .035), shirt, 0, -.65 * U, 0, sh);
    add(chamferBox(U * .96, .4 * U, U * .96, .035), skin, 0, -1.7 * U, 0, sh);                    // hand block
    arms.push({ sh });
  }
  const gunHolder = new THREE.Group(); gunHolder.position.set(.35 * U, 1.55 * U, -1.5 * U); torso.add(gunHolder);
  const tag = nameSprite(name, col); tag.position.y = 2.25; root.add(tag);
  const blob = new THREE.Mesh(new THREE.CircleGeometry(.45, 14), new THREE.MeshBasicMaterial({ color:0, transparent:true, opacity:.28, depthWrite:false })); blob.rotation.x = -Math.PI / 2; blob.position.y = .02; root.add(blob);
  scene.add(root);
  const A = { root, body, torso, head, legs, arms, gunHolder, tag, col, gunId:null, ph:Math.random() * 6 };
  setOpGun(A, wid, camo);
  return A;
}
const _ik = new V3(), _DN = new V3(0, -1, 0);
// a block arm simply points its hand at a spot on the gun
function armAim(arm, T) { arm.sh.quaternion.setFromUnitVectors(_DN, _ik.copy(T).sub(arm.sh.position).normalize()); }
function disposeOp(A) { if (!A) return; A.root.removeFromParent(); disposeTree(A.root); if (A.tag) A.tag.material.map.dispose(); }
function animOp(e, dt) {
  const A = e.av; if (!A) return;
  A.root.visible = e.alive && !(e.isLocal);
  if (!A.root.visible) return;
  A.root.position.copy(e.pos); A.root.rotation.y = e.yaw;
  const hs = Math.hypot(e.vel.x, e.vel.z), air = e.air, slide = e.slide;
  A.ph += dt * (2.5 + hs * 1.4);
  const k = Math.min(1, hs / 7), s = Math.sin(A.ph);
  const fwd = (-Math.sin(e.yaw) * e.vel.x - Math.cos(e.yaw) * e.vel.z) >= -.5 ? 1 : -1;
  const fx = A.fx || 1;   // the blocky character model is turned around inside the body, so its pitch runs the other way
  A.legs[0].rotation.set((air ? -.5 : s * .9 * k * fwd) * fx, 0, 0); A.legs[1].rotation.set((air ? .3 : -s * .9 * k * fwd) * fx, 0, 0);
  A.body.position.y = 0; A.body.rotation.set(0, 0, 0);
  const p = clamp(e.pitch || 0, -1.2, 1.2);
  A.torso.rotation.set(p * .25 * fx, 0, 0);
  A.head.rotation.x = p * .45 * fx;
  A.gunHolder.rotation.x = p * .75 * fx;
  if (A.gripP) { A.gunHolder.updateMatrix(); armAim(A.arms[1], _ik.copy(A.gripP).applyMatrix4(A.gunHolder.matrix).clone()); armAim(A.arms[0], _ik.copy(A.foreP).applyMatrix4(A.gunHolder.matrix).clone()); }
  if (e.crouch) { A.body.position.y = -.3; A.legs[0].rotation.x = 1.1 * fx; A.legs[1].rotation.x = -.2 * fx; }
  if (slide) { A.body.position.y = -.45; A.body.rotation.x = .55; A.legs[0].rotation.x = 1.4 * fx; A.legs[1].rotation.x = 1.0 * fx; }
  // enemy name tags only show when you can actually see them: walls hide the tag (checked ~6 times a second)
  const mate = G.rules.teams && M.sameTeam(e.id, 'me');
  if (mate) A.tag.visible = true;
  else {
    const now = performance.now();
    if (!(e._losAt > now)) { e._losAt = now + 140 + Math.random() * 60; const hp = A.root.position.clone().setY(A.root.position.y + 1.7), dd = camera.position.distanceTo(hp); e._los = dd < 60 && (lineOfSight(camera.position, hp) || lineOfSight(camera.position, hp.setY(hp.y - .8))); }
    A.tag.visible = !!e._los;
  }
  A.tag.material.depthTest = true; A.tag.renderOrder = 0;
}
function setOpGun(A, wid, camo) {
  if (A.gunId === wid + camo) return; A.gunId = wid + camo;
  for (const c of A.gunHolder.children) disposeTree(c); A.gunHolder.clear(); const w = WBY[wid] || WBY.scout; const g = gunMesh(w, camo || 'none', true); if (!ASSETS.guns) g.scale.setScalar(1.5); A.gunHolder.add(g);
  A.pistol = !!(w.pistol || w.melee);
  const gs = g.userData.s, gp = g.userData.grip, fp = g.userData.fore;
  if (gs && gp) { A.gripP = new V3(0, gp[1] * gs, -gp[0] * gs); A.foreP = fp ? new V3(0, fp[1] * gs, -fp[0] * gs) : A.gripP.clone().add(new V3(-.03, -.03, -.02)); }
  else { A.gripP = new V3(0, -.05, .02); A.foreP = new V3(0, -.02, -.3); }
  // turned-around character: point the gun forward and flip its grip spots to match
  if (A.kenney) { g.rotation.y = Math.PI; const Y = new V3(0, 1, 0); A.gripP.applyAxisAngle(Y, Math.PI); A.foreP.applyAxisAngle(Y, Math.PI); }
}

/* ---------- nav graph (generated from the arena) ---------- */
const NAV = { nodes:[], edges:[] };
function walkableHeights(x, z) {
  const hs = [];
  const near = solidsNear(x, z);
  const covered = near.some(s => x > s.x0 - .45 && x < s.x1 + .45 && z > s.z0 - .45 && z < s.z1 + .45 && (s.t === 'box' ? s.y0 < 1.8 : s.thick ? rampH(s, clamp(x, s.x0, s.x1), clamp(z, s.z0, s.z1)) - s.thick < 1.9 : rampH(s, clamp(x, s.x0, s.x1), clamp(z, s.z0, s.z1)) > .5));
  if (!covered && WORLD.floor) hs.push(0);
  for (const s of near) {
    if (s.noWalk || s.off) continue;
    if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
    const h = s.t === 'box' ? s.y1 : rampH(s, x, z);
    if (s.t === 'box' && (s.x1 - s.x0 < 1.6 || s.z1 - s.z0 < 1.6)) continue;
    // must have head room and not be inside another solid
    const p = new V3(x, h, z); const q = p.clone(); pushOut(q, 1.7, .3, .55); if (q.distanceTo(p) > .01) continue;
    if (Math.abs(floorAt(x, z, h + .1) - h) > .05) continue;
    hs.push(h);
  }
  return hs;
}
function walkSeg(a, b) {
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / ((WORLD.navStep || 3) >= 12 ? 1 : .35)); let h = a.y;   // big open maps: coarser checks load much faster
  for (let i = 1; i <= n; i++) {
    const t = i / n, x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t);
    const f = floorAt(x, z, h + .6, .15);
    if (f > h + .6) return false;
    const p = new V3(x, f, z), q = p.clone(); pushOut(q, 1.6, .3, .55); if (q.distanceToSquared(p) > .0001) return false;
    h = f;
  }
  return Math.abs(h - b.y) < .3;
}
function buildNav() {
  const st = WORLD.navStep || 3, nodes = NAV.nodes, idx = new Map();
  for (let x = -Math.floor(WORLD.hx / st) * st; x <= WORLD.hx; x += st) for (let z = -Math.floor(WORLD.hz / st) * st; z <= WORLD.hz; z += st) {
    for (const h of walkableHeights(x, z)) { const id = nodes.length; nodes.push({ id, x, y:h, z, e:[] }); idx.set(x + ',' + z + ',' + Math.round(h * 2), id); }
  }
  const byXZ = new Map(); for (const n of nodes) { const k = n.x + ',' + n.z; if (!byXZ.has(k)) byXZ.set(k, []); byXZ.get(k).push(n); }
  for (const n of nodes) for (const [dx, dz] of [[st, 0], [0, st], [st, st], [st, -st], [-st, 0], [0, -st], [-st, -st], [-st, st]]) {
    const list = byXZ.get((n.x + dx) + ',' + (n.z + dz)); if (!list) continue;
    for (const m of list) { if (m.y > n.y + 2.2) continue; if (walkSeg(n, m)) n.e.push(m.id); else if (m.y < n.y - 1 && Math.hypot(dx, dz) < st * 1.1 && floorAt((n.x + m.x) / 2, (n.z + m.z) / 2, n.y + .5) > m.y - .5) n.e.push(m.id); }
  }
  // jump pads: one-way links from the pad to where it lands
  for (const pd of PADS) {
    const near = nearestNode(pd.x, pd.y, pd.z), land = simulateLanding(pd);
    const ln = land && nearestNode(land.x, land.y, land.z);
    if (near && ln && ln !== near) { near.e.push(ln.id); near.pad = pd; }
  }
}
function simulateLanding(pd) { if (pd.tp) return new V3(pd.tp[0], pd.tp[1], pd.tp[2]); if (pd.zip) return new V3(pd.zip[0], pd.zip[1], pd.zip[2]); const p = new V3(pd.x, pd.y + .1, pd.z), v = new V3(pd.vx, pd.vy, pd.vz); for (let i = 0; i < 400; i++) { const dt = 1 / 60; v.y -= GRAV.v * dt; p.addScaledVector(v, dt); const f = floorAt(p.x, p.z, p.y + .5, .2); if (v.y < 0 && p.y <= f) { p.y = f; return p; } } return null; }
// big maps: look up nav points in a grid of 32 m squares instead of checking every point
function navGrid() {
  if (NAV.g && NAV.gN === NAV.nodes.length && NAV.gF === NAV.nodes[0]) return NAV.g;
  const g = new Map(); for (const n of NAV.nodes) { const k = Math.floor(n.x / 32) + ',' + Math.floor(n.z / 32); let a = g.get(k); if (!a) g.set(k, a = []); a.push(n); }
  NAV.g = g; NAV.gN = NAV.nodes.length; NAV.gF = NAV.nodes[0]; return g;
}
function nearestNode(x, y, z, maxDY) {
  if (NAV.nodes.length > 3000) {
    const g = navGrid(), cx = Math.floor(x / 32), cz = Math.floor(z / 32); let best = null, bd = 1e9;
    for (let r = 0; r < 40; r++) {
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const a = g.get((cx + i) + ',' + (cz + j)); if (!a) continue;
        for (const n of a) { const dy = Math.abs(n.y - y); if (maxDY != null && dy > maxDY) continue; const d = (n.x - x) ** 2 + (n.z - z) ** 2 + dy * dy * 4; if (d < bd) { bd = d; best = n; } } }
      if (best && bd < ((r) * 32) ** 2) break;   // nothing in a further ring can be closer
    }
    return best;
  }
  let best = null, bd = 1e9; for (const n of NAV.nodes) { const dy = Math.abs(n.y - y); if (maxDY != null && dy > maxDY) continue; const d = (n.x - x) ** 2 + (n.z - z) ** 2 + dy * dy * 4; if (d < bd) { bd = d; best = n; } } return best; }
// A* over the nav points with a binary heap (fast enough for 50 bots on a 2 km island)
const _AS = { g:null, from:null, stamp:null, gen:0, heap:[], hf:[] };
function findPath(a, b) {
  if (!a || !b) return null; if (a === b) return [a];
  const N = NAV.nodes, n = N.length, A = _AS;
  if (!A.g || A.g.length < n) { A.g = new Float32Array(n); A.from = new Int32Array(n); A.stamp = new Int32Array(n); A.closed = new Int32Array(n); }
  const gen = ++A.gen, H = A.heap, F = A.hf; H.length = 0; F.length = 0;
  const h = i => Math.hypot(N[i].x - b.x, N[i].y - b.y, N[i].z - b.z);
  const push = (i, f) => { H.push(i); F.push(f); let k = H.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (F[p] <= F[k]) break; [H[p], H[k]] = [H[k], H[p]]; [F[p], F[k]] = [F[k], F[p]]; k = p; } };
  const pop = () => { const top = H[0], li = H.pop(), lf = F.pop(); if (H.length) { H[0] = li; F[0] = lf; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < H.length && F[l] < F[m]) m = l; if (r < H.length && F[r] < F[m]) m = r; if (m === k) break; [H[m], H[k]] = [H[k], H[m]]; [F[m], F[k]] = [F[k], F[m]]; k = m; } } return top; };
  A.stamp[a.id] = gen; A.g[a.id] = 0; A.from[a.id] = -1; push(a.id, h(a.id));
  let it = 0;
  while (H.length && it++ < 2500) {
    const cur = pop(); if (A.closed[cur] === gen) continue; A.closed[cur] = gen;
    if (cur === b.id) { const path = []; let c = cur; while (c !== -1) { path.push(N[c]); c = A.from[c]; } return path.reverse(); }
    const gc = A.g[cur], C = N[cur];
    for (const nb of C.e) { if (A.closed[nb] === gen) continue; const M_ = N[nb], ng = gc + Math.hypot(M_.x - C.x, M_.y - C.y, M_.z - C.z);
      if (A.stamp[nb] !== gen || ng < A.g[nb]) { A.stamp[nb] = gen; A.g[nb] = ng; A.from[nb] = cur; push(nb, ng + h(nb)); } }
  }
  return null;
}

/* ---------- bots ---------- */
/* ---------- bot names: ordinary-looking gamer tags ---------- */
const NAME_A = ['silent', 'crispy', 'frosty', 'lucky', 'sneaky', 'turbo', 'cosmic', 'salty', 'fuzzy', 'swift', 'sleepy', 'spicy', 'shadow', 'mighty', 'chill', 'rapid', 'golden', 'neon', 'tiny', 'wild', 'quiet', 'lazy', 'brave', 'clutch', 'hyper', 'mellow', 'icy', 'sunny', 'stormy', 'rusty'];
const NAME_N = ['falcon', 'noodle', 'panda', 'taco', 'wolf', 'pickle', 'otter', 'comet', 'mango', 'raccoon', 'ninja', 'pixel', 'waffle', 'tiger', 'koala', 'rocket', 'llama', 'cactus', 'fox', 'potato', 'shark', 'penguin', 'biscuit', 'dragon', 'muffin', 'hawk', 'gecko', 'nugget', 'yeti', 'bean', 'sniper', 'scope', 'bolt', 'turtle', 'pretzel'];
const cap = w => w[0].toUpperCase() + w.slice(1);
const pick = a => a[(Math.random() * a.length) | 0];
function fakeName() {
  const a = pick(NAME_A), n = pick(NAME_N), d = String((Math.random() * 99 + 1) | 0), y = String(2008 + ((Math.random() * 10) | 0)), r = Math.random();
  const v = r < .2 ? cap(a) + cap(n) : r < .38 ? a + '_' + n + d : r < .5 ? cap(n) + y : r < .6 ? 'xX' + cap(n) + 'Xx' : r < .7 ? 'lil' + n + d : r < .78 ? 'The' + cap(a) + cap(n) : r < .88 ? n + a.slice(0, 3) + d : cap(a) + '_' + cap(n);
  const out = v.slice(0, 16);
  for (const e of M.ents.values()) if (e.name === out) return fakeName();
  return out;
}

/* ---------- bots: human-like aim, movement and decisions ---------- */
const BOT_SKILL = [
  { n:'Easy', react:[1.0, 1.6], err:.085, scope:[.75, 1.15], head:.05, aim:5, see:50, rest:.7, fov:.6 },
  { n:'Normal', react:[.7, 1.1], err:.055, scope:[.5, .8], head:.12, aim:7, see:70, rest:.4, fov:.5 },
  { n:'Hard', react:[.45, .75], err:.032, scope:[.32, .5], head:.22, aim:10, see:90, rest:.2, fov:.45 },
  { n:'Deadeye', react:[.28, .48], err:.018, scope:[.22, .35], head:.38, aim:13, see:95, rest:.1, fov:.4 },
  { n:'Auto (matches you)', auto:true } ];
// Auto difficulty: bots get sharper while you're winning fights and ease off while you're losing,
// so matches stay close. ADAPT.lvl runs from 0 (Easy) to 3 (Deadeye).
const ADAPT = { lvl:1.2, cache:null, at:-1 };
function adaptOn() { return (G.rules && G.rules.ranked) || !!(BOT_SKILL[G.botSkill] || {}).auto; }
function adaptNudge(dv) { if (!adaptOn()) return; ADAPT.lvl = ADAPT.base != null ? clamp(ADAPT.lvl + dv * .5, Math.max(0, ADAPT.base - .45), Math.min(3, ADAPT.base + .45)) : clamp(ADAPT.lvl + dv, 0, 3); ADAPT.at = -1; }
function botSkillNow() {
  const B = G.rules && G.rules.ranked ? BOT_SKILL[4] : BOT_SKILL[G.botSkill] || BOT_SKILL[1]; if (!B.auto) return B;
  if (ADAPT.at === ADAPT.lvl && ADAPT.cache) return ADAPT.cache;
  const i = Math.min(2, Math.floor(ADAPT.lvl)), f = ADAPT.lvl - i, a = BOT_SKILL[i], b = BOT_SKILL[i + 1], L = (x, y) => x + (y - x) * f;
  ADAPT.cache = { n:'Auto', react:[L(a.react[0], b.react[0]), L(a.react[1], b.react[1])], err:L(a.err, b.err), scope:[L(a.scope[0], b.scope[0]), L(a.scope[1], b.scope[1])], head:L(a.head, b.head), aim:L(a.aim, b.aim), see:L(a.see, b.see), rest:L(a.rest, b.rest), fov:L(a.fov, b.fov) };
  ADAPT.at = ADAPT.lvl; return ADAPT.cache;
}
const BOT_STYLES = ['sniper', 'roamer', 'rusher'];
function botInit(e) {
  const B = e.bot;
  const ww = WBY[e.w] || WBY.scout;
  Object.assign(B, { style:ww.cat === 'sniper' ? pick(BOT_STYLES) : ww.pellets || ww.fire === 'flame' || ww.fire === 'melee' ? 'rusher' : pick(['roamer', 'rusher']), state:'roam', t:0, scan:Math.random() * .3, cd:0, strafeT:0, strafeDir:1, target:null, vy:0, vp:0, wish:new V3(), lookYaw:e.yaw, glanceT:0,
    holdT:0, hopN:0, slideT:0, crouchT:0, lastSeen:null, react:0, aimJit:rnd(.7, 1.3), noise:Math.random() * 100 });
}
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
// spring-damped aim: flicks toward the target, slightly overshoots, then settles (like a hand on a mouse)
function botAim(e, yaw, pitch, dt, w0) {
  const B = e.bot, om = w0, z = .72;
  const ey = wrapA(yaw - e.yaw), ep = pitch - e.pitch;
  B.vy += (om * om * ey - 2 * z * om * B.vy) * dt; B.vp += (om * om * ep - 2 * z * om * B.vp) * dt;
  B.vy = clamp(B.vy, -9, 9); B.vp = clamp(B.vp, -6, 6);
  e.yaw += B.vy * dt; e.pitch = clamp(e.pitch + B.vp * dt, -1.3, 1.3);
}
function botSee(e, S) {
  const B = e.bot, eye = e.pos.clone().setY(e.pos.y + e.eyeH), fwd = new V3(-Math.sin(e.yaw), 0, -Math.cos(e.yaw));
  let best = null, bd = 1e9;
  for (const o of M.ents.values()) {
    if (o === e || !o.alive || (G.rules.teams && M.sameTeam(o.id, e.id))) continue;
    const d = o.pos.distanceTo(e.pos); if (d > S.see) continue;
    if (o.hid && d > 7 && B.target !== o) continue;   // hiding in a bush
    const tgt = o.pos.clone().setY(o.pos.y + 1.1), to = tgt.clone().sub(eye).setY(0).normalize();
    // field of view about 120°, a bit wider up close; someone already being fought stays tracked
    if (fwd.dot(to) < (d < 8 ? -.3 : S.fov) && B.target !== o) continue;
    if (!lineOfSight(eye, tgt)) continue;
    const sc = d - (o === B.target ? 20 : 0) - (o.hp < 60 ? 6 : 0);
    if (sc < bd) { bd = sc; best = o; }
  }
  return best;
}
function botGoal(e) {
  const B = e.bot;
  if (G.mode === 'koth' && M.hill && Math.random() < .8) return nearestNode(M.hill.x + rnd(-2, 2), M.hill.y, M.hill.z + rnd(-2, 2));
  if (B.lastSeen && G.t - B.lastSeen.t < 8 && Math.random() < .6) return nearestNode(B.lastSeen.pos.x, B.lastSeen.pos.y, B.lastSeen.pos.z);
  const high = B.style === 'sniper' ? .8 : B.style === 'roamer' ? .4 : .15;
  const pool = NAV.nodes.filter(n => (n.y > 3) === (Math.random() < high));
  return pick(pool.length ? pool : NAV.nodes);
}
function botThink(e, dt) {
  const B = e.bot, S = botSkillNow();
  e.bot.S = S;
  if (!B.style) botInit(e);
  const w = WBY[e.w] || WBY.scout;
  B.t -= dt; B.scan -= dt; B.cd = Math.max(0, B.cd - dt); B.strafeT -= dt; B.glanceT -= dt; B.slideT -= dt; B.crouchT -= dt;
  if (B.scan <= 0) {
    B.scan = rnd(.18, .32);
    const seen = botSee(e, S);
    // no wallhacks: a bot only knows where you were when it last saw you, and needs a moment to react when you pop back out
    if (seen && seen === B.target && B.vis === false) B.react = Math.max(B.react, rnd(S.react[0], S.react[1]) * .6);
    B.vis = !!seen; if (seen) { B.seenT = G.t; B.seenPos = (B.seenPos || new V3()).copy(seen.pos); }
    if (seen && seen !== B.target) { B.target = seen; B.react = rnd(S.react[0], S.react[1]) * B.aimJit; B.scopeT = 0; B.aimHead = Math.random() < S.head; B.state = 'fight'; B.cov = null; }
    // ducking behind cover on purpose: remember the enemy for a moment instead of forgetting them
    if (!seen && B.target && !(B.cov && B.target.alive && G.t - (B.seenT || 0) < 3.2)) { B.lastSeen = { pos:B.target.pos.clone(), t:G.t }; B.target = null; B.state = 'search'; B.path = null; B.cov = null; }
  }
  const T = B.target && B.target.alive ? B.target : null;
  if (!T && B.state === 'fight') B.state = 'roam';
  let wish = new V3(), speedK = 1;
  e.crouch = B.crouchT > 0; e.slide = B.slideT > 0;
  if (T) {
    const eye = e.pos.clone().setY(e.pos.y + e.eyeH), P_ = w.proj, splash = P_ && P_.splash;
    const known = B.vis !== false || !B.seenPos ? T.pos : B.seenPos;   // hidden target: aim where it was last seen
    const aimP = known.clone().setY(known.y + (splash ? .3 : B.aimHead && !w.pellets ? T.eyeH : 1.05));
    const tof = P_ ? eye.distanceTo(aimP) / P_.speed : 0;
    if (known === T.pos) aimP.addScaledVector(T.vel, tof + .06);
    if (P_ && P_.grav) aimP.y += .5 * P_.grav * tof * tof;
    // a small wandering error that shrinks while the bot settles its aim
    B.noise += dt; const wob = (B.scopeT > .15 ? .35 : 1) * S.err * 1.4;
    const d = aimP.clone().sub(eye), dist = d.length();
    const yaw = Math.atan2(-d.x, -d.z) + Math.sin(B.noise * 2.3) * wob, pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)) + Math.cos(B.noise * 1.7) * wob * .6;
    B.react -= dt;
    botAim(e, yaw, pitch, dt, B.react > 0 ? S.aim * .45 : S.aim);
    const off = Math.abs(wrapA(yaw - e.yaw)) + Math.abs(pitch - e.pitch);
    const meleeMode = w.fire === 'melee' || (G.rules.oitc && e.ammo <= 0);
    const flat = new V3(d.x, 0, d.z).normalize(), side = new V3(-flat.z, 0, flat.x);
    const frozen = e.frozeT > 0;
    // gadgets: a grenade now and then, a medkit when hurt
    B.utilT = (B.utilT == null ? rnd(4, 12) : B.utilT) - dt;
    if (!frozen && !G.rules.oitc && !G.rules.gungame && B.utilT <= 0 && dist > 8 && dist < 26 && B.react <= 0) { B.utilT = rnd(12, 24) * (S.rest + .7); botThrow(e, B.vis === false && B.seenPos ? { pos:B.seenPos, vel:new V3() } : T); }
    B.medT = (B.medT || 0) - dt; if (e.hp < 40 && B.medT <= 0 && !G.rules.oitc) { B.medT = 28; e.healT = 1; }
    if (meleeMode) {
      wish.copy(flat); if (B.strafeT <= 0) { B.strafeT = rnd(.3, .7); B.strafeDir = -B.strafeDir; } wish.addScaledVector(side, B.strafeDir * .35);
      if (e.onGround && botSafe(e) && dist > 6 && Math.random() < dt * 1.2) e.vel.y = MOVE.jump;
      const ab = w.melee && w.melee.ability;
      if (ab === 'dash' && dist > 5 && dist < 14 && (B.abT || 0) <= 0 && Math.random() < dt * 2) { B.abT = 3; e.vel.copy(d.clone().normalize().multiplyScalar(18)); e.vel.y = Math.max(e.vel.y, 3); e.onGround = false; }
      B.abT = (B.abT || 0) - dt;
      const reach = w.melee ? w.melee.range : 2.3;
      if (dist < reach && B.cd <= 0 && !frozen && lineOfSight(e.pos.clone().setY(e.pos.y + 1.2), T.pos.clone().setY(T.pos.y + 1.2))) {
        B.cd = w.fire === 'melee' ? w.cycle + rnd(0, .15) : .55;
        const dmg = w.fire === 'melee' ? w.body : 100, kb = w.melee && w.melee.kb ? flat.clone().multiplyScalar(w.melee.kb).setY(w.melee.kb * .6) : null;
        M.damage(e.id, T.id, Math.round(dmg * dmgBoost(e.id)), { head:false, dist, w:w.fire === 'melee' ? w.id : 'karambit', melee:true, fx:kb ? { kb:[r2(kb.x), r2(kb.y), r2(kb.z)] } : undefined });
        sfxAt(w.snd || 'knife', e.pos, .7);
        M.netFx({ k:'shot', w:w.fire === 'melee' ? w.id : 'karambit', o:[e.pos.x, e.pos.y + 1, e.pos.z], by:e.id });
      }
    } else {
      // keep a comfortable range for the weapon, strafe ADAD while not scoped
      const want = w.fire === 'flame' ? 5 : w.pellets ? 6 : splash ? 15 : w.pistol ? 12 : w.fire === 'auto' || w.fire === 'spin' ? 16 : w.cat !== 'sniper' ? 18 : w.burst ? 22 : B.style === 'rusher' ? 18 : 32;
      const scopeGun = w.fire === 'scope' || w.fire === 'charge';
      const scoping = scopeGun && B.react <= 0 && B.cd <= 0 && B.vis !== false;
      botTactics(e, T, w, dist, flat, side, want, wish, scoping, dt);
      if (scoping) { speedK = .25; if (B.style === 'sniper' && Math.random() < dt * .8) B.crouchT = rnd(.6, 1.4); }
      if (w.fire === 'spin') B.spin = clamp((B.spin || 0) + dt / w.spinT, 0, 1);
      const inRange = w.fire === 'flame' ? dist < w.flame.range : true;
      if (!frozen && inRange && B.vis !== false && B.react <= 0 && B.cd <= 0 && off < (scopeGun ? .06 : .14) + S.err && (w.fire !== 'spin' || B.spin >= 1)) {
        if (scopeGun) {
          B.scopeT += dt; e.scoped = w.fire === 'scope';
          if (B.scopeT > rnd(S.scope[0], S.scope[1])) {
            B.scopeT = 0; e.scoped = false; B.cd = w.cycle + rnd(.08, .35) + S.rest * rnd(.5, 1.5);
            botShoot(e, w, aimP, S); botAmmo(e, w);
            B.strafeT = 0;                                       // reposition right after the shot
          }
        } else if (w.fire === 'flame') { B.cd = w.cycle; flameCone(e.id, w, eye, d.clone().normalize()); B.fnet = (B.fnet || 0) - w.cycle; if (B.fnet <= 0) { B.fnet = .12; M.netFx({ k:'flame', o:[r2(eye.x), r2(eye.y - .2), r2(eye.z)], d:[r2(d.x / dist), r2(d.y / dist), r2(d.z / dist)], by:e.id }); } if (Math.random() < .3) sfxAt('flame', e.pos, .35); botAmmo(e, w); }
        else {
          const auto = w.fire === 'auto' || w.fire === 'spin';
          B.cd = w.cycle + (auto ? (Math.random() < .08 ? rnd(.2, .5) * (S.rest + .5) : 0) : rnd(.06, .3) + S.rest * rnd(.2, .6) + (w.burst ? w.burst * (w.gap || .06) : 0));
          if (w.burst) { B.burstQ = w.burst; B.burstT = 0; } else botShoot(e, w, aimP, S);
          botAmmo(e, w);
        }
      } else if (B.react <= 0 && !scopeGun) B.scopeT = 0;
      if (B.burstQ > 0) { B.burstT -= dt; if (B.burstT <= 0) { B.burstQ--; B.burstT = w.gap || .06; botShoot(e, w, aimP, S); } }
    }
  } else {
    e.scoped = false;
    // roam / search / hold a vantage point
    if (B.state === 'hold') {
      B.holdT -= dt;
      if (B.glanceT <= 0) { B.glanceT = rnd(.8, 2.2); const c = Math.atan2(e.pos.x, e.pos.z); B.lookYaw = c + rnd(-1, 1); }
      botAim(e, B.lookYaw, rnd(-.05, .02), dt, 5);
      e.scoped = B.style === 'sniper' && Math.sin(G.t * 1.3 + B.noise) > .3; e.crouch = B.style === 'sniper';
      if (B.holdT <= 0) { B.state = 'roam'; B.path = null; }
    } else {
      if (!B.path || B.pi >= B.path.length || B.t <= 0) {
        if (B.path && B.pi >= B.path.length && e.pos.y > 3 && B.style !== 'rusher' && Math.random() < .7) { B.state = 'hold'; B.holdT = rnd(3, 8); B.path = null; botMove(e, wish, dt, w, 1); return; }
        B.t = rnd(8, 14); B.path = findPath(nearestNode(e.pos.x, e.pos.y, e.pos.z), botGoal(e)); B.pi = 1;
      }
      if (B.path && B.pi < B.path.length) {
        // look ahead along the path so corners get cut smoothly
        let n = B.path[B.pi];
        const nn = B.path[B.pi + 1];
        if (nn && Math.abs(nn.y - e.pos.y) < .4 && Math.abs(n.y - e.pos.y) < .4 && walkSeg({ x:e.pos.x, y:e.pos.y, z:e.pos.z }, nn)) { B.pi++; n = nn; }
        const to = new V3(n.x - e.pos.x, 0, n.z - e.pos.z);
        if (to.length() < .8 && Math.abs(n.y - e.pos.y) < 1.4) B.pi++;
        else {
          wish.copy(to.normalize());
          // glance around now and then instead of staring at the floor ahead
          if (B.glanceT <= 0) { B.glanceT = rnd(1.2, 3); B.lookOff = Math.random() < .35 ? rnd(-1.1, 1.1) : 0; }
          botAim(e, Math.atan2(-to.x, -to.z) + (B.lookOff || 0), -.04, dt, 6);
          // bunny-hop on long straight runs, slide down ramps
          const hs = Math.hypot(e.vel.x, e.vel.z);
          if (e.onGround && botSafe(e) && hs > 6 && B.style === 'rusher' && Math.random() < dt * (B.hopN > 0 ? 4 : .15)) { e.vel.y = MOVE.jump; B.hopN = B.hopN > 0 ? B.hopN - 1 : (Math.random() * 3) | 0; }
          if (e.onGround && hs > 5.5 && B.slideT <= -1 && floorAt(e.pos.x + wish.x * .8, e.pos.z + wish.z * .8, e.pos.y + .3) < e.pos.y - .15) { B.slideT = .8; e.vel.x *= 1.25; e.vel.z *= 1.25; }
        }
        if (e.onGround && Math.hypot(e.vel.x, e.vel.z) < .6 && wish.lengthSq() > 0) { B.stuck = (B.stuck || 0) + dt; if (B.stuck > .7) { e.vel.y = MOVE.jump; B.stuck = 0; B.t = 0; } } else B.stuck = 0;
      }
    }
  }
  botMove(e, wish, dt, w, speedK);
}
function botShoot(e, w, aimP, S) {
  if (G.rules.oitc) { if (e.ammo <= 0) return; e.ammo--; }
  const eye = e.pos.clone().setY(e.pos.y + e.eyeH), dir = aimP.clone().sub(eye).normalize();
  const T = e.bot.target, moving = T ? Math.min(1, Math.hypot(T.vel.x, T.vel.z) / 8) : 0;
  const auto = w.fire === 'auto' || w.fire === 'spin';
  const err = S.err * (1 + moving * .8) * (e.onGround ? 1 : 1.6) * (auto ? 1.3 : 1) + (auto ? w.hip * .25 : 0);
  if (!w.pellets) { dir.x += rnd(-err, err); dir.y += rnd(-err, err) * .7; dir.z += rnd(-err, err); dir.normalize(); }
  sfxAt(w.snd, e.pos, w.silent ? .25 : .9);
  const mz = eye.clone().add(new V3(.2, -.25, 0).applyAxisAngle(new V3(0, 1, 0), e.yaw)).addScaledVector(dir, .7);
  fireShot(e.id, w, eye, dir, mz, w.pellets ? w.hip * .8 : err, w.fire === 'charge' ? 1 : undefined);
}
// bots reload when their magazine runs dry
function botAmmo(e, w) { const B = e.bot; if (!w.mag || G.rules.infinite) return; B.mag = (B.mag == null || B.magW !== w.id ? w.mag : B.mag) - 1; B.magW = w.id; if (B.mag <= 0) { B.mag = w.mag; B.cd += w.energy ? w.reload : w.reload; } }
// lob a grenade (or molotov) at the target
function botThrow(e, T) {
  const g = Math.random() < .3 ? WBY.molotov : WBY.frag, v = g.proj.speed, G_ = g.proj.grav * (G.rules.gravity || 1);
  const eye = e.pos.clone().setY(e.pos.y + e.eyeH), tgt = T.pos.clone().addScaledVector(T.vel, .6);
  const dx = Math.hypot(tgt.x - eye.x, tgt.z - eye.z), dy = tgt.y - eye.y;
  const disc = v ** 4 - G_ * (G_ * dx * dx + 2 * dy * v * v); if (disc < 0) return;
  const ang = Math.atan((v * v - Math.sqrt(disc)) / (G_ * dx)), hd = new V3(tgt.x - eye.x, 0, tgt.z - eye.z).normalize();
  const dir = hd.multiplyScalar(Math.cos(ang)).setY(Math.sin(ang));
  if (rayWorld(eye, dir, 3)) return;
  spawnProj(e.id, g, eye.clone().addScaledVector(dir, .5), dir.clone().multiplyScalar(v));
  M.netFx({ k:'shot', w:g.id, o:[eye.x, eye.y, eye.z], d:[dir.x, dir.y, dir.z], by:e.id }); sfxAt('whoosh', e.pos, .6);
}
// bots move with the same kind of acceleration and friction as a player
function botMove(e, wish, dt, w, k) {
  const B = e.bot, V = e.vel, P = e.pos;
  B.wish.lerp(wish, Math.min(1, dt * 7));
  const wl = Math.min(1, B.wish.length());
  const sp = MOVE.ground * (w.move || 1) * (e.scoped ? .55 : 1) * (e.crouch ? .55 : 1) * (G.rules.speed || 1) * (k == null ? 1 : k) * statusSpeed(e);
  if (e.onGround) {
    if (e.slide) { const s = Math.hypot(V.x, V.z); if (s > 0) { const f = Math.max(0, s - s * .9 * dt) / s; V.x *= f; V.z *= f; } }
    else {
      const s = Math.hypot(V.x, V.z); if (s > 0) { const f = Math.max(0, s - Math.max(s, 2) * MOVE.friction * dt) / s; V.x *= f; V.z *= f; }
      if (wl > .05) { const dx = B.wish.x / B.wish.length(), dz = B.wish.z / B.wish.length(); const cur = V.x * dx + V.z * dz, add = sp * wl - cur; if (add > 0) { const a = Math.min(MOVE.accel / 7.4 * sp * dt, add); V.x += dx * a; V.z += dz * a; } }
    }
  } else if (wl > .05) { V.x += B.wish.x * dt * 2.5; V.z += B.wish.z * dt * 2.5; }
  V.y -= GRAV.v * (G.rules.gravity || 1) * dt;
  const ox = P.x, oz = P.z;
  P.x += V.x * dt; P.z += V.z * dt;
  // never walk off a ledge into water, lava or the void
  if (e.onGround && !e.zip && floorAt(P.x + V.x * .12, P.z + V.z * .12, P.y + .55, .1) < WORLD.killY + 1) { P.x = ox; P.z = oz; V.x *= -.3; V.z *= -.3; B.wish.multiplyScalar(-1); }
  if (pushOut(P, 1.8, .36, .55)) { if (P._hitAxis === 'x') V.x = 0; else V.z = 0; }
  P.y += V.y * dt;
  const fl = floorAt(P.x, P.z, P.y + .55, .2);
  if (P.y <= fl && V.y <= 0) { P.y = fl; V.y = 0; e.onGround = true; } else if (P.y > fl + .05) e.onGround = false;
  for (const pd of PADS) if (Math.hypot(P.x - pd.x, P.z - pd.z) < pd.r && Math.abs(P.y - pd.y) < .5 && (e.padCd || 0) <= 0) { padUse(e, pd); e.padCd = .6; }
  e.padCd = (e.padCd || 0) - dt;
  e.air = !e.onGround;
  if (P.y < WORLD.killY || Math.abs(P.x) > WORLD.hx + 8 || Math.abs(P.z) > WORLD.hz + 8) M.ko(e.id, null, { w:'fall' });
}
function sfxAt(kind, pos, vol) {
  const d = pos.distanceTo(camera.position), v = vol * clamp(1.2 - d / 70, .08, 1);
  const right = new V3(Math.cos(ME.yaw), 0, -Math.sin(ME.yaw)), pan = pos.clone().sub(camera.position).normalize().dot(right);
  sfx(kind, v, pan * .8);
}
// would a hop right now land somewhere safe (not water, lava or the void)?
function botSafe(e) { if (WORLD.floor) return true; const t = .75, P = e.pos, V = e.vel; return floorAt(P.x + V.x * t, P.z + V.z * t, P.y + 1.5, .1) > WORLD.killY + 1 && floorAt(P.x + V.x * t * .5, P.z + V.z * t * .5, P.y + 1.5, .1) > WORLD.killY + 1; }

/* ---------- fighting like a person: take cover, peek to shoot, duck back to reload or heal ---------- */
// a cover spot near the bot that hides it from the target, with a peek spot next to it that can see them
function findCover(e, T, want) {
  const te = T.pos.clone().setY(T.pos.y + 1.6), cand = [];
  for (const n of NAV.nodes) { const dx = n.x - e.pos.x, dz = n.z - e.pos.z, d2 = dx * dx + dz * dz; if (d2 < 110 && Math.abs(n.y - e.pos.y) < 2.6) cand.push([d2, n]); }
  cand.sort((a, b) => a[0] - b[0]);
  let best = null, bs = 1e9, tests = 0;
  const p = new V3();
  for (const [d2, n] of cand) {
    if (tests++ > 22) break;
    if (lineOfSight(te, p.set(n.x, n.y + .95, n.z))) continue;            // not hidden here even crouched
    // waist-high cover: crouch to hide, stand up to shoot over it
    let peek = lineOfSight(te, p.set(n.x, n.y + 1.55, n.z)) ? n : null, pt = 0;
    if (!peek)
    for (const [, m] of cand) {
      if (m === n || Math.abs(m.y - n.y) > .7) continue;
      const dd = Math.hypot(m.x - n.x, m.z - n.z); if (dd > 3.4) continue;
      if (pt++ > 6) break;
      if (lineOfSight(te, p.set(m.x, m.y + 1.3, m.z))) { peek = m; break; }
    }
    if (!peek) continue;
    const dT = Math.hypot(n.x - T.pos.x, n.z - T.pos.z), sc = Math.sqrt(d2) * 1.2 + Math.abs(dT - want) * .3 + (dT < 6 ? 20 : 0);
    if (sc < bs) { bs = sc; best = { hide:n, peek }; }
  }
  return best;
}
const _probe = new V3();
function sideBlocked(e, dir, k) {
  _probe.copy(e.pos).addScaledVector(dir, k); const q = _probe.clone(); pushOut(q, 1.7, .36, .55);
  return q.distanceToSquared(_probe) > .01 || floorAt(_probe.x, _probe.z, e.pos.y + .6, .1) < e.pos.y - 2.5;
}
function botTactics(e, T, w, dist, flat, side, want, wish, scoping, dt) {
  const B = e.bot, close = w.fire === 'flame' || w.pellets || B.style === 'rusher';
  B.covT = (B.covT || 0) - dt;
  const useCover = !close || e.hp < 45;
  if (useCover && (B.covT <= 0 || B.covFor !== T)) { B.cov = findCover(e, T, want); B.covT = rnd(3, 6); B.covFor = T; }
  if (useCover && B.cov) {
    // peek out when ready to shoot; tuck back in while reloading, hurt or between shots
    const reloading = B.mag != null && B.mag <= 1, hurt = e.hp < 35;
    const out = !hurt && !reloading && B.cd <= .3;
    const g = out ? B.cov.peek : B.cov.hide, to = new V3(g.x - e.pos.x, 0, g.z - e.pos.z), d = to.length();
    if (d > 6) { B.cov = null; B.covT = 0; }                                  // drifted away: pick a new spot
    else if (d > .45) wish.copy(to.normalize()).multiplyScalar(Math.min(1, d / 1.2 + .35));
    else if (!scoping) wish.addScaledVector(side, Math.sin(G.t * 2.1 + B.noise) * .3);   // a little sway, never a statue
    if ((hurt || !out) && e.onGround && d < 1.2) B.crouchT = .25;          // tuck in behind it
    return;
  }
  // no cover: close in along real paths when too far, back off when too close, strafe smoothly
  const band = w.cat === 'sniper' ? 10 : 4;
  if (dist > want + band) {
    B.fpT = (B.fpT || 0) - dt;
    if (!B.fpath || B.fpT <= 0) { B.fpath = findPath(nearestNode(e.pos.x, e.pos.y, e.pos.z), nearestNode(T.pos.x, T.pos.y, T.pos.z)); B.fpT = B.fpath ? 1.2 : 3; B.fpi = 1; }
    const P = B.fpath; let n = P && P[Math.min(B.fpi, P.length - 1)];
    if (n && Math.hypot(n.x - e.pos.x, n.z - e.pos.z) < 1 && B.fpi < P.length - 1) { B.fpi++; n = P[B.fpi]; }
    if (n) wish.set(n.x - e.pos.x, 0, n.z - e.pos.z).normalize().multiplyScalar(.9); else wish.addScaledVector(flat, .8);
  } else if (dist < want - band + 1) wish.addScaledVector(flat, -.6);
  if (B.strafeT <= 0) { B.strafeT = rnd(.45, 1.3); B.strafeDir = -B.strafeDir; if (e.onGround && botSafe(e) && B.style === 'rusher' && Math.random() < .12) e.vel.y = MOVE.jump * .95; }
  if (!scoping) {
    if (sideBlocked(e, side, B.strafeDir * 1.1)) { B.strafeDir = -B.strafeDir; B.strafeT = rnd(.5, 1); }
    wish.addScaledVector(side, B.strafeDir * (w.fire === 'spin' ? .4 : .8));
  }
}
