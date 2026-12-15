/* ================= smarter Battle Royale bots
   The decision-making uses Yuka's goal-driven agent design (Think + goal evaluators, MIT licence, github.com/Mugen87/yuka):
   several times a second each bot scores what it could do (fight, run from the storm, heal, loot, take a vehicle,
   use a launch pad) and works on the best one. Moving, aiming and shooting still use the game's own bot code.
   Bots really pick up guns, heals, shields, mats, mobility items and Sprites from the floor and chests,
   build walls and ramps in fights, drive cars and boats, and throw down launch pads to glide across the island. ================= */
const BB = { on:false };
const _bbV = new V3();
function bbOk() { return G.rules && G.rules.br && BR.on && typeof YUKA !== 'undefined' && M.authority; }
function bbNear(e, list, maxD, ok) { let best = null, bd = maxD; for (const it of list) { if (ok && !ok(it)) continue; const d = Math.hypot(it.x - e.pos.x, it.z - e.pos.z); if (d < bd) { bd = d; best = it; } } return best; }
function bbStormGoal() { const S = BR.storm; if (!S) return null; const nx = S.shrinking || S.t < 25 ? S.nx : S.cx, nz = S.shrinking || S.t < 25 ? S.nz : S.cz, nr = S.shrinking || S.t < 25 ? S.nr : S.r; return { x:nx, z:nz, r:nr }; }
function bbSafeDist(e) { const g = bbStormGoal(); return g ? Math.hypot(e.pos.x - g.x, e.pos.z - g.z) - g.r * .75 : -1; }
function bbWantItem(e, it) {
  if (it.gone || Math.abs(it.y - e.pos.y) > 2.5) return false;
  if (it.kind === 'gun') return (it.r || 0) > (e.rar || 0);
  if (it.kind === 'heal') return HEALS[it.id].sh ? (e.shPots || 0) < 3 : (e.heals || 0) < 3;
  if (it.kind === 'mats') return (e.mats || 0) < 250;
  if (it.kind === 'mob') return it.id === 'jpad' || it.id === 'grapple' ? !(e.mobs && e.mobs[it.id]) : false;
  if (it.kind === 'sprite') return !e.sprite && (e.id.charCodeAt(e.id.length - 1) % 4 === 0);   // only a few bots go for Sprites, so players can find them
  return false;
}
// what a bot gets from an item
function bbTake(e, it) {
  if (it.kind === 'gun') { e.w = it.id; e.rar = it.r || 0; }
  else if (it.kind === 'heal') { if (HEALS[it.id].sh) e.shPots = (e.shPots || 0) + (it.n || 1); else e.heals = (e.heals || 0) + (it.n || 1); }
  else if (it.kind === 'mats') e.mats = (e.mats || 0) + (it.n || 30);
  else if (it.kind === 'mob') { e.mobs = e.mobs || {}; e.mobs[it.id] = (e.mobs[it.id] || 0) + (it.n || 1); }
  else if (it.kind === 'sprite') bbSprite(e, it.id);
  brRemoveLoot(it);
}
function bbSprite(e, k) {
  e.sprite = k; if (!e.av) return;
  if (e.av.spr) { e.av.spr.removeFromParent(); disposeTree(e.av.spr); }
  const m = spriteMesh(k); m.scale.multiplyScalar(.55); m.position.set(.7, 2.1, 0); e.av.root.add(m); e.av.spr = m;
}

/* ---------- goals (what a bot is doing) ---------- */
function bbGoalClasses() {
  if (BB.G) return BB.G; const Y = YUKA, S = Y.Goal.STATUS;
  // walk somewhere using the game's path-finding (the roam code follows B.path)
  class GoTo extends Y.Goal {
    constructor(e, x, z, near, why) { super(e); this.x = x; this.z = z; this.near = near || 1.2; this.why = why; this.t = 0; }
    activate() { const e = this.owner; e.bot.path = findPath(nearestNode(e.pos.x, e.pos.y, e.pos.z), nearestNode(this.x, 0, this.z)); e.bot.pi = 1; e.bot.t = 30; this.t = 0; e.bot.bbDest = this; }
    execute() { const e = this.owner; this.t += BB.dt; const d = Math.hypot(e.pos.x - this.x, e.pos.z - this.z);
      if (d < this.near) { this.status = S.COMPLETED; return; }
      // no progress for a few seconds (a wall in the way, an item on a shelf): give up on it
      if (this.best == null || d < this.best - .5) { this.best = d; this.prog = this.t; }
      if (this.t - this.prog > 3.5 || this.t > 45) { this.status = S.FAILED; return; }
      // last few metres, or the path has run out: straight at it
      if (d < 6 || !e.bot.path || e.bot.pi >= e.bot.path.length) e.bot.bbStraight = this; else if (e.bot.bbStraight === this) e.bot.bbStraight = null; }
    terminate() { const e = this.owner; if (e.bot.bbDest === this) e.bot.bbDest = null; if (e.bot.bbStraight === this) e.bot.bbStraight = null; }
  }
  class Fight extends Y.Goal { execute() { const B = this.owner.bot; if (!(B.target && B.target.alive)) this.status = S.COMPLETED; } }
  class Roam extends Y.Goal { activate() { this.t = 0; } execute() { this.t += BB.dt; if (this.t > 6) this.status = S.COMPLETED; } }
  class Storm extends Y.Goal {
    activate() { const g = bbStormGoal(), e = this.owner; if (!g) { this.status = S.COMPLETED; return; } this.g = g; const k = Math.random() * 6.28, r = g.r * .4 * Math.random();
      const st = brStep(e, g.x + Math.cos(k) * r, g.z + Math.sin(k) * r); e.bot.path = findPath(nearestNode(e.pos.x, e.pos.y, e.pos.z), st); e.bot.pi = 1; e.bot.t = 30; this.t = 0; }
    execute() { this.t += BB.dt; if (bbSafeDist(this.owner) < 0) this.status = S.COMPLETED; else if (this.t > 8) this.status = S.INACTIVE; }
  }
  class Heal extends Y.Goal {
    activate() { const e = this.owner; this.sh = (e.shield || 0) < 60 && (e.shPots || 0) > 0 && e.hp > 60; this.t = this.sh ? 2.2 : 3.2; e.bot.path = null; e.bot.bbHeal = true; }
    execute() { const e = this.owner; if (e.bot.target && e.bot.vis) { this.status = S.FAILED; return; }
      this.t -= BB.dt; if (this.t > 0) return;
      if (this.sh) { e.shPots--; e.shield = Math.min(100, (e.shield || 0) + 50); } else { e.heals--; e.healT = 1.6; }
      sfxAt('heal', e.pos, .5); this.status = S.COMPLETED; }
    terminate() { this.owner.bot.bbHeal = false; }
  }
  class Loot extends Y.CompositeGoal {
    constructor(e, it) { super(e); this.it = it; }
    activate() { this.clearSubgoals(); this.addSubgoal(new GoTo(this.owner, this.it.x, this.it.z, 1.5, 'loot')); }
    execute() { this.activateIfInactive(); const it = this.it, e = this.owner;
      if (it.gone || (it.kind && !bbWantItem(e, it)) || (it.open)) { this.status = S.COMPLETED; return; }
      this.status = this.executeSubgoals(); if (this.status === S.COMPLETED && it.kind) bbTake(e, it);
      if (this.status === S.FAILED) (e.bbBad || (e.bbBad = new Set())).add(it); }
    terminate() { this.clearSubgoals(); }
  }
  class Drive extends Y.CompositeGoal {
    constructor(e, v, to) { super(e); this.v = v; this.to = to; }
    activate() { this.clearSubgoals(); this.addSubgoal(new GoTo(this.owner, this.v.pos.x, this.v.pos.z, 3, 'car')); this.inCar = false; this.t = 0; }
    execute() { this.activateIfInactive(); const e = this.owner, v = this.v;
      if (!this.inCar) {
        if (v.dead || v.seats[0]) { this.status = S.FAILED; return; }
        const st = this.executeSubgoals(); if (st === S.FAILED) { (e.bbBad || (e.bbBad = new Set())).add(v); e.driveCd = G.t + 15; this.status = S.FAILED; return; }
        if (Math.hypot(e.pos.x - v.pos.x, e.pos.z - v.pos.z) < 4.5) { bbEnter(e, v, this.to); this.inCar = true; }
        else this.status = S.ACTIVE;
        return; }
      // in the car: the driving itself happens every frame in bbDriveTick
      this.t += BB.dt; const D = e.drive;
      if (!D || D.done || v.dead) { this.status = S.COMPLETED; return; }
      if (e.bot.target && e.bot.vis && e.pos.distanceTo(e.bot.target.pos) < 40) { bbExit(e); this.status = S.COMPLETED; }   // bail out and fight
      if (this.t > 70) { bbExit(e); this.status = S.COMPLETED; } }
    terminate() { this.clearSubgoals(); }
  }
  // launch pad: drop it, fly up, glide to the safe zone
  class Launch extends Y.Goal {
    activate() { const e = this.owner, g = bbStormGoal() || { x:0, z:0, r:100 }; e.mobs.jpad--; const k = Math.random() * 6.28;
      e.sky = { glide:false, up:1.6, tx:g.x + Math.cos(k) * g.r * .3, tz:g.z + Math.sin(k) * g.r * .3, redeploy:true }; e.vel.set(0, 0, 0);
      burst(e.pos.clone().setY(e.pos.y + .3), MOBS.jpad.c, 14, 6, .5, 1.2); sfxAt('jump', e.pos, .8); this.status = S.COMPLETED; }
  }
  // the evaluators: how much does the bot want each thing right now (0..1)
  class EFight extends Y.GoalEvaluator { calculateDesirability(e) { const B = e.bot; return B.target && B.target.alive && (B.vis || G.t - (B.seenT || 0) < 2) ? .9 : 0; } setGoal(e) { const t = e.brain; if (!(t.currentSubgoal() instanceof Fight)) { t.clearSubgoals(); t.addSubgoal(new Fight(e)); } } }
  class EStorm extends Y.GoalEvaluator { calculateDesirability(e) { const d = bbSafeDist(e); if (d <= 0) return 0; const S = BR.storm, urgent = S && (S.shrinking || S.t < 25); return Math.min(.97, .35 + d / 400 + (urgent ? .3 : 0) + (e.stormHurt ? .3 : 0)) * this.characterBias; }
    setGoal(e) { const t = e.brain, c = t.currentSubgoal(); if (c instanceof Storm || c instanceof Drive || c instanceof Launch) return;
      // far away: a car or a launch pad beats running
      const far = bbSafeDist(e) > 120, v = far ? bbCarNear(e, 70) : null;
      t.clearSubgoals();
      if (v) t.addSubgoal(new Drive(e, v, bbStormGoal()));
      else if (far && e.mobs && e.mobs.jpad > 0 && !G.online) t.addSubgoal(new Launch(e));
      else t.addSubgoal(new Storm(e)); } }
  class EHeal extends Y.GoalEvaluator { calculateDesirability(e) { if (e.bot.target && e.bot.vis) return 0; const needHp = (e.heals || 0) > 0 && e.hp < 75, needSh = (e.shPots || 0) > 0 && (e.shield || 0) < 50;
      return needHp ? .55 + (1 - e.hp / 100) * .4 : needSh ? .5 : 0; }
    setGoal(e) { const t = e.brain; if (!(t.currentSubgoal() instanceof Heal)) { t.clearSubgoals(); t.addSubgoal(new Heal(e)); } } }
  class ELoot extends Y.GoalEvaluator {
    calculateDesirability(e) { if (e.bot.target && e.bot.vis) return 0;
      const bad = e.bbBad, it = bbNear(e, BR.loot, 45, x => bbWantItem(e, x) && !(bad && bad.has(x))), ch = bbNear(e, BR.chests, 50, c => !c.open && Math.abs(c.y - e.pos.y) < 3 && !(bad && bad.has(c)));
      e.bbLootPick = it && ch ? (Math.hypot(it.x - e.pos.x, it.z - e.pos.z) < Math.hypot(ch.x - e.pos.x, ch.z - e.pos.z) ? it : ch) : it || ch;
      const p = e.bbLootPick; if (!p) return 0; const weak = (e.rar || 0) < 2 ? .25 : 0;
      const base = !p.kind ? ((e.rar || 0) >= 3 ? .25 : .42) : p.kind === 'gun' ? .5 : p.kind === 'heal' ? .45 : .38;
      return (base + weak) * this.characterBias; }
    setGoal(e) { const t = e.brain, c = t.currentSubgoal(); if (c instanceof Loot && c.it === e.bbLootPick) return; t.clearSubgoals(); t.addSubgoal(new Loot(e, e.bbLootPick)); } }
  // a car nearby and somewhere worth going: drive there
  class EDrive extends Y.GoalEvaluator {
    calculateDesirability(e) { if (e.brain.currentSubgoal() instanceof Drive) return .93;   // stick with it once on the way to a car
      if ((e.bot.target && e.bot.vis) || (e.driveCd || 0) > G.t) return 0; const v = bbCarNear(e, 35); e.bbCar = v; return v ? (.4 + ((e.rar || 0) >= 1 ? .3 : 0)) * this.characterBias : 0; }
    setGoal(e) { const t = e.brain, c = t.currentSubgoal(); if (c instanceof Drive) return; const g = bbStormGoal();
      // a town inside the safe zone, not the one we're in
      const P = BR.pois.filter(p => (!g || Math.hypot(p.x - g.x, p.z - g.z) < g.r * .8) && Math.hypot(p.x - e.pos.x, p.z - e.pos.z) > 150), p = P.length ? pick(P) : g;
      if (!p) return; t.clearSubgoals(); t.addSubgoal(new Drive(e, e.bbCar, { x:p.x, z:p.z, r:p.r || 40 })); } }
  class ERoam extends Y.GoalEvaluator { calculateDesirability() { return .1; } setGoal(e) { const t = e.brain; if (!(t.currentSubgoal() instanceof Roam)) { t.clearSubgoals(); t.addSubgoal(new Roam(e)); } } }
  return BB.G = { GoTo, Fight, Roam, Storm, Heal, Loot, Drive, Launch, EFight, EStorm, EHeal, ELoot, EDrive, ERoam };
}
function bbBrain(e) {
  const C = bbGoalClasses(), t = new YUKA.Think(e);
  // a little personality: some bots loot greedily, some care more about the storm
  const greed = .8 + Math.random() * .5;
  t.addEvaluator(new C.EFight()); t.addEvaluator(new C.EStorm(.9 + Math.random() * .3)); t.addEvaluator(new C.EHeal()); t.addEvaluator(new C.ELoot(greed)); t.addEvaluator(new C.EDrive(.9 + Math.random() * .4)); t.addEvaluator(new C.ERoam());
  e.brain = t; e.brainReg = new YUKA.Regulator(3 + Math.random()); return t;
}
function bbCarNear(e, maxD) {
  let best = null, bd = maxD; const g = bbStormGoal();
  for (const v of VEH.list) { if (v.dead || v.seats[0] || (e.bbBad && e.bbBad.has(v))) continue; const d = Math.hypot(v.pos.x - e.pos.x, v.pos.z - e.pos.z); if (d > bd) continue;
    if (v.T.boat && !(g && BR.river && brRiverD(g.x, g.z) < g.r + 40)) continue;   // boats only when the safe zone is by the river
    bd = d; best = v; }
  return best;
}

/* ---------- bots driving ---------- */
function bbEnter(e, v, to) {
  v.seats[0] = e.id; v.botDriver = e; e.driveCd = G.t + 60; e.drive = { v, to:{ x:to ? to.x : e.pos.x, z:to ? to.z : e.pos.z, r:to ? to.r : 30 }, stuck:0, rev:0, done:false, tx:0, tz:0 };
  e.bot.path = null; if (G.online) NET.send({ t:'vseat', i:v.id, s:0, on:true });
}
function bbExit(e) {
  const D = e.drive; if (!D) return; const v = D.v; e.drive = null; if (v.seats[0] === e.id) v.seats[0] = null; v.botDriver = null; v.botIn = null;
  const rt = vehRight(v); e.pos.copy(v.pos).addScaledVector(rt, -(v.T.half[0] * v.T.sc + 1.2)); e.pos.y = Math.max(v.pos.y, floorAt(e.pos.x, e.pos.z, v.pos.y + 1.5)); pushOut(e.pos, 1.8, .36, .2); e.vel.set(0, 0, 0);
  if (G.online) NET.send({ t:'vseat', i:v.id, s:0, on:false });
}
function bbDriveTick(e, dt) {
  const D = e.drive, v = D.v;
  if (v.dead) { bbExit(e); return; }
  const to = D.to, dx = to.x - v.pos.x, dz = to.z - v.pos.z, dist = Math.hypot(dx, dz);
  if (dist < Math.max(30, to.r * .5)) { D.done = true; v.botIn = { thr:-1, steer:0, hb:false, boost:false }; if (Math.abs(v.speed) < 2) bbExit(e); return; }
  // aim along the road toward the target, look ahead for walls and steer round them
  let want = Math.atan2(-dx, -dz);
  const probe = a => { const d = new V3(-Math.sin(a), 0, -Math.cos(a)), o = v.pos.clone().setY(v.pos.y + .9); v.solid.off = true; const h = rayWorld(o, d, 16); v.solid.off = false; return h ? h.d : 16; };
  if ((D.probeT = (D.probeT || 0) - dt) <= 0) { D.probeT = .2; const ahead = probe(v.yaw); D.avoid = 0;
    if (ahead < 12) { const l = probe(v.yaw + .6), r = probe(v.yaw - .6); D.avoid = l > r ? .9 : -.9; if (Math.max(l, r) < 5) D.avoid *= 1.6; } }
  if (v.T.boat) { const ahead = v.pos.clone().addScaledVector(vehFwd(v), 14); if (vehWaterY(ahead.x, ahead.z) == null) { // follow the river's bend
      const l = v.pos.clone().addScaledVector(new V3(-Math.sin(v.yaw + .7), 0, -Math.cos(v.yaw + .7)), 14); D.avoid = vehWaterY(l.x, l.z) != null ? 1 : -1; } }
  if (D.detT > 0) { D.detT -= dt; want += D.detour; }   // going round something we got stuck on
  let diff = angDiff(want, v.yaw); if (D.avoid) diff = D.avoid;
  const I = { thr:1, steer:clamp(diff * 1.8, -1, 1), hb:Math.abs(diff) > 1.4 && Math.abs(v.speed) > 12, boost:Math.abs(diff) < .2 && v.boost > 40 && dist > 120 };
  // stuck against something: back up and turn
  if (D.rev > 0) { D.rev -= dt; I.thr = -1; I.steer = -D.detour; I.boost = false; }
  else if (Math.abs(v.speed) < 1.5) { D.stuck += dt; if (D.stuck > 1.1) { D.stuck = 0; D.rev = 1.3; D.detour = (Math.random() < .5 ? 1 : -1) * 1.1; D.detT = 3.2; D.stuckN = (D.stuckN || 0) + 1; if (D.stuckN > 5) { bbExit(e); return; } } } else D.stuck = 0;
  if (v.fuel <= 0) { bbExit(e); return; }
  v.botIn = I;
}
{
  // vehicles driven by bots run their physics in vehTick; the bot rides along
  const _vt = vehTick;
  vehTick = function (dt) {
    for (const v of VEH.list) if (v.botDriver && v.botIn && !v.dead) { vehPhys(v, dt, v.botIn); bbRam(v); }
    _vt(dt);
    for (const v of VEH.list) if (v.botDriver) { const e = v.botDriver; if (!e.alive || e.drive == null) { v.botDriver = null; if (v.seats[0] === e.id) v.seats[0] = null; continue; }
      vehSeatPos(v, 0, e.pos); const f = vehFwd(v); e.vel.set(f.x * v.speed, 0, f.z * v.speed); e.onGround = true; e.yaw = v.yaw;
      if (G.online && (v.sendT = (v.sendT || 0) - dt) <= 0) { v.sendT = .1; NET.send({ t:'vst', i:v.id, p:[r2(v.pos.x), r2(v.pos.y), r2(v.pos.z)], y:r2(v.yaw), s:r2(v.speed) }); } }
  };
}
// bots ramming players (you included) with their car
function bbRam(v) {
  const sp = Math.abs(v.speed); if (sp < 7) return; const drv = v.botDriver, now = performance.now();
  for (const e of M.ents.values()) {
    if (!e.alive || e === drv || e.inBus || e.sky || (ME.veh && ME.veh.v === v && e === ME)) continue; if (Math.abs(e.pos.y - v.pos.y) > 2.2) continue;
    if (Math.hypot(e.pos.x - v.pos.x, e.pos.z - v.pos.z) > v.T.half[1] * v.T.sc * .9) continue;
    if ((v.ramCd.get(e.id) || 0) > now) continue; v.ramCd.set(e.id, now + 700);
    const f = vehFwd(v); M.damage(drv.id, e.id, Math.round(sp * v.T.ram), { head:false, w:'axe', dist:1, fx:{ kb:[r2(f.x * sp * .8), 7, r2(f.z * sp * .8)] } }); v.speed *= .85; sfxAt('hit', e.pos, .9);
  }
}

/* ---------- building in fights ---------- */
function bbBuild(e, T, dt) {
  const B = e.bot; B.buildCd = (B.buildCd == null ? rnd(1, 3) : B.buildCd) - dt;
  if (B.buildCd > 0 || (e.mats || 0) < 10 || G.rules.zb) return;   // online too now: builds are shared with everyone
  const dist = e.pos.distanceTo(T.pos), hurt = G.t - (e.hurtAt || -9) < 1.2, above = T.pos.y - e.pos.y > 2.5;
  if (dist < 6 || dist > 45 || !(hurt || above || Math.random() < dt * .15)) return;
  B.buildCd = rnd(2.2, 4.5) / (B.S && B.S.aim > 8 ? 1.3 : 1);
  const yaw = Math.atan2(-(T.pos.x - e.pos.x), -(T.pos.z - e.pos.z)), who = { pos:e.pos, yaw, pitch:0 };
  const put = type => { const P = brPiecePlan(who, type); if (BR.built.some(b => Math.abs(b.P.x0 - P.x0) < .2 && Math.abs(b.P.z0 - P.z0) < .2 && Math.abs(b.P.y0 - P.y0) < .2 && b.P.type === P.type)) return false;
    brSpawnPiece(P, e.mats > 120 ? 'brick' : 'wood', 1); e.mats -= 10; return true; };
  // a wall to block the shots, then (if they're up high or we have plenty) a ramp to take height
  put('wall'); if ((above || e.mats > 60) && Math.random() < .7) { put('ramp'); B.ramp = 1.5; }
}
{
  const _hd = M.damage;
  M.damage = function (attacker, target, dmg, info) { const T = M.ents.get(target); if (T && T.bot) T.hurtAt = G.t; return _hd.apply(this, arguments); };
  // the Ember Sprite makes a bot's shots hit harder too
  const _db = dmgBoost; dmgBoost = function (id) { const e = M.ents.get(id); return _db(id) * (e && e.bot && e.sprite === 'fire' ? 1.15 : 1); };
}

/* ---------- hooking it into the bot loop ---------- */
{
  const _bt = botThink;
  botThink = function (e, dt) {
    if (!bbOk() || e.inBus) return _bt(e, dt);
    if (!e.bot.style) botInit(e);
    if (e.sky && e.sky.up > 0) { e.sky.up -= dt; e.pos.y += 34 * dt; e.yaw += dt; if (e.sky.up <= 0) { e.sky.glide = false; e.pos.y += 2; } return; }   // rising off a launch pad
    if (e.sky) return _bt(e, dt);
    // driving: no walking, no shooting
    if (e.drive) { bbDriveTick(e, dt);
      if ((e.bot.dScan = (e.bot.dScan || 0) - dt) <= 0 && e.drive) { e.bot.dScan = .35; const seen = botSee(e, e.bot.S || botSkillNow()); if (seen && seen.pos.distanceTo(e.pos) < 40) { bbExit(e); e.bot.target = seen; e.bot.vis = true; e.bot.react = .4; } }
      return; }
    bbThink(e, dt);
    const B = e.bot;
    if (B.bbHeal) { e.crouch = true; botMove(e, _bbV.set(0, 0, 0), dt, WBY[e.w] || WBY.scout, 0); return; }   // standing still, healing
    // the last few metres to an item: straight at it
    if (B.bbStraight && !(B.target && B.vis)) { const g = B.bbStraight, d = _bbV.set(g.x - e.pos.x, 0, g.z - e.pos.z); if (d.length() > .3) { d.normalize(); botAim(e, Math.atan2(-d.x, -d.z), -.1, dt, 6); botMove(e, d, dt, WBY[e.w] || WBY.scout, 1); return; } }
    // in a fight: build cover now and then, grapple up to enemies on high ground
    const T = B.target && B.target.alive && B.vis ? B.target : null;
    if (T) { bbBuild(e, T, dt);
      if (e.mobs && e.mobs.grapple > 0 && T.pos.y - e.pos.y > 4 && e.onGround && Math.random() < dt * .6) { e.mobs.grapple--; const d = T.pos.clone().sub(e.pos); d.y = 0; d.normalize(); e.vel.set(d.x * 16, 17, d.z * 16); e.onGround = false; sfxAt('jump', e.pos, .6); }
      if (B.ramp > 0) { B.ramp -= dt; const d = _bbV.set(-Math.sin(e.yaw), 0, -Math.cos(e.yaw)); botMove(e, d, dt, WBY[e.w] || WBY.scout, 1); }
      if (e.sprite === 'air' && e.onGround && Math.random() < dt * .5) e.vel.y = MOVE.jump * 1.25; }
    if (e.sprite === 'water') { e.hp = Math.min(100, e.hp + dt * 1.2); if (e.hp >= 100) e.shield = Math.min(100, (e.shield || 0) + dt * 1); }
    return _bt(e, dt);
  };
  function bbThink(e, dt) {
    BB.dt = dt; if (!e.brain) bbBrain(e);
    if (e.brainReg.ready()) { e.brain.arbitrate(); e.brainNext = e.brain.currentSubgoal(); }
    e.brain.execute();
    // bots heading somewhere on purpose follow that path rather than wandering off
    if (e.bot.bbDest && !(e.bot.target && e.bot.vis)) e.bot.t = Math.max(e.bot.t, 2);
  }
  // where to walk next: the current goal's destination
  const _bg = botGoal;
  botGoal = function (e) { if (bbOk() && e.bot.bbDest) { const g = e.bot.bbDest; return nearestNode(g.x, 0, g.z); } return _bg(e); };
  // landing from the blimp: a fresh start (only the first time; later landings keep the loot)
  const _bl = brBotLand;
  brBotLand = function (e) {
    if (!bbOk()) return _bl(e);
    if (e.landed) { e.bot.path = null; return; }
    e.landed = true; _bl(e); e.rar = 0; e.w = pick(['handgun', 'uzi', 'shorty']); e.shield = 0; e.heals = 0; e.shPots = 0; e.mats = 30; e.mobs = {}; e.sprite = null; e.upT = 999;
  };
  // a new match: forget the old brain and bag
  const _sm = startMatch;
  startMatch = function () { for (const e of M.ents.values()) { e.brain = null; e.drive = null; e.landed = false; e.mobs = {}; e.sprite = null; e.heals = e.shPots = 0; e.mats = 0; } return _sm.apply(this, arguments); };
  // bots that take storm damage want out even more
  const _st = brStormTick; brStormTick = function (dt) { _st(dt); if (!bbOk()) return; for (const e of M.ents.values()) if (e.bot) e.stormHurt = bbSafeDist(e) > 0 && BR.storm && Math.hypot(e.pos.x - BR.storm.cx, e.pos.z - BR.storm.cz) > BR.storm.r; };
  // bots gather a little wood as they go (as if they hit trees on the way)
  setInterval(() => { if (!bbOk()) return; for (const e of M.ents.values()) if (e.bot && e.alive && !e.sky && !e.inBus && !e.drive) e.mats = Math.min(300, (e.mats || 0) + 8); }, 6000);
}

/* ---------- every mode: bots that get stuck free themselves (new route, a hop, and as a last resort a nudge to open ground) ---------- */
{
  const _bt2 = botThink;
  botThink = function (e, dt) {
    const r = _bt2(e, dt), B = e.bot;
    if (!B || !e.alive || e.sky || e.inBus || e.drive || !M.authority) return r;
    const U = B.uk || (B.uk = { p:e.pos.clone(), t:0, n:0 });
    U.t += dt; if (U.t < 3) return r;
    const fighting = B.target && B.vis && B.target.alive, moved = e.pos.distanceTo(U.p);
    if (moved < 1 && !fighting && !B.bbHeal) {
      U.n++; B.path = null; B.t = 0; B.state = 'roam'; if (B.bbDest && U.n >= 2) B.bbDest = null;
      const a = Math.random() * Math.PI * 2; e.vel.x += Math.cos(a) * 5; e.vel.z += Math.sin(a) * 5; if (e.onGround) e.vel.y = MOVE.jump;
      if (U.n >= 4 && NAV.nodes && NAV.nodes.length) { const n = NAV.nodes[(Math.random() * NAV.nodes.length) | 0]; const near = nearestNode(e.pos.x + Math.cos(a) * 6, e.pos.y, e.pos.z + Math.sin(a) * 6) || n; if (near) { e.pos.set(near.x, near.y + .1, near.z); e.vel.set(0, 0, 0); } U.n = 0; }
    } else U.n = 0;
    U.p.copy(e.pos); U.t = 0;
    return r;
  };
}

/* ---------- you can't get stuck inside things: if you're trying to move, haven't moved for a second and a half,
   and you're overlapping something solid, you're moved to the nearest free spot ---------- */
{
  const UN = { p:new V3(), t:0 };
  function insideSolid(p) {
    for (const s of solidsNear(p.x, p.z)) { if (s.off || s.floor) continue;
      if (p.x <= s.x0 + .05 || p.x >= s.x1 - .05 || p.z <= s.z0 + .05 || p.z >= s.z1 - .05) continue;
      if (s.t === 'box') { if (p.y + 1.2 > s.y0 && p.y + .3 < s.y1) return true; } }
    return false;
  }
  function freeSpot(p) {
    const q = new V3();
    for (let r = .7; r <= 6; r += .5) for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; q.set(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r);
      const f = floorAt(q.x, q.z, q.y + 1.5, .3); if (f > -100) q.y = Math.max(f, p.y - 1); if (!insideSolid(q) && !insideSolid(q.clone().setY(q.y + .9))) return q; }
    return null;
  }
  // landing from a skydive: if that put you (or a bot) inside a building's wall, out you come
  window.brUnstick = e => { if (insideSolid(e.pos) || insideSolid(e.pos.clone().setY(e.pos.y + .9))) { const q = freeSpot(e.pos); if (q) { e.pos.copy(q); e.vel.set(0, 0, 0); } } };
  const _mp = movePlayer;
  movePlayer = function (dt, pad) {
    const r = _mp.apply(this, arguments);
    if (!ME.alive || ME.inBus || ME.sky || G.state !== 'play') { UN.t = 0; return r; }
    const trying = (pad && (Math.abs(pad.x || 0) + Math.abs(pad.y || 0) > .2)) || (IN.keys && (IN.keys.KeyW || IN.keys.KeyA || IN.keys.KeyS || IN.keys.KeyD));
    if (!trying || ME.pos.distanceTo(UN.p) > .15) { UN.p.copy(ME.pos); UN.t = 0; return r; }
    UN.t += dt;
    if (UN.t > 1.5) { UN.t = 0; if (insideSolid(ME.pos) || insideSolid(ME.pos.clone().setY(ME.pos.y + .9))) { const q = freeSpot(ME.pos); if (q) { ME.pos.copy(q); ME.vel.set(0, 0, 0); HUD.pop && HUD.pop('Unstuck!', ''); } } }
    return r;
  };
}
