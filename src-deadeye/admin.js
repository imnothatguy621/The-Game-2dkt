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
    fight(k) { return admin() && !!S[k] && offline(); },       // combat hacks: matches with only bots
    alone:offline,
  };
})();
const ALLG = WDEF.filter(w => w.slot !== 'util').map(w => w.id);
const MOD_LIST = [
  ['god', 'God mode', 'Nothing can KO you', true],
  ['ammo', 'Infinite ammo', 'No reloading, unlimited gadgets, instant abilities', true],
  ['oneshot', 'One-shot KOs', 'Every hit is a headshot KO', true],
  ['rapid', 'Rapid fire', 'Shoot as fast as you can tap', true],
  ['speed', 'Super speed', 'Run 1.7× faster', true],
  ['jump', 'Super jump', 'Jump much higher', true],
  ['moon', 'Moon gravity', 'Float through the air', true],
  ['walls', 'See through walls', 'Players show through walls', true],
  ['freeze', 'Freeze bots', 'Bots stand still', true],
  ['allguns', 'Every weapon', 'Q cycles through every gun in the game', true],
  ['unlock', 'Unlock everything', 'Every gun, camo and reticle', false],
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
  const tog = ([k, n, d, fight]) => `<label class="mrow"><input type="checkbox" data-mod="${k}" ${MOD.S[k] ? 'checked' : ''}><span><b>${n}</b><small>${d}${fight && !MOD.alone() ? ' · paused while real players are in your match' : ''}</small></span></label>`;
  p.innerHTML = `<div class="mbox"><div class="mhd"><b>🛠 Mod menu</b><button data-m="x" aria-label="Close">✕</button></div>
    <p class="mnote">Admin only. Combat hacks work whenever your match only has bots (Quick Play included). They pause if a real player joins, so nobody else is affected.</p>
    <div class="mgrid">${MOD_LIST.map(tog).join('')}</div>
    <div class="mrowb"><button data-m="c10">+10,000 credits</button><button data-m="c100">+100,000 credits</button></div>
    ${G.state === 'play' || G.state === 'paused' ? `<div class="mrowb"><button data-m="tower">Teleport to high ground</button>${MOD.alone() && M.authority ? '<button data-m="bot">Add a bot</button><button data-m="win">Win this match</button>' : ''}</div>` : ''}
  </div>`;
  p.querySelectorAll('[data-mod]').forEach(i => i.addEventListener('change', () => { MOD.S[i.dataset.mod] = i.checked; MOD.save(); if (i.dataset.mod === 'unlock' && UI.cur) UI.refresh(); }));
  p.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); const a = b.dataset.m;
    if (a === 'x') modPanel(false);
    else if (a === 'c10' || a === 'c100') { PROG.data.credits += a === 'c10' ? 10000 : 100000; PROG.save(); UI.toast('Credits added'); if (UI.cur) UI.refresh(); }
    else if (a === 'tower') { const hs = HILLS.slice().sort((a, b) => b.y - a.y), h = hs[(Math.random() * Math.min(2, hs.length)) | 0] || { x:0, y:0, z:0 }; ME.pos.set(h.x, floorAt(h.x, h.z, h.y + 1, .3), h.z); ME.vel.set(0, 0, 0); modPanel(false); }
    else if (a === 'bot' && MOD.alone() && M.authority) { addBot(G.rules.teams ? 1 : 0); UI.toast('Bot added'); }
    else if (a === 'win' && MOD.alone() && M.authority) { modPanel(false); endMatch(G.rules.teams ? ME.team : 'me'); }
  }));
  p.onclick = e => { if (e.target === p) modPanel(false); };
}
// a 🛠 button on screen for admins (menu and in matches); M key on a keyboard
{
  const b = document.createElement('button'); b.id = 'modBtn'; b.type = 'button'; b.textContent = '🛠 Mods (M)'; b.hidden = true;
  b.addEventListener('click', e => { e.stopPropagation(); if (G.state === 'play' && !G.online) openPause(); if (document.pointerLockElement) document.exitPointerLock(); modPanel(true); });
  document.body.appendChild(b);
  // the button lights up and lists the mods that are on, so you always know when hacks are active
  const show = () => { b.hidden = !MOD.admin(); if (!MOD.admin()) modPanel(false);
    const on = MOD_LIST.filter(m => m[3] && MOD.S[m[0]]).map(m => m[1]);
    b.textContent = on.length ? '🛠 Mods ON: ' + (on.length > 2 ? on.length + ' active' : on.join(', ')) : '🛠 Mods (M)'; b.classList.toggle('modOn', on.length > 0); };
  addEventListener('kr-admin', show); setInterval(show, 1000); show();
  addEventListener('keydown', e => { if (e.code === 'KeyM' && MOD.admin() && !/INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) { if (document.getElementById('modp')) modPanel(false); else { if (document.pointerLockElement) document.exitPointerLock(); modPanel(true); } } });
}
