/* ================= Test Range: try ANY weapon or gadget for free (owned or not) on practice dummies =================
   Offline only. Dummies never shoot back and pop back up after a KO. Nothing here counts toward
   credits, stats, camos or leaderboards. */
MODES.test = { n:'Test Range', s:'Try any weapon on practice dummies', rules:{ test:true, size:7, score:1e9, time:1e9, map:'range' } };
const TR = { dmg:[], log:null };
{
  // dummies: some stand, some walk side to side, none fight back
  const _bt = botThink;
  botThink = function (e, dt) {
    if (!G.rules.test) return _bt(e, dt);
    const B = e.bot; if (!B.style) botInit(e); B.t = (B.t || 0) + dt;
    const moving = B.dummy === 'walk' || B.dummy === 'strafe';
    const wish = new V3();
    if (moving) { const sp = B.dummy === 'strafe' ? 1 : .45; wish.set(Math.sin(B.t * sp + B.ph) > 0 ? 1 : -1, 0, 0).applyAxisAngle(new V3(0, 1, 0), B.ax || 0); }
    if (B.dummy === 'strafe' && e.onGround && Math.random() < dt * .5) e.vel.y = MOVE.jump * .9;
    // turn to face you
    const to = ME.pos.clone().sub(e.pos); e.yaw = Math.atan2(-to.x, -to.z); e.pitch = 0; e.scoped = false;
    botMove(e, wish, dt, WBY[e.w] || WBY.scout, moving ? .55 : 0);
  };
  // dummies stand around the middle of the range; you start at one end
  const _sp = spawnPoint;
  spawnPoint = function (e) {
    if (!G.rules.test) return _sp(e);
    if (e === ME) { const s = SPAWNS.filter(p => p[0] < -2).sort((a, b) => a[2] * a[2] - b[2] * b[2])[0] || SPAWNS[0]; return new V3(s[0], s[1], s[2]); }
    const ok = NAV.nodes.filter(n => n.x > -WORLD.hx * .45 && n.x < WORLD.hx * .75 && Math.abs(n.z) < WORLD.hz * .8 && n.y < 1);
    const n = ok.length ? ok[(Math.random() * ok.length) | 0] : { x:0, y:0, z:0 };
    return new V3(n.x, n.y, n.z);
  };
  const _sm = startMatch;
  startMatch = function (mode, rules, online) {
    const r = _sm(mode, rules, online);
    if (G.rules.test) {
      PU.clear(); TR.dmg = [];
      let i = 0; for (const e of M.ents.values()) if (e.bot) { e.bot.dummy = ['stand', 'walk', 'stand', 'strafe', 'walk', 'stand', 'strafe'][i++ % 7]; e.bot.ph = Math.random() * 6; e.bot.ax = (Math.random() - .5) * .8; e.name = 'Dummy ' + i; e.w = 'karambit'; }
      if (rules && rules.tryW) tryWeapon(rules.tryW);
      setTimeout(() => { if (G.rules.test && G.state === 'play') HUD.big('TEST RANGE', TOUCH ? 'Tap 🎯 to pick any weapon' : 'Press B to pick any weapon'); }, 2400);
    }
    trBtn();
    return r;
  };
  // nothing in the test range counts: no camo progress, no match rewards
  const _ok = PROG.onKill; PROG.onKill = function (w, info) { if (G.rules.test) return; return _ok.apply(this, arguments); };
  const _end = endMatch; endMatch = function (win) { if (G.rules.test) return; return _end(win); };
  // fast respawning dummies, quick gadget recharge
  const _mt = matchTick;
  matchTick = function (dt) {
    if (G.rules.test) { for (const e of M.ents.values()) if (e.bot && !e.alive && e.respawnT > 1.2) e.respawnT = 1.2; if (WEAP.util && WEAP.utilT > 1.5) WEAP.utilT = 1.5; G.timeLeft = 1e9; }
    return _mt(dt);
  };
  // damage numbers for every hit you land
  const _dmg = M.damage;
  M.damage = function (attacker, target, dmg, info) {
    if (G.rules.test && attacker === 'me' && dmg > 0) trHit(target, dmg, info);
    return _dmg.apply(this, arguments);
  };
}
function trHit(target, dmg, info) {
  const e = M.ents.get(target); if (!e) return;
  const el = $('trNums'); if (!el) return;
  const d = document.createElement('div'); d.className = 'trn' + (info.head ? ' hs' : '');
  d.textContent = dmg + (info.head ? ' HEAD' : info.splash ? ' BLAST' : info.melee ? ' MELEE' : info.burn ? ' BURN' : '');
  d.style.left = (46 + Math.random() * 8) + '%'; el.appendChild(d); setTimeout(() => d.remove(), 1100);
  const now = performance.now(); TR.dmg.push([now, dmg]); TR.dmg = TR.dmg.filter(x => now - x[0] < 3000);
  const tot = TR.dmg.reduce((a, x) => a + x[1], 0);
  const s = $('trStat'); if (s) s.innerHTML = `Last hit <b>${dmg}</b> · last 3 s <b>${tot}</b> damage · distance <b>${Math.round(info.dist || e.pos.distanceTo(ME.pos))} m</b>`;
}
function tryWeapon(id) {
  const w = WBY[id]; if (!w) return;
  if (w.slot === 'util') { WEAP.util = id; WEAP.utilN = w.util.n; WEAP.utilT = 0; HUD.util(); UI.toast(w.n + ' on ' + (TOUCH ? '💣' : 'G')); return; }
  const i = { pri:0, sec:1, mel:2 }[w.slot];
  WEAP.slots[i] = id; WEAP.ammo[id] = w.mag; WEAP.slot = i; WEAP.reloadT = 0; WEAP.cd = 0; equipVM();
}
function trPanel(open) {
  let p = $('trp');
  if (!open) { if (p) p.remove(); if (G.state === 'paused' && G.rules.test) resumeGame(); return; }
  if (!p) { p = document.createElement('div'); p.id = 'trp'; document.body.appendChild(p); }
  if (document.pointerLockElement) document.exitPointerLock();
  if (G.state === 'play') { G.state = 'paused'; IN.fire = false; WEAP.holding = false; IN.aim = false; }
  const cats = [['auto', 'Rifles'], ['close', 'Close range'], ['heavy', 'Heavy & explosive'], ['sniper', 'Snipers'], ['side', 'Secondaries'], ['melee', 'Melee'], ['util', 'Gadgets']];
  const cur = new Set([...WEAP.slots, WEAP.util]);
  p.innerHTML = `<div class="mbox tbox"><div class="mhd"><b>🎯 Pick any weapon</b><button data-t="x" aria-label="Close">✕</button></div>
    <p class="mnote">Everything is free to try here, even guns you don't own yet. Buy the ones you like in the Armory.</p>
    ${cats.map(([c, n]) => `<h4>${n}</h4><div class="tgrid">${WDEF.filter(w => w.cat === c).map(w => `<button class="tw${cur.has(w.id) ? ' on' : ''}" data-t="${w.id}" style="--c:#${(w.acc || 0x888888).toString(16).padStart(6, '0')}"><b>${esc(w.n)}</b><small>${PROG.owns(w.id) ? 'Owned' : '◆ ' + w.cost.toLocaleString()}</small></button>`).join('')}</div>`).join('')}
  </div>`;
  p.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', ev => { ev.stopPropagation(); const t = b.dataset.t; if (t !== 'x') tryWeapon(t); trPanel(false); }));
  p.onclick = ev => { if (ev.target === p) trPanel(false); };
}
// the 🎯 button (and B key) only exist inside the test range
function trBtn() {
  let b = $('trBtn');
  if (!b) {
    b = document.createElement('button'); b.id = 'trBtn'; b.type = 'button'; b.textContent = TOUCH ? '🎯 Weapons' : '🎯 Weapons (B)';
    b.addEventListener('click', e => { e.stopPropagation(); trPanel(true); }); document.body.appendChild(b);
    const n = document.createElement('div'); n.id = 'trNums'; document.body.appendChild(n);
    const s = document.createElement('div'); s.id = 'trStat'; document.body.appendChild(s);
    addEventListener('keydown', e => { if (e.code === 'KeyB' && G.rules.test && (G.state === 'play' || G.state === 'paused') && !/INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) { if ($('trp')) trPanel(false); else trPanel(true); } });
    setInterval(() => { const on = !!(G.rules && G.rules.test) && (G.state === 'play' || G.state === 'paused'); b.hidden = !on; s.hidden = !on; if (!on && $('trp')) $('trp').remove(); }, 400);
  }
  const on = !!G.rules.test; b.hidden = !on; $('trStat').hidden = !on; $('trStat').innerHTML = on ? 'Shoot a dummy to see your damage' : '';
}
