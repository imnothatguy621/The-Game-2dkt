/* ================= vehicles: cars (Kenney Car Kit), the dirt bike, speedboats and helicopters.
   Traffic drives round the grid in lanes; any car can be taken (that's car theft: the police care). ================= */
const VT = {
  sedan:{ n:'Sedan', m:'c-sedan', sc:1.35, max:40, acc:13, grip:8, hw:.95, hl:1.75, h:1.5 },
  taxi:{ n:'Taxi', m:'c-taxi', sc:1.35, max:40, acc:13, grip:8, hw:.95, hl:1.75, h:1.55 },
  hatch:{ n:'Hot Hatch', m:'c-hatchback-sports', sc:1.35, max:48, acc:17, grip:9, hw:.95, hl:1.7, h:1.4 },
  sports:{ n:'Whiplash', m:'c-sedan-sports', sc:1.35, max:60, acc:20, grip:10, hw:.95, hl:1.75, h:1.4 },
  suv:{ n:'SUV', m:'c-suv', sc:1.45, max:42, acc:13, grip:7.5, hw:1.05, hl:1.85, h:1.7 },
  van:{ n:'Van', m:'c-van', sc:1.45, max:34, acc:10, grip:6.5, hw:1.05, hl:2.0, h:1.9 },
  police:{ n:'Police Cruiser', m:'c-police', sc:1.35, max:54, acc:18, grip:9.5, hw:.95, hl:1.75, h:1.55, cop:true },
  bike:{ n:'Dirt Bike', m:'m-bike', sc:.58, max:52, acc:19, grip:7, hw:.45, hl:1.1, h:1.3, bike:true },
  boat:{ n:'Speedboat', m:'w-boat-speed-a', sc:1.5, max:30, acc:10, grip:2.2, hw:1.3, hl:2.5, h:1.6, boat:true },
  heli:{ n:'Helicopter', m:'h-heli', sc:.75, max:42, acc:14, grip:1, hw:1.8, hl:4, h:3, heli:true },
};
const TRAFFIC = ['sedan', 'sedan', 'taxi', 'taxi', 'hatch', 'suv', 'van', 'sports'];
const CARS = [];
function carMake(type, x, z, yaw, opts) {
  const T = VT[type], v = Object.assign({ type, T, pos:new V3(x, T.boat ? -.5 : floorY(x, z), z), vel:new V3(), yaw, speed:0, lat:0, steerV:0, spin:0, hp:T.heli ? 600 : 1000, driver:null, ai:null, wheels:[], rotor:null, alt:0 }, opts || {});
  const o = model(T.m, T.sc); const g = new THREE.Group();
  if (o) { g.add(o); o.traverse(m => { if (/^wheel/.test(m.name) && m.name !== 'wheel-back' || (T.bike && /^wheel/.test(m.name))) { m.rotation.order = 'YXZ'; v.wheels.push({ o:m, front:/front/.test(m.name) }); } }); wheelCenter(v); }
  else { const b = new THREE.Mesh(new THREE.BoxGeometry(T.hw * 2, 1.4, T.hl * 2), new THREE.MeshStandardMaterial({ color:0x3b82f6 })); b.position.y = .7; g.add(b); }
  if (T.heli) { // rotor blades (the downloaded model has none)
    const rm = new THREE.MeshStandardMaterial({ color:0x2a2d33, roughness:.6 }), r = new THREE.Group();
    for (let k = 0; k < 4; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(.35, .06, 6.5), rm); bl.position.z = 3.25; const arm = new THREE.Group(); arm.rotation.y = k * Math.PI / 2; arm.add(bl); r.add(arm); }
    r.position.set(0, 5.95 * T.sc + .1, 0); g.add(r); v.rotor = r;
    const tr = new THREE.Group(); for (let k = 0; k < 2; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(.06, 1.6, .2), rm); bl.rotation.x = k * Math.PI / 2; tr.add(bl); } tr.position.set(.5, 4 * T.sc, -4.6 * T.sc - .4); g.add(tr); v.trotor = tr; }
  if (T.cop) { // flashing light bar
    const lb = new THREE.Group(); for (const [x, c] of [[-.35, 0xff2a2a], [.35, 0x2a5aff]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.6, .18, .3), new THREE.MeshBasicMaterial({ color:c, toneMapped:false })); m.position.x = x; lb.add(m); }
    lb.position.y = T.h + .05; g.add(lb); v.lights = lb; }
  scene.add(g); v.g = g; carLights(v); CARS.push(v); carPose(v); return v;
}
// some wheels aren't modelled round their own middle: move the mesh so it turns round its centre (otherwise it wobbles)
function wheelCenter(v) {
  for (const w of v.wheels) {
    const o = w.o; o.updateWorldMatrix(true, true); const box = new THREE.Box3(), inv = new THREE.Matrix4().copy(o.matrixWorld).invert();
    o.traverse(m => { if (!m.isMesh) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld))); });
    if (box.isEmpty()) continue; const c = box.getCenter(new V3()); c.x = 0; if (c.lengthSq() < 1e-5) continue;
    // a pivot at the wheel's real centre, with the wheel hung inside it
    const p = new THREE.Group(); p.name = o.name; p.rotation.order = 'YXZ'; p.position.copy(o.position).add(c.clone().multiply(o.scale)); o.parent.add(p); p.add(o); o.position.copy(c).multiply(o.scale).negate(); o.rotation.set(0, 0, 0); w.o = p;
  }
}
function carRemove(v) { v.g.removeFromParent(); const k = CARS.indexOf(v); if (k >= 0) CARS.splice(k, 1); if (v.driverC) { charRemove(v.driverC); v.driverC = null; } }
function carPose(v) {
  v.g.position.copy(v.pos); v.g.rotation.set(0, 0, 0); v.g.rotateY(v.yaw + Math.PI); v.g.rotateX(-(v.pitch || 0)); v.g.rotateZ(-(v.roll || 0) + (v.T.bike ? v.steerV * Math.min(1, Math.abs(v.speed) / 14) * .4 : 0));
  for (const w of v.wheels) { w.o.rotation.x = v.spin; w.o.rotation.y = w.front ? v.steerV * .45 : 0; }   // YXZ order: steer first, then roll, so wheels don't wobble
  if (v.rotor) { v.rotor.rotation.y += (v.alt > .3 || v.driver ? .9 : .05); v.trotor.rotation.x += .8; }
  if (v.lights) { const on = v.siren && ((G.t * 6) | 0) % 2; v.lights.children[0].visible = !v.siren || on; v.lights.children[1].visible = !v.siren || !on; }
  // the AI driver sitting inside
  if (v.driverC) { const f = carFwd(v); v.driverC.pos.set(v.pos.x + f.x * .1 - Math.cos(v.yaw) * .4, v.pos.y - .15, v.pos.z + f.z * .1 + Math.sin(v.yaw) * .4); v.driverC.yaw = v.yaw + Math.PI; animChar(v.driverC, .016, 0, { hands:true }); }
}
const _cf = new V3(), _cr = new V3();
// two cars as rotated rectangles: if they overlap, the shortest push that separates them (pushes car a)
function obbHit(a, b) {
  const axes = [], box = v => { const f = new V3(-Math.sin(v.yaw), 0, -Math.cos(v.yaw)), r = new V3(Math.cos(v.yaw), 0, -Math.sin(v.yaw)); return { c:v.pos, f, r, hl:v.T.hl * .92, hw:v.T.hw * .98 }; };
  const A = box(a), B = box(b); axes.push(A.f, A.r, B.f, B.r); const d = new V3(a.pos.x - b.pos.x, 0, a.pos.z - b.pos.z); let best = 1e9, bax = null;
  for (const ax of axes) { const ra = A.hl * Math.abs(A.f.dot(ax)) + A.hw * Math.abs(A.r.dot(ax)), rb = B.hl * Math.abs(B.f.dot(ax)) + B.hw * Math.abs(B.r.dot(ax)), dist = d.dot(ax), o = ra + rb - Math.abs(dist); if (o <= 0) return null; if (o < best) { best = o; bax = ax.clone().multiplyScalar(Math.sign(dist) || 1); } }
  return bax.multiplyScalar(best);
}
// a pretend gearbox for the engine sound and the speedometer
function carGear(v) { if (v.T.heli || v.T.boat) return { n:1, rpm:Math.min(1, Math.abs(v.speed) / v.T.max) }; const top = v.T.max * 1.05, sp = Math.max(0, v.speed), gs = [0, .18, .36, .56, .78, 1.01].map(k => k * top); let n = 1; while (n < 5 && sp > gs[n]) n++; const lo = gs[n - 1], hi = gs[n]; return { n:v.speed < -.3 ? 'R' : n, rpm:clamp((sp - lo) / (hi - lo), 0, 1) * .8 + .2 }; }
function carFwd(v) { return _cf.set(-Math.sin(v.yaw), 0, -Math.cos(v.yaw)); }
function carRight(v) { return _cr.set(Math.cos(v.yaw), 0, -Math.sin(v.yaw)); }

/* ---------- driving physics (arcade) ---------- */
function carDrive(v, dt, I) {
  const T = v.T; if (T.heli) return heliFly(v, dt, I); if (T.boat) return boatSail(v, dt, I);
  const fwd = carFwd(v).clone(), rt = carRight(v).clone();
  // ---- engine, brakes and nitro ----
  const sp0 = Math.abs(v.speed), wet = isSea(v.pos.x, v.pos.z), hurt = v.hp < 250;
  if (v.nitro == null) v.nitro = 1;
  const boost = !!(I && I.boost && v.nitro > .02 && v.speed > 2); if (boost) v.nitro = Math.max(0, v.nitro - dt * .28); else v.nitro = Math.min(1, v.nitro + dt * .07);
  v.boosting = boost;
  const max = T.max * (boost ? 1.22 : 1) * (hurt ? .65 : 1) * (wet ? .25 : 1), thr = I && !v.air ? I.thr || 0 : 0;
  if (thr > 0) { if (v.speed < -.5) v.speed += 24 * dt * thr;   // braking while rolling backwards
    else { const pull = Math.max(0, 1 - Math.pow(Math.max(0, v.speed) / max, 2)); v.speed += T.acc * (boost ? 1.55 : 1) * (.5 + .5 * pull) * pull * dt * thr * .8 + (boost ? 3 * dt : 0); } }
  else if (thr < 0) { if (v.speed > .5) v.speed -= 26 * dt * -thr; else v.speed = Math.max(-11, v.speed - T.acc * .7 * dt * -thr); }
  // rolling resistance and air drag; the handbrake drags too
  v.speed -= Math.sign(v.speed) * Math.min(Math.abs(v.speed), (.35 + v.speed * v.speed * .0016 + (I && I.hb ? 7 : 0) + (thr ? 0 : 1.1)) * dt);
  if (v.speed > max + .5) v.speed = lerp(v.speed, max, Math.min(1, dt * 2));
  const sp = Math.abs(v.speed);
  // ---- steering: the faster you go, the less the wheels turn (so it never feels twitchy or spins out) ----
  const steerIn = I ? clamp(I.steer || 0, -1, 1) : 0;
  v.steerV = lerp(v.steerV || 0, steerIn, Math.min(1, dt * (Math.abs(steerIn) > Math.abs(v.steerV || 0) ? 7 : 11)));
  const wheelbase = T.hl * 1.5, maxAng = lerp(T.bike ? .7 : .62, T.bike ? .16 : .11, clamp(sp / 45, 0, 1)), ang = v.steerV * maxAng;
  const drift = !!(I && I.hb && sp > 8 && !T.bike);
  let want = v.speed * Math.tan(ang) / wheelbase * (drift ? 1.45 : 1) * (v.air ? .15 : 1);
  // tyres can only grip so hard: cap the turn by sideways grip (handbrake lets the back slide out on purpose)
  const gripA = T.grip * (T.bike ? 1.8 : 2.3) * (wet ? .4 : 1), cap = sp > 1 ? gripA / sp : 9; if (!drift) want = clamp(want, -cap, cap);
  v.yawRate = lerp(v.yawRate || 0, want, Math.min(1, dt * (drift ? 4 : 9)));
  const rate = v.yawRate;
  v.yaw += rate * dt;
  // sideways slide: grips quickly back to straight, unless you're drifting
  if (drift) v.lat += -rate * v.speed * .42 * dt;
  v.lat *= Math.exp(-dt * (drift ? 1.6 : T.grip * 1.4));
  v.lat = clamp(v.lat, -sp * .7 - 1, sp * .7 + 1);
  carFeel(v, dt, I, rate);
  v.pos.x += (fwd.x * v.speed + rt.x * v.lat) * dt; v.pos.z += (fwd.z * v.speed + rt.z * v.lat) * dt;
  // ---- hitting things: slide along walls instead of bouncing backwards ----
  let hit = false, hitN = null; const hl = T.hl * .62, r = T.hw * .95;
  for (const k of [1, -1, 0]) { const c = v.pos.clone().addScaledVector(fwd, k * hl), c0 = c.clone(); if (colPush(c, r, v.pos.y + .3)) { const d = c.clone().sub(c0); v.pos.x += d.x; v.pos.z += d.z; hit = true; hitN = d.setY(0).normalize(); if (k) v.hitPt = c0.clone().addScaledVector(fwd, k * T.hl * .45).setY(v.pos.y + .6); } }
  // other cars
  for (const o of CARS) { if (o === v || o.T.heli && o.alt > 1 || o.T.boat !== T.boat) continue; const dx = v.pos.x - o.pos.x, dz = v.pos.z - o.pos.z; if (dx * dx + dz * dz > 49) continue; const mtv = obbHit(v, o); if (mtv) { v.pos.x += mtv.x * .5; v.pos.z += mtv.z * .5; o.pos.x -= mtv.x * .5; o.pos.z -= mtv.z * .5;
      if (sp > 6) { hit = true; hitN = mtv.clone().normalize(); const vv = fwd.clone().multiplyScalar(v.speed); o.speed += vv.dot(carFwd(o)) * .45; o.lat += vv.dot(carRight(o)) * .45; const mid = v.pos.clone().add(o.pos).multiplyScalar(.5).setY(o.pos.y + .6); o.hitPt = mid; v.hitPt = mid.clone(); carHurt(o, sp * 3); } } }
  if (hit && hitN) {
    const vel = fwd.clone().multiplyScalar(v.speed).addScaledVector(rt, v.lat), into = vel.dot(hitN);
    if (into < 0) { vel.addScaledVector(hitN, -into * 1.25); vel.multiplyScalar(.93); const imp = -into;
      if (imp > 9) { carHurt(v, (imp - 8) * 11); if (v === HERO.car) { SFX.crash(); CAM.shake = Math.min(.5, imp * .02); } }
      v.speed = vel.dot(fwd); v.lat = vel.dot(rt); v.yawRate *= .5; }
  }
  // the ground under the car: follow it, or fly if it drops away faster than gravity (ramps, hills)
  const f = Math.max(floorY(v.pos.x, v.pos.z), -1.2);
  if (v.air || v.pos.y > f + .25) { v.air = true; v.vy = (v.vy || 0) - 22 * dt; v.pos.y += v.vy * dt; v.airT = (v.airT || 0) + dt;
    if (v.pos.y <= f) { const hard = -v.vy; v.pos.y = f; v.air = false; v.vy = 0; if (hard > 9) { carHurt(v, (hard - 9) * 8); if (v === HERO.car) { SFX.crash(); CAM.shake = Math.min(.45, hard * .02); } } if (typeof onLand === 'function') onLand(v, v.airT); v.airT = 0; } }
  else { const vy = (f - v.pos.y) / Math.max(dt, .001); v.pos.y = f; v.vy = clamp(vy, -30, 30); }
  v.spin += clamp(v.speed / (.3 * T.sc), -22, 22) * dt;   // capped so fast wheels don't strobe backwards
  // people in the way get knocked over (and the driver is in trouble)
  if (sp > 5) for (const p of PEOPLE.concat(typeof COPS !== 'undefined' ? COPS : [], typeof ENEMIES !== 'undefined' ? ENEMIES : [])) { const c = p.c; if (c.down > 0 || p.dead) continue; if (Math.hypot(c.pos.x - v.pos.x, c.pos.z - v.pos.z) < T.hl * .9) { if (v === HERO.car && typeof hitPerson === 'function') { hitPerson(p, sp * 5, v.pos.clone().addScaledVector(fwd, -3)); if (!p.dead) c.down = 3; } else c.down = 4; p.flee = 10; v.speed *= .85; SFX.hit(); } }
}
function boatSail(v, dt, I) {
  const T = v.T, fwd = carFwd(v).clone(), rt = carRight(v).clone();
  if (I) { if (I.thr > 0) v.speed += T.acc * (I.boost ? 1.5 : 1) * dt; else if (I.thr < 0) v.speed -= T.acc * dt; }
  v.speed *= Math.max(0, 1 - dt * (I && I.thr ? .1 : .45)); v.speed = clamp(v.speed, -8, T.max * (I && I.boost ? 1.25 : 1));
  const sp = Math.abs(v.speed), steer = I ? I.steer : 0; v.steerV = lerp(v.steerV, steer, Math.min(1, dt * 5));
  const rate = v.steerV * Math.min(1, sp / 4) * 1.2 * Math.sign(v.speed || 1); v.yaw += rate * dt; v.lat += -rate * v.speed * .25 * dt; v.lat *= Math.max(0, 1 - dt * T.grip);
  const nx = v.pos.x + (fwd.x * v.speed + rt.x * v.lat) * dt, nz = v.pos.z + (fwd.z * v.speed + rt.z * v.lat) * dt;
  const P = WORLD.places.pier, inPier = P && nx > P.x0 && nx < P.x1 && Math.abs(nz - (P.z0 + P.z1) / 2) < 6 + T.hw;
  if (nx > WORLD.seaX + 6 && !inPier && Math.abs(nx) < WORLD.half - 4 && Math.abs(nz) < WORLD.half + 400) { v.pos.x = nx; v.pos.z = nz; } else { v.speed *= -.3; v.lat *= -.3; }
  const t = G.t; v.pos.y = -.55 + Math.sin(t * 2.2 + v.pos.x * .1) * .08; v.pitch = lerp(v.pitch || 0, Math.min(.12, sp / 220), Math.min(1, dt * 3)); v.roll = lerp(v.roll || 0, -v.steerV * Math.min(1, sp / 15) * .12, Math.min(1, dt * 3));
  if (sp > 8 && Math.random() < dt * 15) splash(v.pos.clone().addScaledVector(fwd, -T.hl));
}
// helicopter: W/S tilt forward/back, A/D turn, up/down to climb and sink
function heliFly(v, dt, I) {
  const T = v.T, fwd = carFwd(v).clone(), ground = Math.max(floorY(v.pos.x, v.pos.z), roofAt(v.pos.x, v.pos.z, v.pos.y + 1));
  const on = !!I; v.spool = clamp((v.spool || 0) + (on ? dt * .6 : -dt * .4), 0, 1);
  if (I && v.spool > .5) {
    v.vel.addScaledVector(fwd, I.thr * T.acc * dt); v.yaw += I.steer * 1.5 * dt;
    v.vel.y += (I.up - I.down) * 9 * dt;
  }
  v.vel.y -= (v.spool > .5 ? 0 : 9) * dt; v.vel.y *= Math.max(0, 1 - dt * 1.6);
  v.vel.x *= Math.max(0, 1 - dt * .5); v.vel.z *= Math.max(0, 1 - dt * .5);
  const hs = Math.hypot(v.vel.x, v.vel.z); if (hs > T.max) { v.vel.x *= T.max / hs; v.vel.z *= T.max / hs; }
  v.pos.addScaledVector(v.vel, dt); v.pos.y = Math.min(v.pos.y, 260);
  const c = v.pos.clone(); if (colPush(c, 3.5, v.pos.y + .5)) { v.pos.x = c.x; v.pos.z = c.z; v.vel.x *= -.3; v.vel.z *= -.3; carHurt(v, hs * 4); }
  if (v.pos.y <= ground) { if (v.vel.y < -8) carHurt(v, -v.vel.y * 15); v.pos.y = ground; v.vel.y = Math.max(0, v.vel.y); v.vel.x *= .9; v.vel.z *= .9; }
  v.alt = v.pos.y - ground; v.speed = hs;
  v.pitch = lerp(v.pitch || 0, I ? -I.thr * .22 : 0, Math.min(1, dt * 3)); v.roll = lerp(v.roll || 0, I ? -I.steer * .15 : 0, Math.min(1, dt * 3));
}
function carHurt(v, d) {
  if (v.hitPt && d > 14) dent(v, v.hitPt, d); v.hitPt = null;
  if (v.dead || d <= 0) return; v.hp -= d;
  if (v.hp <= 0) { v.dead = true; v.hp = 0; v.speed = 0; burst(v.pos.clone().setY(v.pos.y + 1), 0xff8a1a, 26, 8); burst(v.pos.clone().setY(v.pos.y + 1.5), 0x333333, 18, 3, 2.5);
    v.g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.setHex(0x2b2b2b); o.material.map = null; } }); SFX.crash();
    if (v === HERO.car) { heroExit(true); HERO.c.down = 3; toast('💥 Your ride is wrecked!'); }
    for (const p of PEOPLE) if (p.c.pos.distanceTo(v.pos) < 7) p.c.down = 4; }
}

/* ---------- little effects ---------- */
const FX = [];
function burst(p, col, n, sp, life) { for (let k = 0; k < n; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.25, .25, .25), new THREE.MeshBasicMaterial({ color:col, toneMapped:col !== 0x333333 })); m.position.copy(p); scene.add(m); FX.push({ m, v:new V3(rnd(-1, 1), rnd(.3, 1.4), rnd(-1, 1)).multiplyScalar(sp || 5), t:(life || 1) * rnd(.6, 1) }); } }
function splash(p) { burst(p.setY(-.3), 0xe8fbff, 2, 3, .6); }
function fxTick(dt) { for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; f.t -= dt; f.v.y -= 12 * dt; f.m.position.addScaledVector(f.v, dt); f.m.scale.setScalar(Math.max(.01, f.t)); if (f.t <= 0) { f.m.removeFromParent(); f.m.geometry.dispose(); f.m.material.dispose(); FX.splice(i, 1); } } }

/* ---------- traffic ---------- */
// lanes: cars drive on the right-hand side of each street and turn at junctions
function laneOff(ax, dir) { return ax === "z" ? -dir * 2.2 : dir * 2.2; }
function trafficSpawn(hx, hz) {
  const L = WORLD.lines, ax = Math.random() < .5 ? 'x' : 'z', line = pick(L), dir = Math.random() < .5 ? 1 : -1;
  const along = rnd(WORLD.lo + 10, WORLD.hi - 10), x = ax === 'z' ? line + laneOff('z', dir) : along, z = ax === 'z' ? along : line + laneOff('x', dir);
  const d = Math.hypot(x - hx, z - hz); if (d < 90 || d > 260) return;
  if (CARS.some(c => Math.hypot(c.pos.x - x, c.pos.z - z) < 12)) return;
  const yaw = ax === 'z' ? (dir > 0 ? Math.PI : 0) : (dir > 0 ? -Math.PI / 2 : Math.PI / 2);
  const v = carMake(pick(TRAFFIC), x, z, yaw, { ai:{ ax, line, dir, want:rnd(9, 13), next:null } }); v.driverC = makeChar(pick(PED_SKINS)); v.speed = v.ai.want * .7;
}
function trafficTick(dt) {
  const hx = HERO.pos.x, hz = HERO.pos.z, want = SET.q >= 2 ? 26 : 14;
  if (CARS.filter(c => c.ai).length < want) trafficSpawn(hx, hz);
  for (let i = CARS.length - 1; i >= 0; i--) {
    const v = CARS[i]; if (!v.ai) continue;
    const d = Math.hypot(v.pos.x - hx, v.pos.z - hz); if (d > 330) { carRemove(v); continue; }
    const A = v.ai, f = carFwd(v);
    // slow down for anything ahead (cars, you, people crossing)
    let block = 99;
    const look = (x, z) => { const dx = x - v.pos.x, dz = z - v.pos.z, a = dx * f.x + dz * f.z, s = Math.abs(dx * f.z - dz * f.x); if (a > 0 && a < block && s < 1.9) block = a; };
    for (const o of CARS) if (o !== v) look(o.pos.x, o.pos.z);
    if (!HERO.car) look(hx, hz); for (const p of PEOPLE) if (p.c.down <= 0) look(p.c.pos.x, p.c.pos.z);
    const target = block < 7 ? 0 : block < 16 ? A.want * (block - 7) / 9 : A.want;
    // follow the lane; at a junction maybe turn
    const along = A.ax === 'z' ? v.pos.z : v.pos.x, laneC = A.line + laneOff(A.ax, A.dir);
    const nextJ = WORLD.lines.find(l => (l - along) * A.dir > 2 && (l - along) * A.dir < 4);
    if (nextJ != null && A.lastJ !== nextJ) { A.lastJ = nextJ; const r = Math.random();
      if (r < .3 || nextJ * A.dir > WORLD.hi - 40) { // turn onto the crossing street
        const nd = Math.random() < .5 ? 1 : -1, nax = A.ax === 'z' ? 'x' : 'z', okEnd = !((nax === 'z' ? v.pos.z : v.pos.x) * nd > WORLD.hi - 20);
        if (okEnd || r < .3) { A.ax = nax; A.line = nextJ; A.dir = nd; } }
      if ((A.ax === 'z' ? v.pos.z : v.pos.x) * A.dir > WORLD.hi - 6) A.dir = -A.dir; }
    if (along * A.dir > WORLD.hi - 2) A.dir = -A.dir;
    const yawT = A.ax === 'z' ? (A.dir > 0 ? Math.PI : 0) : (A.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
    const lat = (A.ax === 'z' ? v.pos.x : v.pos.z) - (A.line + laneOff(A.ax, A.dir));
    const steer = clamp(angDiff(yawT, v.yaw) * 2 - lat * .12 * (A.ax === 'z' ? -A.dir : A.dir) * 0, -1, 1);
    v.yaw += angDiff(yawT, v.yaw) * Math.min(1, dt * 3);
    if (A.ax === 'z') v.pos.x = lerp(v.pos.x, A.line + laneOff('z', A.dir), Math.min(1, dt * 2.5)); else v.pos.z = lerp(v.pos.z, A.line + laneOff('x', A.dir), Math.min(1, dt * 2.5));
    v.speed = lerp(v.speed, target, Math.min(1, dt * (target < v.speed ? 4 : 1.2))); carBrakeLights(v, target < v.speed - .4);
    v.pos.x += f.x * v.speed * dt; v.pos.z += f.z * v.speed * dt; v.spin += v.speed * dt / .48;
    if (d < 260) carPose(v);
  }
}
// parked cars along the kerbs, boats at the pier, helicopters on the pads
function parkedInit() {
  for (const v of CARS.slice()) carRemove(v);
  let k = 0;
  for (const B of WORLD.blocks) { if ((k++ % 3) !== 0) continue; const side = k % 4, t = rnd(-18, 18), R = 30.6;   // tight to the kerb, out of the traffic lane
    const [x, z, yaw] = side === 0 ? [B.cx + t, B.cz - R, Math.PI / 2] : side === 1 ? [B.cx + R, B.cz + t, 0] : side === 2 ? [B.cx + t, B.cz + R, -Math.PI / 2] : [B.cx - R, B.cz + t, Math.PI];
    carMake(pick(['sedan', 'hatch', 'suv', 'sports', 'taxi', 'bike']), x, z, yaw); }
  for (const p of WORLD.places.boats || []) carMake('boat', p.x, p.z, Math.PI / 2);
  const P = WORLD.places.pier; if (P) carMake('heli', P.pad.x, P.pad.z, Math.PI / 2);
  const H = WORLD.places.hideout; if (H) { carMake('sports', H.x + 8, H.z + 2, Math.PI / 2); carMake('bike', H.x - 8, H.z + 2, Math.PI / 2); }
  // a helicopter on a downtown roof
  const tall = WORLD.blocks.filter(B => B.type === 'down').flatMap(B => B.blds).sort((a, b) => a.h - b.h)[0];
  if (tall) { const h = carMake('heli', tall.x, tall.z, 0); h.pos.y = tall.h; }
}

/* ---------- getting in and out ---------- */
function nearCar() { let best = null, bd = 4.2; for (const v of CARS) { if (v.dead || v.cop && v.copCrew) continue; const d = Math.hypot(v.pos.x - HERO.pos.x, v.pos.z - HERO.pos.z) - v.T.hw * .5; if (d < bd && Math.abs(v.pos.y - HERO.pos.y) < 3 + (v.T.heli ? 2 : 0)) { bd = d; best = v; } } return best; }
function heroEnter(v) {
  if (v.ai) { // carjacking: the driver jumps out and runs off
    if (v.driverC) { const p = { B:WORLD.blocks[0], c:v.driverC, side:0, dir:1, flee:12, speed:1.6, t:0 }; p.c.pos.copy(v.pos).addScaledVector(carRight(v), -2.2); p.c.pos.y = floorY(p.c.pos.x, p.c.pos.z); p.fx = v.pos.x; p.fz = v.pos.z; PEOPLE.push(p); v.driverC = null; }
    v.ai = null; if (typeof crimeSeen === 'function') crimeSeen(1, v.pos, 'stole a car'); }
  else if (!v.owned && !v.T.boat && !v.T.heli && typeof crimeSeen === 'function') crimeSeen(1, v.pos, 'broke into a car', true);
  if (v.cop && typeof crimeSeen === 'function') crimeSeen(2, v.pos, 'stole a police car');
  v.driver = 'hero'; v.owned = true; HERO.car = v; HERO.c.root.visible = false; PLAYER.aimT = 0; v.siren = false;
  CAM.yaw = v.yaw + Math.PI; SFX.door();
}
function heroExit(quiet) {
  const v = HERO.car; if (!v) return; v.driver = null; HERO.car = null; HERO.c.root.visible = true;
  const rt = carRight(v).clone(); let p = v.pos.clone().addScaledVector(rt, -(v.T.hw + 1.1));
  if (v.T.heli) p = v.pos.clone().addScaledVector(rt, -(3)); if (v.T.boat) { const P = WORLD.places.pier; p = P ? new V3(clamp(v.pos.x, P.x0 + 2, P.x1 - 2), .4, (P.z0 + P.z1) / 2) : p; }
  p.y = Math.max(floorY(p.x, p.z), v.T.heli ? v.pos.y : 0); colPush(p, .45, p.y + .5); HERO.pos.copy(p); PLAYER.vel.set(0, 0, 0);
  if (!quiet) SFX.door(); engine(false, 0);
}
