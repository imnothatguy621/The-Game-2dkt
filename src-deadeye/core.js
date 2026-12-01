'use strict';
/* ================= Deadeye Protocol · core: renderer, post, arena, collision, raycasts ================= */
const V3 = THREE.Vector3;
if (!THREE.Object3D.prototype.removeFromParent) THREE.Object3D.prototype.removeFromParent = function () { if (this.parent) this.parent.remove(this); return this; };
if (!THREE.Object3D.prototype.clear) THREE.Object3D.prototype.clear = function () { while (this.children.length) this.remove(this.children[0]); return this; };
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, k) => a + (b - a) * k;
const MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
const SET = (() => { const d = { sens:1, tsens:1, fov:90, q:MOBILE ? 1 : 2, vol:.8, invert:false, dyn:true, showFps:false }; try { return Object.assign(d, JSON.parse(localStorage.getItem('dp_set') || '{}')); } catch (e) { return d; } })();
const saveSet = () => { try { localStorage.setItem('dp_set', JSON.stringify(SET)); } catch (e) {} };

const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SET.q >= 2 ? 2 : SET.q === 1 ? 1.5 : 1));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = SET.q >= 1; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0a1022, .0105);
const camera = new THREE.PerspectiveCamera(SET.fov, 1, .05, 600);
scene.add(camera);
const vmScene = new THREE.Scene(), vmCam = new THREE.PerspectiveCamera(62, 1, .01, 10);
vmScene.add(new THREE.HemisphereLight(0xcfe0ff, 0x30203a, .9)); { const d = new THREE.DirectionalLight(0xffffff, 1.1); d.position.set(.5, 1, .4); vmScene.add(d); }

/* ---------- post-processing ---------- */
const POST = { on:false };
const GradeShader = {
  uniforms:{ tDiffuse:{ value:null }, uExp:{ value:.95 }, uVig:{ value:.34 }, uHurt:{ value:0 } },
  vertexShader:'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader:`uniform sampler2D tDiffuse; uniform float uExp, uVig, uHurt; varying vec2 vUv;
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; c = toSRGB(aces(c * uExp));
      float d = distance(vUv, vec2(.5)); c *= 1. - uVig * smoothstep(.35, .9, d);
      c = mix(c, vec3(.9, .1, .15), uHurt * smoothstep(.25, .8, d) * .65);
      gl_FragColor = vec4(c, 1.); }`,
};
function setupPost() {
  POST.on = false;
  if (SET.q < 1 || !THREE.EffectComposer) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95; return; }
  const w = innerWidth, h = innerHeight, gl2 = renderer.capabilities.isWebGL2;
  const half = gl2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  const o = { minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, format:THREE.RGBAFormat, type:half ? THREE.HalfFloatType : THREE.UnsignedByteType };
  const pr = renderer.getPixelRatio();
  let rt; if (gl2 && THREE.WebGLMultisampleRenderTarget) { rt = new THREE.WebGLMultisampleRenderTarget(w * pr, h * pr, o); rt.samples = SET.q >= 2 ? 4 : 2; } else rt = new THREE.WebGLRenderTarget(w * pr, h * pr, o);
  const comp = new THREE.EffectComposer(renderer, rt); comp.setPixelRatio(pr); comp.setSize(w, h);
  const rp = new THREE.RenderPass(scene, camera); comp.addPass(rp);
  const vp = new THREE.RenderPass(vmScene, vmCam); vp.clear = false; vp.clearDepth = true; comp.addPass(vp);
  const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(w * (SET.q >= 2 ? .75 : .5), h * (SET.q >= 2 ? .75 : .5)), .75, .55, half ? 1.0 : .82); comp.addPass(bloom);
  const grade = new THREE.ShaderPass(GradeShader); comp.addPass(grade);
  renderer.toneMapping = THREE.NoToneMapping;
  Object.assign(POST, { on:true, comp, rp, vp, bloom, grade });
}
function present() {
  if (POST.on) { POST.comp.render(); return; }
  renderer.autoClear = true; renderer.render(scene, camera);
  renderer.autoClear = false; renderer.clearDepth(); renderer.render(vmScene, vmCam); renderer.autoClear = true;
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); vmCam.aspect = w / h; vmCam.updateProjectionMatrix();
  if (POST.on) { POST.comp.setPixelRatio(renderer.getPixelRatio()); POST.comp.setSize(w, h); }
}
addEventListener('resize', resize);

/* ---------- lights & sky ---------- */
const HEMI = new THREE.HemisphereLight(0x8fa8ff, 0x1a1030, .55); scene.add(HEMI);
const MOON = new THREE.DirectionalLight(0xdfe6ff, 1.05); MOON.position.set(-30, 60, 25); MOON.castShadow = SET.q >= 1;
MOON.shadow.mapSize.set(SET.q >= 2 ? 2048 : 1024, SET.q >= 2 ? 2048 : 1024); Object.assign(MOON.shadow.camera, { left:-40, right:40, top:40, bottom:-40, near:5, far:140 }); MOON.shadow.bias = -.0005;
scene.add(MOON); scene.add(MOON.target);
{
  const g = new THREE.SphereGeometry(400, 32, 16), cols = [], top = new THREE.Color(0x03050f), mid = new THREE.Color(0x1a1450), hor = new THREE.Color(0x5a2a7a);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 400; const c = y < .12 ? hor.clone().lerp(mid, Math.max(0, y) / .12) : mid.clone().lerp(top, Math.min(1, (y - .12) * 2)); cols.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors:true, side:THREE.BackSide, fog:false })));
  // stars
  const sp = []; for (let i = 0; i < 900; i++) { const a = Math.random() * Math.PI * 2, e = rnd(.15, 1.4); sp.push(Math.cos(a) * Math.cos(e) * 380, Math.sin(e) * 380, Math.sin(a) * Math.cos(e) * 380); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color:0xffffff, size:1.6, sizeAttenuation:false, fog:false })));
  // distant city silhouette
  const city = new THREE.Group();
  const cm = new THREE.MeshBasicMaterial({ color:0x0b0d1e, fog:false });
  for (let i = 0; i < 70; i++) { const a = i / 70 * Math.PI * 2 + rnd(-.03, .03), r = rnd(150, 230), h = rnd(20, 95), w = rnd(12, 30); const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), cm); b.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r); b.lookAt(0, h / 2, 0); city.add(b);
    if (Math.random() < .6) { const s = new THREE.Mesh(new THREE.BoxGeometry(w * .8, .5, .2), new THREE.MeshBasicMaterial({ color:new THREE.Color().setHSL(rnd(.5, .95), 1, .55).multiplyScalar(2.2), fog:false })); s.position.set(0, rnd(-h / 3, h / 2.2), w / 2 + .1); b.add(s); } }
  scene.add(city);
}

/* ---------- textures ---------- */
function gridTex(base, line, accent, n) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .035})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  g.strokeStyle = line; g.lineWidth = 2; g.strokeRect(1, 1, 254, 254);
  g.strokeStyle = accent; g.lineWidth = 1; for (let i = 1; i < n; i++) { const p = i * 256 / n; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.moveTo(0, p); g.lineTo(256, p); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.encoding = THREE.sRGBEncoding; return t;
}
const TEX = { floor:gridTex('#1a1f2e', '#3a4566', '#262d44', 4), wall:gridTex('#d7dce8', '#aab3c8', '#c3cadb', 2), dark:gridTex('#2a3046', '#4a5578', '#363d58', 2), crate:gridTex('#e8a13a', '#a86a1a', '#d08a2a', 2) };
function worldMat(tex, size, color, rough) {
  const m = new THREE.MeshStandardMaterial({ map:tex, color:color || 0xffffff, roughness:rough == null ? .82 : rough, metalness:.05 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz; vN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;').replace('#include <map_fragment>', `
      vec3 an = abs(vN); vec2 tuv = an.y > .5 ? vW.xz : an.x > .5 ? vW.zy : vW.xy;
      vec4 texelColor = texture2D(map, tuv / ${size.toFixed(1)}); texelColor = mapTexelToLinear(texelColor); diffuseColor *= texelColor;`);
  };
  m.customProgramCacheKey = () => 'tri' + size;
  return m;
}
const MAT = { floor:worldMat(TEX.floor, 4, 0xffffff, .9), wall:worldMat(TEX.wall, 2, 0xffffff, .7), dark:worldMat(TEX.dark, 2, 0xffffff, .75), crate:worldMat(TEX.crate, 2, 0xffffff, .65) };

/* ---------- arena: solids are boxes and axis ramps ---------- */
const SOLIDS = [];       // {t:'box', x0,x1,y0,y1,z0,z1} | {t:'ramp', x0,x1,z0,z1, axis:'x'|'z', h0, h1, y0}
const PADS = [];         // jump pads {x,z,y,r,vx,vy,vz}
const NEON = [];
const ARENA = new THREE.Group(); scene.add(ARENA);
const NEON_COLS = [0x00e5ff, 0xff2bd6, 0xffd23f, 0x7cff6b];
function neonStrip(x, y, z, sx, sy, sz, col) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshBasicMaterial({ color:new THREE.Color(col).multiplyScalar(3.2) }));
  m.position.set(x, y, z); ARENA.add(m); NEON.push(m); return m;
}
function box(x0, x1, y0, y1, z0, z1, mat, opts) {
  opts = opts || {};
  const s = { t:'box', x0, x1, y0, y1, z0, z1, pen:opts.pen != null ? opts.pen : 1 }; SOLIDS.push(s);
  const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat || MAT.wall);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = true; m.receiveShadow = true; ARENA.add(m);
  if (opts.neon != null) { const c = opts.neon, w = .08;
    neonStrip((x0 + x1) / 2, y1 + .005, z0 + w / 2, x1 - x0, .06, w, c); neonStrip((x0 + x1) / 2, y1 + .005, z1 - w / 2, x1 - x0, .06, w, c);
    neonStrip(x0 + w / 2, y1 + .005, (z0 + z1) / 2, w, .06, z1 - z0, c); neonStrip(x1 - w / 2, y1 + .005, (z0 + z1) / 2, w, .06, z1 - z0, c); }
  s.mesh = m; return s;
}
function ramp(x0, x1, z0, z1, axis, h0, h1, mat, thick) {
  const s = { t:'ramp', x0, x1, z0, z1, axis, h0, h1, y0:0, thick:thick || 0 }; SOLIDS.push(s);
  // wedge geometry
  const g = new THREE.BufferGeometry(), hi = Math.max(h0, h1);
  const H = (x, z) => axis === 'x' ? lerp(h0, h1, (x - x0) / (x1 - x0)) : lerp(h0, h1, (z - z0) / (z1 - z0));
  const P = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [x, H(x, z), z]);
  const v = []; const tri = (a, b, c) => v.push(...a, ...b, ...c); const B = p => [p[0], thick ? p[1] - thick : 0, p[2]];
  tri(P[0], P[3], P[2]); tri(P[0], P[2], P[1]); if (thick) { tri(B(P[0]), B(P[2]), B(P[3])); tri(B(P[0]), B(P[1]), B(P[2])); }
  for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; tri(B(a), b, a); tri(B(a), B(b), b); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat || MAT.dark); m.castShadow = true; m.receiveShadow = true; ARENA.add(m);
  // rails
  const c = 0xff2bd6;
  if (axis === 'x') { for (const z of [z0 + .05, z1 - .05]) { const l = x1 - x0, a = Math.atan2(h1 - h0, l), len = Math.hypot(l, h1 - h0); const r = neonStrip((x0 + x1) / 2, (h0 + h1) / 2 + .03, z, len, .05, .06, c); r.rotation.z = a; } }
  else { for (const x of [x0 + .05, x1 - .05]) { const l = z1 - z0, a = Math.atan2(h1 - h0, l), len = Math.hypot(l, h1 - h0); const r = neonStrip(x, (h0 + h1) / 2 + .03, (z0 + z1) / 2, .06, .05, len, c); r.rotation.x = -a; } }
  s.mesh = m; s.hi = hi; return s;
}
function pad(x, z, y, vx, vy, vz) {
  PADS.push({ x, z, y, r:1.3, vx, vy, vz });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, .12, 28), new THREE.MeshStandardMaterial({ color:0x111522, roughness:.4, metalness:.6 })); ring.position.set(x, y + .06, z); ARENA.add(ring);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.05, 28), new THREE.MeshBasicMaterial({ color:new THREE.Color(0x7cff6b).multiplyScalar(3) })); glow.rotation.x = -Math.PI / 2; glow.position.set(x, y + .125, z); ARENA.add(glow); NEON.push(glow);
  const ar = new THREE.Mesh(new THREE.ConeGeometry(.4, .7, 3), new THREE.MeshBasicMaterial({ color:new THREE.Color(0x7cff6b).multiplyScalar(2.5), transparent:true, opacity:.8 })); ar.position.set(x, y + .9, z); ARENA.add(ar);
  PADS[PADS.length - 1].arrow = ar;
}
const M4 = (fx, fz) => [[1, 1], [-1, 1], [1, -1], [-1, -1]].filter(([a, b]) => (fx || a === 1) && (fz || b === 1));
function buildArena() {
  const S = 34;
  // floor
  const f = new THREE.Mesh(new THREE.PlaneGeometry(S * 2, S * 2), MAT.floor); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; ARENA.add(f);
  // outer walls
  box(-S - 1, S + 1, 0, 9, -S - 1, -S, MAT.dark, { neon:0x00e5ff, pen:0 }); box(-S - 1, S + 1, 0, 9, S, S + 1, MAT.dark, { neon:0x00e5ff, pen:0 });
  box(-S - 1, -S, 0, 9, -S, S, MAT.dark, { neon:0x00e5ff, pen:0 }); box(S, S + 1, 0, 9, -S, S, MAT.dark, { neon:0x00e5ff, pen:0 });
  // central tower with low cover on top
  box(-4, 4, 0, 6, -4, 4, MAT.wall, { neon:0xffd23f });
  box(-4, -3.6, 6, 7.1, -4, -1.2, MAT.dark); box(3.6, 4, 6, 7.1, 1.2, 4, MAT.dark); box(-1.2, 1.2, 6, 7.3, -.3, .3, MAT.dark);
  ramp(4, 14, -1.6, 1.6, 'x', 6, 0); ramp(-14, -4, -1.6, 1.6, 'x', 0, 6);
  // corner towers
  for (const [a, b] of M4(true, true)) {
    const x0 = a > 0 ? 18 : -28, x1 = a > 0 ? 28 : -18, z0 = b > 0 ? 18 : -28, z1 = b > 0 ? 28 : -18;
    box(x0, x1, 0, 9, z0, z1, MAT.wall, { neon:0x00e5ff });
    // parapets
    box(x0, x1, 9, 10.1, a * b > 0 ? (b > 0 ? z1 - .4 : z0) : (b > 0 ? z1 - .4 : z0), a * b > 0 ? (b > 0 ? z1 : z0 + .4) : (b > 0 ? z1 : z0 + .4), MAT.dark);
    box(a > 0 ? x1 - .4 : x0, a > 0 ? x1 : x0 + .4, 9, 10.1, z0, z1, MAT.dark);
    pad(a * 13.5, b * 13.5, 0, a * 3.4, 20.5, b * 3.4);
  }
  // side buildings (north/south and east/west)
  for (const s of [1, -1]) {
    box(-6, 6, 0, 4, s > 0 ? 20 : -28, s > 0 ? 28 : -20, MAT.wall, { neon:0xff2bd6 });
    ramp(-1.6, 1.6, s > 0 ? 12 : -20, s > 0 ? 20 : -12, 'z', s > 0 ? 0 : 4, s > 0 ? 4 : 0);
    box(s > 0 ? 20 : -28, s > 0 ? 28 : -20, 0, 4, -6, 6, MAT.wall, { neon:0xff2bd6 });
    ramp(s > 0 ? 12 : -20, s > 0 ? 20 : -12, -1.6, 1.6, 'x', s > 0 ? 0 : 4, s > 0 ? 4 : 0);
    // bridges up to the corner towers
    for (const t of [1, -1]) {
      ramp(t > 0 ? 6 : -18, t > 0 ? 18 : -6, s > 0 ? 22 : -25, s > 0 ? 25 : -22, 'x', t > 0 ? 4 : 9, t > 0 ? 9 : 4, null, .6);
      ramp(s > 0 ? 22 : -25, s > 0 ? 25 : -22, t > 0 ? 6 : -18, t > 0 ? 18 : -6, 'z', t > 0 ? 4 : 9, t > 0 ? 9 : 4, null, .6);
    }
    // jump pads onto the central tower
    pad(0, s * 8.2, 0, 0, 17.5, -s * 4.2);
  }
  // cover crates and walls
  for (const [a, b] of M4(true, true)) {
    box(a * 9 - 1, a * 9 + 1, 0, 1.6, b * 16 - 1, b * 16 + 1, MAT.crate, { pen:1 });
    box(a * 16 - 1, a * 16 + 1, 0, 1.6, b * 9 - 1, b * 9 + 1, MAT.crate, { pen:1 });
    box(a * 9 - .3, a * 9 + .3, 0, 2.4, b * 7 - 2, b * 7 + 2, MAT.dark, { neon:0xffd23f });
    box(a * 30 - 1.2, a * 30 + 1.2, 0, 2.2, b * 12 - 1.2, b * 12 + 1.2, MAT.crate);
    box(a * 12 - 1.2, a * 12 + 1.2, 0, 2.2, b * 30 - 1.2, b * 30 + 1.2, MAT.crate);
  }
  // floor neon lines
  for (const s of [1, -1]) { neonStrip(0, .01, s * 11, 18, .02, .1, 0x00e5ff); neonStrip(s * 11, .01, 0, .1, .02, 18, 0x00e5ff); }
}
buildArena();
const SPAWNS = [];
for (const [a, b] of M4(true, true)) { SPAWNS.push([a * 23, 9, b * 23], [a * 30, 0, b * 4], [a * 4, 0, b * 30], [a * 12, 0, b * 5]); }
SPAWNS.push([0, 6, 0], [0, 4, 24], [0, 4, -24], [24, 4, 0], [-24, 4, 0]);

/* ---------- collision queries ---------- */
function rampH(s, x, z) { return s.axis === 'x' ? lerp(s.h0, s.h1, clamp((x - s.x0) / (s.x1 - s.x0), 0, 1)) : lerp(s.h0, s.h1, clamp((z - s.z0) / (s.z1 - s.z0), 0, 1)); }
// highest walkable surface under (x,z) that is not above maxY
function floorAt(x, z, maxY, r) {
  let best = 0; r = r || 0;
  for (const s of SOLIDS) {
    if (x < s.x0 - r || x > s.x1 + r || z < s.z0 - r || z > s.z1 + r) continue;
    const top = s.t === 'box' ? s.y1 : rampH(s, clamp(x, s.x0, s.x1), clamp(z, s.z0, s.z1));
    if (s.t === 'box' && s.y0 > maxY) continue;
    if (s.thick && top - s.thick > maxY) continue;
    if (top <= maxY && top > best) best = top;
  }
  return best;
}
// push a cylinder (feet y, height hgt, radius r) out of walls; returns true if hit
function pushOut(p, hgt, r, step) {
  let hit = false;
  for (const s of SOLIDS) {
    if (p.x < s.x0 - r || p.x > s.x1 + r || p.z < s.z0 - r || p.z > s.z1 + r) continue;
    let top, bot = s.t === 'box' ? s.y0 : 0;
    if (s.t === 'box') top = s.y1; else { top = rampH(s, clamp(p.x, s.x0, s.x1), clamp(p.z, s.z0, s.z1)); if (s.thick) bot = top - s.thick; }
    if (top <= p.y + step || bot >= p.y + hgt) continue;
    // nearest exit along x or z
    const dx0 = p.x - (s.x0 - r), dx1 = (s.x1 + r) - p.x, dz0 = p.z - (s.z0 - r), dz1 = (s.z1 + r) - p.z;
    const m = Math.min(dx0, dx1, dz0, dz1);
    if (m === dx0) p.x = s.x0 - r; else if (m === dx1) p.x = s.x1 + r; else if (m === dz0) p.z = s.z0 - r; else p.z = s.z1 + r;
    hit = true; p._hitAxis = (m === dx0 || m === dx1) ? 'x' : 'z';
  }
  return hit;
}
function ceilingAt(x, z, fromY, r) {
  let best = 1e9;
  for (const s of SOLIDS) { if (x < s.x0 - r || x > s.x1 + r || z < s.z0 - r || z > s.z1 + r) continue; const y0 = s.t === 'box' ? s.y0 : s.thick ? rampH(s, clamp(x, s.x0, s.x1), clamp(z, s.z0, s.z1)) - s.thick : 0; if (y0 <= fromY) continue; best = Math.min(best, y0); }
  return best;
}

/* ---------- raycasts ---------- */
// returns sorted list of wall hits along the ray up to maxD: [{d, s, n}]
function rayWorld(o, dir, maxD, all) {
  const hits = [];
  for (const s of SOLIDS) {
    let tmin = 0, tmax = maxD, nAxis = -1, nSign = 0;
    const bx = [s.x0, s.x1], by = s.t === 'box' ? [s.y0, s.y1] : [s.thick ? Math.min(s.h0, s.h1) - s.thick : 0, Math.max(s.h0, s.h1)], bz = [s.z0, s.z1];
    const B = [bx, by, bz], O = [o.x, o.y, o.z], D = [dir.x, dir.y, dir.z];
    let ok = true;
    for (let a = 0; a < 3; a++) {
      if (Math.abs(D[a]) < 1e-9) { if (O[a] < B[a][0] || O[a] > B[a][1]) { ok = false; break; } continue; }
      let t1 = (B[a][0] - O[a]) / D[a], t2 = (B[a][1] - O[a]) / D[a], sg = -1;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; sg = 1; }
      if (t1 > tmin) { tmin = t1; nAxis = a; nSign = sg; }
      tmax = Math.min(tmax, t2); if (tmin > tmax) { ok = false; break; }
    }
    if (!ok) continue;
    if (s.t === 'ramp') {
      // march the wedge: find where the ray dips under the ramp surface inside the box span
      let found = -1; const steps = 24;
      for (let i = 0; i <= steps; i++) { const t = tmin + (tmax - tmin) * i / steps; const x = o.x + dir.x * t, y = o.y + dir.y * t, z = o.z + dir.z * t; const rh = rampH(s, x, z); if (y <= rh + .001 && (!s.thick || y >= rh - s.thick - .001)) { found = t; break; } }
      if (found < 0) continue;
      hits.push({ d:found, s, n:new V3(0, 1, 0) }); continue;
    }
    if (tmin <= 0) continue;
    const n = new V3(); n.setComponent(nAxis, nSign); hits.push({ d:tmin, s, n });
  }
  // floor plane
  if (dir.y < 0) { const t = -o.y / dir.y; if (t > 0 && t < maxD) hits.push({ d:t, s:{ pen:0, floor:true }, n:new V3(0, 1, 0) }); }
  hits.sort((a, b) => a.d - b.d);
  return all ? hits : hits[0] || null;
}
// ray vs vertical cylinder [y0,y1] at (cx,cz) radius r → distance or -1
function rayCyl(o, d, cx, cz, r, y0, y1, maxD) {
  const ox = o.x - cx, oz = o.z - cz, a = d.x * d.x + d.z * d.z;
  if (a < 1e-9) return -1;
  const b = 2 * (ox * d.x + oz * d.z), c = ox * ox + oz * oz - r * r, disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  const sq = Math.sqrt(disc); let t = (-b - sq) / (2 * a); if (t < 0) t = (-b + sq) / (2 * a);
  if (t < 0 || t > maxD) return -1;
  const y = o.y + d.y * t; return y >= y0 && y <= y1 ? t : -1;
}
function raySphere(o, d, c, r, maxD) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z, b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r, disc = b * b - cc;
  if (disc < 0) return -1; const t = -b - Math.sqrt(disc); return t >= 0 && t <= maxD ? t : -1;
}
function lineOfSight(a, b) { const d = new V3().subVectors(b, a), L = d.length(); d.divideScalar(L); const h = rayWorld(a, d, L); return !h || h.d >= L - .05; }

/* ---------- particles (sparks, KO cubes) ---------- */
const PART = { list:[], geo:new THREE.BoxGeometry(.12, .12, .12) };
const partMats = {};
function partMat(col) { if (!partMats[col]) partMats[col] = new THREE.MeshBasicMaterial({ color:new THREE.Color(col).multiplyScalar(2.6), transparent:true }); return partMats[col]; }
function burst(pos, col, n, speed, life, size) {
  for (let i = 0; i < n; i++) {
    if (PART.list.length > 400) PART.list.shift().m.removeFromParent();
    const m = new THREE.Mesh(PART.geo, partMat(col)); m.position.copy(pos); m.userData.s = size || 1; m.scale.setScalar(size || 1); scene.add(m);
    const v = new V3(rnd(-1, 1), rnd(-.2, 1.2), rnd(-1, 1)).normalize().multiplyScalar(speed * rnd(.4, 1));
    PART.list.push({ m, v, t:0, life:life * rnd(.6, 1.1), spin:new V3(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)) });
  }
}
function partTick(dt) {
  for (let i = PART.list.length - 1; i >= 0; i--) {
    const p = PART.list[i]; p.t += dt; p.v.y -= 14 * dt; p.m.position.addScaledVector(p.v, dt);
    if (p.m.position.y < .06) { p.m.position.y = .06; p.v.y *= -.3; p.v.x *= .7; p.v.z *= .7; }
    p.m.rotation.x += p.spin.x * dt; p.m.rotation.y += p.spin.y * dt;
    const k = 1 - p.t / p.life; p.m.scale.setScalar(Math.max(.01, k) * (p.m.userData.s || 1));
    if (p.t > p.life) { p.m.removeFromParent(); PART.list.splice(i, 1); }
  }
}
/* tracers */
const TRACERS = [];
function tracer(a, b, col, w) {
  const g = new THREE.BufferGeometry().setFromPoints([a, b]);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color:new THREE.Color(col || 0xfff2a8).multiplyScalar(3), transparent:true, opacity:1 }));
  scene.add(l); TRACERS.push({ l, t:0, life:w || .22 });
}
function tracerTick(dt) { for (let i = TRACERS.length - 1; i >= 0; i--) { const t = TRACERS[i]; t.t += dt; t.l.material.opacity = 1 - t.t / t.life; if (t.t > t.life) { t.l.removeFromParent(); t.l.geometry.dispose(); TRACERS.splice(i, 1); } } }

/* ---------- audio ---------- */
const AU = { ctx:null };
function audioInit() { if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; } try { AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); AU.out = AU.ctx.createGain(); AU.out.gain.value = SET.vol; AU.out.connect(AU.ctx.destination); const len = AU.ctx.sampleRate; AU.noise = AU.ctx.createBuffer(1, len, AU.ctx.sampleRate); const d = AU.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; } catch (e) {} }
function sfx(kind, vol, pan) {
  const c = AU.ctx; if (!c) return; const t = c.currentTime; vol = (vol == null ? 1 : vol);
  const out = c.createGain(); out.gain.value = vol; let dest = out;
  if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); out.connect(p); p.connect(AU.out); } else out.connect(AU.out);
  const noise = (dur, f, q, g0) => { const s = c.createBufferSource(); s.buffer = AU.noise; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const g = c.createGain(); g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(bp); bp.connect(g); g.connect(dest); s.start(t); s.stop(t + dur); };
  const tone = (f0, f1, dur, g0, type) => { const o = c.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = c.createGain(); g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur); };
  if (kind === 'sniper') { noise(.45, 900, .5, .9); tone(140, 40, .35, .8); noise(.08, 3200, 1, .6); }
  else if (kind === 'dmr') { noise(.25, 1300, .6, .7); tone(180, 60, .2, .5); }
  else if (kind === 'pistol') { noise(.15, 1800, .8, .6); tone(260, 90, .12, .35); }
  else if (kind === 'cannon') { noise(.8, 400, .4, 1); tone(70, 25, .7, 1); }
  else if (kind === 'tesla') { tone(1800, 300, .35, .35, 'sawtooth'); noise(.3, 4000, 2, .4); }
  else if (kind === 'bow') { tone(420, 180, .18, .3, 'triangle'); noise(.12, 2500, 3, .25); }
  else if (kind === 'knife') { noise(.12, 5000, 2, .4); }
  else if (kind === 'bolt') { tone(900, 700, .04, .25, 'square'); setTimeout(() => sfx('click', vol * .8), 180); }
  else if (kind === 'click') tone(1400, 1100, .03, .2, 'square');
  else if (kind === 'hit') tone(1500, 1500, .06, .25, 'sine');
  else if (kind === 'head') { tone(2200, 2200, .07, .3); setTimeout(() => sfx('hit', vol * .6), 60); }
  else if (kind === 'ko') { tone(660, 990, .18, .3, 'triangle'); setTimeout(() => tone(990, 1320, .2, .3, 'triangle'), 90); }
  else if (kind === 'pad') { tone(200, 900, .35, .35, 'sine'); noise(.3, 1200, .7, .25); }
  else if (kind === 'step') noise(.05, 600, 1.2, .12);
  else if (kind === 'land') noise(.1, 300, 1, .3);
  else if (kind === 'slide') noise(.5, 900, .4, .2);
  else if (kind === 'hurt') tone(220, 120, .2, .35, 'sawtooth');
  else if (kind === 'whiz') noise(.15, 3000, 4, .2);
}
