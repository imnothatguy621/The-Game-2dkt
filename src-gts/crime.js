/* ================= crime and the police: heists, wanted stars, chases, getting busted.
   No blood: anyone taken out falls over and fades away. From 2 stars the police shoot back. ================= */
const COPS = [];   // officers on foot
const MONEY = { bank:0, heists:0, best:0 };
try { Object.assign(MONEY, JSON.parse(localStorage.getItem('gts_money') || '{}')); } catch (e) {}
function saveMoney() { try { localStorage.setItem('gts_money', JSON.stringify(MONEY)); } catch (e) {} if (typeof cloudSave === 'function') cloudSave(); }
const HEIST = { at:null, t:0, cool:{} };
const LATER = [];   // things that happen a moment later (game time)
function laterTick() { for (let i = LATER.length - 1; i >= 0; i--) if (G.t >= LATER[i].t) { const f = LATER[i].f; LATER.splice(i, 1); f(); } }

/* ---------- wanted stars ---------- */
function setStars(n, why) {
  const h = HERO, was = h.stars; n = clamp(Math.round(n), 0, 5); if (n <= was) { h.lostT = 0; return; }
  h.stars = n; h.lostT = 0; h.searchT = 0; h.hotT = G.t + 10 + n * 3; if (why) toast('⭐ ' + why + '!'); SFX.siren();
  if (n >= 1 && was === 0) hint('The police are after you. Lose them: get out of sight and stay hidden.');
}
// a crime happened at p: police who can see it raise your stars; with witnesses it takes a moment for a call to come in
function crimeSeen(stars, p, why, onlyCops, wr) {
  wr = wr || 45; panic(p.x, p.z, Math.min(30, wr));
  const copSees = COPCARS.some(c => !c.dead && c.pos.distanceTo(p) < Math.min(90, wr * 2) && colRay(c.pos, p, 2)) || COPS.some(c => !c.dead && c.c.down <= 0 && c.c.pos.distanceTo(p) < Math.min(70, wr * 1.6) && colRay(c.c.pos, p, 2));
  if (copSees || HERO.stars > 0) { setStars(Math.max(HERO.stars, stars) + (HERO.stars > 0 && stars > 1 ? 1 : 0), why); return; }
  if (onlyCops) return;
  const witness = PEOPLE.some(q => !q.dead && q.c.down <= 0 && q.c.pos.distanceTo(p) < wr);
  if (witness) LATER.push({ t:G.t + 3.5, f:(h => () => { if (HERO === h) setStars(Math.max(h.stars, stars), 'Someone called the police: ' + why); })(HERO) });
}

/* ---------- heists ---------- */
function heistTick(dt) {
  const P = WORLD.places, h = HERO;
  let near = null;
  if (!h.car) for (const k of ['bank', 'jewel']) { const s = P[k]; if (s && Math.hypot(h.pos.x - s.x, h.pos.z - s.z) < 3.2) near = k; }
  const s = near && P[near], cool = near && HEIST.cool[near] > G.t;
  if (s && !cool) {
    const holding = IN.keys.KeyE || IN.tbtn.tUse || IN.holdPrompt;
    showPrompt(holding ? `${near === 'bank' ? '💰 Cracking the vault' : '💎 Grabbing the diamonds'}…` : `${near === 'bank' ? '💰 Rob the bank' : '💎 Rob the diamond store'} (hold ${TOUCH ? 'the button' : 'E'})`, 'heist');
    if (holding) { HEIST.at = near; HEIST.t += dt; bar(HEIST.t / s.t);
      if (HEIST.t > .3 && !HEIST.alarm) { HEIST.alarm = true; SFX.alarm(); setStars(Math.max(h.stars, 1), 'The alarm went off'); }
      if (HEIST.t >= s.t) { HEIST.t = 0; HEIST.alarm = false; bar(-1); HEIST.cool[near] = G.t + 180; const got = Math.round(s.cash * rnd(.85, 1.25) / 10) * 10; h.cash += got; SFX.cash();
        big('$' + got.toLocaleString(), 'Get the cash to your garage (pink marker)'); setStars(Math.max(h.stars, s.stars), near === 'bank' ? 'Bank robbery' : 'Diamond heist'); copWave(true); } }
    else { HEIST.t = Math.max(0, HEIST.t - dt * 2); bar(HEIST.t > 0 ? HEIST.t / s.t : -1); HEIST.alarm = false; }
  } else { if (HEIST.t > 0) { HEIST.t = 0; bar(-1); } if (s && cool) showPrompt(`🔒 Closed for now: come back in ${Math.ceil(HEIST.cool[near] - G.t)} s`, 'heist'); else hidePrompt('heist'); }
  // bring the cash home: stash it at the garage (only when the police aren't chasing you)
  const Hd = safePlaces().find(S => S && Math.hypot(h.pos.x - S.x, h.pos.z - S.z) < (h.car ? 6 : 3.5)); if (Hd && h.cash > 0) {
    if (h.stars > 0) { if (!HEIST.wT || HEIST.wT < G.t) { HEIST.wT = G.t + 3; toast('🚨 Lose the police first, then stash the cash'); } }
    else { MONEY.bank += h.cash; MONEY.heists++; MONEY.best = Math.max(MONEY.best, h.cash); big('STASHED!', '$' + h.cash.toLocaleString() + ' safe in the bank'); h.cash = 0; SFX.cash(); saveMoney(); }
  }
  // the markers pulse
  for (const k of ['bank', 'jewel']) if (P[k] && P[k].mark) { P[k].mark.visible = !(HEIST.cool[k] > G.t); P[k].mark.userData.ring.scale.setScalar(1 + Math.sin(G.t * 3) * .08); }
  if (Hd && Hd.mark) Hd.mark.visible = HERO.cash > 0;
}

/* ---------- police cars and officers ---------- */
// the next junction to drive to: the neighbour of the nearest junction that gets closest to the target
function copWaypoint(v, hp) {
  // outside the city grid (suburbs, hills, airport) they just drive straight at you
  const out = p => p.x < WORLD.lo - 2 || p.x > WORLD.hi + 2 || p.z < WORLD.lo - 2 || p.z > WORLD.hi + 2; if (out(v.pos) || out(hp) && Math.hypot(hp.x - v.pos.x, hp.z - v.pos.z) < 160) return hp;
  const L = WORLD.lines, near = a => L.reduce((b, l) => Math.abs(l - a) < Math.abs(b - a) ? l : b, L[0]);
  if (!v.wp || Math.hypot(v.wp.x - v.pos.x, v.wp.z - v.pos.z) < 7 || (v.wpT || 0) < G.t) {
    const jx = near(v.pos.x), jz = near(v.pos.z), S = WORLD.step; let best = null, bd = 1e9;
    for (const [dx, dz] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { const x = jx + dx, z = jz + dz; if (x < L[0] - 1 || x > L[L.length - 1] + 1 || z < L[0] - 1 || z > L[L.length - 1] + 1) continue;
      const dd = Math.hypot(x - hp.x, z - hp.z) + (dx || dz ? 0 : 25); if (dd < bd && !(v.wp && v.wp.x === x && v.wp.z === z && Math.hypot(x - v.pos.x, z - v.pos.z) < 7)) { bd = dd; best = { x, z }; } }
    // already at the right junction: head down the street toward the target
    if (best && Math.hypot(best.x - v.pos.x, best.z - v.pos.z) < 7) best = Math.abs(hp.x - best.x) < Math.abs(hp.z - best.z) ? { x:best.x, z:hp.z } : { x:hp.x, z:best.z };
    v.wp = best || { x:hp.x, z:hp.z }; v.wpT = G.t + 6;
  }
  return v.wp;
}
const COPCARS = [];
function copWave(now) {
  const want = [0, 1, 2, 3, 4, 6][HERO.stars] || 0;
  while (COPCARS.filter(c => !c.dead).length < want) { if (!copCarSpawn(now)) break; now = false; }
  if (HERO.stars >= 4 && !COPCARS.some(c => c.T.heli && !c.dead)) copHeli();
}
function copCarSpawn(near) {
  const h = HERO.pos, L = WORLD.lines; let best = null;
  for (let k = 0; k < 30; k++) { const ax = Math.random() < .5 ? 'x' : 'z', line = pick(L), along = rnd(WORLD.lo + 8, WORLD.hi - 8); const x = ax === 'z' ? line : along, z = ax === 'z' ? along : line, d = Math.hypot(x - h.x, z - h.z);
    if (d > (near ? 70 : 110) && d < (near ? 160 : 240)) { best = { x, z, yaw:ax === 'z' ? 0 : Math.PI / 2 }; break; } }
  // out of the city: come along the highway / suburb streets / mountain road instead
  if (!best && REG.roads.length) for (let k = 0; k < 40; k++) { const r = pick(REG.roads), t = Math.random(), x = r[0] + (r[2] - r[0]) * t, z = r[1] + (r[3] - r[1]) * t, d = Math.hypot(x - h.x, z - h.z);
    if (d > 60 && d < 200) { best = { x, z, yaw:Math.atan2(-(h.x - x), -(h.z - z)) }; break; } }
  if (!best) return false;
  const v = carMake('police', best.x, best.z, best.yaw, { cop:true, copCrew:true, siren:true }); v.driverC = makeChar('police', { cop:true }); COPCARS.push(v); return true;
}
function copHeli() {
  const h = HERO.pos, a = Math.random() * 6.28, v = carMake('heli', h.x + Math.cos(a) * 200, h.z + Math.sin(a) * 200, 0, { cop:true, copCrew:true }); v.pos.y = 70; v.spool = 1;
  const sl = new THREE.SpotLight(0xfff2c8, 3, 140, .32, .5, 1); sl.position.set(0, -1, 0); v.g.add(sl); v.g.add(sl.target); v.spot = sl;
  const beam = new THREE.Mesh(new THREE.ConeGeometry(8, 70, 24, 1, true), new THREE.MeshBasicMaterial({ color:0xfff2c8, transparent:true, opacity:.08, depthWrite:false, side:THREE.DoubleSide })); beam.position.y = -35; v.g.add(beam); v.beam = beam;
  COPCARS.push(v); toast('🚁 Police helicopter!');
}
function copTick(dt) {
  const h = HERO, hp = h.car ? h.car.pos : h.pos;
  // the chase: steer at you (aiming a little ahead), ram, then get out and arrest
  for (let i = COPCARS.length - 1; i >= 0; i--) {
    const v = COPCARS[i], d = Math.hypot(v.pos.x - hp.x, v.pos.z - hp.z);
    if (v.dead || (h.stars === 0 && d > 150) || d > 420) { if (v.dead && !v.gone) { v.gone = G.t + 8; } if (!v.dead || G.t > v.gone) { carRemove(v); COPCARS.splice(i, 1); } continue; }
    if (v.T.heli) { // hover over you with the spotlight
      const tx = hp.x - v.pos.x, tz = hp.z - v.pos.z; const want = Math.atan2(-tx, -tz);
      heliFly(v, dt, { thr:clamp(d / 40, 0, 1) * (Math.abs(angDiff(want, v.yaw)) < 1 ? 1 : 0), steer:clamp(angDiff(want, v.yaw) * 1.5, -1, 1), up:v.pos.y < 55 ? 1 : 0, down:v.pos.y > 75 ? 1 : 0 });
      if (v.spot) { v.spot.target.position.set(0, -60, 0); v.spot.target.updateMatrixWorld(); }
      if (d < 70 && !h.dead) { v.shootT = (v.shootT || 2) - dt; if (v.shootT <= 0) { v.shootT = rnd(1.8, 3); const from = v.pos.clone().setY(v.pos.y - 1.5), to = hp.clone().setY(hp.y + 1), hit = Math.random() < .3 && colRay(from, to, to.y);
        tracer(from, hit ? to : to.clone().add(new V3(rnd(-3, 3), 0, rnd(-3, 3))), false); SFX.gun(GUNS.rifle, camera.position.distanceTo(from)); if (hit) heroHurt(8); } }
      carPose(v); continue; }
    if (h.stars === 0) { carDrive(v, dt, { thr:.5, steer:0 }); v.siren = false; carPose(v); continue; }
    // aim a little ahead of where you're going; far away or behind buildings: drive the streets junction by junction
    const lead = h.car ? h.car.speed * .6 : 0, f = h.car ? carFwd(h.car) : new V3(); let tx = hp.x + f.x * lead - v.pos.x, tz = hp.z + f.z * lead - v.pos.z;
    if (d > 30 || !colRay(v.pos, hp, 1)) { const wp = copWaypoint(v, hp); tx = wp.x - v.pos.x; tz = wp.z - v.pos.z; }
    const want = Math.atan2(-tx, -tz), diff = angDiff(want, v.yaw);
    let thr = 1; if (d < 9 && !h.car) thr = -.2; if (Math.abs(diff) > 2.2 && d < 30) thr = -1;
    v.stuckT = Math.abs(v.speed) < 1.5 && thr > 0 ? (v.stuckT || 0) + dt : 0; if (v.stuckT > 1.2) { v.revT = 1; v.stuckT = 0; }
    if (v.revT > 0) { v.revT -= dt; thr = -1; }
    carDrive(v, dt, { thr, steer:clamp(diff * 2 * (v.revT > 0 ? -1 : 1), -1, 1), hb:Math.abs(diff) > 1.2 && v.speed > 14, boost:d > 60 });
    carPose(v);
    // close and slow: the officer gets out to arrest you
    if ((d < 14 || h.stars >= 2 && d < 32) && Math.abs(v.speed) < 4 && v.driverC && (!h.car || Math.abs(h.car.speed) < 5 || h.stars >= 2)) { const c = v.driverC; v.driverC = null; c.pos.copy(v.pos).addScaledVector(carRight(v), -2); c.pos.y = floorY(c.pos.x, c.pos.z); COPS.push({ c, cop:true, car:v, t:0, hp:110 }); }
  }
  // officers on foot: run to you; stay next to you for a moment and you're busted
  for (let i = COPS.length - 1; i >= 0; i--) {
    const p = COPS[i], c = p.c, d = Math.hypot(c.pos.x - hp.x, c.pos.z - hp.z);
    if (d > 260 || (h.stars === 0 && d > 60)) { charRemove(c); COPS.splice(i, 1); continue; }
    if (p.dead) { animChar(c, dt, 0); continue; }
    if (c.down > 0) { c.down -= dt; animChar(c, dt, 0); continue; }
    let sp = 0; c.aimDir = null;
    if (h.stars > 0 && !h.dead) { const dx = hp.x - c.pos.x, dz = hp.z - c.pos.z, L = Math.hypot(dx, dz) || 1; c.yaw = Math.atan2(dx, dz);
      // from 2 stars they draw their guns and shoot (rifles at 4 stars)
      if (h.stars >= 2 && !c.gun) { p.gunId = h.stars >= 4 ? 'rifle' : 'pistol'; c.gun = gunModel(p.gunId); }
      const sees = c.gun && L < 26 && colRay(c.pos, hp, 1.4);
      if (sees && L > 2.5) { sp = L > 13 ? 4 : 0; const hs = h.car ? Math.abs(h.car.speed) : Math.hypot(PLAYER.vel.x, PLAYER.vel.z);
        c.aimDir = new V3(hp.x - c.pos.x, (hp.y + 1.1) - (c.pos.y + 1.4), hp.z - c.pos.z).normalize();
        npcShoot(p, dt, clamp(.56 - L * .012 - hs * .025, .1, .5), G => heroHurt(G.dmg * .28)); }
      else sp = L > 1.4 ? 7.2 : 0;
      // spread out round you rather than queueing up (only once they're close and have their guns out)
      let mx = dx / L, mz = dz / L; if (h.stars >= 2 && L > 6 && L < 40 && !sees) { const fp = copFlank(p, hp), fx = fp.x - c.pos.x, fz = fp.z - c.pos.z, fl = Math.hypot(fx, fz) || 1; mx = fx / fl; mz = fz / fl; }
      c.pos.x += mx * sp * dt; c.pos.z += mz * sp * dt;
      if (L < 2 && (!h.car || Math.abs(h.car.speed) < 3)) { p.t += dt; if (p.t > (h.car ? 2.2 : 1.1)) bust(); } else p.t = Math.max(0, p.t - dt); }
    else if (c.gun) { c.gun.removeFromParent(); c.gun = null; }
    colPush(c.pos, .4, 1); c.pos.y = floorY(c.pos.x, c.pos.z); animChar(c, dt, sp);
  }
  // losing the police: out of their sight long enough
  if (h.stars > 0) {
    copWave(false);
    const seen = COPCARS.some(v => !v.dead && v.pos.distanceTo(hp) < (v.T.heli ? 140 : 70 + h.stars * 20) && (v.T.heli || colRay(v.pos, hp, 2))) || COPS.some(p => p.c.down <= 0 && p.c.pos.distanceTo(hp) < 50 && colRay(p.c.pos, hp, 2));
    if (seen || h.hotT > G.t) { h.lostT = 0; h.searchT = 0; } else { h.lostT += dt; }
    const need = 6 + h.stars * 3;
    $('stars').classList.toggle('flash', h.lostT > 1.5);
    if (h.lostT > need) { h.stars = 0; h.lostT = 0; toast('😎 You lost the police'); for (const v of COPCARS) v.siren = false; }
    if (Math.random() < dt * .25) SFX.siren();
  } else $('stars').classList.remove('flash');
}
// busted: hands up, lose the cash you're carrying, wake up outside the police station
function copsClear() { for (const c of COPS) charRemove(c.c); COPS.length = 0; for (const v of COPCARS) carRemove(v); COPCARS.length = 0; }
function bust() {
  const h = HERO; if (h.busted || h.dead) return; if (typeof storyFail === 'function') storyFail('You got busted'); h.busted = true; if (h.car) heroExit(true); SFX.busted(); big('BUSTED!', h.cash ? 'The police took $' + h.cash.toLocaleString() : 'Off to the station');
  h.cash = 0; h.stars = 0;
  LATER.push({ t:G.t + 1.6, f:() => $('fade').classList.add('on') });
  LATER.push({ t:G.t + 2.6, f:() => { const P = WORLD.places.police; h.pos.set(P.x, .2, P.z + 2); PLAYER.vel.set(0, 0, 0); h.busted = false; h.hp = 100; copsClear(); $('fade').classList.remove('on'); hint('Free to go. The bank and the diamond store are marked on the map.'); } });
}
