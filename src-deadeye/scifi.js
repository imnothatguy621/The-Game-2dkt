/* ================= Sci-fi guns (Quaternius "Sci-Fi Essentials Kit", CC0) =================
   The energy weapons use these textured sci-fi models instead of the toy blasters.
   The models point down -x with the grip at the origin, in metres; they're turned to point down -z like our guns. */
const SCI = {
  cfg:{
    energy:{ m:'rifle', s:1, fore:[.36, -.03] }, pulse:{ m:'rifle', s:.92, fore:[.34, -.03] }, tesla:{ m:'rifle', s:.95, fore:[.35, -.03], tint:0x8ab8ff },
    rail:{ m:'sniper', s:.78, fore:[.45, -.03] }, epist:{ m:'pistol', s:1.05, fore:null }, exogun:{ m:'revolver', s:1, fore:null },
  },
  model:{}, ready:false,
};
(function sciLoad() {
  if (!THREE.GLTFLoader) return;
  const L = new THREE.GLTFLoader(), names = ['rifle', 'sniper', 'pistol', 'revolver'];
  Promise.all(names.map(n => new Promise(res => L.load(ASSETS.base + 'scifi/sf-' + n + '.glb', g => res([n, g.scene]), null, () => res([n, null])))))
    .then(list => {
      for (const [n, sc] of list) { if (!sc) continue; const b = new THREE.Box3().setFromObject(sc); sc.userData.muz = -b.min.x; SCI.model[n] = sc;
        sc.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { if (m.map) m.map.anisotropy = 4; m.envMapIntensity = 1.1; } }); }
      SCI.ready = Object.keys(SCI.model).length > 0;
      // your gun in hand switches to the new model straight away
      try { if (SCI.ready && typeof WEAP !== 'undefined' && WEAP.vm && SCI.cfg[WEAP.vmW] && typeof equipVM === 'function') equipVM(); } catch (e) {}
    });
})();
function sciUses(w) { const c = SCI.cfg[w.id]; return !!(c && SCI.model[c.m]); }
function sciGun(w, camo, third) {
  const c = SCI.cfg[w.id], src = SCI.model[c.m];
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const m = src.clone(true); m.rotation.y = -Math.PI / 2; inner.add(m);   // -x barrel -> -z
  m.traverse(o => { if (!o.isMesh) return; o.castShadow = false;
    if (camo === 'neon') { o.material = new THREE.MeshBasicMaterial({ color:w.acc || 0x7df9ff, wireframe:true }); return; }
    if (camo === 'gold' || c.tint) { o.material = [].concat(o.material).map(x => { const n = x.clone(); if (camo === 'gold') { n.color = new THREE.Color(0xffc83d); n.metalness = .85; n.roughness = .3; } else n.color = new THREE.Color(c.tint); return n; }); if (o.material.length === 1) o.material = o.material[0]; } });
  inner.scale.setScalar(c.s);
  g.userData.muz = src.userData.muz * c.s; g.userData.grip = [0, -.06]; g.userData.fore = c.fore; g.userData.s = c.s;
  if (!third && typeof fpArms === 'function') { fpArms(g, { s:1, grip:[0, -.06], fore:c.fore }); g.traverse(o => { if (o.isMesh) o.renderOrder = 10; }); }
  if (!third && !c.fore) { const W = new THREE.Group(); W.add(g); g.position.set(-.02, .13, -.32); W.userData = g.userData; return W; }   // pistols sit up in view, not below the screen
  return g;
}
{
  const _ub = usesBlaster; usesBlaster = function (w) { return !sciUses(w) && _ub(w); };
  const _gm = gunMesh; gunMesh = function (w, camo, third) { return sciUses(w) ? sciGun(w, camo, third) : _gm(w, camo, third); };
}
