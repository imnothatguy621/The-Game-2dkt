/* ================= GTS core: renderer, sky and sunset light, input, models, collision ================= */
const V3 = THREE.Vector3, $ = id => document.getElementById(id);
if (!THREE.Object3D.prototype.removeFromParent) THREE.Object3D.prototype.removeFromParent = function () { if (this.parent) this.parent.remove(this); return this; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0];
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; return d; };
const MOBILE = /iPad|iPhone|Android|Mobile/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const TOUCH = MOBILE || (('ontouchstart' in window || navigator.maxTouchPoints > 0) && matchMedia('(pointer:coarse)').matches);
if (TOUCH) document.body.classList.add('touch');
const G = { state:'menu', t:0, online:false };
const SET = (() => { try { return Object.assign({ q:MOBILE ? 1 : 2, sens:1, blood:false }, JSON.parse(localStorage.getItem('gts_set') || '{}')); } catch (e) { return { q:1, sens:1 }; } })();
if (window.KR_LITE) SET.q = 0;   // older iPad that ran out of memory: lightest graphics
function saveSet() { try { localStorage.setItem('gts_set', JSON.stringify(SET)); } catch (e) {} }

/* ---------- renderer ---------- */
const canvas = $('c');
if (THREE.InstancedMesh && !THREE.InstancedMesh.__colFix) { THREE.InstancedMesh.__colFix = 1; THREE.InstancedMesh.prototype.setColorAt = function (i, c) { const n = this.instanceMatrix.count; if (this.instanceColor === null || this.instanceColor.count < n) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); if (this.instanceColor) a.array.set(this.instanceColor.array); this.instanceColor = a; } c.toArray(this.instanceColor.array, i * 3); }; }   // three r128 sized the colour list by the CURRENT count (0 for pools), which overflowed on Safari
const renderer = new THREE.WebGLRenderer({ canvas, antialias:SET.q >= 2, powerPreference:'high-performance' });
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .85;
renderer.shadowMap.enabled = SET.q >= 1; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, .3, SET.q >= 2 ? 2600 : 1100);   // a shorter view on iPads: far parts of the city fade into the haze
// golden-hour sky: a gradient dome with a glowing sun
const SUN = new V3(-.55, .32, .5).normalize();
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({ side:THREE.BackSide, depthWrite:false, uniforms:{ uSun:{ value:SUN }, uT:{ value:0 } },
  vertexShader:'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader:`varying vec3 vD; uniform vec3 uSun; uniform float uT;
    float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float a = .5, r = 0.; for (int i = 0; i < 5; i++) { r += a * vn(p); p *= 2.03; a *= .5; } return r; }
    void main(){ float h = vD.y; vec3 top = vec3(.22,.32,.75), mid = vec3(1.,.55,.45), low = vec3(1.,.78,.45);
      vec3 c = mix(low, mid, smoothstep(-.02,.18,h)); c = mix(c, top, smoothstep(.15,.7,h));
      float s = max(dot(vD, uSun), 0.);
      // drifting sunset clouds: soft layers lit orange on the sun side, purple-grey away from it
      if (h > .015) { vec2 cp = vD.xz / (h + .12) * 1.6 + vec2(uT * .006, uT * .002); float d = fbm(cp) * .9 + fbm(cp * 3.1) * .25;
        float cov = smoothstep(.52, .82, d) * smoothstep(.015, .12, h) * (1. - smoothstep(.55, .95, h));
        vec3 cc = mix(vec3(.42,.32,.48), vec3(1.,.62,.42), pow(s, 3.) * .8 + .2) * (.85 + .3 * fbm(cp * 5.));
        cc += vec3(1.,.7,.4) * pow(s, 24.) * (1. - cov) * 2.;   // bright rims near the sun
        c = mix(c, cc, cov * .9); }
      c += vec3(1.,.75,.4) * pow(s, 400.) * 3. + vec3(1.,.5,.3) * pow(s, 8.) * .45;
      if (h < 0.) c = mix(low, vec3(.25,.18,.3), smoothstep(0.,-.25,h));
      gl_FragColor = vec4(c,1.); }` }));
sky.renderOrder = -10; sky.scale.setScalar(camera.far * .9); sky.frustumCulled = false; scene.add(sky);
scene.fog = new THREE.Fog(0xf2a07a, SET.q >= 2 ? 260 : 200, SET.q >= 2 ? 1500 : 950);
const hemi = new THREE.HemisphereLight(0xffd7b8, 0x4a3a6a, .75); scene.add(hemi);
const sunL = new THREE.DirectionalLight(0xffc48a, 2.1); sunL.position.copy(SUN).multiplyScalar(300); scene.add(sunL); scene.add(sunL.target);
if (renderer.shadowMap.enabled) { sunL.castShadow = true; const s = sunL.shadow; s.mapSize.set(SET.q >= 2 ? 2048 : 1024, SET.q >= 2 ? 2048 : 1024); s.camera.left = s.camera.bottom = SET.q >= 2 ? -110 : -60; s.camera.right = s.camera.top = SET.q >= 2 ? 110 : 60; s.camera.far = 900; s.bias = -.0012; s.normalBias = .14; }
// bloom for the neon signs and headlights
let COMP = null;
function setupPost() {
  if (SET.q < 1 || !THREE.EffectComposer) return;
  // the scene is drawn into a multisampled target (4x anti-aliasing) so edges stay smooth even with bloom on
  try { const gl2 = renderer.capabilities.isWebGL2, rt = gl2 && THREE.WebGLMultisampleRenderTarget ? new THREE.WebGLMultisampleRenderTarget(innerWidth, innerHeight, { minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, format:THREE.RGBAFormat }) : undefined; if (rt) rt.samples = SET.q >= 2 ? 4 : 2;
    COMP = new THREE.EffectComposer(renderer, rt); COMP.addPass(new THREE.RenderPass(scene, camera)); const b = new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .55, .5, .95); COMP.addPass(b); COMP.bloom = b;
    // colour grading: a touch more colour and contrast, warm light and cool shadows, darker corners (like a film camera)
    if (THREE.ShaderPass) { const gp = new THREE.ShaderPass({ uniforms:{ tDiffuse:{ value:null }, uAmt:{ value:1 } }, vertexShader:'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader:`uniform sampler2D tDiffuse; uniform float uAmt; varying vec2 vUv;
        void main(){ vec4 t = texture2D(tDiffuse, vUv); vec3 c = t.rgb; float l = dot(c, vec3(.2126, .7152, .0722));
          vec3 g = mix(vec3(l), c, 1.14);                                         // saturation
          g = mix(g, g * vec3(.93, 1., 1.08), (1. - smoothstep(.0, .35, l)) * .6);  // cool shadows
          g = mix(g, g * vec3(1.06, 1.0, .93), smoothstep(.45, 1., l) * .5);       // warm highlights
          g = (g - .5) * 1.06 + .5;                                               // contrast
          vec2 d = vUv - .5; g *= 1. - dot(d, d) * .55;                           // vignette
          gl_FragColor = vec4(mix(c, max(g, 0.), uAmt), t.a); }` }); COMP.addPass(gp); COMP.grade = gp; } } catch (e) { COMP = null; }
}
// sharpness: full resolution up to 2x (1.6x on Balanced), lowered a little only while the device is struggling
const DYN = { max:Math.min(devicePixelRatio || 1, SET.q >= 2 ? 2 : SET.q === 1 ? 1.6 : 1), pr:0, acc:0, n:0, t:0 }; DYN.pr = DYN.max;
function dynTick(dt) {
  DYN.acc += dt; DYN.n++; DYN.t += dt; if (DYN.t < 1.5) return;
  const avg = DYN.acc / DYN.n; DYN.acc = 0; DYN.n = 0; DYN.t = 0; let pr = DYN.pr;
  if (avg > 1 / 45) pr = Math.max(Math.min(1, DYN.max), pr - (avg > 1 / 30 ? .15 : .07)); else if (avg < 1 / 57 && pr < DYN.max) pr = Math.min(DYN.max, pr + .05);
  if (Math.abs(pr - DYN.pr) > .01) { DYN.pr = pr; resize(); }
}
function resize() {
  const w = innerWidth, h = innerHeight, pr = DYN.pr;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (COMP) { COMP.setPixelRatio(pr); COMP.setSize(w, h); }
}
addEventListener('resize', resize);

/* ---------- models (Kenney kits etc, CC0) ---------- */
const ASSETS = { base:'/models/deadeye/', parts:{}, ready:false, skins:{} };
function gltf(f) { return new Promise((res, rej) => new THREE.GLTFLoader().load(ASSETS.base + f, res, null, rej)); }
async function loadAssets(progress) {
  const files = ['gts.glb', 'cars.glb', 'props.glb', 'guns.glb'];
  let n = 0; const done = () => progress && progress(++n / (files.length + 1));
  const load = f => gltf(f).then(g => { for (const c of g.scene.children) ASSETS.parts[c.name.replace(/_\d+$/, '')] = c; g.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = renderer.shadowMap.enabled; if (o.material.metalness > .5) o.material.metalness = .3; } }); done(); }).catch(e => { console.warn(f, e); done(); });
  // realistic people: two bodies (each with a lighter version for crowds) and their animations
  // bodies: Quaternius "Universal Base Characters" (real faces, hair and skin); the moves come from the Universal Animation Library mannequin
  const ch = Promise.all(['u-male', 'u-male_lo', 'u-female', 'u-female_lo', 'h-male', 'h-anims2'].map(f => gltf('people/' + f + '.glb'))).then(([m, mlo, f, flo, hm, a2]) => {
    humPrep(m, 'm'); humPrep(mlo, 'mlo'); humPrep(f, 'f'); humPrep(flo, 'flo');
    const p1 = hm.scene.getObjectByName('pelvis'), p2 = a2.scene.getObjectByName('pelvis');
    humFinish(humClips(hm, p1 ? p1.position.length() : 0).concat(humClips(a2, p2 ? p2.position.length() : 0)));
    ASSETS.ppl = true; done(); }).catch(e => { console.warn('people', e); done(); });
  await Promise.all(files.map(load).concat([ch]));
  ASSETS.ready = true;
}
const TEXL = new THREE.TextureLoader();
function skinTex(k) { if (ASSETS.skins[k]) return ASSETS.skins[k]; const t = TEXL.load(ASSETS.base + 'chars/skin-' + k + '.jpg'); t.encoding = THREE.sRGBEncoding; t.flipY = false; return ASSETS.skins[k] = t; }
// a copy of a model, scaled so 1 Kenney unit = k metres
function model(name, k) { const src = ASSETS.parts[name]; if (!src) return null; const o = src.clone(true); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(k || 1); return o; }
// many copies of one model as instanced meshes (buildings, roads, lamps, palms): one draw call per part per patch of the city.
// Each patch gets its own bounding sphere so patches out of view are skipped.
function instanced(name, list, k, patch) {
  const src = ASSETS.parts[name]; if (!src || !list.length) return null;
  patch = patch || 480; const chunks = new Map();   // big patches: fewer draw calls (the GPU copes with the extra instances better than the CPU with extra calls)
  for (const it of list) { const key = Math.floor(it.x / patch) + ',' + Math.floor(it.z / patch); if (!chunks.has(key)) chunks.set(key, []); chunks.get(key).push(it); }
  const g = new THREE.Group(), parts = []; src.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(src.matrixWorld).invert();
  src.traverse(o => { if (o.isMesh) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); parts.push({ geo:o.geometry, mat:o.material, m:new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld) }); } });
  const M = new THREE.Matrix4(), S = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const L of chunks.values()) {
    let cx = 0, cz = 0, cy = 0, maxS = 0; for (const it of L) { cx += it.x; cz += it.z; cy += it.y || 0; maxS = Math.max(maxS, (it.s || 1) * (k || 1)); } cx /= L.length; cz /= L.length; cy /= L.length;
    let rad = 0; for (const it of L) rad = Math.max(rad, Math.hypot(it.x - cx, it.z - cz));
    for (const p of parts) {
      // a geometry that shares the model's buffers but has a bounding sphere around this whole patch
      const geo = new THREE.BufferGeometry(); if (p.geo.index) geo.setIndex(p.geo.index); for (const n in p.geo.attributes) geo.setAttribute(n, p.geo.attributes[n]);
      geo.boundingSphere = new THREE.Sphere(new V3(cx, cy, cz), rad + (p.geo.boundingSphere.radius + p.geo.boundingSphere.center.length()) * maxS + 2);
      const im = new THREE.InstancedMesh(geo, p.mat, L.length); im.receiveShadow = renderer.shadowMap.enabled; im.castShadow = SET.q >= 2;   // the city casts shadows only on the Best setting
      L.forEach((it, i) => { e.set(0, it.r || 0, 0); q.setFromEuler(e); M.compose(new V3(it.x, it.y || 0, it.z), q, new V3(1, 1, 1).multiplyScalar((it.s || 1) * (k || 1))); S.multiplyMatrices(M, p.m); im.setMatrixAt(i, S); });
      im.instanceMatrix.needsUpdate = true; g.add(im);
    }
  }
  scene.add(g); return g;
}

/* ---------- collision: boxes on a grid (buildings, walls, parked things) ---------- */
const COL = { boxes:[], grid:new Map(), cell:20 };
function colAdd(x0, x1, z0, z1, y1, tag) {
  const b = { x0:Math.min(x0, x1), x1:Math.max(x0, x1), z0:Math.min(z0, z1), z1:Math.max(z0, z1), y1:y1 == null ? 999 : y1, tag }; COL.boxes.push(b);
  const C = COL.cell; for (let i = Math.floor(b.x0 / C); i <= Math.floor(b.x1 / C); i++) for (let j = Math.floor(b.z0 / C); j <= Math.floor(b.z1 / C); j++) { const k = i + ',' + j; if (!COL.grid.has(k)) COL.grid.set(k, []); COL.grid.get(k).push(b); }
  return b;
}
function colNear(x, z) { return COL.grid.get(Math.floor(x / COL.cell) + ',' + Math.floor(z / COL.cell)) || []; }
// push a circle (radius r, at height y) out of any boxes; returns true if it hit something
function colPush(p, r, y) {
  let hit = false;
  for (let pass = 0; pass < 2; pass++) for (const b of colNear(p.x, p.z).concat(pass ? [] : [])) {
    if (y != null && y > b.y1 - .3) continue;
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-6) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
    else { const o = [p.x - b.x0 + r, b.x1 - p.x + r, p.z - b.z0 + r, b.z1 - p.z + r], m = Math.min(...o), i = o.indexOf(m); if (i === 0) p.x = b.x0 - r; else if (i === 1) p.x = b.x1 + r; else if (i === 2) p.z = b.z0 - r; else p.z = b.z1 + r; }
    hit = true;
  }
  // the edge of the world
  const L = WORLD.half - 2; if (Math.abs(p.x) > L || Math.abs(p.z) > L) { p.x = clamp(p.x, -L, L); p.z = clamp(p.z, -L, L); hit = true; }
  return hit;
}
// the highest roof (box top) under a point, for helicopters landing on buildings
function roofAt(x, z, maxY) { let h = 0; for (const b of colNear(x, z)) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 < 900 && b.y1 <= maxY && b.y1 > h) h = b.y1; return h; }
// straight-line check between two points (a car or a cop seeing you)
function colRay(a, b, y) {
  const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), n = Math.ceil(L / 4);
  for (let i = 1; i < n; i++) { const x = a.x + dx * i / n, z = a.z + dz * i / n; for (const bx of colNear(x, z)) if (x > bx.x0 && x < bx.x1 && z > bx.z0 && z < bx.z1 && (y == null || y < bx.y1)) return false; }
  return true;
}

/* ---------- input ---------- */
const IN = { keys:{}, mdx:0, mdy:0, fire:false, press:{}, tx:0, tz:0, stick:false, lookDX:0, lookDY:0, locked:false, tbtn:{} };
addEventListener('keydown', e => { if (e.target && /INPUT/.test(e.target.tagName)) return; if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); if (!IN.keys[e.code]) IN.press[e.code] = true; IN.keys[e.code] = true; });
addEventListener('keyup', e => { IN.keys[e.code] = false; });
addEventListener('blur', () => { IN.keys = {}; IN.fire = false; });
canvas.addEventListener('mousedown', e => { if (TOUCH) return; if (!IN.locked) { if (G.state === 'play') canvas.requestPointerLock && canvas.requestPointerLock(); return; } if (e.button === 0) { IN.fire = true; IN.press.fire = true; } });
addEventListener('mouseup', e => { if (e.button === 0) IN.fire = false; if (e.button === 2) IN.aim = false; });
canvas.addEventListener('mousedown', e => { if (e.button === 2 && IN.locked) IN.aim = true; });
addEventListener('contextmenu', e => { if (G.state === 'play') e.preventDefault(); });
addEventListener('wheel', e => { if (G.state === 'play' && IN.locked && typeof gunCycle === 'function') gunCycle(e.deltaY > 0 ? 1 : -1); }, { passive:true });
document.addEventListener('pointerlockchange', () => { IN.locked = document.pointerLockElement === canvas; if (!IN.locked && G.state === 'play' && !TOUCH && typeof openPause === 'function') openPause(); });
addEventListener('mousemove', e => { if (IN.locked) { IN.mdx += e.movementX; IN.mdy += e.movementY; } });
function pressed(k) { if (IN.press[k]) { IN.press[k] = false; return true; } return false; }
// touch: left side is a floating stick, right side drags to look; buttons are added by the UI
if (TOUCH) {
  const st = $('tStick'), kn = $('tKnob'), lk = $('tLook'); let sid = null, ox = 0, oy = 0, lid = null, lx = 0, ly = 0;
  st.addEventListener('touchstart', e => { const t = e.changedTouches[0]; sid = t.identifier; ox = t.clientX; oy = t.clientY; kn.style.display = 'block'; kn.style.left = ox - 60 + 'px'; kn.style.top = oy - 60 + 'px'; IN.stick = true; e.preventDefault(); }, { passive:false });
  st.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === sid) { let dx = (t.clientX - ox) / 50, dy = (t.clientY - oy) / 50; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } IN.tx = dx; IN.tz = dy; kn.firstChild.style.transform = `translate(${dx * 34}px,${dy * 34}px)`; } e.preventDefault(); }, { passive:false });
  const se = e => { for (const t of e.changedTouches) if (t.identifier === sid) { sid = null; IN.tx = IN.tz = 0; IN.stick = false; kn.style.display = 'none'; kn.firstChild.style.transform = ''; } };
  st.addEventListener('touchend', se); st.addEventListener('touchcancel', se);
  lk.addEventListener('touchstart', e => { const t = e.changedTouches[0]; if (lid == null) { lid = t.identifier; lx = t.clientX; ly = t.clientY; } e.preventDefault(); }, { passive:false });
  lk.addEventListener('touchmove', e => { for (const t of e.changedTouches) if (t.identifier === lid) { IN.lookDX += t.clientX - lx; IN.lookDY += t.clientY - ly; lx = t.clientX; ly = t.clientY; IN.lookT = performance.now() + 900; } e.preventDefault(); }, { passive:false });
  const le = e => { for (const t of e.changedTouches) if (t.identifier === lid) lid = null; }; lk.addEventListener('touchend', le); lk.addEventListener('touchcancel', le);
}
function tbtn(id, label, css, onDown, onUp) {
  const b = document.createElement('button'); b.className = 'tb'; b.id = id; b.innerHTML = label; b.style.cssText = css;
  b.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); IN.tbtn[id] = true; b.classList.add('on'); onDown && onDown(); }, { passive:false });
  const up = e => { e.preventDefault(); IN.tbtn[id] = false; b.classList.remove('on'); onUp && onUp(); };
  b.addEventListener('touchend', up, { passive:false }); b.addEventListener('touchcancel', up, { passive:false });
  $('touch').appendChild(b); return b;
}

/* ---------- sound: tiny synth (no files) ---------- */
let AC = null;
function audioInit() { if (AC) { if (AC.state === 'suspended') AC.resume(); return; } try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
addEventListener('pointerdown', audioInit); addEventListener('keydown', audioInit);
function beep(f, d, type, vol, f2) {
  if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(vol || .08, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d);
}
const SFX = {
  zap:() => beep(900, .18, 'sawtooth', .06, 200), hit:() => beep(300, .12, 'square', .07, 120), cash:() => { beep(988, .08, 'square', .06); setTimeout(() => beep(1318, .16, 'square', .06), 80); },
  siren:() => { beep(700, .3, 'triangle', .035, 1000); setTimeout(() => beep(1000, .3, 'triangle', .035, 700), 300); }, crash:() => beep(120, .25, 'sawtooth', .1, 40),
  door:() => beep(220, .08, 'square', .05), alarm:() => { for (let i = 0; i < 4; i++) setTimeout(() => beep(1200, .12, 'square', .05, 900), i * 180); }, busted:() => beep(400, .6, 'sawtooth', .08, 80), click:() => beep(600, .05, 'square', .04),
};
// gunshots: a burst of filtered noise (bigger guns: lower and longer; silenced: a quiet puff)
let NOISE = null;
function noiseShot(vol, dur, freq, q) {
  if (!AC) return; if (!NOISE) { NOISE = AC.createBuffer(1, AC.sampleRate * .6, AC.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = AC.currentTime, src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); src.buffer = NOISE; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(80, freq * .25), t + dur); f.Q.value = typeof q === 'number' && q < 50 ? q : .7;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); src.connect(f); f.connect(g); g.connect(AC.destination); if (q === 'echo' || q > 50) { const e = typeof echoBus === 'function' && echoBus(); if (e) g.connect(e); } src.start(t); src.stop(t + dur + .02);
}
SFX.gun = (G, dist) => { const fall = dist ? Math.max(.08, 1 - dist / 90) : 1; if (G.sil) { noiseShot(.12 * fall, .07, 2400, 2); return; }
  const big = G.dmg > 60 || G.pellets; noiseShot((big ? .5 : .32) * fall, big ? .38 : G.auto ? .12 : .2, big ? 1700 : 2600, 'echo'); beep(big ? 90 : 140, big ? .2 : .1, 'triangle', .12 * fall, 40); };
let SKIDT = 0; SFX.skid = () => { if (!AC || AC.currentTime < SKIDT) return; SKIDT = AC.currentTime + .09; noiseShot(.05, .12, 900, 6); };
SFX.reload = () => { beep(500, .04, 'square', .04); setTimeout(() => beep(320, .05, 'square', .05), 350); setTimeout(() => beep(700, .04, 'square', .05), 800); };
// an engine hum that follows your speed
const ENG = { o:null, g:null };
function engine(on, speed, rpm, gear, boost) {
  if (!AC) return; if (!ENG.o) { ENG.o = AC.createOscillator(); ENG.g = AC.createGain(); ENG.o.type = 'sawtooth'; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; ENG.o.connect(f); f.connect(ENG.g); ENG.g.connect(AC.destination); ENG.g.gain.value = 0; ENG.o.start(); }
  const f = rpm != null ? 38 + rpm * 95 + (typeof gear === 'number' ? gear * 7 : 0) : 45 + Math.abs(speed) * 4;
  ENG.g.gain.setTargetAtTime(on ? (boost ? .05 : .035) : 0, AC.currentTime, .08); ENG.o.frequency.setTargetAtTime(f, AC.currentTime, rpm != null && rpm < .3 ? .03 : .08);
}
