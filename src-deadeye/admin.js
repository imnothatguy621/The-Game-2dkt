/* ================= admin mod menu (only for accounts on the server's admin list: window.KR_ADMIN) =================
   Combat hacks only work in matches against bots (not online), so other players are never affected. */
const MOD = (() => {
  // combat mods (god mode, see-through-walls…) last only until the page is closed, so they are never left on by accident;
  // only "Unlock everything" is remembered
  let S = {}; try { const o = JSON.parse(localStorage.getItem('dp_mod') || '{}') || {}; if (o.unlock) S.unlock = true; } catch (e) {}
  const save = () => { try { localStorage.setItem('dp_mod', JSON.stringify({ unlock:!!S.unlock })); } catch (e) {} };
  const admin = () => !!window.KR_ADMIN;
  // combat hacks are fine whenever no other real person is in your match (bots only), online or not
  const offline = () => ![...M.ents.values()].some(e => e !== ME && !e.bot && !e.isBot);
  return {
    S, save, admin,
    on(k) { return admin() && !!S[k]; },
    // combat hacks: matches with only bots, or online with Admin abuse on (everyone in the match is told)
    fight(k) { return admin() && !!S[k]; },   // works in every match; online, the match is told (see abuseAnnounce)
    alone:offline,
  };
})();
const ALLG = WDEF.filter(w => w.slot !== 'util' && !w.admin).map(w => w.id);
const MOD_LIST = [
  ['god', 'God mode', 'Nothing can KO you', true, '🛡', 'Combat'],
  ['oneshot', 'One-shot KOs', 'Every hit is a headshot KO', true, '💥', 'Combat'],
  ['ammo', 'Infinite ammo', 'No reloading, unlimited gadgets', true, '♾', 'Combat'],
  ['rapid', 'Rapid fire', 'Shoot as fast as you can tap', true, '⚡', 'Combat'],
  ['allguns', 'Every weapon', 'Q cycles through every gun', true, '🔫', 'Combat'],
  ['speed', 'Super speed', 'Run 1.7× faster', true, '🏃', 'Movement'],
  ['jump', 'Super jump', 'Jump much higher', true, '🦘', 'Movement'],
  ['moon', 'Moon gravity', 'Float through the air', true, '🌙', 'Movement'],
  ['walls', 'See through walls', 'Players show through walls', true, '👁', 'Vision'],
  ['aim', 'Aimbot', 'Your aim locks onto the nearest enemy you can see', true, '🎯', 'Combat'],
  ['freeze', 'Freeze bots', 'Bots stand still', true, '🧊', 'Match'],
  ['spec', 'Spectate', 'Leave the fight and watch: you are hidden and can\'t be hit. Tap the screen (or click) to switch player. Everyone is told an admin is watching', false, '👁', 'Admin abuse'],
  ['unlock', 'Unlock everything', 'Every gun, camo, reticle and shop item', false, '🔓', 'Unlocks'],
];

/* ---------- hooks into the game ---------- */
{
  const _ad = applyDamage;
  applyDamage = function (T, attacker, dmg, info) { if (T === ME && MOD.fight('god')) return; return _ad.apply(this, arguments); };
  const _dmg = M.damage;
  M.damage = function (attacker, target, dmg, info) { if (attacker === 'me' && MOD.fight('oneshot') && !info.melee) { dmg = 999; info = Object.assign({}, info, { head:true }); } return _dmg.call(this, attacker, target, dmg, info); };
  const _bt = botThink;
  botThink = function (e, dt) { if (MOD.fight('freeze')) { e.vel.set(0, e.vel.y, 0); e.scoped = false; botMove(e, new V3(), dt, WBY[e.w] || WBY.scout, 0); return; } return _bt(e, dt); };
  const _mp = movePlayer;
  movePlayer = function (dt, pad) {
    const sp = G.rules.speed, gr = G.rules.gravity, jp = MOVE.jump;
    if (MOD.fight('speed')) G.rules.speed = (sp || 1) * 1.7;
    if (MOD.fight('moon')) G.rules.gravity = (gr || 1) * .4;
    if (MOD.fight('jump')) MOVE.jump = jp * 1.9;
    try { return _mp(dt, pad); } finally { G.rules.speed = sp; G.rules.gravity = gr; MOVE.jump = jp; }
  };
  const _own = PROG.owns, _camo = PROG.camoOk;
  PROG.owns = id => MOD.on('unlock') || _own(id);
  PROG.camoOk = (id, c) => MOD.on('unlock') || _camo(id, c);
  // per-frame hacks
  const _step = simStep;
  simStep = function (dt, now) {
    _step(dt, now);
    if (G.state !== 'play') return;
    const w = WEAP.cur();
    if (MOD.fight('ammo') && w.mag) { WEAP.ammo[w.id] = w.mag; WEAP.reloadT = 0; if (WEAP.util) { WEAP.utilN = WBY[WEAP.util].util.n; } WEAP.abilT = 0; }
    if (MOD.fight('rapid')) WEAP.cd = Math.min(WEAP.cd, .07);
    // aimbot: turn your view onto the head of the closest enemy in view (in front of you, not behind walls)
    if (MOD.fight('aim') && ME.alive) { const eye = ME.pos.clone().setY(ME.pos.y + (ME.eyeH || 1.62)); let best = null, bs = 1e9;
      for (const e of M.ents.values()) { if (e === ME || !e.alive || e.out || e.inBus || (G.rules.teams && M.sameTeam(e.id, ME.id))) continue;
        const h = e.pos.clone().setY(e.pos.y + (e.eyeH || 1.62) - .05), d = h.clone().sub(eye), L = d.length(); if (L > 160) continue;
        const yaw = Math.atan2(-d.x, -d.z), pit = Math.asin(clamp(d.y / L, -1, 1)); let dy = yaw - ME.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        const off = Math.hypot(dy, pit - ME.pitch); if (off > .7) continue; const sc = off * 4 + L / 60; if (sc < bs && lineOfSight(eye, h)) { bs = sc; best = { yaw:ME.yaw + dy, pit }; } }
      if (best) { const k = Math.min(1, dt * 18); ME.yaw += (best.yaw - ME.yaw) * k; ME.pitch += (best.pit - ME.pitch) * k; } }
    // every weapon: Q / ⇄ cycles through the whole arsenal
    if (MOD.fight('allguns') && !G.rules.gungame && WEAP.slots.length !== ALLG.length) { WEAP.slots = ALLG.slice(); for (const id of ALLG) if (WEAP.ammo[id] == null) WEAP.ammo[id] = WBY[id].mag; WEAP.slot = Math.max(0, ALLG.indexOf(ME.w)); equipVM(); }
    if (!MOD.fight('allguns') && WEAP.slots.length === ALLG.length) resetWeapons(G.rules.oitc);
  };
}

/* ---------- the panel ---------- */
function modPanel(open) {
  let p = document.getElementById('modp');
  if (!open || !MOD.admin()) { if (p) p.remove(); return; }
  if (!p) { p = document.createElement('div'); p.id = 'modp'; document.body.appendChild(p); }
  const live = G.state === 'play' || G.state === 'paused', alone = MOD.alone(), br = live && G.rules.br;
  const tog = ([k, n, d, fight, ic]) => `<button class="mtog ${MOD.S[k] ? 'on' : ''}" data-mod="${k}"><span class="mic">${ic}</span><span class="mtx"><b>${n}</b><small>${d}</small></span><i class="msw"><s></s></i></button>`;
  const groups = [...new Set(MOD_LIST.map(m => m[5]))];
  const act = (k, ic, n, ok = true) => ok ? `<button class="mact" data-m="${k}"><span>${ic}</span>${n}</button>` : '';
  p.innerHTML = `<div class="mbox">
    <div class="mhd"><b>🛠 Mods</b><span class="mtag">ADMIN</span><button data-m="x" aria-label="Close">✕</button></div>
    ${live && !alone ? '<p class="mwarn">😈 Real players are here: your combat mods work, and everyone is told an admin has powers on.</p>' : '<p class="mnote">Combat mods work in every match. In online matches, everyone is told.</p>'}
    ${groups.map(g => `<h4>${g}</h4><div class="mgrid">${MOD_LIST.filter(m => m[5] === g).map(tog).join('')}</div>`).join('')}
    <h4>Quick actions</h4><div class="macts">
      ${act('c10', '◆', '+10,000 credits')}${act('d5', '🪙', '+5,000 D-Bucks')}
      ${act('tower', '⛰', 'Teleport up high', live && !br)}${act('bot', '🤖', 'Add a bot', live && alone && M.authority)}${act('win', '🏆', 'Win this match', live && alone && M.authority)}
      ${act('mats', '🪵', 'Max building materials', br)}${act('leg', '🟨', 'Legendary loot here', br)}${act('storm', '⛈', 'Pause the storm', br && alone)}${act('spr', '✨', 'Get every Sprite', br)}
    </div></div>`;
  p.querySelectorAll('[data-mod]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const k = b.dataset.mod; MOD.S[k] = !MOD.S[k]; MOD.save(); if (MOD_LIST.some(m => m[0] === k && m[3])) abuseCheck(); if (k === 'spec') specToggle(!!MOD.S.spec); b.classList.toggle('on', !!MOD.S[k]); if (k === 'unlock' && UI.cur) UI.refresh(); sfx('click', .6); }));
  p.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); const a = b.dataset.m;
    if (a === 'x') modPanel(false);
    else if (a === 'c10') { PROG.data.credits += 10000; PROG.save(); UI.toast('Credits added'); if (UI.cur) UI.refresh(); }
    else if (a === 'd5' && typeof SHOP !== 'undefined') { SHOP.d().dbucks += 5000; PROG.save(); UI.toast('🪙 D-Bucks added'); if (UI.cur) UI.refresh(); }
    else if (a === 'tower') { const hs = HILLS.slice().sort((a, b) => b.y - a.y), h = hs[(Math.random() * Math.min(2, hs.length)) | 0] || { x:0, y:0, z:0 }; ME.pos.set(h.x, floorAt(h.x, h.z, h.y + 1, .3), h.z); ME.vel.set(0, 0, 0); modPanel(false); }
    else if (a === 'bot' && MOD.alone() && M.authority) { addBot(G.rules.teams ? 1 : 0); UI.toast('Bot added'); }
    else if (a === 'win' && MOD.alone() && M.authority) { modPanel(false); endMatch(G.rules.teams ? ME.team : 'me'); }
    else if (a === 'mats' && G.rules.br) { BR.res = { wood:999, brick:999, metal:999 }; brInvHUD(); UI.toast('🪵🧱⚙️ 999 of each'); }
    else if (a === 'leg' && G.rules.br) { for (let i = 0; i < 3; i++) brDrop({ kind:'gun', id:pick(BR_GUNS), r:4, x:ME.pos.x + Math.cos(i * 2.1) * 2, y:ME.pos.y, z:ME.pos.z + Math.sin(i * 2.1) * 2 }); UI.toast('Legendary loot dropped next to you'); modPanel(false); }
    else if (a === 'storm' && G.rules.br && BR.storm) { BR.storm.t = 1e9; BR.storm.shrinking = false; UI.toast('Storm paused'); }
    else if (a === 'spr' && G.rules.br) { const ks = Object.keys(SPRITES); ks.forEach((k, i) => brDrop({ kind:'sprite', id:k, x:ME.pos.x + Math.cos(i * 1.6) * 3, y:ME.pos.y, z:ME.pos.z + Math.sin(i * 1.6) * 3, wait:performance.now() + 1500 })); UI.toast('All four Sprites are next to you'); modPanel(false); }
  }));
  p.onclick = e => { if (e.target === p) modPanel(false); };
}
// a 🛠 button on screen for admins (menu and in matches); N key on a keyboard (M opens the Battle Royale map)
{
  const b = document.createElement('button'); b.id = 'modBtn'; b.type = 'button'; b.textContent = '🛠 Mods (N)'; b.hidden = true;
  b.addEventListener('click', e => { e.stopPropagation(); if (G.state === 'play' && !G.online) openPause(); if (document.pointerLockElement) document.exitPointerLock(); modPanel(true); });
  document.body.appendChild(b);
  // the button lights up and lists the mods that are on, so you always know when hacks are active
  const show = () => { b.hidden = !MOD.admin() || G.state === 'play' || G.state === 'paused' || G.state === 'dead' || (UI.cur && UI.cur !== 'menu'); /* only on the home screen; in matches it is in the pause menu */ if (!MOD.admin()) modPanel(false);
    const on = MOD_LIST.filter(m => m[3] && MOD.S[m[0]]).map(m => m[1]);
    b.textContent = on.length ? '🛠 Mods ON: ' + (on.length > 2 ? on.length + ' active' : on.join(', ')) : '🛠 Mods (N)'; b.classList.toggle('modOn', on.length > 0); };
  addEventListener('kr-admin', show); setInterval(show, 1000); show();
  addEventListener('keydown', e => { if (e.code === 'KeyN' && MOD.admin() && !/INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) { if (document.getElementById('modp')) modPanel(false); else { if (document.pointerLockElement) document.exitPointerLock(); modPanel(true); } } });
}

/* ---------- Admin abuse is never secret: the whole match is told when it goes on or off ---------- */
function abuseAnnounce() {
  const on = !!MOD.S.abuse, name = PROG.name();
  if (on) UI.toast('Admin has locked in');
  if (NET.role !== 'off') NET.send({ t:'abuse', on, name });
}
NETX.abuse = (m, from, e) => { if (m.spec) { UI.toast(`👁 Admin ${String(m.name).slice(0, 20)} is spectating`); if (from != null) NET.bcast(m, from); return; } if (m.on) UI.toast('Admin has locked in'); if (from != null) NET.bcast(m, from); };
// joining a match with it already on: say so
// any combat mod on in an online match: everyone there is told (when it goes on, when someone joins, and when it goes off)
const anyCombat = () => MOD_LIST.some(m => m[3] && MOD.S[m[0]]) || (typeof WEAP !== 'undefined' && WEAP.slots && WEAP.slots.some(id => WBY[id] && WBY[id].admin));
let abuseRoom = '', abuseWas = false;
function abuseCheck() { const on = MOD.admin() && anyCombat(); MOD.S.abuse = on; const r = NET.role !== 'off' && NET.code ? NET.role + NET.code + NET.conns.size : '';
  if (on && r && r !== abuseRoom) { abuseRoom = r; abuseAnnounce(); } else if (!on && abuseWas && r) { abuseRoom = ''; abuseAnnounce(); } if (!on) abuseRoom = ''; abuseWas = on; }
setInterval(abuseCheck, 3000);

/* ---------- Spectate: the admin leaves the fight (counted as out, so not drawn and can't be hit) and the camera follows players ---------- */
const SPEC = { on:false, i:0, el:null, t:0 };
function specList() { const all = [...M.ents.values()].filter(e => e !== ME && !e.inBus), live = all.filter(e => e.alive); return live.length ? live : all; }
function specToggle(on) {
  SPEC.on = on;
  if (on) { ME.alive = false; ME.out = true; ME.hp = 0; SPEC.i = 0; if (document.pointerLockElement) document.exitPointerLock();
    if (!SPEC.el) { const d = document.createElement('div'); d.id = 'specBar'; d.style.cssText = 'position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:60;display:flex;gap:8px;align-items:center;background:rgba(10,14,24,.85);color:#fff;font:700 15px system-ui,sans-serif;padding:8px 10px;border-radius:14px;border:1px solid #ffd23f';
      d.innerHTML = '<button data-s="-1" style="font:inherit;padding:8px 12px;border-radius:10px;border:0;background:#2f7cff;color:#fff">◀</button><span id="specName" style="min-width:150px;text-align:center"></span><button data-s="1" style="font:inherit;padding:8px 12px;border-radius:10px;border:0;background:#2f7cff;color:#fff">▶</button><button data-s="fp" style="font:inherit;padding:8px 12px;border-radius:10px;border:0;background:#6c5cff;color:#fff" id="specFp">🎥 Their eyes</button><button data-s="x" style="font:inherit;padding:8px 12px;border-radius:10px;border:0;background:#5a1424;color:#fff">Stop</button>';
      d.addEventListener('pointerdown', e => { e.stopPropagation(); const b = e.target.closest('[data-s]'); if (!b) return; if (b.dataset.s === 'x') { MOD.S.spec = false; specToggle(false); modPanel(false); } else if (b.dataset.s === 'fp') { SPEC.fp = !SPEC.fp; $('specFp').textContent = SPEC.fp ? '🎥 Behind them' : '🎥 Their eyes'; } else { SPEC.i += +b.dataset.s; SPEC.follow = null; } });
      document.body.appendChild(d); SPEC.el = d; }
    SPEC.el.hidden = false; UI.toast('👁 Spectating. ◀ ▶ to switch player');
    if (NET.role !== 'off') NET.send({ t:'abuse', on:true, name:PROG.name(), spec:true });
  } else {
    if (SPEC.el) SPEC.el.hidden = true;
    ME.out = false; if (G.state !== 'over' && G.state !== 'menu' && !G.rules.br) { spawnEnt(ME); NET.send({ t:'spawn', id:M.gid('me') }); }
    else if (G.rules.br) UI.toast('Spectate off. In Battle Royale you stay out until the next match.');
  }
}
{
  // the spectate camera runs every frame, even while the game is paused (freeing the mouse to use the buttons pauses it on a computer)
  let specT = performance.now();
  function specFrame() {
    const now = performance.now(), dt = Math.min(.1, (now - specT) / 1000); specT = now;
    if (!SPEC.on) return;
    if (!MOD.admin()) { specToggle(false); return; }
    ME.alive = false; ME.out = true;
    const L = specList(); if (!L.length) { $('specName') && ($('specName').textContent = 'Nobody to watch'); return; }
    let e = L[((SPEC.i % L.length) + L.length) % L.length];
    if (SPEC.follow) { const f = L.find(x => x.name && x.name.toLowerCase() === SPEC.follow.toLowerCase()); if (f) { e = f; SPEC.i = L.indexOf(f); } }
    const n = (e.bot ? '🤖 ' : '👤 ') + e.name + ' · ' + Math.max(0, Math.round(e.hp)) + ' HP'; if ($('specName').textContent !== n) $('specName').textContent = n;
    // over the shoulder, a little behind and above
    const yaw = e.yaw || 0, back = new V3(Math.sin(yaw), 0, Math.cos(yaw)), want = e.pos.clone().addScaledVector(back, 3.6).add(new V3(0, 2.3, 0));
    SPEC.cam = SPEC.cam || want.clone(); SPEC.cam.lerp(want, Math.min(1, dt * 6));
    SPEC.look = e.pos.clone().add(new V3(0, 1.4, 0)).addScaledVector(back, -4);
    // first person: sit in their head and look where they look (their aim is part of the match data)
    SPEC.fpOn = !!SPEC.fp; if (SPEC.fp) { const eye = e.pos.clone().add(new V3(0, e.crouch ? 1.15 : 1.6, 0)), p = e.pitch || 0, dir = new V3(-Math.sin(yaw) * Math.cos(p), Math.sin(p), -Math.cos(yaw) * Math.cos(p)); SPEC.cam.copy(eye); SPEC.look = eye.clone().add(dir); SPEC.fpEnt = e; } else SPEC.fpEnt = null;
  }
  // the camera is set right before each picture is drawn, after the game has put it where the (hidden) admin is
  const _pr = present;
  present = function () { try { specFrame(); } catch (e) {} if (SPEC.on && SPEC.cam) { camera.position.copy(SPEC.cam); camera.lookAt(SPEC.look); } const fe = SPEC.on && SPEC.fpOn && SPEC.fpEnt && SPEC.fpEnt.av; if (fe) fe.root.visible = false; vmScene.visible = !SPEC.on; return _pr.apply(this, arguments); };
  addEventListener('pointerdown', e => { if (SPEC.on && G.state === 'play' && e.target.tagName === 'CANVAS') SPEC.i++; });
}


/* status note for the admin's spectate / live-view links, so a new tab never just looks like normal Deadeye */
function specNote(t, bad) {
  let d = document.getElementById('specNote');
  if (!t) { if (d) d.remove(); return; }
  if (!d) { d = document.createElement('div'); d.id = 'specNote'; d.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:100005;background:rgba(10,14,24,.92);border:1px solid #ffd23f;color:#fff;font:700 16px system-ui,sans-serif;padding:16px 22px;border-radius:16px;text-align:center;max-width:90vw'; document.body.appendChild(d); }
  d.style.borderColor = bad ? '#ff4d6a' : '#ffd23f'; d.textContent = t;
}
function specWaitWhy(t0) {
  const s = (Date.now() - t0) / 1000;
  if (typeof ASSETS === 'undefined' || !ASSETS.ready) return ['Loading Deadeye…'];
  if (!window.SOC || !SOC.user) return s > 6 ? ['Sign in with your admin account in this tab first (it opens signed out if the browser blocked the sign-in).', true] : ['Checking your account…'];
  if (!window.KR_ADMIN) return s > 10 ? ['This account is not an admin, so it can\'t spectate.', true] : ['Checking you are an admin…'];
  return null;
}
/* ---------- /deadeye?spec=CODE: the admin page's Spectate button. Join that room and watch straight away ---------- */
{
  const want = (/[?&]spec=([A-Za-z0-9_-]{2,32})/.exec(location.search) || [])[1];
  const followQ = ((/[?&]follow=([^&]+)/.exec(location.search) || [])[1] || ''), fpQ = /[?&]fp=1/.test(location.search);   // read now: the address is cleaned up once we join
  if (want) {
    const t0 = Date.now(); let joined = false;
    const tick = setInterval(() => {
      if (Date.now() - t0 > 60000) { clearInterval(tick); specNote(joined ? 'Could not join their match. It may have ended, or they left.' : (specWaitWhy(t0) || ['Could not join that match.'])[0], true); return; }
      const why = specWaitWhy(t0); if (why) { specNote(why[0], why[1]); return; }
      if (!joined) specNote('👁 Joining their match to spectate…'); else specNote('👁 Joining their match… (they need to be in an online match)');
      if (!joined) { joined = true; UI.toast('👁 Joining the match to spectate…'); try { netJoin(want); } catch (e) { joined = false; } return; }
      if (NET.role === 'guest' && (G.state === 'play' || G.state === 'paused')) {
        clearInterval(tick); specNote(null); setTimeout(() => { MOD.S.spec = true; specToggle(true); const fl = followQ; if (fl) { SPEC.follow = decodeURIComponent(fl); if (fpQ) { SPEC.fp = true; const b = $('specFp'); if (b) b.textContent = '🎥 Behind them'; } UI.toast('👁 Watching ' + SPEC.follow); } }, 1200);
        try { history.replaceState(null, '', location.pathname); } catch (e) {}
      }
    }, 700);
  }
}

/* ---------- /deadeye?view=WATCHID&name=NAME: see a watched player's screen, live, in ANY match (bots too) ----------
   Their game sends its camera and the players around it ~10 times a second; this page loads the same map
   and redraws the scene from their camera. Only for admins. They are shown "an admin is watching". */
const VIEW = { on:false, id:null, ch:null, last:null, map:null, ents:new Map(), t:0, el:null };
{
  const want = (/[?&]view=(\d{1,12})/.exec(location.search) || [])[1], who = decodeURIComponent((/[?&]name=([^&]+)/.exec(location.search) || [])[1] || '');
  if (want) {
    VIEW.id = want;
    const t0 = Date.now();
    const boot = setInterval(async () => {
      if (Date.now() - t0 > 60000) { clearInterval(boot); specNote((specWaitWhy(t0) || ['Could not open the live view.'])[0], true); return; }
      const why = specWaitWhy(t0); if (why || !window.SOC_ADAPTER) { specNote(why ? why[0] : 'Loading…', why && why[1]); return; }
      specNote(null);
      clearInterval(boot);
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
      const c = (window.SOC && SOC.sb) || await SOC_ADAPTER.getClient();
      VIEW.on = true; document.body.classList.add('kr-viewing');
      const css = document.createElement('style'); css.textContent = 'body.kr-viewing #hud, body.kr-viewing #touch, body.kr-viewing #ui { display:none !important }'; document.head.appendChild(css);
      const el = document.createElement('div'); el.id = 'viewBar'; el.style.cssText = 'position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);z-index:9500;background:rgba(10,14,24,.85);border:1px solid #ffd23f;color:#fff;font:700 15px system-ui,sans-serif;padding:8px 14px;border-radius:14px;display:flex;gap:14px;align-items:center';
      el.innerHTML = `<span>📡 <b id="vName"></b></span><span id="vStat" style="color:#ffd23f">connecting…</span><span id="vInfo" style="font-weight:600;opacity:.85"></span>`; document.body.appendChild(el); VIEW.el = el;
      $('vName').textContent = who || 'player';
      VIEW.ch = c.channel('krw-' + want, { config:{ broadcast:{ self:false } } }).on('broadcast', { event:'v' }, ({ payload }) => { VIEW.last = payload; VIEW.t = performance.now(); })
        .subscribe(st => { if (st === 'SUBSCRIBED') VIEW.ch.send({ type:'broadcast', event:'view', payload:{} }); });
      setInterval(() => { if (VIEW.ch) VIEW.ch.send({ type:'broadcast', event:'view', payload:{} }); }, 2000);   // "still watching"
      if (document.pointerLockElement) document.exitPointerLock();
    }, 600);
  }
  // set up the same map and mode they are in
  function viewScene(p) {
    if (VIEW.map === p.map + p.mode) return;
    VIEW.map = p.map + p.mode;
    for (const id of [...VIEW.ents.keys()]) removeEnt('v_' + id); VIEW.ents.clear();
    try { startMatch(p.mode in MODES ? p.mode : 'ffa', { map:p.map }, false); } catch (e) { console.warn(e); }
    for (const id of [...M.ents.keys()]) if (id !== 'me') removeEnt(id);
    ME.alive = false; ME.out = true; G.state = 'play';
  }
  const _st = simStep;
  simStep = function (dt, now) {
    if (!VIEW.on) return _st(dt, now);
    const p = VIEW.last, age = (performance.now() - VIEW.t) / 1000;
    const stat = $('vStat'); if (stat) stat.textContent = !p ? 'waiting for them to play…' : age < 2 ? '● LIVE' : `paused ${Math.round(age)} s`;
    if (!p || !p.map) { const i = $('vInfo'); if (i && p) i.textContent = 'in the menus'; return; }
    viewScene(p);
    ME.alive = false; ME.out = true;
    const m = p.me || {}, i = $('vInfo'); if (i) i.textContent = `${MODES[p.mode] ? MODES[p.mode].n : p.mode} · ${m.alive === false ? '💀 out' : '❤️ ' + m.hp} · ${(WBY[m.w] || {}).n || ''} · ${m.k || 0} KOs`;
    // everyone around them
    const seen = new Set();
    for (const x of p.e || []) {
      const [id, X, Y, Z, yaw, pitch, cr, w, name, bot] = x; seen.add(id);
      let e = VIEW.ents.get(id);
      if (!e) { e = makeEnt('v_' + id, { name:name || 'Player', w:WBY[w] ? w : 'scout', bot:bot ? {} : null, col:OP_COLS[(VIEW.ents.size * 5) % OP_COLS.length] }); e.pos.set(X, Y, Z); VIEW.ents.set(id, e); }
      const to = new V3(X, Y, Z); e.vel.copy(to).sub(e.pos).multiplyScalar(1 / Math.max(dt, .016)).clampLength(0, 12); e.pos.lerp(to, Math.min(1, dt * 12));
      e.yaw = yaw; e.pitch = pitch; e.crouch = !!cr; e.alive = true; if (WBY[w] && e.av && e.av.gunId !== w + e.camo) try { setOpGun(e.av, w, e.camo); } catch (er) {}
      try { animOp(e, dt); } catch (er) {}
    }
    for (const [id, e] of VIEW.ents) if (!seen.has(id)) { removeEnt('v_' + id); VIEW.ents.delete(id); }
    // their gun in our hands, so the view looks like theirs
    if (m.w && WBY[m.w] && WEAP.slots[WEAP.slot] !== m.w) { WEAP.slots = [m.w]; WEAP.slot = 0; try { equipVM(); } catch (er) {} }
  };
  const _pr = present;
  present = function () {
    const p = VIEW.on && VIEW.last;
    if (p && p.c) { const c = p.c; camera.position.lerp(new V3(c[0], c[1], c[2]), .5); camera.quaternion.slerp(new THREE.Quaternion(c[3], c[4], c[5], c[6]), .5);
      if (p.fov && Math.abs(camera.fov - p.fov) > .5) { camera.fov = p.fov; camera.updateProjectionMatrix(); } vmScene.visible = p.me && p.me.alive !== false; }
    return _pr.apply(this, arguments);
  };
}

/* admin arsenal: only admins own the admin guns; anyone else who somehow has one in their loadout gets their normal gun back */
{
  const _ow = PROG.owns;
  PROG.owns = function (id) { if (WBY[id] && WBY[id].admin) return MOD.admin(); return _ow.apply(this, arguments); };
  const _lo = PROG.loadout;
  PROG.loadout = function () { const L = _lo.apply(this, arguments); if (!MOD.admin()) { const D = { primary:'scout', secondary:'revolver', melee:'karambit' }; for (const k in D) if (WBY[L[k]] && WBY[L[k]].admin) L[k] = D[k]; } return L; };
}
