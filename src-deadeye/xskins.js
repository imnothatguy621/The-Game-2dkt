/* ================= special outfits: animated shader looks + 3D accessories (all original designs) =================
   Each one starts from a Kenney character (for the face) and paints the body with a living effect. */
const XSKINS = {
  'x-galaxy': { n:'Galaxy Drifter', base:'d', fx:1, head:false, acc:['halo'], d:'A body full of drifting stars and nebulas' },
  'x-lava':   { n:'Magma Titan', base:'k', fx:2, head:true, acc:['horns', 'aura'], d:'Glowing lava cracks that flow' },
  'x-holo':   { n:'Hologram', base:'p', fx:3, head:true, acc:['visor'], d:'A see-through glitchy hologram' },
  'x-gold':   { n:'Golden Legend', base:'q', fx:4, head:true, acc:['crown', 'cape'], d:'Solid shining gold with a royal cape' },
  'x-frost':  { n:'Frost Sentinel', base:'m', fx:5, head:false, acc:['crown', 'aura'], d:'Ice armour that sparkles' },
  'x-neon':   { n:'Neon Racer', base:'n', fx:6, head:false, acc:['visor', 'wings'], d:'Black suit with pulsing neon lines' },
  'x-shadow': { n:'Shadow Phantom', base:'r', fx:7, head:true, acc:['horns', 'cape'], d:'Dark smoke with purple flames' },
  'x-circuit':{ n:'Circuit Bot', base:'g', fx:8, head:true, acc:['antenna', 'visor'], d:'Silver robot with glowing circuits' },
  'x-admin':  { n:'👑 Overseer', base:'r', fx:9, head:true, acc:['crown', 'bigwings', 'aura', 'orbit', 'eye', 'cape'], admin:true, d:'Admin only. Black and gold armour, a floating crown, huge glowing wings, orbiting gold shards, a watching eye and a royal cape' },
};
const XFX = { time:{ value:0 } };
setInterval(() => { XFX.time.value = performance.now() / 1000; }, 33);

// one material per special outfit: the Kenney texture underneath, an effect painted over it
function xskinMat(k, onHead) {
  const key = k + (onHead ? ':h' : ''); if (CHAR.mats[key]) return CHAR.mats[key];
  const X = XSKINS[k], base = skinMat(X.base);
  if (onHead && !X.head) return CHAR.mats[key] = base;
  const m = new THREE.MeshStandardMaterial({ map:base.map, roughness:X.fx === 4 || X.fx === 9 ? .28 : .6, metalness:X.fx === 4 || X.fx === 8 || X.fx === 9 ? .55 : 0, transparent:X.fx === 3, opacity:1 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = XFX.time; sh.uniforms.uMode = { value:X.fx };
    const P = X.pal || [0, 0, 0];
    // look-alike heads: your skin tone, hair colour and eye colour on the head (from a selfie, read on your device only)
    const L = X.look || [0, 0, 0]; sh.uniforms.uSkin = { value:new THREE.Color(L[0]).convertSRGBToLinear() }; sh.uniforms.uHair = { value:new THREE.Color(L[1]).convertSRGBToLinear() }; sh.uniforms.uEye = { value:new THREE.Color(L[2]).convertSRGBToLinear() };
    let hb = new THREE.Box3(); try { if (CHAR.parts && CHAR.parts.head) hb = new THREE.Box3().setFromBufferAttribute(CHAR.parts.head.geo.attributes.position); } catch (e) {}
    sh.uniforms.uHB0 = { value:hb.min.clone() }; sh.uniforms.uHB1 = { value:hb.max.clone() }; sh.uniforms.uIsHead = { value:onHead && X.look ? 1 : 0 }; sh.uniforms.uP1 = { value:new THREE.Color(P[0]).convertSRGBToLinear() }; sh.uniforms.uP2 = { value:new THREE.Color(P[1]).convertSRGBToLinear() }; sh.uniforms.uP3 = { value:new THREE.Color(P[2]).convertSRGBToLinear() };
    sh.vertexShader = 'varying vec3 vOP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP = position;');
    sh.fragmentShader = `uniform float uT; uniform int uMode; uniform vec3 uP1, uP2, uP3, uSkin, uHair, uEye, uHB0, uHB1; uniform int uIsHead; varying vec3 vOP;
      float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float fbm(vec3 p){ return n3(p) * .55 + n3(p * 2.1) * .3 + n3(p * 4.3) * .15; }
      ` + sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n vec3 xE = vec3(0.); float xA = 1.;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 p = vOP * 3.2; float fr = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.); vec3 c = diffuseColor.rgb;
          if (uMode == 1) { float neb = fbm(p * .8 + vec3(0., uT * .15, 0.)); c = mix(vec3(.05, .02, .18), vec3(.35, .1, .55), neb) + vec3(.0, .15, .35) * smoothstep(.55, .8, fbm(p * 1.6 - uT * .1));
            float st = step(.985, h3(floor(p * 14.))) * (.6 + .4 * sin(uT * 4. + h3(floor(p * 14.)) * 40.)); xE = vec3(st) * 1.4 + vec3(.3, .2, .9) * fr; }
          else if (uMode == 2) { float n = fbm(p * 1.3 + vec3(0., -uT * .35, 0.)); float crack = smoothstep(.04, 0., abs(n - .5)); c = vec3(.09, .06, .05) * (.7 + n);
            xE = vec3(1.6, .45, .05) * crack * (.8 + .4 * sin(uT * 3. + n * 9.)) + vec3(.6, .15, 0.) * fr; }
          else if (uMode == 3) { float sl = .5 + .5 * sin(vOP.y * 90. - uT * 6.); float gl = step(.97, h3(vec3(floor(uT * 8.), floor(vOP.y * 12.), 0.)));
            c = mix(c, vec3(.2, .9, 1.), .7); xE = vec3(.1, .7, 1.) * (.35 + .5 * sl + fr * 1.2) + vec3(gl * .8); xA = .55 + .3 * sl + fr * .3; }
          else if (uMode == 4) { float sh = .5 + .5 * normal.y; c = mix(vec3(.75, .5, .08), vec3(1., .86, .35), sh); xE = vec3(1., .75, .2) * (fr * .9 + .12) + vec3(1.) * pow(max(0., sin(vOP.x * 9. + vOP.y * 6. - uT * 2.)), 30.) * .6; }
          else if (uMode == 5) { float n = fbm(p * 2.); float facet = abs(fract(n * 6.) - .5); c = mix(vec3(.25, .55, .95), vec3(.85, .95, 1.), smoothstep(.15, .45, facet) * .7 + n * .3); float sp = step(.992, h3(floor(p * 22.))) * (.5 + .5 * sin(uT * 6. + n * 30.)); xE = vec3(.4, .75, 1.) * fr * 1.1 + vec3(sp * 1.5); }
          else if (uMode == 6) { c = vec3(.03, .03, .05); float l = smoothstep(.06, 0., abs(fract(vOP.y * 6. + vOP.x * 2.) - .5)) + smoothstep(.04, 0., abs(fract(vOP.x * 5.) - .5)) * .6;
            vec3 nc = mix(vec3(.1, 1., .5), vec3(1., .2, .9), .5 + .5 * sin(uT * 1.5 + vOP.y * 3.)); xE = nc * l * (1. + .5 * sin(uT * 5.)) + nc * fr * .5; }
          else if (uMode == 7) { float n = fbm(p * 1.6 + vec3(0., -uT * .8, 0.)); c = vec3(.03, .01, .05); xE = vec3(.55, .1, .95) * smoothstep(.45, .8, n) * (1. + fr) + vec3(.3, 0., .5) * fr; }
          else if (uMode == 8) { c = mix(vec3(.28, .31, .37), vec3(.55, .6, .68), .5 + .5 * normal.y); vec3 g = abs(fract(p * 1.5) - .5); float ln = smoothstep(.03, 0., min(g.x, g.y)) * step(.5, h3(floor(p * 1.5)));
            float pulse = smoothstep(.2, 0., abs(fract(vOP.y * 2. - uT * .7) - .5)); xE = vec3(.1, .7, 1.) * ln * (1.4 + pulse * 2.) + vec3(.2, .5, 1.) * fr * .5; }
          else if (uMode == 9) { c = vec3(.025, .022, .03); vec3 g = abs(fract(p * 1.2 + vec3(0., uT * .15, 0.)) - .5); float ln = smoothstep(.035, 0., min(g.x, g.z)) * step(.35, h3(floor(p * 1.2)));
            float flow = .5 + .5 * sin(vOP.y * 10. - uT * 3. + h3(floor(p * 1.2)) * 6.); vec3 gold = vec3(1.2, .82, .25);
            xE = gold * ln * (.7 + 1.6 * flow) + gold * fr * (.9 + .3 * sin(uT * 2.)) + vec3(.55, .3, 1.) * pow(fr, 3.) * .6; }
          else if (uMode == 10 && uIsHead == 1) { vec3 q = (vOP - uHB0) / max(uHB1 - uHB0, vec3(1e-4));   // 0..1 across the head box; the face looks along +z
            c = uSkin; float front = step(q.z, .03), top = step(.8, q.y), sideHair = step(.62, q.y) * (1. - front) + step(.88, q.z) * step(.25, q.y);   // the face is the -z side of the head mesh
            c = mix(c, uHair, clamp(top + sideHair, 0., 1.));
            vec2 e = vec2(abs(q.x - .5) - .19, q.y - .52); float eye = front * step(abs(e.x), .075) * step(abs(e.y), .055);
            float pupil = front * step(abs(e.x - .0), .03) * step(abs(e.y), .045);
            c = mix(c, vec3(.95), eye); c = mix(c, uEye, eye * step(abs(e.x), .045)); c = mix(c, vec3(.03), pupil * .0);
            float brow = front * step(abs(abs(q.x - .5) - .19), .085) * step(abs(q.y - .6), .018); c = mix(c, uHair * .8, brow);
            float mouth = front * step(abs(q.x - .5), .1) * step(abs(q.y - .27), .018); c = mix(c, uSkin * .55, mouth); }
          else if (uMode == 10) { float n = fbm(p * 1.4); c = mix(uP1, uP2, smoothstep(.35, .65, n)); float st = 1. - smoothstep(.03, .08, abs(fract(vOP.y * 3. + n * 1.5) - .5));   // thin flowing bands in the third colour
            c = mix(c, uP3, st * .85); xE = uP3 * (st * .35 + fr * .45); }
          diffuseColor.rgb = c; diffuseColor.a *= xA; totalEmissiveRadiance += xE; }`);
  };
  m.customProgramCacheKey = () => 'xskin' + X.fx + (X.pal ? X.pal.join('.') : '') + (X.look ? 'L' + X.look.join('.') + (onHead ? 'h' : '') : '');
  return CHAR.mats[key] = m;
}

// accessories, sized in metres and fixed to the head or back
function xAccessories(A, k) {
  const X = XSKINS[k]; if (!X || !A.head || !CHAR.parts) return;
  const S = CHAR.S, PH = CHAR.parts.head, PT = CHAR.parts.torso;
  const hb = new THREE.Box3().setFromBufferAttribute(PH.geo.attributes.position), tb = new THREE.Box3().setFromBufferAttribute(PT.geo.attributes.position);
  const top = hb.max.y * PH.scl.y, headH = (hb.max.y - hb.min.y) * PH.scl.y * S;
  // groups measured in metres: H = top of the head, F = front of the face (the model faces +z inside), B = between the shoulders at the back
  const H = new THREE.Group(); H.scale.setScalar(1 / S); H.position.y = top; A.head.add(H);
  const F = new THREE.Group(); F.scale.setScalar(1 / S); F.position.set(0, top, hb.max.z * PH.scl.z); A.head.add(F);
  const B = new THREE.Group(); B.scale.setScalar(1 / S); B.position.set(0, tb.max.y * PT.scl.y, tb.min.z * PT.scl.z); A.torso.add(B);
  const glow = c => new THREE.MeshStandardMaterial({ color:c, emissive:c, emissiveIntensity:1.2, roughness:.3 });
  const gold = new THREE.MeshStandardMaterial({ color:0xffc83d, emissive:0x6a4a00, roughness:.25, metalness:.8 });
  const col = { 'x-galaxy':0xb48cff, 'x-lava':0xff6a1a, 'x-holo':0x4ff0ff, 'x-gold':0xffc83d, 'x-frost':0x9fe0ff, 'x-neon':0x39ff9a, 'x-shadow':0xa24dff, 'x-circuit':0x3aa0ff, 'x-admin':0xffc83d }[k] || (X.pal ? X.pal[2] : 0xffffff);
  for (const a of X.acc) {
    if (a === 'halo') { const r = new THREE.Mesh(new THREE.TorusGeometry(.2, .025, 8, 32), glow(col)); r.rotation.x = Math.PI / 2; r.position.y = .14; H.add(r); A.halo = r; }
    if (a === 'crown') { const c = new THREE.Group(); const ring = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .07, 20, 1, true), k === 'x-frost' ? glow(col) : gold); ring.material.side = THREE.DoubleSide; c.add(ring);
      for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(.035, .12, 6), ring.material); const an = i / 6 * Math.PI * 2; sp.position.set(Math.cos(an) * .17, .09, Math.sin(an) * .17); c.add(sp); }
      c.position.y = .03; H.add(c); }
    if (a === 'horns') for (const sx of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(.05, .22, 10), k === 'x-lava' ? glow(0xff5a10) : new THREE.MeshStandardMaterial({ color:0x1a0f22, emissive:0x40106a, roughness:.4 })); h.position.set(sx * .13, .05, 0); h.rotation.z = -sx * .45; H.add(h); }
    if (a === 'antenna') { const s = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .2, 6), new THREE.MeshStandardMaterial({ color:0x9aa5b1, metalness:.6 })); s.position.y = .1; H.add(s); const b = new THREE.Mesh(new THREE.SphereGeometry(.035, 10, 8), glow(col)); b.position.y = .21; H.add(b); A.blink = b; }
    if (a === 'visor') { const v = new THREE.Mesh(new THREE.BoxGeometry((hb.max.x - hb.min.x) * PH.scl.x * S * .9, headH * .14, .03), glow(col)); v.position.set(0, -headH * .45, .015); F.add(v); }   // a glowing band across the eyes
    if (a === 'cape') { const g = new THREE.PlaneGeometry(.42, .62, 1, 6); g.translate(0, -.31, 0); const c = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color:k === 'x-gold' ? 0xb0102a : k === 'x-admin' ? 0x0a0a10 : 0x2a0a40, side:THREE.DoubleSide, roughness:.8, emissive:k === 'x-gold' ? 0x200008 : k === 'x-admin' ? 0x3a2600 : 0x18052a }));
      if (k === 'x-admin') { const trim = new THREE.Mesh(new THREE.BoxGeometry(.44, .03, .01), gold); trim.position.y = -.61; c.add(trim); }
      c.position.set(0, 0, -.03); c.rotation.x = -.12; B.add(c); A.cape = c; }
    if (a === 'wings') for (const sx of [-1, 1]) { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(.45 * sx, .25); s.lineTo(.38 * sx, -.05); s.lineTo(.5 * sx, -.2); s.lineTo(0, -.12);
      const w = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color:col, transparent:true, opacity:.75, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, depthWrite:false })); w.scale.setScalar(1.3); w.position.set(sx * .05, -.08, -.06); B.add(w); (A.wings = A.wings || []).push(w); }
    if (a === 'bigwings') for (const sx of [-1, 1]) { const wg = new THREE.Group(); wg.position.set(sx * .06, -.05, -.07);
      for (let i = 0; i < 5; i++) { const s = new THREE.Shape(), L = .75 - i * .1; s.moveTo(0, 0); s.quadraticCurveTo(L * .5 * sx, .12, L * sx, .02); s.quadraticCurveTo(L * .55 * sx, -.04, 0, -.06);
        const f = new THREE.Mesh(new THREE.ShapeGeometry(s, 8), new THREE.MeshBasicMaterial({ color:i % 2 ? 0xffe9a0 : col, transparent:true, opacity:.85 - i * .08, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, depthWrite:false }));
        f.rotation.z = sx * (.55 - i * .28); wg.add(f); }
      B.add(wg); (A.wings = A.wings || []).push(wg); }
    if (a === 'orbit') { const o = new THREE.Group(); for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(new THREE.OctahedronGeometry(.045), glow(col)); const an = i / 6 * Math.PI * 2; d.position.set(Math.cos(an) * .55, (i % 2) * .15, Math.sin(an) * .55); o.add(d); }
      o.position.y = 1.1; A.root.add(o); A.orbit = o; }
    if (a === 'eye') { const e = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(.09, .015, 8, 24), gold); e.add(ring);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 10), glow(0xfff2b0)); iris.scale.z = .4; e.add(iris); e.position.y = .42; H.add(e); A.eye = e; }
    if (a === 'aura') { const r = new THREE.Mesh(new THREE.RingGeometry(.45, .62, 32), new THREE.MeshBasicMaterial({ color:col, transparent:true, opacity:.55, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.y = .04; A.root.add(r); A.aura = r; }
  }
}

/* ---------- hook into character building ---------- */
{
  const _bo = buildOperator;
  buildOperator = function (col, name, wid, camo) {
    const k = skinFor(name, col);
    if (!XSKINS[k] || !CHAR.parts) return _bo(col, name, wid, camo);
    // build it with the base outfit, then swap materials and add the extras
    const A = _bo(col, '__x_' + XSKINS[k].base, wid, camo);
    if (A.tag) { A.root.remove(A.tag); const t = nameSprite(name, col); t.position.y = k === 'x-admin' ? 2.6 : 2.25; A.root.add(t); A.tag = t; }
    const body = xskinMat(k, false), head = xskinMat(k, true);
    A.torso.traverse(o => { if (o.isMesh && !A.gunHolder.children.includes(o) && !isInGun(o, A)) o.material = o.parent === A.head || isChildOf(o, A.head) ? head : body; });
    for (const l of A.legs) l.traverse(o => { if (o.isMesh) o.material = body; });
    xAccessories(A, k); A.xskin = k; return A;
  };
  const isChildOf = (o, p) => { for (let q = o; q; q = q.parent) if (q === p) return true; return false; };
  const isInGun = (o, A) => isChildOf(o, A.gunHolder);
  for (const k of Object.keys(XSKINS)) SKIN_OF['__x_' + XSKINS[k].base] = XSKINS[k].base;
  // little animations: halo spin, cape sway, aura pulse, antenna blink
  setInterval(() => {
    const t = performance.now() / 1000;
    for (const e of (typeof M !== 'undefined' ? M.ents.values() : [])) { const A = e.av; if (!A || !A.xskin) continue;
      if (A.halo) A.halo.rotation.z = t * 1.5; if (A.cape) A.cape.rotation.x = -.12 - Math.sin(t * 3 + e.pos.x) * .08 - Math.min(.6, Math.hypot(e.vel.x, e.vel.z) * .05);
      if (A.aura) { A.aura.rotation.z = t; A.aura.material.opacity = .35 + .25 * Math.sin(t * 3); } if (A.blink) A.blink.visible = Math.sin(t * 5) > -.3;
      if (A.wings) A.wings.forEach((w, i) => w.rotation.y = (i ? -1 : 1) * (.25 + .12 * Math.sin(t * 4)));
      if (A.orbit) { A.orbit.rotation.y = t * 1.2; A.orbit.children.forEach((d, i) => { d.rotation.x = t * 3 + i; d.position.y = (i % 2) * .15 + Math.sin(t * 2 + i) * .06; }); }
      if (A.eye) { A.eye.position.y = .42 + Math.sin(t * 2) * .04; A.eye.rotation.y = Math.sin(t * .7) * .5; } }
  }, 50);
}

// add the limited outfits to the shop's catalogue
for (const k of LTD) { const X = XSKINS[k]; if (!COS.outfit.some(o => o.id === k)) COS.outfit.push({ id:k, n:X.n, r:5, p:LTD_PRICE[k], ltd:true, d:X.d }); }
// the admin's own outfit: only admins own it (SHOP.owns), never in the shop
if (!COS.outfit.some(o => o.id === 'x-admin')) COS.outfit.push({ id:'x-admin', n:XSKINS['x-admin'].n, r:5, p:0, admin:true, ltd:true, d:XSKINS['x-admin'].d });
