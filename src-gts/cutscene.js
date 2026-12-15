/* ================= cutscenes: movie-style camera shots with black bars and captions.
   1) every conversation (mission intros, outros, choices) becomes a cutscene: the camera cuts between the people talking
   2) an opening movie the first time you play (fly over Neon Bay, then down to Max and Rosa), skippable
   3) a short orbit around your hero when a mission is passed ================= */
const CUT = { on:false, shots:null, i:0, t:0, done:null, ang:0, line:-1 };
(function () {
  const css = document.createElement('style');
  css.textContent = `#cutBars:before,#cutBars:after{content:'';position:fixed;left:0;right:0;height:0;background:#000;z-index:17;transition:height .45s ease;pointer-events:none}
#cutBars:before{top:0} #cutBars:after{bottom:0} #cutBars.on:before,#cutBars.on:after{height:11vh}
#cutCap{position:fixed;left:50%;bottom:14vh;transform:translateX(-50%);z-index:19;color:#fff;font:900 clamp(20px,4.2vw,40px) system-ui;letter-spacing:.06em;text-align:center;text-shadow:0 3px 14px #000;opacity:0;transition:opacity .5s;pointer-events:none;width:92vw}
#cutCap small{display:block;font-size:.42em;font-weight:700;letter-spacing:.02em;color:#ffd6f0;margin-top:6px}
#cutCap.on{opacity:1}
#cutSkip{position:fixed;right:calc(16px + env(safe-area-inset-right));top:calc(12vh + 8px);z-index:20;font:800 14px system-ui;padding:8px 14px;border-radius:12px;background:rgba(0,0,0,.55);color:#fff;border:1px solid #fff6}`;
  document.head.appendChild(css);
  const bars = document.createElement('div'); bars.id = 'cutBars'; document.body.appendChild(bars);
  const cap = document.createElement('div'); cap.id = 'cutCap'; document.body.appendChild(cap);
  const skip = document.createElement('button'); skip.id = 'cutSkip'; skip.textContent = 'Skip ▸▸'; skip.hidden = true; document.body.appendChild(skip);
  skip.addEventListener('click', e => { e.stopPropagation(); cutEnd(); });
  addEventListener('keydown', e => { if (CUT.on && (e.code === 'Escape' || e.code === 'Enter')) cutEnd(); });
  window.cutBars = on => { bars.classList.toggle('on', !!on); const hud = document.getElementById('hud'); if (hud) hud.style.opacity = on ? '0' : ''; };
  window.cutCap = (t, s) => { if (!t) { cap.classList.remove('on'); return; } cap.innerHTML = esc(t) + (s ? '<small>' + esc(s) + '</small>' : ''); cap.classList.add('on'); };
  window.cutSkipBtn = on => { skip.hidden = !on; };
})();

const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
// play a list of shots: { from:[x,y,z], to:[x,y,z], look:[x,y,z] or fn, lookTo, t:seconds, cap, sub }
function cutPlay(shots, done) {
  CUT.on = true; CUT.shots = shots; CUT.i = 0; CUT.t = 0; CUT.done = done; G.state = 'cut';
  if (document.pointerLockElement) document.exitPointerLock(); IN.fire = false; IN.keys = {};
  cutBars(true); cutSkipBtn(true); cutCap(shots[0].cap, shots[0].sub);
  if (typeof GUIDE !== 'undefined' && GUIDE.beam && GUIDE.beam.visible) { GUIDE.beam.visible = false; CUT.beamOff = true; }
}
function cutEnd() {
  if (!CUT.on) return; CUT.on = false; if (CUT.beamOff && GUIDE.beam) { GUIDE.beam.visible = true; CUT.beamOff = false; } cutBars(false); cutCap(null); cutSkipBtn(false);
  const d = CUT.done; CUT.done = null; if (G.state === 'cut') { G.state = 'play'; if (!TOUCH && canvas.requestPointerLock) canvas.requestPointerLock(); }
  CAM.yaw = HERO.car ? HERO.car.yaw : HERO.yaw + Math.PI; if (d) d();
}
const v3 = a => typeof a === 'function' ? a() : new V3(a[0], a[1], a[2]);
function cutTick(dt) {
  const S = CUT.shots[CUT.i]; CUT.t += dt; const k = ease(Math.min(1, CUT.t / S.t));
  const p = v3(S.from).lerp(v3(S.to || S.from), k); camera.position.copy(p);
  const l = v3(S.look); if (S.lookTo) l.lerp(v3(S.lookTo), k); camera.lookAt(l);
  if (Math.abs(camera.fov - (S.fov || 55)) > .1) { camera.fov = S.fov || 55; camera.updateProjectionMatrix(); }
  if (CUT.t >= S.t) { CUT.i++; CUT.t = 0; if (CUT.i >= CUT.shots.length) { cutEnd(); return; } const N = CUT.shots[CUT.i]; cutCap(N.cap, N.sub); }
}

/* ---------- conversations as cutscenes ---------- */
function speakerPos(name) {
  if (typeof CONTACTS !== 'undefined' && CONTACTS[name] && CONTACTS[name].c) return CONTACTS[name].c.pos;
  for (const h of HEROES) if (h.n === name && h.c) return h.car ? h.car.pos : h.pos;
  if (typeof ENEMIES !== 'undefined') for (const e of ENEMIES) if (e.c && !e.dead && (e.name === name || e.boss)) return e.c.pos;
  return null;
}
function talkCam(dt) {
  if (!TALK) return;
  const L = TALK.lines[TALK.i], me = HERO.car ? HERO.car.pos : HERO.pos;
  let sp = speakerPos(L.w); if (!sp || sp.distanceTo(me) > 25) sp = me;
  const other = sp === me ? null : me;
  if (CUT.line !== TALK.i || CUT.talk !== TALK) {   // a new line: cut to a new angle on whoever is talking
    CUT.talk = TALK; CUT.line = TALK.i; CUT.lt = 0; CUT.snap = true;
    const base = other ? Math.atan2(other.x - sp.x, other.z - sp.z) : (HERO.car ? HERO.car.yaw : HERO.yaw);
    if (other) { CUT.ang = base + (TALK.i % 2 ? .22 : -.22); CUT.close = sp.distanceTo(other) + (L.ch ? 2.6 : 1.5); }   // over the listener's shoulder, looking at the speaker's face
    else { CUT.ang = base + (TALK.i % 2 ? .55 : -.55); CUT.close = L.ch ? 4.2 : 2.8; }
    cutBars(true);
    // the two people turn to face each other, and the yellow mission rings hide so they don't fill the shot
    if (other) { const face = (c, to) => { if (!c) return; c.yaw = Math.atan2(to.x - c.pos.x, to.z - c.pos.z); c.root.rotation.set(0, c.yaw, 0); };
      const sc = typeof CONTACTS !== 'undefined' && CONTACTS[L.w] ? CONTACTS[L.w].c : null; face(sc, me);
      if (!HERO.car && HERO.c) { HERO.yaw = Math.atan2(sp.x - me.x, sp.z - me.z); face(HERO.c, sp); } }
    if (!CUT.hidM) { CUT.hidM = []; scene.traverse(o => { if ((o.userData.ring || (typeof GUIDE !== 'undefined' && o === GUIDE.beam)) && o.visible && o.position.distanceTo(sp) < 40) { o.visible = false; CUT.hidM.push(o); } }); }
  }
  if (typeof GUIDE !== 'undefined' && GUIDE.beam) GUIDE.beam.visible = false;   // the guide beam comes back by itself when you play again
  CUT.lt += dt; const push = Math.max(0, CUT.close - CUT.lt * .12);   // a slow push in, like a movie
  const head = sp.clone().setY(sp.y + (sp === me && HERO.car ? 1.4 : 1.55));
  // pick an angle with no wall between the camera and the face (try the planned one first, then swing round)
  if (CUT.snap) for (let n = 0; n < 8; n++) { const ang = CUT.ang + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * .7; let ok = true;
    for (let k = 1; k <= 5 && ok; k++) { const q = head.clone().add(new V3(Math.sin(ang) * CUT.close * k / 5, .3, Math.cos(ang) * CUT.close * k / 5));
      for (const bx of colNear(q.x, q.z)) if (bx.tag !== 'lamp' && bx.tag !== 'tree' && q.x > bx.x0 - .3 && q.x < bx.x1 + .3 && q.z > bx.z0 - .3 && q.z < bx.z1 + .3 && q.y < bx.y1) { ok = false; break; } }
    if (ok) { CUT.ang = ang; break; } }
  const want = head.clone().add(new V3(Math.sin(CUT.ang) * push, .25 + push * .06, Math.cos(CUT.ang) * push));
  if (CUT.snap) { camera.position.copy(want); CUT.snap = false; } else camera.position.lerp(want, Math.min(1, dt * 4));
  const look = other ? head.clone().lerp(other.clone().setY(head.y), .3) : head; camera.lookAt(look);
  if (Math.abs(camera.fov - 50) > .1) { camera.fov = 50; camera.updateProjectionMatrix(); }
}

/* ---------- hook into the game loop ---------- */
{
  const _step = step;
  step = function (dt) {
    if (G.state === 'cut' && CUT.on) { G.t += dt; try { if (typeof fxTick === 'function') fxTick(dt); } catch (e) {} cutTick(dt); return; }
    if (G.state === 'talk') { talkCam(dt); return _step(dt); }
    if (CUT.talk && G.state === 'play') { CUT.talk = null; CUT.line = -1; cutBars(false); if (CUT.hidM) { const keep = typeof CONTACTS !== 'undefined' && MIS ? Object.values(CONTACTS).map(p => p.mark) : []; CUT.hidM.forEach(m => { if (!keep.includes(m)) m.visible = true; }); CUT.hidM = null; } }
    return _step(dt);
  };
}

/* ---------- the opening movie (first time only) ---------- */
function introCut(done) {
  const h = HERO.pos, H = WORLD.places.hideout, B = WORLD.places.bank || H, P = WORLD.places.police || H, D = WORLD.places.docks || H;
  const at = (q, y) => [q.x, y, q.z];
  cutPlay([
    { from:[-320, 160, 260], to:[-120, 110, 120], look:[0, 10, 0], lookTo:[40, 20, -20], t:5, cap:'NEON BAY', sub:'A city run by the Viper gang', fov:50 },
    { from:at({ x:B.x + 60, z:B.z + 50 }, 50), to:at({ x:B.x + 25, z:B.z + 30 }, 22), look:at(B, 8), t:3.6, cap:'The bank', sub:'Full of money the Vipers want' },
    { from:at({ x:P.x - 40, z:P.z + 30 }, 30), to:at({ x:P.x - 20, z:P.z + 15 }, 14), look:at(P, 5), t:3.2, cap:'The police', sub:'Watching every street' },
    { from:at({ x:D.x + 50, z:D.z - 30 }, 35), to:at({ x:D.x + 20, z:D.z - 10 }, 12), look:at(D, 2), t:3.2, cap:'The docks', sub:'Where the Vipers move their loot' },
    { from:() => new V3(h.x, 90, h.z + 30), to:() => new V3(h.x + 4, 3, h.z + 7), look:() => h.clone().setY(1.5), t:4.2, cap:'Max and Rosa', sub:'Two friends about to take the city back' },
  ], () => { try { localStorage.setItem('gts_intro', '1'); } catch (e) {} if (done) done(); });
}
// a short spin around your hero when a mission is passed
function winCut() {
  const h = HERO.car ? HERO.car.pos : HERO.pos, y = HERO.car ? 1.2 : 1.5, a = (HERO.car ? HERO.car.yaw : HERO.yaw) + Math.PI;
  const ring = (d, ang, hh) => () => h.clone().add(new V3(Math.sin(ang) * d, hh, Math.cos(ang) * d));
  cutPlay([{ from:ring(5, a - .9, 1.2), to:ring(4.2, a + .9, 1.8), look:() => h.clone().setY(h.y + y), t:2.8, fov:48 }]);
}
{
  const _sg = startGame;
  startGame = async function (online) {
    const r = await _sg.apply(this, arguments);
    let seen = false; try { seen = localStorage.getItem('gts_intro') === '1'; } catch (e) {}
    if (!online && !seen && !(typeof NETG !== 'undefined' && NETG.room)) { const go = () => { if (G.state === 'play' && HERO.c) introCut(); else setTimeout(go, 300); }; setTimeout(go, 600); }
    return r;
  };
  const _mw = misWin;
  misWin = function (M) { const fresh = MIS === M && !M.won; _mw.apply(this, arguments); if (fresh && G.state === 'play' && !TALK) winCut(); };
}
