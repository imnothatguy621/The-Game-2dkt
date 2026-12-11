/* ================= beyond downtown: a ring highway, the suburbs, the hills with a mountain road,
   the airport (planes take off!) and stunt ramps. All built from code, textures are the shared CC0 scans. ================= */
const REG = { roads:[], ramps:[], terr:null, planes:[], fly:null };

/* ---------- small builders ---------- */
const REGM = {};
function regMat(k) {
  if (REGM[k]) return REGM[k];
  const M = {
    asph:() => new THREE.MeshStandardMaterial({ map:ptex('asphalt', 1), normalMap:ptex('asphalt_n', 1), color:0x5a5760, roughness:.9 }),
    conc:() => new THREE.MeshStandardMaterial({ map:ptex('concrete', 1), color:0xc4bdb4, roughness:.9 }),
    hedge:() => new THREE.MeshStandardMaterial({ map:ptex('grass', 1), color:0x3d6b2a, roughness:1 }),
    white:() => new THREE.MeshStandardMaterial({ color:0xf2efe8, roughness:.5 }),
    glass:() => new THREE.MeshStandardMaterial({ color:0x2a4060, roughness:.08, metalness:.85, envMapIntensity:1.4 }),
    metal:() => new THREE.MeshStandardMaterial({ map:ptex('metal', 1), color:0xb8bcc4, roughness:.45, metalness:.7 }),
    dark:() => new THREE.MeshStandardMaterial({ color:0x2a2c32, roughness:.6, metalness:.3 }),
  }[k]();
  return REGM[k] = M;
}
// a flat strip of road along a line of points (each with its own height)
function ribbon(pts, w, mat, lift, vScale) {
  const n = pts.length, pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), idx = []; let d = 0;
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], tx = b.x - a.x, tz = b.z - a.z, L = Math.hypot(tx, tz) || 1, nx = -tz / L * w / 2, nz = tx / L * w / 2, p = pts[i];
    if (i) d += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    pos.set([p.x + nx, p.y + (lift || .02), p.z + nz, p.x - nx, p.y + (lift || .02), p.z - nz], i * 6); uv.set([0, d / (vScale || w), 1, d / (vScale || w)], i * 4);
    if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (REG.batch) { (REG.batch.get(mat) || REG.batch.set(mat, []).get(mat)).push(g); return null; }
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
}
// all the road strips that share a material become one mesh (far fewer draw calls)
function mergeGeos(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni); let ov = 0, oi = 0;
  for (const g of list) { pos.set(g.attributes.position.array, ov * 3); nor.set(g.attributes.normal.array, ov * 3); uv.set(g.attributes.uv.array, ov * 2); const I = g.index.array; for (let k = 0; k < I.length; k++) idx[oi + k] = I[k] + ov; ov += g.attributes.position.count; oi += I.length; g.dispose(); }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); m.setIndex(new THREE.BufferAttribute(idx, 1)); m.computeBoundingSphere(); return m;
}
function flushRoads() { const B = REG.batch; REG.batch = null; for (const [mat, list] of B) { const m = new THREE.Mesh(mergeGeos(list), mat); m.receiveShadow = true; m.renderOrder = mat.transparent ? 1 : 0; scene.add(m); } }
const line = (x1, z1, x2, z2, step) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.ceil(L / (step || 20))), out = []; for (let i = 0; i <= n; i++) out.push(new V3(x1 + (x2 - x1) * i / n, 0, z1 + (z2 - z1) * i / n)); return out; };
// painted lines for a road, drawn once onto a see-through texture: [edge, lanes, centre]
const MARKS = {};
function markMat(kind) {
  if (MARKS[kind]) return MARKS[kind];
  const t = canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); const wn = (x, wd, col, dash) => { g.fillStyle = col; if (!dash) g.fillRect(x - wd / 2, 0, wd, h); else for (let y = 0; y < h; y += 64) g.fillRect(x - wd / 2, y, wd, 36); };
    if (kind === 'hwy') { wn(10, 5, '#f2f0ea'); wn(w - 10, 5, '#f2f0ea'); wn(w * .27, 4, '#f2f0ea', 1); wn(w * .73, 4, '#f2f0ea', 1); wn(w / 2 - 4, 3, '#f2c230'); wn(w / 2 + 4, 3, '#f2c230'); }
    else if (kind === 'road') { wn(10, 4, '#f2f0ea'); wn(w - 10, 4, '#f2f0ea'); wn(w / 2, 4, '#f2c230', 1); }
    else if (kind === 'taxi') { wn(w / 2, 5, '#f2c230'); }
    for (let i = 0; i < 2500; i++) { g.clearRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return MARKS[kind] = new THREE.MeshStandardMaterial({ map:t, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, roughness:.6 });
}
function road(pts, w, kind) { ribbon(pts, w, regMat('asph'), .015, 9); if (kind) ribbon(pts, w, markMat(kind), .03, kind === 'hwy' ? 16 : 9); for (let i = 1; i < pts.length; i++) REG.roads.push([pts[i - 1].x, pts[i - 1].z, pts[i].x, pts[i].z, w]); }

/* ---------- the hills to the north: a height map, with the mountain road cut into it ---------- */
const TER = { x0:-900, x1:330, z0:-900, z1:-345, cs:6 };
function nz2(x, z) { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  return lerp(lerp(nz2(ix, iz), nz2(ix + 1, iz), sx), lerp(nz2(ix, iz + 1), nz2(ix + 1, iz + 1), sx), sz); }
function hillRaw(x, z) {
  const ramp = clamp((-350 - z) / 240, 0, 1), up = ramp * ramp * (3 - 2 * ramp), far = clamp((-560 - z) / 340, 0, 1), coast = clamp((300 - x) / 160, 0, 1);
  let n = 0, a = 1, f = .0035; for (let k = 0; k < 4; k++) { n += vnoise(x * f, z * f) * a; a *= .45; f *= 2.1; }
  return up * coast * (6 + n * 48 + far * 90);
}
function buildHills() {
  // the mountain road: up from the highway in switchbacks to a lookout at the top
  const ctrl = [[20, -336], [20, -380], [-60, -420], [-170, -440], [-120, -500], [10, -540], [-40, -600], [-200, -630], [-280, -690], [-180, -740], [-90, -770]];
  const curve = new THREE.CatmullRomCurve3(ctrl.map(([x, z]) => new V3(x, 0, z)), false, 'centripetal'), L = curve.getLength(), N = Math.ceil(L / 4);
  const path = curve.getSpacedPoints(N); for (const p of path) p.y = hillRaw(p.x, p.z);
  for (let pass = 0; pass < 40; pass++) for (let i = 1; i < path.length - 1; i++) path[i].y = (path[i - 1].y + path[i].y * 2 + path[i + 1].y) / 4;   // smooth climb
  path[0].y = 0;
  // no bit steeper than 15%: limit the climb both ways, then smooth the joins
  for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z); path[i].y = clamp(path[i].y, path[i - 1].y - .15 * d, path[i - 1].y + .15 * d); }
  for (let i = path.length - 2; i > 0; i--) { const d = Math.hypot(path[i].x - path[i + 1].x, path[i].z - path[i + 1].z); path[i].y = clamp(path[i].y, path[i + 1].y - .15 * d, path[i + 1].y + .15 * d); }
  for (let pass = 0; pass < 6; pass++) for (let i = 1; i < path.length - 1; i++) path[i].y = (path[i - 1].y + path[i].y * 2 + path[i + 1].y) / 4;
  path[0].y = 0;
  REG.mtn = path;
  // the height map, flattened along the road
  const nx = Math.ceil((TER.x1 - TER.x0) / TER.cs) + 1, nzc = Math.ceil((TER.z1 - TER.z0) / TER.cs) + 1, H = new Float32Array(nx * nzc);
  for (let j = 0; j < nzc; j++) for (let i = 0; i < nx; i++) { const x = TER.x0 + i * TER.cs, z = TER.z0 + j * TER.cs; let h = hillRaw(x, z);
    let best = 1e9, by = 0; for (let k = 0; k < path.length; k += 2) { const p = path[k], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; by = p.y; } }
    const d = Math.sqrt(best); if (d < 26) h = lerp(by - .3, h, clamp((d - 8) / 18, 0, 1) ** 1.5);
    H[j * nx + i] = h; }
  TER.nx = nx; TER.nz = nzc; TER.H = H; REG.terr = TER;
  const g = new THREE.PlaneGeometry(TER.x1 - TER.x0, TER.z1 - TER.z0, nx - 1, nzc - 1); g.rotateX(-Math.PI / 2);
  const P = g.attributes.position; for (let k = 0; k < P.count; k++) { const x = P.getX(k) + (TER.x0 + TER.x1) / 2, z = P.getZ(k) + (TER.z0 + TER.z1) / 2; P.setY(k, terrH(x, z) - .05); }
  g.computeVertexNormals();
  // grass on the gentle bits, rock on the steep bits
  const m = new THREE.MeshStandardMaterial({ map:ptex('grass', 1), roughness:1, envMapIntensity:.35 });
  m.onBeforeCompile = sh => { sh.uniforms.tRock = { value:ptex('rock', 1) };
    sh.vertexShader = 'varying vec3 vWp; varying vec3 vWn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = 'uniform sampler2D tRock; varying vec3 vWp; varying vec3 vWn;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
      vec3 gr = pow(texture2D(map, vWp.xz * .12).rgb, vec3(2.2)) * vec3(.26, .38, .15);
      vec3 bw = abs(vWn) / (abs(vWn).x + abs(vWn).y + abs(vWn).z);   // rock painted from three sides, so steep faces don't stretch
      vec3 rk = pow(texture2D(tRock, vWp.zy * .07).rgb * bw.x + texture2D(tRock, vWp.xz * .07).rgb * bw.y + texture2D(tRock, vWp.xy * .07).rgb * bw.z, vec3(2.2)) * vec3(.42, .39, .35);
      float steep = smoothstep(.8, .62, vWn.y); vec3 cc = mix(gr, rk, steep);
      diffuseColor.rgb = cc;`); };
  m.customProgramCacheKey = () => 'gtsTerr';
  const t = new THREE.Mesh(g, m); t.position.set((TER.x0 + TER.x1) / 2, 0, (TER.z0 + TER.z1) / 2); t.receiveShadow = true; scene.add(t);
  road(path, 9, 'road');
  // the lookout at the top: a flat bit, a sign and a ramp off the edge
  const top = path[path.length - 1], pad = new THREE.Mesh(new THREE.CircleGeometry(16, 24), regMat('asph')); pad.rotation.x = -Math.PI / 2; pad.position.set(top.x, top.y + .02, top.z); scene.add(pad);
  REG.lookout = { x:top.x, z:top.z, y:top.y };
  const s = neon('LOOKOUT', '#ffd23f', 8); s.position.set(top.x - 14, top.y + 4, top.z); s.rotation.y = Math.PI / 2; scene.add(s);
  addRamp(top.x + 8, top.z - 10, Math.PI * .85, 14, 3.2, 6);
  // pines and rocks on the slopes (not on the road)
  const pines = [], oaks = [], rocks = [];
  for (let k = 0; k < 2400 && pines.length + oaks.length < 900; k++) { const x = rnd(TER.x0 + 20, TER.x1 - 40), z = rnd(TER.z0 + 20, TER.z1 - 30); if (z > -380) continue; const h = terrH(x, z);
    let near = false; for (let i = 0; i < path.length; i += 3) if ((path[i].x - x) ** 2 + (path[i].z - z) ** 2 < 196) { near = true; break; } if (near) continue;
    const it = { x, z, y:h - .3, r:wr() * 6.28, s:6 + wr() * 5 }; (h > 40 || wr() < .6 ? pines : oaks).push(it); if (wr() < .15) rocks.push({ x:x + 4, z:z + 3, y:h - .5, r:wr() * 6, s:3 + wr() * 4 });
    colAdd(x - .5, x + .5, z - .5, z + .5, h + 9, 'tree'); }
  instanced('n-tree_pineTallA', pines, 1, 700); instanced('n-tree_default', oaks, 1, 700); instanced('nt-rock_largeA', rocks, 1, 700);
}
// the ground height in the hills (smooth between the corners of the height map)
function terrH(x, z) {
  const T = TER; if (!T.H || x < T.x0 || x > T.x1 || z < T.z0 || z > T.z1) return 0;
  const fx = (x - T.x0) / T.cs, fz = (z - T.z0) / T.cs, i = Math.min(T.nx - 2, Math.floor(fx)), j = Math.min(T.nz - 2, Math.floor(fz)), u = fx - i, v = fz - j, H = T.H, n = T.nx;
  return lerp(lerp(H[j * n + i], H[j * n + i + 1], u), lerp(H[(j + 1) * n + i], H[(j + 1) * n + i + 1], u), v);
}

/* ---------- stunt ramps: wedges you can drive off ---------- */
function addRamp(x, z, yaw, L, H, W) {
  const base = regionFloor(x, z) || 0, sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(L, 0), new THREE.Vector2(L, H), new THREE.Vector2(L - .6, H)]);
  const g = new THREE.ExtrudeGeometry(sh, { depth:W, bevelEnabled:false }); g.translate(0, 0, -W / 2); g.rotateY(-Math.PI / 2);   // runs along +z
  const tex = canvasTex(64, 256, (c, w, h) => { c.fillStyle = '#1a1a1a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23f'; for (let y = 0; y < h; y += 64) { c.beginPath(); c.moveTo(0, y + 32); c.lineTo(w / 2, y); c.lineTo(w, y + 32); c.lineTo(w, y + 52); c.lineTo(w / 2, y + 20); c.lineTo(0, y + 52); c.fill(); } }, true);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map:tex, roughness:.6, metalness:.2 })); m.position.set(x, base, z); m.rotation.y = yaw; m.castShadow = m.receiveShadow = true; scene.add(m);
  REG.ramps.push({ x, z, yaw, L, H, W, base, fx:Math.sin(yaw), fz:Math.cos(yaw) });
}
function rampH(x, z) {
  for (const r of REG.ramps) { const dx = x - r.x, dz = z - r.z, u = dx * r.fx + dz * r.fz, s = dx * r.fz - dz * r.fx; if (u >= 0 && u <= r.L && Math.abs(s) <= r.W / 2) return r.base + r.H * u / r.L; }
  return null;
}
// called by floorY: the ground outside the city grid (ramps, then the hills)
function regionFloor(x, z) {
  if (REG.ramps.length) { const r = rampH(x, z); if (r != null) return r; }
  if (z < -345 && REG.terr) return terrH(x, z);
  return null;
}

/* ---------- the ring highway round the city, and the roads joining it ---------- */
function buildHighway() {
  const R = 330, E = 300;
  road(line(-R, -R, E, -R), 16, 'hwy'); road(line(-R, R, E, R), 16, 'hwy'); road(line(-R, -R, -R, R), 16, 'hwy');
  for (const a of WORLD.lines) { road(line(-322, a, -285, a, 10), 10); road(line(a, -322, a, -285, 10), 10); road(line(a, 285, a, 322, 10), 10); }
  // concrete barriers on the outside edges, lamps every 60 m
  const bars = [], lamps = [], geo = new THREE.BoxGeometry(1, 1, 1);
  const wall = (x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(L / 6); for (let i = 0; i < n; i++) { const x = x1 + (x2 - x1) * (i + .5) / n, z = z1 + (z2 - z1) * (i + .5) / n; bars.push({ x, z, r:Math.atan2(x2 - x1, z2 - z1), L:L / n }); } };
  wall(-R - 8.6, -R - 8.6, E, -R - 8.6); wall(-R - 8.6, R + 8.6, E, R + 8.6); wall(-R - 8.6, -R - 8.6, -R - 8.6, -38); wall(-R - 8.6, 38, -R - 8.6, R + 8.6);   // gap for the suburbs road
  const im = new THREE.InstancedMesh(geo, regMat('conc'), bars.length), M = new THREE.Matrix4(); bars.forEach((b, i) => { M.makeRotationY(b.r); M.scale(new V3(.5, .9, b.L)); M.setPosition(b.x, .45, b.z); im.setMatrixAt(i, M); }); im.receiveShadow = im.castShadow = true; scene.add(im);
  for (const b of bars) { const hx = Math.abs(Math.sin(b.r)) * b.L / 2 + .3, hz = Math.abs(Math.cos(b.r)) * b.L / 2 + .3; colAdd(b.x - hx, b.x + hx, b.z - hz, b.z + hz, .9, 'rail'); }
  for (let x = -R + 30; x < E; x += 60) { lamps.push({ x, z:-R - 8, r:0 }, { x, z:R + 8, r:Math.PI }); }
  for (let z = -R + 30; z < R; z += 60) lamps.push({ x:-R - 8, z, r:Math.PI / 2 });
  instanced('rd-light-curved', lamps, 10); for (const l of lamps) WORLD.lamps.push(l);
  instanced('rd-sign-highway', [{ x:-R + 12, z:-R - 6, r:0 }, { x:200, z:R + 6, r:Math.PI }, { x:-R - 6, z:120, r:Math.PI / 2 }], 10);
}

/* ---------- the suburbs: houses with gardens on quiet streets ---------- */
function houseTex(floors) {
  return canvasTex(256, 128 * floors, (g, w, h) => {
    for (let y = 0; y < h; y += 6) { g.fillStyle = y % 12 ? '#ebe6dc' : '#d9d2c4'; g.fillRect(0, y, w, 6); }   // siding boards
    for (let f = 0; f < floors; f++) for (const x of [40, 160]) { const y = f * 128 + 34; g.fillStyle = '#f7f5ef'; g.fillRect(x - 6, y - 6, 68, 64); g.fillStyle = '#2a3446'; g.fillRect(x, y, 56, 52); g.fillStyle = '#5a6f8a'; g.fillRect(x + 4, y + 4, 22, 20); g.fillRect(x + 30, y + 4, 22, 20); g.fillStyle = '#f7f5ef'; g.fillRect(x + 26, y, 4, 52); g.fillRect(x, y + 24, 56, 4); }
  }, true);
}
function roofGeo() {   // a gable roof 1x1x1 (scaled per house)
  const g = new THREE.BufferGeometry(), v = [-.5, 0, -.5, .5, 0, -.5, 0, 1, -.5, -.5, 0, .5, .5, 0, .5, 0, 1, .5];
  const tris = [0, 2, 1, 3, 4, 5, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 4], pos = [], uv = [];
  for (const i of tris) { pos.push(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]); uv.push(v[i * 3 + 2] + .5, v[i * 3 + 1] + v[i * 3] * .0); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
function buildSuburbs() {
  const XS = [-370, -430, -490, -550, -610, -670], ZS = []; for (let z = -300; z <= 300; z += 60) ZS.push(z);
  for (const x of XS) road(line(x, -300, x, 300), 9, 'road');
  for (const z of ZS) road(line(z === 0 ? -322 : -345, z, -670, z), 9, 'road');
  const H1 = [], H2 = [], roofs = [], doors = [], garages = [], drives = [], hedges = [], trees = [], lamps = [];
  const wallCols = [0xf2efe8, 0xe8d8b8, 0xc8d8e0, 0xe0c8c0, 0xd0dcc0, 0xf0e0a8, 0xb8c4d0], roofCols = [0x6a3a2a, 0x3a3a40, 0x5a4a3a, 0x7a2a22, 0x404a5a];
  for (let i = 0; i < XS.length - 1; i++) for (let j = 0; j < ZS.length - 1; j++) {
    const cx = (XS[i] + XS[i + 1]) / 2, cz = (ZS[j] + ZS[j + 1]) / 2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const fx = sx > 0 ? XS[i] : XS[i + 1], face = sx > 0 ? Math.PI / 2 : -Math.PI / 2;   // face the nearer street
      const x = cx + sx * 13, z = cz + sz * 13, two = wr() < .4, w = 10 + wr() * 3, d = 8 + wr() * 2, hgt = two ? 6.4 : 3.6;
      const list = two ? H2 : H1; list.push({ x, z, r:face, w, d, h:hgt, c:wpick(wallCols) });
      roofs.push({ x, z, y:hgt, r:face, w:d + 1.2, d:w + 1, h:2.2 + wr() * 1.2, c:wpick(roofCols) });
      const fdx = Math.sign(fx - x); doors.push({ x:x + fdx * (d / 2 + .02), z:z - 2, r:face });
      garages.push({ x:x + fdx * (d / 2 + .02), z:z + 2.6, r:face });
      drives.push({ x:(x + fx) / 2 + fdx * 1.5, z:z + 2.6, w:Math.abs(fx - x) - d / 2 - 3, r:face });
      colAdd(x - d / 2, x + d / 2, z - w / 2, z + w / 2, hgt + 2, 'house');
      // a hedge along the back and the far side
      hedges.push({ x:x - fdx * 11.5, z, L:24, r:0 }, { x, z:z + sz * 11.8, L:22, r:Math.PI / 2 });
      if (wr() < .85) trees.push({ x:x + fdx * 7, z:z - sz * 7, r:wr() * 6, s:4 + wr() * 2 });
    } }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), C = new THREE.Color(), box = new THREE.BoxGeometry(1, 1, 1);
  const put = (list, geo, mat, fn, cast) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((it, k) => { fn(it, M); im.setMatrixAt(k, M); if (it.c != null) im.setColorAt(k, C.set(it.c).convertSRGBToLinear()); }); im.castShadow = !!cast && SET.q >= 1; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im; };
  const bodyM = f => new THREE.MeshStandardMaterial({ map:houseTex(f), roughness:.85 });
  const placeBody = (it, M) => { e.set(0, it.r, 0); q.setFromEuler(e); M.compose(new V3(it.x, it.h / 2 + .02, it.z), q, new V3(it.w, it.h, it.d)); };
  put(H1, box, bodyM(1), placeBody, true); put(H2, box, bodyM(2), placeBody, true);
  put(roofs, roofGeo(), new THREE.MeshStandardMaterial({ map:ptex('tiles', 1), roughness:.8 }), (it, M) => { e.set(0, it.r + Math.PI / 2, 0); q.setFromEuler(e); M.compose(new V3(it.x, it.y, it.z), q, new V3(it.w, it.h, it.d)); }, true);
  put(doors, box, new THREE.MeshStandardMaterial({ color:0x5a3020, roughness:.5 }), (it, M) => { e.set(0, it.r, 0); q.setFromEuler(e); M.compose(new V3(it.x, 1.1, it.z), q, new V3(1.1, 2.2, .1)); });
  put(garages, box, new THREE.MeshStandardMaterial({ color:0xd8d4cc, roughness:.6, metalness:.2 }), (it, M) => { e.set(0, it.r, 0); q.setFromEuler(e); M.compose(new V3(it.x, 1.2, it.z), q, new V3(3.2, 2.4, .1)); });
  put(drives, box, regMat('conc'), (it, M) => { e.set(0, it.r, 0); q.setFromEuler(e); M.compose(new V3(it.x, .03, it.z), q, new V3(3.4, .04, Math.max(1, it.w))); });
  put(hedges, box, regMat('hedge'), (it, M) => { e.set(0, it.r, 0); q.setFromEuler(e); M.compose(new V3(it.x, .6, it.z), q, new V3(1, 1.2, it.L)); });
  instanced('n-tree_oak', trees.filter((t, i) => i % 2), 1); instanced('n-tree_default', trees.filter((t, i) => !(i % 2)), 1);
  for (const t of trees) colAdd(t.x - .4, t.x + .4, t.z - .4, t.z + .4, 8, 'tree');
  for (const x of XS) for (let z = -270; z <= 270; z += 60) lamps.push({ x:x + 5.5, z, r:-Math.PI / 2 });
  instanced('rd-light-curved', lamps, 10); for (const l of lamps) WORLD.lamps.push(l);
  WORLD.places.suburbs = { x:-520, z:0 };
  addRamp(-685, -30, -Math.PI / 2, 12, 2.6, 6);   // end of the street: off you go
}

/* ---------- the airport, south of the highway ---------- */
function planeMesh(col, small) {
  const g = new THREE.Group(), W = regMat('white'), S = new THREE.MeshStandardMaterial({ color:col, roughness:.4, metalness:.3 }), k = small ? .3 : 1;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2 * k, 2 * k, 30 * k, 20), W); body.rotation.x = Math.PI / 2; g.add(body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(2 * k, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), W); nose.rotation.x = Math.PI / 2; nose.position.z = 15 * k; nose.scale.y = 1.8; g.add(nose);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(2 * k, .6 * k, 8 * k, 20), W); tail.rotation.x = -Math.PI / 2; tail.position.set(0, .6 * k, -19 * k); g.add(tail);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(34 * k, .5 * k, 6 * k), W); wing.position.set(0, -.8 * k, 1 * k); g.add(wing);
  const hs = new THREE.Mesh(new THREE.BoxGeometry(12 * k, .4 * k, 3 * k), W); hs.position.set(0, 1 * k, -20 * k); g.add(hs);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(.5 * k, 7 * k, 5 * k), S); fin.position.set(0, 4.5 * k, -20 * k); fin.rotation.x = -.35; g.add(fin);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.02 * k, 2.02 * k, 28 * k, 20, 1, true, Math.PI * .35, Math.PI * .3), S); stripe.rotation.x = Math.PI / 2; g.add(stripe);
  if (!small) for (const s of [-1, 1]) { const en = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 4, 16), regMat('metal')); en.rotation.x = Math.PI / 2; en.position.set(s * 7, -2, 3); g.add(en); }
  // a row of windows that glow a little
  const wn = new THREE.Mesh(new THREE.CylinderGeometry(2.03 * k, 2.03 * k, 24 * k, 20, 1, true, -Math.PI * .58, Math.PI * .16), new THREE.MeshBasicMaterial({ map:canvasTex(256, 16, (c, w, h) => { c.fillStyle = '#d8dde4'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a3446'; for (let x = 4; x < w; x += 9) c.fillRect(x, 4, 5, 8); }, true) }));
  wn.rotation.x = Math.PI / 2; wn.rotation.y = 0; g.add(wn); const wn2 = wn.clone(); wn2.rotation.z = Math.PI; g.add(wn2);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return g;
}
function buildAirport() {
  const RZ = 540, X0 = -480, X1 = 220;
  // the runway with its markings
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, 45), regMat('asph')); rw.rotation.x = -Math.PI / 2; rw.position.set((X0 + X1) / 2, .02, RZ); rw.receiveShadow = true; scene.add(rw);
  { const uv = rw.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (X1 - X0) / 9, uv.getY(i) * 5); }
  const mk = canvasTex(2048, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f2f0ea';
    g.fillRect(0, 6, w, 4); g.fillRect(0, h - 10, w, 4);   // edges
    for (let x = 140; x < w - 140; x += 60) g.fillRect(x, h / 2 - 2, 32, 4);   // centre dashes
    for (const x0 of [12, w - 52]) for (let y = 16; y < h - 16; y += 12) g.fillRect(x0, y, 40, 7);   // threshold stripes
    g.font = '900 40px system-ui'; g.textAlign = 'center'; g.save(); g.translate(90, h / 2); g.rotate(Math.PI / 2); g.fillText('09', 0, 14); g.restore(); g.save(); g.translate(w - 90, h / 2); g.rotate(-Math.PI / 2); g.fillText('27', 0, 14); g.restore();
    for (const x of [300, w - 340]) { g.fillRect(x, 26, 40, 14); g.fillRect(x, h - 40, 40, 14); } });
  const mm = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, 45), new THREE.MeshStandardMaterial({ map:mk, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 })); mm.rotation.x = -Math.PI / 2; mm.position.copy(rw.position).setY(.04); scene.add(mm);
  REG.roads.push([X0, RZ, X1, RZ, 45]);
  // edge lights
  const lights = []; for (let x = X0; x <= X1; x += 25) lights.push([x, RZ - 23], [x, RZ + 23]);
  const lim = new THREE.InstancedMesh(new THREE.SphereGeometry(.25, 6, 4), new THREE.MeshBasicMaterial({ color:new THREE.Color(2.2, 2, 1.2), toneMapped:false }), lights.length), M = new THREE.Matrix4();
  lights.forEach(([x, z], i) => { M.makeTranslation(x, .3, z); lim.setMatrixAt(i, M); }); scene.add(lim);
  // taxiway, apron and the road in
  road(line(X0 + 40, 470, X1 - 40, 470), 20, 'taxi'); road(line(X0 + 40, 470, X0 + 40, RZ - 20, 10), 20, 'taxi'); road(line(X1 - 40, 470, X1 - 40, RZ - 20, 10), 20, 'taxi');
  const apg = new THREE.PlaneGeometry(360, 70); { const uv = apg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 40, uv.getY(i) * 8); }
  const ap = new THREE.Mesh(apg, regMat('conc')); ap.rotation.x = -Math.PI / 2; ap.position.set(-200, .025, 425); ap.receiveShadow = true; scene.add(ap);
  road(line(-250, 338, -250, 392, 10), 10, 'road');
  // the terminal: a long glass building with a roof that hangs over the front
  const term = new THREE.Group(), tw = 220, tx = -230;
  const gl = new THREE.Mesh(new THREE.BoxGeometry(tw, 12, 20), [regMat('glass'), regMat('glass'), regMat('conc'), regMat('conc'), regMat('glass'), regMat('glass')]); gl.position.set(tx, 6, 372); term.add(gl);
  const mull = canvasTex(512, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#d8dde4'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 2, h); g.fillRect(0, 0, w, 3); g.fillRect(0, h / 2, w, 2); g.fillRect(0, h - 3, w, 3); }, true);
  mull.wrapS = THREE.RepeatWrapping; mull.repeat.set(tw / 32, 1);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(tw, 12), new THREE.MeshStandardMaterial({ map:mull, transparent:true, metalness:.6, roughness:.3 })); f.position.set(tx, 6, 372 + s * 10.05); if (s < 0) f.rotation.y = Math.PI; term.add(f); }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(tw + 10, 1.2, 34), regMat('white')); roof.position.set(tx, 12.6, 378); term.add(roof);
  term.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); scene.add(term);
  colAdd(tx - tw / 2, tx + tw / 2, 362, 382, 13, 'airport');
  const sign = neon('NEON BAY AIRPORT', '#2fe6ff', 30); sign.position.set(tx, 15, 361); sign.rotation.y = Math.PI; scene.add(sign);
  // control tower
  const tower = new THREE.Group(); const sh = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 30, 16), regMat('conc')); sh.position.y = 15; tower.add(sh);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 5.2, 5, 8), regMat('glass')); cab.position.y = 32.5; tower.add(cab);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 1, 8), regMat('white')); top.position.y = 35.5; tower.add(top);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, 8, 6), regMat('dark')); ant.position.y = 40; tower.add(ant);
  tower.position.set(-60, 0, 395); tower.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(tower); colAdd(-64, -56, 391, 399, 36, 'airport');
  // hangars: big curved metal sheds
  for (const hx of [40, 120]) { const hg = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 46, 24, 1, true, -Math.PI / 2, Math.PI), regMat('metal')); hg.material.side = THREE.DoubleSide; hg.rotation.z = Math.PI / 2; hg.rotation.y = Math.PI / 2; hg.position.set(hx, 0, 410); hg.scale.set(1, 1, .7); hg.castShadow = true; scene.add(hg);
    const back = new THREE.Mesh(new THREE.CircleGeometry(20, 24, 0, Math.PI), regMat('metal')); back.position.set(hx, 0, 387); back.scale.y = .7; scene.add(back);
    colAdd(hx - 20, hx - 18, 387, 433, 14, 'airport'); colAdd(hx + 18, hx + 20, 387, 433, 14, 'airport'); colAdd(hx - 20, hx + 20, 386, 389, 14, 'airport'); }
  // parked planes, small planes by the hangars
  for (const [x, col] of [[-320, 0xd8282a], [-240, 0x1f6fd8], [-160, 0x2fbf6f]]) { const p = planeMesh(col); p.position.set(x, 3.2, 430); p.rotation.y = 0; scene.add(p); colAdd(x - 2.5, x + 2.5, 413, 449, 7, 'plane'); colAdd(x - 17, x + 17, 429, 434, 3, 'plane'); }
  for (const [x, col] of [[30, 0xffd23f], [130, 0xff8a3d]]) { const p = planeMesh(col, true); p.position.set(x, 1.1, 445); p.rotation.y = Math.PI; scene.add(p); colAdd(x - 5, x + 5, 440, 450, 2.5, 'plane'); }
  // a fence round it all (see-through wire on posts)
  const fenceT = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(200,205,210,.9)'; g.lineWidth = 2; for (let i = -64; i < 128; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke(); g.beginPath(); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke(); } }); fenceT.wrapS = fenceT.wrapT = THREE.RepeatWrapping;
  const fm = new THREE.MeshStandardMaterial({ map:fenceT, transparent:true, alphaTest:.3, side:THREE.DoubleSide, metalness:.5, roughness:.5 });
  const fence = (x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1), t = fenceT.clone(); t.repeat.set(L / 2.5, 1); t.needsUpdate = true; const m = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.6), fm.clone()); m.material.map = t; m.position.set((x1 + x2) / 2, 1.3, (z1 + z2) / 2); m.rotation.y = -Math.atan2(z2 - z1, x2 - x1); scene.add(m);
    colAdd(Math.min(x1, x2) - .2, Math.max(x1, x2) + .2, Math.min(z1, z2) - .2, Math.max(z1, z2) + .2, 2.6, 'fence'); };
  fence(X0 - 30, 352, -262, 352); fence(-238, 352, X1 + 30, 352); fence(X0 - 30, 352, X0 - 30, 620); fence(X1 + 30, 352, X1 + 30, 620); fence(X0 - 30, 620, X1 + 30, 620);
  WORLD.places.airport = { x:-250, z:400 }; REG.runway = { x0:X0, x1:X1, z:RZ };
  addRamp(-60, 470, Math.PI / 2, 14, 3, 8);   // on the taxiway
  // a plane that taxis out and takes off over the sea every couple of minutes
  const fl = planeMesh(0x8a5ac8); scene.add(fl); REG.fly = { m:fl, t:0 };
}
function regionTick(dt) {
  const F = REG.fly; if (!F) return; F.t = (F.t + dt) % 120; const t = F.t, R = REG.runway, m = F.m;
  // 0-20 s: sit at the end of the runway; 20-40: roll and lift off; 40-70: climb away; then hidden until next time
  let x = R.x0 + 30, y = 3.2, pitch = 0; m.visible = t < 70 && !F.down;
  if (t > 20) { const u = t - 20; x = R.x0 + 30 + .5 * 3.4 * u * u; if (x > R.x0 + 380) { const k = x - (R.x0 + 380); y = 3.2 + k * k * .0016 + k * .05; pitch = Math.min(.22, k * .002); } }
  m.position.set(x, y, R.z); m.rotation.set(0, Math.PI / 2, 0); m.rotateX(-pitch);
  if (t > 20 && t < 45 && camera.position.distanceTo(m.position) < 260) engineRoar(Math.max(0, 1 - camera.position.distanceTo(m.position) / 260));
}
let ROAR = 0; function engineRoar(v) { if (!AC || AC.currentTime < ROAR) return; ROAR = AC.currentTime + .25; noiseShot(.12 * v, .3, 500, 3); }

function buildRegion() { REG.batch = new Map(); buildHighway(); buildSuburbs(); buildHills(); buildAirport(); flushRoads(); addRamp(330, -150, Math.PI, 12, 2.6, 7); addRamp(-120, 330, Math.PI / 2, 12, 2.4, 7); }
