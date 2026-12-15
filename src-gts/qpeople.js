/* ================= Quaternius people (Ultimate Animated Character Pack, CC0) for everyone in Neon Bay.
   Each person is still built as before underneath (so guns, hit areas, police and missions all work the same),
   but those bodies are hidden and a Quaternius character is drawn in their place.
   The pack has no running or jumping, so running is a quick walk. Models download as they're needed. ================= */
const QP = { model:{}, loading:{}, clips:null, clipsP:null, all:[] };
const QPICK = {
  'criminal-masculine':'suit-male', 'skater-feminine':'casual-female', 'dex':'worker-male', 'police':'bluesoldier-male', 'policeF':'bluesoldier-female',
  viper:['ninja-male', 'ninja-female', 'ninja-sand'], boss:'knight-golden-male',
  ped:['casual-male', 'casual-female', 'suit-female', 'doctor-male-young', 'worker-male', 'cowboy-male', 'cowboy-female', 'pirate-male', 'soldier-female', 'viking-male', 'elf', 'witch'],
};
function qpLoad(k) {
  if (QP.loading[k]) return QP.loading[k];
  const L = new THREE.GLTFLoader();
  if (!QP.clipsP) QP.clipsP = new Promise(res => L.load(ASSETS.base + 'qchars/q-anims.glb', g => { QP.clips = g.animations; res(); }, null, () => res()));
  return QP.loading[k] = new Promise(res => L.load(ASSETS.base + 'qchars/q-' + k + '.glb', async g => {
    await QP.clipsP;
    // measure with the bones (the skinned meshes' own boxes are in different units)
    const s = g.scene; s.updateMatrixWorld(true); let lo = 1e9, hi = -1e9; const v = new THREE.Vector3();
    s.traverse(o => { if (o.isBone) { o.getWorldPosition(v); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); } });
    const h = (hi - lo) * 1.12 || 1; s.userData.scale = 1.8 / h; s.userData.lift = -lo + (hi - lo) * .03;
    s.traverse(o => { if (o.isMesh) { o.frustumCulled = false; for (const m of [].concat(o.material)) { m.roughness = .8; m.metalness = 0; if (o.isSkinnedMesh) m.skinning = true; } } });
    QP.model[k] = s; res(s);
    for (const c of QP.all) if (c.qWant === k && !c.q) qpAttach(c);   // everyone waiting for this one gets it now
  }, null, () => res(null)));
}
function qpAttach(c) {
  const src = QP.model[c.qWant]; if (!src || c.q) return;
  c.body.traverse(o => { if (o.isMesh) o.visible = false; });   // hide the old body (its skeleton keeps moving, the gun follows it)
  const q = THREE.SkeletonUtils.clone(src), s = src.userData.scale;
  q.scale.setScalar(s); q.position.y = src.userData.lift * s;
  q.traverse(o => { if (o.isMesh) { o.castShadow = renderer.shadowMap.enabled; } });
  c.root.add(q); c.q = q;
  if (QP.clips) { c.qMix = new THREE.AnimationMixer(q); c.qAct = {}; for (const cl of QP.clips) { const a = c.qMix.clipAction(cl); if (/Defeat|Punch|RecieveHit|SitDown/.test(cl.name)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } c.qAct[cl.name] = a; } c.qCur = null; }
}
function qpSet(c, k) {
  // GTS uses the realistic Quaternius people (Universal Animation Library bodies with outfits) again; the cartoon pack is only used if turned on
  try { if (localStorage.getItem('gts_qp') !== '1') return; } catch (e) { return; }
  if (!c || !c.body || c.qWant === k) return;
  if (c.q) { c.q.removeFromParent(); c.q = null; c.qMix = null; }
  c.qWant = k; if (!QP.all.includes(c)) QP.all.push(c);
  if (QP.model[k]) qpAttach(c); else qpLoad(k);
}
const qpPick = a => Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a;
{
  const _mc = makeChar;
  makeChar = function (skin, opts) {
    const c = _mc(skin, opts); opts = opts || {};
    try {
      const fem = c.outfit ? c.outfit.b === 'f' : /fem/.test(skin);
      const k = opts.cop ? (fem ? QPICK.policeF : QPICK.police) : !opts.random && QPICK[skin] ? QPICK[skin] : qpPick(QPICK.ped);
      qpSet(c, k);
    } catch (e) {}
    return c;
  };
  const _vl = viperLook;
  viperLook = function (c, boss) { const r = _vl.apply(this, arguments); try { qpSet(c, boss ? QPICK.boss : qpPick(QPICK.viper)); } catch (e) {} return r; };
  const _cr = charRemove;
  charRemove = function (c) { const i = QP.all.indexOf(c); if (i >= 0) QP.all.splice(i, 1); return _cr.apply(this, arguments); };
  // play the matching Quaternius animation
  const _ac = animChar;
  animChar = function (c, dt, speed, opts) {
    const r = _ac.apply(this, arguments);
    if (c.q) {
      // the old body's meshes can be switched back on by other code (outfits, hair): keep them hidden
      if (!c.qHid || c.qHid < 3) { c.body.traverse(o => { if (o.isMesh) o.visible = false; }); c.qHid = (c.qHid || 0) + 1; }
      if (c.qMix) {
        const k = c.cur, gun = c.gun && c.gun.visible;
        const want = c.down > 0 || k === 'death' ? 'Defeat' : k === 'punch' ? 'Punch' : k === 'hit' ? 'RecieveHit' : (opts && opts.hands) || k === 'crouch' ? 'Defeat'
          : /walk|run|sprint|sneak/.test(k) ? 'Walk' : gun ? 'Shoot_OneHanded' : 'Idle';
        if (want !== c.qCur) { const a = c.qAct[want], b = c.qAct[c.qCur]; if (a) { a.reset(); a.play(); if (b) a.crossFadeFrom(b, .2, false); c.qCur = want; } }
        if (want === 'Walk') c.qAct.Walk.timeScale = clamp(speed / 1.5, .7, 3.2);   // running = a fast walk
        const far = camera.position.distanceToSquared(c.pos) > 60 * 60; c.qLod = (c.qLod || 0) + dt; if (!far || c.qLod > .1) { c.qMix.update(c.qLod); c.qLod = 0; }
      }
    }
    return r;
  };
}
