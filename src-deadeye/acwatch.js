/* ================= Anti-cheat watcher (runs in the HOST's game) =================
   The host sees every player in the match, and a cheater can't change what the host's game measures.
   For each real (non-bot) player it watches:
   - hits through walls: damage reported on a target the host can't see from the shooter's eyes (hitscan guns only)
   - speed / teleport: moving faster than running, sliding and launch pads allow (vehicles, the BR bus and gliding excused)
   - headshot rate and KO rate far above even top players
   Suspicious players are reported to the server (soc_report) and show up in the admin Anti-cheat tab.
   Nothing happens to the player automatically; an admin decides. Admins using mods are never reported. */
const ACW = { p:new Map(), sent:new Set(), abusers:new Set(), t:0 };
function acwP(id) { let s = ACW.p.get(id); if (!s) ACW.p.set(id, s = { hits:0, occ:0, last:null, lastT:0, fast:0, kT0:performance.now() }); return s; }
function acwReport(e, kind, detail) {
  if (!e || e.bot || e.isBot || e.admin || ACW.abusers.has(e.name)) return;
  const key = e.name + ':' + kind; if (ACW.sent.has(key)) return; ACW.sent.add(key);
  try { const sb = window.SOC && SOC.sb; if (sb && SOC.user) sb.rpc('soc_report', { p_name:e.name, p_game:'deadeye', p_kind:kind, p_detail:detail + ' · ' + (MODES[G.mode] ? MODES[G.mode].n : G.mode) }).then(() => {}, () => {}); } catch (er) {}
}
const acwHost = () => NET.role === 'host';
const acwInVeh = e => typeof VEH !== 'undefined' && VEH.list.some(v => v.seats && v.seats.some(s => s && (s === e.id || s === M.gid(e.id))));
{
  // 1. hits on targets the shooter can't see
  const _ad = applyDamage;
  applyDamage = function (T, attacker, dmg, info) {
    try {
      if (acwHost() && T && attacker && attacker !== 'me') {
        const A = M.ents.get(attacker), w = info && WBY[info.w];
        if (A && !A.bot && A.alive && !(info.walls > 0) && (!w || (!w.proj && !w.melee && !w.util && !w.flame))) {
          const s = acwP(attacker); s.hits++;
          const eye = A.pos.clone().setY(A.pos.y + 1.55), body = T.pos.clone().setY(T.pos.y + 1.1), head = T.pos.clone().setY(T.pos.y + 1.6);
          if (!lineOfSight(eye, body) && !lineOfSight(eye, head)) s.occ++;
          if (s.hits >= 10 && s.occ / s.hits >= .3) acwReport(A, 'wallhack', `${s.occ} of ${s.hits} hits landed on players behind cover`);
        }
      }
    } catch (er) {}
    return _ad.apply(this, arguments);
  };
  // 2. movement: every state update the host receives from a guest
  const _as = applyState;
  applyState = function (e, st) {
    const r = _as.apply(this, arguments);
    try {
      if (acwHost() && e && !e.bot && e.alive && !e.inBus && !e.sky && e.tgt) {
        const s = acwP(e.id), now = performance.now();
        if (s.last && now - s.lastT < 600 && now - s.lastT > 20) {
          const dt = (now - s.lastT) / 1000, d = Math.hypot(e.tgt.x - s.last.x, e.tgt.z - s.last.z), v = d / dt;
          const excused = acwInVeh(e) || (e.prot > 0) || !e.onGround;
          if (!excused && d > 30) acwReport(e, 'teleport', `jumped ${d.toFixed(0)} m in ${Math.round(dt * 1000)} ms`);
          else if (!excused && v > 15) { s.fast += dt; if (s.fast > 1.5) acwReport(e, 'speed hack', `ran at ${v.toFixed(1)} m/s for over 1.5 s`); }
          else s.fast = Math.max(0, s.fast - dt * .5);
        }
        s.last = e.tgt.clone(); s.lastT = now;
      }
    } catch (er) {}
    return r;
  };
  // the admin's own mods are announced, never reported
  const _ab = NETX.abuse;
  NETX.abuse = function (m) { if (m && m.name) { if (m.on || m.spec) ACW.abusers.add(String(m.name)); } return _ab.apply(this, arguments); };
  // 3. score check a few times a minute
  setInterval(() => {
    if (!acwHost() || G.state !== 'play') return;
    for (const [id, sc] of M.sc) {
      const e = M.ents.get(id); if (!e || e === ME || e.bot) continue;
      const s = acwP(id), mins = Math.max(.5, (performance.now() - s.kT0) / 60000);
      if (sc.k >= 15 && sc.hs / sc.k >= .85) acwReport(e, 'headshot rate', `${sc.hs} of ${sc.k} KOs were headshots`);
      if (sc.k >= 20 && sc.k / mins > 12) acwReport(e, 'KO rate', `${sc.k} KOs in ${mins.toFixed(1)} min`);
    }
  }, 15000);
  // a new match starts fresh
  const _sm = startMatch; startMatch = function () { ACW.p.clear(); ACW.sent.clear(); return _sm.apply(this, arguments); };
  if (typeof rematch === 'function') { const _rm = rematch; rematch = function () { ACW.p.clear(); ACW.sent.clear(); return _rm.apply(this, arguments); }; }
}
/* ---------- this player is on an admin's watch list: their own game reports on them too ---------- */
{
  const SW = { fast:0, maxV:0, kills:0, hs:0, matches:0, sent:new Set() };
  const watched = () => window.KR_WATCH && window.KR_WATCH.until > Date.now() && !MOD.admin();
  const once = (k, d) => { if (SW.sent.has(k)) return; SW.sent.add(k); if (window.KR_REPORT) window.KR_REPORT('👁 ' + k, d); };
  setInterval(() => {
    if (!watched() || G.state !== 'play' || !ME.alive) return;
    const v = Math.hypot(ME.vel.x, ME.vel.z); SW.maxV = Math.max(SW.maxV, v);
    const excused = !!ME.veh || ME.inBus || ME.sky || !ME.onGround || (G.rules.speed || 1) > 1.05;
    if (!excused && v > 15) { SW.fast += .25; if (SW.fast > 1.5) once('speed', `ran at ${v.toFixed(1)} m/s for 1.5 s (${MODES[G.mode].n})`); } else SW.fast = Math.max(0, SW.fast - .1);
    const s = M.score('me'); if (s.k >= 15 && s.hs / s.k >= .85) once('headshot rate', `${s.hs} of ${s.k} KOs were headshots (${MODES[G.mode].n})`);
  }, 250);
  const _em = endMatch; endMatch = function () { try { if (watched()) { const s = M.score('me'), st = M.myStats || {}; SW.matches++; SW.kills += s.k || 0; SW.hs += s.hs || 0;
    window.KR_REPORT && window.KR_REPORT('👁 match', `${MODES[G.mode].n}${NET.role !== 'off' ? ' online' : ' vs bots'}: ${s.k || 0} KOs, ${s.d || 0} outs, ${s.hs || 0} headshots, longest ${Math.round(st.longest || 0)} m, top speed ${SW.maxV.toFixed(1)} m/s`); SW.maxV = 0; SW.sent.clear(); } } catch (e) {} return _em.apply(this, arguments); };
  window.KR_WATCH_EXTRA = () => `Deadeye: ${SW.matches} matches watched, ${SW.kills} KOs, ${SW.hs} headshots, in ${G.state === 'play' ? MODES[G.mode].n : 'menus'}`;
}
/* what the admin's live feed shows for Deadeye */
window.KR_LIVE = () => {
  const r2 = v => Math.round(v * 10) / 10, s = M.score('me');
  const o = { screen:G.state, mode:MODES[G.mode] ? MODES[G.mode].n : G.mode, online:NET.role !== 'off', room:NET.role !== 'off' ? NET.code : '', name:ME.name || PROG.name(), map:WORLD.id, half:WORLD.hx || 60 };
  if (G.state === 'play' || G.state === 'paused' || G.state === 'over') Object.assign(o, {
    x:r2(ME.pos.x), z:r2(ME.pos.z), yaw:r2(ME.yaw), hp:Math.round(ME.hp), alive:ME.alive, w:(WBY[WEAP.slots[WEAP.slot]] || {}).n || '', veh:!!ME.veh,
    k:s.k || 0, d:s.d || 0, hs:s.hs || 0, left:G.rules.br ? [...M.ents.values()].filter(e => !e.out && (e.alive || e.inBus || e.sky)).length : null,
    others:[...M.ents.values()].filter(e => e !== ME && e.alive).slice(0, 60).map(e => [r2(e.pos.x), r2(e.pos.z), e.bot ? 0 : 1]),
    mods:MOD.admin() ? Object.keys(MOD.S).filter(k => MOD.S[k]) : [] });
  return o;
};
/* what an admin's live view needs to rebuild this player's screen: their camera and everyone around them */
window.KR_VIEW = () => {
  if (G.state !== 'play' && G.state !== 'paused' && G.state !== 'over') return { st:G.state };
  const r2 = v => Math.round(v * 100) / 100, q = camera.quaternion, P = camera.position;
  return { st:G.state, mode:G.mode, map:WORLD.id, fov:Math.round(camera.fov),
    c:[r2(P.x), r2(P.y), r2(P.z), r2(q.x), r2(q.y), r2(q.z), r2(q.w)],
    me:{ hp:Math.round(ME.hp), alive:ME.alive, w:WEAP.slots[WEAP.slot] || '', ammo:WEAP.ammo[WEAP.slots[WEAP.slot]], k:M.score('me').k || 0, d:M.score('me').d || 0 },
    e:[...M.ents.values()].filter(x => x !== ME && x.alive && x.pos.distanceTo(P) < 160).slice(0, 40).map(x => [String(x.id).slice(-12), r2(x.pos.x), r2(x.pos.y), r2(x.pos.z), r2(x.yaw), r2(x.pitch || 0), x.crouch ? 1 : 0, x.w, x.name, x.bot ? 1 : 0]) };
};
