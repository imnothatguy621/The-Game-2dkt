/* ================= player: input (mouse/keyboard, touch, gamepad), momentum movement, camera ================= */
const GRAV = { v:22 };
const ME = {
  id:'me', pos:new V3(0, 6, 0), vel:new V3(), yaw:0, pitch:0, onGround:false, crouch:false, slide:0, slideCd:0,
  eye:1.62, eyeCur:1.62, hp:100, alive:true, jumpBuf:0, coyote:0, lastGround:0, airT:0, padCd:0, landKick:0, bob:0, stepT:0,
};
const IN = { keys:{}, mdx:0, mdy:0, fire:false, firePress:false, fireRelease:false, aim:false, jumpPress:false, slide:false, swapPress:false, reloadPress:false, meleePress:false, zoomPress:false, utilPress:false,
  tx:0, tz:0, tstick:false, lookDX:0, lookDY:0, locked:false };
const TOUCH = MOBILE || (('ontouchstart' in window || navigator.maxTouchPoints > 0) && matchMedia('(pointer:coarse)').matches);

/* ---------- desktop ---------- */
addEventListener('keydown', e => {
  if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
  if (!IN.keys[e.code]) {
    if (e.code === 'Space') IN.jumpPress = true;
    if (e.code === 'KeyQ' || e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') IN.swapPress = e.code;
    if (e.code === 'KeyG' || e.code === 'Digit4') IN.utilPress = true;
    if (e.code === 'KeyR') IN.reloadPress = true;
    if (e.code === 'KeyF' || e.code === 'KeyV') IN.meleePress = true;
    if (e.code === 'KeyZ') IN.zoomPress = true;
  }
  IN.keys[e.code] = true;
});
addEventListener('keyup', e => { IN.keys[e.code] = false; });
addEventListener('blur', () => { IN.keys = {}; if (IN.fire) { IN.fire = false; IN.fireRelease = true; } IN.aim = false; });
canvas.addEventListener('mousedown', e => {
  if (TOUCH) return;
  if (!IN.locked) { if (G.state === 'play') lockPointer(); return; }
  if (e.button === 0) { IN.fire = true; IN.firePress = true; }
  if (e.button === 2) IN.aim = true;
});
addEventListener('mouseup', e => { if (e.button === 0 && IN.fire) { IN.fire = false; IN.fireRelease = true; } if (e.button === 2) IN.aim = false; });
addEventListener('contextmenu', e => { if (G.state === 'play') e.preventDefault(); });
addEventListener('wheel', e => { if (G.state === 'play' && IN.locked) IN.zoomPress = true; }, { passive:true });
document.addEventListener('pointerlockchange', () => { IN.locked = document.pointerLockElement === canvas; if (!IN.locked && G.state === 'play' && !TOUCH) openPause(); });
addEventListener('mousemove', e => { if (IN.locked) { IN.mdx += e.movementX; IN.mdy += e.movementY; } });

/* ---------- touch: left stick moves, right side drags to look, big action buttons ---------- */
if (TOUCH) {
  document.body.classList.add('touch');
  const stick = $('tStick'), knob = $('tKnob'), look = $('tLook');
  let sid = null, ox = 0, oy = 0, lid = null, lx = 0, ly = 0;
  const R = () => knob.offsetWidth / 2;
  const home = () => { knob.style.left = ''; knob.style.top = ''; knob.classList.remove('on'); knob.firstChild.style.transform = ''; };
  // the look area covers the right of the screen: a tap on a HUD button underneath it (hotbar slots, build, map...) goes to that button
  const under = (x, y) => { for (const el of document.elementsFromPoint(x, y)) { if (el === look || el === stick || look.contains(el) || stick.contains(el)) continue; const b = el.closest && el.closest('[data-bri],button,.brB,a,[data-a]'); if (b && !b.disabled && getComputedStyle(b).pointerEvents !== 'none') return b; if (el.id === 'c' || el.tagName === 'CANVAS') return null; } return null; };
  const fwd = (e, t) => { const hit = under(t.clientX, t.clientY); if (!hit) return false; e.preventDefault(); const o = { bubbles:true, cancelable:true, clientX:t.clientX, clientY:t.clientY, pointerType:'touch', isPrimary:true }; hit.dispatchEvent(new PointerEvent('pointerdown', o)); hit.dispatchEvent(new PointerEvent('pointerup', o)); hit.dispatchEvent(new MouseEvent('click', o)); return true; };
  stick.addEventListener('touchstart', e => { const t = e.changedTouches[0]; if (fwd(e, t)) return; sid = t.identifier; ox = t.clientX; oy = t.clientY; knob.style.left = ox - R() + 'px'; knob.style.top = oy - R() + 'px'; knob.classList.add('on'); IN.tstick = true; audioInit(); e.preventDefault(); }, { passive:false });
  stick.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === sid) { const r = R() * .7; let dx = (t.clientX - ox) / r, dy = (t.clientY - oy) / r; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } IN.tx = dx; IN.tz = dy; knob.firstChild.style.transform = `translate(${dx * r * .8}px,${dy * r * .8}px)`; } e.preventDefault(); }, { passive:false });
  const sEnd = e => { for (const t of e.changedTouches) if (t.identifier === sid) { sid = null; IN.tstick = false; IN.tx = IN.tz = 0; home(); } };
  stick.addEventListener('touchend', sEnd); stick.addEventListener('touchcancel', sEnd);
  look.addEventListener('touchstart', e => { const t = e.changedTouches[0]; if (fwd(e, t)) return;
    if (lid == null) { lid = t.identifier; lx = t.clientX; ly = t.clientY; } audioInit(); e.preventDefault(); }, { passive:false });
  look.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === lid) { IN.lookDX += t.clientX - lx; IN.lookDY += t.clientY - ly; lx = t.clientX; ly = t.clientY; } e.preventDefault(); }, { passive:false });
  const lEnd = e => { for (const t of e.changedTouches) if (t.identifier === lid) lid = null; };
  look.addEventListener('touchend', lEnd); look.addEventListener('touchcancel', lEnd);
  // buttons; the FIRE button also steers the camera while held (drag it to fine-aim inside the scope)
  document.querySelectorAll('.tb').forEach(b => {
    const k = b.dataset.k; let bid = null, bx = 0, by = 0;
    b.addEventListener('touchstart', e => {
      const t = e.changedTouches[0]; bid = t.identifier; bx = t.clientX; by = t.clientY; b.classList.add('on'); audioInit();
      if (k === 'fire') { IN.fire = true; IN.firePress = true; } else if (k === 'jump') IN.jumpPress = true; else if (k === 'slide') IN.slide = true; else if (k === 'sprint') { IN.sprintT = !IN.sprintT; b.classList.toggle('lit', IN.sprintT); }
      else if (k === 'swap') IN.swapPress = 'cycle'; else if (k === 'reload') IN.reloadPress = true; else if (k === 'melee') IN.meleePress = true; else if (k === 'zoom') IN.zoomPress = true; else if (k === 'aim') IN.aim = !IN.aim; else if (k === 'util') IN.utilPress = true;
      if (navigator.vibrate) navigator.vibrate(6); e.preventDefault(); e.stopPropagation();
    }, { passive:false });
    b.addEventListener('touchmove', e => { if (k !== 'fire') return; for (const t of e.changedTouches) if (t.identifier === bid) { IN.lookDX += (t.clientX - bx) * .8; IN.lookDY += (t.clientY - by) * .8; bx = t.clientX; by = t.clientY; } e.preventDefault(); }, { passive:false });
    const up = e => { for (const t of e.changedTouches) if (t.identifier === bid) { bid = null; b.classList.remove('on'); if (k === 'fire') { IN.fire = false; IN.fireRelease = true; } if (k === 'slide') IN.slide = false; } e.preventDefault(); };
    b.addEventListener('touchend', up, { passive:false }); b.addEventListener('touchcancel', up, { passive:false });
  });
  document.addEventListener('gesturestart', e => e.preventDefault());
}
/* ---------- gamepad ---------- */
const PADP = {};
function pollPad() {
  let pads = []; try { pads = navigator.getGamepads ? navigator.getGamepads() || [] : []; } catch (e) { return null; }   // some school/managed browsers forbid gamepads
  const gp = [...pads].find(Boolean); if (!gp) return null;
  const b = i => gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > .35);
  const edge = (i, f) => { const now = b(i); if (now && !PADP[i]) f(); PADP[i] = now; };
  const rt = b(7);
  if (rt && !PADP.rt) { IN.fire = true; IN.firePress = true; } if (!rt && PADP.rt) { IN.fire = false; IN.fireRelease = true; } PADP.rt = rt;
  IN.aim = b(6) || IN.aim && !TOUCH && IN.keys._never;
  edge(0, () => IN.jumpPress = true); edge(3, () => IN.swapPress = 'cycle'); edge(4, () => IN.utilPress = true); edge(2, () => IN.reloadPress = true); edge(5, () => IN.meleePress = true); edge(9, () => G.state === 'play' ? openPause() : null);
  IN.slide = IN.slide || b(1);
  const dz = v => Math.abs(v) > .15 ? v : 0;
  return { mx:dz(gp.axes[0]), mz:dz(gp.axes[1]), lx:dz(gp.axes[2]), ly:dz(gp.axes[3]) };
}

/* ---------- movement ---------- */
const MOVE = { ground:8, accel:80, air:1.6, airAccel:30, friction:8.5, jump:7.6, maxAir:17, slideBoost:3.2, slideFric:.9, stepUp:.55, r:.36, hgt:1.8 };
function wishDir(pad) {
  let x = 0, z = 0;
  if (IN.keys.KeyW || IN.keys.ArrowUp) z -= 1; if (IN.keys.KeyS || IN.keys.ArrowDown) z += 1; if (IN.keys.KeyA || IN.keys.ArrowLeft) x -= 1; if (IN.keys.KeyD || IN.keys.ArrowRight) x += 1;
  if (IN.tstick) { x = IN.tx; z = IN.tz; }
  if (pad && (pad.mx || pad.mz)) { x = pad.mx; z = pad.mz; }
  const m = Math.hypot(x, z); if (m < .08) return new V3();
  const s = Math.sin(ME.yaw), c = Math.cos(ME.yaw);
  const k = Math.min(1, m) / m;
  return new V3((x * c + z * s) * k, 0, (-x * s + z * c) * k);
}
function accelerate(v, wish, wishSpeed, accel, dt) {
  const cur = v.x * wish.x + v.z * wish.z, add = wishSpeed - cur; if (add <= 0) return;
  const a = Math.min(accel * wishSpeed * dt, add); v.x += wish.x * a; v.z += wish.z * a;
}
function movePlayer(dt, pad) {
  const P = ME.pos, V = ME.vel, W = WEAP.cur(), wm = W ? W.move : 1, ccfg = G.rules;
  const wish = wishDir(pad), wl = wish.length(), wn = wl > 0 ? wish.clone().divideScalar(wl) : wish;
  const scoped = WEAP.scoped();
  ME.jumpBuf -= dt; ME.coyote -= dt; ME.slideCd -= dt; ME.padCd -= dt;
  if (IN.jumpPress) { ME.jumpBuf = .14; IN.jumpPress = false; }
  if (ME.mantle) {
    const m = ME.mantle; m.t = Math.min(1, m.t + dt / .3); const e = m.t * m.t * (3 - 2 * m.t);
    // up first, then over the edge
    P.set(lerp(m.a.x, m.b.x, Math.max(0, e * 1.6 - .6)), lerp(m.a.y, m.b.y, Math.min(1, e * 1.5)), lerp(m.a.z, m.b.z, Math.max(0, e * 1.6 - .6))); V.set(0, 0, 0);
    if (m.t >= 1) { ME.mantle = null; ME.onGround = true; ME.coyote = .1; V.x = m.dir.x * 4; V.z = m.dir.z * 4; }
    ME.eyeCur = lerp(ME.eyeCur, 1.4, Math.min(1, dt * 10)); return;
  }
  const brC = G.rules.br && !G.rules.zb;   // in Battle Royale C builds a ramp
  const wantSlide = IN.slide || IN.keys.ControlLeft || (IN.keys.KeyC && !brC) || (IN.keys.ShiftLeft && ME.stam <= 0 && false);
  // sprint: hold Shift (or push the touch stick all the way); uses stamina, which comes back when you stop
  if (ME.stam == null) ME.stam = 100;
  // touch: the SPRINT button toggles it on until you stop moving
  if (IN.sprintT && wl < .1) { ME.stopT = (ME.stopT || 0) + dt; if (ME.stopT > .6) { IN.sprintT = false; const sb = document.querySelector('.tb[data-k=sprint]'); if (sb) sb.classList.remove('lit'); } } else ME.stopT = 0;
  const sprintKey = IN.keys.ShiftLeft || IN.keys.ShiftRight || IN.sprintT || (IN.tstick && Math.hypot(IN.tx, IN.tz) > .93) || (pad && pad.sprint);
  ME.sprinting = !!(sprintKey && wl > .3 && ME.stam > 0 && !scoped && !IN.fire && !ME.slide && (wn.x * -Math.sin(ME.yaw) + wn.z * -Math.cos(ME.yaw)) > .2);
  if (ME.sprinting && ME.onGround) { ME.stam = Math.max(0, ME.stam - 18 * dt); ME.stamT = .9; if (ME.stam <= 0) ME.stamOut = true; }
  else { ME.stamT = (ME.stamT || 0) - dt; if (ME.stamT <= 0) ME.stam = Math.min(100, ME.stam + 28 * dt); if (ME.stam > 25) ME.stamOut = false; }
  if (ME.stamOut) ME.sprinting = false;
  const hs = Math.hypot(V.x, V.z);
  if (ME.onGround) {
    // start a slide at speed
    const justLanded = performance.now() - ME.lastGround < 90;
    if (wantSlide && !ME.slide && hs > 4.4 && (ME.slideCd <= 0 || justLanded)) { ME.slide = 1.15; const boost = ME.slideCd <= 0 ? MOVE.slideBoost * (ME.sprinting || hs > 9 ? 1.45 : 1) : 1.2, k = (hs + boost) / hs; V.x *= k; V.z *= k; ME.slideCd = .55; sfx('slide', .6); if (typeof vmImpulse === 'function') vmImpulse(-.6, -3); }
    if (ME.slide > 0) {
      ME.slide -= dt;
      // slopes speed you up going down and slow you going up
      const fx = floorAt(P.x + .4, P.z, P.y + .6) - floorAt(P.x - .4, P.z, P.y + .6), fz = floorAt(P.x, P.z + .4, P.y + .6) - floorAt(P.x, P.z - .4, P.y + .6);
      V.x -= fx / .8 * GRAV.v * .55 * dt; V.z -= fz / .8 * GRAV.v * .55 * dt;
      const sp = Math.hypot(V.x, V.z), drop = sp * MOVE.slideFric * dt;
      if (sp > 0) { const k = Math.max(0, sp - drop) / sp; V.x *= k; V.z *= k; }
      accelerate(V, wn, 1.5, 6, dt);
      if (!wantSlide || Math.hypot(V.x, V.z) < 3.4) ME.slide = 0;
    } else {
      // friction, skipped on the frame you bunny-hop
      if (ME.jumpBuf <= 0) { const sp = Math.hypot(V.x, V.z); if (sp > 0) { const drop = Math.max(sp, 2) * MOVE.friction * dt; const k = Math.max(0, sp - drop) / sp; V.x *= k; V.z *= k; } }
      const target = MOVE.ground * wm * (scoped ? .55 : 1) * (wantSlide ? .55 : 1) * (ME.sprinting ? 1.42 : 1) * (ccfg.speed || 1);
      accelerate(V, wn, target * Math.min(1, wl), MOVE.accel / 7.4, dt);
    }
    if (ME.jumpBuf > 0) { const hop = performance.now() - ME.lastGround < 130 && hs > 7; if (hop) { const sp = Math.hypot(V.x, V.z) || 1, ns = Math.min(13.5, sp + .45); V.x *= ns / sp; V.z *= ns / sp; ME.hops = (ME.hops || 0) + 1; } else ME.hops = 0;
      V.y = MOVE.jump * Math.sqrt((ccfg.gravity || 1)) ; ME.onGround = false; ME.jumpBuf = 0; ME.coyote = 0; if (ME.slide > 0) { const sp = Math.hypot(V.x, V.z) || 1; V.x += V.x / sp * 1.2; V.z += V.z / sp * 1.2; } ME.slide = 0; }
  } else {
    if (ME.jumpBuf > 0 && ME.coyote > 0) { V.y = MOVE.jump; ME.jumpBuf = 0; ME.coyote = 0; }
    // air strafing: small wish speed but strong accel = classic strafe-jump gain
    accelerate(V, wn, MOVE.air * Math.min(1, wl), MOVE.airAccel, dt);
    const sp = Math.hypot(V.x, V.z); if (sp > MOVE.maxAir) { V.x *= MOVE.maxAir / sp; V.z *= MOVE.maxAir / sp; }
    V.y -= GRAV.v * (ccfg.gravity || 1) * (V.y < 0 && !ME.padAir ? 1.28 : 1) * dt;   // fall faster than you rise: jumps feel snappy, not floaty
  }
  // integrate with wall collision
  const steps = Math.max(1, Math.ceil(Math.hypot(V.x, V.y, V.z) * dt / .25));
  for (let i = 0; i < steps; i++) {
    const h = dt / steps;
    P.x += V.x * h; P.z += V.z * h;
    const pre = P.clone();
    if (pushOut(P, ME.crouch || ME.slide > 0 ? 1.1 : MOVE.hgt, MOVE.r, MOVE.stepUp)) { if (P._hitAxis === 'x') V.x = 0; else V.z = 0; }
    P.y += V.y * h;
    const fl = floorAt(P.x, P.z, P.y + MOVE.stepUp, MOVE.r * .55);
    if (P.y <= fl && V.y <= 0) {
      if (!ME.onGround && V.y < -9) { ME.landKick = Math.min(.22, -V.y * .012); sfx('land', .5); }
      P.y = fl; V.y = 0; if (!ME.onGround) ME.lastGround = performance.now(); ME.onGround = true; ME.padAir = false; ME.coyote = .1; ME.airT = 0;
    } else {
      if (ME.onGround && P.y - fl > .05 && V.y <= 0 && P.y - fl < MOVE.stepUp + .05 && !ME.slide) { P.y = fl; }
      else if (P.y > fl + .02) { if (ME.onGround) ME.coyote = .1; ME.onGround = false; }
    }
    const ceil = ceilingAt(P.x, P.z, P.y + .5, MOVE.r);
    if (P.y + MOVE.hgt > ceil && V.y > 0) { V.y = 0; P.y = ceil - MOVE.hgt; }
  }
  if (!ME.onGround) ME.airT += dt;
  if (wl > .3 && !ME.slide && ME.alive && (!ME.onGround || ME.jumpBuf > 0) && V.y < 5 && !ME.padAir) {
    const fw = new V3(-Math.sin(ME.yaw), 0, -Math.cos(ME.yaw)); if (wn.dot(fw) > .5) {
      const ax = P.x + fw.x * .75, az = P.z + fw.z * .75, ledge = floorAt(ax, az, P.y + 2.3, .15);
      if (ledge > P.y + .7 && ledge <= P.y + 2.3 && ceilingAt(ax, az, ledge + .05, MOVE.r) > ledge + MOVE.hgt + .05 && ceilingAt(P.x, P.z, P.y + .5, MOVE.r) > ledge + MOVE.hgt) {
        const to = new V3(P.x + fw.x * .9, ledge, P.z + fw.z * .9);
        if (!pushOut(to.clone(), MOVE.hgt, MOVE.r, 0)) { ME.mantle = { t:0, a:P.clone(), b:to, dir:fw }; ME.jumpBuf = 0; sfx('land', .35); if (typeof vmImpulse === 'function') vmImpulse(.04, .5); }
      } }
  }
  // jump pads
  for (const pd of PADS) if (ME.padCd <= 0 && Math.hypot(P.x - pd.x, P.z - pd.z) < pd.r && Math.abs(P.y - pd.y) < .5) { padUse(ME, pd); ME.padAir = true; ME.padCd = .6; ME.slide = 0; sfx('pad', .7); }
  // out of the arena
  if (P.y < WORLD.killY || Math.abs(P.x) > WORLD.hx + 8 || Math.abs(P.z) > WORLD.hz + 8) { if (ME.alive) M.selfKO(null, 'fell'); }
  // camera eye height
  const tgtEye = ME.slide > 0 ? .95 : (wantSlide && ME.onGround) ? 1.15 : 1.62;
  ME.crouch = wantSlide && ME.onGround && !ME.slide;
  ME.eyeCur = lerp(ME.eyeCur, tgtEye, Math.min(1, dt * 14));
  // footsteps
  if (ME.onGround && !ME.slide && hs > 2) { ME.stepT -= dt * hs / 3.2; if (ME.stepT <= 0) { ME.stepT = 1; sfx('step', .4); } }
  ME.landKick = Math.max(0, ME.landKick - dt * .9);
}
function lookUpdate(dt, pad) {
  const W = WEAP.cur(), sc = WEAP.scopeK();
  const zoomSens = 1 - sc * (1 - (W && W.fire === 'scope' ? (W.scopeSens || .38) : (W ? W.zoom[0] / SET.fov : 1)));
  const inv = SET.invert ? -1 : 1;
  let dx = IN.mdx * .0022 * SET.sens, dy = IN.mdy * .0022 * SET.sens;
  dx += IN.lookDX * .0052 * SET.tsens; dy += IN.lookDY * .0052 * SET.tsens;
  if (pad) { IN.usedPad = IN.usedPad || Math.abs(pad.lx) + Math.abs(pad.ly) > .3; dx += pad.lx * dt * 3.2 * SET.sens; dy += pad.ly * dt * 2.6 * SET.sens; }
  IN.mdx = IN.mdy = IN.lookDX = IN.lookDY = 0;
  const slow = typeof aimAssistLook === 'function' ? aimAssistLook(dt) : 1;   // sticky aim over enemies
  ME.yaw -= dx * zoomSens * slow; ME.pitch -= dy * zoomSens * inv * slow;
  ME.pitch = clamp(ME.pitch, -1.5, 1.5);
}
const _sunDir = new V3(), _sunR = new V3(), _sunU = new V3(), _sunC = new V3();
const CAMK = { kick:0, shake:0, roll:0, yawKick:0, punch:0 };
function cameraUpdate(dt) {
  const hs = Math.hypot(ME.vel.x, ME.vel.z);
  if (ME.onGround && !ME.slide) ME.bob += dt * hs * 1.25;
  const bob = ME.onGround && !WEAP.scoped() ? Math.sin(ME.bob) * .035 * Math.min(1, hs / 7) : 0;
  camera.position.set(ME.pos.x, ME.pos.y + ME.eyeCur + bob - ME.landKick, ME.pos.z);
  // recoil: an instant kick that recovers quickly (snappy), a little sideways jitter and a brief FOV punch
  CAMK.kick = lerp(CAMK.kick, 0, Math.min(1, dt * 11)); CAMK.yawKick = lerp(CAMK.yawKick, 0, Math.min(1, dt * 13)); CAMK.punch = Math.max(0, CAMK.punch - dt * 7);
  const side = (ME.vel.x * Math.cos(ME.yaw) - ME.vel.z * Math.sin(ME.yaw));
  CAMK.roll = lerp(CAMK.roll, (ME.slide > 0 ? .06 : 0) - side * .0035, Math.min(1, dt * 8));
  CAMK.shake = Math.max(0, (CAMK.shake || 0) - dt * 1.8); if (CAMK.shake > 0) camera.position.add(new V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(CAMK.shake * .12));
  camera.rotation.order = 'YXZ'; camera.rotation.set(ME.pitch + CAMK.kick, ME.yaw + CAMK.yawKick, CAMK.roll);
  // zoom
  const W = WEAP.cur(), sc = WEAP.scopeK();
  const fovT = lerp(vfov(SET.fov + (ME.slide > 0 ? 6 : 0) + Math.min(8, Math.max(0, hs - 8) * .8)), (W ? W.zoom[WEAP.zoomLvl % W.zoom.length] : 30) * vfov(SET.fov) / SET.fov, sc);   // aim zoom keeps the same magnification
  const fovP = fovT - CAMK.punch * 2.2 * (1 - sc);
  if (Math.abs(camera.fov - fovP) > .05) { camera.fov = fovP; camera.updateProjectionMatrix(); }
  // the sun's shadow box follows you, snapped to whole shadow pixels so shadow edges don't crawl/flicker as you move
  const sd = MOON.userData.dir || [-30, 60, 25], L = _sunDir.set(sd[0], sd[1], sd[2]).normalize();
  _sunR.set(0, 1, 0).cross(L).normalize(); _sunU.copy(L).cross(_sunR).normalize();
  const tx = (MOON.shadow.camera.right - MOON.shadow.camera.left) / MOON.shadow.mapSize.x;
  const c = _sunC.set(ME.pos.x, 0, ME.pos.z), a = Math.round(c.dot(_sunR) / tx) * tx, b = Math.round(c.dot(_sunU) / tx) * tx, z = c.dot(L);
  c.copy(_sunR).multiplyScalar(a).addScaledVector(_sunU, b).addScaledVector(L, z);
  MOON.target.position.copy(c); MOON.position.copy(c).add(_sunC.set(sd[0], sd[1], sd[2]));
}
