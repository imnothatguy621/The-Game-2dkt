/* ================= "RTX" look: shader sky with sun and drifting clouds, and real water
   (animated ripples, sky + mirror reflections, sun glints). Mirror reflections only run when the
   shader effects are on (strong devices); everyone else still gets the rippling sky-reflecting water. ================= */
const SKYSH = {
  vert:`varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  frag:`uniform vec3 uTop, uHor, uSunDir, uSunCol, uCloud; uniform float uTime, uCloudAmt; varying vec3 vDir;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * n2(p); p = p * 2.03 + vec2(17.1, 9.2); a *= .5; } return v; }
    void main(){
      vec3 d = normalize(vDir); float y = d.y;
      vec3 c = mix(uHor, uTop, pow(clamp(y, 0., 1.), .5));
      if (y < 0.) c = uHor * (1. - min(1., -y * 2.) * .25);
      float s = max(dot(d, normalize(uSunDir)), 0.);
      // fluffy clouds on a high flat layer, lit on the sun side
      if (y > 0. && uCloudAmt > 0.) {
        vec2 uv = d.xz / (y + .1) * .9 + vec2(uTime * .006, uTime * .0025);
        float n = fbm(uv * 1.3), m = smoothstep(.48, .78, n) * smoothstep(0., .18, y) * uCloudAmt;
        float lit = .78 + .32 * smoothstep(.45, .95, n) + .35 * pow(s, 6.);
        c = mix(c, uCloud * lit, m * .92);
      }
      c += uSunCol * (pow(s, 1400.) * 14. + pow(s, 40.) * .45 + pow(s, 5.) * .12);   // sun disk + glow
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }`,
};
const WATER = { list:[], mats:[], rt:null, cam:new THREE.PerspectiveCamera(), clip:new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), tm:new THREE.Matrix4(), on:false, t:0 };
const WATER_FRAG = `uniform vec3 uCol, uSkyTop, uSkyHor, uSunDir, uSunCol, fogC; uniform float uTime, uRefl, uOp, fogN, fogF; uniform sampler2D tRefl; uniform mat4 uTexMat;
  varying vec3 vW;
  void main(){
    vec2 p = vW.xz, g = vec2(0.); float t = uTime;
    g += vec2(cos(p.x * .55 + t * 1.1), cos(p.y * .45 + t * .9)) * .07;
    g += vec2(cos(dot(p, vec2(.6, .8)) * 1.7 + t * 1.8), cos(dot(p, vec2(-.7, .5)) * 2.1 + t * 1.5)) * .045;
    g += vec2(cos(dot(p, vec2(.9, -.3)) * 4.3 + t * 2.7), cos(dot(p, vec2(.2, .95)) * 3.9 + t * 2.3)) * .022;
    g += vec2(cos(dot(p, vec2(-.4, -.9)) * 9.1 + t * 3.6), cos(dot(p, vec2(.95, .1)) * 8.3 + t * 3.1)) * .01;
    g *= 1. - .85 * smoothstep(25., 110., length(vW - cameraPosition));   // calm far away: no shimmering lines at the horizon
    vec3 n = normalize(vec3(-g.x, 1., -g.y)), v = normalize(cameraPosition - vW);
    float fres = clamp(.06 + .94 * pow(1. - max(dot(n, v), 0.), 4.), 0., 1.);
    vec3 r = reflect(-v, n);
    vec3 refl = mix(uSkyHor, uSkyTop, pow(clamp(r.y, 0., 1.), .5));
    if (uRefl > .5) { vec4 q = uTexMat * vec4(vW, 1.); vec2 uv = q.xy / q.w + n.xz * .035; vec4 rs = texture2D(tRefl, clamp(uv, .002, .998)); refl = mix(refl, rs.rgb, .92); }
    vec3 deep = uCol * (.28 + .2 * clamp(dot(n, normalize(uSunDir)), 0., 1.));
    vec3 c = mix(deep, refl, fres * .9 + .1);
    vec3 hv = normalize(normalize(uSunDir) + v); c += uSunCol * pow(max(dot(n, hv), 0.), 420.) * 5.;   // sun glints
    float fd = length(vW - cameraPosition); c = mix(c, fogC, smoothstep(fogN, fogF, fd));
    gl_FragColor = vec4(c, mix(uOp, 1., fres));
    #include <tonemapping_fragment>
    #include <encodings_fragment>
  }`;
function waterMat(col, op) {
  const lin = c => new THREE.Color(c).convertSRGBToLinear();
  const m = new THREE.ShaderMaterial({
    uniforms:{ uCol:{ value:lin(col) }, uSkyTop:{ value:new THREE.Color() }, uSkyHor:{ value:new THREE.Color() }, uSunDir:{ value:new THREE.Vector3(0, 1, 0) }, uSunCol:{ value:new THREE.Color(1, 1, 1) },
      fogC:{ value:new THREE.Color() }, fogN:{ value:60 }, fogF:{ value:220 }, uTime:{ value:0 }, uRefl:{ value:0 }, uOp:{ value:op == null ? 1 : op }, tRefl:{ value:null }, uTexMat:{ value:new THREE.Matrix4() } },
    vertexShader:'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader:WATER_FRAG, transparent:op != null && op < 1, depthWrite:!(op != null && op < 1) });
  WATER.mats.push(m); return m;
}
// a water surface: use instead of a flat blue plane
function water(y, x0, x1, z0, z1, col, op) { const p = plane(y, x0, x1, z0, z1, waterMat(col, op)); p.userData.water = true; p.receiveShadow = false; WATER.list.push(p); return p; }
{
  // replace the plain gradient sky with the shader sky
  const sm = new THREE.ShaderMaterial({ uniforms:{ uTop:{ value:new THREE.Color(0x3f7fd0) }, uHor:{ value:new THREE.Color(0xd8e9f8) }, uSunDir:{ value:new THREE.Vector3(-30, 60, 25) }, uSunCol:{ value:new THREE.Color(1, .95, .85) }, uCloud:{ value:new THREE.Color(1, 1, 1) }, uTime:{ value:0 }, uCloudAmt:{ value:1 } },
    vertexShader:SKYSH.vert, fragmentShader:SKYSH.frag, side:THREE.BackSide, depthWrite:false, fog:false });
  SKY.material = sm; SKY.renderOrder = -10;
  const _sc = skyColors;
  skyColors = function (top, hor) { _sc(top, hor); const T = new THREE.Color(top).convertSRGBToLinear(), H = new THREE.Color(hor).convertSRGBToLinear();
    // a deeper, richer blue overhead (like the shader packs); the horizon stays hazy
    const hsl = {}; T.getHSL(hsl); if (hsl.s > .15) T.setHSL(hsl.h, Math.min(1, hsl.s * 1.45), hsl.l * .68);
    H.lerp(T, .18);   // hazy blue horizon instead of flat white
    sm.uniforms.uTop.value.copy(T); sm.uniforms.uHor.value.copy(H); };
  const _ss = SKYD.set;
  SKYD.set = function (dir, col, cloud) { _ss.call(SKYD, dir, col, cloud); sm.uniforms.uSunDir.value.set(dir[0], dir[1], dir[2]).normalize(); sm.uniforms.uSunCol.value.set(col).convertSRGBToLinear();
    sm.uniforms.uCloud.value.set(cloud == null || cloud === 0 ? 0xffffff : cloud).convertSRGBToLinear(); sm.uniforms.uCloudAmt.value = cloud === 0 ? 0 : 1;
    for (const c of SKYD.g.children) if (c !== SKYD.sun) c.visible = false; SKYD.sun.visible = false; };   // the shader draws the clouds and sun now
  WATER.sky = sm;
}
// every frame: ripple time, sky colours into the water, and (effects on) a mirror render of the scene
function waterTick(dt) {
  WATER.t += dt; WATER.sky.uniforms.uTime.value = WATER.t;
  if (WATER.sky) SKY.position.copy(camera.position);
  if (!WATER.list.length) return;
  const S = WATER.sky.uniforms, f = scene.fog;
  for (const m of WATER.mats) { const u = m.uniforms; u.uTime.value = WATER.t; u.uSkyTop.value.copy(S.uTop.value); u.uSkyHor.value.copy(S.uHor.value); u.uSunDir.value.copy(S.uSunDir.value); u.uSunCol.value.copy(MOON.color).convertSRGBToLinear();
    if (f) { u.fogC.value.copy(f.color); u.fogN.value = f.near; u.fogF.value = f.far; } }
}
function waterReflect() {
  const on = POST.on && WATER.list.length && camera.position.y > WATER.list[0].position.y + .2;
  for (const m of WATER.mats) m.uniforms.uRefl.value = on ? 1 : 0;
  if (!on) return;
  const wd = m => (m.geometry.parameters && m.geometry.parameters.width) || 0, w = WATER.list.reduce((a, b) => (wd(b) > wd(a) ? b : a)), h = w.position.y;   // the widest water (the sea) is the mirror
  const pr = renderer.getPixelRatio() * .5, W = Math.max(64, innerWidth * pr | 0), H = Math.max(64, innerHeight * pr | 0);
  if (!WATER.rt) WATER.rt = new THREE.WebGLRenderTarget(W, H, { minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, type:POST.half ? THREE.HalfFloatType : THREE.UnsignedByteType }); if (!WATER.rt.depthTexture) { WATER.rt.depthTexture = new THREE.DepthTexture(W, H); WATER.rt.depthTexture.type = THREE.UnsignedIntType; }
  if (WATER.rt.width !== W || WATER.rt.height !== H) WATER.rt.setSize(W, H);
  // mirror the camera under the water plane
  const C = WATER.cam; C.copy(camera); C.position.y = 2 * h - camera.position.y;
  const fw = new THREE.Vector3(); camera.getWorldDirection(fw); fw.y = -fw.y; C.up.set(0, 1, 0); C.lookAt(C.position.clone().add(fw)); C.updateMatrixWorld(); C.projectionMatrix.copy(camera.projectionMatrix);
  WATER.tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(C.projectionMatrix).multiply(C.matrixWorldInverse);
  WATER.clip.constant = -h + .05;
  const vis = []; for (const p of WATER.list) { vis.push(p.visible); p.visible = false; }
  const sa = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  renderer.clippingPlanes = [WATER.clip]; renderer.setRenderTarget(WATER.rt); renderer.clear(); renderer.render(scene, C);
  renderer.clippingPlanes = []; renderer.shadowMap.autoUpdate = sa; renderer.setRenderTarget(null);
  WATER.list.forEach((p, i) => p.visible = vis[i]);
  for (const m of WATER.mats) { m.uniforms.tRefl.value = WATER.rt.texture; m.uniforms.uTexMat.value.copy(WATER.tm); }
}
