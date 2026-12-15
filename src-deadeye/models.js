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
// real-world guns get real finishes: black polymer, tan, olive drab, dark grey; only sci-fi weapons keep bright paint
const REAL = { ar:0x1c1e21, burst:0x5f5443, shotgun:0x23262a, shorty:0x2a2724, uzi:0x1a1b1d, handgun:0x1d1f22, scout:0x3d4433, apex:0x6b5b45, viper:0x26292d, cannon:0x2b2f2a, revolver:0x2b2d31, burstp:0x22252a, flare:0xd35a1c };
for (const k in REAL) PAINT[k] = REAL[k];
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
    else if (/black|darkmetal|maindark|metal/.test(n)) m = gmat('gunmetal', { color:REAL[w.id] ? 0x232629 : 0x2f343c, metalness:REAL[w.id] ? .55 : .35, roughness:REAL[w.id] ? .38 : .5 });
    else if (/wood/.test(n)) m = gmat('wood' + w.id, { color:w.id === 'burstp' ? 0x2f343c : w.id === 'karambit' || w.id === 'permafrost' || w.id === 'ar' ? paint : 0x8a5632, metalness:0, roughness:.6 });
    else m = gmat('paint' + w.id, REAL[w.id] ? { color:paint, metalness:.05, roughness:.62 } : { color:paint, metalness:.12, roughness:.42 });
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

/* ---------- toy blasters (Kenney "Blaster Kit", CC0): every gun is one of 18 blasters, some recoloured ---------- */
const BLCFG = {
  scout:{ b:'blaster-e', s:0.827, hue:0, off:-0.793, grip:[0, -0.165], fore:[0.436, -0.097], muz:0.793 },
  apex:{ b:'blaster-f', s:0.84, hue:0, off:-0.100, grip:[0, -0.172], fore:[0.415, -0.100], muz:0.755 },
  rail:{ b:'blaster-e', s:0.827, hue:180, off:-0.793, grip:[0, -0.165], fore:[0.436, -0.097], muz:0.793 },
  viper:{ b:'blaster-f', s:0.763, hue:90, off:-0.100, grip:[0, -0.172], fore:[0.415, -0.100], muz:0.755 },
  phantom:{ b:'blaster-e', s:0.791, hue:260, off:-0.793, grip:[0, -0.165], fore:[0.436, -0.097], muz:0.793 },
  pulse:{ b:'blaster-q', s:1.197, hue:0, off:-0.264, grip:[0, -0.112], fore:[0.340, -0.073], muz:0.619 },
  tesla:{ b:'blaster-q', s:1.268, hue:200, off:-0.264, grip:[0, -0.112], fore:[0.340, -0.073], muz:0.619 },
  cannon:{ b:'blaster-f', s:0.954, hue:40, off:-0.100, grip:[0, -0.172], fore:[0.415, -0.100], muz:0.755 },
  ar:{ b:'blaster-d', s:0.936, hue:0, off:-0.141, grip:[0, -0.126], fore:[0.327, -0.084], muz:0.595 },
  burst:{ b:'blaster-g', s:1.081, hue:0, off:-0.276, grip:[0, -0.129], fore:[0.343, -0.081], muz:0.624 },
  shotgun:{ b:'blaster-l', s:1.455, hue:0, off:-0.203, grip:[0, -0.114], fore:[0.263, -0.074], muz:0.478 },
  minigun:{ b:'blaster-p', s:1.16, hue:0, off:-0.142, grip:[0, -0.135], fore:[0.315, -0.083], muz:0.573 },
  rpg:{ b:'blaster-h', s:1.543, hue:0, off:-0.235, grip:[0, -0.087], fore:[0.307, -0.062], muz:0.559 },
  glauncher:{ b:'blaster-o', s:1.562, hue:0, off:-0.133, grip:[0, -0.103], fore:[0.180, -0.069], muz:0.328 },
  flamer:{ b:'blaster-r', s:1.318, hue:0, off:0.048, grip:[0, -0.113], fore:[0.205, -0.073], muz:0.372 },
  energy:{ b:'blaster-q', s:1.197, hue:120, off:-0.264, grip:[0, -0.112], fore:[0.340, -0.073], muz:0.619 },
  paint:{ b:'blaster-n', s:1.25, hue:300, off:-0.120, grip:[0, -0.115], fore:[0.242, -0.074], muz:0.440 },
  permafrost:{ b:'blaster-d', s:0.936, hue:170, off:-0.141, grip:[0, -0.126], fore:[0.327, -0.084], muz:0.595 },
  revolver:{ b:'blaster-m', s:0.677, hue:0, off:-0.217, grip:[0, -0.119], fore:null, muz:0.527 },
  handgun:{ b:'blaster-k', s:0.783, hue:0, off:-0.158, grip:[0, -0.117], fore:null, muz:0.388 },
  burstp:{ b:'blaster-a', s:0.5, hue:0, off:-0.222, grip:[0, -0.218], fore:null, muz:0.592 },
  uzi:{ b:'blaster-c', s:0.84, hue:0, off:-0.137, grip:[0, -0.117], fore:null, muz:0.375 },
  shorty:{ b:'blaster-i', s:0.865, hue:0, off:-0.047, grip:[0, -0.091], fore:[0.169, -0.072], muz:0.307 },
  flare:{ b:'blaster-b', s:0.952, hue:0, off:-0.074, grip:[0, -0.147], fore:null, muz:0.334 },
  exogun:{ b:'blaster-j', s:0.689, hue:0, off:-0.240, grip:[0, -0.064], fore:null, muz:0.545 },
  epist:{ b:'blaster-a', s:0.5, hue:150, off:-0.222, grip:[0, -0.218], fore:null, muz:0.592 },
};
const BLMAP = {};
// recolour the shared palette texture by turning its hue (and special looks for gold / carbon skins)
function blasterMap(base, hue, camo) {
  const k = hue + camo; if (BLMAP[k]) return BLMAP[k];
  if (!hue && (camo === 'none' || !camo)) return BLMAP[k] = base;
  const img = base.image, cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, cv.width, cv.height), p = d.data, rot = hue / 360;
  for (let i = 0; i < p.length; i += 4) {
    let r = p[i] / 255, gg = p[i + 1] / 255, b = p[i + 2] / 255; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2; let h = 0, s = 0;
    if (mx !== mn) { const dd = mx - mn; s = l > .5 ? dd / (2 - mx - mn) : dd / (mx + mn); h = mx === r ? (gg - b) / dd + (gg < b ? 6 : 0) : mx === gg ? (b - r) / dd + 2 : (r - gg) / dd + 4; h /= 6; }
    let H = (h + rot) % 1, S = s, L = l;
    if (camo === 'gold') { H = .12; S = Math.max(.65, s); L = .25 + l * .6; }
    else if (camo === 'carbon') { S = s * .15; L = l * .45; }
    const q = L < .5 ? L * (1 + S) : L + S - L * S, pp = 2 * L - q, f = t => { t = (t + 1) % 1; return t < 1 / 6 ? pp + (q - pp) * 6 * t : t < .5 ? q : t < 2 / 3 ? pp + (q - pp) * (2 / 3 - t) * 6 : pp; };
    p[i] = f(H + 1 / 3) * 255; p[i + 1] = f(H) * 255; p[i + 2] = f(H - 1 / 3) * 255;
  }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(cv); t.flipY = base.flipY; t.encoding = base.encoding; t.magFilter = base.magFilter; t.minFilter = base.minFilter; t.wrapS = base.wrapS; t.wrapT = base.wrapT;
  return BLMAP[k] = t;
}
const BLMAT = {};
function blasterGun(w, camo, third) {
  const cfg = BLCFG[w.id], src = ASSETS.blasters[cfg.b];
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const m = src.clone(true); m.position.set(0, 0, cfg.off); inner.add(m);   // grip at the origin
  const base = ASSETS.blasterTex, key = cfg.hue + (camo || 'none');
  m.traverse(o => { if (!o.isMesh) return; o.castShadow = false;
    if (camo === 'neon') { o.material = new THREE.MeshBasicMaterial({ color:w.acc || 0x7df9ff, wireframe:true }); return; }
    o.material = BLMAT[key] || (BLMAT[key] = SET.q >= 1 ? new THREE.MeshStandardMaterial({ map:blasterMap(base, cfg.hue, camo), roughness:camo === 'gold' ? .3 : .55, metalness:camo === 'gold' ? .7 : .05 }) : new THREE.MeshLambertMaterial({ map:blasterMap(base, cfg.hue, camo) })); });
  inner.scale.setScalar(cfg.s);   // the blasters already point down -z like our guns
  g.userData.muz = cfg.muz * cfg.s; g.userData.grip = [cfg.grip[0], cfg.grip[1]]; g.userData.fore = cfg.fore; g.userData.s = cfg.s;
  if (!third) { fpArms(g, cfg); g.traverse(o => { if (o.isMesh) o.renderOrder = 10; }); }
  return g;
}
const _gunMeshQ = gunMesh;
// the realistic models win over the toy blasters whenever a gun has one (the blasters fill in for the rest)
function usesBlaster(w) { return !!(ASSETS.blasters && BLCFG[w.id]); }   // the blasters again (Kabir preferred them); the realistic models fill in for guns without one
gunMesh = function (w, camo, third) { return usesBlaster(w) ? blasterGun(w, camo, third) : _gunMeshQ(w, camo, third); };

/* ---------- blocky characters (Kenney "Blocky Characters", CC0): 18 skins on one shared model ---------- */
const CHAR = { parts:null, mats:{}, S:1.85 / 2.7 };
const SKINS = 'abcdefghijkmnpqr'.split(''), ZOMBIE_SKINS = ['l', 'o'];   // l and o are the green ones: saved for the Infected
function skinFor(name, col) {
  if (G.rules && G.rules.infect && col === TEAM_COLS[1]) return ZOMBIE_SKINS[(hashStr(name) >>> 3) % 2];
  return SKINS[hashStr(name) % SKINS.length];
}
function hashStr(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function skinMat(k) {
  if (CHAR.mats[k]) return CHAR.mats[k];
  const t = new THREE.TextureLoader().load(ASSETS.base + 'chars/skin-' + k + '.jpg'); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  return CHAR.mats[k] = SET.q >= 1 ? new THREE.MeshStandardMaterial({ map:t, roughness:.72, metalness:0 }) : new THREE.MeshLambertMaterial({ map:t });
}
const _buildOpProc = buildOperator;
buildOperator = function (col, name, wid, camo) {
  if (!CHAR.parts) return _buildOpProc(col, name, wid, camo);
  const P = CHAR.parts, S = CHAR.S, mat = skinMat(skinFor(name, col)), shadow = SET.shadows;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // the model faces +z; ours face -z, so it is turned around inside the body
  const kb = new THREE.Group(); kb.rotation.y = Math.PI; kb.scale.setScalar(S); body.add(kb);
  const part = (n, parent) => { const p = P[n], g = new THREE.Group(); g.position.copy(p.pos); const m = new THREE.Mesh(p.geo, mat); m.scale.copy(p.scl); m.castShadow = shadow; g.add(m); parent.add(g); return g; };
  const legs = [part('leg-left', kb), part('leg-right', kb)];
  const torso = part('torso', kb), head = part('head', torso);
  const arms = [{ sh:part('arm-left', torso) }, { sh:part('arm-right', torso) }];   // arms[1] = right (gun) hand
  const gunHolder = new THREE.Group(); gunHolder.position.set(-.22, .98, .62); gunHolder.scale.setScalar(1 / S); torso.add(gunHolder);
  const tag = nameSprite(name, col); tag.position.y = 2.25; root.add(tag);
  const teamRing = G.rules && G.rules.teams;
  const blob = new THREE.Mesh(new THREE.CircleGeometry(.45, 18), new THREE.MeshBasicMaterial({ color:teamRing ? col : 0, transparent:true, opacity:teamRing ? .45 : .28, depthWrite:false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = .02; root.add(blob);
  scene.add(root);
  const A = { root, body, torso, head, legs, arms, gunHolder, tag, col, gunId:null, ph:Math.random() * 6, fx:-1, kenney:true };
  setOpGun(A, wid, camo);
  return A;
};
async function loadChars() {
  const L = new THREE.GLTFLoader();
  const g = await new Promise((res, rej) => L.load(ASSETS.base + 'chars/character.glb', res, null, rej));
  const P = {};
  g.scene.traverse(o => { if (o.isMesh) { o.geometry.userData.keep = true; P[o.name] = { geo:o.geometry, pos:o.position.clone(), scl:o.scale.clone() }; } });
  // nodes hold the joints; meshes may sit on the node itself
  g.scene.traverse(o => { if (!o.isMesh && P[o.name] === undefined && o.children.length === 1 && o.children[0].isMesh) { const m = o.children[0]; P[o.name] = { geo:m.geometry, pos:o.position.clone(), scl:o.scale.clone().multiply(m.scale) }; } });
  if (!P['torso'] || !P['head']) throw new Error('character parts missing');
  CHAR.parts = P;
  for (const e of M.ents.values()) if (e.av && e !== ME) { const w = e.av.gunId; disposeOp(e.av); e.av = buildOperator(G.rules.teams ? TEAM_COLS[e.team] : e.col, e.name, e.w, e.camo); }
}

/* ---------- loading ---------- */
// Kenney's mint-green nature recoloured to a warmer cartoon green that matches the ground
const KENNEY_RECOLOR = { leafsGreen:[.22, .52, .12], leafsDark:[.13, .38, .1], plant:[.25, .55, .14], stone:[.8, .8, .76], stoneDark:[.64, .64, .62] };
async function loadAssets() {
  if (!THREE.GLTFLoader) return;
  const L = new THREE.GLTFLoader(), pend = {}, get = f => pend[f] || (pend[f] = new Promise((res, rej) => L.load(ASSETS.base + f, res, null, rej)));
  // start all downloads together so they arrive in parallel; old fallback guns last because blasters cover every gun
  for (const f of ['blasters.glb', 'citykit.glb', 'props.glb', 'surv.glb', 'bkit.glb', 'cars.glb']) get(f).catch(() => {});
  if (gpuTier() === 'high') get('qnat.glb').catch(() => {});
  const charsP = loadChars().catch(e => console.warn('chars', e));
  const humP = (typeof loadHumans === 'function' ? loadHumans() : Promise.resolve()).catch(e => console.warn('people', e));
  try {
    const b = await get('blasters.glb'); ASSETS.blasters = {}; let tex = null;
    for (const n of b.scene.children) ASSETS.blasters[n.name.replace(/_\d+$/, '')] = n;   // the loader may add _1 to repeated names
    b.scene.traverse(o => { if (o.geometry) o.geometry.userData.keep = true; if (o.isMesh && o.material.map) tex = o.material.map; });
    ASSETS.blasterTex = tex;
    for (const w of WDEF) { const c = BLCFG[w.id]; if (c) w.len = c.muz * c.s; }
    if (G.state !== 'menu') equipVM();
    for (const e of M.ents.values()) if (e.av && e.av.gunId) { e.av.gunId = null; setOpGun(e.av, e.w, e.camo); }
  } catch (e) { console.warn('blasters', e); }
  await charsP;
  // real house and city models for Battle Island (Kenney City Kits, CC0)
  try { const c = await get('citykit.glb'); ASSETS.city = {}; for (const n of c.scene.children) ASSETS.city[n.name.replace(/_\d+$/, '')] = n; c.scene.traverse(o => { if (o.geometry) o.geometry.userData.keep = true; if (o.isMesh) { o.castShadow = o.receiveShadow = SET.shadows; o.material.side = THREE.DoubleSide; } });   /* double-sided so the walls show from inside too */ } catch (e) { console.warn('city', e); }
  // nature (trees, rocks, grass, flowers) and furniture (Kenney Nature Kit + Furniture Pack, CC0)
  try { const c = await get('props.glb'); ASSETS.props = {}; for (const n of c.scene.children) ASSETS.props[n.name.replace(/_\d+$/, '')] = n; c.scene.traverse(o => { if (o.geometry) o.geometry.userData.keep = true; if (o.isMesh) { o.material.metalness = 0; o.material.roughness = .85; const rc = KENNEY_RECOLOR[o.material.name]; if (rc && !o.material.userData.rc) { o.material.color.setRGB(...rc); o.material.userData.rc = 1; } } if (o.isMesh && /grass|leafs|plant|color/.test(o.material.name)) { o.material.side = THREE.DoubleSide; if (o.material.name === 'grass') o.material.color.setRGB(.17, .42, .11); } }); } catch (e) { console.warn('props', e); }
  // survival props: pickaxe, chests, crates, barrels, potions, planks (Kenney Survival Kit, CC0)
  try { const c = await get('surv.glb'); ASSETS.props = ASSETS.props || {}; for (const n of c.scene.children) ASSETS.props[n.name.replace(/_\d+$/, '')] = n; c.scene.traverse(o => { if (o.geometry) o.geometry.userData.keep = true; if (o.isMesh) { o.material.metalness = 0; o.material.roughness = .8; } }); } catch (e) { console.warn('surv', e); }
  // walls, doorways and roofs for the walk-in houses (Kenney Building Kit, CC0)
  try { const c = await get('bkit.glb'); ASSETS.props = ASSETS.props || {}; for (const n of c.scene.children) ASSETS.props[n.name.replace(/_\d+$/, '')] = n; c.scene.traverse(o => { if (o.geometry) o.geometry.userData.keep = true; if (o.isMesh) { o.material.metalness = 0; o.material.roughness = .85; if (o.material.name === 'colormap') { o.material.map = null; o.material.color.setRGB(.92, .9, .86); o.material.needsUpdate = true; } } });   /* clean painted walls: each house gets its own pastel colour */ } catch (e) { console.warn('bkit', e); }
  // drivable and parked vehicles, ammo clips and ammo crates (Kenney Car Kit + Blaster Kit, CC0)
  try { const c = await get('cars.glb'); ASSETS.props = ASSETS.props || {}; for (const n of c.scene.children) ASSETS.props[n.name.replace(/_\d+$/, '')] = n; c.scene.traverse(o => { if (o.geometry) o.geometry.userData.keep = true; if (o.isMesh) { o.material.metalness = 0; o.material.roughness = .55; o.castShadow = SET.shadows; } }); } catch (e) { console.warn('cars', e); }
  // detailed stylized trees, rocks, bushes and ferns for stronger computers (Quaternius Stylized Nature MegaKit, CC0)
  if (gpuTier() === 'high') try { const c = await get('qnat.glb'); for (const n of c.scene.children) ASSETS.props[n.name] = n; c.scene.traverse(o => { if (o.geometry) o.geometry.userData.keep = true; if (o.isMesh) { o.material.metalness = 0; if (o.material.alphaTest) o.material.side = THREE.DoubleSide; } }); } catch (e) { console.warn('qnat', e); }
  ASSETS.ready = true;
  try {
    const g = await get('guns.glb'); ASSETS.guns = {}; for (const n of g.scene.children) ASSETS.guns[n.name] = n; g.scene.traverse(o => { if (o.geometry) o.geometry.userData.keep = true; });
    for (const w of WDEF) { const c = GUNCFG[w.id]; if (c && !usesBlaster(w)) w.len = c.muz * c.s; }
    if (G.state !== 'menu') equipVM();
    for (const e of M.ents.values()) if (e.av && e.av.gunId) { e.av.gunId = null; setOpGun(e.av, e.w, e.camo); }
  } catch (e) { console.warn('guns', e); }
}
