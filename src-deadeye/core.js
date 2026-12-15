'use strict';
/* ================= Deadeye Protocol · core: renderer, post, arena, collision, raycasts ================= */
const V3 = THREE.Vector3;
if (!THREE.Object3D.prototype.removeFromParent) THREE.Object3D.prototype.removeFromParent = function () { if (this.parent) this.parent.remove(this); return this; };
if (!THREE.Object3D.prototype.clear) THREE.Object3D.prototype.clear = function () { while (this.children.length) this.remove(this.children[0]); return this; };
const $ = id => document.getElementById(id);
// free the GPU buffers of a removed object (gun-pack geometry is shared and kept)
const disposeTree = o => o && o.traverse(m => { if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, k) => a + (b - a) * k;
const MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
const SET = (() => { const d = { sens:1, tsens:1, fov:90, q:MOBILE ? 1 : 2, vol:.8, invert:false, dyn:true, showFps:false, botSkill:1, map:'random' }; try { return Object.assign(d, JSON.parse(localStorage.getItem('dp_set') || '{}')); } catch (e) { return d; } })();
if (window.KR_LITE) SET.q = 0;   // older iPad that ran out of memory: lightest graphics
// graphics v3 defaults: sun shadows and the effects chain on unless the player picked Fast (tablets fall back automatically if slow)
if (SET.botV !== 2) { SET.botV = 2; SET.botSkill = 4; }   // new default: bots that match your skill
if (SET.gfxV !== 5) { SET.gfxV = 5; SET.shadows = SET.q >= 1; SET.fx = 'auto'; }   // v5: shader effects decide for themselves based on the device
if (SET.shadows == null) SET.shadows = SET.q >= 1;
if (SET.post == null) SET.post = false;
const saveSet = () => { try { localStorage.setItem('dp_set', JSON.stringify(SET)); } catch (e) {} };
if (window.KR_LITE) { SET.shadows = false; SET.post = false; }

const canvas = $('c');
if (!(() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })()) { __bootShow('This device or browser has 3D graphics (WebGL) turned off, so the game can\'t start.<br><small>On iPad: Settings → Safari → Advanced → Feature Flags, or try another browser.</small>'); throw new Error('no webgl'); }
if (THREE.InstancedMesh && !THREE.InstancedMesh.__colFix) { THREE.InstancedMesh.__colFix = 1; THREE.InstancedMesh.prototype.setColorAt = function (i, c) { const n = this.instanceMatrix.count; if (this.instanceColor === null || this.instanceColor.count < n) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); if (this.instanceColor) a.array.set(this.instanceColor.array); this.instanceColor = a; } c.toArray(this.instanceColor.array, i * 3); }; }   // three r128 sized the colour list by the CURRENT count (0 for pools), which overflowed on Safari
const renderer = new THREE.WebGLRenderer({ canvas, antialias:SET.q >= 1, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SET.q >= 2 ? 2 : SET.q === 1 ? 1.75 : 1));
renderer.outputEncoding = THREE.sRGBEncoding;
// iPads drop the 3D context when memory runs low: say so and offer a reload instead of a frozen screen
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:rgba(5,8,14,.85);color:#fff;font:600 17px system-ui;text-align:center;padding:20px'; d.innerHTML = 'The graphics stopped (the device ran low on memory).<br><small style="opacity:.7">Tip: Settings → Graphics → Fastest uses less memory.</small><br><br><button onclick="location.reload()" style="font:inherit;padding:12px 22px;border-radius:12px;border:0;background:#2f7cf6;color:#fff">Reload</button>'; document.body.appendChild(d); }, false);
renderer.shadowMap.enabled = SET.shadows; renderer.shadowMap.type = SET.q >= 1 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;   // soft edges, no jaggies
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc9dcef, 70, 220);
const camera = new THREE.PerspectiveCamera(60, 1, .1, 600);   // near .1: much better depth precision far away (no flickering surfaces)
// the FOV setting is horizontal (like most shooters): turn it into three.js's vertical FOV for this screen shape,
// so wide screens are not stretched like a fish-eye lens
// pointer lock: Safari and Chrome may refuse (no focus / no click yet); that is fine, the next click tries again
function lockPointer() { try { const r = canvas.requestPointerLock && canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
function vfov(h) { const a = Math.max(.5, camera.aspect || 1.6); return clamp(2 * Math.atan(Math.tan(h * Math.PI / 360) / a) * 180 / Math.PI, 40, 78); }
scene.add(camera);
const vmScene = new THREE.Scene(), vmCam = new THREE.PerspectiveCamera(62, 1, .01, 10);
// gun lighting: soft fill, a strong key from the upper right and a cool rim from behind so edges pop
vmScene.add(new THREE.HemisphereLight(0xeaf2ff, 0x4a4540, .55)); { const d = new THREE.DirectionalLight(0xfff4e6, 1.5); d.position.set(.6, 1, .5); vmScene.add(d); const r = new THREE.DirectionalLight(0x9cc8ff, .9); r.position.set(-.8, .4, -1); vmScene.add(r); }

/* ---------- "shader" look: smooth glow, crisp sharpening, filmic colour grade ----------
   Turns itself on for capable devices and off for weak ones (Settings → Shader effects: Auto / On / Off).
   scene → anti-aliased HDR target → two-level soft glow → final pass (sharpen, filmic tone curve, vibrance,
   cool shadows / warm highlights, vignette) → the gun is drawn on top. No noisy effects, so nothing grainy. */
const POST = { on:false, auto:true, tier:null, offT:0, flips:0 };
const _sunP = new THREE.Vector3(), _camF = new THREE.Vector3();
const FSQ = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); return g; })();
const FSV = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const postMat = (frag, uni) => new THREE.ShaderMaterial({ uniforms:uni, vertexShader:FSV, fragmentShader:frag, depthTest:false, depthWrite:false, toneMapped:false });
const BrightFrag = `uniform sampler2D tSrc; uniform vec2 px; uniform float thr; varying vec2 vUv;
  void main(){ vec3 c = vec3(0.); c += texture2D(tSrc, vUv + vec2(-px.x, -px.y)).rgb; c += texture2D(tSrc, vUv + vec2(px.x, -px.y)).rgb; c += texture2D(tSrc, vUv + vec2(-px.x, px.y)).rgb; c += texture2D(tSrc, vUv + vec2(px.x, px.y)).rgb; c *= .25;
    float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(thr, thr + .5, l), 1.); }`;
const BlurFrag = `uniform sampler2D tSrc; uniform vec2 dir; varying vec2 vUv;
  void main(){ vec3 c = texture2D(tSrc, vUv).rgb * .2270; c += (texture2D(tSrc, vUv + dir * 1.3846).rgb + texture2D(tSrc, vUv - dir * 1.3846).rgb) * .3162; c += (texture2D(tSrc, vUv + dir * 3.2308).rgb + texture2D(tSrc, vUv - dir * 3.2308).rgb) * .0703; gl_FragColor = vec4(c, 1.); }`;
const FinalFrag = `uniform sampler2D tCol, tG1, tG2, tRay, tAO; uniform float uAO; uniform vec2 px; uniform float uExp, uVig, uSat, uGlow, uSharp, uTime, uRay; uniform vec3 uSunCol;
  varying vec2 vUv;
  vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
  vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
  float luma(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
  void main(){
    vec3 c = texture2D(tCol, vUv).rgb;
    // crisp: a light unsharp mask brings back edge detail
    vec3 nb = texture2D(tCol, vUv + vec2(px.x, 0.)).rgb + texture2D(tCol, vUv - vec2(px.x, 0.)).rgb + texture2D(tCol, vUv + vec2(0., px.y)).rgb + texture2D(tCol, vUv - vec2(0., px.y)).rgb;
    c = max(c + (c - nb * .25) * uSharp, vec3(0.));
    c *= mix(1., texture2D(tAO, vUv).r, uAO);
    // soft glow from bright things (sun, muzzle flashes, neon, pickups)
    c += (texture2D(tG1, vUv).rgb * .6 + texture2D(tG2, vUv).rgb * .8) * uGlow;
    c += texture2D(tRay, vUv).rgb * uSunCol * uRay;   // sun shafts
    c = aces(c * uExp);
    float l = luma(c);
    // vibrance: lifts dull colours more than already-bright ones
    float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    c = mix(vec3(l), c, 1. + (uSat - 1.) * (1. - sat));
    // gentle filmic contrast in the mid-tones only, cool shadows and warm highlights
    c = mix(c, c * c * (3. - 2. * c), .18 * smoothstep(.1, .5, l) * (1. - smoothstep(.75, 1., l)));
    c += vec3(-.012, .0, .018) * (1. - smoothstep(0., .45, l)) + vec3(.018, .008, -.012) * smoothstep(.55, 1., l);
    c = toSRGB(clamp(c, 0., 1.));
    float d = distance(vUv, vec2(.5)); c *= 1. - uVig * smoothstep(.45, 1., d);
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uTime) * 43758.5453) - .5) / 255.;   // invisible dither: no colour banding in the sky
    gl_FragColor = vec4(c, 1.);
  }`;
// ambient occlusion: corners, the bottom of walls and the gaps between blocks get soft shade (reads the depth buffer at quarter size)
const AOFrag = `uniform sampler2D tDep; uniform vec2 px; uniform float cn, cf, ty, asp; varying vec2 vUv;
  vec3 vp(vec2 uv){ float d = texture2D(tDep, uv).x; float z = (cn * cf) / (cf - d * (cf - cn)); return vec3((uv * 2. - 1.) * vec2(ty * asp, ty) * z, -z); }
  void main(){
    vec3 P = vp(vUv); float z = -P.z; if (z > 80.) { gl_FragColor = vec4(1.); return; }
    vec3 N = -normalize(cross(vp(vUv + vec2(px.x, 0.)) - P, vp(vUv + vec2(0., px.y)) - P));
    float R = .9, rUV = R / (z * ty) * .5, occ = 0.;
    float ang = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2832;
    for (int i = 0; i < 10; i++) {
      float k = (float(i) + .5) / 10., a = ang + float(i) * 2.3999;
      vec3 S = vp(vUv + vec2(cos(a), sin(a) * asp) * rUV * k);
      vec3 v = S - P; float vv = dot(v, v);
      occ += max(0., dot(v, N) - .02 * z) / (vv + .02) * (1. - smoothstep(R * R * .6, R * R * 1.6, vv));
    }
    float ao = 1. - occ / 10. * .9;
    gl_FragColor = vec4(vec3(clamp(ao, 0., 1.)), 1.);
  }`;
// god rays: light shafts streaming from the sun past buildings, like the big block-game shader packs
const RayFrag = `uniform sampler2D tCol; uniform vec2 sun; uniform float vis, aspect; varying vec2 vUv;
  void main(){
    vec2 dl = (vUv - sun) * (.92 / 32.); vec2 uv = vUv; float ill = 1.; vec3 acc = vec3(0.);
    for (int i = 0; i < 32; i++) {
      uv -= dl; vec3 s = texture2D(tCol, clamp(uv, vec2(.001), vec2(.999))).rgb;
      vec2 dd = (uv - sun) * vec2(aspect, 1.); float near = 1. - smoothstep(.0, .55, length(dd));   // only the sky right around the sun lights the shafts
      acc += s * max(0., dot(s, vec3(.3333)) - .62) * near * ill; ill *= .965;
    }
    gl_FragColor = vec4(acc * (vis / 32.), 1.);
  }`;
// how strong is this device's graphics chip? 'high' runs the effects, 'low' doesn't
function gpuTier() {
  if (POST.tier) return POST.tier;
  if (window.KR_LITE) return POST.tier = 'low';
  { const q = /[?&]tier=(low|mid|high)/.exec(location.search); if (q) return POST.tier = q[1]; }   // for testing on any device
  const gl = renderer.getContext(); let name = '';
  try { const ext = gl.getExtension('WEBGL_debug_renderer_info'); name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch (e) {}
  const n = name.toLowerCase(), cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
  let t = 'high';
  if (!renderer.capabilities.isWebGL2) t = 'low';
  else if (/swiftshader|llvmpipe|software|basic render/.test(n)) t = 'low';
  else if (/mali-(4|t[6-8])|adreno \(tm\) [2-5]\d\d|powervr|intel\(r\) (hd|uhd) graphics (4|5|6)\d\d\b|intel hd/.test(n)) t = 'low';
  else if (cores < 4 || mem < 3) t = 'low';
  POST.tier = t; POST.gpu = name; return t;
}
function fxWanted() { const f = SET.fx || 'auto'; return SET.q >= 1 && (f === 'on' || (f === 'auto' && gpuTier() === 'high' && POST.auto)); }
function setupPost() {
  if (POST.rt) { for (const k of ['rt', 'g1a', 'g1b', 'g2a', 'g2b', 'ra', 'rb', 'aoA', 'aoB']) if (POST[k]) POST[k].dispose(); POST.rt = null; }
  POST.on = fxWanted();
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  if (!POST.on) return;
  const gl2 = renderer.capabilities.isWebGL2;
  const half = gl2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  const type = half ? THREE.HalfFloatType : THREE.UnsignedByteType, lin = { minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, type, depthBuffer:false };
  // multisampled (anti-aliased) scene target where supported, so edges stay smooth with no blur
  const rt = gl2 && THREE.WebGLMultisampleRenderTarget ? new THREE.WebGLMultisampleRenderTarget(4, 4, { minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, type, depthBuffer:true }) : new THREE.WebGLRenderTarget(4, 4, { minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, type, depthBuffer:true });
  if (rt.samples !== undefined) rt.samples = 4;
  // 24-bit depth (three.js would use 16-bit here, which makes far surfaces flicker and stripe)
  rt.depthTexture = new THREE.DepthTexture(4, 4); rt.depthTexture.type = THREE.UnsignedIntType;
  const g1a = new THREE.WebGLRenderTarget(4, 4, lin), g1b = g1a.clone(), g2a = g1a.clone(), g2b = g1a.clone(), ra = g1a.clone(), rb = g1a.clone();
  const aoA = g1a.clone(), aoB = g1a.clone(), aoM = postMat(AOFrag, { tDep:{ value:rt.depthTexture }, px:{ value:new THREE.Vector2() }, cn:{ value:camera.near }, cf:{ value:camera.far }, ty:{ value:1 }, asp:{ value:1 } });
  const rays = postMat(RayFrag, { tCol:{ value:rt.texture }, sun:{ value:new THREE.Vector2(.5, .8) }, vis:{ value:0 }, aspect:{ value:1 } });
  const bright = postMat(BrightFrag, { tSrc:{ value:rt.texture }, px:{ value:new THREE.Vector2() }, thr:{ value:half ? 1.15 : .97 } });
  const blur = postMat(BlurFrag, { tSrc:{ value:null }, dir:{ value:new THREE.Vector2() } });
  const copy = postMat(`uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tSrc, vUv); }`, { tSrc:{ value:null } });
  const fin = postMat(FinalFrag, { tCol:{ value:rt.texture }, tG1:{ value:g1a.texture }, tG2:{ value:g2a.texture }, tRay:{ value:ra.texture }, tAO:{ value:aoA.texture }, uAO:{ value:0 }, uRay:{ value:2.2 }, uSunCol:{ value:new THREE.Color(1, .86, .62) }, px:{ value:new THREE.Vector2() },
    uExp:{ value:.9 }, uVig:{ value:.26 }, uSat:{ value:1.3 }, uGlow:{ value:.34 }, uSharp:{ value:.15 }, uTime:{ value:0 } });
  const quad = new THREE.Mesh(FSQ, fin); quad.frustumCulled = false; const pScene = new THREE.Scene(); pScene.add(quad); const pCam = new THREE.Camera();
  Object.assign(POST, { rt, g1a, g1b, g2a, g2b, ra, rb, aoA, aoB, aoM, rays, bright, blur, copy, fin, quad, pScene, pCam, half });
  postSize();
}
function postSize() {
  if (!POST.on || !POST.rt) return;
  const pr = renderer.getPixelRatio(), w = Math.max(4, Math.round(innerWidth * pr)), h = Math.max(4, Math.round(innerHeight * pr));
  POST.rt.setSize(w, h);
  const w1 = Math.max(4, w >> 2), h1 = Math.max(4, h >> 2), w2 = Math.max(4, w >> 3), h2 = Math.max(4, h >> 3);
  POST.g1a.setSize(w1, h1); POST.g1b.setSize(w1, h1); POST.g2a.setSize(w2, h2); POST.g2b.setSize(w2, h2); POST.ra.setSize(w1, h1); POST.rb.setSize(w1, h1); POST.aoA.setSize(w1, h1); POST.aoB.setSize(w1, h1); POST.aoM.uniforms.px.value.set(1 / w1, 1 / h1); POST.rays.uniforms.aspect.value = w / h;
  POST.fin.uniforms.px.value.set(1 / w, 1 / h); POST.bright.uniforms.px.value.set(1 / w, 1 / h);
  POST.p1 = [1 / w1, 1 / h1]; POST.p2 = [1 / w2, 1 / h2];
}
function postPass(mat, target) { POST.quad.material = mat; renderer.setRenderTarget(target); renderer.render(POST.pScene, POST.pCam); }
function blurPair(a, b, p) { const B = POST.blur.uniforms; B.tSrc.value = a.texture; B.dir.value.set(p[0], 0); postPass(POST.blur, b); B.tSrc.value = b.texture; B.dir.value.set(0, p[1]); postPass(POST.blur, a); }
function present() {
  if (POST.on && POST.rt) {
    renderer.toneMapping = THREE.NoToneMapping;
    if (typeof waterReflect === 'function') waterReflect();   // mirror image for the water
    renderer.setRenderTarget(POST.rt); renderer.clear(); renderer.render(scene, camera);
    postPass(POST.bright, POST.g1a); blurPair(POST.g1a, POST.g1b, POST.p1);
    if (POST.fin.uniforms.uAO.value > 0) { const U = POST.aoM.uniforms; U.cn.value = camera.near; U.cf.value = camera.far; U.ty.value = Math.tan(camera.fov * Math.PI / 360); U.asp.value = camera.aspect; postPass(POST.aoM, POST.aoA); blurPair(POST.aoA, POST.aoB, POST.p1); }
    POST.copy.uniforms.tSrc.value = POST.g1a.texture; postPass(POST.copy, POST.g2a); blurPair(POST.g2a, POST.g2b, POST.p2); blurPair(POST.g2a, POST.g2b, POST.p2);
    // sun shafts: where is the sun on screen, and is it in front of us?
    const sd = MOON.userData.dir || [-30, 60, 25]; _sunP.set(sd[0], sd[1], sd[2]).normalize();
    camera.getWorldDirection(_camF); const facing = _camF.dot(_sunP);
    _sunP.multiplyScalar(400).add(camera.position).project(camera);
    const sx = _sunP.x * .5 + .5, sy = _sunP.y * .5 + .5, edge = Math.max(Math.abs(_sunP.x), Math.abs(_sunP.y));
    const vis = facing > .05 ? Math.min(1, facing * 2) * (1 - Math.min(1, Math.max(0, edge - 1) / .8)) : 0;
    POST.rays.uniforms.sun.value.set(sx, sy); POST.rays.uniforms.vis.value = vis;
    if (vis > .01) { postPass(POST.rays, POST.ra); blurPair(POST.ra, POST.rb, POST.p1); }
    POST.fin.uniforms.uRay.value = vis > .01 ? 4 : 0; POST.fin.uniforms.uSunCol.value.copy(MOON.color);
    POST.fin.uniforms.uTime.value = (POST.fin.uniforms.uTime.value + 1.618) % 100;
    postPass(POST.fin, null);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.autoClear = false; renderer.clearDepth(); renderer.render(vmScene, vmCam); renderer.autoClear = true;
    return;
  }
  if (typeof waterReflect === 'function') waterReflect();
  renderer.autoClear = true; renderer.render(scene, camera);
  renderer.autoClear = false; renderer.clearDepth(); renderer.render(vmScene, vmCam); renderer.autoClear = true;
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = vfov(SET.fov); camera.updateProjectionMatrix(); vmCam.aspect = w / h; vmCam.updateProjectionMatrix();
  postSize();
}
addEventListener('resize', resize);

/* ---------- lights & sky ---------- */
const HEMI = new THREE.HemisphereLight(0xdce9fb, 0x6f6656, .62); scene.add(HEMI);
const MOON = new THREE.DirectionalLight(0xfff1dc, .95); MOON.position.set(-30, 60, 25); MOON.castShadow = SET.shadows;
MOON.shadow.mapSize.set(SET.q >= 1 ? 2048 : 1024, SET.q >= 1 ? 2048 : 1024); Object.assign(MOON.shadow.camera, { left:-28, right:28, top:28, bottom:-28, near:5, far:160 }); MOON.shadow.bias = -.0006; MOON.shadow.normalBias = .03; MOON.shadow.radius = 3;
scene.add(MOON); scene.add(MOON.target);
{
  // plain daytime sky
  const g = new THREE.SphereGeometry(400, 24, 12), cols = [], top = new THREE.Color(0x3f7fd0), hor = new THREE.Color(0xd8e9f8);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) { const y = Math.max(0, pos.getY(i) / 400); const c = hor.clone().lerp(top, Math.min(1, Math.pow(y, .6))); cols.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  window.SKY = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors:true, side:THREE.BackSide, fog:false })); scene.add(SKY);
}
// soft clouds and a sun glow (all sprites, drawn without fog)
const SKYD = (() => {
  const g = new THREE.Group(); scene.add(g);
  const puff = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const c = cv.getContext('2d'); for (let i = 0; i < 9; i++) { const x = 20 + Math.random() * 88, y = 26 + Math.random() * 16, r = 14 + Math.random() * 14; const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 64); } return new THREE.CanvasTexture(cv); })();
  const glow = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'); const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(.18, 'rgba(255,245,210,.9)'); gr.addColorStop(1, 'rgba(255,230,180,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
  const cm = new THREE.SpriteMaterial({ map:puff, fog:false, transparent:true, depthWrite:false, opacity:.85 });
  for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(cm); const a = i / 16 * Math.PI * 2 + Math.random() * .3, r = 230 + Math.random() * 90; s.position.set(Math.cos(a) * r, 70 + Math.random() * 70, Math.sin(a) * r); s.scale.set(140 + Math.random() * 90, 50 + Math.random() * 25, 1); g.add(s); }
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map:glow, fog:false, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending })); sun.scale.setScalar(110); g.add(sun);
  return { g, cm, sun, set(dir, col, cloud) { const d = new V3(dir[0], dir[1], dir[2]).normalize(); sun.position.copy(d.multiplyScalar(330)); sun.material.color.set(col); cm.color.set(cloud == null ? 0xffffff : cloud); cm.opacity = cloud === 0 ? 0 : .85; } };
})();
function skyColors(top, hor) {
  const g = SKY.geometry, pos = g.attributes.position, col = g.attributes.color, T = new THREE.Color(top), H = new THREE.Color(hor);
  for (let i = 0; i < pos.count; i++) { const y = Math.max(0, pos.getY(i) / 400); const c = H.clone().lerp(T, Math.min(1, Math.pow(y, .6))); col.setXYZ(i, c.r, c.g, c.b); }
  col.needsUpdate = true;
}

/* ---------- materials: clean colour blocks, soft ground occlusion, no noisy textures ---------- */
function panelTex(base, line, n) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = line; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 253);
  if (n > 1) { g.lineWidth = 1.5; for (let i = 1; i < n; i++) { const p = i * 256 / n; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.moveTo(0, p); g.lineTo(256, p); g.stroke(); } }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.encoding = THREE.sRGBEncoding; t._base = base; return t;
}
// real surface textures (CC0, Poly Haven) stored as grey detail + normal maps, tinted per map like Roblox materials
const TEXLIB = { base:'/models/deadeye/tex/', size:{ concrete:4, plaster:3, tiles:3, planks:2.6, grass:3, sand:3, snow:4, metal:2, brick:2.6, cobble:2.6, stone:3, marble:3, carpet:2.2, asphalt:4, rock:4, dirt:3, granite:3, rubber:3 }, cache:{} };
const TEXL = new THREE.TextureLoader();
const NOTEX = SET.q < 1;   // real surfaces on Balanced and Best (gentle, so they don't look noisy); flat colours on Fast
// real surfaces are never pure white: cap how bright a flat colour can be so strong sunlight reads as light, not glare
function capAlbedo(c) { const l = .2126 * c.r + .7152 * c.g + .0722 * c.b; if (l > .5) c.multiplyScalar(.5 / l + (1 - .5 / l) * .25); return c; }
// procedural surface detail (no downloads): tiled floors with grooves and per-tile tint, panel seams on walls,
// and soft large-scale variation so big surfaces never look like one flat colour
const PROC_DETAIL = `
      { float h1 = fract(sin(dot(floor(vW.xz / 2.), vec2(127.1, 311.7))) * 43758.5453) * .35;
        float nz = .5;
        if (an.y >= .5) {
          vec2 gq = abs(fract(vW.xz / 2.) - .5); float groove = smoothstep(.475, .492, max(gq.x, gq.y));
          vec2 g8 = abs(fract(vW.xz / 8.) - .5); float big = smoothstep(.494, .499, max(g8.x, g8.y));
          float fd = 1. - smoothstep(12., 38., length(vW - cameraPosition)); diffuseColor.rgb *= (1. - (.1 * groove + .06 * big) * fd - .04 * big) * (.955 + .09 * h1) * (.97 + .06 * nz);
        } else {
          vec2 wq = vec2(an.x > .5 ? vW.z : vW.x, vW.y); vec2 sq = abs(fract(wq / vec2(3., 1.5)) - .5);
          float seam = max(smoothstep(.488, .497, sq.x), smoothstep(.482, .495, sq.y));
          diffuseColor.rgb *= (1. - .08 * seam * (1. - smoothstep(14., 40., length(vW - cameraPosition)))) * (.97 + .06 * nz);
        } }`;   // image textures switched off (they were slow to load and looked noisy)
function texLib(name, nrm) {
  const k = name + (nrm ? '_n' : ''); if (TEXLIB.cache[k]) return TEXLIB.cache[k];
  const t = TEXL.load(TEXLIB.base + k + '.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(SET.q >= 2 ? 8 : 4, renderer.capabilities.getMaxAnisotropy());
  t.encoding = nrm ? THREE.LinearEncoding : THREE.sRGBEncoding; TEXLIB.cache[k] = t; return t;
}
// world-space (triplanar) texturing, normal maps, a large-scale variation that hides tiling,
// and a soft darkening where walls meet the ground. tex can be a canvas texture or a TEXLIB name
function worldMat(tex, size, color, rough, metal, nScale) {
  const lib = typeof tex === 'string' ? tex : null, useN = !NOTEX && !!lib && SET.q >= 1;
  let flat = false;
  if (NOTEX) { if (!lib) size = 4; if (tex && tex._base && (color == null || color === 0xffffff)) { color = tex._base; tex.dispose(); flat = true; } tex = null; }   // clean flat colours: no image textures to download
  else if (lib) { size = size && size > 1 ? size : TEXLIB.size[lib] || 3; tex = texLib(lib); }
  const C = SET.q >= 1 ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
  const o = { color:color == null ? 0xffffff : color }; if (tex) o.map = tex; if (SET.q >= 1) { o.roughness = rough == null ? .85 : rough; o.metalness = metal || 0; o.envMapIntensity = .55; }
  const m = new C(o); if (lib || flat) m.color.convertSRGBToLinear(); if (NOTEX && lib) m.color.multiplyScalar(.82);   // flat colours read brighter than textured ones
  if (NOTEX) capAlbedo(m.color);   // texture-tinted colours are picked in sRGB
  const U = { triS:{ value:size || 1 }, nrmMap:{ value:useN ? texLib(lib, true) : null }, nrmK:{ value:nScale == null ? 1 : nScale }, detK:{ value:lib ? 1.28 : 1 } };
  m.userData.tri = U; m.userData.lib = lib;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz; vN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN; uniform float triS; uniform float detK; uniform float nrmK;' + (useN ? ' uniform sampler2D nrmMap;' : '')).replace('#include <map_fragment>', `
      vec3 an = abs(vN); vec2 tuv = (an.y > .5 ? vW.xz : an.x > .5 ? vW.zy : vW.xy) / triS;
      ${tex ? `vec4 texelColor = texture2D(map, tuv); texelColor.rgb = mix(vec3(.78), texelColor.rgb, ${lib ? '.6' : '1.'}) * detK;
      ${lib ? 'texelColor.rgb *= mix(.86, 1.12, texture2D(map, tuv * .173 + .31).r);' : ''}
      texelColor = mapTexelToLinear(texelColor); diffuseColor *= texelColor;` : ''}
      if (an.y < .5) diffuseColor.rgb *= mix(.6, 1., smoothstep(0., 1.2, vW.y));
      ${NOTEX ? PROC_DETAIL : ''}`);
    if (useN) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 tn = texture2D(nrmMap, tuv).xyz * 2. - 1.; tn.xy *= nrmK;
        vec3 wn = normalize(vN); vec3 T = an.x > .5 && an.y <= .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
        vec3 B = normalize(cross(wn, T)); T = normalize(cross(B, wn));
        normal = normalize((viewMatrix * vec4(normalize(T * tn.x + B * tn.y + wn * tn.z), 0.)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'tri' + !!tex + !!lib + useN + NOTEX;
  return m;
}
// swap a material's texture (used when a map changes theme)
function setLib(m, lib, color, size) {
  const U = m.userData.tri; if (!U) return;
  if (lib && m.userData.lib && !NOTEX) { m.map = texLib(lib); U.triS.value = size || TEXLIB.size[lib] || 3; if (U.nrmMap.value) U.nrmMap.value = texLib(lib, true); m.userData.lib = lib; }
  if (color != null) m.color.set(color);
  m.needsUpdate = true;
}
const TEX = { floor:panelTex('#bdb7ac', '#a59f94', 2), concrete:panelTex('#ebe6dc', '#d9d3c8', 1), slate:panelTex('#5d6e83', '#53637a', 1) };
const MAT = {
  floor:worldMat('concrete', 0, 0xbdb7ac, .95), wall:worldMat('plaster', 0, 0xebe6dc, .9, 0, .7), dark:worldMat('metal', 0, 0x5d6e83, .7, .3),
  trim:worldMat('plaster', 0, 0x6f6a62, .9, 0, .5), metal:worldMat('metal', 0, 0x5b636e, .42, .55), steel:worldMat('metal', 0, 0x8b939d, .35, .6),
  orange:worldMat('plaster', 0, 0xe8772e, .5, .08, .4), teal:worldMat('plaster', 0, 0x1f9e93, .5, .08, .4), yellow:worldMat('plaster', 0, 0xf2c230, .55, .05, .4),
  blue:worldMat('plaster', 0, 0x3b6fb6, .5, .08, .4), red:worldMat('plaster', 0, 0xc4473d, .5, .08, .4), crate:worldMat('planks', 0, 0xc98a4e, .6), white:worldMat('plaster', 0, 0xf2efe8, .6, 0, .4),
  panelFloor:worldMat(TEX.floor, 4, 0xffffff, .95), panelWall:worldMat(TEX.concrete, 3, 0xffffff, .9),
};
// soft image-based lighting from the current sky, so painted and metal surfaces catch some reflection
const ENV = { pm:null, scene:new THREE.Scene(), tex:null };
function buildEnv(top, hor, gnd) {
  if (SET.q < 1 || !SET.env) return;   // off by default: PMREM can come out black on some GPUs
  if (!ENV.pm) { ENV.pm = new THREE.PMREMGenerator(renderer); ENV.mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side:THREE.BackSide, uniforms:{ t:{ value:new THREE.Color() }, h:{ value:new THREE.Color() }, g:{ value:new THREE.Color() } }, vertexShader:'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader:'uniform vec3 t; uniform vec3 h; uniform vec3 g; varying vec3 p; void main(){ float y = normalize(p).y; vec3 c = y > 0. ? mix(h, t, pow(y, .5)) : mix(h, g, pow(-y, .35)); gl_FragColor = vec4(c, 1.); }' })); ENV.scene.add(ENV.mesh); }
  const u = ENV.mesh.material.uniforms; u.t.value.set(top); u.h.value.set(hor); u.g.value.set(gnd);
  const rt = ENV.pm.fromScene(ENV.scene, 0); if (ENV.tex) ENV.tex.dispose(); ENV.tex = rt.texture; scene.environment = ENV.tex;
}
/* ---------- static geometry is merged per material: few draw calls, high frame rate ---------- */
const SOLIDS = [];       // {t:'box', x0,x1,y0,y1,z0,z1} | {t:'ramp', x0,x1,z0,z1, axis:'x'|'z', h0, h1, thick}
const PADS = [];         // jump pads {x,z,y,r,vx,vy,vz}
const NEON = [];
const ARENA = new THREE.Group(); scene.add(ARENA);
const STATIC = new Map();
const _GC = new Map();
// a box with a 1-segment chamfer on every edge (catches the light, looks manufactured)
function chamferBox(sx, sy, sz, b) {
  b = Math.min(b, sx * .3, sy * .3, sz * .3); const k = [sx, sy, sz, b].map(v => v.toFixed(3)).join(); if (_GC.has(k)) return _GC.get(k);
  const w = sx / 2 - b, h = sy / 2 - b, sh = new THREE.Shape(); sh.moveTo(-w, -h); sh.lineTo(w, -h); sh.lineTo(w, h); sh.lineTo(-w, h); sh.lineTo(-w, -h);
  const g = new THREE.ExtrudeGeometry(sh, { depth:Math.max(.001, sz - 2 * b), bevelEnabled:true, bevelThickness:b, bevelSize:b, bevelSegments:1, curveSegments:1 });
  g.translate(0, 0, -(sz - 2 * b) / 2); g.deleteAttribute('uv'); _GC.set(k, g); return g;
}
function addGeo(geo, mat, x, y, z, rx, ry, rz) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (g.attributes.uv) g.deleteAttribute('uv');
  const m = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new V3(1, 1, 1));
  g.applyMatrix4(m); if (!STATIC.has(mat)) STATIC.set(mat, []); STATIC.get(mat).push(g);
}
const vbox = (x0, x1, y0, y1, z0, z1, mat, b) => addGeo(chamferBox(x1 - x0, y1 - y0, z1 - z0, b == null ? .05 : b), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
function flushStatic() {
  for (const [mat, list] of STATIC) {
    let n = 0; for (const g of list) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
    for (const g of list) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; g.dispose(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = SET.shadows; m.matrixAutoUpdate = false; m.updateMatrix(); ARENA.add(m);
  }
  STATIC.clear();
}
// soft contact shadows around everything that stands on the ground (one merged mesh)
const AO = { pos:[], uv:[] };
function aoRect(x0, x1, z0, z1, y, w) {
  const q = (ax, az, bx, bz, cx, cz, dx, dz) => { AO.pos.push(ax, y, az, bx, y, bz, cx, y, cz, ax, y, az, cx, y, cz, dx, y, dz); AO.uv.push(0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1); };
  q(x0, z0, x1, z0, x1 + w, z0 - w, x0 - w, z0 - w); q(x1, z0, x1, z1, x1 + w, z1 + w, x1 + w, z0 - w);
  q(x1, z1, x0, z1, x0 - w, z1 + w, x1 + w, z1 + w); q(x0, z1, x0, z0, x0 - w, z0 - w, x0 - w, z1 + w);
}
function flushAO() {
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64; const g = cv.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.35, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(AO.pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(AO.uv, 2));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map:new THREE.CanvasTexture(cv), transparent:true, opacity:.24, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 }));
  m.renderOrder = 1; ARENA.add(m);
}
function neonStrip(x, y, z) { const m = new THREE.Object3D(); m.position.set(x, y, z); return m; }
function box(x0, x1, y0, y1, z0, z1, mat, opts) {
  opts = opts || {};
  const thin = Math.min(x1 - x0, z1 - z0) <= .6 && y1 - y0 <= 2.2;   // only thin cover (fences, low panels) can be shot through
  const s = { t:'box', x0, x1, y0, y1, z0, z1, pen:opts.pen != null ? opts.pen : thin ? 1 : 0, noWalk:!!opts.noWalk }; SOLIDS.push(s);
  if (opts.hidden) return s;
  const h = y1 - y0, b = opts.bevel != null ? opts.bevel : Math.min(.08, h * .2);
  vbox(x0, x1, y0, y1, z0, z1, mat || MAT.wall, b);
  // ground every tall block with a curb and finish it with a painted cap
  if (y0 === 0 && h >= 1.5 && opts.curb !== false) vbox(x0 - .06, x1 + .06, 0, .28, z0 - .06, z1 + .06, MAT.trim, .03);
  if (opts.cap) { const c = opts.cap, t = .22, e = .05, ya = y1 - .2, yb = y1 + .03;   // painted cap trim around the top edge
    vbox(x0 - e, x1 + e, ya, yb, z0 - e, z0 + t, c, .03); vbox(x0 - e, x1 + e, ya, yb, z1 - t, z1 + e, c, .03);
    vbox(x0 - e, x0 + t, ya, yb, z0 + t, z1 - t, c, .03); vbox(x1 - t, x1 + e, ya, yb, z0 + t, z1 - t, c, .03); }
  if (y0 === 0 && opts.ao !== false) aoRect(x0 - .06, x1 + .06, z0 - .06, z1 + .06, .012, h >= 1.5 ? .9 : .6);
  return s;
}
function ramp(x0, x1, z0, z1, axis, h0, h1, mat, thick) {
  const s = { t:'ramp', x0, x1, z0, z1, axis, h0, h1, y0:0, thick:thick || 0 }; SOLIDS.push(s);
  const g = new THREE.BufferGeometry();
  const H = (x, z) => axis === 'x' ? lerp(h0, h1, (x - x0) / (x1 - x0)) : lerp(h0, h1, (z - z0) / (z1 - z0));
  const P = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [x, H(x, z), z]);
  const v = []; const tri = (a, b, c) => v.push(...a, ...b, ...c); const B = p => [p[0], thick ? p[1] - thick : 0, p[2]];
  tri(P[0], P[3], P[2]); tri(P[0], P[2], P[1]); if (thick) { tri(B(P[0]), B(P[2]), B(P[3])); tri(B(P[0]), B(P[1]), B(P[2])); }
  for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; tri(B(a), b, a); tri(B(a), B(b), b); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  addGeo(g, mat || MAT.metal, 0, 0, 0);
  // yellow edge trims along the slope, chunky so they read from far away
  const len = axis === 'x' ? Math.hypot(x1 - x0, h1 - h0) : Math.hypot(z1 - z0, h1 - h0), ang = Math.atan2(h1 - h0, axis === 'x' ? x1 - x0 : z1 - z0), my = (h0 + h1) / 2;
  if (window.RAMP_TRIM !== false) {
  if (axis === 'x') for (const z of [z0 + .09, z1 - .09]) addGeo(chamferBox(len, .1, .18, .03), MAT.yellow, (x0 + x1) / 2, my + .03, z, 0, 0, ang);
  else for (const x of [x0 + .09, x1 - .09]) addGeo(chamferBox(.18, .1, len, .03), MAT.yellow, x, my + .03, (z0 + z1) / 2, -ang, 0, 0);
  }
  if (thick) {
    // catwalk: railings on both sides and a support pillar in the middle
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, top = H(cx, cz);
    box(cx - .35, cx + .35, 0, top - thick, cz - .35, cz + .35, MAT.metal, { pen:0, curb:false });
    vbox(cx - .6, cx + .6, 0, .2, cz - .6, cz + .6, MAT.trim, .03);
    for (const sd of [0, 1]) {
      const rails = axis === 'x' ? [[(x0 + x1) / 2, sd ? z1 - .05 : z0 + .05]] : [[sd ? x1 - .05 : x0 + .05, (z0 + z1) / 2]];
      for (const [rx, rz] of rails) {
        if (axis === 'x') addGeo(chamferBox(len, .08, .08, .02), MAT.steel, rx, my + 1.0, rz, 0, 0, ang);
        else addGeo(chamferBox(.08, .08, len, .02), MAT.steel, rx, my + 1.0, rz, -ang, 0, 0);
        for (let t = 0; t <= 4; t++) { const px = axis === 'x' ? lerp(x0 + .1, x1 - .1, t / 4) : rx, pz = axis === 'x' ? rz : lerp(z0 + .1, z1 - .1, t / 4); vbox(px - .04, px + .04, H(px, pz), H(px, pz) + 1.0, pz - .04, pz + .04, MAT.steel, .015); }
      }
    }
  } else if (Math.min(h0, h1) === 0) aoRect(x0, x1, z0, z1, .012, .5);
  return s;
}
function hazardTex() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 32; const g = cv.getContext('2d');
  g.fillStyle = '#f2c230'; g.fillRect(0, 0, 256, 32); g.fillStyle = '#22252b';
  for (let x = -32; x < 256 + 32; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 32); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.repeat.set(5, 1); t.encoding = THREE.sRGBEncoding; return t;
}
const HAZ = new THREE.MeshLambertMaterial({ map:hazardTex() });
function pad(x, z, y, vx, vy, vz) {
  PADS.push({ x, z, y, r:1.3, vx, vy, vz });
  addGeo(new THREE.CylinderGeometry(1.35, 1.5, .16, 24), MAT.metal, x, y + .08, z);
  addGeo(new THREE.CylinderGeometry(1.05, 1.1, .05, 24), MAT.teal, x, y + .18, z);
  // hazard stripes around the pad
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.95, 32, 1), HAZ); ring.rotation.x = -Math.PI / 2; ring.position.set(x, y + .015, z); ARENA.add(ring);
  // the uv of a ring runs radially; remap so stripes go around it
  { const pos = ring.geometry.attributes.position, uv = ring.geometry.attributes.uv; for (let i = 0; i < pos.count; i++) { const px = pos.getX(i), py = pos.getY(i); uv.setXY(i, (Math.atan2(py, px) / (Math.PI * 2) + .5) * 4, Math.hypot(px, py) > 1.75 ? 1 : 0); } }
  const ar = new THREE.Mesh(new THREE.ConeGeometry(.38, .6, 4), new THREE.MeshLambertMaterial({ color:0xffffff, transparent:true, opacity:.9 })); ar.position.set(x, y + .9, z); ARENA.add(ar);
  PADS[PADS.length - 1].arrow = ar;
}
// shipping-container style crate: painted body with chunky vertical ribs and a dark frame
function container(x0, x1, h, z0, z1, mat, y0) {
  y0 = y0 || 0;
  box(x0, x1, y0, y0 + h, z0, z1, mat, { pen:1, curb:false });
  const rib = (a, b, along) => { for (let i = 1; i <= 3; i++) { const t = i / 4; if (along === 'x') { const x = lerp(x0, x1, t); vbox(x - .06, x + .06, .08 + y0, y0 + h - .12, a - .05, a + .05, mat, .02); vbox(x - .06, x + .06, .08 + y0, y0 + h - .12, b - .05, b + .05, mat, .02); } else { const z = lerp(z0, z1, t); vbox(a - .05, a + .05, .08 + y0, y0 + h - .12, z - .06, z + .06, mat, .02); vbox(b - .05, b + .05, .08 + y0, y0 + h - .12, z - .06, z + .06, mat, .02); } } };
  rib(z0, z1, 'x'); rib(x0, x1, 'z');
  vbox(x0 - .04, x1 + .04, y0 + h - .12, y0 + h + .02, z0 - .04, z1 + .04, MAT.metal, .03);
  vbox(x0 - .04, x1 + .04, y0, y0 + .1, z0 - .04, z1 + .04, MAT.metal, .03);
}
function barrels(cx, cz, mat) {
  box(cx - .85, cx + .85, 0, 1.15, cz - .85, cz + .85, null, { hidden:true, pen:1 });
  const geo = new THREE.CylinderGeometry(.38, .38, 1.1, 14), band = new THREE.CylinderGeometry(.4, .4, .08, 14);
  for (const [dx, dz] of [[-.4, -.35], [.42, -.3], [0, .42]]) { addGeo(geo, mat, cx + dx, .55, cz + dz); addGeo(band, MAT.metal, cx + dx, .3, cz + dz); addGeo(band, MAT.metal, cx + dx, .82, cz + dz); }
  aoRect(cx - .8, cx + .8, cz - .8, cz + .8, .012, .5);
}
// a door frame painted on a wall face (detail where it makes sense)
function doorFrame(x, z, nx, nz, w, hgt) {
  const t = .12, d = .08, ox = x + nx * d / 2, oz = z + nz * d / 2;
  if (nx) { vbox(ox - d / 2, ox + d / 2, 0, hgt, z - w / 2 - t, z - w / 2, MAT.metal, .02); vbox(ox - d / 2, ox + d / 2, 0, hgt, z + w / 2, z + w / 2 + t, MAT.metal, .02); vbox(ox - d / 2, ox + d / 2, hgt, hgt + t, z - w / 2 - t, z + w / 2 + t, MAT.metal, .02); vbox(ox - .01, ox + .01, 0, hgt, z - w / 2, z + w / 2, MAT.blue, .005); }
  else { vbox(x - w / 2 - t, x - w / 2, 0, hgt, oz - d / 2, oz + d / 2, MAT.metal, .02); vbox(x + w / 2, x + w / 2 + t, 0, hgt, oz - d / 2, oz + d / 2, MAT.metal, .02); vbox(x - w / 2 - t, x + w / 2 + t, hgt, hgt + t, oz - d / 2, oz + d / 2, MAT.metal, .02); vbox(x - w / 2, x + w / 2, 0, hgt, oz - .01, oz + .01, MAT.blue, .005); }
}
const M4 = (fx, fz) => [[1, 1], [-1, 1], [1, -1], [-1, -1]].filter(([a, b]) => (fx || a === 1) && (fz || b === 1));
function buildFoundry() {
  const S = 34;
  // floor with painted lane lines
  const f = new THREE.Mesh(new THREE.PlaneGeometry(S * 2, S * 2), MAT.floor); f.rotation.x = -Math.PI / 2; f.receiveShadow = SET.shadows; ARENA.add(f);
  for (const s of [1, -1]) { vbox(-9, 9, 0, .02, s * 11 - .09, s * 11 + .09, MAT.yellow, .005); vbox(s * 11 - .09, s * 11 + .09, 0, .02, -9, 9, MAT.yellow, .005); }
  // outer walls: slate with concrete buttresses, a cap and a run of pipes
  box(-S - 1, S + 1, 0, 9, -S - 1, -S, MAT.dark, { pen:0, cap:MAT.trim }); box(-S - 1, S + 1, 0, 9, S, S + 1, MAT.dark, { pen:0, cap:MAT.trim });
  box(-S - 1, -S, 0, 9, -S, S, MAT.dark, { pen:0, cap:MAT.trim }); box(S, S + 1, 0, 9, -S, S, MAT.dark, { pen:0, cap:MAT.trim });
  for (let i = -30; i <= 30; i += 10) for (const s of [1, -1]) {
    vbox(i - .35, i + .35, 0, 9, s * S - (s > 0 ? .3 : -.3) - .0, s * S, MAT.wall, .05); vbox(s * S - (s > 0 ? .3 : -.3), s * S, 0, 9, i - .35, i + .35, MAT.wall, .05);
  }
  const pipe = new THREE.CylinderGeometry(.14, .14, S * 2 - .8, 10);
  for (const s of [1, -1]) for (const y of [3.4, 3.8]) { addGeo(pipe, MAT.steel, 0, y, s * (S - .2), 0, 0, Math.PI / 2); addGeo(pipe, MAT.steel, s * (S - .2), y, 0, Math.PI / 2, 0, 0); }
  // central tower with low cover on top
  box(-4, 4, 0, 6, -4, 4, MAT.wall, { cap:MAT.teal });
  box(-4, -3.6, 6, 7.1, -4, -1.2, MAT.metal); box(3.6, 4, 6, 7.1, 1.2, 4, MAT.metal); box(-1.2, 1.2, 6, 7.3, -.3, .3, MAT.metal);
  for (const [a, b] of M4(true, true)) vbox(a * 4 - .3 * (a > 0 ? 1 : 0) - (a < 0 ? .0 : 0) + (a < 0 ? 0 : 0) - (a > 0 ? 0 : .0), a * 4 + (a > 0 ? .08 : -.08) + (a > 0 ? 0 : 0), 0, 6, b * 4 - (b > 0 ? .3 : -.3), b * 4 + (b > 0 ? .08 : -.08), MAT.metal, .02);
  ramp(4, 14, -1.6, 1.6, 'x', 6, 0); ramp(-14, -4, -1.6, 1.6, 'x', 0, 6);
  // corner towers
  for (const [a, b] of M4(true, true)) {
    const x0 = a > 0 ? 18 : -28, x1 = a > 0 ? 28 : -18, z0 = b > 0 ? 18 : -28, z1 = b > 0 ? 28 : -18;
    box(x0, x1, 0, 9, z0, z1, MAT.wall, { cap:MAT.orange });
    // bolted metal plates on the corners
    for (const cx of [x0, x1]) for (const cz of [z0, z1]) vbox(cx - .25, cx + .25, 0, 9, cz - .25, cz + .25, MAT.metal, .04);
    // parapets
    box(x0, x1, 9, 10.1, b > 0 ? z1 - .4 : z0, b > 0 ? z1 : z0 + .4, MAT.metal);
    box(a > 0 ? x1 - .4 : x0, a > 0 ? x1 : x0 + .4, 9, 10.1, z0, z1, MAT.metal);
    doorFrame(a > 0 ? x0 : x1, (z0 + z1) / 2, a > 0 ? -1 : 1, 0, 1.6, 2.6);
    pad(a * 13.5, b * 13.5, 0, a * 3.4, 20.5, b * 3.4);
  }
  // side buildings (north/south and east/west)
  for (const s of [1, -1]) {
    box(-6, 6, 0, 4, s > 0 ? 20 : -28, s > 0 ? 28 : -20, MAT.wall, { cap:MAT.teal });
    ramp(-1.6, 1.6, s > 0 ? 12 : -20, s > 0 ? 20 : -12, 'z', s > 0 ? 0 : 4, s > 0 ? 4 : 0);
    box(s > 0 ? 20 : -28, s > 0 ? 28 : -20, 0, 4, -6, 6, MAT.wall, { cap:MAT.teal });
    ramp(s > 0 ? 12 : -20, s > 0 ? 20 : -12, -1.6, 1.6, 'x', s > 0 ? 0 : 4, s > 0 ? 4 : 0);
    doorFrame(-4, s > 0 ? 20 : -20, 0, s > 0 ? -1 : 1, 1.6, 2.5); doorFrame(4, s > 0 ? 20 : -20, 0, s > 0 ? -1 : 1, 1.6, 2.5);
    doorFrame(s > 0 ? 20 : -20, -4, s > 0 ? -1 : 1, 0, 1.6, 2.5); doorFrame(s > 0 ? 20 : -20, 4, s > 0 ? -1 : 1, 0, 1.6, 2.5);
    // catwalk bridges up to the corner towers
    for (const t of [1, -1]) {
      ramp(t > 0 ? 6 : -18, t > 0 ? 18 : -6, s > 0 ? 22 : -25, s > 0 ? 25 : -22, 'x', t > 0 ? 4 : 9, t > 0 ? 9 : 4, MAT.metal, .6);
      ramp(s > 0 ? 22 : -25, s > 0 ? 25 : -22, t > 0 ? 6 : -18, t > 0 ? 18 : -6, 'z', t > 0 ? 4 : 9, t > 0 ? 9 : 4, MAT.metal, .6);
    }
    // jump pads onto the central tower
    pad(0, s * 8.2, 0, 0, 17.5, -s * 4.2);
  }
  // cover: containers, concrete barriers and barrels
  const CC = [MAT.orange, MAT.teal, MAT.blue, MAT.red];
  for (const [a, b] of M4(true, true)) {
    const k = (a > 0 ? 1 : 0) + (b > 0 ? 2 : 0);
    container(a * 9 - 1, a * 9 + 1, 1.6, b * 16 - 1, b * 16 + 1, CC[k]);
    container(a * 16 - 1, a * 16 + 1, 1.6, b * 9 - 1, b * 9 + 1, CC[(k + 1) % 4]);
    box(a * 9 - .3, a * 9 + .3, 0, 2.4, b * 7 - 2, b * 7 + 2, MAT.wall, { cap:MAT.orange });
    container(a * 30 - 1.2, a * 30 + 1.2, 2.2, b * 12 - 1.2, b * 12 + 1.2, CC[(k + 2) % 4]);
    container(a * 12 - 1.2, a * 12 + 1.2, 2.2, b * 30 - 1.2, b * 30 + 1.2, CC[(k + 3) % 4]);
    barrels(a * 31.4, b * 16.5, k % 2 ? MAT.red : MAT.blue);
  }
}
const SPAWNS = [];
// the loaded map's world settings (maps.js fills these in)
const WORLD = { floor:true, hx:34, hz:34, killY:-20, teamAxis:'x', navStep:3, id:'foundry' };

/* ---------- collision queries ---------- */
function rampH(s, x, z) { return s.axis === 'x' ? lerp(s.h0, s.h1, clamp((x - s.x0) / (s.x1 - s.x0), 0, 1)) : lerp(s.h0, s.h1, clamp((z - s.z0) / (s.z1 - s.z0), 0, 1)); }
// highest walkable surface under (x,z) that is not above maxY
// spatial grid over the solids so collision checks look at nearby blocks only (rebuilt when solids change)
const SG = { cell:6, map:null, n:-1, off:false, none:[] };
const sgKey = (i, j) => (i + 4096) * 8192 + (j + 4096);
function sgAdd(m, s) { const c = SG.cell; for (let i = Math.floor((s.x0 - 1.6) / c); i <= Math.floor((s.x1 + 1.6) / c); i++) for (let j = Math.floor((s.z0 - 1.6) / c); j <= Math.floor((s.z1 + 1.6) / c); j++) { const k = sgKey(i, j); let a = m.get(k); if (!a) m.set(k, a = []); a.push(s); } }
function sgBuild() {
  // new blocks added at the end only need adding (keeps building a huge map fast); anything else rebuilds
  if (SG.map && SOLIDS.length > SG.n && SG.n > 0 && SOLIDS[SG.n - 1] === SG.last) { for (let i = SG.n; i < SOLIDS.length; i++) sgAdd(SG.map, SOLIDS[i]); }
  else { const m = new Map(); for (const s of SOLIDS) sgAdd(m, s); SG.map = m; }
  SG.n = SOLIDS.length; SG.last = SOLIDS[SG.n - 1];
}
function solidsNear(x, z) {
  if (SG.off) return SOLIDS;
  if (SG.n !== SOLIDS.length || !SG.map || SOLIDS[SG.n - 1] !== SG.last) sgBuild();
  return SG.map.get(sgKey(Math.floor(x / SG.cell), Math.floor(z / SG.cell))) || SG.none;
}
// rolling hills: a height grid sampled with bilinear filtering (WORLD.hills is set by maps that have them)
function terrainH(x, z) {
  const T = WORLD.hills; if (!T) return 0;
  const fx = (x - T.x0) / T.res, fz = (z - T.z0) / T.res, i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= T.n - 1 || j >= T.n - 1) return 0;
  const u = fx - i, v = fz - j, k = j * T.n + i, H = T.h;
  return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + T.n] * (1 - u) + H[k + T.n + 1] * u) * v;
}
function floorAt(x, z, maxY, r) {
  let best = WORLD.floor ? (WORLD.hills ? terrainH(x, z) : 0) : -1000; r = r || 0;
  for (const s of solidsNear(x, z)) {
    if (s.off) continue;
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
  const a = pushOut1(p, hgt, r, step); return pushOut1(p, hgt, r, step) || a;
}
function pushOut1(p, hgt, r, step) {
  let hit = false;
  for (const s of solidsNear(p.x, p.z)) {
    if (s.off) continue;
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
  for (const s of solidsNear(x, z)) { if (s.off) continue; if (x < s.x0 - r || x > s.x1 + r || z < s.z0 - r || z > s.z1 + r) continue; const y0 = s.t === 'box' ? s.y0 : s.thick ? rampH(s, clamp(x, s.x0, s.x1), clamp(z, s.z0, s.z1)) - s.thick : 0; if (y0 <= fromY) continue; best = Math.min(best, y0); }
  return best;
}

/* ---------- raycasts ---------- */
// returns sorted list of wall hits along the ray up to maxD: [{d, s, n}]
const _rs = new Set();
function solidsAlong(o, dir, maxD) {
  if (SG.off || (maxD > 70 && SOLIDS.length < 3000) || maxD > 1500) return SOLIDS;
  if (SG.n !== SOLIDS.length || !SG.map || SOLIDS[SG.n - 1] !== SG.last) sgBuild();
  _rs.clear(); const st = SG.cell * .45, n = Math.ceil(maxD / st);
  for (let i = 0; i <= n; i++) { const t = Math.min(maxD, i * st), a = SG.map.get(sgKey(Math.floor((o.x + dir.x * t) / SG.cell), Math.floor((o.z + dir.z * t) / SG.cell))); if (a) for (const s of a) _rs.add(s); }
  return _rs;
}
function rayWorld(o, dir, maxD, all) {
  const hits = [];
  for (const s of solidsAlong(o, dir, maxD)) {
    if (s.off) continue;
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
    if (tmin <= 0) { if (tmax > 0) hits.push({ d:0, s, n:new V3(-D[0], -D[1], -D[2]), inside:true }); continue; }
    const n = new V3(); n.setComponent(nAxis, nSign); hits.push({ d:tmin, s, n });
  }
  // floor plane
  if (WORLD.hills && WORLD.floor) {
    // march the ray over the hills (only where it is low enough to touch them), then narrow it down
    const top = WORLD.hills.max; let t0 = 0, t1 = maxD;
    if (dir.y > 1e-6) t1 = Math.min(t1, (top - o.y) / dir.y); else if (dir.y < -1e-6) t0 = Math.max(0, (top - o.y) / dir.y);
    if (o.y <= top || dir.y < 0) {
      const st = 2.5; let prev = t0, hit = -1;
      for (let t = t0; t <= t1 + st; t += st) { const tt = Math.min(t, t1), y = o.y + dir.y * tt; if (y <= terrainH(o.x + dir.x * tt, o.z + dir.z * tt)) { hit = tt; break; } prev = tt; if (tt >= t1) break; }
      if (hit >= 0) { let a = prev, b = hit; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (o.y + dir.y * m <= terrainH(o.x + dir.x * m, o.z + dir.z * m)) b = m; else a = m; } if (b < maxD) hits.push({ d:b, s:{ pen:0, floor:true }, n:new V3(0, 1, 0) }); }
    }
  } else if (dir.y < 0 && WORLD.floor) { const t = -o.y / dir.y; if (t > 0 && t < maxD) hits.push({ d:t, s:{ pen:0, floor:true }, n:new V3(0, 1, 0) }); }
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
/* ---------- particles and tracers: one draw call each (instancing / one shared line buffer) ---------- */
const PART = { list:[], max:500, mesh:null, dummy:new THREE.Object3D(), col:new THREE.Color() };
{
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.12, .12, .12), new THREE.MeshLambertMaterial({ color:0xffffff }), PART.max);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false;
  im.setColorAt(0, PART.col.set(0xffffff)); scene.add(im); PART.mesh = im;
}
function burst(pos, col, n, speed, life, size) {
  for (let i = 0; i < n; i++) {
    if (PART.list.length >= PART.max) PART.list.shift();
    PART.list.push({ p:pos.clone(), v:new V3(rnd(-1, 1), rnd(-.2, 1.2), rnd(-1, 1)).normalize().multiplyScalar(speed * rnd(.4, 1)), t:0, life:life * rnd(.6, 1.1), s:size || 1, col, rx:0, ry:0, sx:rnd(-8, 8), sy:rnd(-8, 8) });
  }
}
function partTick(dt) {
  const L = PART.list, im = PART.mesh, d = PART.dummy;
  let w = 0;
  for (let i = 0; i < L.length; i++) {
    const p = L[i]; p.t += dt; if (p.t > p.life) continue;
    p.v.y -= 14 * dt; p.p.addScaledVector(p.v, dt);
    if (p.p.y < .06) { p.p.y = .06; p.v.y *= -.3; p.v.x *= .7; p.v.z *= .7; }
    p.rx += p.sx * dt; p.ry += p.sy * dt;
    d.position.copy(p.p); d.rotation.set(p.rx, p.ry, 0); d.scale.setScalar(Math.max(.01, 1 - p.t / p.life) * p.s); d.updateMatrix();
    im.setMatrixAt(w, d.matrix); im.setColorAt(w, PART.col.setHex(p.col)); L[w++] = p;
  }
  L.length = w; im.count = w;
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
}
const TRC = { max:96, list:[], geo:new THREE.BufferGeometry() };
{
  TRC.pos = new Float32Array(TRC.max * 6); TRC.colA = new Float32Array(TRC.max * 6);
  TRC.geo.setAttribute('position', new THREE.BufferAttribute(TRC.pos, 3).setUsage(THREE.DynamicDrawUsage));
  TRC.geo.setAttribute('color', new THREE.BufferAttribute(TRC.colA, 3).setUsage(THREE.DynamicDrawUsage));
  TRC.lines = new THREE.LineSegments(TRC.geo, new THREE.LineBasicMaterial({ vertexColors:true, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false }));
  TRC.lines.frustumCulled = false; scene.add(TRC.lines);
}
const TRACERS = TRC.list, _tc = new THREE.Color();
function tracer(a, b, col, w) {
  if (TRC.list.length >= TRC.max) TRC.list.shift();
  TRC.list.push({ a:a.clone(), b:b.clone(), c:col || 0xfff2a8, t:0, life:(w || .22) * .7 });
  if (a.distanceToSquared(b) > 9 && (w || .22) < .4) streak(a, b, col || 0xfff2a8);
}
/* bullet streaks: bright glowing slugs that fly from the barrel to the hit point (one draw call) */
const STK = { max:48, list:[], mesh:null, d:new THREE.Object3D(), c:new THREE.Color() };
{
  const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0, -.5);
  STK.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, fog:false }), STK.max);
  STK.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); STK.mesh.count = 0; STK.mesh.frustumCulled = false;
  STK.mesh.setColorAt(0, STK.c); scene.add(STK.mesh);
}
function streak(a, b, col) { if (STK.list.length >= STK.max) STK.list.shift(); const L = a.distanceTo(b); STK.list.push({ a:a.clone(), d:b.clone().sub(a).divideScalar(L), L, t:0, c:col }); }
function streakTick(dt) {
  const S = STK.list, sp = 320; let n = 0;
  for (let i = 0; i < S.length; i++) {
    const s = S[i]; s.t += dt; const head = s.t * sp; if (head - 4 > s.L) continue;
    const h = Math.min(head, s.L), tl = Math.max(0, head - 4.5), len = h - tl; if (len <= .01) { S[n++] = s; continue; }
    STK.d.position.copy(s.a).addScaledVector(s.d, h); STK.d.lookAt(STK.d.position.x + s.d.x, STK.d.position.y + s.d.y, STK.d.position.z + s.d.z);
    STK.d.scale.set(.035, .035, len);   // box spans local -z: trails behind the head STK.d.updateMatrix(); STK.mesh.setMatrixAt(n, STK.d.matrix);
    STK.c.setHex(s.c).multiplyScalar(1.6); STK.mesh.setColorAt(n, STK.c); S[n++] = s;
  }
  S.length = n; STK.mesh.count = n; STK.mesh.instanceMatrix.needsUpdate = true; if (STK.mesh.instanceColor) STK.mesh.instanceColor.needsUpdate = true;
}
/* bullet marks on walls and floors (ring buffer, one draw call) */
const HOLES = { max:120, i:0, n:0, mesh:null, d:new THREE.Object3D() };
{
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(10,10,12,1)'); gr.addColorStop(.32, 'rgba(25,25,28,.95)'); gr.addColorStop(.5, 'rgba(40,40,44,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  HOLES.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(.16, .16), new THREE.MeshBasicMaterial({ map:new THREE.CanvasTexture(cv), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4 }), HOLES.max);
  HOLES.mesh.count = 0; HOLES.mesh.frustumCulled = false; HOLES.mesh.renderOrder = 2; scene.add(HOLES.mesh);
}
function bulletHole(p, n) {
  if (!n) return; const d = HOLES.d; d.position.copy(p).addScaledVector(n, .01); d.lookAt(d.position.x + n.x, d.position.y + n.y, d.position.z + n.z); d.rotateZ(Math.random() * 6.28); d.scale.setScalar(rnd(.8, 1.2)); d.updateMatrix();
  HOLES.mesh.setMatrixAt(HOLES.i, d.matrix); HOLES.i = (HOLES.i + 1) % HOLES.max; HOLES.n = Math.min(HOLES.max, HOLES.n + 1); HOLES.mesh.count = HOLES.n; HOLES.mesh.instanceMatrix.needsUpdate = true;
}
function clearHoles() { HOLES.i = HOLES.n = 0; HOLES.mesh.count = 0; STK.list.length = 0; STK.mesh.count = 0; }
function tracerTick(dt) {
  streakTick(dt);
  const L = TRC.list; let n = 0;
  for (let i = 0; i < L.length; i++) {
    const t = L[i]; t.t += dt; if (t.t > t.life) continue;
    const k = .9 * (1 - t.t / t.life); _tc.setHex(t.c).multiplyScalar(k);
    const o = n * 6; TRC.pos[o] = t.a.x; TRC.pos[o + 1] = t.a.y; TRC.pos[o + 2] = t.a.z; TRC.pos[o + 3] = t.b.x; TRC.pos[o + 4] = t.b.y; TRC.pos[o + 5] = t.b.z;
    TRC.colA[o] = TRC.colA[o + 3] = _tc.r; TRC.colA[o + 1] = TRC.colA[o + 4] = _tc.g; TRC.colA[o + 2] = TRC.colA[o + 5] = _tc.b;
    L[n++] = t;
  }
  L.length = n; TRC.geo.setDrawRange(0, n * 2);
  TRC.geo.attributes.position.needsUpdate = true; TRC.geo.attributes.color.needsUpdate = true;
}

/* ---------- audio ---------- */
const AU = { ctx:null };
function audioInit() { if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; } try { AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); AU.out = AU.ctx.createGain(); AU.out.gain.value = SET.vol; AU.out.connect(AU.ctx.destination); const len = AU.ctx.sampleRate; AU.noise = AU.ctx.createBuffer(1, len, AU.ctx.sampleRate); const d = AU.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; } catch (e) {} }
function sfx(kind, vol, pan) {
  const c = AU.ctx; if (!c) return; const t = c.currentTime; vol = (vol == null ? 1 : vol);
  if (vol < .03) return; if (t - (AU.wT || 0) > .1) { AU.wT = t; AU.wN = 0; } if (++AU.wN > 10 && vol < .6) return;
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
  else if (kind === 'hit') { tone(1500, 1350, .05, .28, 'sine'); noise(.03, 3500, 3, .15); }
  else if (kind === 'head') { tone(2600, 2400, .09, .35, 'triangle'); tone(3900, 3600, .05, .12); setTimeout(() => sfx('hit', vol * .5), 45); }
  // KO: a punchy thump plus a rising two-note chime
  else if (kind === 'ko') { tone(160, 50, .22, .7); noise(.12, 900, .8, .4); tone(660, 990, .16, .32, 'triangle'); setTimeout(() => { tone(990, 1480, .22, .32, 'triangle'); tone(1480, 1980, .22, .12); }, 80); }
  else if (kind === 'streak') { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f * 1.01, .18, .28, 'triangle'), i * 70)); }
  else if (kind === 'pad') { tone(200, 900, .35, .35, 'sine'); noise(.3, 1200, .7, .25); }
  else if (kind === 'step') noise(.05, 600, 1.2, .12);
  else if (kind === 'land') noise(.1, 300, 1, .3);
  else if (kind === 'slide') noise(.5, 900, .4, .2);
  else if (kind === 'hurt') tone(220, 120, .2, .35, 'sawtooth');
  else if (kind === 'whiz') noise(.15, 3000, 4, .2);
  else if (kind === 'rifle') { noise(.16, 1500, .7, .55); tone(200, 70, .12, .35); }
  else if (kind === 'smg') { noise(.1, 2200, .8, .45); tone(260, 120, .07, .25); }
  else if (kind === 'shotgun') { noise(.4, 700, .4, .95); tone(110, 40, .3, .7); }
  else if (kind === 'mini') { noise(.07, 1700, .9, .4); }
  else if (kind === 'spin') tone(300, 520, .12, .12, 'sawtooth');
  else if (kind === 'rocket') { noise(.5, 500, .5, .7); tone(160, 60, .4, .4, 'sawtooth'); }
  else if (kind === 'thump') { tone(150, 60, .18, .6); noise(.12, 800, 1, .3); }
  else if (kind === 'boom') { noise(1.1, 220, .35, 1.2); tone(80, 22, .9, 1); noise(.3, 1400, .6, .5); }
  else if (kind === 'flame') noise(.22, 650, .5, .35);
  else if (kind === 'laser') { tone(1500, 380, .12, .25, 'square'); }
  else if (kind === 'pop') { tone(500, 200, .08, .35, 'triangle'); noise(.06, 2000, 2, .3); }
  else if (kind === 'ice') { tone(2400, 900, .25, .2, 'triangle'); noise(.2, 5000, 3, .2); }
  else if (kind === 'sling') { tone(700, 300, .1, .25, 'triangle'); }
  else if (kind === 'punch') { noise(.08, 400, 1, .5); tone(120, 70, .06, .4); }
  else if (kind === 'whoosh') noise(.25, 1200, 1.5, .4);
  else if (kind === 'saw') { tone(90, 110, .12, .25, 'sawtooth'); noise(.1, 2500, 2, .2); }
  else if (kind === 'heal') { tone(520, 780, .2, .3, 'triangle'); setTimeout(() => tone(780, 1040, .25, .3, 'triangle'), 120); }
  else if (kind === 'horn') { tone(220, 230, .9, .5, 'sawtooth'); tone(330, 335, .9, .3, 'sawtooth'); }
  else if (kind === 'power') { tone(440, 880, .15, .3, 'triangle'); setTimeout(() => tone(660, 1320, .2, .3, 'triangle'), 100); }
  else if (kind === 'medal') { tone(880, 880, .1, .25, 'triangle'); setTimeout(() => tone(1320, 1320, .18, .25, 'triangle'), 110); }
}
