/* ================= the story: Max and Rosa take Neon Bay back from the Vipers.
   Seven missions from Dex (and one from Detective Reyes). Choices add up to Hero or Outlaw, then a final choice: four endings. ================= */
const STORY = { q:0, karma:0, ending:null, endings:{} };
try { Object.assign(STORY, JSON.parse(localStorage.getItem('gts_story') || '{}')); } catch (e) {}
function saveStory() { try { localStorage.setItem('gts_story', JSON.stringify({ q:STORY.q, karma:STORY.karma, ending:STORY.ending, done2:STORY.done2, endings:STORY.endings })); } catch (e) {} }
const ENEMIES = [], CONTACTS = {};
let MIS = null;   // the mission being played: { d:def, s:step, t, ... }
const WHO = { Dex:['🔧', '#ff8a3d'], Max:['😎', '#ff3fa4'], Rosa:['🛹', '#2fe6ff'], Reyes:['👮', '#6f95ff'], Lenny:['🐀', '#b8b0a0'], Serpent:['🐍', '#57e07a'] };

/* ---------- talking: a box at the bottom, tap to go on, buttons for choices ---------- */
let TALK = null;
function talk(lines, done) {
  TALK = { lines, i:0, done }; G.state = 'talk'; if (document.pointerLockElement) document.exitPointerLock(); IN.fire = false; IN.keys = {}; talkShow();
}
function talkShow() {
  const L = TALK.lines[TALK.i], w = WHO[L.w] || ['💬', '#fff'], el = $('talk'); el.hidden = false;
  el.innerHTML = `<div class="who" style="color:${w[1]}">${w[0]} ${esc(L.w)}</div><div class="say">${esc(L.t)}</div>` +
    (L.ch ? `<div class="ch">${L.ch.map((c, k) => `<button data-k="${k}">${esc(c[0])}${c[2] ? `<small>${esc(c[2])}</small>` : ''}</button>`).join('')}</div>` : `<div class="go">${TOUCH ? 'Tap' : 'Click or press E'} to continue ▸</div>`);
  el.querySelectorAll('button').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); SFX.click(); const c = L.ch[+b.dataset.k], d = TALK.done; talkEnd(); c[1](); if (d) d(); }));
}
function talkNext() { if (!TALK) return; const L = TALK.lines[TALK.i]; if (L.ch) return; SFX.click(); TALK.i++; if (TALK.i >= TALK.lines.length) { const d = TALK.done; talkEnd(); if (d) d(); } else talkShow(); }
function talkEnd() { TALK = null; $('talk').hidden = true; if (G.state === 'talk') { G.state = 'play'; if (!TOUCH && canvas.requestPointerLock) canvas.requestPointerLock(); } }
$('talk').addEventListener('click', e => { e.stopPropagation(); talkNext(); });
addEventListener('keydown', e => { if (TALK && (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter')) talkNext(); });

/* ---------- labels over heads ---------- */
function label(text, col, scale) {
  const t = canvasTex(256, 64, (g, w, h) => { g.font = '900 40px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(text, w / 2, h / 2); g.fillStyle = col; g.fillText(text, w / 2, h / 2); }, true);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:t, transparent:true, depthTest:false, toneMapped:false })); s.scale.set(2 * (scale || 1), .5 * (scale || 1), 1); s.renderOrder = 5; return s;
}
function setTag(p, text, col) { if (p.tagT === text) return; p.tagT = text; if (p.tag) { p.tag.removeFromParent(); p.tag = null; } if (text) { p.tag = label(text, col || '#fff', text.length < 3 ? .8 : 1); p.tag.position.y = 2.45; p.c.root.add(p.tag); } }

/* ---------- the Vipers ---------- */
const BANDM = new THREE.MeshStandardMaterial({ color:0x2fbf4f, roughness:.5 });
function viperLook(c, boss) {
  if (c.headA) { const S = c.headS, hw = S.x / 2, hh = S.y / 2, hd = S.z / 2, A = c.headA;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true), BANDM); band.scale.set(hw * 1.12, hh * .22, hd * 1.12); band.position.y = hh * .42; A.add(band);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(hw * .2, 8, 6), BANDM); knot.position.set(0, hh * .38, -hd * 1.12); A.add(knot);
    for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(hw * .14, hh * .5, hd * .05), BANDM); t.position.set(sx * hw * .12, hh * .1, -hd * 1.15); t.rotation.z = sx * .3; A.add(t); }
    if (boss) { const gold = new THREE.MeshStandardMaterial({ color:0xf0c040, metalness:.9, roughness:.25 }), ch = new THREE.Mesh(new THREE.TorusGeometry(hw * 1.1, hw * .07, 6, 20), gold); ch.position.y = -hh * 1.45; ch.rotation.x = Math.PI / 2 - .3; A.add(ch); }
    BANDM.side = THREE.DoubleSide; return; }
  const head = c.body && c.body.getObjectByName('Head'); if (!head) return; const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.41, .41, .12, 4, 1, true), BANDM); band.rotation.y = Math.PI / 4; band.scale.set(1, 1, 1); band.position.y = .52; g.add(band);
  const knot = new THREE.Mesh(new THREE.BoxGeometry(.14, .14, .14), BANDM); knot.position.set(0, .5, -.42); g.add(knot);
  for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(.06, .26, .04), BANDM); t.position.set(s * .06, .36, -.44); t.rotation.z = s * .3; g.add(t); }
  if (boss) { const gold = new THREE.MeshStandardMaterial({ color:0xf0c040, metalness:.9, roughness:.25 }), crown = new THREE.Mesh(new THREE.CylinderGeometry(.3, .34, .16, 6, 1, true), gold); crown.position.y = .86; g.add(crown); }
  head.add(headFit(g));
}
function spawnViper(x, z, o) {
  o = o || {}; const skin = o.skin || pick(['ped-a', 'ped-c', 'ped-d', 'skater-masculine', 'adventurer']);
  const c = makeChar(skin, { random:true, fem:o.boss ? false : Math.random() < .2, outfit:o.boss ? { shirt:0x3a1d4a, pants:0x1a1a1a, shoes:0x101010, sleeve:'long', hair:'short', hairC:0x101010, beard:'full' } : { shirt:pick([0x1b1b1f, 0x1d3a24, 0x2a2a2a, 0x24402c]), pants:pick([0x1a1a1a, 0x24304a]), shoes:0x101010 } }); viperLook(c, o.boss); if (o.boss) c.body.scale.multiplyScalar(1.08);
  c.pos.set(x, floorY(x, z), z); c.yaw = o.yaw != null ? o.yaw : Math.random() * 6.28;
  const p = { c, enemy:true, hp:o.hp || 80, gunId:o.gun || pick(['pistol', 'pistol', 'smg']), grp:o.grp || 'a', home:new V3(x, 0, z), patrol:o.patrol || null, pi:0, alert:false, sus:0, boss:!!o.boss, name:o.name };
  c.gun = gunModel(p.gunId);
  p.onHit = () => { if (!p.dead) alertGroup(p.grp, 'hit'); };
  ENEMIES.push(p); return p;
}
function alertGroup(grp, why) {
  let any = false; for (const e of ENEMIES) if (e.grp === grp && !e.dead && !e.alert) { e.alert = true; any = true; }
  if (any && MIS && MIS.onAlert) MIS.onAlert(why);
}
// a shot was heard: Vipers within earshot come running
function enemyHear(p, loud) { for (const e of ENEMIES) if (!e.dead && !e.alert && e.c.pos.distanceTo(p) < Math.max(loud * .9, 6)) alertGroup(e.grp, 'shot'); }
function enemyTick(dt) {
  const h = HERO, hp = h.car ? h.car.pos : h.pos;
  for (const p of ENEMIES) {
    const c = p.c; if (p.dead) { animChar(c, dt, 0); continue; }
    if (p.surrender) { c.aimDir = null; animChar(c, dt, 0, { hands:true }); continue; }
    if (c.down > 0) { c.down -= dt; animChar(c, dt, 0); continue; }
    const dx = hp.x - c.pos.x, dz = hp.z - c.pos.z, d = Math.hypot(dx, dz) || 1;
    let sp = 0, face = null; c.aimDir = null;
    if (!p.alert) {
      // patrol and look around; seeing you fills a "?" meter
      if (p.patrol) { const t = p.patrol[p.pi % p.patrol.length], tx = t[0] - c.pos.x, tz = t[1] - c.pos.z, L = Math.hypot(tx, tz); if (L < .6) { p.wait = (p.wait || 0) + dt; if (p.wait > 2.5) { p.wait = 0; p.pi++; } } else { sp = 1.5; face = Math.atan2(tx, tz); c.pos.x += tx / L * sp * dt; c.pos.z += tz / L * sp * dt; } }
      else if (Math.random() < dt * .3) p.look = c.yaw + rnd(-1.2, 1.2);
      if (p.look != null && !p.patrol) face = p.look;
      const f = new V3(Math.sin(c.yaw), 0, Math.cos(c.yaw)), cone = (dx * f.x + dz * f.z) / d;
      const sees = !h.dead && d < (h.car ? 30 : 22) && (cone > .4 || d < 3.5) && colRay(c.pos, hp, 1.5);
      p.sus = clamp(p.sus + (sees ? dt * (d < 9 ? 2.6 : 1.2) * (h.car ? 1.4 : 1) * (IN.keys.ControlLeft || IN.keys.KeyC ? .55 : 1) : -dt * .4), 0, 1);
      if (p.sus > .05 && sees) face = Math.atan2(dx, dz);
      if (p.sus >= 1) alertGroup(p.grp, 'seen');
      setTag(p, p.sus > .05 ? '?' : '', '#ffd23f');
    } else if (!h.dead) {
      setTag(p, p.boss ? p.name : p.label || '!', p.boss ? '#57e07a' : '#ff5a5a');
      face = Math.atan2(dx, dz);
      const los = colRay(c.pos, hp, 1.4), K = p.kind;
      if (K === 'sniper') sp = los ? 0 : 3; else if (K === 'rusher') sp = d > 2.5 ? 7 : 0; else if (d > 16 || !los) sp = 5.2; else if (d < 7) sp = -2.5;
      sp *= p.speedK || 1;
      // heavies lob a grenade now and then
      if (K === 'heavy' && los && d > 9 && d < 32 && (p.nadeT || 0) < G.t) { p.nadeT = G.t + rnd(7, 11); const from = c.pos.clone().setY(c.pos.y + 1.7), dir = new V3(hp.x - from.x, 0, hp.z - from.z).normalize(); throwNade(from, dir, Math.min(17, d * .62), 'npc'); }
      if (sp) { const s = Math.sign(sp); c.pos.x += dx / d * sp * dt; c.pos.z += dz / d * sp * dt; sp = Math.abs(sp); void s; }
      if (los && d < (p.kind === 'sniper' ? 140 : 40)) { c.aimDir = new V3(dx, (hp.y + 1.1) - (c.pos.y + 1.4), dz).normalize(); const hs = h.car ? Math.abs(h.car.speed) : Math.hypot(PLAYER.vel.x, PLAYER.vel.z);
        npcShoot(p, dt, clamp(((p.boss ? .5 : .4) - d * (p.kind === 'sniper' ? .002 : .009) - hs * .025) * (p.accK || 1), .07, .6), G => heroHurt(G.dmg * (p.boss ? .4 : p.kind === 'sniper' ? .22 : .3))); }
    } else setTag(p, '');
    if (face != null) c.yaw = lerp(c.yaw, c.yaw + angDiff(face, c.yaw), Math.min(1, dt * 6));
    colPush(c.pos, .4, 1); c.pos.y = floorY(c.pos.x, c.pos.z); animChar(c, dt, sp);
  }
}
function enemiesClear() { for (const p of ENEMIES) { charRemove(p.c); if (p.c.gun) p.c.gun.removeFromParent(); } ENEMIES.length = 0; }
const left = grp => ENEMIES.filter(e => e.grp === grp && !e.dead).length;

/* ---------- the people who give you missions ---------- */
function contactMake(id, skin, x, z, yaw, o) {
  const c = makeChar(skin, Object.assign({ hero:true }, o)); c.pos.set(x, floorY(x, z), z); c.yaw = yaw; const p = { c, id }; setTag(p, id, (WHO[id] || [])[1]); CONTACTS[id] = p;
  const m = ringMark(0xffd23f); m.position.set(x + Math.sin(yaw) * 2.2, 0, z + Math.cos(yaw) * 2.2); scene.add(m); p.mark = m; p.mx = m.position.x; p.mz = m.position.z;
  const ex = label('!', '#ffd23f', 1.4); ex.position.set(0, 3.1, 0); c.root.add(ex); p.ex = ex; return p;
}
function storyStart() {
  storyStop(); if (NETG.room) return;   // the story is for playing on your own
  const H = WORLD.places.hideout, P = WORLD.places.police;
  contactMake('Dex', 'dex', H.x + 6, H.z - 1, Math.atan2(H.b.x - H.x, H.b.z - H.z) + Math.PI);
  contactMake('Reyes', 'police', P.x + 6, P.z, Math.atan2(P.b.x - P.x, P.b.z - P.z) + Math.PI, { cop:true, fem:true, hero:true, outfit:{ cap:false, hair:'pony', hairC:0x1a1210, tie:0x1a1a1a, shirt:0x2a2a30, sleeve:'long', pants:0x22222a } });
}
function storyStop() { if (MIS) misEnd(); for (const k in CONTACTS) { const p = CONTACTS[k]; charRemove(p.c); p.mark.removeFromParent(); delete CONTACTS[k]; } enemiesClear(); $('obj').hidden = true; $('boss').hidden = true; }

/* ---------- the missions ---------- */
const sayDex = t => ({ w:'Dex', t }), sayMax = t => ({ w:'Max', t }), sayRosa = t => ({ w:'Rosa', t }), me = t => ({ w:HERO.n, t });
const MISSIONS = [
  { n:'Fresh Start', giver:'Dex',
    intro:() => [sayDex('Max! Rosa! You\'re back in Neon Bay. About time.'), sayDex('While you were gone, a gang called the Vipers took over. They run the docks, the clubs... even some of the cops.'), sayMax('So we take it back.'), sayRosa('Obviously.'), sayDex('Ha! First you need wheels. Grab any car and bring it here to the garage.')],
    start(M) { M.s = 'car'; },
    tick(M) { const h = HERO, Hd = WORLD.places.hideout; if (!h.car || h.car.T.heli || h.car.T.boat) { obj('Steal a car and bring it to the garage'); M.tgt = null; return; }
      obj('Drive it back to the garage'); M.tgt = Hd; if (Math.hypot(h.car.pos.x - Hd.x, h.car.pos.z - Hd.z) < 8) misWin(M); },
    outro:() => [sayDex('Nice ride. Keep it.'), sayDex('Here\'s some cash and pistol bullets. Come back when you\'re ready for real work.')],
    reward() { MONEY.bank += 500; INV.ammo.p += 24; saveMoney(); saveInv(); return '$500 + pistol bullets'; } },

  { n:'Viper Turf', giver:'Dex',
    intro:() => [sayDex('The Vipers hang out in a lot on the west side. Six of them, all armed.'), sayDex('Take this SMG and show them Neon Bay isn\'t theirs. And be careful: they shoot back.')],
    start(M) { giveGun('smg', 90); const T = WORLD.places.turf;
      for (let k = 0; k < 6; k++) spawnViper(T.x + rnd(-14, 14), T.z + rnd(0, 18), { grp:'turf', gun:k < 2 ? 'smg' : 'pistol' }); },
    tick(M) { const T = WORLD.places.turf, n = left('turf'); obj(`Take out the Vipers at their turf (${n} left)`); M.tgt = n ? T : null; if (!n) misWin(M); },
    outro:() => [sayDex('The Vipers are going to be mad now. Good.'), me('They started it.')],
    reward() { MONEY.bank += 800; saveMoney(); return '$800 + SMG'; } },

  { n:'The Rat', giver:'Dex',
    intro:() => [sayDex('A guy called Lenny sells secrets to the Vipers. He\'s fishing at the end of the pier.'), sayDex('Catch him and make him talk. Don\'t let him get away, and don\'t take him out, we need him talking!')],
    start(M) { const P = WORLD.places.pier; const x = P.x1 - 6, z = (P.z0 + P.z1) / 2; const c = makeChar('ped-d', { random:true, fem:false, outfit:{ shirt:0xe8a23a, sleeve:'short', pants:0x8a7a60, hair:'bald', beard:'stubble' } }); c.pos.set(x, floorY(x, z), z); M.lenny = { c, hp:60, grp:'lenny' }; setTag(M.lenny, 'Lenny', '#b8b0a0'); M.lenny.onHit = () => {}; M.lenny.onDie = () => LATER.push({ t:G.t + .1, f:() => storyFail('Lenny can\'t talk now') }); },
    tick(M, dt) { const L = M.lenny, c = L.c, h = HERO, d = Math.hypot(c.pos.x - h.pos.x, c.pos.z - h.pos.z);
      obj(M.run ? 'Catch Lenny! (run into him)' : 'Find Lenny at the end of the pier'); M.tgt = c.pos;
      if (!M.run || L.dead || c.down > 0) { if (c.down > 0) c.down -= dt; animChar(c, dt, 0); }
      if (d < 22) M.run = true;
      if (M.run && !L.dead && c.down <= 0) { // he runs away from you, along the land
        let ax = c.pos.x - h.pos.x, az = c.pos.z - h.pos.z, l = Math.hypot(ax, az) || 1; ax /= l; az /= l; if (c.pos.x > WORLD.beachX - 10 && !M.offPier) { ax = -1; az = Math.sign(az) * .2; } if (c.pos.x < WORLD.beachX - 20) M.offPier = true;
        if (isSea(c.pos.x + ax * 3, c.pos.z + az * 3)) { ax = -1; } const sp = 6.6; c.pos.x += ax * sp * dt; c.pos.z += az * sp * dt; colPush(c.pos, .4, 1); c.pos.y = floorY(c.pos.x, c.pos.z); c.yaw = Math.atan2(ax, az); animChar(c, dt, sp); L.flee = 0; }
      if (!L.dead && d < 1.8 && !h.car) { M.caught = true; talk([{ w:'Lenny', t:'Okay, okay! Don\'t hurt me!' }, { w:'Lenny', t:'The Vipers\' boss is called Serpent. His plans are in a briefcase at the Viper Co. office.' },
        { w:'Lenny', t:'Please... let me go. I\'ll leave town tonight, I swear.', ch:[['Let him go', () => { STORY.karma++; toast('😇 Hero +1'); misWin(M); }, 'Hero'], ['Hand him over to Dex', () => { STORY.karma--; toast('😈 Outlaw +1'); misWin(M); }, 'Outlaw']] }]); } },
    end(M) { if (M.lenny && !M.lenny.dead) charRemove(M.lenny.c); },
    outro:() => [sayDex('A briefcase full of Serpent\'s plans? That\'s our next job.'), sayDex('Take this shotgun for now.')],
    reward() { giveGun('shotgun', 24); MONEY.bank += 600; saveMoney(); return '$600 + Shotgun'; } },

  { n:'Quiet Please', giver:'Dex',
    intro:() => [sayDex('The briefcase is in the yard of the Viper Co. office. Five guards walk around it.'), sayDex('Go quiet. Here\'s a silencer for your pistol. Crouch to sneak (Ctrl or C), and stay behind them.'), sayRosa('Sneaky is my favourite.'), sayDex('If they spot you, they\'ll call for backup. Grab the case and bring it here.')],
    start(M) { giveGun('silenced', 36); INV.cur = 'silenced'; heroGun(); const O = WORLD.places.office;
      const R = [[-16, 4], [16, 4], [16, 26], [-16, 26]];
      for (let k = 0; k < 5; k++) { const pts = k < 4 ? [R[k], R[(k + 1) % 4]].map(([a, b]) => [O.x + a, O.z + b]) : null; spawnViper(O.x + (pts ? pts[0][0] - O.x : 0), O.z + (pts ? pts[0][1] - O.z : 14), { grp:'office', patrol:pts, gun:'pistol', yaw:Math.PI }); }
      const cs = new THREE.Mesh(new THREE.BoxGeometry(.6, .45, .2), new THREE.MeshStandardMaterial({ color:0x3a2a1a, roughness:.4, metalness:.2 })); cs.position.set(O.x, .5, O.z + 14); scene.add(cs); M.case = cs; M.ghost = true; },
    onAlert(M) { if (!M.backup) { M.backup = true; M.ghost = false; toast('🚨 You were spotted! Backup is coming'); const O = WORLD.places.office; for (let k = 0; k < 4; k++) spawnViper(O.x + rnd(-30, 30), O.z + 40, { grp:'office', gun:'smg' }); alertGroup('office'); } },
    tick(M) { const O = WORLD.places.office, h = HERO;
      if (!M.got) { obj(M.ghost ? 'Sneak in and grab the briefcase (stay out of sight)' : 'Spotted! Grab the briefcase anyway'); M.tgt = M.case.position; M.case.rotation.y += .02;
        if (!h.car && h.pos.distanceTo(M.case.position.clone().setY(h.pos.y)) < 1.8) { M.got = true; M.case.removeFromParent(); SFX.cash(); toast('💼 Got the briefcase!'); } }
      else { obj('Bring the briefcase to the garage'); M.tgt = WORLD.places.hideout; if (Math.hypot(h.pos.x - M.tgt.x, h.pos.z - M.tgt.z) < 6) misWin(M); } },
    end(M) { if (M.case) M.case.removeFromParent(); },
    outro:M => [sayDex('Let\'s see... Serpent is going to rob the Neon Bay Bank and frame YOU for it.'), me('Then we rob it first.'), sayDex('That\'s the spirit.')],
    reward(M) { const b = M.ghost ? 1000 : 0; MONEY.bank += 1500 + b; saveMoney(); return '$' + (1500 + b) + (b ? ' (ghost bonus!)' : ''); } },

  { n:'The Big Score', giver:'Dex',
    intro:() => [sayDex('Rob the bank before the Vipers do. It\'s going to get loud.'), sayDex('Take this rifle. Then lose the cops and bring the cash back here.')],
    start(M) { giveGun('rifle', 90); HEIST.cool.bank = 0; M.h0 = MONEY.heists; M.b0 = MONEY.bank; },
    tick(M) { const h = HERO; if (MONEY.heists > M.h0 && !M.chose) { M.chose = true; const got = MONEY.bank - M.b0;
        talk([sayDex('$' + got.toLocaleString() + '! That\'s a LOT of money.'), sayDex('The Vipers have been squeezing everyone in this city for months...', 0), { w:'Dex', t:'What do we do with it?', ch:[['Share half with the people of Neon Bay', () => { MONEY.bank -= Math.floor(got / 2); saveMoney(); STORY.karma++; toast('😇 Hero +1'); misWin(M); }, 'Hero'], ['Keep it all', () => { STORY.karma--; toast('😈 Outlaw +1'); misWin(M); }, 'Outlaw']] }]); return; }
      if (h.cash > 0) { obj(h.stars ? 'Lose the police!' : 'Stash the cash at the garage'); M.tgt = WORLD.places.hideout; } else { obj('Rob the Neon Bay Bank'); M.tgt = WORLD.places.bank; } },
    outro:() => [sayDex('One more thing. A detective was asking about you. Reyes. She\'s at the police station.'), sayDex('Go talk to her. Lose any police first!')],
    reward() { return 'Assault Rifle'; } },

  { n:'Detective Reyes', giver:'Reyes',
    intro:() => [{ w:'Reyes', t:'Max and Rosa. I know exactly what you two have been doing.' }, { w:'Reyes', t:'I also know the Vipers paid off half of my department. I want Serpent behind bars.' },
      { w:'Reyes', t:'So. Are you going to help me?', ch:[['Work with Reyes', () => { STORY.karma++; toast('😇 Hero +1'); }, 'Hero'], ['Pay her $2,000 to look away', () => { STORY.karma--; MONEY.bank = Math.max(0, MONEY.bank - 2000); saveMoney(); toast('😈 Outlaw +1'); }, 'Outlaw']] }],
    start(M) { giveGun('sniper', 15); const D = WORLD.places.docks; for (const [a, b] of [[-12, -26], [14, 24], [-14, 22]]) spawnViper(D.x + a, D.z + b, { grp:'look', gun:'rifle', yaw:Math.PI / 2 * Math.sign(a) }); toast('🔭 Reyes gave you a Sniper Rifle'); },
    tick(M) { const n = left('look'); obj(`Take out Serpent's ${n} lookouts at the docks (from far away!)`); M.tgt = n ? WORLD.places.docks : null; if (!n) misWin(M); },
    outro:() => [{ w:'Reyes', t:'The lookouts are gone. Serpent is alone with his crew at the docks now.' }, { w:'Reyes', t:'Dex will know what to do. Good luck.' }],
    reward() { MONEY.bank += 1000; saveMoney(); return '$1,000 + Sniper Rifle'; } },

  { n:'Serpent', giver:'Dex',
    intro:() => [sayDex('This is it. Serpent is at the docks with his whole crew.'), sayMax('Let\'s end this.'), sayRosa('Together.'), sayDex('Buy armor at the gun shop first. Trust me.')],
    start(M) { const D = WORLD.places.docks;
      M.boss = spawnViper(D.x, D.z, { grp:'boss', boss:true, gun:'rifle', hp:650, name:'Serpent', skin:'criminal-masculine' });
      for (let k = 0; k < 8; k++) spawnViper(D.x + rnd(-16, 16), D.z + rnd(-26, 26), { grp:'boss', gun:pick(['smg', 'rifle', 'shotgun', 'pistol']) });
      M.boss.onHit = () => { alertGroup('boss'); if (M.boss.hp < 120 && !M.boss.surrender) { M.boss.hp = 9999; M.boss.surrender = true; M.boss.c.gun && (M.boss.c.gun.removeFromParent(), M.boss.c.gun = null); setTag(M.boss, '🏳', '#fff'); } };
      $('boss').hidden = false; },
    tick(M) { const B = M.boss, n = left('boss') - (B.surrender ? 1 : 0);
      $('boss').innerHTML = `<b>🐍 SERPENT</b><i style="width:${B.surrender ? 0 : clamp((B.hp - 120) / 530, 0, 1) * 100}%"></i>`;
      if (!B.surrender) { obj(`Take down Serpent (${n} Vipers with him)`); M.tgt = B.c.pos; return; }
      if (n > 0) { obj(`Serpent gave up! Clear out his crew (${n} left)`); M.tgt = B.c.pos; return; }
      obj('Talk to Serpent'); M.tgt = B.c.pos;
      if (!HERO.car && HERO.pos.distanceTo(B.c.pos) < 3 && !M.end) { M.end = true; talk([{ w:'Serpent', t:'Okay! OKAY! I give up! What do you want?' }, { w:HERO.n, t:'Neon Bay.' },
        { w:'Serpent', t:'...so what happens to me now?', ch:[['Call Detective Reyes', () => ending(STORY.karma >= 1 ? 'hero' : 'betrayed'), 'Hand him to the police'], ['The Vipers work for us now', () => ending('king'), 'Take over the city'], ['Take his money and leave town', () => ending('escape'), 'Fly off into the sunset']] }]); } },
    reward() { return ''; } },
];
const ENDINGS = {
  hero:{ t:'HEROES OF NEON BAY', c:'#7dff9a', cash:3000, s:'Detective Reyes arrests Serpent. With the Vipers gone the city throws a parade, and your records are wiped clean. Max and Rosa are heroes now... mostly.' },
  betrayed:{ t:'DOUBLE-CROSSED', c:'#ff5a5a', cash:1000, s:'Reyes cuffs Serpent... then turns to you. "You two aren\'t exactly angels." Max and Rosa escape out the back window: still wanted, still free. Maybe be a bit nicer next time?' },
  king:{ t:'KINGS OF NEON BAY', c:'#ffd23f', cash:6000, s:'The Vipers bow to their new bosses. Max and Rosa run the city from the top floor of the tallest tower downtown. Neon Bay belongs to you now.' },
  escape:{ t:'SUNSET ESCAPE', c:'#ff8a3d', cash:8000, s:'With Serpent\'s money in a duffel bag, Max and Rosa fly off over the sea into the sunset. Somewhere far away, a quiet beach is waiting.' },
};
function ending(k) {
  const E = ENDINGS[k]; STORY.ending = k; STORY.endings[k] = 1; STORY.q = CH1;   // chapter 2 opens up next MONEY.bank += E.cash; saveMoney(); saveStory();
  if (MIS) misEnd(); enemiesClear(); $('boss').hidden = true; for (const id in CONTACTS) { CONTACTS[id].mark.visible = false; CONTACTS[id].ex.visible = false; }
  G.state = 'paused'; if (document.pointerLockElement) document.exitPointerLock(); UI.show('ending');
}

/* ---------- running a mission ---------- */
function obj(t) { const o = $('obj'); if (o.dataset.t !== t) { o.dataset.t = t; o.innerHTML = '<small>' + esc(MIS ? MIS.d.n.toUpperCase() : '') + '</small>' + esc(t); } o.hidden = false; }
function misStart(d) {
  const go = () => { MIS = { d, s:0, t:0 }; for (const id in CONTACTS) { CONTACTS[id].mark.visible = false; CONTACTS[id].ex.visible = false; } d.start(MIS); MIS.onAlert = d.onAlert ? (w => d.onAlert(MIS, w)) : null; big(d.n.toUpperCase(), 'Mission ' + (STORY.q + 1) + ' of ' + MISSIONS.length); SFX.cash(); };
  talk(d.intro(), go);
}
function misWin(M) {
  if (!MIS || MIS !== M || M.won) return; M.won = true; const d = M.d;
  const finish = () => { const r = d.reward(M); STORY.q++; saveStory(); big('MISSION PASSED', r); SFX.cash(); misEnd(); };
  const o = d.outro ? d.outro(M) : null; if (o && o.length) LATER.push({ t:G.t + .5, f:() => talk(o, finish) }); else finish();
}
function storyFail(why) { if (!MIS) return; const M = MIS; misEnd(); big('MISSION FAILED', why); }
function misEnd() {
  const M = MIS; if (!M) return; if (M.d.end) M.d.end(M); MIS = null; enemiesClear(); $('obj').hidden = true; $('boss').hidden = true;
  for (const id in CONTACTS) { CONTACTS[id].mark.visible = true; CONTACTS[id].ex.visible = true; }
}
function storyTick(dt) {
  enemyTick(dt);
  // the contacts stand still and the next mission's marker glows
  const next = MISSIONS[STORY.q], h = HERO;
  let near = false;   // one prompt for all contacts (before, the next contact in the list hid it again, so on iPad it could never be tapped)
  for (const id in CONTACTS) { const p = CONTACTS[id], on = !MIS && next && next.giver === id && !STORY.done2; p.mark.visible = p.ex.visible = on; p.ex.position.y = 3.1 + Math.sin(G.t * 3) * .1;
    animChar(p.c, dt, 0);
    if (on && !h.car && Math.hypot(h.pos.x - p.mx, h.pos.z - p.mz) < 3.5) {
      near = true;
      if (h.stars > 0) showPrompt('🚨 Lose the police first', 'story');
      else { showPrompt(`📖 Start mission: ${next.n}${TOUCH ? ' (tap)' : ' (E)'}`, 'story'); if (pressed('KeyE')) { hidePrompt('story'); misStart(next); } }
    } }
  if (!near) hidePrompt('story');
  if (MIS) MIS.d.tick(MIS, dt);
  else if (!STORY.done2 && next) { const c = CONTACTS[next.giver]; if (c && G.t > 3) { const o = $('obj'); o.hidden = false; const t = `Next mission: see ${next.giver} (yellow ! on the map)`; if (o.dataset.t !== t) { o.dataset.t = t; o.innerHTML = '<small>STORY ' + (STORY.q + 1) + '/' + MISSIONS.length + '</small>' + esc(t); } } }
  else $('obj').hidden = true;
  // the gun shop
  const S = WORLD.places.guns; if (S && !h.car) { if (Math.hypot(h.pos.x - S.x, h.pos.z - S.z) < 3) { showPrompt(h.stars ? '🚨 The shop won\'t serve you with the police after you' : '🔫 Gun shop' + (TOUCH ? '' : ' (E)'), 'shop'); if (!h.stars && pressed('KeyE')) { hidePrompt('shop'); openShop(); } } else hidePrompt('shop'); }
}
function storyReset() { STORY.q = 0; STORY.karma = 0; STORY.ending = null; STORY.done2 = null; saveStory(); }

/* ---------- the gun shop ---------- */
const SHOP = [
  { id:'armor', n:'Body armor', d:'Soaks up most of the damage you take', price:400, can:() => (HERO.armor || 0) < 100, buy:() => { HERO.armor = 100; } },
  { id:'nades', n:'Grenades ×3', d:'Press G (or the 💣 button) to throw', price:150, can:() => (INV.nades || 0) < 12, buy:() => { INV.nades = (INV.nades || 0) + 3; } },
  { id:'heal', n:'First-aid kit', d:'Back to full health', price:100, can:() => HERO.hp < 100, buy:() => { HERO.hp = 100; } },
  { id:'revolver', n:'Revolver', d:'Six big shots', price:900, can:() => !INV.guns.revolver, buy:() => giveGun('revolver', 18) },
  { id:'silenced', n:'Silencer', d:'Quiet pistol: people far away don\'t hear it', price:1200, can:() => !INV.guns.silenced, buy:() => giveGun('silenced', 24) },
];
function openShop() { G.state = 'paused'; if (document.pointerLockElement) document.exitPointerLock(); UI.show('shop'); }
function shopBuy(id) {
  let it = SHOP.find(s => s.id === id), price, fn;
  if (it) { if (!it.can()) return; price = it.price; fn = it.buy; }
  else if (AMMO[id]) { price = AMMO[id].price; fn = () => { INV.ammo[id] += AMMO[id].amt; }; }
  else return;
  if (MONEY.bank < price) { toast('Not enough money in the bank'); SFX.click(); return; }
  MONEY.bank -= price; fn(); saveMoney(); saveInv(); SFX.cash(); UI.show('shop');
}
