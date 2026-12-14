/* ================= boot: loading, starting a game, the main loop ================= */
let built = false;
async function prepare() {
  if (built) return; $('ui').innerHTML = '<div class="menu"><div class="logo"><h1>GTS</h1><small id="ld">LOADING NEON BAY… 0%</small></div></div>'; $('ui').hidden = false;
  await loadAssets(f => { const l = $('ld'); if (l) l.textContent = 'LOADING NEON BAY… ' + Math.round(f * 100) + '%'; });
  buildWorld(); parkedInit(); built = true;
}
async function startGame(online) {
  await prepare();
  heroesInit(); touchButtons(); UI.show(null); $('hud').hidden = false; G.state = 'play';
  for (const h of HEROES) { h.cash = 0; h.stars = 0; h.busted = false; h.dead = false; h.hp = 100; } if (typeof storyStart === 'function') storyStart();
  { const Hd = WORLD.places.hideout; CAM.yaw = Math.atan2(HERO.pos.x - Hd.b.x, HERO.pos.z - Hd.b.z); CAM.pitch = -.15; }   // camera on the street side, not inside the garage
  camera.position.set(HERO.pos.x, 20, HERO.pos.z + 20);
  big('NEON BAY', STORY.q === 0 && !STORY.ending ? 'Go see Dex at the garage (yellow !) to start the story' : 'The Vipers still run this town'); hint(TOUCH ? 'Left side moves, right side looks. FIRE shoots, AIM zooms, tap the gun box to change guns.' : 'WASD move · mouse look · click shoot · right-click aim · E use/drive · Tab swap hero');
  if (!TOUCH && canvas.requestPointerLock) canvas.requestPointerLock();
  if (online === 'host') await netStart(newRoomCode()); else if (online) await netStart(online);
}
function quitGame() { netStop(); G.state = 'menu'; $('hud').hidden = true; UI.show('menu'); copsClear(); if (typeof storyStop === 'function') storyStop(); engine(false, 0); }
function swapHero() {
  if (CAM.swap > 0 || HERO.busted || HERO.dead || (typeof STORY !== 'undefined' && STORY.lockHero)) return; const from = (HERO.car ? HERO.car.pos : HERO.pos).clone();
  if (HERO.car) engine(false, 0);
  HERO.c.gun = null; HERO.c.aimDir = null; HERO = HERO === HEROES[0] ? HEROES[1] : HEROES[0]; CAM.from = from; CAM.swap = 2.2; heroGun(); SFX.click();
  toast('🔄 Now playing as ' + HERO.n + (HERO.stars ? ' (' + '★'.repeat(HERO.stars) + ')' : ''));
}

/* ---------- each frame ---------- */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; if (G.state === 'play' && !window.__noRender && raw < .5) dynTick(raw);
  try { step(dt); } catch (e) { console.error(e); }
  if (SEA.mat) SEA.mat.uniforms.uT.value = now / 1000;
  sky.position.copy(camera.position); sky.material.uniforms.uT.value = G.t;
  if (window.__noRender) return;
  if (COMP) COMP.render(); else renderer.render(scene, camera);
}
function step(dt) {
  if (G.state === 'menu' || !built) { // the menu: a slow helicopter view over the city
    const t = performance.now() / 1000 * .05; camera.position.set(Math.cos(t) * 260, 120, Math.sin(t) * 260); camera.lookAt(0, 20, 0); return; }
  if (G.state !== 'play') return;
  G.t += dt; const h = HERO;
  if (pressed('Tab')) swapHero();
  PLAYER.fireCd -= dt; PLAYER.aimT -= dt; gunTick(dt);
  // driving or walking
  if (h.car) {
    const K = IN.keys, v = h.car;
    let thr = (K.KeyW || K.ArrowUp || IN.tbtn.tGas ? 1 : 0) - (K.KeyS || K.ArrowDown || IN.tbtn.tBrake ? 1 : 0), steer = (K.KeyA || K.ArrowLeft ? 1 : 0) - (K.KeyD || K.ArrowRight ? 1 : 0);
    // iPad: the stick steers (gentle near the middle, full at the edge); pushing it up drives, pulling it down brakes
    if (IN.stick) { if (v.T.heli) { thr = -IN.tz; steer = -IN.tx; } else { steer = -Math.sign(IN.tx) * Math.pow(Math.min(1, Math.abs(IN.tx) * 1.15), 1.6); if (Math.abs(IN.tz) > .3 && !IN.tbtn.tGas && !IN.tbtn.tBrake) thr = clamp(-IN.tz * 1.3, -1, 1); } }
    const I = { thr, steer:clamp(steer, -1, 1), hb:!!(K.Space || IN.tbtn.tHb), boost:!!(K.ShiftLeft || K.ShiftRight || IN.tbtn.tBoost), up:K.Space || IN.tbtn.tUp ? 1 : 0, down:K.ControlLeft || K.KeyC || IN.tbtn.tDown ? 1 : 0 };
    if (v.T.heli) I.hb = false;
    carBrakeLights(v, I.thr < 0 || I.hb);
    if (!h.busted && CAM.swap <= 0) carDrive(v, dt, I); carPose(v); h.pos.copy(v.pos); { const g = carGear(v); engine(true, v.speed, g.rpm, g.n, v.boosting); }
    if (pressed('KeyE') && (!v.T.heli || v.alt < 2) && Math.abs(v.speed) < 12) heroExit();
  } else {
    if (CAM.swap <= 0) heroMove(dt); else animChar(h.c, dt, 0);
    const fireNow = GUNS[INV.cur].auto || TOUCH ? IN.fire || pressed('fire') : pressed('fire'); if (fireNow && CAM.swap <= 0) heroShoot(); else if (IN.fire && TOUCH) PLAYER.aimT = Math.max(PLAYER.aimT, .4);
    const nc = PROMPT.who === 'story' ? null : nearCar();   // standing at a mission contact: the tap starts the mission, not a car
    if (nc && !h.busted) { showPrompt(`${nc.ai ? '🚗 Take the ' : nc.T.heli ? '🚁 Fly the ' : nc.T.boat ? '🚤 Drive the ' : '🚗 Get in the '}${nc.T.n}${TOUCH ? '' : ' (E)'}`, 'car'); if (pressed('KeyE')) { heroEnter(nc); hidePrompt('car'); } }
    else hidePrompt('car');
  }
  // the other hero waits where you left them
  for (const o of HEROES) if (o !== h && !o.car) { o.c.pos.copy(o.pos); animChar(o.c, dt, 0); } else if (o !== h && o.car) { o.c.root.visible = false; carPose(o.car); }
  laterTick(); trafficTick(dt); pedTick(dt); copTick(dt); heistTick(dt); fxTick(dt); trcTick(dt); regionTick(dt); shellTick(dt); smokeTick(dt); fadeTick(dt); pickupTick(dt); heroHeal(dt); if (typeof storyTick === 'function') storyTick(dt); jobsTick(dt); fightTick(dt); netTick(dt);
  for (const v of CARS) if (!v.ai && !COPCARS.includes(v) && v !== h.car && (v.dead || (v.T.heli && v.alt > .1))) { if (v.T.heli && !v.dead) heliFly(v, dt, null); carPose(v); }
  touchMode(); camTick(dt); hudTick(dt);
  IN.press.KeyE = false; IN.press.Space = false; IN.press.tJump = false; IN.press.fire = false;
}

/* ---------- start up ---------- */
setupPost(); resize(); requestAnimationFrame(frame);
(async () => {
  await prepare(); UI.show(localStorage.getItem('gts_ok2') ? 'menu' : 'notice');
  // ?room=CODE from an invite link joins straight away
  const r = new URLSearchParams(location.search).get('room'); if (r && /^[A-Z0-9]{5}$/.test(r) && localStorage.getItem('gts_ok2')) startGame(r);
})();
window.__GTS = { G, HERO:() => HERO, HEROES, CARS, COPCARS, COPS, PEOPLE, WORLD, MONEY, startGame, step };

/* ---------- shared account (friends list, invites, cloud save) ---------- */
(() => {
  const SB_URL = 'https://drfazxushjlsmumphpkb.supabase.co', SB_KEY = 'sb_publishable_pX_ztQJ49PakWIihig4m1g_exzN71Ie';
  let acct = null;
  const loadSupabase = () => window.supabase ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js'; s.async = true; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  window.SOC_ADAPTER = {
    game:'gts',
    async getClient() { if (acct) return acct; await loadSupabase(); acct = window.supabase.createClient(SB_URL, SB_KEY, { auth:{ persistSession:true, autoRefreshToken:true, detectSessionInUrl:true } }); return acct; },
    visible:() => G.state === 'menu' && UI.cur === 'menu',
    myRoom:() => NETG.room || '',
    roomPlayers:() => [...NETG.peers.values()].map(q => q.n),
    async host() { if (NETG.room) return NETG.room; const c = newRoomCode(); await startGame(c); return NETG.room || ''; },
    async join(code) { if (G.state !== 'menu') quitGame(); await startGame(code); },
    onSignedIn() { cloudLoad(); }, onSignedOut() {},
  };
})();
// money follows your account when you're signed in
async function cloudSave() { try { const sb = window.SOC && SOC.user && await window.SOC_ADAPTER.getClient(); if (sb) await sb.rpc('soc_save_gts', { data:MONEY }); } catch (e) {} }
async function cloudLoad() { try { const sb = await window.SOC_ADAPTER.getClient(); const u = window.SOC && SOC.user; if (!u) return; const { data } = await sb.from('profiles').select('gts').eq('id', u.id).maybeSingle(); if (data && data.gts && (data.gts.bank || 0) > MONEY.bank) { Object.assign(MONEY, data.gts); saveMoney(); if (UI.cur === 'menu') UI.show('menu'); } } catch (e) {} }
/* what the admin's live feed shows for GTS */
window.KR_LIVE = () => { const h = HERO, p = h.car ? h.car.pos : h.pos; return { screen:G.state, x:Math.round(p.x), z:Math.round(p.z), half:WORLD.half || 900, hp:Math.round(h.hp || 0), stars:h.stars || 0, car:h.car ? h.car.T.n : '', mission:MIS ? MIS.d.n : '', hero:h.name || '' }; };
