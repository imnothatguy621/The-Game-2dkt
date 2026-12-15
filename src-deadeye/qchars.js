/* ================= Animated character outfits (Quaternius "Ultimate Animated Character Pack", CC0) =================
   26 characters as Locker outfits. Wearing one replaces your blocky body for everyone in the match.
   The blocky operator is still built underneath (name tag, gun, hit areas, everything the game expects);
   its blocks are hidden and the animated character is drawn in their place, with the gun in its right hand.
   Each character downloads only when someone in the match wears it (models/deadeye/qchars). */
const QCH = {
  list:[['soldier-male', 'Soldier', 900], ['soldier-female', 'Soldier (F)', 900], ['bluesoldier-male', 'Blue Ops', 900], ['bluesoldier-female', 'Blue Ops (F)', 900],
    ['ninja-male', 'Ninja', 1200], ['ninja-female', 'Kunoichi', 1200], ['ninja-sand', 'Sand Ninja', 1200], ['knight-golden-male', 'Golden Knight', 1500], ['knight-golden-female', 'Golden Knight (F)', 1500],
    ['cowboy-male', 'Cowboy', 1000], ['cowboy-female', 'Cowgirl', 1000], ['pirate-male', 'Pirate Captain', 1000], ['pirate-female', 'Pirate (F)', 1000], ['viking-male', 'Viking', 1100], ['viking-female', 'Shieldmaiden', 1100],
    ['suit-male', 'Agent', 1300], ['suit-female', 'Agent (F)', 1300], ['wizard', 'Wizard', 1400], ['witch', 'Witch', 1400], ['elf', 'Elf', 900], ['goblin-male', 'Goblin', 800], ['zombie-male', 'Zombie', 800],
    ['casual-male', 'Casual', 600], ['casual-female', 'Casual (F)', 600], ['worker-male', 'Builder', 700], ['doctor-male-young', 'Doctor', 700]],
  model:{}, loading:{}, clips:null, clipsP:null,
};
const isQ = k => typeof k === 'string' && k.startsWith('q-');
const qInGun = (m, A) => { for (let o = m; o; o = o.parent) { if (o === A.gunHolder) return true; if (o === A.root) return false; } return false; };
// add them to the catalogue (the shop and the Locker)
for (const [id, n, p] of QCH.list) if (!COS.outfit.some(o => o.id === 'q-' + id)) COS.outfit.push({ id:'q-' + id, n:n, r:p >= 1300 ? 4 : 3, p, d:'An animated character (Quaternius)', q:true });

function qLoad(k) {
  if (QCH.model[k] || QCH.loading[k]) return QCH.loading[k];
  const L = new THREE.GLTFLoader();
  if (!QCH.clipsP) QCH.clipsP = new Promise(res => L.load(ASSETS.base + 'qchars/q-anims.glb', g => { QCH.clips = g.animations; res(); }, null, () => res()));
  return QCH.loading[k] = new Promise(res => L.load(ASSETS.base + 'qchars/' + k + '.glb', async g => {
    await QCH.clipsP;
    const s = g.scene; const b = new THREE.Box3().setFromObject(s), h = b.max.y - b.min.y || 1;
    s.userData.scale = 1.85 / h; s.userData.lift = -b.min.y;
    s.traverse(o => { if (o.isMesh) { o.geometry.userData.keep = true; o.castShadow = SET.shadows; o.frustumCulled = false; for (const m of [].concat(o.material)) { m.roughness = .85; m.metalness = 0; } } });
    QCH.model[k] = s; res(s);
    qRefresh(k);
  }, null, () => res(null)));
}
// a character finished downloading: rebuild everyone who wears it (and the Locker pictures)
function qRefresh(k) {
  for (const e of M.ents.values()) { if (skinFor(e.name, e.col) !== k || !e.av || e.av.q) continue; const old = e.av; e.av = buildOperator(G.rules.teams ? TEAM_COLS[e.team] : e.col, e.name, e.w, e.camo); e.av.root.visible = old.root.visible; disposeOp(old); }
  if (typeof TP !== 'undefined' && TP.av && !TP.av.q && SKIN_OF[PROG.name()] === k) TP.key = '';   // your own third-person body rebuilds next frame
  for (const key in COSPIC.cache) if (key === 'outfit' + k) delete COSPIC.cache[key];
  if (typeof UI !== 'undefined' && (UI.cur === 'shop' || UI.cur === 'locker')) UI.refresh();
}
{
  // other players' outfits arrive over the network: allow the new ids
  const _sf = skinFor;
  skinFor = function (name, col) { const k = SKIN_OF[name]; if (isQ(k) && !(G.rules && G.rules.infect && col === TEAM_COLS[1])) return k; return _sf(name, col); };
  const _bo = buildOperator;
  buildOperator = function (col, name, wid, camo) {
    const k = skinFor(name, col);
    if (!isQ(k)) return _bo(col, name, wid, camo);
    const A = _bo(col, '__q_base', wid, camo);   // blocky body underneath (hidden), keeps the gun, tag and hit areas
    if (A.tag) { A.root.remove(A.tag); const t = nameSprite(name, col); t.position.y = 2.25; A.root.add(t); A.tag = t; }
    const src = QCH.model[k];
    if (!src) { qLoad(k); return A; }       // shows the blocky body until the character arrives
    const hideIn = o => o.traverse(m => { if (m.isMesh && !qInGun(m, A)) m.visible = false; });
    hideIn(A.body);
    const q = THREE.SkeletonUtils.clone(src), s = src.userData.scale;
    q.scale.setScalar(s); q.position.y = src.userData.lift * s; q.rotation.y = Math.PI;   // the model faces +z; ours face -z
    A.root.add(q); A.q = q; A.qk = k;
    q.traverse(o => { if (o.isBone && /^FistR$/.test(o.name)) A.qHand = o; if (o.isMesh) { o.castShadow = SET.shadows; o.userData.keep = true; } });
    if (QCH.clips) { A.qMix = new THREE.AnimationMixer(q); A.qAct = {}; for (const c of QCH.clips) A.qAct[c.name] = A.qMix.clipAction(c); A.qCur = null; }
    return A;
  };
  // keep the hidden blocks hidden; play the right animation; put the gun in the character's hand
  const _ao = animOp, tmp = new THREE.Vector3();
  const play = (A, n, fade, once) => { if (!A.qAct || A.qCur === n || !A.qAct[n]) return; const a = A.qAct[n]; a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = !!once; a.fadeIn(fade || .2).play(); if (A.qCur && A.qAct[A.qCur]) A.qAct[A.qCur].fadeOut(fade || .2); A.qCur = n; };
  animOp = function (e, dt) {
    _ao(e, dt);
    const A = e.av; if (!A || !A.q) return;
    A.body.traverse(m => { if (m.isMesh && m.visible && !qInGun(m, A)) m.visible = false; });
    const hs = Math.hypot(e.vel.x, e.vel.z);
    if (!e.alive) play(A, 'Defeat', .15, true);
    else if (hs > .6) { play(A, 'Walk', .2); if (A.qAct.Walk) A.qAct.Walk.timeScale = clamp(hs / 3.2, .7, 2.4); }
    else play(A, e === ME || e.shootT > 0 ? 'Shoot_OneHanded' : 'Idle', .25);
    if (A.qMix) A.qMix.update(dt);
    // the body turns with the aim like the blocky one
    A.q.rotation.y = Math.PI;
    if (A.qHand && A.gunHolder && A.gunHolder.parent) { A.q.updateMatrixWorld(true); A.qHand.getWorldPosition(tmp); A.gunHolder.parent.worldToLocal(tmp); A.gunHolder.position.lerp(tmp, .6); }
  };
  // Locker pictures: wait for the character to download
  const _cp = cosPic;
  cosPic = function (kind, id) {
    if (!(kind === 'outfit' && isQ(id))) return _cp(kind, id);
    if (!QCH.model[id]) { qLoad(id); return ''; }
    const key = kind + id; if (COSPIC.cache[key]) return COSPIC.cache[key];
    try {
      if (!COSPIC.r) { COSPIC.r = new THREE.WebGLRenderer({ antialias:true, alpha:true, preserveDrawingBuffer:true }); COSPIC.r.setSize(160, 160); COSPIC.r.outputEncoding = THREE.sRGBEncoding; }
      const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.1)); const dl = new THREE.DirectionalLight(0xffffff, .8); dl.position.set(1, 2, 3); sc.add(dl);
      const src = QCH.model[id], o = THREE.SkeletonUtils.clone(src), s = src.userData.scale; o.scale.setScalar(s); o.position.y = src.userData.lift * s; o.rotation.y = .5; sc.add(o);
      if (QCH.clips) { const mx = new THREE.AnimationMixer(o), c = QCH.clips.find(c => c.name === 'Idle'); if (c) { mx.clipAction(c).play(); mx.update(.5); } }
      const cam = new THREE.PerspectiveCamera(30, 1, .1, 50); cam.position.set(0, 1.1, 4.2); cam.lookAt(0, .95, 0);
      COSPIC.r.render(sc, cam); return COSPIC.cache[key] = COSPIC.r.domElement.toDataURL('image/png');
    } catch (e) { return ''; }
  };
}
