/* ================= fun systems: status effects, fire & smoke, gadgets in the world, power-ups, medals, Gun Game, map voting =================
   Rules of thumb for online play: whoever owns a player (you, or the host for bots) applies effects to that player;
   world effects (fire pools, smoke, walls, pads) are simulated on every device from the same fx messages. */

/* ---------- status effects ---------- */
const statusSpeed = e => (e.frozeT > 0 ? 0 : 1) * (e.slowT > 0 ? .5 : 1) * (e.hasteT > 0 ? 1.35 : 1) * (e.speedT > 0 ? 1.3 : 1);
{
  const _ad = applyDamage;
  applyDamage = function (T, attacker, dmg, info) {
    if (!T.alive || T.prot > 0 || T.out) return;
    info = info || {};
    // katana block: shots from the front bounce back at the shooter
    if (T === ME && WEAP.block > 0 && attacker && attacker !== 'me' && !info.burn && !info.splash) {
      const A = M.ents.get(attacker);
      if (A) { const to = A.pos.clone().sub(ME.pos).setY(0).normalize(), f = new V3(-Math.sin(ME.yaw), 0, -Math.cos(ME.yaw)); if (to.dot(f) > .2) { if (!info.melee && !info.deflect) M.damage('me', attacker, Math.round(dmg * .6), { head:false, dist:A.pos.distanceTo(ME.pos), w:'katana', deflect:true }); sfx('click', .9); burst(camera.position.clone().addScaledVector(f, .8), 0xffffff, 6, 4, .25); return; } }
    }
    const fx = info.fx;
    if (fx) {
      if (fx.kb) { T.vel.x += fx.kb[0]; T.vel.y = Math.max(T.vel.y, fx.kb[1]); T.vel.z += fx.kb[2]; T.onGround = false; }
      if (fx.burn) { T.burnT = Math.max(T.burnT || 0, fx.burn); T.burnBy = attacker; T.burnW = info.w; }
      if (fx.slow) T.slowT = Math.max(T.slowT || 0, fx.slow);
      if (fx.freeze) { T.frozeT = Math.max(T.frozeT || 0, fx.freeze); T.vel.set(0, Math.min(0, T.vel.y), 0); }
      if (fx.blind) { T.blindT = Math.max(T.blindT || 0, fx.blind); if (T.bot) { T.bot.target = null; T.bot.react = fx.blind; } }
    }
    if (T.shield > 0 && dmg > 0) { const a = Math.min(T.shield, dmg); T.shield -= a; dmg -= a; if (T === ME) HUD.hp(); }
    if (dmg <= 0) return;
    return _ad(T, attacker, dmg, info);
  };
  // smoke blocks sight lines; blinded bots see nobody
  const _los = lineOfSight;
  lineOfSight = function (a, b) {
    for (const A of AREAS) if (A.kind === 'smoke' && A.t > .6) { const ab = b.clone().sub(a), t = clamp(A.pos.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1); if (a.clone().addScaledVector(ab, t).distanceTo(A.pos) < A.r * Math.min(1, A.t)) return false; }
    return _los(a, b);
  };
  const _see = botSee;
  botSee = function (e, S) { if (e.blindT > 0) return null; return _see(e, S); };
  // your movement: grappling, the fists double jump, speed effects
  const _mp = movePlayer;
  movePlayer = function (dt, pad) {
    if (ME.grapple) {
      const g = ME.grapple, to = g.p.clone().sub(ME.pos.clone().setY(ME.pos.y + 1)), d = to.length(); g.t -= dt;
      if (d < 1.6 || g.t <= 0 || ME.frozeT > 0) { ME.grapple = null; ME.vel.multiplyScalar(.6); }
      else { ME.vel.copy(to.divideScalar(d).multiplyScalar(24)); ME.onGround = false; }
    }
    if (ME.onGround) ME.dj = false;
    if (IN.jumpPress && !ME.onGround && ME.coyote <= 0 && WEAP.cur().id === 'fists' && !ME.dj && ME.frozeT <= 0 && ME.airT > .08) { ME.dj = true; IN.jumpPress = false; ME.vel.y = MOVE.jump * 1.05; burst(ME.pos.clone(), 0xffffff, 6, 2, .3, .7); sfx('pad', .3); }
    if (ME.frozeT > 0) IN.jumpPress = false;
    const sp = G.rules.speed; G.rules.speed = (sp || 1) * statusSpeed(ME);
    try { return _mp(dt, pad); } finally { G.rules.speed = sp; }
  };
  const _bm = botMove;
  botMove = function (e, wish, dt, w, k) { if (e.frozeT > 0) { e.vel.x *= .8; e.vel.z *= .8; } return _bm(e, wish, dt, w, k); };
}
const ICEM = new THREE.MeshStandardMaterial({ color:0x9fe6ff, transparent:true, opacity:.45, roughness:.1, metalness:.1 });
function statusTick(dt) {
  for (const e of M.ents.values()) {
    const owned = M.owns(e.id);
    for (const k of ['slowT', 'frozeT', 'hasteT', 'boostT', 'speedT', 'blindT']) if (e[k] > 0) e[k] -= dt;
    if (!e.alive) { e.burnT = 0; e.frozeT = 0; e.healT = 0; }
    if (e.burnT > 0) {
      e.burnT -= dt; e.burnAcc = (e.burnAcc || 0) + dt;
      if (owned && e.burnAcc > .5) { e.burnAcc = 0; applyDamage(e, e.burnBy, 4, { w:e.burnW || 'flamer', burn:true, head:false, dist:0 }); }
    }
    if (e.healT > 0 && e.alive) { const h = Math.min(dt, e.healT); e.healT -= dt; e.hp = Math.min(100, e.hp + 60 * h); if (e === ME) HUD.hp(); }
    // visuals: flames on burning players, an ice block on frozen ones
    const burning = e === ME ? e.burnT > 0 : owned ? e.burnT > 0 : e.burnVis, frozen = owned ? e.frozeT > 0 : e.frozeVis;
    if (burning && e.alive && e !== ME && Math.random() < dt * 14) flamePuff(e.pos.clone().add(new V3(rnd(-.3, .3), rnd(.3, 1.8), rnd(-.3, .3))), new V3(0, 1.5, 0), .5);
    if (e.av) {
      if (frozen && e.alive && !e.av.ice) { e.av.ice = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 1.1), ICEM); e.av.ice.position.y = 1.05; e.av.root.add(e.av.ice); }
      if ((!frozen || !e.alive) && e.av.ice) { e.av.ice.removeFromParent(); e.av.ice.geometry.dispose(); e.av.ice = null; }
    }
  }
  // you: screen tints for fire, ice and flashbangs
  const o = $('fxO'); if (o) {
    const bl = ME.blindT > 0 ? Math.min(1, ME.blindT / 1.2) : 0, fr = ME.frozeT > 0 ? .35 : 0, bu = ME.burnT > 0 ? .22 : 0;
    const key = bl.toFixed(2) + fr + bu; if (o._k !== key) { o._k = key; o.style.background = bl > 0 ? `rgba(255,255,255,${bl})` : fr ? 'rgba(150,220,255,.35)' : bu ? 'rgba(255,120,30,.22)' : 'transparent'; }
  }
}

/* ---------- flames, explosions, paint ---------- */
const FLAMES = [];
const FLT = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,240,180,1)'); gr.addColorStop(.4, 'rgba(255,140,40,.85)'); gr.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
const SMT = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(235,238,242,1)'); gr.addColorStop(.6, 'rgba(215,220,226,.9)'); gr.addColorStop(1, 'rgba(200,205,212,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
// fire puffs are one point cloud (a single draw call) instead of hundreds of sprites
const FP = { max:320, list:[] };
{
  FP.pos = new Float32Array(FP.max * 3); FP.sz = new Float32Array(FP.max); FP.al = new Float32Array(FP.max);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(FP.pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('sz', new THREE.BufferAttribute(FP.sz, 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('al', new THREE.BufferAttribute(FP.al, 1).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.ShaderMaterial({ uniforms:{ map:{ value:FLT }, k:{ value:300 } }, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:'attribute float sz; attribute float al; varying float vA; uniform float k; void main(){ vA = al; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = min(256., sz * k / -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader:'uniform sampler2D map; varying float vA; void main(){ vec4 c = texture2D(map, gl_PointCoord); gl_FragColor = vec4(c.rgb * c.a * vA, c.a * vA); }' });
  FP.pts = new THREE.Points(g, m); FP.pts.frustumCulled = false; FP.geo = g; FP.mat = m; scene.add(FP.pts);
}
function flamePuff(pos, vel, life, size) {
  if (FP.list.length >= FP.max) FP.list.shift();
  FP.list.push({ p:pos.clone(), v:vel, t:0, life:life || .5, g:size || .5 });
}
function flameFx(org, dir) {
  for (let i = 0; i < 5; i++) { const d = spreadDir(dir.clone(), .12); flamePuff(org.clone().addScaledVector(d, .8 + Math.random()), d.multiplyScalar(rnd(10, 15)), rnd(.35, .55), .35); }
}
function boomFlash(pos, r) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color:0xffd27a, transparent:true, opacity:.85, blending:THREE.AdditiveBlending, depthWrite:false }));
  m.position.copy(pos); scene.add(m); FLAMES.push({ s:m, v:new V3(), t:0, life:.32, g:r, boom:true });
}
function flameTick(dt) {
  for (let i = FLAMES.length - 1; i >= 0; i--) {
    const f = FLAMES[i]; f.t += dt; const k = f.t / f.life;
    f.s.scale.setScalar(f.g * (.3 + k * .9)); f.s.material.opacity = .85 * (1 - k);
    if (k >= 1) { f.s.removeFromParent(); f.s.material.dispose(); f.s.geometry.dispose(); FLAMES.splice(i, 1); }
  }
  const L = FP.list; let n = 0;
  FP.mat.uniforms.k.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  for (let i = 0; i < L.length; i++) {
    const f = L[i]; f.t += dt; if (f.t >= f.life) continue; const k = f.t / f.life;
    f.p.addScaledVector(f.v, dt); f.v.multiplyScalar(1 - dt * 3); f.v.y += dt * 3;
    FP.pos[n * 3] = f.p.x; FP.pos[n * 3 + 1] = f.p.y; FP.pos[n * 3 + 2] = f.p.z; FP.sz[n] = f.g * (1 + k * 2.2); FP.al[n] = 1 - k;
    L[n++] = f;
  }
  L.length = n; FP.geo.setDrawRange(0, n);
  FP.geo.attributes.position.needsUpdate = true; FP.geo.attributes.sz.needsUpdate = true; FP.geo.attributes.al.needsUpdate = true;
}
const SPL = { max:120, n:0, d:new THREE.Object3D(), c:new THREE.Color() };
{ SPL.mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(.22, 10), new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:.9, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 }), SPL.max); SPL.mesh.count = 0; SPL.mesh.frustumCulled = false; SPL.mesh.setColorAt(0, SPL.c.set(0xffffff)); scene.add(SPL.mesh); }
const SPLATS = { get length() { return SPL.mesh.count; } };
function splat(p, n, col) {
  const d = SPL.d, i = SPL.n % SPL.max; SPL.n++;
  d.position.copy(p).addScaledVector(n, .02); d.lookAt(p.clone().add(n)); d.scale.setScalar(rnd(.7, 1.4)); d.updateMatrix();
  SPL.mesh.setMatrixAt(i, d.matrix); SPL.mesh.setColorAt(i, SPL.c.setHex(col)); SPL.mesh.count = Math.min(SPL.max, SPL.n);
  SPL.mesh.instanceMatrix.needsUpdate = true; SPL.mesh.instanceColor.needsUpdate = true;
}
/* ---------- areas: fire pools, smoke clouds, flashbangs ---------- */
const AREAS = [];
function areaFx(kind, pos, owner, w) {
  const y = floorAt(pos.x, pos.z, pos.y + .6, .2), p = new V3(pos.x, Math.max(y, pos.y - 2), pos.z);
  if (kind === 'flash') {
    boomFlash(pos, 3); burst(pos, 0xffffff, 14, 7, .3, 1); sfxAt('pop', pos, 1); sfxAt('ice', pos, .7);
    for (const e of M.ents.values()) {
      if (!e.alive || !M.owns(e.id)) continue;
      const eye = e.pos.clone().setY(e.pos.y + (e.eyeH || 1.6)), d = eye.distanceTo(pos); if (d > 18 || !lineOfSight(eye, pos)) continue;
      const f = new V3(-Math.sin(e.yaw) * Math.cos(e.pitch || 0), Math.sin(e.pitch || 0), -Math.cos(e.yaw) * Math.cos(e.pitch || 0)), look = f.dot(pos.clone().sub(eye).normalize());
      const t = (look > .3 ? 3 : look > -.2 ? 1.6 : .6) * (1 - d / 22);
      applyDamage(e, owner, 0, { w:'flash', fx:{ blind:t } });
    }
    return;
  }
  const A = { kind, pos:p, owner, w, t:0, life:kind === 'fire' ? 6 : 10, r:kind === 'fire' ? 3.2 : 5.5, acc:0, objs:[] };
  if (kind === 'fire') {
    for (const B of AREAS) if (B.kind === 'smoke' && B.pos.distanceTo(p) < B.r + 2) return;   // smoke puts it out
    const disc = new THREE.Mesh(new THREE.CircleGeometry(A.r, 24), new THREE.MeshBasicMaterial({ color:0xff6a1a, transparent:true, opacity:.55, depthWrite:false })); disc.rotation.x = -Math.PI / 2; disc.position.copy(p).setY(p.y + .04); scene.add(disc); A.objs.push(disc);
    sfxAt('boom', p, .5); burst(p, 0xff8a1a, 14, 5, .5, 1);
  } else {
    for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:SMT, transparent:true, depthWrite:false, opacity:.95 })); const a = Math.random() * 6.28, r = Math.random() * A.r * .7; s.position.set(p.x + Math.cos(a) * r, p.y + rnd(.6, 3.2), p.z + Math.sin(a) * r); s.userData.g = rnd(3, 5); s.scale.setScalar(.1); scene.add(s); A.objs.push(s); }
    sfxAt('flame', p, .6);
    for (let i = AREAS.length - 1; i >= 0; i--) if (AREAS[i].kind === 'fire' && AREAS[i].pos.distanceTo(p) < A.r + 2) AREAS[i].t = AREAS[i].life;
  }
  AREAS.push(A);
}
function areaTick(dt) {
  for (let i = AREAS.length - 1; i >= 0; i--) {
    const A = AREAS[i]; A.t += dt;
    if (A.kind === 'fire') {
      if (Math.random() < dt * 30) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * A.r; flamePuff(A.pos.clone().add(new V3(Math.cos(a) * r, .2, Math.sin(a) * r)), new V3(0, rnd(1.5, 3), 0), rnd(.4, .7), .55); }
      A.objs[0].material.opacity = .5 * Math.min(1, (A.life - A.t) / 1);
      A.acc += dt;
      if (A.acc > .4) { A.acc = 0; for (const e of M.ents.values()) { if (!e.alive || !M.owns(e.id) || (G.rules.teams && e.id !== A.owner && M.sameTeam(e.id, A.owner))) continue; if (Math.hypot(e.pos.x - A.pos.x, e.pos.z - A.pos.z) < A.r && Math.abs(e.pos.y - A.pos.y) < 1.6) applyDamage(e, A.owner, e.id === A.owner ? 3 : 7, { w:'molotov', head:false, dist:0, fx:{ burn:1.2 } }); } }
    } else {
      const grow = Math.min(1, A.t / .8), fade = Math.min(1, (A.life - A.t) / 1.5);
      for (const s of A.objs) { s.scale.setScalar(s.userData.g * grow); s.material.opacity = .95 * fade; s.position.y += dt * .05; }
    }
    if (A.t >= A.life) { for (const o of A.objs) { o.removeFromParent(); o.material.dispose(); if (o.geometry && o.isMesh) o.geometry.dispose(); } AREAS.splice(i, 1); }
  }
}

/* ---------- things you build or drop: jump pads and trowel walls ---------- */
const TEMP = [];
function dropPad(x, y, z) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, .2, 20), cmat(0x3a4048, .4, .5)); base.position.y = .1; g.add(base);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, .06, 20), cglow(0x2fd3b0)); top.position.y = .22; g.add(top);
  const ar = new THREE.Mesh(new THREE.ConeGeometry(.3, .5, 4), new THREE.MeshLambertMaterial({ color:0xffffff })); ar.position.y = .9; g.add(ar);
  g.position.set(x, y, z); scene.add(g);
  const pd = { x, z, y, r:1.15, vx:0, vy:17, vz:0, arrow:ar, temp:true };
  PADS.push(pd); TEMP.push({ obj:g, pad:pd, t:14 });
  burst(new V3(x, y + .3, z), 0x2fd3b0, 8, 3, .4);
}
const BRICK = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#d9cbb8'; g.fillRect(0, 0, 128, 128); for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) { g.fillStyle = ['#c0583a', '#b04e33', '#cc6242'][(r + c + 3) % 3]; g.fillRect(c * 40 + (r % 2) * 20 + 2, r * 16 + 2, 36, 12); } const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
function buildWall(x, y, z, yaw, owner) {
  const along = Math.abs(Math.sin(yaw)) > Math.abs(Math.cos(yaw)) ? 'z' : 'x', W = 3.2, H = 2.6, T = .5;
  const sx = along === 'x' ? W : T, sz = along === 'x' ? T : W;
  const s = { t:'box', x0:x - sx / 2, x1:x + sx / 2, y0:y, y1:y + H, z0:z - sz / 2, z1:z + sz / 2, pen:1, noWalk:false, temp:true };
  SOLIDS.push(s);
  const tex = BRICK.clone(); tex.needsUpdate = true; tex.repeat.set(W / 1.6, H / 1.6);
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, H, sz), new THREE.MeshLambertMaterial({ map:tex })); m.position.set(x, y + H / 2, z); m.scale.y = .01; scene.add(m);
  TEMP.push({ obj:m, solid:s, t:10, grow:0 });
  burst(new V3(x, y + .5, z), 0xc0583a, 10, 4, .5);
  sfxAt('thump', m.position, .8);
  // anyone standing inside is nudged out
  for (const e of M.ents.values()) if (M.owns(e.id)) pushOut(e.pos, 1.8, .36, .1);
}
function tempTick(dt) {
  for (let i = TEMP.length - 1; i >= 0; i--) {
    const T = TEMP[i]; T.t -= dt;
    if (T.grow != null && T.grow < 1) { T.grow = Math.min(1, T.grow + dt * 5); T.obj.scale.y = T.grow; }
    if (T.t <= 0) {
      T.obj.removeFromParent(); T.obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      if (T.pad) { const k = PADS.indexOf(T.pad); if (k >= 0) PADS.splice(k, 1); }
      if (T.solid) { const k = SOLIDS.indexOf(T.solid); if (k >= 0) SOLIDS.splice(k, 1); burst(T.obj.position, 0xc0583a, 10, 4, .5); }
      TEMP.splice(i, 1);
    }
  }
}
function clearFx() {
  clearHoles();
  for (const A of AREAS) for (const o of A.objs) o.removeFromParent(); AREAS.length = 0;
  for (const f of FLAMES) f.s.removeFromParent(); FLAMES.length = 0; FP.list.length = 0;
  SPL.n = 0; SPL.mesh.count = 0;
  for (const T of TEMP) { T.t = 0; } tempTick(0);
  for (const e of M.ents.values()) { e.burnT = e.frozeT = e.slowT = e.hasteT = e.boostT = e.speedT = e.blindT = e.healT = 0; e.shield = 0; }
  ME.grapple = null; PU.clear();
}

/* ---------- power-ups on the map's key spots (the host decides who gets them) ---------- */
const PU_KINDS = {
  dmg:{ n:'Damage boost', col:0xff3b5c, icon:'⚔' },
  hp:{ n:'Health', col:0x4ade80, icon:'✚' },
  shield:{ n:'Overshield', col:0x4ea1ff, icon:'⛨' },
  speed:{ n:'Speed boost', col:0xffc83d, icon:'➤' },
};
const PU = {
  list:[], acc:0,
  clear() { for (const p of this.list) { p.g.removeFromParent(); disposeTree(p.g); } this.list = []; },
  setup() {
    this.clear(); if (G.rules.oitc) return;
    const order = ['dmg', 'hp', 'shield', 'speed', 'hp', 'shield', 'dmg'];
    HILLS.slice(0, 7).forEach((h, i) => {
      const kind = order[i % order.length], K_ = PU_KINDS[kind];
      const g = new THREE.Group(); g.position.set(h.x + (i % 2 ? 1.2 : -1.2), h.y + 1, h.z + .8);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(.42), cglow(K_.col)); g.add(core);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .06, 6, 24), new THREE.MeshBasicMaterial({ color:K_.col, transparent:true, opacity:.6 })); ring.rotation.x = Math.PI / 2; g.add(ring);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(.6, .7, .1, 16), cmat(0x3a4048, .4, .5)); base.position.y = -.95; g.add(base);
      scene.add(g);
      this.list.push({ i, kind, g, core, on:true, t:0, pos:g.position.clone().setY(h.y) });
    });
  },
  tick(dt) {
    const t = performance.now() / 1000;
    for (const p of this.list) {
      p.core.visible = p.on; p.g.children[1].visible = p.on;
      if (p.on) { p.core.rotation.y += dt * 2; p.core.position.y = Math.sin(t * 2 + p.i) * .12; }
      if (!p.on && M.authority) { p.t -= dt; if (p.t <= 0) { p.on = true; NET.send({ t:'pu', i:p.i, on:1 }); } }
      if (!p.on) continue;
      // touching one: you ask the host; the host (or an offline game) grants it straight away
      for (const e of M.ents.values()) {
        if (!e.alive || !(e === ME || (e.bot && M.authority))) continue;
        if (Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) > 1.3 || Math.abs(e.pos.y - p.pos.y) > 1.6) continue;
        if (M.authority) this.grant(p, e.id);
        else if (e === ME && !p.asked) { p.asked = true; NET.send({ t:'take', i:p.i }); setTimeout(() => p.asked = false, 800); }
        break;
      }
    }
    if (M.authority && NET.role === 'host') { this.acc += dt; if (this.acc > 3) { this.acc = 0; NET.bcast({ t:'pus', s:this.list.map(p => p.on ? 1 : 0) }); } }
  },
  grant(p, id) {
    if (!p.on) return; p.on = false; p.t = 25;
    NET.send({ t:'pu', i:p.i, on:0, by:M.gid(id) });
    this.apply(p, id);
  },
  apply(p, id) {
    const e = id === 'me' ? ME : M.ents.get(id); burst(p.pos.clone().setY(p.pos.y + 1), PU_KINDS[p.kind].col, 14, 4, .5);
    if (!e) return;
    if (p.kind === 'hp') e.hp = Math.min(100, e.hp + 50);
    else if (p.kind === 'shield') e.shield = 50;
    else if (p.kind === 'dmg') e.boostT = 12;
    else if (p.kind === 'speed') e.speedT = 12;
    if (e === ME) { sfx('power', .8); HUD.pop(PU_KINDS[p.kind].icon + ' ' + PU_KINDS[p.kind].n.toUpperCase(), ''); HUD.hp(); }
  },
};
NETX.take = (m, from) => { const p = PU.list[m.i]; if (p && p.on) PU.grant(p, from); };
NETX.pu = m => { const p = PU.list[m.i]; if (!p) return; p.on = !!m.on; if (!m.on) { const id = M.lid(m.by); if (id === 'me' || (M.ents.get(id) && M.owns(id))) PU.apply(p, id); else burst(p.pos.clone().setY(p.pos.y + 1), PU_KINDS[p.kind].col, 10, 3, .4); } };
NETX.pus = m => { (m.s || []).forEach((v, i) => { if (PU.list[i]) PU.list[i].on = !!v; }); };

/* ---------- medals, streak rewards and the UAV ---------- */
const MEDAL = { times:[], lastBy:null, first:false, uavT:0 };
function medal(t, c) {
  const el = $('medal'); if (!el) return;
  const d = document.createElement('div'); d.innerHTML = `<b>${esc(t)}</b>${c ? `<small>+${c}</small>` : ''}`; el.appendChild(d); setTimeout(() => d.remove(), 2600);
  sfx('medal', .6); if (c) M.myStats.credits += c;
}
{
  const _myKO = myKO;
  myKO = function (V, info, streak) {
    _myKO(V, info, streak);
    const now = G.t; MEDAL.times = MEDAL.times.filter(t => now - t < 4.5); MEDAL.times.push(now);
    const n = MEDAL.times.length;
    if (n === 2) medal('DOUBLE KO', 50); else if (n === 3) medal('TRIPLE KO', 100); else if (n >= 4) medal('MEGA KO', 150);
    if (!MEDAL.first) { MEDAL.first = true; let any = 0; for (const s of M.sc.values()) any += s.k; if (any <= 1) medal('FIRST BLOOD', 50); }
    if (MEDAL.lastBy && V && V.id === MEDAL.lastBy) { medal('REVENGE', 40); MEDAL.lastBy = null; }
    if (info.dist > 55) medal('LONG SHOT', 40);
    if (info.splash && !ME.onGround) medal('AIRSTRIKE', 40);
    if (info.deflect) medal('DEFLECTED!', 60);
    if (ME.hp < 15 && ME.alive) medal('CLOSE CALL', 30);
    if (streak === 5 && !G.rules.gungame) { MEDAL.uavT = 12; HUD.big('UAV ONLINE', 'Enemies show on your radar'); }
  };
  const _onKO = onKO;
  onKO = function (ev) {
    _onKO(ev);
    const v = M.lid(ev.v), a = M.lid(ev.a);
    if (v === 'me' && a && a !== 'me') MEDAL.lastBy = a;
    if (v === 'me') MEDAL.uavT = 0;
    // Gun Game: whoever scored moves up to the next weapon
    if (G.rules.gungame && a && a !== v) {
      const k = M.score(a).k;
      if (a === 'me') { const nw = ggWeapon(k); WEAP.slots = [nw]; WEAP.slot = 0; WEAP.ammo[nw] = WBY[nw].mag; WEAP.reloadT = 0; equipVM(); if (k < GG.length) HUD.big(WBY[nw].n.toUpperCase(), `Weapon ${k + 1} of ${GG.length}`); }
      else { const A = M.ents.get(a); if (A && A.bot && M.owns(a)) { A.w = ggWeapon(k); A.bot.mag = null; } }
    }
  };
}
let uavWas = false;
// radar: a small top-left map. Always shows you + teammates; a UAV adds enemies (pinged, not through walls)
const RADAR = { cv:null, t:0, pings:[] };
// someone fired a gun: a red flash shows on the minimap for a moment (you hear where fights are)
function radarPing(x, z) { if (RADAR.pings.length > 40) RADAR.pings.shift(); RADAR.pings.push({ x, z, t:performance.now() }); }
// the minimap, top right: turns with you; in Battle Royale it shows towns, roads, the storm, the next safe zone and the blimp path
function radarTick(dt) {
  RADAR.t -= dt; if (RADAR.t > 0) return; RADAR.t = .1;
  const cv = RADAR.cv || (RADAR.cv = document.getElementById('radar')); if (!cv) return;
  const on = (G.state === 'play' || G.state === 'dead') && !G.rules.test; cv.hidden = !on; if (!on) return;
  const br = !!(G.rules.br && typeof BR !== 'undefined' && BR.on), g = cv.getContext('2d'), W = cv.width, R = W / 2, range = br ? 160 : 40, k = (R - 8) / range, cy = Math.cos(ME.yaw), sy = Math.sin(ME.yaw);
  const map = (x, z) => { const dx = x - ME.pos.x, dz = z - ME.pos.z; return [R + (dx * cy - dz * sy) * k, R + (dx * sy + dz * cy) * k]; };
  g.clearRect(0, 0, W, W); g.save(); g.beginPath(); g.arc(R, R, R - 3, 0, 7); g.clip();
  g.fillStyle = br ? 'rgba(52,96,54,.88)' : 'rgba(12,16,24,.6)'; g.fillRect(0, 0, W, W);
  if (br) {
    // hills, roads and towns
    for (const [hx, hz, r, hh] of BR.hills || []) { const [x, y] = map(hx, hz); if (Math.abs(x - R) > R + r * k) continue; g.fillStyle = `rgba(150,200,110,${Math.min(.5, hh / 40)})`; g.beginPath(); g.arc(x, y, r * k, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(205,175,120,.9)'; g.lineWidth = 3; for (const [a1, b1, a2, b2] of BR.roads || []) { const [x1, y1] = map(a1, b1), [x2, y2] = map(a2, b2); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    if (BR.river) { g.strokeStyle = 'rgba(70,150,230,.95)'; g.lineWidth = Math.max(3, BR.river.w * k); g.beginPath(); BR.river.pts.forEach(([x0, z0], i) => { const [x, y] = map(x0, z0); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }
    for (const p of BR.pois) { const [x, y] = map(p.x, p.z); if (Math.hypot(x - R, y - R) > R + 40) continue; g.fillStyle = 'rgba(220,200,160,.85)'; g.beginPath(); g.arc(x, y, (p.big ? 40 : p.lm ? 14 : 24) * k, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.font = 'bold 15px system-ui'; g.textAlign = 'center'; g.fillText(p.n, x, y - (p.big ? 40 : 20) * k - 4); }
    // storm: purple outside the circle, white dashed next circle
    const S = BR.storm;
    if (S) { const [sx, sz] = map(S.cx, S.cz); g.fillStyle = 'rgba(140,60,220,.45)'; g.beginPath(); g.rect(0, 0, W, W); g.arc(sx, sz, S.r * k, 0, Math.PI * 2, true); g.fill('evenodd');
      g.strokeStyle = '#c07bff'; g.lineWidth = 3; g.beginPath(); g.arc(sx, sz, S.r * k, 0, 7); g.stroke();
      if (S.nr != null && S.t < 1e8) { const [nx, nz] = map(S.nx, S.nz); g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([7, 5]); g.beginPath(); g.arc(nx, nz, S.nr * k, 0, 7); g.stroke(); g.setLineDash([]); } }
    if (BR.bus && (BR.phase === 'bus' || ME.inBus)) { const [x1, y1] = map(BR.bus.a.x, BR.bus.a.z), [x2, y2] = map(BR.bus.b.x, BR.bus.b.z); g.strokeStyle = '#ffd23f'; g.lineWidth = 3; g.setLineDash([10, 6]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]); }
  } else {
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2; g.beginPath(); g.arc(R, R, (R - 8) / 2, 0, 7); g.stroke();
  }
  // gunfire flashes
  const now = performance.now(); RADAR.pings = RADAR.pings.filter(p => now - p.t < 1500);
  for (const p of RADAR.pings) { let [x, y] = map(p.x, p.z); const L = Math.hypot(x - R, y - R); if (L > R - 12) { x = R + (x - R) * (R - 12) / L; y = R + (y - R) * (R - 12) / L; } const a = 1 - (now - p.t) / 1500; g.fillStyle = `rgba(255,70,70,${a})`; g.beginPath(); g.arc(x, y, 6 + 6 * (1 - a), 0, 7); g.fill(); }
  for (const e of M.ents.values()) {
    if (e === ME || !e.alive || e.inBus) continue;
    const mate = G.rules.teams && M.sameTeam(e.id, 'me'), show = mate || MEDAL.uavT > 0;
    if (!show) continue; let [x, y] = map(e.pos.x, e.pos.z); const L = Math.hypot(x - R, y - R); if (L > R - 10) { x = R + (x - R) * (R - 10) / L; y = R + (y - R) * (R - 10) / L; }
    g.fillStyle = mate ? '#4fc3ff' : '#ff4d4d'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
  }
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4; g.beginPath(); g.arc(R, R, R - 3, 0, 7); g.stroke();
  // N marker on the rim and your arrow in the middle
  { const a = -ME.yaw, nx = R + Math.sin(a) * (R - 16) * -1, ny = R - Math.cos(a) * (R - 16); g.fillStyle = '#ffd23f'; g.font = 'bold 20px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', R - Math.sin(-ME.yaw) * (R - 18), R - Math.cos(-ME.yaw) * (R - 18)); g.textBaseline = 'alphabetic'; }
  g.fillStyle = '#ffd23f'; g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath(); g.moveTo(R, R - 14); g.lineTo(R - 10, R + 10); g.lineTo(R, R + 5); g.lineTo(R + 10, R + 10); g.closePath(); g.stroke(); g.fill();
}
function uavTick(dt) {
  MEDAL.uavT = Math.max(0, MEDAL.uavT - dt);
  radarTick(dt);
  const on = typeof MOD !== 'undefined' && MOD.fight('walls');   // only the admin practice mod (alone vs bots) shows players through walls
  if (on === uavWas && !(on && Math.random() < dt * 2)) return; uavWas = on;
  for (const e of M.ents.values()) if (e.av && e !== ME && !(G.rules.teams && e.team === ME.team)) e.av.root.traverse(o => { if (o.isMesh && o.material && o !== e.av.ice) { o.material.depthTest = !on; o.renderOrder = on ? 5 : 0; } });
}

/* ---------- Gun Game ---------- */
const GG = ['ar', 'burst', 'minigun', 'shotgun', 'paint', 'energy', 'rpg', 'glauncher', 'flamer', 'permafrost', 'scout', 'viper', 'longbow', 'uzi', 'shorty', 'exogun', 'revolver', 'daggers', 'katana'];
const ggWeapon = k => GG[Math.min(k, GG.length - 1)];
MODES.gg = { n:'Gun Game', s:`A new weapon every KO. First through all ${GG.length} wins`, rules:{ gungame:true, score:GG.length, time:420, size:8 } };

/* ---------- map voting between matches ---------- */
const VOTE = { opts:[], votes:new Map(), endT:0, on:false, my:null, acc:0 };
function voteStart(opts) {
  VOTE.opts = opts; VOTE.votes = new Map(); VOTE.endT = 15; VOTE.on = true; VOTE.my = null; VOTE.counts = {};
  voteRender();
}
function voteCounts() { const c = {}; for (const m of VOTE.opts) c[m] = 0; for (const v of VOTE.votes.values()) if (c[v] != null) c[v]++; return c; }
function voteCast(map) {
  if (!VOTE.on || !VOTE.opts.includes(map)) return;
  VOTE.my = map; sfx('click', .6);
  if (M.authority) { VOTE.votes.set('me', map); voteBcast(); } else NET.send({ t:'v', m:map });
  voteRender();
}
function voteBcast() { VOTE.counts = voteCounts(); if (NET.role === 'host') NET.bcast({ t:'vt', c:VOTE.counts, tl:Math.ceil(VOTE.endT) }); voteRender(); }
function voteTick(dt) {
  if (!VOTE.on) return;
  VOTE.endT -= dt;
  const el = $('voteT'); if (el) el.textContent = Math.max(0, Math.ceil(VOTE.endT));
  if (!M.authority) return;
  // bots vote too, at their own pace
  for (const e of M.ents.values()) if (e.bot && !VOTE.votes.has(e.id) && Math.random() < dt * .35) { VOTE.votes.set(e.id, pick(VOTE.opts)); voteBcast(); }
  if (VOTE.endT <= 0) {
    VOTE.on = false; const c = voteCounts(); let best = VOTE.opts[0];
    for (const m of VOTE.opts) if (c[m] > c[best] || (c[m] === c[best] && m === VOTE.my)) best = m;
    NET.send({ t:'next', map:best, mode:G.mode });
    rematch(best);
  }
}
NETX.vote = m => { voteStart(m.o); VOTE.endT = m.tl || 15; };
NETX.v = (m, from) => { if (!VOTE.on || !VOTE.opts.includes(m.m)) return; VOTE.votes.set(from, m.m); voteBcast(); };
NETX.vt = m => { VOTE.counts = m.c || {}; if (m.tl != null) VOTE.endT = m.tl; voteRender(); };
NETX.next = m => { VOTE.on = false; if (m.mode && MODES[m.mode]) G.mode = m.mode; rematch(m.map); };
function voteRender() {
  const el = $('vote'); if (!el) return;
  if (!VOTE.opts.length) { el.innerHTML = ''; return; }
  const c = M.authority ? voteCounts() : (VOTE.counts || {});
  const sw = mapThumb;
  el.innerHTML = `<h3>Vote for the next map <span class="vt">· next match in <b id="voteT">${Math.max(0, Math.ceil(VOTE.endT))}</b>s</span></h3><div class="vopts">${VOTE.opts.map(id => `<button class="mapc vopt${VOTE.my === id ? ' on' : ''}" data-a="vote" data-v="${id}"><i style="${sw(id)}"></i><b>${esc(MAPS[id].n)}</b><small>${esc(MAPS[id].desc)}</small><span class="vc">${'●'.repeat(c[id] || 0) || '&nbsp;'} <em>${c[id] || 0} vote${c[id] === 1 ? '' : 's'}</em></span></button>`).join('')}</div>`;
}
{
  const _end = endMatch;
  endMatch = function (win) {
    if (G.state === 'over') return;
    _end(win);
    if (M.authority) {
      const pool = (G.rules.duel ? DUEL_MAPS : MAP_ORDER).filter(i => i !== 'grid' && i !== WORLD.id && (!(G.rules.oitc || G.rules.duel) || !/^big-/.test(i)));
      const opts = []; while (opts.length < 3 && pool.length) opts.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
      if (Math.random() < .5) opts[2] = WORLD.id;   // sometimes the same map is on the ballot
      if (G.rules.br) opts.splice(0, opts.length, 'island');   // Battle Royale always plays on Battle Island
      voteStart(opts); NET.send({ t:'vote', o:opts, tl:15 });
    }
  };
}
// start the next match in the same lobby, keeping everyone who is here
function rematch(map) {
  VOTE.on = false; VOTE.opts = [];
  G.rules.map = map; if (WORLD.id !== map) loadMap(map);
  for (const p of PROJ) if (p.mesh) p.mesh.removeFromParent(); PROJ.length = 0; clearFx();
  M.sc.clear(); for (const id of M.ents.keys()) M.score(id); M.ts = [0, 0];
  G.timeLeft = G.rules.time; G.t = 0; MEDAL.times = []; MEDAL.first = false; MEDAL.lastBy = null; MEDAL.uavT = 0;
  M.hillI = (Math.random() * HILLS.length) | 0; M.hillT = 60; M.hill = G.rules.koth ? HILLS[M.hillI] : null; hillMesh();
  M.myStats = { kills:0, deaths:0, hs:0, air:0, longest:0, best:0, cur:0, credits:0, t0:performance.now() };
  for (const e of M.ents.values()) {
    e.out = false;
    if (G.rules.gungame && e.bot) e.w = ggWeapon(0);
    if (M.owns(e.id)) spawnEnt(e); else e.alive = false;
  }
  if (M.authority) fillBots();
  PU.setup();
  G.state = 'play'; UI.show(null); $('hud').hidden = false; $('koBan').classList.remove('on');
  HUD.weapon(); HUD.hp(); HUD.board(); HUD.mode(); $('feed').innerHTML = '';
  if (!TOUCH) lockPointer();
  HUD.big(MODES[G.mode].n.toUpperCase(), (MAPS[WORLD.id] || {}).n + ' · ' + MODES[G.mode].s);
}
{
  const _sm = startMatch;
  startMatch = function (mode, rules, online) {
    VOTE.on = false; VOTE.opts = []; clearFx(); MEDAL.times = []; MEDAL.first = false; MEDAL.lastBy = null; MEDAL.uavT = 0;
    const r = _sm(mode, rules, online);
    if (G.rules.gungame) for (const e of M.ents.values()) if (e.bot) e.w = ggWeapon(0);
    PU.setup();
    return r;
  };
}

/* ---------- gadget HUD ---------- */
HUD.util = function () {
  const el = $('utilH'), b = $('utilB'), id = WEAP.util, w = WBY[id];
  if (!w) { if (el) el.hidden = true; if (b) b.hidden = true; return; }
  const full = WEAP.utilN >= w.util.n, k = full ? 1 : 1 - WEAP.utilT / w.util.rech;
  const icon = { frag:'💣', molotov:'🔥', smoke:'☁', flash:'✦', jpad:'⤒', medkit:'✚', horn:'📯', warp:'◆', grapple:'🪝', freeze:'❄' }[id] || '•';
  if (el) { el.hidden = false; el.innerHTML = `<b>${icon}</b><span>${esc(w.n)}<small>${TOUCH ? '' : 'G · '}${WEAP.utilN}/${w.util.n}</small></span><i style="width:${Math.round(k * 100)}%"></i>`; el.classList.toggle('empty', WEAP.utilN <= 0); }
  if (b) { b.hidden = false; b.innerHTML = `${icon}<small>${WEAP.utilN}</small>`; b.classList.toggle('empty', WEAP.utilN <= 0); }
};

/* ---------- per-frame ---------- */
function fxTick(dt) {
  statusTick(dt); flameTick(dt); areaTick(dt); tempTick(dt);
  if (G.state === 'play' || G.state === 'paused') { PU.tick(dt); uavTick(dt); }
  voteTick(dt);
  if (WEAP.util && WEAP.utilN < WBY[WEAP.util].util.n) { WEAP._uh = (WEAP._uh || 0) + dt; if (WEAP._uh > .25) { WEAP._uh = 0; HUD.util(); } }
  // power-up timers on your HUD
  const pe = $('buffs'); if (pe) { const s = [ME.boostT > 0 ? '⚔ ' + Math.ceil(ME.boostT) : '', ME.speedT > 0 || ME.hasteT > 0 ? '➤ ' + Math.ceil(Math.max(ME.speedT || 0, ME.hasteT || 0)) : '', ME.shield > 0 ? '⛨ ' + Math.ceil(ME.shield) : '', MEDAL.uavT > 0 ? '📡 ' + Math.ceil(MEDAL.uavT) : '', ME.slowT > 0 ? '❄ slowed' : ''].filter(Boolean).join(' · '); if (pe._s !== s) { pe._s = s; pe.textContent = s; } }
}

/* ---------- compile every shader up front so the first rocket, flame or new gun doesn't freeze the game ---------- */
let warmedGuns = false;
function warmShaders(guns) {
  try {
    const g = new THREE.Group(); g.position.set(0, -500, 0); scene.add(g);
    for (const k of ['rocket', 'frag', 'paint', 'ice', 'flare', 'orb', 'pellet', 'dagger', 'arrow', 'molotov', 'can', 'warp', 'bolt']) projMesh(k, g);
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ICEM));
    g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color:0xffd27a, transparent:true, opacity:.5, blending:THREE.AdditiveBlending, depthWrite:false })));
    if (guns && !warmedGuns) { warmedGuns = true; for (const w of WDEF) { try { g.add(gunMesh(w, 'none', true)); } catch (e) {} } }
    renderer.compile(scene, camera);
    if (guns) { try { const vg = new THREE.Group(); for (const w of WDEF.slice(0, 12)) vg.add(gunMesh(w, 'none', false)); VM.add(vg); renderer.compile(vmScene, vmCam); VM.remove(vg); } catch (e) {} }
    scene.remove(g);
  } catch (e) { console.warn('warm', e); }
}
{
  const _lm = loadMap;
  loadMap = function (id) { const r = _lm(id); warmShaders(false); return r; };
  const _la = loadAssets;
  loadAssets = async function () { await _la(); warmShaders(true); };
}

// a real picture of each map (falls back to its sky/floor colours while it loads)
function mapThumb(id) { const T = THEMES[MAPS[id].theme] || THEMES.day, h = x => '#' + x.toString(16).padStart(6, '0'); return `background:url(/models/deadeye/maps/${id}.jpg) center/cover,linear-gradient(180deg,${h(T.sky[0])} 0%,${h(T.sky[1])} 55%,${T.floor[0]} 56%,${T.floor[1]} 100%)`; }

/* ---------- weapon inspect (hold Y) and a crosshair that opens up when you move or jump ---------- */
const INSP = { t:0, xh:null, k:1 };
addEventListener('keydown', e => { if (e.code === 'KeyY' && !e.repeat && G.state === 'play' && INSP.t <= 0) INSP.t = 2.4; });
{
  const _vm = vmMotion;
  vmMotion = function (vm, w, F, dt) {
    _vm(vm, w, F, dt);
    // inspect: turn the gun to look at it, then flip it back. Stops if you shoot, aim, swap or reload
    if (INSP.t > 0) {
      if (IN.fire || IN.aim || WEAP.swapT > 0 || WEAP.reloadT > 0 || !ME.alive) INSP.t = 0;
      else {
        INSP.t -= dt; const u = 1 - INSP.t / 2.4, e = Math.sin(Math.min(1, u * 1.25) * Math.PI);
        const flip = u > .45 && u < .8 ? Math.sin((u - .45) / .35 * Math.PI) : 0;
        vm.rotation.y += e * 1.15; vm.rotation.z += e * .45 + flip * .6; vm.rotation.x -= e * .25 + flip * .3;
        vm.position.x -= e * .06; vm.position.y += e * .03; vm.position.z += e * .03;
      }
    }
    // dynamic crosshair: wide while running or in the air, tight when aiming
    const xh = INSP.xh || (INSP.xh = $('xh')); if (!xh) return;
    const hs = Math.hypot(ME.vel.x, ME.vel.z), ads = WEAP.scope || 0;
    let k = 1 + Math.min(1, hs / 10) * .55 + (ME.onGround ? 0 : .7) + (ME.slide > 0 ? .3 : 0) + (IN.fire ? .2 : 0); k = lerp(k, .7, ads);
    INSP.k = lerp(INSP.k, k, Math.min(1, dt * 14));
    if (Math.abs((xh._k || 0) - INSP.k) > .01) { xh._k = INSP.k; xh.style.transform = `translate(-50%,-50%) scale(${INSP.k.toFixed(3)})`; }
  };
}
