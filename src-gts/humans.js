/* ================= realistic people: Quaternius "Universal Animation Library" mannequins (CC0), real proportions and
   motion-captured style animations, dressed with shirts, trousers, shoes, faces and hair painted on in a shader. ================= */
const HUM = { T:{}, clips:{}, ok:false };
// which bones count as which piece of clothing
const REGION = b => /^(thigh|calf|pelvis)/.test(b) ? 1 : /^(foot|ball)/.test(b) ? 2 : /^(lowerarm)/.test(b) ? 3 : /^(spine|clavicle|upperarm)/.test(b) ? 0 : -1;
// animation names in the library -> what the game calls them
const HCLIP = { idle:'Idle_Loop', walk:'Walk_Loop', run:'Jog_Fwd_Loop', sprint:'Sprint_Loop', jump:'Jump_Loop', crouch:'Driving_Loop', sneak:'Crouch_Fwd_Loop', sneakIdle:'Crouch_Idle_Loop',
  death:'Death01', hit:'Hit_Chest', hitHead:'Hit_Head', punch:'Punch_Jab', punch2:'Punch_Cross', reload:'Pistol_Reload', talk:'Idle_Talking_Loop', phone:'Idle_TalkingPhone_Loop', arms:'Idle_FoldArms_Loop', sit:'Sitting_Idle_Loop', dance:'Dance_Loop', knock:'Hit_Knockback', roll:'Roll' };
const HONCE = { death:1, jump:0, punch:1, punch2:1, hit:1, hitHead:1, reload:1, knock:1, roll:1 };

function humPrep(gl, key) {
  const scn = gl.scene;
  let main = null; const meshes = [];
  scn.traverse(o => { if (o.isSkinnedMesh) { meshes.push(o); if (/Main|Superhero/.test(o.material.name)) main = o; } });
  const real = /Superhero/.test(main.material.name);   // a Base Character: real face, eyes and hair already on the model
  for (const m of meshes) {   // clothing weights per vertex from the bones that move it
    const g = m.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = si.count, cl = new Float32Array(n * 4), bones = m.skeleton.bones.map(b => REGION(b.name));
    const wn = sw.normalized ? (sw.array instanceof Uint8Array ? 255 : 65535) : 1;
    const gi = (A, i, k) => k === 0 ? A.getX(i) : k === 1 ? A.getY(i) : k === 2 ? A.getZ(i) : A.getW(i);
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const r = bones[gi(si, i, k)]; const w = gi(sw, i, k) / wn; if (r >= 0) cl[i * 4 + r] += w; }
    g.setAttribute('aCl', new THREE.BufferAttribute(cl, 4)); m.frustumCulled = false; m.castShadow = true;
  }
  // clothes over a sculpted body: smooth the shading where there's cloth, so shirts don't show muscles
  if (real) { const g = main.geometry, P = g.attributes.position, N = g.attributes.normal, cl = g.attributes.aCl, idx = g.index, n = P.count;
    if (N && idx) {
      // vertices at the same spot share a key (seams), neighbours come from the triangles
      const key = new Int32Array(n), map = new Map(); for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 2000) + ',' + Math.round(P.getY(i) * 2000) + ',' + Math.round(P.getZ(i) * 2000); if (!map.has(k)) map.set(k, map.size); key[i] = map.get(k); }
      const U = map.size, nb = Array.from({ length:U }, () => new Set()), I = idx.array;
      for (let t = 0; t < I.length; t += 3) { const a = key[I[t]], b2 = key[I[t + 1]], c2 = key[I[t + 2]]; nb[a].add(b2); nb[a].add(c2); nb[b2].add(a); nb[b2].add(c2); nb[c2].add(a); nb[c2].add(b2); }
      let nv = new Float32Array(U * 3), cw = new Float32Array(U);
      for (let i = 0; i < n; i++) { const k = key[i]; nv[k * 3] += N.getX(i); nv[k * 3 + 1] += N.getY(i); nv[k * 3 + 2] += N.getZ(i); cw[k] = Math.max(cw[k], Math.min(1, cl.getX(i) + cl.getY(i) + cl.getW(i))); }
      for (let it = 0; it < 14; it++) { const nx = new Float32Array(U * 3);
        for (let k = 0; k < U; k++) { let x = nv[k * 3], y = nv[k * 3 + 1], z = nv[k * 3 + 2]; for (const j of nb[k]) { x += nv[j * 3]; y += nv[j * 3 + 1]; z += nv[j * 3 + 2]; } const L = Math.hypot(x, y, z) || 1; nx[k * 3] = x / L; nx[k * 3 + 1] = y / L; nx[k * 3 + 2] = z / L; }
        nv = nx; }
      const out = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const k = key[i], w = cw[k] * .9, ox = N.getX(i), oy = N.getY(i), oz = N.getZ(i); let x = ox + (nv[k * 3] - ox) * w, y = oy + (nv[k * 3 + 1] - oy) * w, z = oz + (nv[k * 3 + 2] - oz) * w; const L = Math.hypot(x, y, z) || 1; out[i * 3] = x / L; out[i * 3 + 1] = y / L; out[i * 3 + 2] = z / L; }
      g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
    } }
  // the head: find its middle and size in the rest pose, and remember a frame on the head bone to hang the face and hair on
  scn.updateMatrixWorld(true); const head = scn.getObjectByName('Head'), hi = main.skeleton.bones.indexOf(head);
  const box = new THREE.Box3(), v = new V3(), g = main.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, P = g.attributes.position;
  const wn = sw.normalized ? (sw.array instanceof Uint8Array ? 255 : 65535) : 1;
  // rest-pose world position of a head vertex = head bone matrix x its inverse bind x bind matrix
  const SK = new THREE.Matrix4().multiplyMatrices(head.matrixWorld, main.skeleton.boneInverses[hi]).multiply(main.bindMatrix);
  const gj = (A, i, k) => k === 0 ? A.getX(i) : k === 1 ? A.getY(i) : k === 2 ? A.getZ(i) : A.getW(i), pn = P.normalized ? (P.array instanceof Int16Array ? 32767 : P.array instanceof Uint16Array ? 65535 : P.array instanceof Int8Array ? 127 : 255) : 1;
  for (let i = 0; i < P.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (gj(si, i, k) === hi) w += gj(sw, i, k) / wn; if (w < .6) continue; v.set(P.getX(i) / pn, P.getY(i) / pn, P.getZ(i) / pn).applyMatrix4(SK); box.expandByPoint(v); }
  const size = box.getSize(new V3()), ctr = box.getCenter(new V3());
  const anchor = new THREE.Object3D(); anchor.position.copy(ctr); scn.add(anchor); anchor.updateMatrixWorld(true); head.attach(anchor);
  const hip = scn.getObjectByName('pelvis');
  if (box.isEmpty()) console.warn('head not found', key);
  HUM.T[key] = { scene:scn, headM:anchor.matrix.clone(), headS:size, pelvis:hip.position.length(), real, bodyMat:main.material }; anchor.removeFromParent();
}
// the clips, fitted to each body (hip movement scaled to that skeleton's size)
function humClips(gl, srcPelvis) {
  const out = []; for (const a of gl.animations) { const c = a.clone(); c.name = a.name.replace(/^.*\|/, '');
    c.tracks = c.tracks.filter(t => { return !/^(root|Rig|RootNode|Armature|Mannequin)/.test(t.name) && !/\.scale$/.test(t.name) && (!/\.position$/.test(t.name) || /^pelvis\./.test(t.name)); });
    c.srcP = srcPelvis; out.push(c); }
  return out;
}
function humFinish(clipsA) {
  for (const key of Object.keys(HUM.T)) { const T = HUM.T[key], set = {};
    for (const c of clipsA) { const k = c.srcP ? T.pelvis / c.srcP : 1, cc = c.clone();
      for (const t of cc.tracks) if (/\.position$/.test(t.name) && Math.abs(k - 1) > .01) { t.values = t.values.slice(); for (let i = 0; i < t.values.length; i++) t.values[i] *= k; }
      set[c.name] = cc; }
    HUM.clips[key] = set; }
  HUM.ok = true;
}

/* ---------- clothes: one shader, colours per person ---------- */
function humMat(o, src) {
  const m = new THREE.MeshStandardMaterial({ color:0xffffff, roughness:.75, metalness:0, skinning:true, map:src && src.map || null });   // (no muscle bumps: they'd show through the clothes)
  // the skin texture is a light skin tone: tint it to this person's tone
  const ref = new THREE.Color(0xe2b294).convertSRGBToLinear(), sc = new THREE.Color(o.skin).convertSRGBToLinear(), tint = new THREE.Color(Math.min(1.6, sc.r / ref.r), Math.min(1.6, sc.g / ref.g), Math.min(1.6, sc.b / ref.b));
  const U = { uTex:{ value:src && src.map ? 1 : 0 }, cTint:{ value:tint }, cSkin:{ value:new THREE.Color(o.skin).convertSRGBToLinear() }, cShirt:{ value:new THREE.Color(o.shirt).convertSRGBToLinear() }, cPants:{ value:new THREE.Color(o.pants).convertSRGBToLinear() },
    cShoes:{ value:new THREE.Color(o.shoes).convertSRGBToLinear() }, cSleeve:{ value:new THREE.Color(o.sleeve === 'short' ? o.skin : o.sleeve === 'long' || !o.sleeve ? o.shirt : o.sleeve).convertSRGBToLinear() } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec4 aCl; varying vec4 vCl; varying vec3 vOP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCl = aCl; vOP = position;');
    sh.fragmentShader = 'uniform vec3 cSkin, cShirt, cPants, cShoes, cSleeve, cTint; uniform float uTex; varying vec4 vCl; varying vec3 vOP;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec4 cl = clamp(vCl, 0., 1.); float sk = clamp(1. - cl.x - cl.y - cl.z - cl.w, 0., 1.);
        // a little weave in the cloth so it isn't plastic
        float wv = fract(sin(dot(floor(vOP * 900.), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        vec3 cloth = cShirt * cl.x + cPants * cl.y + cShoes * cl.z + cSleeve * cl.w;
        diffuseColor.rgb = mix(cSkin, diffuseColor.rgb * cTint, uTex) * sk + cloth * (0.93 + wv * 0.1);
        float gSkin = sk, gShoe = cl.z;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(.88, .5, gSkin), .35, gShoe);');
  };
  m.customProgramCacheKey = () => 'gtsHum' + (src && src.map ? 'T' : '') + (src && src.normalMap ? 'N' : ''); return m;
}

/* ---------- outfits for each kind of person ---------- */
const SKINTONES = [0xf1c8a8, 0xe0ac87, 0xc68a62, 0x9c6644, 0x6e4630, 0x4a2f22];
const OUTFIT = {
  'criminal-masculine':{ b:'m', skin:0xe0ac87, shirt:0x34507e, pants:0x2b2b33, shoes:0x5a3a22, hair:'short', hairC:0x231710, brows:0x231710, beard:'stubble' },   // Max: white suit
  'skater-feminine':{ b:'f', skin:0xc68a62, shirt:0x17171c, pants:0x24304a, shoes:0xd8282a, sleeve:0xc8202a, hair:'pony', hairC:0x1c120e, tie:0x2fe6ff },     // Rosa
  'police':{ b:'m', skin:0xc68a62, shirt:0x1e2c5a, pants:0x161d38, shoes:0x111111, hair:'buzz', hairC:0x1a120c, cap:true },
  'dex':{ b:'m', skin:0x9c6644, shirt:0x8a5a2c, pants:0x3a3a40, shoes:0x5a3a22, hair:'short', hairC:0x101010, beard:'full' },   // Dex
};
function randOutfit(fem, rnd2) {
  const r = rnd2 || Math.random, P = a => a[Math.floor(r() * a.length)];
  return { b:fem ? 'f' : 'm', skin:P(SKINTONES), shirt:P([0xd94a3a, 0x3a6fd9, 0xf2f0ea, 0x2a2a2e, 0x4c9a5c, 0xe8b23a, 0x8a5ac8, 0x6a7a8a, 0xe07aa0, 0x1f6f8b]), pants:P([0x24304a, 0x2b2b2e, 0x5a5048, 0x3a4a6a, 0x8a7a60, 0x1a1a22]),
    shoes:P([0xf2f2f2, 0x1a1a1a, 0x6a4a2a, 0xc83030]), sleeve:r() < .5 ? 'short' : 'long', hair:fem ? P(['pony', 'bob', 'long', 'bun']) : P(['short', 'buzz', 'short', 'bald']), hairC:P([0x1a120c, 0x3a2418, 0x6a4a2a, 0xb08a50, 0x101010, 0x8a8a8a]), beard:!fem && r() < .25 ? P(['stubble', 'full']) : null };
}

/* ---------- face, hair and hats, built in "head space": metres, head centre at 0, +z is the face ---------- */
const HMAT = {};
const hmat = (c, r) => HMAT[c + ':' + (r || .6)] || (HMAT[c + ':' + (r || .6)] = new THREE.MeshStandardMaterial({ color:new THREE.Color(c).convertSRGBToLinear(), roughness:r || .6, metalness:0 }));
function headKit(c, T, o) {
  const A = new THREE.Object3D(); A.matrixAutoUpdate = false; A.matrix.copy(T.headM); const head = c.body.getObjectByName('Head'); head.add(A); c.headA = A;
  const S = T.headS, hw = S.x / 2, hh = S.y / 2, hd = S.z / 2, add = (geo, mat, x, y, z, rx, sx, sy, sz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx || 0; m.scale.set(sx || 1, sy || 1, sz || 1); A.add(m); return m; };
  c.headS = S;
  if (T.real) { if (o.cap) capOnly(); return A; }
  // eyes, eyebrows and a mouth
  const eyeW = hmat(0xf4f0ea, .3), iris = hmat(o.eyes || 0x2a1a10, .2);
  for (const s of [-1, 1]) { add(new THREE.SphereGeometry(hw * .14, 10, 8), eyeW, s * hw * .34, hh * .1, hd * .84, 0, 1, .62, .35); add(new THREE.SphereGeometry(hw * .075, 8, 6), iris, s * hw * .34, hh * .1, hd * .89, 0, 1, 1, .35);
    const br = add(new THREE.BoxGeometry(hw * .36, hh * .03, hd * .05), hmat(o.brows || o.hairC || 0x2a1a10, .8), s * hw * .35, hh * .24, hd * .86); br.rotation.z = s * -.1; }
  add(new THREE.BoxGeometry(hw * .5, hh * .035, hd * .05), hmat(o.b === 'f' ? 0xa84a4a : 0x7a4a40, .5), 0, -hh * .42, hd * .86);
  // hair
  const hm = new THREE.MeshStandardMaterial({ color:new THREE.Color(o.hairC || 0x2a1a10).convertSRGBToLinear(), roughness:.6, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 });
  const cap = (k, lo) => add(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * (lo || .5)), hm, 0, hh * .12, -hd * .07, -.32, hw * k * 1.06, hh * .9 * k, hd * k * 1.12);
  if (o.hair === 'buzz') cap(1.04, .47);
  else if (o.hair === 'short') { cap(1.08, .5); add(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI * .4, Math.PI * .3), hm, 0, -hh * .05, -hd * .08, 0, hw * 1.02, hh * .9, hd); }
  else if (o.hair && o.hair !== 'bald') { cap(1.1, .55);
    const back = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true, Math.PI * .5, Math.PI);
    if (o.hair === 'bob') add(back, hm, 0, -hh * .2, -hd * .05, 0, hw * 1.1, hh * .9, hd * 1.08);
    if (o.hair === 'long') add(back, hm, 0, -hh * .55, -hd * .12, .06, hw * 1.08, hh * 1.7, hd * 1.02);
    if (o.hair === 'pony') { add(new THREE.CylinderGeometry(hw * .26, hw * .1, hh * 1.5, 10), hm, 0, -hh * .25, -hd * 1.25, -.45); add(new THREE.TorusGeometry(hw * .22, hw * .07, 6, 14), hmat(o.tie || 0x2fe6ff, .4), 0, hh * .3, -hd * 1.02, 1.1); }
    if (o.hair === 'bun') add(new THREE.SphereGeometry(hw * .42, 12, 10), hm, 0, hh * .55, -hd * .85);
  }
  if (o.beard) add(new THREE.SphereGeometry(1, 16, 8, Math.PI * .1, Math.PI * .8, Math.PI * .5, Math.PI * .32), hmat(o.hairC || 0x2a1a10, .9), 0, hh * .02, 0, 0, hw * 1.03 * (o.beard === 'full' ? 1.04 : 1.01), hh * 1.02, hd * (o.beard === 'full' ? 1.06 : 1.01)).rotation.y = Math.PI;
  function capOnly() { if (o.cap) { const cm = hmat(0x18224f, .5); add(new THREE.CylinderGeometry(hw * 1.15, hw * 1.08, hh * .45, 20), cm, 0, hh * .78, -hd * .05);
    add(new THREE.CylinderGeometry(hw * 1.2, hw * 1.2, hh * .04, 20, 1, false, -Math.PI / 2.4, Math.PI / 1.2), hmat(0x0d0d10, .3), 0, hh * .56, hd * .3);
    add(new THREE.CircleGeometry(hw * .2, 12), new THREE.MeshBasicMaterial({ color:new THREE.Color(1.6, 1.3, .5), toneMapped:false }), 0, hh * .8, hd * 1.1); } }
  capOnly();
  return A;
}

/* ---------- hair, beards and eyebrows from the Base Characters kit, hung on the head bone ---------- */
HUM.hair = {}; HUM.hairP = null;
function humHairLoad() {
  if (HUM.hairP) return HUM.hairP;
  const L = new THREE.GLTFLoader(), names = ['simpleparted', 'buzzed', 'long', 'buns', 'buzzedfemale', 'beard', 'eyebrows_regular', 'eyebrows_female'];
  return HUM.hairP = Promise.all(names.map(n => new Promise(res => L.load(ASSETS.base + 'people/uh-' + n + '.glb', g => {
    g.scene.updateMatrixWorld(true); const head = g.scene.getObjectByName('Head'); let mesh = null; g.scene.traverse(o => { if (o.isMesh && !mesh) mesh = o; });
    if (head && mesh) { let M; if (mesh.isSkinnedMesh) { const hi = mesh.skeleton.bones.findIndex(b => b.name === 'Head'); M = new THREE.Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[Math.max(0, hi)], mesh.bindMatrix); } else M = new THREE.Matrix4().copy(head.matrixWorld).invert().multiply(mesh.matrixWorld); /* vertex in head space = inverse bind of the head x bind matrix */ HUM.hair[n] = { geo:mesh.geometry, mat:mesh.material, M }; }
    res(); }, null, () => res()))));
}
function humHair(c, o) {
  const head = c.body.getObjectByName('Head'); if (!head) return;
  const fem = o.b === 'f', style = o.hair === 'bald' ? null : o.hair === 'buzz' ? (fem ? 'buzzedfemale' : 'buzzed') : o.hair === 'short' ? 'simpleparted' : o.hair === 'long' || o.hair === 'bob' ? 'long' : o.hair === 'pony' || o.hair === 'bun' ? 'buns' : (fem ? 'long' : 'simpleparted');
  const want = [style, o.beard ? 'beard' : null, fem ? 'eyebrows_female' : 'eyebrows_regular'].filter(Boolean);
  const col = new THREE.Color(o.hairC || 0x3a2418).convertSRGBToLinear().multiplyScalar(2.4);
  const put = () => { for (const n of want) { const H = HUM.hair[n]; if (!H) continue; const k = 'hm:' + n + ':' + col.getHexString();
      const mat = HMAT[k] || (HMAT[k] = (() => { const m = H.mat.clone(); m.skinning = false; m.color = col.clone(); m.side = THREE.DoubleSide; return m; })());
      const m = new THREE.Mesh(H.geo, mat); m.matrixAutoUpdate = false; m.matrix.copy(H.M); m.castShadow = false; m.frustumCulled = false; head.add(m); } };
  if (Object.keys(HUM.hair).length) put(); else humHairLoad().then(put);
}
// the model's hand and forearm bones, for holding guns
const HBONES = { RightArm:'upperarm_r', RightForeArm:'lowerarm_r', RightHand:'hand_r', LeftArm:'upperarm_l', LeftForeArm:'lowerarm_l', LeftHand:'hand_l' };

function makeHuman(skin, opts) {
  opts = opts || {};
  const fem = opts.fem != null ? opts.fem : opts.cop ? Math.random() < .25 : !!(FEM[skin] || /fem/.test(skin));
  let o = OUTFIT[skin] && !opts.random && !opts.cop ? Object.assign({}, OUTFIT[skin]) : randOutfit(fem);
  if (opts.cop) o = Object.assign({}, OUTFIT.police, { b:fem ? 'f' : 'm', skin:o.skin, hair:fem ? 'bun' : 'buzz', hairC:o.hairC });
  if (opts.fem != null) o.b = opts.fem ? 'f' : 'm';
  Object.assign(o, opts.outfit || {});
  const lo = opts.lo != null ? opts.lo : !opts.hero, key = o.b + (lo ? 'lo' : ''), T = HUM.T[key] || HUM.T[o.b];
  const root = new THREE.Group(), body = THREE.SkeletonUtils.clone(T.scene), mat = humMat(o, T.real ? T.bodyMat : null);
  let hand = null; body.traverse(b => { if (b.isSkinnedMesh) { b.castShadow = renderer.shadowMap.enabled && !lo; b.frustumCulled = false;
      if (!T.real || /Superhero|Main/.test(b.material.name)) b.material = mat;
      else if (/Hair/.test(b.material.name)) b.visible = false;   // the kit's hairstyles are added on the head instead
      else { b.material = b.material.clone(); b.material.skinning = true; } }
    if (b.isBone && b.name === 'hand_r') hand = b; });
  if (o.b === 'f') body.scale.setScalar(.96);
  root.add(body);
  const mixer = new THREE.AnimationMixer(body), acts = {}, set = HUM.clips[o.b === 'f' ? (HUM.clips.f ? 'f' : 'm') : 'm'];
  for (const [k, n] of Object.entries(HCLIP)) { const clip = set[n]; if (!clip) continue; const a = mixer.clipAction(clip); acts[k] = a; if (HONCE[k]) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
  acts.idle.play();
  const c = { root, body, mixer, acts, cur:'idle', hand, P:{}, pos:new V3(), vel:new V3(), yaw:0, down:0, skin, lod:0, human:true, outfit:o, mat };
  headKit(c, T, o); if (T.real) humHair(c, o);
  const dz = new THREE.Group(); dz.visible = false; root.add(dz); c.dz = dz;
  root.add(blobShadow(.55)); scene.add(root);
  // bones for the gun pose
  c.bones = {}; body.traverse(b => { if (b.isBone) for (const [k, n] of Object.entries(HBONES)) if (b.name === n) c.bones[k] = b; });
  return c;
}
