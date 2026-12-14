/* ================= match: modes, entities, damage, KOs, scoring, HUD, main loop ================= */
const MODES = {
  ffa:{ n:'Free-for-All', s:'First to 20 KOs', rules:{ score:20, time:240, size:8 } },
  ranked:{ n:'Ranked', s:'Free-for-All for rank points. Bots get tougher as your rank goes up', rules:{ score:20, time:240, size:8, ranked:true } },
  oitc:{ n:'One in the Chamber', s:'1 bullet, 3 lives. A KO refills your bullet', rules:{ oitc:true, lives:3, score:99, time:300, size:6 } },
  koth:{ n:'Team · King of the Hill', s:'4v4. Hold the glowing hill', rules:{ teams:true, koth:true, score:75, time:300, size:8 } },
};
const BASE_RULES = { teams:false, oitc:false, koth:false, gravity:1, speed:1, infinite:false, only:null, score:20, time:240, size:8, lives:0, bots:true };
const G = { state:'menu', mode:'ffa', rules:Object.assign({}, BASE_RULES), botSkill:SET.botSkill == null || SET.botV !== 2 ? 4 : SET.botSkill, timeLeft:300, t:0, online:false };
const HILLS = [];   // filled by loadMap()
const BOT_GUNS = ['scout', 'scout', 'apex', 'rail', 'viper', 'phantom', 'bow', 'tesla', 'pulse', 'cannon', 'ar', 'ar', 'burst', 'shotgun', 'shotgun', 'minigun', 'rpg', 'glauncher', 'flamer', 'energy', 'paint', 'longbow', 'permafrost'];

const M = {
  ents:new Map(), sc:new Map(), ts:[0, 0], hill:null, hillI:0, hillT:0, authority:true, myStats:null, nextBot:1,
  gid(id) { return id === 'me' ? (NET.myId || 'me') : id; },
  lid(g) { return g && g === NET.myId ? 'me' : g; },
  sameTeam(a, b) { const A = this.ents.get(a), B = this.ents.get(b); return !!(A && B && A.team === B.team); },
  owns(id) { const e = this.ents.get(id); return id === 'me' || !!(e && e.bot && this.authority); },
  isAuthority(owner) { return this.owns(owner); },
  score(id) { let s = this.sc.get(id); if (!s) { s = { k:0, d:0, hs:0, s:0, st:0 }; this.sc.set(id, s); } return s; },
  name(id) { const e = this.ents.get(id); return e ? e.name : '?'; },
};
// the local player is an entity too, so bots and remote players can hit you
Object.assign(ME, { eyeH:1.62, team:0, name:'You', isLocal:true, w:'scout', camo:'none', col:OP_COLS[0], prot:0, respawnT:0, out:false, air:false, scoped:false });

function makeEnt(id, o) {
  const e = Object.assign({ id, name:'Player', team:0, pos:new V3(0, 0, 0), vel:new V3(), tgt:null, yaw:0, pitch:0, eyeH:1.62, alive:true, hp:100, onGround:true, air:false, scoped:false, crouch:false, slide:false, w:'scout', camo:'none', col:OP_COLS[1], prot:0, respawnT:0, out:false }, o || {});
  e.av = buildOperator(G.rules.teams ? TEAM_COLS[e.team] : e.col, e.name, e.w, e.camo);
  M.ents.set(id, e); M.score(id); return e;
}
function removeEnt(id) { const e = M.ents.get(id); if (!e || e === ME) return; disposeOp(e.av); M.ents.delete(id); M.sc.delete(id); }
function addBot(team) {
  const id = 'B' + (M.nextBot++);
  const pool = G.rules.only ? [G.rules.only] : BOT_GUNS;
  const w = G.rules.oitc ? 'revolver' : G.rules.gungame ? GG[0] : pool[(Math.random() * pool.length) | 0];
  const e = makeEnt(id, { name:fakeName(), team:team || 0, w, col:OP_COLS[(M.nextBot + 1) % OP_COLS.length], bot:{ t:0, scan:0, cd:0, strafeT:0, strafeDir:1, target:null }, ammo:1 });
  spawnEnt(e); return e;
}
function teamCounts() { const c = [0, 0]; for (const e of M.ents.values()) c[e.team || 0]++; return c; }
function fillBots() {
  if (!M.authority || !G.rules.bots) return;
  const size = clamp(G.rules.size || 8, 2, G.rules.br ? 50 : 12);
  const humans = [...M.ents.values()].filter(e => !e.bot).length;
  let bots = [...M.ents.values()].filter(e => e.bot);
  while (humans + bots.length > Math.max(size, humans) && bots.length) { const b = bots.pop(); removeEnt(b.id); NET.bcast({ t:'leave', id:b.id }); }
  while (humans + bots.length < size) { const c = teamCounts(); const b = addBot(G.rules.teams ? (c[0] <= c[1] ? 0 : 1) : 0); bots.push(b); }
  if (G.rules.teams) { // keep teams even
    for (let i = 0; i < 4; i++) { const c = teamCounts(); if (Math.abs(c[0] - c[1]) < 2) break; const big = c[0] > c[1] ? 0 : 1; const b = [...M.ents.values()].find(e => e.bot && e.team === big); if (!b) break; b.team = 1 - big; disposeOp(b.av); b.av = buildOperator(TEAM_COLS[b.team], b.name, b.w, b.camo); NET.bcast({ t:'join', m:meta(b) }); }
  }
}
function spawnPoint(e) {
  const foes = [...M.ents.values()].filter(o => o !== e && o.alive && !(G.rules.teams && o.team === e.team));
  // team games: each team spawns on its own half of the map
  let list = SPAWNS;
  if (G.rules.teams) { const ax = WORLD.teamAxis === 'z' ? 2 : 0, side = (e.team || 0) ? 1 : -1, mine = SPAWNS.filter(s => s[ax] * side > 2); if (mine.length >= 3) list = mine; }
  const sc = list.map(s => { const p = new V3(s[0], s[1], s[2]); let md = 99; for (const o of foes) md = Math.min(md, o.pos.distanceTo(p)); if (G.rules.teams) { for (const o of M.ents.values()) if (o !== e && o.team === e.team && o.alive) md += Math.max(0, 25 - o.pos.distanceTo(p)) * .15; } return { p, md:md + Math.random() * 6 }; });
  // free-for-all: spawn close to the action (about 15-28 m from the nearest enemy) but out of their sight, so you're never jogging for ages
  if (!G.rules.teams && foes.length) {
    for (const c of sc) { const eye = c.p.clone().setY(c.p.y + 1.5), m = c.md - Math.random() * 6; let seen = false;
      for (const o of foes) if (o.pos.distanceTo(c.p) < 45 && lineOfSight(eye, o.pos.clone().setY(o.pos.y + 1.5))) { seen = true; break; }
      c.md = (m < 10 ? -50 : -Math.abs(m - 21)) - (seen ? 30 : 0) + Math.random() * 4; }
  }
  sc.sort((a, b) => b.md - a.md);
  return sc[(Math.random() * Math.min(3, sc.length)) | 0].p;
}
function spawnEnt(e) {
  if (e === ME) { ME.stam = 100; ME.stamOut = false; }
  const p = spawnPoint(e); e.pos.copy(p); e.pos.y = floorAt(p.x, p.z, p.y + 1, .3); e.vel.set(0, 0, 0);
  // face the longest open sightline, leaning toward the middle of the map
  { let best = -1, by = 0; const eye = e.pos.clone().setY(e.pos.y + 1.6);
    for (let i = 0; i < 12; i++) { const y = i / 12 * Math.PI * 2, d = new V3(-Math.sin(y), 0, -Math.cos(y)); const h = rayWorld(eye, d, 80); const L = (h ? h.d : 80) + Math.max(0, -d.dot(e.pos.clone().setY(0).normalize())) * 10; if (L > best) { best = L; by = y; } }
    e.yaw = by; }
  e.pitch = 0; e.hp = 100; e.alive = true; e.prot = 1.2; e.respawnT = 0;
  if (e.bot) { e.bot.target = null; e.bot.path = null; e.bot.state = 'roam'; e.bot.vy = e.bot.vp = 0; e.ammo = 1; }
  if (e === ME) { WEAP.zoomLvl = PROG.reticle().zoom || 0; ME.slide = 0; ME.onGround = false; ME.jumpBuf = 0; resetWeapons(G.rules.oitc); if (G.rules.oitc) WEAP.ammo[WEAP.slots[0]] = 1; HUD.hp(); HUD.ammo(); $('koBan').classList.remove('on'); }
}

/* ---------- damage & KOs (the owner of the victim decides, everyone hears about the KO) ---------- */
M.damage = function (attacker, target, dmg, info) {
  const T = M.ents.get(target); if (!T || !T.alive) return;
  if (attacker === 'me' && dmg > 0) { HUD.hit(info.head, dmg >= T.hp); dmgNum(T, Math.min(dmg, T.hp + (T.shield || 0)), info.head, (T.shield || 0) > 0); }
  if (M.owns(target)) applyDamage(T, attacker, dmg, info);
  else NET.send({ t:'dmg', to:M.gid(target), from:M.gid(attacker), dmg, i:info });
};
function applyDamage(T, attacker, dmg, info) {
  if (!T.alive || T.prot > 0 || T.out) return;
  T.hp -= dmg;
  if (T === ME) { HUD.hp(); HUD.hurt(dmg, attacker); sfx('hurt', .5); }
  if (T.bot && attacker && !T.bot.target) { const A = M.ents.get(attacker); if (A) { T.bot.target = A; T.bot.react = .35; } }
  if (T.hp <= 0) M.ko(T.id, attacker, info);
}
M.selfKO = (by, why) => M.ko('me', by, { w:why || 'fall' });
M.ko = function (victim, attacker, info) {
  const V = M.ents.get(victim); if (!V || !V.alive) return;
  V.alive = false; V.hp = 0;
  const ev = { t:'ko', v:M.gid(victim), a:attacker ? M.gid(attacker) : null, i:info || {} };
  NET.send(ev); onKO(ev);
};
function onKO(ev) {
  const v = M.lid(ev.v), a = M.lid(ev.a), V = M.ents.get(v), info = ev.i || {};
  if (V) {
    V.alive = false; V.respawnT = 1.2;   // quick respawn keeps the action going
    // KOs burst into neon cubes, never anything gory
    burst(V.pos.clone().setY(V.pos.y + 1), G.rules.teams ? TEAM_COLS[V.team] : V.col, 26, 6, .9, 1.4);
    burst(V.pos.clone().setY(V.pos.y + 1.5), 0xffffff, 8, 4, .6, 1);
    if (V.av) V.av.root.visible = false;
  }
  if (v === 'me' && a && a !== 'me') adaptNudge(-.14); else if (a === 'me' && v !== 'me') adaptNudge(.07);
  const sv = M.score(v); sv.d++; sv.st = 0;
  if (a && a !== v) {
    const sa = M.score(a); sa.k++; sa.st++; if (info.head) sa.hs++;
    if (!G.rules.koth) sa.s = sa.k;
    const A = M.ents.get(a);
    if (G.rules.oitc && A) { if (a === 'me') { WEAP.ammo[WEAP.slots[0]] = (WEAP.ammo[WEAP.slots[0]] || 0) + 1; HUD.ammo(); } else if (A.bot) A.ammo = (A.ammo || 0) + 1; }
    if (a === 'me') myKO(V, info, sa.st);
  }
  if (G.rules.oitc && G.rules.lives && sv.d >= G.rules.lives && V) V.out = true;
  if (v === 'me') {
    M.myStats.deaths++; M.myStats.cur = 0;
    $('koBan').innerHTML = `<b>KO'd</b>${a && a !== 'me' ? ' by <span>' + esc(M.name(a)) + '</span>' : info.w === 'fall' ? ' · fell off the map' : ''}<small>${ME.out ? 'Out of lives · spectating' : 'Back in a moment…'}</small>`;
    $('koBan').classList.add('on'); WEAP.scope = 0;
  }
  HUD.feed(a, v, info);
  HUD.board();
}
function myKO(V, info, streak) {
  const S = M.myStats; S.kills++; S.cur = streak; S.best = Math.max(S.best, streak);
  const w = info.w; let c = 50, tag = 'KO';
  if (info.head) { S.hs++; c += 25; tag = 'HEADSHOT'; S.longest = Math.max(S.longest, info.dist || 0); }
  if (info.dist > 30) c += Math.floor(info.dist / 10) * 5;
  if (info.air) { S.air++; c += 15; }
  if (info.walls) c += 20;
  S.credits += c;
  PROG.onKill(w, info);
  sfx('ko', .8);
  const msgs = { 3:'TRIPLE THREAT', 5:'ON FIRE', 8:'UNSTOPPABLE', 12:'DEADEYE!' };
  HUD.pop(`${tag}${info.dist > 20 ? ' · ' + Math.round(info.dist) + 'm' : ''}${info.air ? ' · MID-AIR' : ''}${info.walls ? ' · WALLBANG' : ''}`, '+' + c);
  if (msgs[streak]) { HUD.big(msgs[streak]); sfx('streak', .7); }
  PROG.chal('streak', { n:streak });
  // KO punch: a shockwave ring where they fell and a quick screen kick
  if (V) koRing(V.pos.clone().setY(V.pos.y + 1), info.head ? 0xffd23f : 0xffffff);
  CAMK.punch = Math.min(1, CAMK.punch + .5); const kr = $('koRing'); if (kr) { kr.classList.remove('on'); void kr.offsetWidth; kr.classList.add('on', info.head ? 'hd' : 'nb'); kr.classList.toggle('hd', !!info.head); }
}
/* floating damage numbers (yellow for headshots) */
const DMGN = { pool:[], i:0 };
function dmgNum(T, dmg, head, sh) {
  if (!T || dmg <= 0) return; const p = T.pos.clone().setY(T.pos.y + (head ? 2.1 : 1.6)); p.project(camera); if (p.z > 1) return;
  let el = DMGN.pool[DMGN.i]; if (!el) { el = DMGN.pool[DMGN.i] = document.createElement('div'); el.className = 'dmgn'; $('hud').appendChild(el); }
  DMGN.i = (DMGN.i + 1) % 10;
  el.textContent = Math.round(dmg); el.className = 'dmgn' + (head ? ' hd' : sh ? ' sh' : '');
  el.style.left = ((p.x * .5 + .5) * innerWidth + rnd(-18, 18)) + 'px'; el.style.top = ((-p.y * .5 + .5) * innerHeight) + 'px';
  void el.offsetWidth; el.classList.add('go');
}
/* expanding ring in the world where a KO happens */
const KORINGS = [];
function koRing(pos, col) {
  const m = new THREE.Mesh(new THREE.RingGeometry(.6, .85, 32), new THREE.MeshBasicMaterial({ color:col, transparent:true, opacity:.9, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }));
  m.position.copy(pos); m.lookAt(camera.position); scene.add(m); KORINGS.push({ m, t:0 });
}
function koRingTick(dt) {
  for (let i = KORINGS.length - 1; i >= 0; i--) { const r = KORINGS[i]; r.t += dt; const k = r.t / .45; r.m.scale.setScalar(1 + k * 2.6); r.m.material.opacity = .9 * (1 - k); r.m.lookAt(camera.position);
    if (k >= 1) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); KORINGS.splice(i, 1); } }
}

/* ---------- match flow ---------- */
function startMatch(mode, rules, online) {
  G.mode = mode; G.rules = Object.assign({}, BASE_RULES, MODES[mode].rules, rules || {});
  if (!G.rules.map || !MAPS[G.rules.map]) G.rules.map = pickMap(SET.map && SET.map !== 'random' ? SET.map : null);
  if (WORLD.id !== G.rules.map) loadMap(G.rules.map);
  if (WORLD.big && !(rules && rules.size)) G.rules.size = Math.max(G.rules.size || 8, 12);
  G.timeLeft = G.rules.time; G.t = 0; G.online = !!online; M.authority = !online || NET.role === 'host';
  for (const id of [...M.ents.keys()]) if (id !== 'me') removeEnt(id);
  M.sc.clear(); M.ts = [0, 0]; M.nextBot = 1; M.hillI = (Math.random() * HILLS.length) | 0; M.hillT = 60; M.hill = G.rules.koth ? HILLS[M.hillI] : null;
  M.ents.set('me', ME); M.score('me');
  ME.name = PROG.name(); ME.w = PROG.loadout().primary; ME.camo = PROG.camoFor(ME.w); ME.out = false;
  ME.team = 0;
  if (G.rules.teams && M.authority) ME.team = 0;
  M.myStats = { kills:0, deaths:0, hs:0, air:0, longest:0, best:0, cur:0, credits:0, t0:performance.now() };
  // ranked: bots start at your rank's level and only adjust a little during the match; other modes keep Auto difficulty
  ADAPT.base = G.rules.ranked ? PROG.rankLevel() : null; if (ADAPT.base != null) { ADAPT.lvl = ADAPT.base; ADAPT.at = -1; }
  if (M.authority) fillBots();
  spawnEnt(ME);
  hillMesh();
  G.state = 'play'; UI.show(null); $('hud').hidden = false;
  HUD.weapon(); HUD.hp(); HUD.board(); HUD.mode(); $('feed').innerHTML = '';
  if (!TOUCH) lockPointer();
  audioInit();
  HUD.big(MODES[mode].n.toUpperCase(), (MAPS[WORLD.id] || {}).n + ' · ' + MODES[mode].s);
}
function endMatch(win) {
  if (G.state === 'over') return;
  if (M.authority) NET.send({ t:'end', win:typeof win === 'number' ? win : M.gid(win) });
  G.state = 'over'; IN.fire = false; WEAP.holding = false; WEAP.scope = 0; HUD.scope(0, WEAP.cur()); VM.visible = false;
  if (document.pointerLockElement) document.exitPointerLock();
  const winId = typeof win === 'number' ? null : M.lid(win);
  const iWon = G.rules.teams ? win === ME.team : winId === 'me';
  const S = M.myStats; S.win = iWon; if (iWon) S.credits += 250; S.credits += 50;
  PROG.endMatch(S);
  // rank points: only Ranked matches (and never with mods on)
  S.rank = null;
  const modsOn = window.MOD && MOD.admin && MOD.admin() && Object.keys(MOD.S).some(k => k !== 'unlock' && MOD.S[k]);
  if (G.rules.ranked && !modsOn && G.t > 45) {
    const all = [...M.ents.values()], mine = M.score('me');
    const place = G.rules.teams ? (iWon ? 1 : all.length) : 1 + all.filter(e => e !== ME && (G.rules.duel || G.rules.koth ? M.score(e.id).s > mine.s : M.score(e.id).k > mine.k)).length;
    S.rank = PROG.rankMatch(S, place, G.rules.teams ? 2 : all.length);
  }
  UI.results(win, winId, iWon);
}
function matchTick(dt) {
  G.t += dt;
  if (M.authority) {
    G.timeLeft = Math.max(0, G.timeLeft - dt);
    // King of the Hill: points for every second your team holds it alone; the hill moves every minute
    if (G.rules.koth) {
      M.hillT -= dt;
      if (M.hillT <= 0) { M.hillT = 60; M.hillI = (M.hillI + 1 + ((Math.random() * (HILLS.length - 1)) | 0)) % HILLS.length; M.hill = HILLS[M.hillI]; hillMesh(); NET.send({ t:'hill', i:M.hillI }); HUD.big('HILL MOVED', 'Follow the beacon'); }
      const on = [0, 0]; for (const e of M.ents.values()) if (e.alive && inHill(e)) on[e.team]++;
      M.holder = on[0] && !on[1] ? 0 : on[1] && !on[0] ? 1 : on[0] && on[1] ? -2 : -1;
      if (M.holder >= 0) { M.ts[M.holder] += dt; for (const e of M.ents.values()) if (e.alive && inHill(e)) M.score(e.id).s += dt; }
      if (M.ts[0] >= G.rules.score) return endMatch(0); if (M.ts[1] >= G.rules.score) return endMatch(1);
      if (G.timeLeft <= 0) return endMatch(M.ts[0] >= M.ts[1] ? 0 : 1);
    } else {
      let best = null, bs = -1; for (const [id, s] of M.sc) { if (!M.ents.has(id)) continue; const v = s.k * 10 - s.d * .01; if (v > bs) { bs = v; best = id; } }
      if (G.rules.oitc) {
        const alive = [...M.ents.values()].filter(e => !e.out);
        if (alive.length <= 1 && M.ents.size > 1) return endMatch(alive[0] ? alive[0].id : best);
        if (G.timeLeft <= 0) { alive.sort((a, b) => M.score(b.id).k - M.score(a.id).k); return endMatch(alive[0] ? alive[0].id : best); }
      } else {
        for (const [id, s] of M.sc) if (s.k >= G.rules.score && M.ents.has(id)) return endMatch(id);
        if (G.timeLeft <= 0) return endMatch(best);
      }
    }
  }
  // respawns for everything this client owns
  for (const e of M.ents.values()) {
    e.prot = Math.max(0, (e.prot || 0) - dt);
    if (!e.alive && M.owns(e.id) && !e.out) { e.respawnT -= dt; if (e.respawnT <= 0) { spawnEnt(e); NET.send({ t:'spawn', id:M.gid(e.id) }); } }
  }
  if (HILL.mesh) { HILL.mesh.rotation.y += dt * .4; const k = .5 + Math.sin(G.t * 4) * .15; HILL.ring.material.opacity = k; HILL.beam.material.opacity = .1 + k * .08; HILL.ring.material.color.setHex(M.holder === 0 ? TEAM_COLS[0] : M.holder === 1 ? TEAM_COLS[1] : M.holder === -2 ? 0xffffff : 0xffd23f); }
}
const inHill = e => M.hill && Math.hypot(e.pos.x - M.hill.x, e.pos.z - M.hill.z) < M.hill.r && Math.abs(e.pos.y - M.hill.y) < 1.5;
const HILL = {};
function hillMesh() {
  if (HILL.mesh) { HILL.mesh.removeFromParent(); disposeTree(HILL.mesh); } HILL.mesh = null; if (!M.hill) return;
  const g = new THREE.Group(), h = M.hill;
  HILL.ring = new THREE.Mesh(new THREE.RingGeometry(h.r - .25, h.r, 48), new THREE.MeshBasicMaterial({ color:0xffc83d, transparent:true, side:THREE.DoubleSide, depthWrite:false }));
  HILL.ring.rotation.x = -Math.PI / 2; HILL.ring.position.y = .06; g.add(HILL.ring);
  HILL.beam = new THREE.Mesh(new THREE.CylinderGeometry(h.r, h.r, 40, 32, 1, true), new THREE.MeshBasicMaterial({ color:0xffd23f, transparent:true, opacity:.15, side:THREE.DoubleSide, depthWrite:false }));
  HILL.beam.position.y = 20; g.add(HILL.beam);
  g.position.set(h.x, h.y, h.z); scene.add(g); HILL.mesh = g;
}

/* ---------- HUD ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const HUD = {
  weapon() { const w = WEAP.cur(); $('wname').textContent = w.n; $('wslots').innerHTML = WEAP.slots.length > 4 ? `<i class="on">${WEAP.slot + 1}/${WEAP.slots.length}</i><i>Q / ⇄ next</i>` : WEAP.slots.map((id, i) => `<i class="${i === WEAP.slot ? 'on' : ''}">${i + 1}·${esc(WBY[id].n)}</i>`).join(''); this.ammo(); this.reticle(); if (this.util) this.util(); },
  ammo() { const w = WEAP.cur(); $('ammo').innerHTML = w.fire === 'melee' ? '∞' : w.energy && WEAP.reloadT > 0 ? '<small>OVERHEATED</small>' : w.energy ? `${Math.floor(WEAP.ammo[w.id] || 0)}<small>/${w.mag} ⚡</small>` : WEAP.reloadT > 0 ? '<small>RELOADING</small>' : `${WEAP.ammo[w.id] ?? 0}<small>/${G.rules.infinite && !G.rules.oitc ? '∞' : w.mag}</small>`; },
  hp() { const v = Math.max(0, ME.hp); $('hpBar').style.width = v + '%'; $('hpBar').className = v < 35 ? 'low' : ''; $('hpN').textContent = Math.ceil(v); },
  hurtK:0,
  hurt(dmg, from) { this.hurtK = Math.min(1, this.hurtK + dmg / 80); CAMK.kick -= .02; const A = M.ents.get(from); if (A) { const a = Math.atan2(A.pos.x - ME.pos.x, A.pos.z - ME.pos.z) - ME.yaw + Math.PI; const d = $('dmgDir'); d.style.transform = `translate(-50%,-50%) rotate(${-a}rad)`; d.classList.remove('on'); void d.offsetWidth; d.classList.add('on'); } },
  hit(head, ko) { const h = $('hitm'); h.className = 'on' + (head ? ' head' : '') + (ko ? ' ko' : ''); clearTimeout(this._ht); this._ht = setTimeout(() => h.className = '', 220); sfx(head ? 'head' : 'hit', .6); },
  feed(a, v, info) {
    const f = $('feed'), d = document.createElement('div'); const col = id => { const e = M.ents.get(id); return e ? '#' + new THREE.Color(G.rules.teams ? TEAM_COLS[e.team] : e.col).getHexString() : '#fff'; };
    const wn = info.w === 'fall' ? '⤓' : info.melee ? '🗡' : WBY[info.w] ? WBY[info.w].n : '';
    d.innerHTML = (a && a !== v ? `<b style="color:${col(a)}">${esc(M.name(a))}</b>` : '') + `<span>${esc(wn)}${info.head ? ' ◎' : ''}${info.walls ? ' ⧈' : ''}</span><b style="color:${col(v)}">${esc(M.name(v))}</b>`;
    if (a === 'me' || v === 'me') d.className = 'me';
    f.prepend(d); while (f.children.length > 5) f.lastChild.remove(); setTimeout(() => d.remove(), 6000);
  },
  pop(t, c) { const p = $('pop'); p.innerHTML = `${esc(t)} <b>${esc(c)}</b>`; p.classList.remove('on'); void p.offsetWidth; p.classList.add('on'); },
  big(t, s) { const b = $('big'); b.innerHTML = esc(t) + (s ? `<small>${esc(s)}</small>` : ''); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); },
  mode() { $('modeN').textContent = MODES[G.mode].n; },
  reticle() { const r = PROG.reticle(); $('xh').innerHTML = PROG.reticleSVG(r.shape, r.color, false); $('ret').innerHTML = PROG.reticleSVG(r.shape, r.color, true); },
  scope(k, w) { const s = $('scope'); const on = k > .55 && w.fire === 'scope'; s.style.opacity = on ? Math.min(1, (k - .55) / .3) : 0; s.classList.toggle('on', on); $('xh').style.opacity = on ? 0 : 1 - k * .7; $('zoomN').textContent = w.zoom.length > 1 ? `${(SET.fov / w.zoom[WEAP.zoomLvl % w.zoom.length]).toFixed(1)}×` : ''; },
  tick(dt) {
    { const st = ME.stam == null ? 100 : ME.stam, k = Math.round(st); if (k !== this._st) { this._st = k; const w = $('stW'); if (w) { $('stBar').style.transform = `scaleX(${st / 100})`; w.classList.toggle('full', st >= 99.5); w.classList.toggle('out', !!ME.stamOut); } } }
    const tl = G.rules.test ? 0 : Math.ceil(G.timeLeft); $('timer').textContent = G.rules.test ? 'PRACTICE' : `${(tl / 60) | 0}:${String(tl % 60).padStart(2, '0')}`;
    this.hurtK = Math.max(0, this.hurtK - dt * .8); const hk = Math.max(this.hurtK, ME.alive && ME.hp < 35 ? .35 : 0); if (Math.abs(hk - (this._hk || 0)) > .02) { this._hk = hk; $('hurt').style.opacity = hk.toFixed(2); }
    if (!this._bt || G.t - this._bt > .25 || G.t < this._bt) { this._bt = G.t; this.top(); }   // (G.t restarts at 0 in a new match)
  },
  top() {
    const me = M.score('me');
    if (G.rules.koth) {
      const cls = M.holder === ME.team ? 'us' : M.holder === 1 - ME.team ? 'them' : '';
      $('score').innerHTML = `<b class="t0">${Math.floor(M.ts[0])}</b><i class="${cls}">${M.holder === -2 ? 'CONTESTED' : M.holder >= 0 ? (M.holder === ME.team ? 'YOU HOLD THE HILL' : 'ENEMY ON HILL') : 'HILL OPEN'}</i><b class="t1">${Math.floor(M.ts[1])}</b>`;
      if (M.hill) { const d = Math.hypot(M.hill.x - ME.pos.x, M.hill.z - ME.pos.z); $('hillD').textContent = inHill(ME) ? 'ON HILL' : Math.round(d) + 'm'; const a = Math.atan2(M.hill.x - ME.pos.x, M.hill.z - ME.pos.z) - ME.yaw + Math.PI; $('hillA').style.transform = `rotate(${-a}rad)`; }
    } else if (G.rules.test) {
      $('score').innerHTML = `<b>${me.k}</b><i>TEST RANGE · KOs on dummies</i><b class="ld">∞</b>`;
    } else if (G.rules.duel) {
      let them = 0; for (const [id, s] of M.sc) if (id !== 'me' && M.ents.has(id)) them = Math.max(them, s.s || 0);
      $('score').innerHTML = `<b>${me.s || 0}</b><i>Round ${Math.max(1, DUEL.n)} · first to ${G.rules.rounds || 5}</i><b class="ld">${them}</b>`;
    } else {
      const rows = [...M.sc.entries()].filter(([id]) => M.ents.has(id)).sort((a, b) => b[1].k - a[1].k);
      const lead = rows[0], rank = rows.findIndex(r => r[0] === 'me') + 1;
      $('score').innerHTML = `<b>${me.k}</b><i>${rank ? '#' + rank : ''} · ${G.rules.oitc ? 'lives ' + Math.max(0, G.rules.lives - me.d) : 'first to ' + G.rules.score}</i><b class="ld">${lead ? lead[1].k : 0}</b>`;
    }
    $('hillI').hidden = !G.rules.koth;
  },
  board() {
    const b = $('boardT'); if (!b) return;
    const rows = [...M.ents.values()].map(e => [e, M.score(e.id)]).sort((a, b) => (G.rules.koth ? (a[0].team - b[0].team) * 1000 : 0) + (b[1].k - a[1].k));
    b.innerHTML = '<tr><th></th><th>Name</th><th>KOs</th><th>Out</th><th>HS</th>' + (G.rules.koth ? '<th>Hill</th>' : '') + '</tr>' + rows.map(([e, s], i) => `<tr class="${e === ME ? 'me' : ''}"><td>${i + 1}</td><td><span class="dot" style="background:#${new THREE.Color(G.rules.teams ? TEAM_COLS[e.team] : e.col).getHexString()}"></span>${esc(e.name)}${e.out ? ' ✕' : ''}</td><td>${s.k}</td><td>${s.d}</td><td>${s.hs}</td>${G.rules.koth ? '<td>' + Math.floor(s.s) + 's</td>' : ''}</tr>`).join('');
  },
};

/* ---------- dynamic resolution keeps the frame rate high on tablets ---------- */
const DYN = { pr:0, max:1, acc:0, n:0, t:0 };
function dynInit() { DYN.max = Math.min(devicePixelRatio || 1, SET.q >= 2 ? 2 : SET.q === 1 ? 1.75 : 1); DYN.pr = DYN.max; renderer.setPixelRatio(DYN.pr); resize(); }
function dynTick(dt) {
  if (!SET.dyn) return;
  DYN.acc += dt; DYN.n++; DYN.t += dt;
  if (DYN.t < 1.5) return;
  const avg = DYN.acc / DYN.n; DYN.acc = 0; DYN.n = 0; DYN.t = 0;
  // too slow: drop the costly extras first (effects, then shadows) and only then lower the resolution,
  // so the picture stays sharp; never below 0.8x so it doesn't go blurry
  let pr = DYN.pr;
  if (avg > 1 / 50) {
    if (POST.on && (SET.fx || 'auto') === 'auto') { POST.auto = false; POST.offAt = performance.now(); POST.flips++; setupPost(); }
    else if (renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; MOON.castShadow = false; scene.traverse(o => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) m.needsUpdate = true; } }); }
    else pr = Math.max(Math.min(1, DYN.max), pr - (avg > 1 / 35 ? .15 : .08));   // never below 1x: no blur
  } else if (avg < 1 / 58 && pr < DYN.max) pr = Math.min(DYN.max, pr + .05);
  // lots of spare speed for a while after auto turned the effects off: try them again (gives up after 2 tries)
  else if (!POST.on && !POST.auto && (SET.fx || 'auto') === 'auto' && POST.flips < 2 && avg < 1 / 90 && pr >= DYN.max - .01 && performance.now() - (POST.offAt || 0) > 20000) { POST.auto = true; setupPost(); }
  if (Math.abs(pr - DYN.pr) > .01) { DYN.pr = pr; renderer.setPixelRatio(pr); resize(); }
}

/* ---------- main loop ---------- */
let last = performance.now(), menuT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(.05, (now - last) / 1000); last = now;
  // a bug in one part must never freeze the picture: report it and keep drawing
  try { simStep(dt, now); } catch (e) { reportErr(e, 'sim'); }
  try { dynTick(dt); } catch (e) {}
  if (window.__noRender || (window.KR_GATE && KR_GATE.isOpen())) return;   // don't draw behind the sign-in screen
  try { present(); } catch (e) { reportErr(e, 'draw'); }
}
function simStep(dt, now) {
  if (G.state === 'play' || G.state === 'paused' || G.state === 'over') {
    const pad = pollPad();
    if (G.state === 'play') {
      lookUpdate(dt, pad);
      if (ME.alive) movePlayer(dt, pad);
      ME.air = !ME.onGround; ME.scoped = WEAP.scoped(); ME.eyeH = ME.eyeCur; ME.w = WEAP.cur().id; ME.camo = PROG.camoFor(ME.w); ME.slideOn = ME.slide > 0;
      weaponTick(dt);
      if (IN.keys.Tab || IN.board) $('board').hidden = false; else $('board').hidden = true;
    }
    const frozen = G.state === 'paused' && !G.online;
    if (!frozen) {
    for (const e of M.ents.values()) {
      if (e === ME) continue;
      if (e.bot && M.authority) { if (e.alive && G.state === 'play') botThink(e, dt); }
      else if (e.tgt) { const k = 1 - Math.exp(-dt * 14); const np = e.pos.clone().lerp(e.tgt, k); if (np.distanceTo(e.pos) > 6) np.copy(e.tgt); e.vel.lerp(e.tgtV || e.vel, k); e.pos.copy(np); let dy = e.tgtYaw - e.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); e.yaw += dy * k; e.pitch += ((e.tgtPitch || 0) - e.pitch) * k; }
      setOpGun(e.av, e.w, e.camo); animOp(e, dt);
      if (e.av && e.prot > 0) e.av.root.visible = e.alive && (G.t * 10 | 0) % 2 === 0;
    }
    projTick(dt); fxTick(dt);
    if (G.state !== 'over') matchTick(dt);
    }
    NET.tick(dt);
    cameraUpdate(dt);
    HUD.tick(dt);
  } else {
    // menu: slow fly-around of the arena
    menuT += dt * .08;
    const R = Math.min(70, Math.max(WORLD.hx, WORLD.hz) * .85); camera.position.set(Math.cos(menuT) * R, R * .45 + Math.sin(menuT * .7) * 3, Math.sin(menuT) * R); camera.lookAt(0, 2, 0);
    const mf = vfov(100); if (Math.abs(camera.fov - mf) > .01) { camera.fov = mf; camera.updateProjectionMatrix(); }
    VM.visible = false;
  }
  if (G.state !== 'menu') VM.visible = ME.alive && G.state !== 'over' && !(typeof tpActive === 'function' && tpActive());   // no gun-in-hand view in third person
  for (const p of PADS) if (p.arrow) { p.arrow.position.y = p.y + .9 + Math.sin(now / 300) * .15; p.arrow.rotation.y += dt * 2; }
  tilesTick(dt); for (const f of MAPFX) f(now / 1000);
  partTick(dt); tracerTick(dt); koRingTick(dt); waterTick(dt);
}

/* ---------- crash reports: unique errors are sent (no personal data) so they can be fixed ---------- */
const ERRS = { seen:new Set(), n:0 };
function reportErr(e, where) {
  const msg = String((e && (e.message || e.reason && e.reason.message)) || e || 'error').slice(0, 300);
  if (ERRS.seen.has(msg) || ERRS.n >= 6) return; ERRS.seen.add(msg); ERRS.n++;
  console.error(where, e);
  try {
    fetch('https://drfazxushjlsmumphpkb.supabase.co/rest/v1/rpc/dp_log_error', { method:'POST', headers:{ 'Content-Type':'application/json', apikey:'sb_publishable_pX_ztQJ49PakWIihig4m1g_exzN71Ie' },
      body:JSON.stringify({ m:msg, s:String((e && e.stack) || '').slice(0, 1400), u:navigator.userAgent, p:location.pathname, c:[where, G.state, G.mode, WORLD.id, 'q' + SET.q, WEAP.cur && WEAP.cur().id].join(' ') }) }).catch(() => {});
  } catch (x) {}
  try { UI.toast('Oops, a bug happened (' + msg.slice(0, 60) + '). A report was sent so it can be fixed.'); } catch (x) {}
}
addEventListener('error', ev => reportErr(ev.error || ev.message, 'window'));
addEventListener('unhandledrejection', ev => reportErr(ev.reason, 'promise'));
