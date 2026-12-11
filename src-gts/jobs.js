/* ================= things to do: taxi jobs, street races, stunt jumps, the clothes shop and safehouses to buy ================= */
const JOBS = { stunts:{}, races:{}, outfit:{}, owned:{}, taxiBest:0 };
try { Object.assign(JOBS, JSON.parse(localStorage.getItem('gts_jobs') || '{}')); } catch (e) {}
function saveJobs() { try { localStorage.setItem('gts_jobs', JSON.stringify(JOBS)); } catch (e) {} }
function pay(n, why) { MONEY.bank += n; saveMoney(); SFX.cash(); toast(`+$${n.toLocaleString()} ${why || ''}`); }
let JLSET = false;
function jobLine(t) { JLSET = !!t; const e = $('job'); if (!t) { e.hidden = true; return; } if (e.dataset.t !== t) { e.dataset.t = t; e.innerHTML = t; } e.hidden = false; }
function markAt(col, x, z, y) { const m = ringMark(col); m.position.set(x, y != null ? y : floorY(x, z), z); scene.add(m); return m; }

/* ---------- taxi: get in any taxi and passengers start calling ---------- */
const TAXI = { on:false, step:0, pick:null, drop:null, pass:null, mark:null, t:0, fares:0 };
function taxiSpot(far) {
  // a pavement in the city or in front of a suburb house, a good distance away
  for (let k = 0; k < 40; k++) {
    let x, z; if (Math.random() < .75) { const B = pick(WORLD.blocks.filter(b => !b.type || b.type !== 'park')); [x, z] = pedPoint(B, (Math.random() * 4) | 0, rnd(-20, 20)); }
    else { x = pick([-370, -430, -490, -550, -610]) - 6; z = rnd(-280, 280); }
    if (Math.hypot(x - HERO.pos.x, z - HERO.pos.z) > (far || 120)) return new V3(x, floorY(x, z), z); }
  return new V3(0, 0, 0);
}
function taxiTick(dt) {
  const h = HERO, v = h.car, inTaxi = v && v.type === 'taxi';
  if (!TAXI.on) { if (inTaxi && !MIS && !RACE.on) { TAXI.on = true; TAXI.step = 0; TAXI.fares = 0; toast('🚕 You\'re a taxi driver! Pick up passengers (leave the taxi to stop)'); } else return; }
  if (!inTaxi) { taxiStop(); return; }
  if (TAXI.step === 0) { TAXI.pick = taxiSpot(140); TAXI.mark = markAt(0xffd23f, TAXI.pick.x, TAXI.pick.z); const c = makeChar('ped-a', { random:true }); c.pos.copy(TAXI.pick); c.idleK = 'phone'; TAXI.pass = c; TAXI.step = 1; }
  if (TAXI.step === 1) { animChar(TAXI.pass, dt, 0); const d = Math.hypot(v.pos.x - TAXI.pick.x, v.pos.z - TAXI.pick.z); jobLine(`🚕 Pick up the passenger · ${Math.round(d)} m`);
    if (d < 8 && Math.abs(v.speed) < 2) { charRemove(TAXI.pass); TAXI.pass = null; TAXI.mark.removeFromParent(); TAXI.drop = taxiSpot(260); TAXI.mark = markAt(0x3ddc84, TAXI.drop.x, TAXI.drop.z);
      const dist = Math.hypot(TAXI.drop.x - v.pos.x, TAXI.drop.z - v.pos.z); TAXI.t = 12 + dist / 11; TAXI.fare = Math.round(60 + dist * .9); TAXI.step = 2; SFX.click(); toast(pick(['"Downtown, please!"', '"I\'m late! Hurry!"', '"Take me home, driver."', '"Follow that... no, just drive."'])); } }
  if (TAXI.step === 2) { TAXI.t -= dt; const d = Math.hypot(v.pos.x - TAXI.drop.x, v.pos.z - TAXI.drop.z);
    jobLine(`🚕 Drive to the green marker · ${Math.round(d)} m · tip time <b>${Math.max(0, Math.ceil(TAXI.t))} s</b>`);
    if (d < 8 && Math.abs(v.speed) < 2) { const tip = TAXI.t > 0 ? Math.round(TAXI.fare * .5) : 0, dmg = v.hp < 600 ? -40 : 0; TAXI.mark.removeFromParent(); TAXI.fares++; pay(TAXI.fare + tip + dmg, tip ? '(fare + tip!)' : '(fare)');
      JOBS.taxiBest = Math.max(JOBS.taxiBest || 0, TAXI.fares); saveJobs(); TAXI.step = 0; } }
}
function taxiStop() { if (TAXI.mark) TAXI.mark.removeFromParent(); if (TAXI.pass) charRemove(TAXI.pass); Object.assign(TAXI, { on:false, step:0, mark:null, pass:null }); jobLine(null); }

/* ---------- street races: drive into a chequered ring, stop, and race three drivers ---------- */
const RACES = [];
const RACE = { on:false };
function raceDefs() {
  const L = WORLD.lines, P = REG.mtn || [];
  RACES.length = 0;
  RACES.push({ id:'city', n:'Downtown Sprint', x:L[4] + 2.2, z:L[0] + 12, laps:1, prize:800,
    pts:[[L[4] + 2, L[1]], [L[6] + 2, L[1]], [L[6] + 2, L[4]], [L[2] - 2, L[4]], [L[2] - 2, L[7]], [L[5] - 2, L[7]], [L[5] - 2, L[3]], [L[4] + 2, L[3]], [L[4] + 2, L[0] + 10]] });
  RACES.push({ id:'ring', n:'Highway Ring', x:-330, z:100, laps:1, prize:1500,
    pts:[[-330, -100], [-330, -330], [0, -330], [250, -330], [280, -270], [280, 0], [280, 270], [250, 330], [0, 330], [-330, 330], [-330, 120]] });
  if (P.length) RACES.push({ id:'mtn', n:'Mountain Run', x:P[3].x, z:P[3].z, laps:1, prize:2500, pts:P.filter((p, i) => i > 8 && i % 14 === 0).map(p => [p.x, p.z]).concat([[P[P.length - 1].x, P[P.length - 1].z]]) });
  for (const r of RACES) { r.mark = markAt(0xffffff, r.x, r.z); const f = neon('🏁 ' + r.n.toUpperCase(), '#ffffff', 9); f.position.set(r.x, floorY(r.x, r.z) + 6, r.z); scene.add(f); r.sign = f; }
}
function raceTick(dt) {
  const h = HERO, v = h.car;
  if (!RACE.on) {
    for (const r of RACES) { const d = v ? Math.hypot(v.pos.x - r.x, v.pos.z - r.z) : 1e9; r.sign.lookAt(camera.position.x, r.sign.position.y, camera.position.z);
      if (d < 7 && !MIS && !v.T.heli && !v.T.boat) { if (h.stars) { jobLine('🚨 Lose the police before racing'); continue; }
        r.wait = (r.wait || 0) + dt; jobLine(`🏁 <b>${r.n}</b>: stop here to start · prize $${r.prize}${JOBS.races[r.id] ? ' · best ' + JOBS.races[r.id].toFixed(1) + ' s' : ''}`);
        if (Math.abs(v.speed) < 1.5 && r.wait > 1.2) raceStart(r); return; } else r.wait = 0; }
    return;
  }
  const R = RACE, cp = R.def.pts[R.i];
  if (R.count > 0) { R.count -= dt; v.speed = 0; for (const a of R.ai) a.v.speed = 0; jobLine(`🏁 ${Math.ceil(R.count)}…`); if (R.count <= 0) { big('GO!', ''); SFX.cash(); } return; }
  R.t += dt;
  if (!v || h.dead || h.busted || h.stars >= 3) return raceEnd(false, !v ? 'You left your car' : 'Race over');
  // your checkpoints
  if (Math.hypot(v.pos.x - cp[0], v.pos.z - cp[1]) < 14) { R.i++; SFX.click(); if (R.i >= R.def.pts.length) return raceEnd(true); raceMark(); }
  // the other drivers follow the same checkpoints (a little slower on corners, a little faster when behind)
  for (const a of R.ai) { if (a.done) continue; const t = R.def.pts[a.i]; const dx = t[0] - a.v.pos.x, dz = t[1] - a.v.pos.z, want = Math.atan2(-dx, -dz), d = angDiff(want, a.v.yaw);
    const behind = (a.i - R.i) < 0 ? 1.12 : (a.i - R.i) > 1 ? .9 : 1, corner = Math.abs(d) > .6 ? .55 : 1;
    const I = { thr:a.v.speed < a.v.T.max * .82 * behind * corner ? 1 : -.3, steer:clamp(d * 2.2, -1, 1), hb:false, boost:behind > 1 && Math.abs(d) < .2 };
    carDrive(a.v, dt, I); carPose(a.v);
    if (Math.hypot(dx, dz) < 15) { a.i++; if (a.i >= R.def.pts.length) { a.done = true; R.finished.push('ai'); } } }
  const pos = 1 + R.ai.filter(a => a.done || a.i > R.i || (a.i === R.i && Math.hypot(a.v.pos.x - cp[0], a.v.pos.z - cp[1]) < Math.hypot(v.pos.x - cp[0], v.pos.z - cp[1]))).length;
  jobLine(`🏁 <b>${R.def.n}</b> · position <b>${pos}/4</b> · checkpoint ${R.i + 1}/${R.def.pts.length} · ${R.t.toFixed(1)} s`);
}
function raceMark() { if (RACE.mk) RACE.mk.removeFromParent(); const c = RACE.def.pts[RACE.i]; RACE.mk = markAt(0xffffff, c[0], c[1]); RACE.mk.scale.setScalar(2.4); }
function raceStart(r) {
  const v = HERO.car; taxiStop();
  RACE.on = true; RACE.def = r; RACE.i = 0; RACE.t = 0; RACE.count = 3.5; RACE.finished = []; RACE.ai = [];
  const t0 = r.pts[0], yaw = Math.atan2(-(t0[0] - r.x), -(t0[1] - r.z)), rt = new V3(Math.cos(yaw), 0, -Math.sin(yaw)), back = new V3(Math.sin(yaw), 0, Math.cos(yaw));
  v.yaw = yaw; v.lat = 0;
  [['sports', 3.2, 0], ['hatch', -3.2, 0], ['bike', 0, 7]].forEach(([type, s, b]) => { const x = r.x + rt.x * s + back.x * b, z = r.z + rt.z * s + back.z * b, a = carMake(type, x, z, yaw, { racer:true }); RACE.ai.push({ v:a, i:0 }); });
  raceMark(); big(r.n.toUpperCase(), 'Hit every white ring. First to the end wins $' + r.prize);
}
function raceEnd(fin, why) {
  const R = RACE; if (!R.on) return; const place = fin ? 1 + R.finished.length : 0;
  for (const a of R.ai) carRemove(a.v);
  if (R.mk) R.mk.removeFromParent(); RACE.on = false; jobLine(null);
  if (!fin) { big('RACE OVER', why || ''); return; }
  const best = JOBS.races[R.def.id]; if (!best || R.t < best) JOBS.races[R.def.id] = R.t; saveJobs();
  const prize = place === 1 ? R.def.prize : place === 2 ? Math.round(R.def.prize * .4) : place === 3 ? Math.round(R.def.prize * .15) : 0;
  big(place === 1 ? '🏆 YOU WIN!' : 'FINISHED ' + ['', '1st', '2nd', '3rd', '4th'][place], R.t.toFixed(1) + ' s' + (prize ? ' · $' + prize : '')); if (prize) pay(prize, 'race prize');
}

/* ---------- stunt jumps: fly off a ramp ---------- */
function onLand(v, air) {
  if (v !== HERO.car || !v.takeoff || air < .5) { v.takeoff = null; return; }
  const d = Math.hypot(v.pos.x - v.takeoff.x, v.pos.z - v.takeoff.z), rid = v.takeoffRamp; v.takeoff = null;
  if (d < 12) return;
  const first = rid != null && !JOBS.stunts[rid];
  big(first ? '⭐ UNIQUE STUNT JUMP!' : 'STUNT JUMP!', `${Math.round(d)} m · ${air.toFixed(1)} s in the air`);
  if (first) { JOBS.stunts[rid] = Math.round(d); saveJobs(); pay(500, `(${Object.keys(JOBS.stunts).length}/${REG.ramps.length} stunt jumps)`); } else SFX.cash();
}
function stuntWatch() { const v = HERO.car; if (!v) return; if (v.air && !v.takeoff) { v.takeoff = v.pos.clone(); v.takeoffRamp = null; REG.ramps.forEach((r, i) => { if (Math.hypot(r.x + r.fx * r.L - v.pos.x, r.z + r.fz * r.L - v.pos.z) < 10) v.takeoffRamp = 'r' + i; }); } }

/* ---------- clothes: change your hero's outfit ---------- */
const CLOTHES = { shirt:[0xf2f0ea, 0x17171c, 0xd94a3a, 0x3a6fd9, 0x2fbf6f, 0xe8b23a, 0x8a5ac8, 0xe07aa0, 0x1f6f8b, 0x8a5a2c], pants:[0x24304a, 0x2b2b33, 0x17171c, 0x8a7a60, 0x5a5048, 0xd8d4cc, 0x3a4a6a], shoes:[0xf2f2f2, 0x1a1a1a, 0xd8282a, 0x5a3a22, 0x2fe6ff], hairC:[0x1a120c, 0x3a2418, 0x6a4a2a, 0xb08a50, 0xd8b060, 0x8a2a2a, 0x2a4a8a], sleeve:['long', 'short'] };
const HAIRS = { m:['short', 'buzz', 'bald', 'pony'], f:['pony', 'bob', 'long', 'bun'] };
function heroOutfit(h) { return Object.assign({}, OUTFIT[h.skin] || {}, JOBS.outfit[h.n] || {}); }
function dressHero(h) {
  const keep = { pos:h.c.pos.clone(), yaw:h.c.yaw, vis:h.c.root.visible }; const gun = h.c.gun; charRemove(h.c);
  h.c = makeChar(h.skin, { hero:true, outfit:JOBS.outfit[h.n] || {} }); h.c.pos.copy(keep.pos); h.c.yaw = keep.yaw; h.c.root.visible = keep.vis; if (h === HERO) h.c.gun = gun;
}
function clothesBuy(k, val) {
  const h = HERO, o = (JOBS.outfit[h.n] = JOBS.outfit[h.n] || {}); if (o[k] === val) return;
  if (MONEY.bank < 100) { toast('Not enough money in the bank ($100 each)'); return; }
  MONEY.bank -= 100; saveMoney(); o[k] = val; saveJobs(); dressHero(h); SFX.cash(); UI.show('clothes');
}

/* ---------- safehouses: buy one to stash cash there and wake up there ---------- */
const HOUSES = [];
function houseDefs() {
  HOUSES.length = 0;
  HOUSES.push({ id:'sub', n:'Suburb House', x:-436, z:47, price:6000 }, { id:'beach', n:'Beach Villa', x:335, z:-230, price:14000 }, { id:'cabin', n:'Mountain Cabin', x:(REG.lookout || { x:-90 }).x - 22, z:(REG.lookout || { z:-770 }).z + 6, price:10000 });
  for (const H of HOUSES) { const y = floorY(H.x, H.z); H.mark = markAt(0x3ddc84, H.x, H.z, y);
    if (H.id !== 'sub') { const b = new THREE.Mesh(new THREE.BoxGeometry(9, 4.2, 8), new THREE.MeshStandardMaterial({ map:H.id === 'cabin' ? ptex('planks', 1) : ptex('plaster', 1), color:H.id === 'cabin' ? 0x8a5a3a : 0xf2efe8, roughness:.8 })); b.position.set(H.x - 8, y + 2.1, H.z); b.castShadow = b.receiveShadow = true; scene.add(b);
      const r = new THREE.Mesh(roofGeo(), new THREE.MeshStandardMaterial({ map:ptex('tiles', 1), color:H.id === 'cabin' ? 0x5a3a2a : 0xb85a3a })); r.scale.set(9, 2.4, 9.4); r.rotation.y = Math.PI / 2; r.position.set(H.x - 8, y + 4.2, H.z); scene.add(r); colAdd(H.x - 12.5, H.x - 3.5, H.z - 4, H.z + 4, y + 7, 'house'); } }
}
function houseTick() {
  const h = HERO; if (h.car) return;
  for (const H of HOUSES) { H.mark.children.forEach(o => { if (o.material) o.material.color.set(JOBS.owned[H.id] ? 0x3ddc84 : 0xffd23f); });
    if (Math.hypot(h.pos.x - H.x, h.pos.z - H.z) < 3) {
      if (JOBS.owned[H.id]) showPrompt(`🏠 Your ${H.n}: stash cash here, and you wake up here`, 'house');
      else { showPrompt(`🏠 Buy the ${H.n} for $${H.price.toLocaleString()}${TOUCH ? '' : ' (E)'}`, 'house'); if (pressed('KeyE')) { if (MONEY.bank < H.price) toast('Not enough money in the bank'); else { MONEY.bank -= H.price; JOBS.owned[H.id] = 1; saveMoney(); saveJobs(); big('🏠 YOURS!', H.n + ': stash cash here, and wake up here'); SFX.cash(); } } }
      return; } }
  hidePrompt('house');
}
// the nearest place you own to stash cash or wake up at (the garage always counts)
function safePlaces() { return [WORLD.places.hideout].concat(HOUSES.filter(H => JOBS.owned[H.id])); }

/* ---------- the clothes shop sign and marker ---------- */
function shopTick() {
  const S = WORLD.places.clothes, h = HERO; if (!S || h.car) return;
  if (Math.hypot(h.pos.x - S.x, h.pos.z - S.z) < 3) { showPrompt('👕 Clothes shop' + (TOUCH ? '' : ' (E)'), 'clothes'); if (pressed('KeyE')) { hidePrompt('clothes'); G.state = 'paused'; if (document.pointerLockElement) document.exitPointerLock(); UI.show('clothes'); } }
  else hidePrompt('clothes');
}
function jobsInit() { raceDefs(); houseDefs(); }
function jobsTick(dt) { if (NETG.room) return; JLSET = false; stuntWatch(); taxiTick(dt); raceTick(dt); houseTick(); shopTick(); if (!JLSET && !$('job').hidden) $('job').hidden = true; }
