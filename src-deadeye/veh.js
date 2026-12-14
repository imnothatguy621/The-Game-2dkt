/* ================= drivable vehicles (Battle Royale). First: the SUV, a Kenney Car Kit model (CC0).
   4 seats, fuel, boost, handbrake drifts, smashes through builds, rams players, explodes at 0 HP.
   Keys: E get in/out · W/S gas/brake/reverse · A/D steer · Space handbrake · Shift boost · X switch seat ================= */
const VTYPES = {
  // n name · m model · sc scale · max/boostMax top speeds (m/s) · acc · rev reverse · grip · off speed off-road · half [half width, half length] (model units) · h height · ram damage per m/s · drop how low you sit
  suv:{ n:'SUV', m:'c-suv', sc:1.65, hp:1000, max:27, boostMax:36, acc:11, rev:9, grip:7, off:.92, half:[.72, 1.25], h:1.1, ram:3.2, drop:1, skip:'wheel-back',
    seats:[[.3, .5, .18], [-.3, .5, .18], [.3, .5, -.48], [-.3, .5, -.48]] },
  sports:{ n:'Whiplash', m:'c-sedan-sports', sc:1.6, hp:700, max:36, boostMax:47, acc:15, rev:10, grip:9, off:.55, half:[.65, 1.27], h:1.0, ram:2.6, drop:1.05,
    seats:[[.3, .42, -.05], [-.3, .42, -.05]] },
  bike:{ n:'Dirt Bike', m:'m-bike', sc:.58, hp:350, max:31, boostMax:40, acc:14, rev:6, grip:6, off:.97, half:[.47, 1.9], h:1.3, ram:1.8, drop:.42, bike:true,
    seats:[[0, 1.05, -.25], [0, 1.1, -1.05]] },
  // the parked town cars (Kenney Car Kit, CC0): every one can be driven
  p0:{ n:'Sedan', m:'c-sedan', sc:1.5, hp:800, max:30, boostMax:39, acc:12, rev:9, grip:8, off:.7, half:[.65, 1.3], h:1.05, ram:2.8, drop:1,
    seats:[[.3, .45, -.05], [-.3, .45, -.05], [.3, .45, -.6], [-.3, .45, -.6]] },
  p1:{ n:'Taxi', m:'c-taxi', sc:1.5, hp:800, max:30, boostMax:39, acc:12, rev:9, grip:8, off:.7, half:[.65, 1.3], h:1.1, ram:2.8, drop:1,
    seats:[[.3, .45, -.05], [-.3, .45, -.05], [.3, .45, -.6], [-.3, .45, -.6]] },
  p2:{ n:'Hot Hatch', m:'c-hatchback-sports', sc:1.5, hp:650, max:35, boostMax:45, acc:15, rev:10, grip:9, off:.6, half:[.65, 1.2], h:1.0, ram:2.5, drop:1,
    seats:[[.3, .42, -.05], [-.3, .42, -.05]] },
  p3:{ n:'Police Car', m:'c-police', sc:1.5, hp:950, max:34, boostMax:44, acc:14, rev:10, grip:9, off:.75, half:[.65, 1.3], h:1.1, ram:3, drop:1,
    seats:[[.3, .45, -.05], [-.3, .45, -.05], [.3, .45, -.6], [-.3, .45, -.6]] },
  p4:{ n:'Van', m:'c-van', sc:1.5, hp:1200, max:25, boostMax:32, acc:9, rev:8, grip:7, off:.85, half:[.7, 1.35], h:1.35, ram:3.6, drop:1,
    seats:[[.3, .6, .3], [-.3, .6, .3], [.3, .6, -.5], [-.3, .6, -.5]] },
  boat:{ n:'Speedboat', m:'w-boat-speed-a', sc:1.5, hp:800, max:24, boostMax:32, acc:10, rev:6, grip:2.2, off:1, half:[.89, 1.69], h:1.1, ram:2.4, drop:.75, boat:true,
    seats:[[.32, .55, .05], [-.32, .55, .05], [0, .55, -.9]] },
};
const VEH = { list:[], dyn:[], selfQ:false, t:0, near:null, use:false, seat:false, tin:{ gas:0, brake:0, left:0, right:0, boost:0, hb:0 }, sendT:0 };
const _vF = new V3(), _vR = new V3();
function vehFwd(v) { return _vF.set(-Math.sin(v.yaw), 0, -Math.cos(v.yaw)); }
function vehRight(v) { return _vR.set(Math.cos(v.yaw), 0, -Math.sin(v.yaw)); }

/* ---------- making and clearing ---------- */
// the water surface here, or null on land (boats only go where the river is deep enough)
function vehWaterY(x, z) { if (BR.river && brRiverD(x, z) < 14 && (WORLD.hills ? terrainH(x, z) : 0) < -1.05) return -.9; return null; }
function vehMake(type, x, z, yaw) {
  const T = VTYPES[type], v = { id:VEH.list.length, type, T, pos:new V3(x, T.boat ? -1 : WORLD.hills ? terrainH(x, z) : 0, z), trick:0, flip:0, airT:0, yaw, speed:0, lat:0, vy:0, pitch:0, roll:0, hp:T.hp, fuel:100, boost:100, boostCd:0,
    seats:T.seats.map(() => null), g:null, wheels:[], solid:null, dead:false, burnT:0, ramCd:new Map(), lastBy:null, steerV:0, spin:0 };
  v.solid = { t:'box', x0:0, x1:0, y0:0, y1:0, z0:0, z1:0, veh:v, harv:'metal' }; VEH.dyn.push(v.solid);
  VEH.list.push(v); vehSolid(v); return v;
}
function vehMesh(v) {
  const src = ASSETS.props && ASSETS.props[v.T.m]; let g;
  if (src) { g = src.clone(true); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(v.T.sc); }
  else { g = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 2.5), new THREE.MeshStandardMaterial({ color:0x3b82f6 })); g.scale.setScalar(v.T.sc); }
  const outer = new THREE.Group(); outer.add(g); scene.add(outer); v.g = outer; v.body = g; v.wheels = [];
  g.traverse(o => { if (/^wheel/.test(o.name) && o.name !== v.T.skip) v.wheels.push({ o, front:/front/.test(o.name) }); if (o.isMesh) o.castShadow = SET.shadows; });
  vehPose(v);
}
function vehClear() { for (const v of VEH.list) if (v.g) { v.g.removeFromParent(); } VEH.list = []; VEH.dyn.length = 0; VEH.near = null; if (ME.veh) ME.veh = null; document.body.classList.remove('driving', 'riding'); vehHud(); }
// the box other things bump into (a bit smaller than the turned car so corners don't snag)
function vehSolid(v) {
  const s = v.solid, T = v.T, hw = T.half[0] * T.sc, hl = T.half[1] * T.sc, c = Math.abs(Math.cos(v.yaw)), sn = Math.abs(Math.sin(v.yaw));
  const ex = (hw * c + hl * sn) * .86, ez = (hw * sn + hl * c) * .86;
  s.x0 = v.pos.x - ex; s.x1 = v.pos.x + ex; s.z0 = v.pos.z - ez; s.z1 = v.pos.z + ez; s.y0 = v.pos.y + .25; s.y1 = v.pos.y + T.h * T.sc * .92;
  s.off = v.dead && v.burnT > 8; s.mine = !!(ME.veh && ME.veh.v === v);
}
function vehPose(v) {
  if (!v.g) return; v.g.position.copy(v.pos); v.g.rotation.set(0, 0, 0); v.g.rotateY(v.yaw + Math.PI + v.trick); v.g.rotateX(-v.pitch - v.flip); v.g.rotateZ(-v.roll + (v.T.bike ? v.steerV * Math.min(1, Math.abs(v.speed) / 14) * .45 : 0));
  for (const w of v.wheels) { w.o.rotation.x = v.spin; if (w.front) w.o.rotation.y = v.steerV * .45; }
}

/* ---------- the island gets parking spots; each match fills them ---------- */
{
  const _el = brExtrasLate;
  brExtrasLate = function (H) {
    _el(H); BR.vehSpots = BR.vehSpots || [];
    const towns = BR.pois.filter(p => !p.lm);
    for (const t of towns) {
      for (let k = 0; k < 12; k++) { const a = xr() * 6.283, r = (t.big ? 40 : 28) + xr() * 10, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r;
        if (brRiverD(x, z) < 22 || !brFree(x - 3, x + 3, z - 3, z + 3)) continue; const q = xr(); BR.vehSpots.push([x, z, a + Math.PI / 2, q < .45 ? 'suv' : q < .8 ? 'sports' : 'bike']); break; }
    }
    // a few on the roads between towns
    const R = BR.roads || []; for (let i = 0; i < R.length; i += 3) { const [ax, az, bx2, bz] = R[i], L = Math.hypot(bx2 - ax, bz - az); if (L < 200) continue;
      const q = L * (.35 + xr() * .3), dx = (bx2 - ax) / L, dz = (bz - az) / L, x = ax + dx * q + dz * 4.5, z = az + dz * q - dx * 4.5;
      if (brRiverD(x, z) > 24 && brFree(x - 3, x + 3, z - 3, z + 3)) BR.vehSpots.push([x, z, Math.atan2(-dx, -dz), xr() < .6 ? 'sports' : 'bike']); }
    // speedboats on the river, away from the bridges
    if (BR.river) { const P = BR.river.pts; for (let i = 4; i < P.length - 4; i += 7) { const [x, z] = P[i], [x2, z2] = P[i + 1];
      if ((BR.bridges || []).some(b => Math.hypot(b[0] - x, b[1] - z) < 40)) continue; BR.vehSpots.push([x, z, Math.atan2(-(x2 - x), -(z2 - z)), 'boat']); } }
  };
  const _sm = startMatch;
  startMatch = function () {
    vehClear(); const r = _sm.apply(this, arguments);
    if (G.rules.br && BR.vehSpots) for (const [x, z, a, t] of BR.vehSpots) vehMake(t || 'suv', x, z, a);
    return r;
  };
  const _em = endMatch; endMatch = function () { if (ME.veh) vehExit(true); return _em.apply(this, arguments); };
}
// vehicles are solid: walls of cars for bullets, players and bots
{
  const _sn = solidsNear;
  solidsNear = function (x, z) {
    const r = _sn(x, z); if (!VEH.dyn.length) return r; let out = null;
    for (const s of VEH.dyn) { if (s.off || (s.mine && VEH.selfQ)) continue; if (x > s.x0 - 8 && x < s.x1 + 8 && z > s.z0 - 8 && z < s.z1 + 8) (out || (out = r.slice())).push(s); }
    return out || r;
  };
  const _sa = solidsAlong;
  solidsAlong = function (o, dir, maxD) {
    const r = _sa(o, dir, maxD); if (!VEH.dyn.length) return r; let extra = null;
    for (const s of VEH.dyn) { if (s.off || (s.mine && VEH.selfQ)) continue; const cx = (s.x0 + s.x1) / 2 - o.x, cz = (s.z0 + s.z1) / 2 - o.z, t = clamp(cx * dir.x + cz * dir.z, 0, maxD);
      if (Math.hypot(cx - dir.x * t, cz - dir.z * t) < 5) (extra || (extra = [])).push(s); }
    if (!extra) return r; if (r instanceof Set) { for (const s of extra) r.add(s); return r; } return r.concat(extra);
  };
}

/* ---------- getting in and out ---------- */
function vehNearest() { let best = null, bd = 3.6; for (const v of VEH.list) { if (v.dead) continue; const d = Math.hypot(v.pos.x - ME.pos.x, v.pos.z - ME.pos.z); if (d < bd && Math.abs(v.pos.y - ME.pos.y) < 2.5) { bd = d; best = v; } } return best; }
function vehEnter(v, seat) {
  if (seat == null) seat = v.seats.findIndex(s => !s); if (seat < 0) { HUD.pop('This ' + v.T.n + ' is full', ''); return; }
  v.seats[seat] = 'me'; ME.veh = { v, seat }; ME.vel.set(0, 0, 0); ME.slide = 0; IN.fire = false; WEAP.scope = 0;
  if (typeof BR !== 'undefined') BR.buildOn = false;
  if (seat === 0) ME.yaw = v.yaw;
  sfx('click', .7); vehSeatMsg(v, seat, true); vehMode(); HUD.pop(seat === 0 ? '🚙 Driving' : '🚙 Passenger', seat === 0 ? 'E to get out' : 'shoot from the window');
}
function vehExit(quiet) {
  const R = ME.veh; if (!R) return; const v = R.v; v.seats[R.seat] = null; ME.veh = null; vehSeatMsg(v, R.seat, false);
  // step out beside the car (the other side if this one is blocked)
  const rt = vehRight(v).clone(), w = v.T.half[0] * v.T.sc + 1.1;
  for (const sd of [R.seat % 2 ? -1 : 1, R.seat % 2 ? 1 : -1, 0]) {
    const p = sd ? v.pos.clone().addScaledVector(rt, sd * w) : v.pos.clone().setY(v.pos.y + v.T.h * v.T.sc + .1);
    p.y = sd ? Math.max(floorAt(p.x, p.z, v.pos.y + 1.5), v.pos.y) : p.y; const q = p.clone(); pushOut(q, MOVE.hgt, MOVE.r, 0);
    if (q.distanceTo(p) < .3 || !sd) { ME.pos.copy(q); break; }
  }
  ME.vel.set(v.speed * vehFwd(v).x * .5, 2, v.speed * vehFwd(v).z * .5); ME.onGround = false; vehSolid(v);
  if (!quiet) sfx('click', .5); vehMode();
}
function vehSwitch() { const R = ME.veh; if (!R) return; const v = R.v, n = v.seats.length; for (let k = 1; k < n; k++) { const s = (R.seat + k) % n; if (!v.seats[s]) { v.seats[R.seat] = null; vehSeatMsg(v, R.seat, false); v.seats[s] = 'me'; R.seat = s; vehSeatMsg(v, s, true); vehMode(); HUD.pop(s === 0 ? '🚙 Driving' : '🚙 Seat ' + (s + 1), ''); return; } } HUD.pop('No free seat', ''); }
function vehMode() { const R = ME.veh; document.body.classList.toggle('driving', !!(R && R.seat === 0)); document.body.classList.toggle('riding', !!(R && R.seat > 0)); vehHud(); }
function vehSeatPos(v, seat, out) {
  const s = v.T.seats[seat], k = v.T.sc, f = vehFwd(v), r = vehRight(v);
  // model space: +z is the car's front, +x its left; the car's front faces our forward
  return (out || new V3()).copy(v.pos).addScaledVector(f, s[2] * k).addScaledVector(r, -s[0] * k).setY(v.pos.y + s[1] * k - v.T.drop);   // sitting: only your upper body shows in the windows
}

/* ---------- driving ---------- */
function vehInput() {
  const K = IN.keys, t = VEH.tin;
  let gas = (K.KeyW || K.ArrowUp || t.gas) ? 1 : 0, brake = (K.KeyS || K.ArrowDown || t.brake) ? 1 : 0, steer = ((K.KeyA || K.ArrowLeft || t.left) ? 1 : 0) - ((K.KeyD || K.ArrowRight || t.right) ? 1 : 0);
  if (IN.tstick) { if (IN.tz < -.3) gas = 1; if (IN.tz > .3) brake = 1; if (Math.abs(IN.tx) > .25) steer = -Math.sign(IN.tx); }
  return { thr:gas - brake, steer, hb:!!(K.Space || t.hb), boost:!!(K.ShiftLeft || K.ShiftRight || t.boost) };
}
function vehPhys(v, dt, I) {
  const T = v.T, fwd = vehFwd(v), rt = vehRight(v);
  const onRoad = (BR.roads || []).some(([ax, az, bx2, bz]) => { const dx = bx2 - ax, dz = bz - az, L2 = dx * dx + dz * dz, t = clamp(((v.pos.x - ax) * dx + (v.pos.z - az) * dz) / L2, 0, 1); return Math.hypot(v.pos.x - ax - dx * t, v.pos.z - az - dz * t) < 4; });
  const wet = v.pos.y < -.7 && !T.boat, grounded = v.ground;
  // boost: drains while held, refills after a short rest
  const boosting = I && I.boost && v.boost > 0 && I.thr > 0 && v.fuel > 0;
  if (boosting) { v.boost = Math.max(0, v.boost - 28 * dt); v.boostCd = 1.2; } else if ((v.boostCd -= dt) <= 0) v.boost = Math.min(100, v.boost + 14 * dt);
  let max = (boosting ? T.boostMax : T.max) * (onRoad ? 1 : T.off) * (wet ? .3 : 1);
  if (grounded && I) {
    if (I.thr > 0 && v.fuel > 0) v.speed += (v.speed < 0 ? T.acc * 2.2 : T.acc * (boosting ? 1.8 : 1)) * dt;
    else if (I.thr < 0) v.speed -= (v.speed > .5 ? T.acc * 2.4 : T.acc * .8) * dt;
    if (I.thr && v.fuel > 0) v.fuel = Math.max(0, v.fuel - dt * (boosting ? .9 : .42));
    if (v.fuel <= 0 && I.thr > 0 && !(VEH.fuelWarn > performance.now())) { VEH.fuelWarn = performance.now() + 3000; HUD.pop('⛽ Out of fuel', 'find a red gas can'); }
  }
  if (grounded) {
    if (!I || !I.thr) v.speed *= Math.max(0, 1 - dt * (I && I.hb ? 1.6 : .55));
    if (I && I.hb) v.speed *= Math.max(0, 1 - dt * .5);
    v.speed = clamp(v.speed, -T.rev, max + (v.speed > max ? Math.max(0, v.speed - max) * .9 : 0)); if (v.speed > max) v.speed = Math.max(max, v.speed - 12 * dt);
    // steering: sharper slow, gentler fast; the handbrake swings the back out into a drift
    const sp = Math.abs(v.speed), steer = I ? I.steer : 0; v.steerV = lerp(v.steerV, steer, Math.min(1, dt * 8));
    const rate = v.steerV * Math.min(1, sp / 5) * (1.7 - Math.min(.9, sp / 40)) * (I && I.hb ? 1.6 : 1) * Math.sign(v.speed || 1);
    v.yaw += rate * dt;
    if (I && I.hb && sp > 8) v.lat += -rate * v.speed * .35 * dt;
    v.lat *= Math.max(0, 1 - dt * (I && I.hb ? 1.4 : T.grip));
  }
  if (T.boat) return vehBoat(v, dt, I, fwd, rt);
  // move, then bump into things
  const vx = fwd.x * v.speed + rt.x * v.lat, vz = fwd.z * v.speed + rt.z * v.lat;
  const before = v.pos.clone(); v.pos.x += vx * dt; v.pos.z += vz * dt;
  v.solid.off = true;   // don't collide with yourself
  let hit = false;
  const hl = T.half[1] * T.sc * .72, rr = T.half[0] * T.sc * .95;
  for (const k of [1, -1]) { const c = v.pos.clone().addScaledVector(fwd, k * hl), c0 = c.clone(); c.y = v.pos.y + .35; const cy = c.y; pushOut(c, 1.2, rr, .7); c.y = cy; const dx = c.x - c0.x, dz = c.z - c0.z; if (Math.hypot(dx, dz) > .01) { v.pos.x += dx; v.pos.z += dz; hit = true; } }
  // smash through player builds in front
  if (Math.abs(v.speed) > 6 && typeof brRemovePiece === 'function') { const o = v.pos.clone().setY(v.pos.y + 1), d = Math.sign(v.speed); const h = rayWorld(o, fwd.clone().multiplyScalar(d), hl / .72 + 1.2); if (h && h.s && h.s.piece) { brRemovePiece(h.s.piece); v.speed *= .75; sfxAt('land', o, .8); hit = false; } }
  if (hit) { const imp = Math.abs(v.speed); if (imp > 9) { vehHurt(v, (imp - 8) * 12, null); CAMK.shake = Math.max(CAMK.shake || 0, .25); sfxAt('land', v.pos, 1); } v.speed *= -.25; v.lat *= .3; }
  // ground under the four wheels: height, nose up/down and lean
  const fl = (a, b) => { const p = v.pos.clone().addScaledVector(fwd, a).addScaledVector(rt, b); return floorAt(p.x, p.z, v.pos.y + 1.2, .2); };
  const hf = Math.max(fl(hl, rr * .7), fl(hl, -rr * .7)), hb = Math.max(fl(-hl, rr * .7), fl(-hl, -rr * .7)), hlft = Math.max(fl(hl, -rr * .7), fl(-hl, -rr * .7)), hrgt = Math.max(fl(hl, rr * .7), fl(-hl, rr * .7));
  const gy = Math.max((hf + hb) / 2, Math.min(hf, hb)), tp = Math.atan2(hf - hb, hl * 2), tr = Math.atan2(hrgt - hlft, rr * 1.4);
  if (v.pos.y > gy + .08 || v.vy > 0) { v.vy -= 24 * dt; v.pos.y += v.vy * dt; v.ground = false; v.airT += dt;
    // dirt bike tricks: steer to spin, gas/brake to flip
    if (T.bike && I && v.airT > .15) { v.trick += I.steer * 7.5 * dt; v.flip += I.thr * 6 * dt; }
    if (v.pos.y <= gy) { if (v.vy < -14) { vehHurt(v, (-v.vy - 13) * 10, null); sfxAt('land', v.pos, 1); } v.pos.y = gy; v.vy = 0; v.ground = true; vehLand(v); } }
  else { // driving off a slope or ramp throws you a little
    const was = v.ground; v.pos.y = gy; v.ground = true; v.vy = 0; if (was === false) vehLand(v);}
  v.solid.off = false;   // (kept off while finding the ground, or a car would drive up onto its own roof)
  if (v.ground) { v.pitch = lerp(v.pitch, tp, Math.min(1, dt * 10)); v.roll = lerp(v.roll, tr, Math.min(1, dt * 10)); }
  else { v.pitch = lerp(v.pitch, v.vy * -.02, dt * 2); }
  // launched off a ramp or hill crest
  if (v.ground && v.speed > 14 && tp < v.lastTp - .12) { v.vy = Math.min(9, v.speed * .3 * (v.lastTp - tp) * 4); v.ground = false; }
  v.lastTp = tp;
  v.spin += v.speed * dt / (.3 * T.sc);
  if (v.pos.y < -40) vehHurt(v, 9999, null);
}

// landing a trick: clean = boost refill and a cheer, crooked = a crash
function vehLand(v) {
  const wrap = a => { a = a % 6.2832; if (a > Math.PI) a -= 6.2832; if (a < -Math.PI) a += 6.2832; return a; };
  const spun = Math.abs(v.trick) + Math.abs(v.flip), off = Math.abs(wrap(v.trick)) + Math.abs(wrap(v.flip)), mine = ME.veh && ME.veh.v === v;
  if (spun > 2.6 && off < .8) { const n = Math.round(spun / 6.2832 * 360 / 90) * 90; v.boost = 100; if (mine) { HUD.pop('🏍 TRICK! ' + (n >= 180 ? n + '°' : 'nice'), '+boost'); sfx('medal', .5); } }
  else if (off > .8) { vehHurt(v, 90, null); v.speed *= .3; if (mine) HUD.pop('💥 Crashed the landing', ''); }
  v.trick = 0; v.flip = 0; v.airT = 0;
}
// boats: float on the river, slide in the turns, stop at the banks
function vehBoat(v, dt, I, fwd, rt) {
  const T = v.T, vx = fwd.x * v.speed + rt.x * v.lat, vz = fwd.z * v.speed + rt.z * v.lat, nx = v.pos.x + vx * dt, nz = v.pos.z + vz * dt;
  const w = vehWaterY(nx, nz);
  if (w == null) { if (Math.abs(v.speed) > 6 && ME.veh && ME.veh.v === v) HUD.pop('🏝 Too shallow', 'boats stay on the river'); v.speed *= -.2; v.lat *= -.2; }
  else { v.pos.x = nx; v.pos.z = nz; }
  v.solid.off = true; const c = v.pos.clone().setY(v.pos.y + .3), c0 = c.clone(); pushOut(c, .45, T.half[0] * T.sc * .9, .1); v.solid.off = false;
  if (Math.hypot(c.x - c0.x, c.z - c0.z) > .01) { v.pos.x = c.x; v.pos.z = c.z; v.speed *= .5; }
  const t = performance.now() / 1000, sp = Math.abs(v.speed);
  v.pos.y = (w == null ? v.pos.y : w) - .12 + Math.sin(t * 2.2 + v.id) * .05; v.ground = true; v.vy = 0;
  v.pitch = lerp(v.pitch, Math.min(.12, sp / 220), Math.min(1, dt * 4)); v.roll = lerp(v.roll, -v.steerV * Math.min(1, sp / 15) * .12, Math.min(1, dt * 4));
  if (sp > 8 && v.g && Math.random() < dt * 20) burst(v.pos.clone().addScaledVector(fwd, -T.half[1] * T.sc).setY(-.85), 0xdff6ff, 2, 3, .4, .7);
  v.spin = 0;
}
/* ---------- damage, ramming, explosions ---------- */
function vehHurt(v, dmg, by) {
  if (v.dead || dmg <= 0) return; v.hp -= dmg; if (by) v.lastBy = by;
  if (ME.veh && ME.veh.v === v) vehHud();
  if (v.hp <= 0) vehBoom(v);
}
function vehBoom(v) {
  v.dead = true; v.hp = 0; v.speed = 0; const p = v.pos.clone().setY(v.pos.y + 1);
  const owner = v.lastBy || (v.seats[0] === 'me' ? 'me' : null);
  if (ME.veh && ME.veh.v === v) vehExit(true);
  explode(p, owner || 'me', { id:'rpg', proj:{ splash:{ r:8, dmg:110, kb:16, self:1 } } }, M.authority || owner === 'me');
  burst(p, 0xff7a1a, 30, 9, .6, 2); burst(p, 0x333333, 20, 4, 1.2, 3);
  if (v.body) v.body.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.setHex(0x2a2a2a); o.material.map = null; } });
  v.burnT = 0;
}
function vehRam(v, dt) {
  const sp = Math.abs(v.speed); if (sp < 7) return; const now = performance.now(), driver = v.seats[0] === 'me' ? 'me' : null;
  for (const e of M.ents.values()) {
    if (!e.alive || e === ME || e.inBus || e.sky) continue; if (Math.abs(e.pos.y - v.pos.y) > 2.2) continue;
    const d = Math.hypot(e.pos.x - v.pos.x, e.pos.z - v.pos.z); if (d > v.T.half[1] * v.T.sc * .9) continue;
    if ((v.ramCd.get(e.id) || 0) > now) continue; v.ramCd.set(e.id, now + 700);
    const f = vehFwd(v), dmg = Math.round(sp * v.T.ram);
    if (driver) M.damage('me', e.id, dmg, { head:false, w:'axe', dist:1, fx:{ kb:[r2(f.x * sp * .8), 7, r2(f.z * sp * .8)] } });
    v.speed *= .85; sfxAt('hit', e.pos, .9); CAMK.shake = Math.max(CAMK.shake || 0, .15);
  }
}
{
  // bullets and rockets that hit a vehicle damage it
  const _fs = fireShot;
  fireShot = function (owner, w, org, dir, mz, spread, power) {
    const mine = owner === 'me'; if (mine) VEH.selfQ = true;
    try { if (VEH.list.length && !w.proj && w.fire !== 'melee') { const h = rayWorld(org, dir, 300); if (h && h.s && h.s.veh) { const v = h.s.veh, d = (w.body || 20) * (w.pellets ? Math.min(6, w.pellets) * .5 : 1); vehHurt(v, d, owner); if (mine) { vehDmgMsg(v, d); sfx('hit', .35); } } } } catch (e) {}
    const r = _fs.apply(this, arguments); VEH.selfQ = false; return r;
  };
  const _ex = explode;
  explode = function (pos, owner, w, mine) {
    const r = _ex.apply(this, arguments);
    if (w && w.proj && w.proj.splash && !w.vehBoom) for (const v of VEH.list) { if (v.dead) continue; const d = v.pos.distanceTo(pos); if (d < w.proj.splash.r + 1.5) { const dmg = w.proj.splash.dmg * 2.2 * (1 - d / (w.proj.splash.r + 1.5)); vehHurt(v, dmg, owner); if (owner === 'me') vehDmgMsg(v, dmg); } }
    return r;
  };
  // pickaxe hits dent vehicles and give metal
  const _lt = brLiveTick;
  brLiveTick = function (dt) { _lt(dt); vehTick(dt); };
}

/* ---------- every frame ---------- */
const _vSeat = new V3();
function vehTick(dt) {
  if (!VEH.list.length) return;
  const R = ME.veh, cx = camera.position.x, cz = camera.position.z;
  for (const v of VEH.list) {
    const d = Math.hypot(v.pos.x - cx, v.pos.z - cz);
    if (!v.g && d < 260) vehMesh(v); else if (v.g && d > 320) { v.g.removeFromParent(); v.g = null; }
    if (v.dead) { v.burnT += dt; if (v.g && v.burnT < 8 && Math.random() < dt * 12) burst(v.pos.clone().setY(v.pos.y + 1.4), Math.random() < .5 ? 0xff8a1a : 0x444444, 2, 2, .8, 1.5); if (v.burnT > 10 && v.g) { v.g.removeFromParent(); v.g = null; } vehSolid(v); continue; }
    const driving = R && R.v === v && R.seat === 0, remote = v.remoteT && performance.now() - v.remoteT < 600;
    if (driving) { vehPhys(v, dt, vehInput()); vehRam(v, dt); }
    else if (remote) { v.pos.lerp(v.tgt, Math.min(1, dt * 12)); v.yaw += angDiff(v.tgtYaw, v.yaw) * Math.min(1, dt * 12); v.speed = v.tgtS; v.spin += v.speed * dt / (.3 * v.T.sc); }
    else if (!v.botDriver && (Math.abs(v.speed) > .2 || !v.ground)) vehPhys(v, dt, null);   // (bot drivers run their own physics in brbots.js)
    vehSolid(v); if (v.g) vehPose(v);
  }
  // the driver tells everyone where the car is
  if (R && R.seat === 0 && G.online && (VEH.sendT -= dt) <= 0) { VEH.sendT = .1; const v = R.v; NET.send({ t:'vst', i:v.id, p:[r2(v.pos.x), r2(v.pos.y), r2(v.pos.z)], y:r2(v.yaw), s:r2(v.speed) }); }
  // near a car on foot: a prompt
  VEH.near = !R && ME.alive && !ME.sky && !ME.inBus ? vehNearest() : null;
  const pb = $('vehPrompt'); if (pb) { pb.hidden = !VEH.near && !R; pb.innerHTML = R ? '🚪 Get out' + (TOUCH ? '' : ' <small>(E)</small>') : VEH.near ? `🚙 ${VEH.near.seats[0] ? 'Ride in' : 'Drive'} the ${VEH.near.T.n}` + (TOUCH ? '' : ' <small>(E)</small>') : ''; }
  if (VEH.use) { VEH.use = false; if (R) vehExit(); else if (VEH.near) vehEnter(VEH.near); }
  if (VEH.seat) { VEH.seat = false; vehSwitch(); }
  if (R && (R.v.dead || !ME.alive)) vehExit(true);
  if (R && (VEH.hudT = (VEH.hudT || 0) - dt) <= 0) { VEH.hudT = .1; vehHud(); }
}
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; return d; }
{
  // seated: you ride along; the driver can't shoot, passengers can
  const _mp = movePlayer;
  movePlayer = function (dt, pad) {
    const R = ME.veh; if (!R) return _mp(dt, pad);
    const v = R.v; vehSeatPos(v, R.seat, ME.pos); const f = vehFwd(v); ME.vel.set(f.x * v.speed, v.vy, f.z * v.speed); ME.onGround = true; ME.slide = 0; ME.eyeCur = lerp(ME.eyeCur, 1.6, .2); IN.jumpPress = false;
  };
  const _wt = weaponTick;
  weaponTick = function (dt) { if (ME.veh && ME.veh.seat === 0) { IN.fire = false; IN.firePress = false; IN.aim = false; IN.meleePress = false; IN.utilPress = false; return; } return _wt(dt); };
  // the camera follows the car from behind (look around with the mouse or by dragging)
  const _cu = cameraUpdate;
  cameraUpdate = function (dt) {
    _cu(dt); const R = ME.veh; if (!R || !ME.alive) return;
    if (R.seat > 0 && !TP.on) { // passengers lean out of the window
      const out = vehRight(R.v).clone().multiplyScalar(R.seat % 2 ? -.55 : .55); camera.position.add(out); return; }
    const v = R.v, c = v.pos.clone().setY(v.pos.y + v.T.h * v.T.sc + .9);
    const fw = new V3(-Math.sin(ME.yaw) * Math.cos(ME.pitch), Math.sin(ME.pitch), -Math.cos(ME.yaw) * Math.cos(ME.pitch));
    const want = c.clone().addScaledVector(fw, -9).add(new V3(0, 1.7, 0)), dir = want.clone().sub(c), L = dir.length(); dir.divideScalar(L);
    VEH.selfQ = true; const h = rayWorld(c, dir, L); VEH.selfQ = false;
    camera.position.copy(c).addScaledVector(dir, h ? Math.max(1.5, h.d - .3) : L);
    // while driving, the view drifts back behind the car
    if (R.seat === 0 && Math.abs(v.speed) > 3 && !IN.locked && !TOUCH) ME.yaw += angDiff(v.yaw, ME.yaw) * Math.min(1, dt * 2);
    if (R.seat === 0 && Math.abs(v.speed) > 3 && TOUCH && !(IN.lookT > performance.now())) ME.yaw += angDiff(v.yaw, ME.yaw) * Math.min(1, dt * 2.5);
  };
  // your own model sits in the seat in third person
  const _ta = tpActive; tpActive = function () { return _ta() || (!!ME.veh && G.state === 'play' && ME.alive && (ME.veh.seat === 0 || TP.on)); };
}

/* ---------- keys and touch buttons ---------- */
addEventListener('keydown', e => {
  if (e.repeat || G.state !== 'play' || !G.rules.br) return;
  if (e.code === 'KeyE' && (ME.veh || vehNearest())) { VEH.use = true; IN.brPick = false; }
  if (e.code === 'KeyX' && ME.veh) VEH.seat = true;
});
addEventListener('keyup', e => { if (e.code === 'KeyE' && VEH.use) IN.brPick = false; });
function vehButtons() {
  if ($('vehPad')) return;
  const hud = $('hud') || document.body;
  const p = document.createElement('button'); p.id = 'vehPrompt'; p.type = 'button'; p.hidden = true; p.addEventListener('click', e => { e.stopPropagation(); VEH.use = true; }); hud.appendChild(p);
  const h = document.createElement('div'); h.id = 'vehHud'; h.hidden = true; hud.appendChild(h);
  const pad = document.createElement('div'); pad.id = 'vehPad';
  pad.innerHTML = `<div class="vpL"><button data-v="left">◀</button><button data-v="right">▶</button></div>
    <div class="vpR"><button data-v="boost" class="vb">🔥<small>BOOST</small></button><button data-v="brake" class="vbr">BRAKE<small>reverse</small></button><button data-v="gas" class="vg">GAS</button><button data-v="hb" class="vh">DRIFT</button></div>
    <div class="vpT"><button data-x="seat">💺<small>SEAT</small></button><button data-x="exit">🚪<small>EXIT</small></button></div>`;
  const set = (b, on) => { const k = b.dataset.v; if (k) { VEH.tin[k] = on ? 1 : 0; b.classList.toggle('on', on); } };
  pad.querySelectorAll('[data-v]').forEach(b => { b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); set(b, true); }, { passive:false }); for (const ev of ['touchend', 'touchcancel']) b.addEventListener(ev, e => { e.preventDefault(); set(b, false); }, { passive:false });
    b.addEventListener('mousedown', () => set(b, true)); b.addEventListener('mouseup', () => set(b, false)); b.addEventListener('mouseleave', () => set(b, false)); });
  pad.querySelector('[data-x="seat"]').addEventListener('click', e => { e.stopPropagation(); VEH.seat = true; });
  pad.querySelector('[data-x="exit"]').addEventListener('click', e => { e.stopPropagation(); VEH.use = true; });
  hud.appendChild(pad);
}
setTimeout(vehButtons, 0);
function vehHud() {
  const h = $('vehHud'); if (!h) return; const R = ME.veh; h.hidden = !R; if (!R) { for (const k in VEH.tin) VEH.tin[k] = 0; return; }
  const v = R.v, bar = (n, val, col) => `<div class="vbar"><span>${n}</span><i><b style="width:${Math.max(0, Math.min(100, val))}%;background:${col}"></b></i></div>`;
  h.innerHTML = `<div class="vsp"><b>${Math.round(Math.abs(v.speed) * 3.6)}</b><small>km/h</small></div>${bar('❤', v.hp / v.T.hp * 100, v.hp < v.T.hp * .3 ? '#ff5a4d' : '#5fdc7a')}${bar('⛽', v.fuel, '#ff9b3d')}${bar('🔥', v.boost, '#4ea1ff')}`;
}

/* ---------- gas cans: red cans in the loot; walk into one while near your car to fill up ---------- */
{
  const _ri = brRandomItem;
  brRandomItem = function (x, y, z, bias) { if (Math.random() < .06) return { kind:'gas', n:1, x, y, z }; return _ri(x, y, z, bias); };
  const _lm = brLootMesh;
  brLootMesh = function (it) {
    if (it.kind !== 'gas') return _lm(it);
    const g = new THREE.Group(), holder = new THREE.Group(); let core = kClone('k-barrel', .55, true); if (core) kTint(core, 0xe0362c); else core = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .5, 10), new THREE.MeshStandardMaterial({ color:0xe0362c }));
    holder.add(core); holder.position.y = .55; g.add(holder); g.position.set(it.x, it.y, it.z); scene.add(g); it.g = g; it.core = holder;
  };
  const _give = brGive;
  brGive = function (it) {
    if (it.kind !== 'gas') return _give(it);
    const v = ME.veh ? ME.veh.v : VEH.list.filter(v => !v.dead).sort((a, b) => a.pos.distanceTo(ME.pos) - b.pos.distanceTo(ME.pos))[0];
    if (!v || v.pos.distanceTo(ME.pos) > 12 || v.fuel > 95) { if (!(VEH.gasWarn > performance.now())) { VEH.gasWarn = performance.now() + 2500; HUD.pop('⛽ Gas can', 'bring it next to a car'); } return false; }
    v.fuel = Math.min(100, v.fuel + 60); HUD.pop('⛽ Refuelled the ' + v.T.n, ''); sfx('power', .5); vehHud(); return true;
  };
}

/* ---------- online: the driver sends the car's position; seats and damage are shared ---------- */
function vehSeatMsg(v, seat, on) { if (G.online) NET.send({ t:'vseat', i:v.id, s:seat, on:!!on }); }
function vehDmgMsg(v, d) { if (G.online) NET.send({ t:'vdmg', i:v.id, d:Math.round(d) }); }
NETX.vst = (m, from) => { const v = VEH.list[m.i]; if (!v || (ME.veh && ME.veh.v === v && ME.veh.seat === 0)) return; v.tgt = new V3(m.p[0], m.p[1], m.p[2]); v.tgtYaw = m.y; v.tgtS = m.s; v.remoteT = performance.now(); if (from && NET.role === 'host') NET.bcast(m, from); };
NETX.vseat = (m, from) => { const v = VEH.list[m.i]; if (!v) return; const mine = ME.veh && ME.veh.v === v && ME.veh.seat === m.s; if (!mine) v.seats[m.s] = m.on ? (from || 'remote') : null; if (from && NET.role === 'host') NET.bcast(m, from); };
NETX.vdmg = (m, from) => { const v = VEH.list[m.i]; if (v) vehHurt(v, clamp(+m.d || 0, 0, 2000), null); if (from && NET.role === 'host') NET.bcast(m, from); };
