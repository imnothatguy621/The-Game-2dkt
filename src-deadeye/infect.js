/* ================= Infected: one player starts infected (green, blades only, tougher). Anyone they KO joins them.
   Survivors win if anyone is still a survivor when time runs out. Practice vs bots only (not online). ================= */
MODES.infect = { n:'Infected', s:'One player starts infected. Get KO\'d and you join them. Survive the timer to win', offline:true, rules:{ teams:true, infect:true, score:999, time:150, size:10 } };
const INF = { cols:[0x2f6fdf, 0x3fcf5a], save:null, zeroT:0, last:-1 };
const infWeapon = 'katana';
function infSetTeam(e, t) {
  if (e.team === t && e.av) return;
  e.team = t; if (t === 1 && e.bot) e.w = infWeapon;
  if (e !== ME) { disposeOp(e.av); e.av = buildOperator(TEAM_COLS[e.team], e.name, e.w, e.camo); }
  if (e === ME) { resetWeapons(false); HUD.big('YOU ARE INFECTED', 'Tag the survivors with your blade'); }
}
function infCounts() { let s = 0, z = 0; for (const e of M.ents.values()) { if (e.team === 1 || e.infNext) z++; else s++; } return [s, z]; }
{
  // survivors blue, infected green while this mode is on
  const _sm = startMatch;
  startMatch = function (mode, rules, online) {
    if (mode === 'infect' && online) online = false;   // bots only: keeps everyone in sync
    if (!INF.save) INF.save = TEAM_COLS.slice();
    TEAM_COLS[0] = INF.save[0]; TEAM_COLS[1] = mode === 'infect' ? INF.cols[1] : INF.save[1];
    const r = _sm(mode, rules, online);
    if (G.rules.infect) {
      for (const e of M.ents.values()) { e.infNext = false; if (e.team !== 0) { e.team = 0; if (e !== ME) { disposeOp(e.av); e.av = buildOperator(TEAM_COLS[0], e.name, e.w, e.camo); } } }
      ME.team = 0; INF.zeroT = 6; INF.last = -1;
      HUD.big('INFECTED', 'Someone turns in 6 seconds… stay together!');
    }
    return r;
  };
  // no team balancing: everyone starts a survivor
  const _fb = fillBots;
  fillBots = function () {
    if (!G.rules.infect) return _fb();
    if (!M.authority || !G.rules.bots) return;
    const size = clamp(G.rules.size || 10, 2, 12), n = M.ents.size;
    for (let i = n; i < size; i++) addBot(G.state === 'play' && INF.zeroT <= 0 ? 1 : 0);
  };
  // infected melee only
  const _rw = resetWeapons;
  resetWeapons = function (oitc) {
    _rw(oitc);
    if (G.rules.infect && ME.team === 1) { WEAP.slots = [infWeapon]; WEAP.ammo = {}; WEAP.slot = 0; WEAP.utilN = 0; equipVM(); HUD.ammo && HUD.ammo(); }
  };
  // infected are tougher; survivors KO'd join the infected when they come back
  const _ad = applyDamage;
  applyDamage = function (T, attacker, dmg, info) {
    if (G.rules.infect) { const A = M.ents.get(attacker); if (T.team === 1) dmg *= .7; if (A && A.team === 1 && T.team === 0) dmg = Math.max(dmg, 45); }
    return _ad.call(this, T, attacker, dmg, info);
  };
  const _ko = onKO;
  onKO = function (ev) {
    _ko(ev);
    if (!G.rules.infect) return;
    const V = M.ents.get(M.lid(ev.v)), A = M.ents.get(M.lid(ev.a));
    if (V && V.team === 0) { V.infNext = true; HUD.big(V === ME ? 'YOU WERE INFECTED' : esc(V.name).toUpperCase() + ' WAS INFECTED', infCounts()[0] + ' survivors left'); if (A === ME) M.score('me').s = (M.score('me').s || 0) + 1; }
    else if (V && V.team === 1 && A && A.team === 0) M.score(A.id).s = (M.score(A.id).s || 0) + 1;
  };
  const _se = spawnEnt;
  spawnEnt = function (e) {
    if (G.rules.infect && e.infNext) { e.infNext = false; infSetTeam(e, 1); }
    const r = _se(e);
    if (G.rules.infect && e.team === 1) e.prot = .4;
    return r;
  };
  const _mt = matchTick;
  matchTick = function (dt) {
    if (!G.rules.infect) return _mt(dt);
    if (M.authority && G.state === 'play') {
      // patient zero after a short countdown (a bot, so you start as a survivor)
      if (INF.zeroT > 0) { INF.zeroT -= dt; if (INF.zeroT <= 0) { const bots = [...M.ents.values()].filter(e => e.bot && e.alive), z = bots[(Math.random() * bots.length) | 0] || ME; infSetTeam(z, 1); burst(z.pos.clone().setY(z.pos.y + 1), 0x3fcf5a, 30, 6, .9, 1.4); HUD.big(z === ME ? 'YOU ARE PATIENT ZERO' : esc(z.name).toUpperCase() + ' IS INFECTED', 'Run!'); } }
      const [s, z] = infCounts();
      if (INF.zeroT <= 0 && s === 0) return endMatch(1);
      if (G.timeLeft - dt <= 0) { G.timeLeft = 0; return endMatch(0); }
    }
    return _mt(dt);
  };
  // top bar: survivors vs infected
  const _top = HUD.top;
  HUD.top = function () {
    if (!G.rules.infect) return _top.call(this);
    const [s, z] = infCounts();
    $('score').innerHTML = `<b class="t0">${s}</b><i>${INF.zeroT > 0 ? 'Infection in ' + Math.ceil(INF.zeroT) + 's' : ME.team === 1 ? 'INFECTED · tag them all' : 'SURVIVE THE TIMER'}</i><b class="t1" style="color:#3fcf5a">${z}</b>`;
    $('hillI').hidden = true;
  };
}
