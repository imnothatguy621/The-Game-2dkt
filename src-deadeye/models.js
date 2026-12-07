/* ================= gun models (Quaternius Ultimate Gun Pack, CC0) in a clean colour-blocked style, plus first-person arms ================= */
const ASSETS = { guns:null, ready:false, base:'/models/deadeye/' };
// which model each weapon uses, where the hands go and how far the muzzle is (model units, barrel along +x)
const GUNCFG = {
  scout:{ m:'scout', s:.17, grip:[-.25, -.3], fore:[1.7, -.05], muz:5.25 },
  apex:{ m:'apex', s:.17, grip:[-.25, -.3], fore:[1.8, -.05], muz:5.5 },
  rail:{ m:'rail', s:.17, grip:[-.25, -.3], fore:[1.6, -.05], muz:4.95 },
  viper:{ m:'viper', s:.19, grip:[-.2, -.35], fore:[1.3, -.05], muz:3.6, add:[['scope2', .05, .62]] },
  phantom:{ m:'phantom', s:.19, grip:[-.05, -.35], fore:[1.5, -.4], muz:2.7, add:[['scope3', .3, 1.12]] },
  pulse:{ m:'pulse', s:.21, grip:[.15, -.3], fore:[1.7, -.05], muz:2.9, add:[['scope2', .9, .55]] },
  tesla:{ m:'tesla', s:.19, grip:[-.05, -.35], fore:[1.3, -.2], muz:2.65, add:[['scope3', .2, 1.08]], tint:0x6ea8ff },
  cannon:{ m:'cannon', s:.19, grip:[-.25, -.3], fore:[1.6, -.1], muz:3.95 },
  bow:{ m:'stock', s:.19, grip:[-.1, -.3], fore:[1.2, -.1], muz:2.3, bow:true, add:[['scope3', .4, .2]] },
  revolver:{ m:'revolver', s:.13, grip:[-.1, -.3], fore:null, muz:1.7 },
  burstp:{ m:'burstp', s:.13, grip:[-.05, -.35], fore:null, muz:1.45 },
  karambit:{ m:'karambit', s:.34, grip:[0, 0], fore:null, muz:.9, knife:true },
  ar:{ m:'ar', s:.19, grip:[-.25, -.3], fore:[1.8, -.1], muz:3.82 },
  burst:{ m:'burst', s:.19, grip:[-.2, -.35], fore:[1.4, -.05], muz:3.26 },
  shotgun:{ m:'shotgun', s:.19, grip:[-.2, -.3], fore:[1.6, -.2], muz:3.8 },
  shorty:{ m:'shorty', s:.15, grip:[-.1, -.3], fore:[1.4, -.25], muz:3.29 },
  uzi:{ m:'uzi', s:.15, grip:[-.1, -.4], fore:[.9, -.1], muz:2.25 },
  handgun:{ m:'handgun', s:.13, grip:[-.05, -.35], fore:null, muz:1.51 },
  energy:{ m:'energy', s:.2, grip:[.1, -.3], fore:[1.6, -.05], muz:2.72 },
  epist:{ m:'epist', s:.13, grip:[-.05, -.35], fore:null, muz:1.45 },
  paint:{ m:'paint', s:.19, grip:[-.05, -.4], fore:[1.2, -.1], muz:2.18, add:[['scope2', .8, .95]] },
  flare:{ m:'flare', s:.13, grip:[-.05, -.35], fore:null, muz:2.11 },
  exogun:{ m:'exogun', s:.13, grip:[-.05, -.35], fore:null, muz:1.61 },
  permafrost:{ m:'permafrost', s:.19, grip:[-.25, -.3], fore:[1.8, -.1], muz:3.83, add:[['scope2', .8, .95]], tint:0x9fe6ff },
  daggers:{ m:'dagger', s:.34, grip:[0, 0], fore:null, muz:.9, knife:true },
};
const _gunMeshProc = gunMesh;
// two or three bold paint colours per gun, semi-gloss paint against matte gunmetal
const PAINT = { ar:0x3f6fb6, burst:0x4ea1ff, shotgun:0xc0583a, shorty:0xd99a4e, uzi:0xe8b02e, handgun:0x9aa3ad, energy:0x18b6d6, epist:0x2fd3b0, paint:0xff5dc8, flare:0xff8a1a, exogun:0x41e6ff, permafrost:0x9fd0f0, daggers:0x7cff6b, scout:0x6f8a4e, apex:0xc79a5a, rail:0xe9edf0, viper:0x4f6a8c, phantom:0x7b5fc6, pulse:0x2a9d8f, tesla:0x3f7fe0, cannon:0xe07a2a, revolver:0x9aa3ad, burstp:0x46566a, karambit:0xd94f8a, bow:0x8a5632 };
const GM = {};
const gmat = (k, o) => GM[k] || (GM[k] = new (SET.q >= 1 ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial)(SET.q >= 1 ? o : { color:o.color, emissive:o.emissive || 0 }));
function prepGunMats(root, w, camo, cfg) {
  const paint = PAINT[w.id] || 0x5a6b80;
  root.traverse(o => {
    if (!o.isMesh) return;
    const n = (o.material.name || o.material.userData.n || '').toLowerCase(); o.material.userData.n = n;
    let m;
    if (/glass/.test(n)) m = gmat('lens', { color:0x2f6fe0, emissive:0x0a2a6a, metalness:.3, roughness:.12 });
    else if (camo === 'gold') m = gmat('gold' + /black|dark/.test(n), { color:/black|dark/.test(n) ? 0xb8860b : 0xf0c040, metalness:.9, roughness:.25 });
    else if (camo === 'carbon') m = gmat('carbon' + /metal/.test(n), { map:carbonTex, color:/metal/.test(n) ? 0x9aa0a8 : 0xffffff, metalness:.3, roughness:.4 });
    else if (camo === 'neon') m = new THREE.MeshBasicMaterial({ color:/metal/.test(n) ? 0xffffff : w.acc, wireframe:true });
    else if (/lightmetal/.test(n)) m = gmat('steel', { color:0xa3abb5, metalness:.6, roughness:.3 });
    else if (w.id === 'daggers' && /green/.test(n)) m = gmat('paint' + w.id, { color:paint, metalness:.12, roughness:.42 });
    else if (/black|darkmetal|maindark|metal/.test(n)) m = gmat('gunmetal', { color:0x2f343c, metalness:.35, roughness:.5 });
    else if (/wood/.test(n)) m = gmat('wood' + w.id, { color:w.id === 'burstp' ? 0x2f343c : w.id === 'karambit' || w.id === 'permafrost' || w.id === 'ar' ? paint : 0x8a5632, metalness:0, roughness:.6 });
    else m = gmat('paint' + w.id, { color:paint, metalness:.12, roughness:.42 });
    o.material = m; o.castShadow = false;
  });
}
const srgb = m => { m.color.convertSRGBToLinear(); return m; };
// blocky first-person arms: a sleeve block and a hand block gripping the gun
const ARMM = {};
function fpArms(g, cfg) {
  // tactical look: dark sleeves, black gloves, a bright cuff band so the arms read against any map
  ARMM.sleeve = ARMM.sleeve || srgb(gmat('sleeve', { color:0x34404f, roughness:.8, metalness:0 }));
  ARMM.hand = ARMM.hand || srgb(gmat('hand', { color:0x1e2228, roughness:.55, metalness:.05 }));
  ARMM.cuff = ARMM.cuff || srgb(gmat('cuff', { color:0xff8a1e, roughness:.5, metalness:0 }));
  const s = cfg.s;
  const block = (a, b, w, m) => { const d = b.clone().sub(a), o = new THREE.Mesh(chamferBox(w, d.length(), w, .012), m); o.position.copy(a).add(b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); g.add(o); };
  const arm = (H, dir) => { const wr = H.clone().addScaledVector(dir, .07); block(H.clone().addScaledVector(dir, -.035), wr, .088, ARMM.hand); block(wr, wr.clone().addScaledVector(dir, .035), .108, ARMM.cuff); block(wr.clone().addScaledVector(dir, .035), wr.clone().addScaledVector(dir, .62), .104, ARMM.sleeve); };
  const R = new V3(0, cfg.grip[1] * s, -cfg.grip[0] * s);
  arm(R, new V3(.25, -.35, .9).normalize());
  if (cfg.knife) return;
  const L = cfg.fore ? new V3(0, cfg.fore[1] * s - .02, -cfg.fore[0] * s) : R.clone().add(new V3(-.03, -.04, -.02));
  arm(L, new V3(-.45, -.35, .82).normalize());
}
gunMesh = function (w, camo, third) {
  const cfg = GUNCFG[w.id];
  if (!ASSETS.guns || !cfg || !ASSETS.guns[cfg.m]) return _gunMeshProc(w, camo, third);
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const m = ASSETS.guns[cfg.m].clone(true); m.position.set(0, 0, 0); inner.add(m);
  for (const [a, x, y] of cfg.add || []) { const o = ASSETS.guns[a].clone(true); o.position.set(x, y, 0); inner.add(o); }
  if (cfg.bow) {
    // crossbow: a real stock and scope with a rail, steel limbs and a string
    const D = new THREE.MeshStandardMaterial({ color:0x2b2d31, metalness:.6, roughness:.4 });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.6, .18, .16), D); rail.position.set(1.1, 0, 0); inner.add(rail);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(.22, .6, .14), D); grip.position.set(-.05, -.32, 0); grip.rotation.z = -.25; inner.add(grip);
    const SM = new THREE.MeshBasicMaterial({ color:0xd8d8d8 }), seg = (a, b, r, m) => { const d = b.clone().sub(a), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), m); o.position.copy(a).add(b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); inner.add(o); };
    // limbs sweep out from the front of the rail, the string runs back to the nock
    const front = new V3(2.35, .02, 0), nock = new V3(1.0, .1, 0);
    for (const sz of [-1, 1]) { const mid = new V3(2.3, .02, sz * .6), tip = new V3(2.05, .02, sz * 1.15); seg(front, mid, .06, D); seg(mid, tip, .045, D); seg(tip, nock, .012, SM); }
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.5, 6), new THREE.MeshStandardMaterial({ color:0xc9a227, metalness:.5, roughness:.4 })); bolt.rotation.z = Math.PI / 2; bolt.position.set(1.5, .14, 0); inner.add(bolt);
  }
  if (cfg.knife) inner.rotation.z = 0;
  prepGunMats(inner, w, camo, cfg);
  inner.scale.setScalar(cfg.s); inner.rotation.y = Math.PI / 2;     // model barrel +x → game barrel -z
  g.userData.muz = cfg.muz * cfg.s; g.userData.grip = cfg.grip; g.userData.fore = cfg.fore; g.userData.s = cfg.s;
  if (!third) { fpArms(g, cfg); g.traverse(o => { if (o.isMesh) o.renderOrder = 10; }); }
  return g;
};

/* ---------- loading ---------- */
async function loadAssets() {
  if (!THREE.GLTFLoader) return;
  const L = new THREE.GLTFLoader(), get = f => new Promise((res, rej) => L.load(ASSETS.base + f, res, null, rej));
  try {
    const g = await get('guns.glb'); ASSETS.guns = {}; for (const n of g.scene.children) ASSETS.guns[n.name] = n; g.scene.traverse(o => { if (o.geometry) o.geometry.userData.keep = true; });
    for (const w of WDEF) { const c = GUNCFG[w.id]; if (c) w.len = c.muz * c.s; }
    if (G.state !== 'menu') equipVM();
    for (const e of M.ents.values()) if (e.av && e.av.gunId) { e.av.gunId = null; setOpGun(e.av, e.w, e.camo); }
  } catch (e) { console.warn('guns', e); }
  ASSETS.ready = true;
}
