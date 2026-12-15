/* ================= GTS graphics: sky reflections, real materials, streets and street furniture.
   Textures are Poly Haven scans (CC0) from the shared texture folder; models are Kenney kits (CC0). ================= */
const GFX = { tex:{} };
const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
function ptex(name, rep, srgb) {
  const key = name + rep; if (GFX.tex[key]) return GFX.tex[key];
  const t = TEXL.load(ASSETS.base + 'tex/' + name + '.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO; if (srgb !== false && !/_n$/.test(name)) t.encoding = THREE.sRGBEncoding; t.repeat.set(rep, rep);   // colour maps are sRGB (normal maps aren't)
  return GFX.tex[key] = t;
}
function canvasTex(w, h, draw, srgb) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.anisotropy = ANISO; if (srgb) t.encoding = THREE.sRGBEncoding; return t; }

/* ---------- reflections: the sunset sky as an environment map, so paint, glass and wet asphalt shine ---------- */
function makeEnv() {
  // a painted sunset panorama (sky on top, dark city skyline in the middle, ground below), turned into reflections
  try { const t = canvasTex(512, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4a5a92'); gr.addColorStop(.32, '#a888ac'); gr.addColorStop(.47, '#f0b48a'); gr.addColorStop(.5, '#b08a8c'); gr.addColorStop(.56, '#5a4a5e'); gr.addColorStop(1, '#2a2630'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(40,32,52,.9)'; for (let x = 0; x < w; x += 6 + Math.random() * 10) { const bh = 6 + Math.random() * 26; g.fillRect(x, h * .5 - bh, 5 + Math.random() * 8, bh); }
      const sx = w * .62, sy = h * .4, sg = g.createRadialGradient(sx, sy, 0, sx, sy, 40); sg.addColorStop(0, 'rgba(255,240,210,1)'); sg.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = sg; g.fillRect(sx - 40, sy - 40, 80, 80);
    }, true);
    t.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromEquirectangular(t); scene.environment = rt.texture; pm.dispose(); t.dispose(); hemi.intensity = .2;   // the sky reflections now do most of the fill light
  } catch (e) { console.warn('env', e); scene.environment = null; }
}

/* ---------- materials ---------- */
// shared world-position varyings for the patched shaders
const GV = `varying vec3 vGW; varying vec3 vGN;`;
const GVS = `
  vec4 gW = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    gW = instanceMatrix * gW;
  #endif
  gW = modelMatrix * gW; vGW = gW.xyz;
  vec3 gN = objectNormal;
  #ifdef USE_INSTANCING
    gN = mat3(instanceMatrix) * gN;
  #endif
  vGN = normalize(mat3(modelMatrix) * gN);`;
function patch(mat, frag, uniforms) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms || {});
    sh.vertexShader = GV + '\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + GVS);
    sh.fragmentShader = GV + '\nuniform sampler2D uDetail; uniform float uT;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + frag.color).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (frag.rough || '')).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (frag.metal || '')).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (frag.emit || ''));
  };
  mat.customProgramCacheKey = () => frag.key; mat.needsUpdate = true;
}
// Kenney buildings: plaster grain on the walls, glassy reflective windows, some windows lit for the evening, darker at the base
function patchBuilding(mat) {
  mat.roughness = .85; mat.metalness = 0; mat.envMapIntensity = .55;
  patch(mat, { key:'gtsBld',
    color:`
      vec3 bc = diffuseColor.rgb;
      float win = smoothstep(.04, .14, bc.b - max(bc.r, bc.g) * .92) * step(.22, bc.b);
      vec3 an = abs(vGN); vec2 tuv = an.x > an.z ? vGW.zy : vGW.xy; if (an.y > .7) tuv = vGW.xz;
      float det = texture2D(uDetail, tuv * .22).r;
      diffuseColor.rgb *= mix(mix(.78, 1.12, det), 1., win);
      diffuseColor.rgb *= mix(.55, 1., smoothstep(.1, 3., vGW.y));   // ambient occlusion where walls meet the ground
      float gWin = win;`,
    rough:`roughnessFactor = mix(roughnessFactor, .05, gWin);`,
    metal:`metalnessFactor = mix(metalnessFactor, .6, gWin);`,
    emit:`
      vec2 cell = floor(vec2(vGW.x + vGW.z, vGW.y) / vec2(3.2, 3.4));
      float lit = step(.72, fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453));
      totalEmissiveRadiance += vec3(1., .78, .45) * 1.1 * gWin * lit * step(4., vGW.y);` }, { uDetail:{ value:ptex('plaster', 1) } });
}
// cars: deep glossy paint, glass that mirrors the sky, matte tyres and trim
function patchCar(mat) {
  mat.roughness = .4; mat.metalness = .2; mat.envMapIntensity = 1.35;
  patch(mat, { key:'gtsCar',
    color:`
      vec3 cc = diffuseColor.rgb; float mx = max(cc.r, max(cc.g, cc.b)), mn = min(cc.r, min(cc.g, cc.b));
      float sat = (mx - mn) / max(mx, .001);
      float glass = smoothstep(.02, .1, cc.b - cc.r) * smoothstep(.35, .55, mx) * (1. - smoothstep(.45, .6, sat));
      float dark = 1. - smoothstep(.12, .25, mx);
      float paint = clamp(smoothstep(.3, .5, sat) * (1. - glass), 0., 1.);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .35 + vec3(.05, .07, .1), glass);`,
    rough:`roughnessFactor = clamp(.5 - paint * .36 - glass * .47 + dark * .45, .03, .95);`,
    metal:`metalnessFactor = clamp(paint * .35 + glass * .5, 0., 1.);` }, { uDetail:{ value:ptex('plaster', 1) } });
}
function upgradeMaterials() {
  const done = new Set();
  for (const [name, o] of Object.entries(ASSETS.parts)) o.traverse(m => {
    if (!m.isMesh || done.has(m.material)) return; done.add(m.material); const M = m.material;
    if (/^cm-/.test(name)) patchBuilding(M);
    else if (/^(c-|m-|w-|h-)/.test(name)) patchCar(M);
    else if (/^(rd-|nt-|n-)/.test(name)) { M.roughness = .8; M.metalness = /light|traffic|sign|pole/.test(name) ? .35 : 0; const rc = { leafsGreen:[.22, .52, .12], leafsDark:[.13, .38, .1], plant:[.25, .55, .14] }[M.name]; if (rc) M.color.setRGB(...rc); }
  });
}

/* ---------- streets: asphalt, kerbs and pavements, paint, crossings, wear ---------- */
function buildStreets2() {
  if (!WORLD.lines.length) { const o = -(WORLD.n - 1) / 2 * WORLD.step; for (let i = 0; i < WORLD.n; i++) WORLD.lines.push(o + i * WORLD.step); }
  const L = WORLD.lines, lo = L[0] - 5, hi = L[L.length - 1] + 5, span = hi - lo, S = WORLD.step;
  WORLD.lo = lo; WORLD.hi = hi;
  // one big sheet of asphalt under the whole grid (the pavements sit on top of it)
  const asp = new THREE.Mesh(new THREE.PlaneGeometry(span, span), new THREE.MeshStandardMaterial({ map:ptex('asphalt', span / 9), normalMap:ptex('asphalt_n', span / 9), normalScale:new THREE.Vector2(.8, .8), color:0x56535c, roughness:.88, metalness:0, envMapIntensity:.5 }));
  asp.rotation.x = -Math.PI / 2; asp.position.y = .012; asp.receiveShadow = true; scene.add(asp);
  // road paint: a worn-looking texture so lines aren't perfectly clean
  const worn = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .7})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3); } });
  const paint = (col) => new THREE.MeshStandardMaterial({ color:col, roughness:.6, alphaMap:worn, transparent:true, opacity:.92, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3, envMapIntensity:.6 });
  const quad = new THREE.PlaneGeometry(1, 1); quad.rotateX(-Math.PI / 2);
  const Y = [], Wt = [];
  for (const a of L) for (let i = 0; i < L.length - 1; i++) {
    const s0 = L[i] + 6, s1 = L[i + 1] - 6, mid = (s0 + s1) / 2, len = s1 - s0;
    for (const ax of ['x', 'z']) {
      // double yellow centre line
      for (const o of [-.16, .16]) Y.push(ax === 'z' ? [a + o, mid, .12, len] : [mid, a + o, len, .12]);
      // zebra crossings at both ends, and stop lines in front of them
      for (const end of [L[i], L[i + 1]]) { const sg = end === L[i] ? 1 : -1, c0 = end + sg * 6.2;
        for (let k = -4; k <= 4; k++) { const across = k * 1.05; if (Math.abs(across) > 4.4) continue; Wt.push(ax === 'z' ? [a + across, c0 + sg * 1.4, .55, 2.6] : [c0 + sg * 1.4, a + across, 2.6, .55]); }
        const sl = c0 + sg * 3.3, side = ax === 'z' ? -sg : sg; Wt.push(ax === 'z' ? [a + side * 2.3, sl, 4.3, .35] : [sl, a + side * 2.3, .35, 4.3]);
      }
    }
  }
  const lay = (list, mat) => { const im = new THREE.InstancedMesh(quad, mat, list.length), M = new THREE.Matrix4(); list.forEach(([x, z, w, d], k) => { M.makeScale(w, 1, d); M.setPosition(x, .03, z); im.setMatrixAt(k, M); }); im.receiveShadow = true; im.frustumCulled = false; im.renderOrder = 1; scene.add(im); };
  lay(Y, paint(0xf2c230)); lay(Wt, paint(0xf2f0ea));
  // wear: oil stains, patched asphalt and manhole covers
  const stains = canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.6, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28, r = 40 + Math.random() * 22; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill(); });
  const stM = new THREE.MeshBasicMaterial({ map:stains, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, color:0x000000, opacity:.6 });
  const st = []; for (let k = 0; k < 260; k++) { const a = pick(L), t = rnd(lo + 8, hi - 8), along = Math.random() < .5; st.push(along ? [a + rnd(-3.5, 3.5), t, rnd(1, 3.5), rnd(1, 3.5)] : [t, a + rnd(-3.5, 3.5), rnd(1, 3.5), rnd(1, 3.5)]); }
  lay(st, stM);
  const mh = new THREE.InstancedMesh(new THREE.CylinderGeometry(.42, .42, .04, 20), new THREE.MeshStandardMaterial({ map:ptex('metal', 1.5), color:0x55525a, roughness:.5, metalness:.6 }), L.length * (L.length - 1)), M = new THREE.Matrix4(); let k = 0;
  for (const a of L) for (let i = 0; i < L.length - 1; i++) { M.makeTranslation(a + 1.2, .03, L[i] + 30 + rnd(-10, 10)); mh.setMatrixAt(k++, M); }
  mh.frustumCulled = false; scene.add(mh);
}
// the pavement slab of a block: rounded corners and a bevelled kerb edge, concrete pavers on top
function pavementGeo(size, r, h) {
  const s = new THREE.Shape(), a = size / 2; s.moveTo(-a + r, -a); s.lineTo(a - r, -a); s.quadraticCurveTo(a, -a, a, -a + r); s.lineTo(a, a - r); s.quadraticCurveTo(a, a, a - r, a); s.lineTo(-a + r, a); s.quadraticCurveTo(-a, a, -a, a - r); s.lineTo(-a, -a + r); s.quadraticCurveTo(-a, -a, -a + r, -a);
  const g = new THREE.ExtrudeGeometry(s, { depth:h - .06, bevelEnabled:true, bevelThickness:.06, bevelSize:.08, bevelSegments:2, curveSegments:4 }); g.rotateX(-Math.PI / 2); return g;
}
function buildPavements() {
  const blocks = WORLD.blocks, M = new THREE.Matrix4();
  const pav = new THREE.InstancedMesh(pavementGeo(59.4, 1.6, .2), new THREE.MeshStandardMaterial({ map:ptex('concrete', .3), normalMap:ptex('concrete_n', .3), color:0xb3aca6, roughness:.9, envMapIntensity:.6 }), blocks.length);
  // the kerb stones: a lighter ring round the edge
  const ring = new THREE.Shape(), a = 30, b = 29.2; ring.moveTo(-a, -a); ring.lineTo(a, -a); ring.lineTo(a, a); ring.lineTo(-a, a); ring.lineTo(-a, -a); const hole = new THREE.Path(); hole.moveTo(-b, -b); hole.lineTo(-b, b); hole.lineTo(b, b); hole.lineTo(b, -b); hole.lineTo(-b, -b); ring.holes.push(hole);
  const kg = new THREE.ExtrudeGeometry(ring, { depth:.17, bevelEnabled:true, bevelThickness:.05, bevelSize:.05, bevelSegments:2 }); kg.rotateX(-Math.PI / 2);
  const kerb = new THREE.InstancedMesh(kg, new THREE.MeshStandardMaterial({ map:ptex('concrete', .5), color:0xd4cfc8, roughness:.85 }), blocks.length);
  blocks.forEach((B, k) => { M.makeTranslation(B.cx, 0, B.cz); pav.setMatrixAt(k, M); kerb.setMatrixAt(k, M); });
  for (const im of [pav, kerb]) { im.receiveShadow = true; im.frustumCulled = false; scene.add(im); }
}

/* ---------- street furniture: traffic lights, trees, bins, hydrants, benches, lamp glow ---------- */
function buildFurniture() {
  const L = WORLD.lines, lights = [], trees = [], bins = [], hyd = [], benches = [], pools = [];
  for (let i = 0; i < L.length; i++) for (let j = 0; j < L.length; j++) {
    const x = L[i], z = L[j];
    // traffic lights on two opposite corners of every junction
    for (const [sx, sz, r] of [[1, 1, Math.PI], [-1, -1, 0]]) { lights.push({ x:x + sx * 5.8, z:z + sz * 5.8, r }); colAdd(x + sx * 5.8 - .25, x + sx * 5.8 + .25, z + sz * 5.8 - .25, z + sz * 5.8 + .25, 5, 'lamp'); }
  }
  for (const B of WORLD.blocks) {
    if (B.type === 'park') continue;
    for (let s = 0; s < 4; s++) for (const t of [-10, 10]) {   // trees between the lamps, a hydrant and a bin per side
      const [x, z] = s === 0 ? [B.cx + t, B.cz - 28.6] : s === 1 ? [B.cx + 28.6, B.cz + t] : s === 2 ? [B.cx + t, B.cz + 28.6] : [B.cx - 28.6, B.cz + t];
      if (t < 0 && wr() < .75) { trees.push({ x, z, r:wr() * 6, s:5 + wr() * 1.5, t:wpick(['n-tree_default', 'n-tree_oak', 'n-tree_detailed']) }); colAdd(x - .3, x + .3, z - .3, z + .3, 8, 'tree'); }
      else if (t > 0) { const k = wr(); if (k < .35) hyd.push({ x, z }); else if (k < .65) bins.push({ x, z, r:s * Math.PI / 2 }); else if (k < .85) benches.push({ x, z, r:s * Math.PI / 2 + Math.PI }); }
    }
  }
  instanced('rd-traffic-light', lights, 10);
  const byT = {}; for (const t of trees) (byT[t.t] = byT[t.t] || []).push(t); for (const [n, list] of Object.entries(byT)) instanced(n, list, 1);
  instanced('rd-dumpster', bins.map(b => Object.assign(b, { s:.45 })), 10);
  for (const b of bins) colAdd(b.x - .7, b.x + .7, b.z - .7, b.z + .7, 1.2, 'lamp');
  // tree pits: dark soil squares round the trunks
  const pit = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, .04, 1.6), new THREE.MeshStandardMaterial({ map:ptex('dirt', .5), color:0x4a3a2c, roughness:1 }), trees.length), M = new THREE.Matrix4();
  trees.forEach((t, k) => { M.makeTranslation(t.x, .215, t.z); pit.setMatrixAt(k, M); }); pit.frustumCulled = false; scene.add(pit);
  // fire hydrants: a turned red post with caps
  const pts = [[.16, 0], [.16, .08], [.12, .1], [.12, .55], [.15, .58], [.15, .64], [.1, .7], [.05, .78], [0, .8]].map(([r, y]) => new THREE.Vector2(r, y));
  const hg = new THREE.LatheGeometry(pts, 14), nub = new THREE.CylinderGeometry(.05, .05, .36, 8); nub.rotateZ(Math.PI / 2); nub.translate(0, .45, 0);
  const hm = new THREE.MeshStandardMaterial({ color:0xc8281e, roughness:.4, metalness:.3 });
  for (const geo of [hg, nub]) { const im = new THREE.InstancedMesh(geo, hm, hyd.length); hyd.forEach((h, k) => { M.makeTranslation(h.x, .2, h.z); im.setMatrixAt(k, M); }); im.castShadow = true; im.frustumCulled = false; scene.add(im); }
  for (const h of hyd) colAdd(h.x - .2, h.x + .2, h.z - .2, h.z + .2, 1, 'lamp');
  // benches: rounded wooden slats on dark metal legs
  const slat = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-.9, -.05), new THREE.Vector2(.9, -.05), new THREE.Vector2(.9, .05), new THREE.Vector2(-.9, .05)]), { depth:.12, bevelEnabled:true, bevelThickness:.02, bevelSize:.02, bevelSegments:2 });
  const wood = new THREE.MeshStandardMaterial({ map:ptex('planks', .6), color:0xa86f3c, roughness:.7 }), iron = new THREE.MeshStandardMaterial({ color:0x2b2d33, roughness:.45, metalness:.7 });
  const parts = [];
  for (const [y, z] of [[.45, -.18], [.45, 0], [.45, .18]]) { const g = slat.clone(); g.rotateX(-Math.PI / 2); g.translate(0, y, z); parts.push([g, wood]); }
  for (const [y, z] of [[.68, .26], [.86, .26]]) { const g = slat.clone(); g.translate(0, y, z); parts.push([g, wood]); }
  for (const x of [-.75, .75]) { const leg = new THREE.BoxGeometry(.06, .45, .5); leg.translate(x, .22, 0); parts.push([leg, iron]); const back = new THREE.BoxGeometry(.06, .5, .06); back.translate(x, .65, .28); parts.push([back, iron]); }
  for (const [g, m] of parts) { const im = new THREE.InstancedMesh(g, m, benches.length); benches.forEach((b, k) => { M.makeRotationY(b.r); M.setPosition(b.x, .2, b.z); im.setMatrixAt(k, M); }); im.castShadow = true; im.frustumCulled = false; scene.add(im); }
  for (const b of benches) colAdd(b.x - 1, b.x + 1, b.z - 1, b.z + 1, .9, 'lamp');
  // warm pools of light under the street lamps (they're on: it's evening)
  const pool = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,190,120,.16)'); gr.addColorStop(1, 'rgba(255,200,130,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const pm = new THREE.MeshBasicMaterial({ map:pool, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, toneMapped:false }), q = new THREE.PlaneGeometry(9, 9); q.rotateX(-Math.PI / 2);
  const pi = new THREE.InstancedMesh(q, pm, WORLD.lamps.length); WORLD.lamps.forEach((l, k) => { M.makeTranslation(l.x + Math.sin(l.r) * 1.9, .25, l.z + Math.cos(l.r) * 1.9); pi.setMatrixAt(k, M); }); pi.frustumCulled = false; scene.add(pi);
}

/* ---------- car lights: headlights, tail lights (brighter when braking) and a contact shadow ---------- */
const CARLIGHT = { head:null, tail:null, geo:null };
function carLights(v) {
  const T = v.T; if (T.heli || T.boat) { if (T.boat) return; }
  if (!CARLIGHT.geo) { CARLIGHT.geo = new THREE.CircleGeometry(.13, 12); CARLIGHT.head = new THREE.MeshBasicMaterial({ color:new THREE.Color(2.4, 2.2, 1.7), toneMapped:false }); CARLIGHT.tail = new THREE.MeshBasicMaterial({ color:new THREE.Color(1.6, .1, .08), toneMapped:false }); CARLIGHT.brake = new THREE.MeshBasicMaterial({ color:new THREE.Color(3.5, .25, .15), toneMapped:false }); }
  if (T.heli) { const b = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), CARLIGHT.tail); b.position.set(0, .4, -T.hl * 1.4); v.g.add(b); v.beacon = b; return; }
  const y = T.bike ? .75 : .62 * T.sc / 1.35, hw = T.bike ? 0 : T.hw * .62, f = T.hl * .99;
  v.tails = [];
  if (T.bike) return;   // the motorbike model has its own lamps
  for (const sx of T.bike ? [0] : [-1, 1]) {
    const h = new THREE.Mesh(CARLIGHT.geo, CARLIGHT.head); h.position.set(sx * hw, y, f); v.g.add(h);   // the model's front is +z
    const t = new THREE.Mesh(CARLIGHT.geo, CARLIGHT.tail); t.position.set(sx * hw, y + .05, -f); t.rotation.y = Math.PI; v.g.add(t); v.tails.push(t);
  }
  const sh = blobShadow(1); sh.scale.set(T.hw * 1.25, T.hl * 1.1, 1); sh.position.y = .05; v.g.add(sh); v.shadow = sh;
}
function carBrakeLights(v, on) { if (!v.tails) return; const m = on ? CARLIGHT.brake : CARLIGHT.tail; for (const t of v.tails) if (t.material !== m) t.material = m; }

/* ---------- city buildings: real-looking facades instead of toy blocks ----------
   Each building is a box the size of its old model, painted by one shader: floors, window frames, reflective glass,
   some windows lit for the evening, shop fronts at street level, ledges, brick or plaster walls, a gravel roof. */
function facadeMat() {
  const m = new THREE.MeshStandardMaterial({ color:0xffffff, roughness:.85, metalness:0, envMapIntensity:.8 });
  m.onBeforeCompile = sh => {
    sh.uniforms.tBrick = { value:ptex('brick', 1) }; sh.uniforms.tPlas = { value:ptex('plaster', 1) }; sh.uniforms.tConc = { value:ptex('concrete', 1) };
    sh.vertexShader = 'attribute vec4 aSt; varying vec4 vSt; varying vec3 vFW; varying vec3 vFN; varying vec3 vFC; varying vec3 vFS;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vSt = aSt; vec4 fw = modelMatrix * instanceMatrix * vec4(transformed, 1.); vFW = fw.xyz; vFN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
      vFC = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; vFS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));`);
    sh.fragmentShader = 'uniform sampler2D tBrick, tPlas, tConc; varying vec4 vSt; varying vec3 vFW; varying vec3 vFN; varying vec3 vFC; varying vec3 vFS;\nfloat fh1(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
        vec3 N = normalize(vFN); float y = vFW.y - .2; float glass = 0., lit = 0., frame = 0.; vec3 gRoom = vec3(.03, .04, .05); float gShop = 0.; vec3 gShopC = vec3(1.);
        vec3 wallC;
        if (N.y > .6) { wallC = pow(texture2D(tConc, vFW.xz * .15).rgb, vec3(2.2)) * vec3(.32, .31, .3); }   // flat roof
        else {
          float u = abs(N.x) > .5 ? vFW.z : vFW.x;
          float tall = vSt.y;                                  // 0 = brick/plaster block, 1 = glass tower
          float fh = 3.3 + vSt.z * .7, fl = floor(y / fh), fy = fract(y / fh), cw = 2.4 + vSt.x * 1.6, col = floor(u / cw), cx = fract(u / cw);
          vec3 brick = pow(texture2D(tBrick, vec2(u, y) * .25).rgb, vec3(2.2)), plas = pow(texture2D(tPlas, vec2(u, y) * .2).rgb, vec3(2.2));
          wallC = mix(plas * 1.6, brick * 1.4, step(.55, vSt.w)) * vColor.rgb;
          // windows: a frame round each pane, the pane is glass
          float ww = mix(.5, .86, tall), wh = mix(.52, .82, tall);
          // soft edges sized to the pixel, and far away the pattern melts into its average (no shimmering)
          float cd = length(vFW - cameraPosition); vec2 fw = vec2(cd * .0011 / cw, cd * .0011 / fh) + 1e-4; float far = smoothstep(.12, .4, max(fw.x, fw.y));   // pixel size from the distance (steadier than fwidth on some GPUs)
          float inX = 1. - smoothstep(ww * .5 - fw.x, ww * .5 + fw.x, abs(cx - .5)), inY = 1. - smoothstep(wh * .5 - fw.y, wh * .5 + fw.y, abs(fy - .56));
          float fX = 1. - smoothstep(ww * .5 + .05 - fw.x, ww * .5 + .05 + fw.x, abs(cx - .5)), fY = 1. - smoothstep(wh * .5 + .06 - fw.y, wh * .5 + .06 + fw.y, abs(fy - .56));
          glass = mix(inX * inY, ww * wh * .9, far); frame = mix(fX * fY * (1. - inX * inY), .1, far);
          // ledges between floors
          float ledge = (1. - step(.06, fy)) * (1. - far); wallC *= 1. - ledge * .35;
          // shop fronts at street level, with a dark band for the signs above
          if (y < fh * 1.25) { float sx = fract(u / 6.5), shop = floor(u / 6.5); glass = step(.6, y) * step(y, 3.3) * (1. - step(.46, abs(sx - .5))); gShop = glass * step(.3, fh1(vec3(shop, vSt.w * 13., 2.))); gShopC = mix(vec3(1., .8, .55), vec3(.7, .9, 1.), step(.7, fh1(vec3(shop, 5., vSt.x * 17.)))); frame = (1. - glass) * step(y, 3.5) * (1. - step(.49, abs(sx - .5))); if (y > 3.5 && y < 4.4) wallC = vec3(.04, .04, .05); }
          // the very top of the wall: a cornice
          float topY = vFC.y + vFS.y * .5 - .2; if (y > topY - .9 - .2) { wallC = mix(wallC, vec3(.55, .53, .5) * .5, .7); glass = 0.; frame = 0.; }
          wallC *= mix(.6, 1., smoothstep(0., 2.5, y));        // darker where it meets the street
          float rnd = fh1(vec3(fl, col, vSt.w * 91.));
          lit = glass * step(.74, rnd) * step(fh * 1.25, y) * (1. - far * .6);
          // a room behind each window: its own wall colour, a darker floor, a lighter ceiling and sometimes half-drawn blinds
          float r2 = fh1(vec3(col, fl * 1.7, vSt.x * 53.)), r3 = fh1(vec3(fl * 3.1, col * .7, 7.));
          vec3 room = mix(vec3(.22, .17, .13), vec3(.13, .16, .2), r2) * (.5 + r3 * .9);
          room *= mix(.55, 1.25, smoothstep(.25, .9, fy));                       // ceiling brighter than floor
          float blind = step(.72, r3) * step(1. - (r2 * .5 + .2), fy);           // blinds pulled down part way
          room = mix(room, vec3(.16, .145, .12), blind * .7);
          gRoom = mix(room, vec3(.12, .15, .19), tall * .5);
        }
        vec3 glassC = gRoom;
        diffuseColor.rgb = mix(mix(wallC, vec3(.75, .74, .72) * .45, frame), glassC, glass);
        float gGlass = glass, gLit = lit, gS = gShop; vec3 gSC = gShopC;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(.86, .12, gGlass);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = gGlass * .12;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += mix(vec3(1., .66, .34), vec3(.75, .85, 1.), step(.93, fract(gLit * 7.31 + vFW.y * .01))) * .6 * gLit + gSC * gS * (.22 + .3 * smoothstep(.6, 3., vFW.y)) * (1. - .55 * step(.82, fract(vFW.y * 1.4))) * (.7 + .3 * fh1(floor(vFW * .9)));');
  };
  m.extensions = { derivatives:true }; m.customProgramCacheKey = () => 'gtsFacade'; return m;
}
const ROOFS = [];
function drawBuildings(BLDI) {
  const items = []; for (const [name, list] of Object.entries(BLDI)) { if (!/^cm-building/.test(name)) continue; const [w, h, d] = bldSize(name);
    for (const it of list) { const turned = Math.abs(Math.sin(it.r)) > .5; items.push({ x:it.x, z:it.z, w:(turned ? d : w) * it.s, d:(turned ? w : d) * it.s, h:h * it.s, tall:/skyscraper/.test(name) ? 1 : 0 }); } delete BLDI[name]; }
  if (!items.length) return;
  const geo = new THREE.BoxGeometry(1, 1, 1), st = new Float32Array(items.length * 4);
  const im = new THREE.InstancedMesh(geo, facadeMat(), items.length), M = new THREE.Matrix4(), C = new THREE.Color();
  const tints = [0xe8e0d4, 0xd8c8b0, 0xc8ccd2, 0xe0d0c8, 0xb8a898, 0xd4d8c8, 0xf0e8dc, 0xa8b0b8];
  items.forEach((b, i) => { M.makeScale(b.w, b.h, b.d); M.setPosition(b.x, b.h / 2 + .2, b.z); im.setMatrixAt(i, M); im.setColorAt(i, C.set(wpick(tints)).convertSRGBToLinear());
    st.set([wr(), b.tall ? .85 + wr() * .15 : wr() * .45, wr(), b.tall ? .3 : wr()], i * 4);
    // rooftop clutter: air-conditioning boxes and a water tank on some roofs
    const n = 1 + (wr() * 3 | 0); for (let k = 0; k < n; k++) ROOFS.push({ x:b.x + (wr() - .5) * b.w * .6, z:b.z + (wr() - .5) * b.d * .6, y:b.h + .2, t:wr() < .25 && !b.tall ? 'tank' : 'ac', r:wr() * 3 }); });
  geo.setAttribute('aSt', new THREE.InstancedBufferAttribute(st, 4));
  im.castShadow = SET.q >= 2; im.receiveShadow = true; scene.add(im);
  const ac = ROOFS.filter(r => r.t === 'ac'), tk = ROOFS.filter(r => r.t === 'tank');
  const acM = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 1.3, 1.8), new THREE.MeshStandardMaterial({ color:0x9a9ea4, roughness:.5, metalness:.6 }), ac.length);
  ac.forEach((r, i) => { M.makeRotationY(r.r); M.setPosition(r.x, r.y + .65, r.z); acM.setMatrixAt(i, M); }); scene.add(acM);
  const tkM = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.4, 1.4, 2.6, 12), new THREE.MeshStandardMaterial({ map:ptex('planks', 1), color:0x8a6a4a, roughness:.8 }), tk.length);
  tk.forEach((r, i) => { M.makeTranslation(r.x, r.y + 2.9, r.z); tkM.setMatrixAt(i, M); }); scene.add(tkM);
  const legs = new THREE.InstancedMesh(new THREE.CylinderGeometry(.1, .1, 1.6, 5), new THREE.MeshStandardMaterial({ color:0x3a3a3a }), tk.length * 4); let li = 0;
  for (const r of tk) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { M.makeTranslation(r.x + a * .9, r.y + .8, r.z + b * .9); legs.setMatrixAt(li++, M); } scene.add(legs);
}
