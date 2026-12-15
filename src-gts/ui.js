/* ================= menus, HUD, minimap, touch buttons, camera ================= */
function toast(t) { const d = document.createElement('div'); d.textContent = t; $('toast').appendChild(d); setTimeout(() => d.remove(), 3200); while ($('toast').children.length > 3) $('toast').firstChild.remove(); }
let hintT = 0; function hint(t) { $('hint').textContent = t; hintT = 7; }
let bigT = 0; function big(t, s) { $('big').innerHTML = esc(t) + (s ? '<small>' + esc(s) + '</small>' : ''); $('big').classList.add('on'); bigT = 2.6; }
function bar(f) { const b = $('bar'); b.hidden = f < 0; if (f >= 0) b.firstChild.style.width = Math.min(100, f * 100) + '%'; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[c]);
const PROMPT = { who:null };
function showPrompt(t, who) { const p = $('prompt'); if (p.textContent !== t) p.textContent = t; p.hidden = false; PROMPT.who = who; }
function hidePrompt(who) { if (PROMPT.who === who) { $('prompt').hidden = true; PROMPT.who = null; } }
$('prompt').addEventListener('click', e => { e.stopPropagation(); IN.press.KeyE = true; });
$('prompt').addEventListener('touchstart', e => { IN.holdPrompt = true; }, { passive:true }); $('prompt').addEventListener('touchend', () => { IN.holdPrompt = false; });
$('prompt').addEventListener('mousedown', () => { IN.holdPrompt = true; }); addEventListener('mouseup', () => { IN.holdPrompt = false; });
$('pauseB').addEventListener('click', e => { e.stopPropagation(); openPause(); });

/* ---------- screens ---------- */
const UI = {
  show(name) { const el = $('ui'); if (!name) { el.hidden = true; el.innerHTML = ''; return; } el.hidden = false; el.innerHTML = this['s_' + name](); this.cur = name;
    el.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); audioInit(); SFX.click(); this.act(b.dataset.a, b.dataset.v); })); },
  s_notice() { return `<div class="menu"><div class="logo"><h1>GTS</h1><small>NEON BAY</small></div>
    <div class="panel notice"><h3>Before you play</h3><p>GTS is a <b>crime game</b> for players about <b>12 and up</b>. You can rob banks, steal cars and get into gunfights with the Vipers gang and the police.</p>
    <p class="d">No blood and no gore: people who are taken out fall over and fade away. Online, you only see your friends' characters (there is no chat).</p></div>
    <button class="big pri" data-a="ok">I understand. Let's go!</button></div>`; },
  s_menu() { return `<div class="menu"><div class="logo"><h1>GTS</h1><small>NEON BAY · COPS &amp; ROBBERS</small></div>
    <button class="big pri" data-a="play">▶ PLAY<small>Max and Rosa in Neon Bay: heists, chases, cars, boats and helicopters</small></button>
    <div class="row"><button class="big cy" data-a="host">👥 PLAY WITH FRIENDS<small>Make a room and share the code</small></button><button class="big" data-a="join">🔑 JOIN<small>Type a friend's code</small></button></div>
    <div class="panel"><h3>Your crew</h3><div class="stat"><span>Money in the bank</span><b>$${MONEY.bank.toLocaleString()}</b></div><div class="stat"><span>Heists done</span><b>${MONEY.heists}</b></div><div class="stat"><span>Best haul</span><b>$${(MONEY.best || 0).toLocaleString()}</b></div><div class="stat"><span>Story</span><b>${STORY.done2 ? 'All done! ' + ENDINGS2[STORY.done2].t : (STORY.q >= CH1 ? 'Chapter 2 · ' : 'Chapter 1 · ') + 'mission ' + (STORY.q + 1) + ' of ' + MISSIONS.length}</b></div><div class="stat"><span>Endings found</span><b>${Object.keys(STORY.endings).length} of 6</b></div></div>
    ${STORY.q > 0 || STORY.ending || STORY.done2 ? '<button data-a="restory">📖 Restart the story</button>' : ''}
    <div class="row"><button data-a="help">❓ How to play</button><button data-a="gfx">⚙ Graphics: ${['Fast', 'Nice', 'Best'][SET.q]}</button><a class="btn" href="/games" style="text-align:center;padding:10px;border-radius:14px;border:1px solid var(--line);color:var(--txt);text-decoration:none">🎮 Other games</a></div></div>`; },
  s_help() { return `<div class="menu"><div class="panel"><h3>How to play</h3>
    <p>💰 <b>Rob</b> the bank (green ring) or the diamond store (blue ring): stand in the ring and hold ${TOUCH ? 'the button' : '<b>E</b>'}. The alarm calls the police.</p>
    <p>🏠 <b>Stash</b> the cash at your garage (pink ring) once you've lost the police. Get busted and they take what you're carrying.</p>
    <p>⭐ <b>Wanted stars</b>: more stars = more police, roadblocks of cruisers, and at 4 stars a helicopter. Break their line of sight and stay hidden until the stars stop flashing.</p>
    <p>🚗 <b>Any car</b> can be yours (${TOUCH ? 'tap Get in' : '<b>E</b>'}), but taking one is a crime if someone sees. Boats are at the pier, helicopters on the helipad and a downtown roof.</p>
    <p>🔄 <b>Swap</b> between Max and Rosa any time (${TOUCH ? 'tap their names' : '<b>Tab</b>'}). Each has their own wanted level, so swapping is a great escape.</p>
    <p>📖 <b>Story</b>: Dex at the garage (yellow <b>!</b>) has missions to take Neon Bay back from the Vipers. Your choices make you a Hero or an Outlaw, and there are 4 endings.</p>
    <p>🔫 <b>Guns</b>: missions give you new guns. Buy bullets, armor and a silencer at the <b>gun shop</b>. A silencer is quiet: people far away don't hear it, great for sneaking.</p>
    <p>🚕 <b>Taxi</b>: get in any yellow taxi and passengers start calling. Get them there fast for a tip.</p>
    <p>⚑ <b>Races</b>: drive into a white flag ring and stop. Downtown Sprint, Highway Ring and Mountain Run.</p>
    <p>⤴ <b>Stunt jumps</b>: 5 yellow ramps around the map pay $500 the first time you fly off each.</p>
    <p>👕 <b>Fashion</b> (pink C) changes your hero's clothes and hair. ⌂ <b>Houses</b> for sale: stash cash there and wake up there.</p>
    <p>❤ From 2 stars the police shoot back. If you're taken out you wake up at the hospital and lose the cash you were carrying.</p>
    ${TOUCH ? '' : '<p class="d">Keys: WASD move/drive · mouse look · Shift sprint/boost · Space jump/handbrake · E get in/out, rob · Tab swap hero · click shoot · right-click aim · R reload · Q or 1-8 change gun · G grenade · C crouch (take cover behind things) · helicopter: W/S tilt, A/D turn, Space up, Ctrl/C down · Esc pause</p>'}</div>
    <button class="big" data-a="back">Back</button></div>`; },
  s_pause() { return `<div class="menu"><div class="logo"><h1 style="font-size:64px">PAUSED</h1></div>
    <button class="big pri" data-a="resume">▶ Resume</button>
    <button class="big" data-a="swap">🔄 Swap to ${esc(HEROES[HERO === HEROES[0] ? 1 : 0].n)}</button>
    ${NETG.room ? `<div class="panel"><h3>Room ${esc(NETG.room)}</h3><p class="d">Friends join with this code. ${NETG.peers.size} other player${NETG.peers.size === 1 ? '' : 's'} here.</p></div>` : ''}
    <div class="panel"><h3>Reputation</h3><p>${STORY.karma > 0 ? '😇 Hero' : STORY.karma < 0 ? '😈 Outlaw' : '😐 Neither'} (${STORY.karma > 0 ? '+' : ''}${STORY.karma})</p></div>
    <div class="row"><button data-a="help">❓ How to play</button><button data-a="quit">🏠 Main menu</button></div></div>`; },
  s_join() { return `<div class="menu"><div class="panel"><h3>Join a friend</h3><p class="d">Type the 5-letter room code your friend sees in their pause menu.</p><input id="code" maxlength="5" placeholder="ABCDE" style="width:100%;text-transform:uppercase;font-size:24px;text-align:center;letter-spacing:.3em"></div>
    <div class="row"><button class="big" data-a="back">Back</button><button class="big cy" data-a="joinGo">Join</button></div></div>`; },
  s_shop() { const row = (id, n, d, price, ok, note) => `<div class="it"><div><b>${esc(n)}</b><div class="d">${esc(d)}${note ? ' · ' + esc(note) : ''}</div></div><button class="cy" data-a="buy" data-v="${id}" ${ok && MONEY.bank >= price ? '' : 'disabled'}>$${price}</button></div>`;
    const ammo = Object.keys(AMMO).filter(k => GUN_ORDER.some(g => INV.guns[g] && GUNS[g].ammo === k));
    return `<div class="menu"><div class="logo"><h1 style="font-size:56px">GUN SHOP</h1><small>MONEY IN THE BANK: $${MONEY.bank.toLocaleString()}</small></div>
    <div class="panel shop">${SHOP.map(i => row(i.id, i.n, i.d, i.price, i.can(), !i.can() ? 'you have it' : '')).join('')}
    ${ammo.map(k => row(k, AMMO[k].n + ' ×' + AMMO[k].amt, 'You have ' + INV.ammo[k], AMMO[k].price, true)).join('')}</div>
    <button class="big pri" data-a="resume">Done</button></div>`; },
  s_ending2() { const E = ENDINGS2[STORY.done2]; return `<div class="menu end"><div class="panel" style="text-align:center"><small class="d" style="letter-spacing:.3em">CHAPTER 2 · THE END</small><h1 style="color:${E.c}">${esc(E.t)}</h1><p style="font-size:17px">${esc(E.s)}</p>
    <p class="d">Reward: $${E.cash.toLocaleString()} · Endings found: ${Object.keys(STORY.endings).length} of 6 · Restart the story from the main menu to try the others.</p></div>
    <button class="big pri" data-a="resume">▶ Keep playing Neon Bay</button></div>`; },
  s_clothes() { const h = HERO, o = heroOutfit(h), sw = (k, list) => list.map(c => `<button class="sw${o[k] === c ? ' on' : ''}" data-a="cl" data-v="${k}:${c}" style="background:#${c.toString(16).padStart(6, '0')}"></button>`).join('');
    const body = (o.b || 'm');
    return `<div class="menu"><div class="logo"><h1 style="font-size:56px">FASHION</h1><small>DRESSING ${esc(h.n.toUpperCase())} · $100 A CHANGE · BANK $${MONEY.bank.toLocaleString()}</small></div>
    <div class="panel clothes"><p><b>Top</b></p><div class="sws">${sw('shirt', CLOTHES.shirt)}</div><p><b>Trousers</b></p><div class="sws">${sw('pants', CLOTHES.pants)}</div><p><b>Shoes</b></p><div class="sws">${sw('shoes', CLOTHES.shoes)}</div>
    <p><b>Sleeves</b></p><div class="row">${CLOTHES.sleeve.map(v => `<button data-a="cl" data-v="sleeve:${v}" class="${(o.sleeve || 'long') === v ? 'cy' : ''}">${v === 'long' ? 'Long' : 'Short'}</button>`).join('')}</div>
    <p><b>Hair</b></p><div class="row">${HAIRS[body].map(v => `<button data-a="cl" data-v="hair:${v}" class="${o.hair === v ? 'cy' : ''}">${v}</button>`).join('')}</div><div class="sws">${sw('hairC', CLOTHES.hairC)}</div></div>
    <p class="d">Tip: press Tab to swap heroes and dress the other one too.</p><button class="big pri" data-a="resume">Done</button></div>`; },
  s_ending() { const E = ENDINGS[STORY.ending]; return `<div class="menu end"><div class="panel" style="text-align:center"><small class="d" style="letter-spacing:.3em">THE END</small><h1 style="color:${E.c}">${esc(E.t)}</h1><p style="font-size:17px">${esc(E.s)}</p>
    <p class="d">Reward: $${E.cash.toLocaleString()} · Endings found: ${Object.keys(STORY.endings).length} of 6</p><p><b>But it's not over… Chapter 2 is waiting. Go and see Dex.</b></p></div>
    <button class="big pri" data-a="resume">▶ Keep playing Neon Bay</button></div>`; },
  act(a, v) {
    if (a === 'ok') { try { localStorage.setItem('gts_ok2', '1'); } catch (e) {} this.show('menu'); }
    else if (a === 'play') startGame(null);
    else if (a === 'host') startGame('host');
    else if (a === 'join') this.show('join');
    else if (a === 'joinGo') { const c = ($('code').value || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length === 5) startGame(c); }
    else if (a === 'help') { this.ret = this.cur; this.show('help'); }
    else if (a === 'back') this.show(this.ret === 'pause' ? 'pause' : 'menu'), this.ret = null;
    else if (a === 'gfx') { SET.q = (SET.q + 1) % 3; saveSet(); location.reload(); }
    else if (a === 'resume') resume();
    else if (a === 'swap') { resume(); swapHero(); }
    else if (a === 'quit') quitGame();
    else if (a === 'buy') shopBuy(v);
    else if (a === 'cl') { const [k, val] = v.split(':'); clothesBuy(k, /^\d+$/.test(val) ? +val : val); }
    else if (a === 'restory') { storyReset(); this.show('menu'); }
  },
};
function openPause() { if (G.state !== 'play') return; G.state = 'paused'; UI.show('pause'); if (document.pointerLockElement) document.exitPointerLock(); }
function resume() { UI.show(null); G.state = 'play'; if (!TOUCH && canvas.requestPointerLock) canvas.requestPointerLock(); }
addEventListener('keydown', e => { if (e.code === 'Escape' && G.state === 'play' && TOUCH) openPause(); });

/* ---------- HUD ---------- */
function hudTick(dt) {
  const h = HERO;
  $('money').innerHTML = '$' + MONEY.bank.toLocaleString() + (h.cash ? '<small>carrying $' + h.cash.toLocaleString() + '</small>' : '');
  const st = '★★★★★'.split('').map((s, i) => `<i class="${i < h.stars ? 'on' : ''}">★</i>`).join(''); if ($('stars').dataset.s !== st) { $('stars').innerHTML = st; $('stars').dataset.s = st; }
  const who = HEROES.map((x, i) => `<button class="${x === HERO ? 'on' : ''}" data-h="${i}" style="color:${x.col}">${x.n}${x.stars ? ' ' + '★'.repeat(x.stars) : ''}</button>`).join('');
  if ($('who').dataset.s !== who) { $('who').innerHTML = who; $('who').dataset.s = who; $('who').querySelectorAll('button').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); if (HEROES[+b.dataset.h] !== HERO) swapHero(); })); }
  const v = h.car; $('veh').hidden = !v; if (v) { const g = carGear(v), road = !v.T.heli && !v.T.boat; $('veh').innerHTML = `<b>${Math.round(Math.abs(v.speed) * 3.6)}</b> km/h${road ? ` <span class="gear">${g.n}</span>` : ''}<br>${v.T.n} · ${'❤'.repeat(Math.max(1, Math.ceil(v.hp / 250)))}${v.T.heli ? ' · ' + Math.round(v.alt) + ' m up' : ''}${road ? `<div class="nos"><i style="width:${Math.round((v.nitro == null ? 1 : v.nitro) * 100)}%"></i></div><small>${TOUCH ? '🔥 BOOST' : 'Shift'} nitro · ${TOUCH ? 'DRIFT' : 'Space'} drift</small>` : ''}`; }
  $('xh').hidden = !!v || TOUCH && PLAYER.aimT <= 0 || !$('scope').hidden;
  // crouching behind something while people shoot at you
  if ((hudTick.ct = (hudTick.ct || 0) + dt) > .25) { hudTick.ct = 0; const foes = COPS.filter(q => !q.dead && q.c.gun).concat(ENEMIES.filter(q => !q.dead && q.alert)); const inC = !v && h.c.sneak && foes.some(q => q.c.pos.distanceTo(h.pos) < 60 && heroCover(q.c.pos)); $('cover').hidden = !inC; }
  if (TOUCH) { const b = $('tSneak'); if (b) b.classList.toggle('on', !!PLAYER.crouch); const n = $('tNade'); if (n) n.querySelector('small').textContent = 'THROW ×' + (INV.nades || 0); }
  $('hpB').style.width = Math.max(0, h.hp) + '%'; $('arB').style.width = (h.armor || 0) + '%'; $('arB').parentNode.style.visibility = h.armor > 0 ? 'visible' : 'hidden';
  const G = GUNS[INV.cur], w = v ? '' : `${G.icon} ${esc(G.n)}${INV.nades ? ` · 💣${INV.nades}` : ''}<br><b>${G.mag ? (PLAYER.reload > 0 ? '⟳' : INV.mag[INV.cur]) : ''}</b>${G.mag ? ' / ' + INV.ammo[G.ammo] : ''}<small>${TOUCH ? 'tap to change' : 'Q or 1-8 change · R reload'}</small>`;
  $('wpn').hidden = !!v; if ($('wpn').dataset.s !== w) { $('wpn').dataset.s = w; $('wpn').innerHTML = w; }
  if ((hintT -= dt) <= 0) $('hint').textContent = '';
  if ((bigT -= dt) <= 0) $('big').classList.remove('on');
  radarDraw(); guideTick();
}
/* where to go: an arrow at the top of the screen and a tall light beam on the spot (next contact, mission goal, race checkpoint or taxi stop) */
const GUIDE = { el:null, beam:null };
function guideTarget() {
  if (RACE.on && RACE.def) { const c = RACE.def.pts[Math.min(RACE.i, RACE.def.pts.length - 1)]; return { x:c[0], z:c[1], n:'🏁 Checkpoint' }; }
  if (TAXI.on && TAXI.step) { const t = TAXI.step === 1 ? TAXI.pick : TAXI.drop; return { x:t.x, z:t.z, n:TAXI.step === 1 ? '🚕 Pick up' : '🚕 Drop off' }; }
  if (MIS && MIS.tgt) return { x:MIS.tgt.x, z:MIS.tgt.z, n:'★ ' + (MIS.d.n || 'Mission') };
  if (!MIS && !STORY.done2) { const nx = MISSIONS[STORY.q], c = nx && !STORY.ending && CONTACTS[nx.giver]; if (c) return { x:c.mx, z:c.mz, n:'📖 Talk to ' + nx.giver }; }
  return null;
}
function guideTick() {
  if (!GUIDE.el) { const d = document.createElement('div'); d.id = 'guide'; d.style.cssText = 'position:fixed;left:50%;top:calc(58px + env(safe-area-inset-top));transform:translateX(-50%);z-index:6;pointer-events:none;display:flex;align-items:center;gap:8px;background:rgba(10,14,24,.72);border:1px solid rgba(255,210,63,.6);color:#fff;font:800 15px system-ui,sans-serif;padding:6px 14px 6px 8px;border-radius:999px;text-shadow:0 1px 2px #000'; d.innerHTML = '<span id="gArr" style="display:inline-block;font-size:24px;color:#ffd23f;transition:transform .1s">⬆</span><span id="gTx"></span>'; $('hud').appendChild(d); GUIDE.el = d; }
  const t = G.state === 'play' || G.state === 'paused' ? guideTarget() : null, h = HERO, p = h.car ? h.car.pos : h.pos;
  GUIDE.el.hidden = !t;
  if (!GUIDE.beam) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 160, 16, 1, true), new THREE.MeshBasicMaterial({ color:0xffd23f, transparent:true, opacity:.28, depthWrite:false, side:THREE.DoubleSide })); m.renderOrder = 5; scene.add(m); GUIDE.beam = m; }
  GUIDE.beam.visible = !!t && G.state === 'play';
  if (!t) return;
  const dx = t.x - p.x, dz = t.z - p.z, dist = Math.hypot(dx, dz);
  GUIDE.beam.position.set(t.x, floorY(t.x, t.z) + 80, t.z); GUIDE.beam.material.opacity = dist < 12 ? .12 : .28;
  const f = camera.getWorldDirection(new THREE.Vector3()), a = Math.atan2(dx, dz) - Math.atan2(f.x, f.z);
  $('gArr').style.transform = `rotate(${-a}rad)`;
  const s = t.n + ' · ' + (dist < 1000 ? Math.round(dist) + ' m' : (dist / 1000).toFixed(1) + ' km'); if ($('gTx').textContent !== s) $('gTx').textContent = s;
}
// minimap: turns with the camera; roads, the sea, the heist spots, your garage, police
function radarDraw() {
  const cv = $('radar'), g = cv.getContext('2d'), W = cv.width, R = W / 2, h = HERO, p = h.car ? h.car.pos : h.pos, range = h.car ? 260 : 160, k = (R - 6) / range;
  const cy = Math.cos(CAM.yaw), sy = Math.sin(CAM.yaw), map = (x, z) => { const dx = x - p.x, dz = z - p.z; return [R + (dx * cy - dz * sy) * k, R + (dx * sy + dz * cy) * k]; };
  g.clearRect(0, 0, W, W); g.save(); g.beginPath(); g.arc(R, R, R, 0, 7); g.clip(); g.fillStyle = '#2c4a2a'; g.fillRect(0, 0, W, W);
  // the sea
  { const a = map(WORLD.seaX, -2000), b = map(WORLD.seaX, 2000), c = map(3000, 2000), d = map(3000, -2000); g.fillStyle = '#1f5f8f'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.fill(); }
  g.strokeStyle = '#d9d2c8'; g.lineWidth = 10 * k; g.beginPath();
  for (const a of WORLD.lines) { let s = map(a, WORLD.lo), e = map(a, WORLD.hi); g.moveTo(...s); g.lineTo(...e); s = map(WORLD.lo, a); e = map(WORLD.hi, a); g.moveTo(...s); g.lineTo(...e); }
  g.stroke();
  // the highway, suburbs, mountain road and runway
  for (const r of REG.roads) { const s = map(r[0], r[1]), e = map(r[2], r[3]); if ((s[0] < -40 && e[0] < -40) || (s[0] > W + 40 && e[0] > W + 40) || (s[1] < -40 && e[1] < -40) || (s[1] > W + 40 && e[1] > W + 40)) continue; g.lineWidth = Math.max(2, r[4] * k); g.beginPath(); g.moveTo(...s); g.lineTo(...e); g.stroke(); }
  const dot = (x, z, col, r, txt) => { let [X, Y] = map(x, z); const L = Math.hypot(X - R, Y - R); if (L > R - 10) { X = R + (X - R) * (R - 10) / L; Y = R + (Y - R) * (R - 10) / L; } g.fillStyle = col; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); if (txt) { g.fillStyle = '#fff'; g.font = 'bold 20px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, X, Y + 1); } };
  const P = WORLD.places;
  if (P.bank && !(HEIST.cool.bank > G.t)) dot(P.bank.x, P.bank.z, '#20c060', 14, '$');
  if (P.jewel && !(HEIST.cool.jewel > G.t)) dot(P.jewel.x, P.jewel.z, '#1aa8d8', 14, '♦');
  if (P.hideout) dot(P.hideout.x, P.hideout.z, '#ff3fa4', h.cash ? 16 : 11, 'G');
  if (P.police) dot(P.police.x, P.police.z, '#3050ff', 10, 'P');
  if (P.guns) dot(P.guns.x, P.guns.z, '#ff5a3d', 10, '⌐');
  if (P.hospital) dot(P.hospital.x, P.hospital.z, '#fff', 10, '+');
  if (P.clothes) dot(P.clothes.x, P.clothes.z, '#ff6fb3', 10, 'C');
  for (const r of RACES) dot(r.x, r.z, '#ffffff', 9, '⚑');
  for (const H of HOUSES) dot(H.x, H.z, JOBS.owned[H.id] ? '#3ddc84' : '#ffd23f', 9, '⌂');
  if (TAXI.on && TAXI.step) { const t = TAXI.step === 1 ? TAXI.pick : TAXI.drop; dot(t.x, t.z, TAXI.step === 1 ? '#ffd23f' : '#3ddc84', 11, '🚕'); }
  if (RACE.on && RACE.def) { const c = RACE.def.pts[RACE.i]; if (c) dot(c[0], c[1], '#ffffff', 11, '◎'); }
  for (const e of ENEMIES) if (!e.dead && (e.alert || Math.hypot(e.c.pos.x - p.x, e.c.pos.z - p.z) < 50)) dot(e.c.pos.x, e.c.pos.z, e.boss ? '#57e07a' : '#ff3030', e.boss ? 9 : 6);
  if (MIS && MIS.tgt) dot(MIS.tgt.x, MIS.tgt.z, '#ffd23f', 12, '★');
  else if (!MIS) { const nx = MISSIONS[STORY.q], c = nx && !STORY.ending && CONTACTS[nx.giver]; if (c) dot(c.mx, c.mz, '#ffd23f', 12, '!'); }
  for (const v of COPCARS) if (!v.dead) dot(v.pos.x, v.pos.z, ((G.t * 4) | 0) % 2 ? '#ff3030' : '#3060ff', 7);
  for (const q of NETG.peers.values()) dot(q.pos.x, q.pos.z, '#ffd23f', 8);
  const o = HEROES.find(x => x !== HERO); if (o) { const op = o.car ? o.car.pos : o.pos; dot(op.x, op.z, o.col, 8); }
  g.restore(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 5; g.beginPath(); g.arc(R, R, R - 3, 0, 7); g.stroke();
  // you
  const a = (h.car ? h.car.yaw : h.yaw + Math.PI) - CAM.yaw; g.save(); g.translate(R, R); g.rotate(-a); g.fillStyle = HERO.col; g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -13); g.lineTo(-9, 10); g.lineTo(0, 5); g.lineTo(9, 10); g.closePath(); g.stroke(); g.fill(); g.restore();
}

/* ---------- touch buttons ---------- */
function touchButtons() {
  if (!TOUCH || $('tUse')) return;
  const R = 'right:calc(%Rpx + env(safe-area-inset-right));bottom:calc(%Bpx + env(safe-area-inset-bottom))', at = (r, b) => R.replace('%R', r).replace('%B', b);
  tbtn('tFire', '🔫<small>FIRE</small>', at(24, 40) + ';width:92px;height:92px', () => { IN.fire = true; IN.press.fire = true; }, () => { IN.fire = false; });
  tbtn('tAim', '🎯<small>AIM</small>', at(24, 236) + ';width:64px;height:64px');
  tbtn('tReload', '⟳<small>RELOAD</small>', at(112, 220) + ';width:58px;height:58px', () => gunReload());
  tbtn('tNade', '💣<small>THROW</small>', at(184, 160) + ';width:58px;height:58px', () => { IN.press.tNade = true; });
  tbtn('tSneak', '🧎<small>CROUCH</small>', at(196, 236) + ';width:58px;height:58px', () => { PLAYER.crouch = !PLAYER.crouch; });
  $('wpn').addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); gunCycle(1); }, { passive:false });
  tbtn('tJump', 'JUMP', at(124, 24), () => { IN.press.tJump = true; });
  tbtn('tSprint', '🏃<small>RUN</small>', at(34, 140));
  tbtn('tUse', '✋<small>USE</small>', at(130, 128), () => { IN.press.KeyE = true; });
  // driving
  tbtn('tGas', 'GAS', at(24, 40) + ';width:110px;height:110px;background:rgba(61,220,132,.55)');
  tbtn('tBrake', 'BRAKE', at(148, 24) + ';width:86px;height:86px;background:rgba(255,90,77,.5)');
  tbtn('tBoost', '🔥<small>BOOST</small>', at(34, 170) + ';width:80px;height:80px;background:rgba(255,140,40,.5)');
  tbtn('tHb', 'DRIFT', at(140, 128) + ';width:80px;height:80px');
  tbtn('tCam', '🎥<small>VIEW</small>', 'right:calc(20px + env(safe-area-inset-right));top:calc(372px + env(safe-area-inset-top));width:62px;height:62px', () => { IN.press.KeyV = true; });
  tbtn('tExit', '🚪<small>OUT</small>', 'right:calc(20px + env(safe-area-inset-right));top:calc(300px + env(safe-area-inset-top));width:62px;height:62px', () => { IN.press.KeyE = true; });
  // helicopter
  tbtn('tUp', '⬆<small>UP</small>', at(24, 140)); tbtn('tDown', '⬇<small>DOWN</small>', at(24, 40));
}
function touchMode() {
  if (!TOUCH) return; const h = HERO, m = h.car ? (h.car.T.heli ? 'heli' : 'car') : 'foot';
  const show = { foot:['tFire', 'tJump', 'tSprint', 'tUse', 'tAim', 'tReload', 'tNade', 'tSneak'], car:['tGas', 'tBrake', 'tBoost', 'tHb', 'tExit', 'tCam'], heli:['tUp', 'tDown', 'tExit'] }[m];
  for (const id of ['tFire', 'tAim', 'tReload', 'tNade', 'tSneak', 'tJump', 'tSprint', 'tUse', 'tGas', 'tBrake', 'tBoost', 'tHb', 'tExit', 'tCam', 'tUp', 'tDown']) { const b = $(id); if (b) b.hidden = !show.includes(id); }
}

/* ---------- camera ---------- */
CAM.shake = 0;
function camTick(dt) {
  const h = HERO, inv = 1;
  const zs = camera.fov / 62; CAM.yaw -= (IN.mdx * .0024 * SET.sens + IN.lookDX * .006) * zs; CAM.pitch -= (IN.mdy * .0022 * SET.sens + IN.lookDY * .005) * inv * zs; IN.mdx = IN.mdy = IN.lookDX = IN.lookDY = 0;
  CAM.pitch = clamp(CAM.pitch, -1.2, .5);
  const v = h.car;
  // the swap: up into the sky, across, and down (like a satellite view)
  if (CAM.swap > 0) { CAM.swap -= dt; const t = 1 - CAM.swap / 2.2, from = CAM.from, to = h.car ? h.car.pos : h.pos, k = t < .5 ? t * 2 : 1, j = t < .5 ? 0 : (t - .5) * 2;
    const up = Math.sin(Math.min(1, t * 1.25) * Math.PI) * 260 + 8; camera.position.set(lerp(from.x, to.x, j), up, lerp(from.z, to.z, j) + 20); camera.lookAt(lerp(from.x, to.x, j), 0, lerp(from.z, to.z, j)); return; }
  let target, dist, hgt;
  let carFov = 62;
  // driving views (V or the 🎥 button): 0 behind (always follows the car), 1 far behind, 2 bonnet (first person), 3 free look
  if (v && !v.T.heli && !v.T.boat && pressed('KeyV')) { SET.carCam = ((SET.carCam || 0) + 1) % 4; saveSet(); toast(['🎥 View: behind the car', '🎥 View: far behind', '🎥 View: bonnet (first person)', '🎥 View: free look'][SET.carCam]); }
  const cm = v && !v.T.heli && !v.T.boat ? (SET.carCam || 0) : 3;
  if (v && cm === 2) {   // bonnet view: sit just above the front of the car, looking where it goes
    const f = carFwd(v), sp = Math.abs(v.speed);
    const eye = v.pos.clone().addScaledVector(f, (v.T.hl || 2) * .35).setY(v.pos.y + (v.T.hw < .6 ? 1.55 : 1.35));
    camera.position.copy(eye); CAM.yaw = v.yaw; CAM.pitch = -.04;
    camera.lookAt(eye.clone().addScaledVector(f, 20).setY(eye.y - .6));
    const fov = 68 + Math.min(14, sp * .3) + (v.boosting ? 6 : 0); if (Math.abs(camera.fov - fov) > .1) { camera.fov = lerp(camera.fov, fov, Math.min(1, dt * 3)); camera.updateProjectionMatrix(); }
    v.g.visible = false; CAM.hid = v; return;
  }
  if (CAM.hid && (CAM.hid !== v || cm !== 2)) { CAM.hid.g.visible = true; CAM.hid = null; }
  if (v) { const sp = Math.abs(v.speed), road = !v.T.heli && !v.T.boat, f = carFwd(v);
    target = v.pos.clone().setY(v.pos.y + (v.T.heli ? 3 : 1.3)); if (road && v.speed > 0) target.addScaledVector(f, Math.min(sp * .1, 3.5));   // look a little ahead
    dist = v.T.heli ? 15 : v.T.boat ? 10 : (cm === 1 ? 10.5 : 6.6) + Math.min(3.2, sp * .065); if (cm === 1) hgt = 3.2; hgt = v.T.heli ? 4 : cm === 1 ? 3.2 : 1.9 + Math.min(.6, sp * .012);
    if (road) carFov = 62 + Math.min(18, sp * .36) + (v.boosting ? 7 : 0);
    // the view swings round behind the vehicle (faster at speed) unless you've just looked around yourself
    const behind = v.yaw, manual = IN.lookT > performance.now() || IN.locked && Math.abs(IN.lastMouse || 0) > 0;
    if (cm < 2 && road) { // behind / far behind: always swings back behind the car, even when stopped, and quickly after you look around
      const k = manual ? 0 : Math.min(1, dt * (Math.abs(v.speed) > 1 ? 4 + sp * .08 : 2.5)); CAM.yaw += angDiff(behind, CAM.yaw) * k; if (!manual) CAM.pitch = lerp(CAM.pitch, cm === 1 ? -.24 : -.14, Math.min(1, dt * 3)); }
    else if (Math.abs(v.speed) > 3 && !manual) { CAM.yaw += angDiff(behind, CAM.yaw) * Math.min(1, dt * (2.2 + sp * .06)); if (road) CAM.pitch = lerp(CAM.pitch, -.14, Math.min(1, dt * 2)); }
    if (road && sp > 30) CAM.shake = Math.max(CAM.shake, (sp - 30) * .002);
  } else { target = h.pos.clone().setY(h.pos.y + 1.5); dist = PLAYER.ads ? 2.3 : PLAYER.aimT > 0 ? 3.8 : 6.8; hgt = PLAYER.ads ? .35 : 1.1; }
  // aiming down the sights zooms in (the sniper rifle a lot); recoil kicks the view up
  const zoom = !v && PLAYER.ads ? (GUNS[INV.cur].zoom ? 16 : 48) : carFov; if (Math.abs(camera.fov - zoom) > .1) { camera.fov = lerp(camera.fov, zoom, Math.min(1, dt * (v ? 3 : 12))); camera.updateProjectionMatrix(); }
  $('scope').hidden = !(PLAYER.ads && GUNS[INV.cur].zoom && camera.fov < 30);
  if (CAM.kick) { CAM.pitch += CAM.kick * .6; CAM.kick *= .6; if (CAM.kick < .001) CAM.kick = 0; }
  const cp = Math.cos(CAM.pitch), off = new V3(Math.sin(CAM.yaw) * cp, -Math.sin(CAM.pitch), Math.cos(CAM.yaw) * cp).multiplyScalar(dist);
  const side = !v && PLAYER.aimT > 0 ? new V3(Math.cos(CAM.yaw), 0, -Math.sin(CAM.yaw)).multiplyScalar(PLAYER.ads ? -.75 : -.9) : new V3();
  const want = target.clone().add(off).add(side); want.y += hgt;
  // don't go through buildings: pull in if a wall is between
  if (!v || !v.T.heli) for (let k = 1; k <= 4; k++) { const q = target.clone().lerp(want, k / 4); for (const b of colNear(q.x, q.z)) if (b.tag !== 'lamp' && b.tag !== 'tree' && q.x > b.x0 && q.x < b.x1 && q.z > b.z0 && q.z < b.z1 && q.y < b.y1) { want.copy(target.clone().lerp(want, (k - 1) / 4 + .02)); k = 9; break; } }
  want.y = Math.max(want.y, floorY(want.x, want.z) + .4);
  camera.position.lerp(want, Math.min(1, dt * (v ? 10 : 14)));
  if (CAM.shake > 0) { CAM.shake -= dt; camera.position.x += rnd(-1, 1) * CAM.shake * .4; camera.position.y += rnd(-1, 1) * CAM.shake * .4; }
  camera.lookAt(target.clone().add(side));
  // the sun's shadow box follows you
  sunL.position.copy(target).addScaledVector(SUN, 300); sunL.target.position.copy(target);
}
