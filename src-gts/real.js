/* ================= the realistic touches: bullet holes, flying shells, echoing gunshots,
   cars that lean and dip, skid marks, tyre smoke and dents. ================= */

/* ---------- bullet holes (a ring of 80, the oldest disappears) ---------- */
const HOLES = { list:[], mat:null, geo:null };
function bulletHole(p, n, parent) {
  if (!HOLES.mat) { HOLES.geo = new THREE.PlaneGeometry(.16, .16);
    HOLES.mat = new THREE.MeshStandardMaterial({ map:canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(10,8,8,1)'); r.addColorStop(.25, 'rgba(30,26,24,.95)'); r.addColorStop(.5, 'rgba(70,64,60,.5)'); r.addColorStop(1, 'rgba(90,86,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      g.strokeStyle = 'rgba(20,18,18,.6)'; g.lineWidth = 1.5; for (let k = 0; k < 6; k++) { const a = Math.random() * 6.28, l = 12 + Math.random() * 16; g.beginPath(); g.moveTo(32, 32); g.lineTo(32 + Math.cos(a) * l, 32 + Math.sin(a) * l); g.stroke(); } }), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4, roughness:.9 }); }
  const m = new THREE.Mesh(HOLES.geo, HOLES.mat); m.position.copy(p).addScaledVector(n, .01); m.lookAt(p.clone().add(n)); m.rotateZ(Math.random() * 6.28); m.scale.setScalar(rnd(.7, 1.2));
  if (parent) parent.attach(m); else scene.add(m);
  HOLES.list.push(m); if (HOLES.list.length > 80) HOLES.list.shift().removeFromParent();
  // a little puff of dust
  burst(p.clone().addScaledVector(n, .05), 0xb8a890, 3, 1.2, .3);
}

/* ---------- empty cartridges flying out of the gun ---------- */
const SHELLS = [];
let SHELLM = null, SHELLG = null;
function shellEject(gun, G) {
  if (!gun || G.melee || G.id === 'revolver' || SHELLS.length > 40) return;
  if (!SHELLM) { SHELLM = { b:new THREE.MeshStandardMaterial({ color:0xc8a040, metalness:.9, roughness:.3 }), r:new THREE.MeshStandardMaterial({ color:0xb02a20, roughness:.5 }) }; SHELLG = new THREE.CylinderGeometry(.006, .006, .024, 6); SHELLG.rotateZ(Math.PI / 2); }
  const m = new THREE.Mesh(SHELLG, G.pellets ? SHELLM.r : SHELLM.b); if (G.pellets) m.scale.setScalar(1.8);
  gun.updateMatrixWorld(true); m.position.set(.4, .5, 0).applyMatrix4(gun.matrixWorld); scene.add(m);
  const side = new V3(0, 0, -1).transformDirection(gun.matrixWorld), up = new V3(0, 1, 0);
  SHELLS.push({ m, v:side.multiplyScalar(rnd(1.6, 2.6)).addScaledVector(up, rnd(1.5, 2.5)), s:new V3(rnd(-20, 20), rnd(-20, 20), rnd(-20, 20)), t:2.5, b:0 });
}
function shellTick(dt) {
  for (let i = SHELLS.length - 1; i >= 0; i--) { const s = SHELLS[i]; s.t -= dt; s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.s.x * dt; s.m.rotation.y += s.s.y * dt;
    const f = floorY(s.m.position.x, s.m.position.z) + .01; if (s.m.position.y < f) { s.m.position.y = f; s.v.y *= -.35; s.v.x *= .5; s.v.z *= .5; s.s.multiplyScalar(.5); if (s.b++ === 0 && camera.position.distanceTo(s.m.position) < 8) SFX.tink(); }
    if (s.t <= 0) { s.m.removeFromParent(); SHELLS.splice(i, 1); } }
}

/* ---------- gunshots echo off the buildings ---------- */
let ECHO = null;
function echoBus() {
  if (ECHO || !AC) return ECHO; const d = AC.createDelay(1), fb = AC.createGain(), lp = AC.createBiquadFilter(), out = AC.createGain();
  d.delayTime.value = .21; fb.gain.value = .32; lp.type = 'lowpass'; lp.frequency.value = 1400; out.gain.value = .5;
  d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(out); out.connect(AC.destination); return ECHO = d;
}
SFX.tink = () => { beep(3200, .03, 'sine', .03); setTimeout(() => beep(2900, .025, 'sine', .02), 70); };

/* ---------- cars: lean in corners, dip when braking, skid marks and smoke, dents ---------- */
function carFeel(v, dt, I, rate) {
  const T = v.T; if (T.heli || T.boat) return;
  const acc = (v.speed - (v.lastSp == null ? v.speed : v.lastSp)) / Math.max(dt, .001); v.lastSp = v.speed;
  v.pitch = lerp(v.pitch || 0, clamp(acc * .0045, -.055, .04), Math.min(1, dt * 5));
  v.roll = lerp(v.roll || 0, T.bike ? 0 : clamp(-rate * v.speed * .011 - v.lat * .006, -.075, .075), Math.min(1, dt * 4));
  if (v.boosting && Math.random() < dt * 30 && camera.position.distanceTo(v.pos) < 60) { const f = carFwd(v); flash(v.pos.clone().addScaledVector(f, -v.T.hl * 1.02).setY(v.pos.y + .45), false); }
  // sliding: handbrake, big sideways slip or hard braking at speed
  const sp = Math.abs(v.speed), skid = v.pos.y > -.5 && (I && I.hb && sp > 7 || Math.abs(v.lat) > 3.2 || I && I.thr < 0 && v.speed > 13 || I && I.thr > 0 && v.speed < 6 && v.speed > 0 && T.acc > 9 && I.boost);
  if (skid) { skidMark(v); if (Math.random() < dt * 22 && camera.position.distanceTo(v.pos) < 70) tyreSmoke(v); if (v === HERO.car) SFX.skid(); } else v.skidP = null;
}
// skid marks: dark strips laid behind the back wheels (one mesh for the whole city)
const SKID = { n:0, max:900, im:null };
function skidMark(v) {
  if (!SKID.im) { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    SKID.im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color:0x0c0b0d, transparent:true, opacity:.55, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3 }), SKID.max); SKID.im.count = 0; SKID.im.frustumCulled = false; scene.add(SKID.im); }
  const f = carFwd(v), r = carRight(v), T = v.T, pts = (T.bike ? [0] : [-1, 1]).map(s => v.pos.clone().addScaledVector(f, -T.hl * .7).addScaledVector(r, s * T.hw * .78));
  if (v.skidP) { const M = new THREE.Matrix4();
    pts.forEach((p, k) => { const a = v.skidP[k], d = p.clone().sub(a), L = Math.hypot(d.x, d.z); if (L < .05 || L > 4) return;
      M.makeRotationY(Math.atan2(d.x, d.z)); M.scale(new V3(.24, 1, L + .05)); M.setPosition((p.x + a.x) / 2, floorY(p.x, p.z) + .025, (p.z + a.z) / 2);
      SKID.im.setMatrixAt(SKID.n % SKID.max, M); SKID.n++; SKID.im.count = Math.min(SKID.max, SKID.n); SKID.im.instanceMatrix.needsUpdate = true; }); }
  v.skidP = pts;
}
const SMOKE = [];
let SMOKEM = null;
function tyreSmoke(v) {
  if (SMOKE.length > 60) return;
  if (!SMOKEM) SMOKEM = new THREE.SpriteMaterial({ map:canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(235,230,228,.55)'); r.addColorStop(1, 'rgba(235,230,228,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), transparent:true, depthWrite:false });
  const f = carFwd(v), s = new THREE.Sprite(SMOKEM.clone()); s.position.copy(v.pos).addScaledVector(f, -v.T.hl * .7).addScaledVector(carRight(v), rnd(-1, 1) * v.T.hw * .7); s.position.y = floorY(s.position.x, s.position.z) + .35; s.scale.setScalar(.6); scene.add(s);
  SMOKE.push({ s, t:1.6, v:new V3(rnd(-.5, .5), rnd(.4, .9), rnd(-.5, .5)) });
}
function smokeTick(dt) { for (let i = SMOKE.length - 1; i >= 0; i--) { const k = SMOKE[i]; k.t -= dt; k.s.position.addScaledVector(k.v, dt); k.s.scale.multiplyScalar(1 + dt * 1.6); k.s.material.opacity = Math.max(0, k.t / 1.6) * .9; if (k.t <= 0) { k.s.removeFromParent(); k.s.material.dispose(); SMOKE.splice(i, 1); } } }
// dents: push the body in around where it was hit (each car gets its own copy of the shape the first time)
function dent(v, wp, force) {
  if (v.T.heli || v.T.boat) return; const amt = clamp(force * .004, .03, .22), R = .9 + amt * 2;
  v.g.updateMatrixWorld(true); const ctr = v.pos.clone().setY(v.pos.y + .6);
  v.g.traverse(m => { if (!m.isMesh || v.wheels.some(w => { let o = m; while (o) { if (o === w.o) return true; o = o.parent; } return false; })) return;
    if (!m.userData.own) { m.geometry = m.geometry.clone(); m.userData.own = true; const A = m.geometry.attributes.position;
      if (A && !A.isInterleavedBufferAttribute && !(A.array instanceof Float32Array)) { const dv = A.normalized ? (A.array instanceof Int16Array ? 32767 : A.array instanceof Uint16Array ? 65535 : A.array instanceof Int8Array ? 127 : 255) : 1, F = new Float32Array(A.count * 3);
        for (let i = 0; i < A.count; i++) { F[i * 3] = A.getX(i) / dv; F[i * 3 + 1] = A.getY(i) / dv; F[i * 3 + 2] = A.getZ(i) / dv; } m.geometry.setAttribute('position', new THREE.BufferAttribute(F, 3)); } }
    const inv = new THREE.Matrix4().copy(m.matrixWorld).invert(), lp = wp.clone().applyMatrix4(inv), lc = ctr.clone().applyMatrix4(inv), P = m.geometry.attributes.position; if (!P || P.isInterleavedBufferAttribute) return;
    const sc = new V3(); m.getWorldScale(sc); const k = 1 / Math.max(sc.x, .001); let moved = false; const p = new V3();
    for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); const d = p.distanceTo(lp) / k; if (d > R) continue; const fall = 1 - d / R, dir = lc.clone().sub(p).normalize(); p.addScaledVector(dir, amt * k * fall * fall); P.setXYZ(i, p.x, p.y, p.z); moved = true; }
    if (moved) { P.needsUpdate = true; m.geometry.computeVertexNormals(); } });
}
