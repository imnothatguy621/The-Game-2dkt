/* ================= Chapter 2: The Collector. Serpent was only a middleman; the real boss smuggles through the airport.
   Five missions in the new parts of the map, and two more endings. ================= */
const CH1 = 7;   // missions in chapter 1
// a simple driver for mission cars: aim at a point, keep to a speed
function aiDrive(v, dt, tx, tz, maxSp) {
  const dx = tx - v.pos.x, dz = tz - v.pos.z, d = angDiff(Math.atan2(-dx, -dz), v.yaw);
  carDrive(v, dt, { thr:v.speed < maxSp * (Math.abs(d) > .5 ? .55 : 1) ? 1 : -.2, steer:clamp(d * 2.2, -1, 1), hb:false, boost:false }); carPose(v);
  return Math.hypot(dx, dz);
}
const sayReyes = t => ({ w:'Reyes', t });
WHO.Collector = ['🎩', '#c9a0ff'];
const HQ = { x:-507, z:163 };
MISSIONS.push(
  { n:'House Party', giver:'Dex', ch:2,
    intro:() => [sayDex('Bad news. Serpent was only a middleman. Somebody bigger was paying him.'), sayDex('They call him The Collector. Nobody has ever seen his face.'), sayRosa('Then let\'s go find it.'),
      sayDex('His crew is hiding in a house out in the suburbs. Clear them out and search the place.')],
    start(M) { const kinds = ['rusher', 'rusher', 'heavy', null, null, null];
      kinds.forEach((k, i) => { const x = HQ.x + rnd(-14, 14), z = HQ.z + rnd(-14, 14); if (k) spawnKind(k, x, z, { grp:'hq' }); else spawnViper(x, z, { grp:'hq', gun:pick(['smg', 'pistol']) }); }); },
    tick(M) { const n = left('hq');
      if (n) { obj(`Clear out The Collector's crew in the suburbs (${n} left)`); M.tgt = HQ; return; }
      if (!M.mk) { M.mk = markAt(0xffd23f, HQ.x - 6, HQ.z); }
      obj('Search the house'); M.tgt = { x:HQ.x - 6, z:HQ.z };
      if (!HERO.car && Math.hypot(HERO.pos.x - HQ.x + 6, HERO.pos.z - HQ.z) < 2.5) misWin(M); },
    end(M) { if (M.mk) M.mk.removeFromParent(); },
    outro:() => [me('A map of the airport... with a cargo plane circled.'), sayDex('He\'s shipping something out. And a courier is taking the papers up the mountain road right now!')],
    reward() { MONEY.bank += 1500; saveMoney(); return '$1,500'; } },

  { n:'Mountain Courier', giver:'Dex', ch:2,
    intro:() => [sayDex('The courier is waiting at the bottom of the mountain road in a black car.'), sayDex('When he sees you he\'ll run for the lookout. Wreck his car before he gets to the top!')],
    start(M) { const P = REG.mtn, s = P[4]; M.car = carMake('sports', s.x, s.z, Math.atan2(-(P[6].x - s.x), -(P[6].z - s.z)), { courier:true }); M.car.hp = 520;
      M.car.g.traverse(o => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.color.multiplyScalar(.2); } }); M.k = 6; },
    tick(M, dt) { const v = M.car, P = REG.mtn, h = HERO, hp = h.car ? h.car.pos : h.pos;
      if (v.dead) { if (!M.mk) M.mk = markAt(0xffd23f, v.pos.x + 3, v.pos.z, v.pos.y); obj('Grab the papers from the wreck'); M.tgt = v.pos;
        if (!h.car && h.pos.distanceTo(v.pos) < 5) misWin(M); return; }
      if (!M.run && hp.distanceTo(v.pos) < 90) { M.run = true; toast('🏎 He\'s seen you!'); }
      obj(M.run ? 'Wreck the courier\'s car before the lookout!' : 'Find the courier at the bottom of the mountain road'); M.tgt = v.pos;
      if (M.run) { const t = P[Math.min(P.length - 1, M.k)]; if (aiDrive(v, dt, t.x, t.z, 22) < 10) M.k += 2; if (M.k >= P.length - 1) storyFail('The courier got away'); }
      else carPose(v); },
    end(M) { if (M.mk) M.mk.removeFromParent(); if (M.car) carRemove(M.car); },
    outro:() => [sayDex('Flight plans! The Collector\'s cargo plane leaves from hangar two at the airport.'), sayDex('Reyes wants pictures before anyone moves. Go and see her.')],
    reward() { MONEY.bank += 2000; INV.ammo.r += 60; saveMoney(); saveInv(); return '$2,000 + rifle bullets'; } },

  { n:'Eyes on the Prize', giver:'Reyes', ch:2,
    intro:() => [sayReyes('I need photos of what\'s in hangar two. Real proof, for a judge.'), sayReyes('The airport is crawling with The Collector\'s guards. Stay quiet: crouch, use the silencer, keep out of sight.'), me('Sneaky it is.')],
    start(M) { const H = { x:120, z:430 }; M.H = H; M.ghost = true;
      const R = [[-30, -8], [30, -8], [30, 40], [-30, 40]];
      for (let k = 0; k < 4; k++) { const a = R[k], b = R[(k + 1) % 4]; spawnViper(H.x + a[0], H.z + a[1], { grp:'air', gun:'smg', patrol:[[H.x + a[0], H.z + a[1]], [H.x + b[0], H.z + b[1]]] }); }
      spawnKind('sniper', -60, 412, { grp:'air' }); M.mk = markAt(0xffd23f, H.x, H.z - 2); },
    onAlert(M) { if (M.ghost) { M.ghost = false; toast('🚨 Spotted! Get the photos anyway'); for (let k = 0; k < 3; k++) spawnKind(pick(['rusher', 'heavy']), M.H.x + rnd(-40, 40), M.H.z + 60, { grp:'air' }); alertGroup('air'); } },
    tick(M, dt) { const h = HERO, d = Math.hypot(h.pos.x - M.H.x, h.pos.z - M.H.z + 2);
      if ((M.snap || 0) >= 3) { obj('Get away from the airport'); M.tgt = { x:-250, z:330 }; if (Math.hypot(h.pos.x + 250, h.pos.z - 330) < 30 || h.pos.z < 340) misWin(M); return; }
      obj(d < 4 ? `📸 Taking photos… stay still (${Math.ceil(3 - (M.snap || 0))})` : 'Sneak into hangar two and take photos (yellow marker)'); M.tgt = M.H;
      if (d < 4 && !h.car) { M.snap = (M.snap || 0) + dt; if (M.snap >= 3) { SFX.cash(); toast('📸 Got the photos!'); M.mk.removeFromParent(); M.mk = null; } } else M.snap = 0; },
    end(M) { if (M.mk) M.mk.removeFromParent(); },
    outro:M => [sayReyes(M.ghost ? 'Nobody even saw you. Impressive.' : 'Loud, but you got them.'), sayReyes('Gold bars... stolen from every bank in the state. He\'s flying it all out tomorrow.'), sayReyes('And he pays his crew from an armoured truck that drives round the highway. Dex will like that.')],
    reward(M) { const b = M.ghost ? 1000 : 0; MONEY.bank += 2000 + b; saveMoney(); return '$' + (2000 + b) + (b ? ' (ghost bonus!)' : ''); } },

  { n:'Armoured Truck', giver:'Dex', ch:2,
    intro:() => [sayDex('The Collector\'s money truck goes round and round the highway. Armoured. Two guards inside.'), sayDex('Ram it or shoot it until it stops, deal with the guards, and empty the back. Then lose the cops and stash it.')],
    start(M) { const pts = [[-330, -100], [-330, -330], [250, -330], [280, -270], [280, 270], [250, 330], [-330, 330], [-330, 100]]; M.pts = pts; M.k = 1;
      M.van = carMake('van', -330, 60, 0, { armoured:true }); M.van.hp = 1600; M.van.g.traverse(o => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.color.setRGB(.3, .32, .3); } }); M.b0 = MONEY.bank; },
    tick(M, dt) { const v = M.van, h = HERO;
      if (!M.stopped) { const t = M.pts[M.k]; if (aiDrive(v, dt, t[0], t[1], 16) < 18) M.k = (M.k + 1) % M.pts.length; obj(`Stop the armoured truck on the highway (${Math.round(v.hp / 16)}% armour)`); M.tgt = v.pos;
        if (v.hp < 500 || v.dead) { M.stopped = true; v.speed = 0; toast('🚚 The truck is stopped! Guards!');
          for (const s of [-1, 1]) { const g = spawnKind('heavy', v.pos.x + s * 3, v.pos.z + 2, { grp:'truck' }); g.alert = true; } }
        return; }
      carPose(v);
      if (!M.got) { const back = v.pos.clone().addScaledVector(carFwd(v), -v.T.hl - 1), d = h.pos.distanceTo(back.setY(h.pos.y)); obj(d < 3 ? (TOUCH ? 'Hold ✋ USE to open the back' : 'Hold E to open the back') : 'Empty the back of the truck'); M.tgt = back;
        if (d < 3 && !h.car && (IN.keys.KeyE || IN.tbtn.tUse || IN.holdPrompt || pressed('KeyE'))) { M.hold = (M.hold || 0) + dt; bar(M.hold / 4); if (M.hold >= 4) { bar(-1); M.got = true; h.cash += 6000; setStars(Math.max(h.stars, 3), 'Armoured truck robbery'); copWave(true); big('$6,000', 'Lose the cops, then stash it (garage or your houses)'); SFX.cash(); } }
        else if (M.hold) { M.hold = 0; bar(-1); } return; }
      if (h.cash > 0) { obj(h.stars ? 'Lose the police!' : 'Stash the cash at the garage or one of your houses'); M.tgt = WORLD.places.hideout; } else if (MONEY.bank > M.b0) misWin(M); },
    end(M) { if (M.van) carRemove(M.van); bar(-1); },
    outro:() => [sayDex('That\'s his payroll gone. His crew won\'t be happy.'), sayDex('Tonight he flies out with the gold. This is our last chance. Gear up and meet me at the garage.')],
    reward() { return 'Payday'; } },

  { n:'The Collector', giver:'Dex', ch:2,
    intro:() => [sayDex('He\'s at the airport with his whole army. Snipers, heavies, the lot.'), sayDex('If his plane takes off with the gold, it\'s over. Shoot it, ram it, anything!'), sayMax('Rosa?'), sayRosa('Ready.')],
    start(M) { const R = REG.runway; M.planeHp = 900; M.t0 = G.t;
      M.boss = spawnViper(R.x0 + 40, R.z - 30, { grp:'fin', boss:true, gun:'rifle', hp:700, name:'Collector', skin:'dex' }); M.boss.c.outfit && 0;
      for (const [k, x, z] of [['heavy', -300, 440], ['heavy', -160, 440], ['sniper', -60, 400], ['sniper', 40, 450], ['rusher', -240, 470], ['rusher', -200, 470]]) spawnKind(k, x, z, { grp:'fin' });
      for (let i = 0; i < 4; i++) spawnViper(R.x0 + rnd(20, 120), R.z + rnd(-30, 30), { grp:'fin', gun:pick(['smg', 'rifle']) });
      M.boss.onHit = () => { alertGroup('fin'); if (M.boss.hp < 140 && !M.boss.surrender) { M.boss.hp = 9999; M.boss.surrender = true; setTag(M.boss, '🏳', '#fff'); } };
      REG.fly.t = 0; REG.fly.hold = true; $('boss').hidden = false; },
    tick(M, dt) { const B = M.boss, F = REG.fly;
      // the plane: waits until the boss is hurt or 90 s pass, then rolls for take-off
      if (!M.roll && (B.hp < 450 || B.surrender || G.t - M.t0 > 90)) { M.roll = true; F.hold = false; F.t = 20; toast('✈ The plane is moving! Stop it!'); }
      if (F.hold) F.t = 0;
      $('boss').innerHTML = `<b>✈ CARGO PLANE</b><i style="width:${clamp(M.planeHp / 900, 0, 1) * 100}%"></i>`;
      if (M.planeHp <= 0 && !M.downed) { M.downed = true; explode(F.m.position.clone(), 12, 60, 'hero-safe'); F.hold = true; F.down = true; big('PLANE STOPPED!', 'The gold stays in Neon Bay'); }
      if (F.m.position.y > 12 && !M.downed) return storyFail('The Collector\'s plane got away');
      if (!M.downed || !B.surrender) { obj(M.downed ? 'Make The Collector give up' : M.roll ? 'Stop the cargo plane! (shoot it)' : 'Fight your way to The Collector on the runway'); M.tgt = M.roll && !M.downed ? F.m.position : B.c.pos; return; }
      obj('Talk to The Collector'); M.tgt = B.c.pos;
      if (!HERO.car && HERO.pos.distanceTo(B.c.pos) < 3 && !M.end) { M.end = true;
        talk([{ w:'Collector', t:'You have no idea what you\'ve done. That gold was worth more than this whole city.' }, { w:HERO.n, t:'Then it\'s staying here.' },
          { w:'Collector', t:'Fine. Take a share and let me walk away. Nobody needs to know.', ch:[['Call Detective Reyes', () => ending2('c2hero'), 'He goes to jail, the gold goes back'], ['Take the plane and the gold', () => ending2('c2rich'), 'First class, forever']] }]); } },
    end(M) { REG.fly.hold = false; REG.fly.down = false; $('boss').hidden = true; },
    reward() { return ''; } });
const ENDINGS2 = {
  c2hero:{ t:'THE COLLECTOR IS CAUGHT', c:'#7dff9a', cash:10000, s:'Reyes takes The Collector away in handcuffs, and the gold goes back to every bank it was stolen from. The newspapers call Max and Rosa the heroes of Neon Bay. Dex frames the front page.' },
  c2rich:{ t:'FIRST CLASS', c:'#ffd23f', cash:20000, s:'Max and Rosa load the gold into the cargo plane and take off into the sunset. Neon Bay shrinks to a little glitter of lights below. Somewhere, Dex is laughing.' },
};
function ending2(k) {
  const E = ENDINGS2[k]; STORY.done2 = k; STORY.endings[k] = 1; STORY.q = MISSIONS.length; MONEY.bank += E.cash; saveMoney(); saveStory();
  if (MIS) misEnd(); enemiesClear(); $('boss').hidden = true;
  G.state = 'paused'; if (document.pointerLockElement) document.exitPointerLock(); ENDINGS.__last = E; UI.show('ending2');
}
// bullets can hit the cargo plane during the last mission
function planeShot(from, dir, bt, dmg) {
  if (!MIS || MIS.d.n !== 'The Collector' || MIS.downed || !REG.fly) return bt; const c = REG.fly.m.position, cp = c.clone().sub(from), t = cp.dot(dir);
  if (t > 0 && t < bt && cp.addScaledVector(dir, -t).length() < 5) { MIS.planeHp -= dmg; spark(from.clone().addScaledVector(dir, t)); return t; } return bt;
}
