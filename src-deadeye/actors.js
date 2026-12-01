/* ================= operators (blocky avatars), nav graph, bots ================= */
const OP_COLS = [0x00e5ff, 0xff2bd6, 0xffd23f, 0x7cff6b, 0xff7a1a, 0xb388ff, 0xff4d6d, 0x4dd2ff, 0xc6ff00, 0xff9ecb, 0x00ffc8, 0xffffff];
const TEAM_COLS = [0x2f8cff, 0xff3b5c];
const BOX = new THREE.BoxGeometry(1, 1, 1);
function nameSprite(name, col) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
  g.font = '800 30px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(name, 128, 34); g.fillStyle = '#' + new THREE.Color(col).getHexString(); g.fillText(name, 128, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:new THREE.CanvasTexture(cv), depthTest:true, transparent:true })); s.scale.set(1.6, .4, 1); return s;
}
function buildOperator(col, name, wid, camo) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const suit = new THREE.MeshStandardMaterial({ color:0x2a2f3e, roughness:.55, metalness:.25 });
  const armor = new THREE.MeshStandardMaterial({ color:col, roughness:.45, metalness:.2 });
  const glow = new THREE.MeshBasicMaterial({ color:new THREE.Color(col).multiplyScalar(2.4) });
  const visor = new THREE.MeshBasicMaterial({ color:new THREE.Color(col).lerp(new THREE.Color(0xffffff), .35).multiplyScalar(2.2) });
  const part = (sx, sy, sz, x, y, z, m, parent) => { const o = new THREE.Mesh(BOX, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = SET.q >= 2; (parent || body).add(o); return o; };
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * .13, .86, 0); body.add(hip);
    part(.2, .46, .22, 0, -.22, 0, suit, hip); part(.21, .44, .24, 0, -.62, .01, armor, hip); part(.22, .1, .3, 0, -.84, .04, suit, hip); part(.05, .3, .02, s * .085, -.6, .13, glow, hip);
    legs.push(hip);
  }
  const torso = new THREE.Group(); torso.position.y = .88; body.add(torso);
  part(.5, .56, .3, 0, .3, 0, armor, torso); part(.42, .2, .28, 0, .02, 0, suit, torso); part(.36, .05, .02, 0, .42, .16, glow, torso); part(.34, .4, .14, 0, .34, -.2, suit, torso);
  const head = new THREE.Group(); head.position.y = .66; torso.add(head);
  part(.34, .34, .34, 0, .18, 0, suit, head); part(.36, .1, .06, 0, .2, .17, visor, head); part(.36, .06, .36, 0, .36, 0, armor, head);
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * .32, .52, 0); torso.add(sh);
    part(.16, .16, .16, 0, 0, 0, armor, sh); part(.13, .34, .13, 0, -.2, 0, suit, sh);
    const el = new THREE.Group(); el.position.y = -.38; sh.add(el); part(.12, .32, .12, 0, -.15, 0, armor, el);
    arms.push({ sh, el });
  }
  const gunHolder = new THREE.Group(); gunHolder.position.set(.08, .38, .3); torso.add(gunHolder);
  const tag = nameSprite(name, col); tag.position.y = 2.25; root.add(tag);
  const blob = new THREE.Mesh(new THREE.CircleGeometry(.42, 14), new THREE.MeshBasicMaterial({ color:0, transparent:true, opacity:.3, depthWrite:false })); blob.rotation.x = -Math.PI / 2; blob.position.y = .02; root.add(blob);
  scene.add(root);
  const A = { root, body, torso, head, legs, arms, gunHolder, tag, col, mats:[suit, armor, glow, visor], gunId:null, ph:Math.random() * 6 };
  setOpGun(A, wid, camo);
  return A;
}
function setOpGun(A, wid, camo) {
  if (A.gunId === wid + camo) return; A.gunId = wid + camo;
  A.gunHolder.clear(); const w = WBY[wid] || WBY.scout; const g = gunMesh(w, camo || 'none', true); g.scale.setScalar(1.5); A.gunHolder.add(g);
}
function disposeOp(A) { if (!A) return; A.root.removeFromParent(); A.root.traverse(o => { if (o.material && o.material.map) o.material.map.dispose(); }); }
// pose an operator from its entity state
function animOp(e, dt) {
  const A = e.av; if (!A) return;
  A.root.visible = e.alive && !(e.isLocal);
  if (!A.root.visible) return;
  A.root.position.copy(e.pos); A.root.rotation.y = e.yaw;
  const hs = Math.hypot(e.vel.x, e.vel.z), air = e.air, slide = e.slide;
  A.ph += dt * (2.5 + hs * 1.55);
  const k = Math.min(1, hs / 7), s = Math.sin(A.ph);
  // forward/back relative to facing so backpedalling looks right
  const fwd = (-Math.sin(e.yaw) * e.vel.x - Math.cos(e.yaw) * e.vel.z) >= -.5 ? 1 : -1;
  A.legs[0].rotation.set(air ? -.6 : -s * .9 * k * fwd, 0, 0); A.legs[1].rotation.set(air ? .3 : s * .9 * k * fwd, 0, 0);
  A.body.position.y = air ? .05 : Math.abs(Math.cos(A.ph)) * .06 * k;
  A.body.rotation.set(0, 0, 0); A.torso.rotation.set(0, 0, 0);
  // aim: arms hold the gun forward and follow the view pitch
  const p = clamp(e.pitch || 0, -1.2, 1.2);
  A.torso.rotation.x = -p * .35 + k * .08;
  A.head.rotation.x = -p * .6;
  A.arms[0].sh.rotation.set(-1.35 - p * .6, 0, .35); A.arms[0].el.rotation.set(-.4, 0, 0);
  A.arms[1].sh.rotation.set(-1.45 - p * .6, 0, -.15); A.arms[1].el.rotation.set(-.15, 0, 0);
  A.gunHolder.rotation.x = -p * .6 + (e.scoped ? 0 : .08);
  if (e.crouch) { A.body.position.y = -.3; A.legs[0].rotation.x = -1; A.legs[1].rotation.x = .2; }
  if (slide) { A.body.position.y = -.5; A.body.rotation.x = -.9; A.legs[0].rotation.x = -1.4; A.legs[1].rotation.x = -.6; A.torso.rotation.x = .5; }
  A.tag.visible = !G.rules.teams || M.sameTeam(e.id, 'me') || e.tagVisible;
}

/* ---------- nav graph (generated from the arena) ---------- */
const NAV = { nodes:[], edges:[] };
function walkableHeights(x, z) {
  const hs = [];
  const covered = SOLIDS.some(s => x > s.x0 - .45 && x < s.x1 + .45 && z > s.z0 - .45 && z < s.z1 + .45 && (s.t === 'box' ? s.y0 < 1.8 : s.thick ? rampH(s, clamp(x, s.x0, s.x1), clamp(z, s.z0, s.z1)) - s.thick < 1.9 : rampH(s, clamp(x, s.x0, s.x1), clamp(z, s.z0, s.z1)) > .5));
  if (!covered) hs.push(0);
  for (const s of SOLIDS) {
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
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / .35); let h = a.y;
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
  const st = 3, nodes = NAV.nodes, idx = new Map();
  for (let x = -30; x <= 30; x += st) for (let z = -30; z <= 30; z += st) {
    for (const h of walkableHeights(x, z)) { const id = nodes.length; nodes.push({ id, x, y:h, z, e:[] }); idx.set(x + ',' + z + ',' + Math.round(h * 2), id); }
  }
  const byXZ = new Map(); for (const n of nodes) { const k = n.x + ',' + n.z; if (!byXZ.has(k)) byXZ.set(k, []); byXZ.get(k).push(n); }
  for (const n of nodes) for (const [dx, dz] of [[st, 0], [0, st], [st, st], [st, -st], [-st, 0], [0, -st], [-st, -st], [-st, st]]) {
    const list = byXZ.get((n.x + dx) + ',' + (n.z + dz)); if (!list) continue;
    for (const m of list) { if (m.y > n.y + 2.2) continue; if (walkSeg(n, m)) n.e.push(m.id); else if (m.y < n.y - 1 && Math.hypot(dx, dz) < st * 1.1) n.e.push(m.id); }
  }
  // jump pads: one-way links from the pad to where it lands
  for (const pd of PADS) {
    const near = nearestNode(pd.x, pd.y, pd.z), land = simulateLanding(pd);
    const ln = land && nearestNode(land.x, land.y, land.z);
    if (near && ln && ln !== near) { near.e.push(ln.id); near.pad = pd; }
  }
}
function simulateLanding(pd) { const p = new V3(pd.x, pd.y + .1, pd.z), v = new V3(pd.vx, pd.vy, pd.vz); for (let i = 0; i < 400; i++) { const dt = 1 / 60; v.y -= GRAV.v * dt; p.addScaledVector(v, dt); const f = floorAt(p.x, p.z, p.y + .5, .2); if (v.y < 0 && p.y <= f) { p.y = f; return p; } } return null; }
function nearestNode(x, y, z, maxDY) { let best = null, bd = 1e9; for (const n of NAV.nodes) { const dy = Math.abs(n.y - y); if (maxDY != null && dy > maxDY) continue; const d = (n.x - x) ** 2 + (n.z - z) ** 2 + dy * dy * 4; if (d < bd) { bd = d; best = n; } } return best; }
function findPath(a, b) {
  if (!a || !b) return null; const N = NAV.nodes, open = [a.id], g = new Map([[a.id, 0]]), from = new Map(), h = n => Math.hypot(N[n].x - b.x, N[n].y - b.y, N[n].z - b.z);
  const f = new Map([[a.id, h(a.id)]]); const closed = new Set(); let it = 0;
  while (open.length && it++ < 3000) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (f.get(open[i]) < f.get(open[bi])) bi = i;
    const cur = open.splice(bi, 1)[0]; if (cur === b.id) { const path = [cur]; let c = cur; while (from.has(c)) { c = from.get(c); path.push(c); } return path.reverse().map(i => N[i]); }
    closed.add(cur);
    for (const nb of N[cur].e) { if (closed.has(nb)) continue; const ng = g.get(cur) + Math.hypot(N[nb].x - N[cur].x, N[nb].y - N[cur].y, N[nb].z - N[cur].z); if (ng < (g.has(nb) ? g.get(nb) : 1e9)) { from.set(nb, cur); g.set(nb, ng); f.set(nb, ng + h(nb)); if (!open.includes(nb)) open.push(nb); } }
  }
  return null;
}

/* ---------- bots ---------- */
const BOT_NAMES = ['Glitch', 'Nova', 'Vector', 'Pixel', 'Rook', 'Blitz', 'Echo', 'Cipher', 'Dash', 'Orbit', 'Spark', 'Volt', 'Quark', 'Flux', 'Zephyr', 'Kilo', 'Jolt', 'Ion', 'Radar', 'Comet'];
const BOT_SKILL = [ { n:'Recruit', react:[.75, 1.2], err:.055, scope:[.45, .7], head:.12 }, { n:'Veteran', react:[.45, .8], err:.032, scope:[.3, .5], head:.25 }, { n:'Deadeye', react:[.28, .5], err:.018, scope:[.2, .35], head:.4 } ];
function botThink(e, dt) {
  const B = e.bot, S = BOT_SKILL[G.botSkill] || BOT_SKILL[1];
  B.t -= dt; B.scan -= dt; B.cd = Math.max(0, B.cd - dt); B.strafeT -= dt;
  const w = WBY[e.w] || WBY.scout;
  // find a target
  if (B.scan <= 0) {
    B.scan = .2 + Math.random() * .1;
    const eye = e.pos.clone().setY(e.pos.y + e.eyeH);
    let best = null, bd = 1e9;
    for (const o of M.ents.values()) {
      if (o === e || !o.alive || (G.rules.teams && M.sameTeam(o.id, e.id))) continue;
      const d = o.pos.distanceTo(e.pos); if (d > 95) continue;
      const tgt = o.pos.clone().setY(o.pos.y + 1.1);
      const fwd = new V3(-Math.sin(e.yaw), 0, -Math.cos(e.yaw)), to = tgt.clone().sub(eye).setY(0).normalize();
      if (fwd.dot(to) < -.15 && d > 12 && B.target !== o) continue;
      if (!lineOfSight(eye, tgt)) continue;
      const sc = d - (o.id === B.target?.id ? 15 : 0);
      if (sc < bd) { bd = sc; best = o; }
    }
    if (best !== B.target) { B.target = best; B.react = best ? rnd(S.react[0], S.react[1]) : 0; B.scopeT = 0; B.aimHead = Math.random() < S.head; }
    if (!best && B.target) B.target = null;
  }
  const T = B.target && B.target.alive ? B.target : null;
  let wish = new V3();
  if (T) {
    // face and aim
    const eye = e.pos.clone().setY(e.pos.y + e.eyeH), aimP = T.pos.clone().setY(T.pos.y + (B.aimHead ? T.eyeH : 1.0));
    aimP.addScaledVector(T.vel, (w.proj ? eye.distanceTo(aimP) / w.proj.speed : 0) + .05);
    if (w.proj) aimP.y += .5 * 9.8 * (eye.distanceTo(aimP) / w.proj.speed) ** 2;
    const d = aimP.clone().sub(eye), yaw = Math.atan2(-d.x, -d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    const turn = Math.min(1, dt * (B.react > 0 ? 4 : 9));
    let dy = yaw - e.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); e.yaw += dy * turn; e.pitch += (pitch - e.pitch) * turn;
    B.react -= dt;
    const dist = eye.distanceTo(aimP);
    if (w.melee || (G.rules.oitc && e.ammo <= 0)) {
      // knife: run straight at them
      wish = new V3(d.x, 0, d.z).normalize();
      if (dist < 2.3 && B.cd <= 0) { B.cd = .55; M.damage(e.id, T.id, 100, { head:false, dist, w:'karambit', melee:true }); M.netFx({ k:'shot', w:'karambit', o:[e.pos.x, e.pos.y + 1, e.pos.z], by:e.id }); }
    } else {
      // strafe while engaging
      if (B.strafeT <= 0) { B.strafeT = rnd(.5, 1.4); B.strafeDir = Math.random() < .5 ? -1 : 1; if (Math.random() < .25 && e.onGround) e.vel.y = MOVE.jump; }
      const side = new V3(Math.cos(e.yaw), 0, -Math.sin(e.yaw)); wish = side.multiplyScalar(B.strafeDir * .7);
      if (dist > 40) wish.add(new V3(d.x, 0, d.z).normalize().multiplyScalar(.5));
      if (B.react <= 0 && B.cd <= 0 && Math.abs(dy) < .25) {
        B.scopeT += dt; e.scoped = !w.pistol;
        if (B.scopeT > (w.pistol ? .15 : rnd(S.scope[0], S.scope[1]))) {
          B.scopeT = 0; e.scoped = false; B.cd = w.cycle + rnd(.05, .25);
          botShoot(e, w, aimP, S);
        }
      }
    }
  } else {
    e.scoped = false;
    // roam: walk the nav graph to a goal (hills in King of the Hill, high ground otherwise)
    if (!B.path || B.pi >= B.path.length || B.t <= 0) {
      B.t = rnd(5, 9);
      let goal;
      if (G.mode === 'koth' && M.hill) goal = nearestNode(M.hill.x + rnd(-2, 2), M.hill.y, M.hill.z + rnd(-2, 2));
      else { const pool = NAV.nodes.filter(n => n.y > 3 || Math.random() < .25); goal = pool[(Math.random() * pool.length) | 0]; }
      B.path = findPath(nearestNode(e.pos.x, e.pos.y, e.pos.z), goal); B.pi = 1;
    }
    if (B.path && B.pi < B.path.length) {
      const n = B.path[B.pi], to = new V3(n.x - e.pos.x, 0, n.z - e.pos.z);
      if (to.length() < .9 && Math.abs(n.y - e.pos.y) < 1.4) B.pi++;
      else { wish = to.normalize(); const yaw = Math.atan2(-to.x, -to.z); let dy = yaw - e.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); e.yaw += dy * Math.min(1, dt * 6); e.pitch *= .9; }
      // stuck? hop
      if (e.onGround && Math.hypot(e.vel.x, e.vel.z) < .5 && wish.lengthSq() > 0) { B.stuck = (B.stuck || 0) + dt; if (B.stuck > .6) { e.vel.y = MOVE.jump; B.stuck = 0; B.t = 0; } } else B.stuck = 0;
    }
  }
  botMove(e, wish, dt, w);
}
function botShoot(e, w, aimP, S) {
  if (G.rules.oitc) { if (e.ammo <= 0) return; e.ammo--; }
  const eye = e.pos.clone().setY(e.pos.y + e.eyeH), dir = aimP.clone().sub(eye).normalize();
  const T = e.bot.target, moving = T ? Math.min(1, Math.hypot(T.vel.x, T.vel.z) / 8) : 0;
  const err = S.err * (1 + moving * .8) * (e.onGround ? 1 : 1.6);
  dir.x += rnd(-err, err); dir.y += rnd(-err, err) * .7; dir.z += rnd(-err, err); dir.normalize();
  sfxAt(w.snd, e.pos, w.silent ? .25 : .9);
  if (w.proj) { PROJ.push({ pos:eye.clone().addScaledVector(dir, .6), vel:dir.clone().multiplyScalar(w.proj.speed), w, owner:e.id, t:0, mesh:boltMesh() }); M.netFx({ k:'shot', w:w.id, o:[eye.x, eye.y, eye.z], d:[dir.x, dir.y, dir.z], by:e.id }); return; }
  const h = hitscan(eye, dir, 300, e.id, w.pen || 0);
  const mz = eye.clone().add(new V3(.2, -.25, 0).applyAxisAngle(new V3(0, 1, 0), e.yaw)).addScaledVector(dir, .7);
  tracer(mz, h.point, w.rail ? 0x7cf7ff : 0xfff2a8, .18);
  M.netFx({ k:'tr', w:w.id, a:[mz.x, mz.y, mz.z], b:[h.point.x, h.point.y, h.point.z], by:e.id });
  if (h.ent) { let dmg = h.head ? w.head : w.body; if (h.walls) dmg *= Math.pow(.72, h.walls); M.damage(e.id, h.ent.id, Math.round(dmg), { head:h.head, dist:h.d, w:w.id, air:!e.onGround }); burst(h.point, h.head ? 0xffd23f : 0x00e5ff, 6, 4, .3); if (w.chain) chainLightning(h.ent, w, e.id); }
  else burst(h.point, 0xfff2a8, 4, 3, .25, .6);
}
function botMove(e, wish, dt, w) {
  const V = e.vel, P = e.pos, sp = 7 * (w.move || 1) * (e.scoped ? .55 : 1) * (G.rules.speed || 1);
  if (e.onGround) { V.x += (wish.x * sp - V.x) * Math.min(1, dt * 10); V.z += (wish.z * sp - V.z) * Math.min(1, dt * 10); }
  else { V.x += wish.x * dt * 3; V.z += wish.z * dt * 3; }
  V.y -= GRAV.v * (G.rules.gravity || 1) * dt;
  P.x += V.x * dt; P.z += V.z * dt;
  if (pushOut(P, 1.8, .36, .55)) { if (P._hitAxis === 'x') V.x = 0; else V.z = 0; }
  P.y += V.y * dt;
  const fl = floorAt(P.x, P.z, P.y + .55, .2);
  if (P.y <= fl && V.y <= 0) { P.y = fl; V.y = 0; e.onGround = true; } else if (P.y > fl + .05) e.onGround = false;
  for (const pd of PADS) if (Math.hypot(P.x - pd.x, P.z - pd.z) < pd.r && Math.abs(P.y - pd.y) < .5 && (e.padCd || 0) <= 0) { V.set(pd.vx, pd.vy * Math.sqrt(G.rules.gravity || 1), pd.vz); e.onGround = false; e.padCd = .6; }
  e.padCd = (e.padCd || 0) - dt;
  e.air = !e.onGround;
  if (P.y < -20 || Math.abs(P.x) > 40 || Math.abs(P.z) > 40) M.ko(e.id, null, { w:'fall' });
}
function sfxAt(kind, pos, vol) {
  const d = pos.distanceTo(camera.position), v = vol * clamp(1.2 - d / 70, .08, 1);
  const right = new V3(Math.cos(ME.yaw), 0, -Math.sin(ME.yaw)), pan = pos.clone().sub(camera.position).normalize().dot(right);
  sfx(kind, v, pan * .8);
}
