/* ================= the city: Neon Bay. A grid of streets with Kenney City Kit buildings,
   palm-lined beach and harbour on the east, parks, and the special places (bank, jewellery store,
   police station, your hideout, the helipad). The same seed builds the same city for every player. ================= */
const WORLD = { half:900, step:70, n:9, lines:[], blocks:[], places:{}, beachX:300, seaX:365, lamps:[] };
let wseed = 1234567;
const wr = () => (wseed = (wseed * 16807) % 2147483647) / 2147483647, wpick = a => a[(wr() * a.length) | 0];
const BLD_K = 13, BLDI = {};   // buildings to draw, by model   // 1 Kenney building unit = 13 m
const SMALL = ['cm-building-a', 'cm-building-b', 'cm-building-c', 'cm-building-d', 'cm-building-f', 'cm-building-g', 'cm-building-h', 'cm-building-i'];
const WIDE = ['cm-building-e', 'cm-building-j', 'cm-building-k', 'cm-building-l', 'cm-building-m', 'cm-building-n'];
const TALL = ['cm-building-skyscraper-a', 'cm-building-skyscraper-b', 'cm-building-skyscraper-c', 'cm-building-skyscraper-d', 'cm-building-skyscraper-e'];

/* ---------- neon signs ---------- */
function neon(text, col, w, glow) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = 512; cv.height = 128;
  g.fillStyle = 'rgba(10,6,20,.85)'; g.fillRect(0, 0, 512, 128); g.strokeStyle = col; g.lineWidth = 8; g.strokeRect(8, 8, 496, 112);
  g.font = '900 72px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = col; g.shadowBlur = 24; g.fillStyle = '#fff'; g.fillText(text, 256, 68); g.fillStyle = col; g.globalAlpha = .55; g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map:t, toneMapped:false, color:new THREE.Color(1, 1, 1).multiplyScalar(glow || 1.6), side:THREE.DoubleSide }));
  return m;
}
// a glowing ring on the ground (heist spots, hideout, mission markers)
function ringMark(col) {
  const g = new THREE.Group(); g.userData.ring = true;
  const r = new THREE.Mesh(new THREE.RingGeometry(2.2, 3, 40), new THREE.MeshBasicMaterial({ color:col, toneMapped:false, transparent:true, opacity:.85, side:THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.y = .25; g.add(r);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 5, 32, 1, true), new THREE.MeshBasicMaterial({ color:col, toneMapped:false, transparent:true, opacity:.18, side:THREE.DoubleSide, depthWrite:false })); c.position.y = 2.6; g.add(c);
  g.userData.ring = r; return g;
}

/* ---------- ground, sea and sky details ---------- */
function groundTex(base, line) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${line},${Math.random() * .12})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
}
const SEA = { mat:null };
function buildGround() {
  const H = WORLD.half;
  const grass = ptex('grass', H * 2 / 7, true), gn = ptex('grass_n', H * 2 / 7);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, H * 2), new THREE.MeshStandardMaterial({ map:grass, normalMap:gn, color:0x6a9450, roughness:1, envMapIntensity:.6 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  const sandT = groundTex('#e6c27e', '120,90,40'); sandT.repeat.set(10, 90);
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.seaX + 40 - WORLD.beachX, H * 2), new THREE.MeshStandardMaterial({ map:sandT, roughness:1 })); sand.rotation.x = -Math.PI / 2; sand.position.set((WORLD.beachX + WORLD.seaX + 40) / 2, .03, 0); sand.receiveShadow = true; scene.add(sand);
  // the sea: gently moving waves with a sunset shine
  SEA.mat = new THREE.ShaderMaterial({ transparent:true, uniforms:{ uT:{ value:0 }, uSun:{ value:SUN } }, fog:false,
    vertexShader:'varying vec3 vW; uniform float uT; void main(){ vec3 p = position; vec4 w = modelMatrix * vec4(p,1.); w.y += sin(w.x*.08+uT*1.3)*.25 + cos(w.z*.06+uT)*.2; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader:`varying vec3 vW; uniform float uT; uniform vec3 uSun;
      void main(){ vec3 V = normalize(cameraPosition - vW); float f = pow(1. - max(V.y,0.), 3.);
        vec3 n = normalize(vec3(sin(vW.x*.3+uT*2.)*.08 + sin(vW.z*.21-uT)*.06, 1., cos(vW.z*.27+uT*1.7)*.08));
        vec3 R = reflect(-V, n); float s = pow(max(dot(R, uSun), 0.), 120.);
        vec3 deep = vec3(.04,.22,.42), shal = vec3(.1,.55,.65), sky = vec3(1.,.62,.5);
        float shore = smoothstep(${(WORLD.seaX + 25).toFixed(1)}, ${(WORLD.seaX - 2).toFixed(1)}, vW.x);
        vec3 c = mix(deep, shal, shore*.8); c = mix(c, sky, f*.55) + vec3(1.,.8,.55) * s * 2.5;
        c = mix(c, vec3(1.), shore * smoothstep(.55,.9,sin(vW.z*.15+uT*2.)) * .25);
        float d = length(cameraPosition.xz - vW.xz); c = mix(c, vec3(.95,.62,.48), smoothstep(400.,1500.,d));
        gl_FragColor = vec4(c, .93); }` });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1800, 2400, 60, 60), SEA.mat); sea.rotation.x = -Math.PI / 2; sea.position.set(WORLD.seaX + 880, -.4, 0); scene.add(sea);
  // far mountain ranges all round the land side: a ring of noisy ridges that fade into the haze
  { const segs = 220, rows = 6, pos = [], col = [], idx = [], c0 = new THREE.Color(0x5e5a78), c1 = new THREE.Color(0x9a8aa8);
    for (let i = 0; i <= segs; i++) { const a = Math.PI * .42 + i / segs * Math.PI * 1.16, ca = Math.cos(a), sa = Math.sin(a);
      let n = 0, A = 1, F = 3; for (let k = 0; k < 4; k++) { n += (Math.sin(a * F * 7.1 + k * 1.7) * .5 + .5) * (Math.sin(a * F * 3.3 + k) * .5 + .5) * A; A *= .5; F *= 2.2; }
      const top = 120 + n * 260;
      for (let r = 0; r <= rows; r++) { const t = r / rows, R = 1500 - t * 260, y = (1 - Math.pow(1 - t, 1.6)) * top - 10; pos.push(ca * R, y, sa * R * 1.05); const c = c0.clone().lerp(c1, t * .35); col.push(c.r, c.g, c.b); } }
    for (let i = 0; i < segs; i++) for (let r = 0; r < rows; r++) { const a = i * (rows + 1) + r, b = a + rows + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide })); scene.add(m); }
}

/* ---------- streets: see buildStreets2 in gfx.js ---------- */
function onRoad(x, z) { for (const a of WORLD.lines) { if (Math.abs(x - a) < 5 && z > WORLD.lo && z < WORLD.hi) return true; if (Math.abs(z - a) < 5 && x > WORLD.lo && x < WORLD.hi) return true; } return false; }

/* ---------- blocks and buildings ---------- */
function bldSize(name) { const src = ASSETS.parts[name]; if (!src) return [1, 1, 1]; const b = new THREE.Box3().setFromObject(src); return [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z, b]; }
function placeBuilding(name, x, z, face, k, tag) {
  k = k || BLD_K; const [w, h, d] = bldSize(name); if (!ASSETS.parts[name]) return null; const o = null;
  (BLDI[name] || (BLDI[name] = [])).push({ x, y:.2, z, r:face, s:k });   // drawn later, instanced
  const turned = Math.abs(Math.sin(face)) > .5, hw = (turned ? d : w) * k / 2, hd = (turned ? w : d) * k / 2;
  colAdd(x - hw, x + hw, z - hd, z + hd, h * k + .2, tag || 'bld');
  return { o, x, z, hw, hd, h:h * k, face };
}
// direction the front of a building should face so it looks at the nearest street
function faceTo(x, z, cx, cz) { const dx = x - cx, dz = z - cz; return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? Math.PI / 2 : -Math.PI / 2) : (dz > 0 ? 0 : Math.PI); }
function frontOf(b, dist) { return { x:b.x + Math.sin(b.face) * (Math.max(b.hw, b.hd) + dist), z:b.z + Math.cos(b.face) * (Math.max(b.hw, b.hd) + dist) }; }
const SIGNS = [['PIZZA', '#ff5a3d'], ['ARCADE', '#c56bff'], ['TACOS', '#ffd23f'], ['DONUTS', '#ff6fb3'], ['SURF', '#2fe6ff'], ['HOTEL', '#7dff9a'], ['DINER', '#ff3fa4'], ['MUSIC', '#4e7bff'], ['GYM', '#ff8a3d'], ['CINEMA', '#ffd23f']];
function signOn(b, text, col, wide) {
  const s = neon(text, col, wide || Math.min(14, Math.max(b.hw, b.hd) * 1.6)); const f = frontOf(b, .3);
  s.position.set(f.x, Math.min(b.h - 2, 7.5), f.z); s.rotation.y = b.face; scene.add(s); return s;
}
function buildBlocks() {
  const L = WORLD.lines, sideW = 60;
  const conc = new THREE.MeshStandardMaterial({ color:0x9e97a3, roughness:.95 }), curbM = new THREE.MeshStandardMaterial({ color:0x8d8690, roughness:.9 });
  const pav = [], curbs = [];
  // special blocks (block index = column, row)
  const SPEC = { '5,3':'bank', '2,5':'jewel', '3,2':'police', '6,6':'hideout', '1,1':'park', '6,2':'park', '3,6':'park', '7,4':'beachfront', '5,6':'guns', '6,5':'hospital', '0,6':'turf', '1,0':'office', '4,6':'clothes' };
  for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < L.length - 1; j++) {
    const cx = (L[i] + L[i + 1]) / 2, cz = (L[j] + L[j + 1]) / 2, type = SPEC[i + ',' + j] || (Math.abs(cx) < 80 && Math.abs(cz) < 80 ? 'down' : wr() < .12 ? 'park' : 'city');
    const B = { i, j, cx, cz, type, blds:[] }; WORLD.blocks.push(B);
    pav.push({ x:cx, z:cz });
    if (type === 'park') { buildPark(B); continue; }
    const q = 15;   // quadrant offsets
    if (type === 'down') {
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = cx + a * q, z = cz + b * q; const n = wpick(TALL), bl = placeBuilding(n, x, z, faceTo(x, z, cx, cz), 14); if (bl) B.blds.push(bl); }
      continue;
    }
    if (['bank', 'jewel', 'police', 'hideout', 'guns', 'hospital', 'turf', 'office', 'clothes'].includes(type)) { buildSpecial(B); continue; }
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = cx + a * q, z = cz + b * q, n = wr() < .3 ? wpick(WIDE) : wpick(SMALL), [w, , d] = bldSize(n), big = Math.max(w, d) * BLD_K > 27;
      const bl = placeBuilding(n, x, z, faceTo(x, z, cx, cz), big ? 27 / Math.max(w, d) : BLD_K); if (bl) { B.blds.push(bl); if (wr() < .35) { const s = wpick(SIGNS); signOn(bl, s[0], s[1]); } }
    }
  }
  const M = new THREE.Matrix4(); buildPavements();
  // street lamps along every block edge
  const lamps = [];
  for (const B of WORLD.blocks) for (const s of [-1, 1]) for (const t of [-20, 0, 20]) { lamps.push({ x:B.cx + s * 29, z:B.cz + t, r:s > 0 ? -Math.PI / 2 : Math.PI / 2 }); lamps.push({ x:B.cx + t, z:B.cz + s * 29, r:s > 0 ? Math.PI : 0 }); }
  instanced('rd-light-curved', lamps, 10); WORLD.lamps = lamps;
  for (const l of lamps) colAdd(l.x - .3, l.x + .3, l.z - .3, l.z + .3, 6, 'lamp');
  // glowing lamp heads (one instanced mesh, bloom makes them shine)
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(.35, 8, 6), new THREE.MeshBasicMaterial({ color:new THREE.Color(1.8, 1.4, .9), toneMapped:false }), lamps.length);
  lamps.forEach((l, k) => { M.makeTranslation(l.x + Math.sin(l.r) * 1.9, 6.3, l.z + Math.cos(l.r) * 1.9); head.setMatrixAt(k, M); }); scene.add(head);
}
function buildPark(B) {
  const P = [], bushes = [];
  for (let k = 0; k < 9; k++) P.push({ x:B.cx + rnd(-24, 24), z:B.cz + rnd(-24, 24), r:wr() * 6, s:.75 + wr() * .35, t:wpick(['nt-tree_palm', 'nt-tree_palmBend', 'nt-tree_palmTall', 'nt-tree_palmDetailedTall']) });
  for (const p of P) { colAdd(p.x - .5, p.x + .5, p.z - .5, p.z + .5, 10, 'tree'); (WORLD.palms = WORLD.palms || []).push(p); }
  for (let k = 0; k < 10; k++) bushes.push({ x:B.cx + rnd(-26, 26), z:B.cz + rnd(-26, 26), r:wr() * 6, s:1.2 + wr() });
  (WORLD.bushes = WORLD.bushes || []).push(...bushes);
  const gm = new THREE.Mesh(new THREE.BoxGeometry(56, .1, 56), new THREE.MeshStandardMaterial({ color:0x5fae46, roughness:1 })); gm.position.set(B.cx, .22, B.cz); gm.receiveShadow = true; scene.add(gm);
}
function buildSpecial(B) {
  const { cx, cz, type } = B, x = cx, z = cz;
  if (type === 'bank') {
    const b = placeBuilding('cm-building-n', x, z + 6, 0, 16, 'bank'); signOn(b, 'BANK', '#7dff9a', 22);
    const f = frontOf(b, 3.5); WORLD.places.bank = { x:f.x, z:f.z, b, n:'Neon Bay Bank', cash:5000, stars:3, t:9, col:0x7dff9a };
  } else if (type === 'jewel') {
    const b = placeBuilding('cm-building-k', x, z + 8, 0, 16, 'jewel'); signOn(b, 'DIAMONDS', '#2fe6ff', 20);
    const f = frontOf(b, 3.5); WORLD.places.jewel = { x:f.x, z:f.z, b, n:'Sparkle Diamonds', cash:2500, stars:2, t:6, col:0x2fe6ff };
    for (const [a, c] of [[-1, -1], [1, -1]]) placeBuilding(wpick(SMALL), x + a * 15, z + c * 15, faceTo(x + a * 15, z + c * 15, cx, cz));
  } else if (type === 'police') {
    const b = placeBuilding('cm-building-j', x, z - 8, Math.PI, 16, 'police'); signOn(b, 'POLICE', '#4e7bff', 18);
    const f = frontOf(b, 4); WORLD.places.police = { x:f.x, z:f.z, b };
    WORLD.places.copPark = [{ x:x - 12, z:z + 18 }, { x:x, z:z + 18 }, { x:x + 12, z:z + 18 }];
    WORLD.places.heliCop = { x:x + 18, z:z + 4 };
  } else if (type === 'hideout') {
    const b = placeBuilding('cm-building-e', x, z - 10, Math.PI, 16, 'hide'); signOn(b, 'GARAGE', '#ff3fa4', 16);
    const f = frontOf(b, 4); WORLD.places.hideout = { x:f.x, z:f.z, b };
    for (const [a, c] of [[-1, 1], [1, 1]]) placeBuilding(wpick(SMALL), x + a * 15, z + c * 15, faceTo(x + a * 15, z + c * 15, cx, cz));
  } else if (type === 'guns') {
    const b = placeBuilding('cm-building-c', x, z + 8, 0, 14, 'guns'); signOn(b, 'GUN SHOP', '#ff5a3d', 14);
    const f = frontOf(b, 3); WORLD.places.guns = { x:f.x, z:f.z, b }; const m = ringMark(0xff5a3d); m.position.set(f.x, 0, f.z); scene.add(m);
    for (const [a, c] of [[-1, -1], [1, -1]]) placeBuilding(wpick(SMALL), x + a * 15, z + c * 15, faceTo(x + a * 15, z + c * 15, cx, cz));
  } else if (type === 'clothes') {
    const b = placeBuilding('cm-building-e', x, z + 8, 0, 14, 'clothes'); signOn(b, 'FASHION', '#ff6fb3', 14);
    const f = frontOf(b, 3); WORLD.places.clothes = { x:f.x, z:f.z, b }; const m = ringMark(0xff6fb3); m.position.set(f.x, 0, f.z); scene.add(m);
    for (const [a, c] of [[-1, -1], [1, -1]]) placeBuilding(wpick(SMALL), x + a * 15, z + c * 15, faceTo(x + a * 15, z + c * 15, cx, cz));
  } else if (type === 'hospital') {
    const b = placeBuilding('cm-building-g', x, z - 8, Math.PI, 16, 'hosp'); signOn(b, 'HOSPITAL', '#ff6f8a', 16);
    const f = frontOf(b, 4); WORLD.places.hospital = { x:f.x, z:f.z, b };
    for (const [a, c] of [[-1, 1], [1, 1]]) placeBuilding(wpick(SMALL), x + a * 15, z + c * 15, faceTo(x + a * 15, z + c * 15, cx, cz));
  } else if (type === 'turf') {   // the Vipers' hangout: two buildings at the back, an open lot with crates in front
    for (const a of [-1, 1]) { const b = placeBuilding(wpick(SMALL), x + a * 15, z - 15, 0); if (b && a < 0) signOn(b, 'VIPERS', '#57e07a', 12); }
    WORLD.places.turf = { x, z:z + 6 }; crates(x, z + 10, 7);
  } else if (type === 'office') {
    const b = placeBuilding('cm-building-m', x, z - 14, 0, 14, 'office'); if (b) signOn(b, 'VIPER CO.', '#57e07a', 14);
    WORLD.places.office = { x, z:z - 6 }; crates(x, z + 8, 9);
  }
}
// wooden crates and pallets to hide behind
function crates(x, z, n) {
  const M = new THREE.MeshStandardMaterial({ map:ptex('planks', .5), color:0xb08250, roughness:.75 }), geo = new THREE.BoxGeometry(1.6, 1.4, 1.6);
  const im = new THREE.InstancedMesh(geo, M, n), Mx = new THREE.Matrix4();
  for (let k = 0; k < n; k++) { const a = k / n * 6.28 + wr(), r = 6 + wr() * 10, cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r * .7, ry = wr() * 1.5; Mx.makeRotationY(ry); Mx.setPosition(cx, .9, cz); im.setMatrixAt(k, Mx); colAdd(cx - 1, cx + 1, cz - 1, cz + 1, 1.6, 'crate'); }
  im.castShadow = im.receiveShadow = true; scene.add(im);
}
// the docks: rows of shipping containers on the sand south of the pier
function buildDocks() {
  const x0 = 318, z0 = 30, cols = [0x2f6db5, 0xc0442e, 0xd8a23a, 0x3c8c4e, 0x7a4a9a, 0xd06a24];
  const stripe = canvasTex(64, 64, (g, w, h) => { for (let i = 0; i < w; i += 8) { g.fillStyle = '#ddd'; g.fillRect(i, 0, 4, h); g.fillStyle = '#999'; g.fillRect(i + 4, 0, 4, h); } });
  stripe.wrapS = stripe.wrapT = THREE.RepeatWrapping; stripe.repeat.set(4, 1);
  const geo = new THREE.BoxGeometry(2.5, 2.6, 6.1); const list = [];
  for (const [dx, dz, r, up] of [[0, 0, 0, 0], [0, 7, 0, 0], [0, 7, 0, 1], [10, 2, 0, 0], [10, 14, 0, 0], [22, 4, 0, 0], [22, 4, 0, 1], [22, 11, 0, 0], [4, 26, 1, 0], [14, 30, 1, 0], [14, 30, 1, 1], [24, 26, 1, 0], [0, 44, 0, 0], [0, 51, 0, 0], [12, 46, 0, 0], [24, 48, 0, 0], [24, 55, 0, 0], [24, 55, 0, 1], [10, 58, 1, 0]]) list.push({ x:x0 + dx, z:z0 + dz, r:r * Math.PI / 2, up });
  const byCol = {}; list.forEach((c, k) => (byCol[k % cols.length] = byCol[k % cols.length] || []).push(c));
  for (const [k, L] of Object.entries(byCol)) { const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color:cols[k], map:stripe, roughness:.55, metalness:.4 }), L.length), Mx = new THREE.Matrix4();
    L.forEach((c, i) => { Mx.makeRotationY(c.r); Mx.setPosition(c.x, 1.3 + c.up * 2.6, c.z); im.setMatrixAt(i, Mx); }); im.castShadow = im.receiveShadow = true; scene.add(im); }
  for (const c of list) if (!c.up) { const hw = c.r ? 3.05 : 1.25, hd = c.r ? 1.25 : 3.05; colAdd(c.x - hw, c.x + hw, c.z - hd, c.z + hd, list.some(o => o.up && o.x === c.x && o.z === c.z) ? 5.2 : 2.6, 'crate'); }
  WORLD.places.docks = { x:x0 + 12, z:z0 + 28 };
  const s = neon('VIPER DOCKS', '#57e07a', 10); s.position.set(x0 - 4, 5, z0 + 28); s.rotation.y = -Math.PI / 2; scene.add(s);
}

/* ---------- the beach, the pier and the harbour ---------- */
function buildBeach() {
  const palms = [], X0 = WORLD.beachX + 8, X1 = WORLD.seaX - 8;
  for (let z = -480; z <= 480; z += 22) { palms.push({ x:X0 + wr() * 6, z:z + rnd(-5, 5), r:wr() * 6, s:.8 + wr() * .3, t:wpick(['nt-tree_palm', 'nt-tree_palmBend', 'nt-tree_palmTall']) }); if (wr() < .5) palms.push({ x:X1 - wr() * 10, z:z + rnd(-8, 8), r:wr() * 6, s:.7 + wr() * .3, t:'nt-tree_palmShort' }); }
  for (const p of palms) colAdd(p.x - .5, p.x + .5, p.z - .5, p.z + .5, 10, 'tree');
  (WORLD.palms = WORLD.palms || []).push(...palms);
  // parasols on the sand
  const par = []; for (let k = 0; k < 40; k++) par.push({ x:rnd(X0 + 10, X1 - 4), z:rnd(-470, 470), r:wr() * 6, s:1 }); instanced('cm-detail-parasol-a', par.filter((_, i) => i % 2), 10); instanced('cm-detail-parasol-b', par.filter((_, i) => !(i % 2)), 10);
  // the pier: a wooden walkway out to the boats and the helipad
  const wood = new THREE.MeshStandardMaterial({ color:0x9a6a3a, roughness:.85 });
  const pz = 120, deck = new THREE.Mesh(new THREE.BoxGeometry(90, .6, 12), wood); deck.position.set(WORLD.seaX + 35, .1, pz); deck.receiveShadow = deck.castShadow = true; scene.add(deck);
  for (let x = WORLD.seaX - 5; x < WORLD.seaX + 80; x += 8) for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, 4, 8), wood); p.position.set(x, -1.6, pz + s * 5.5); scene.add(p); }
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, .6, 32), new THREE.MeshStandardMaterial({ color:0x3a3f4a, roughness:.8 })); pad.position.set(WORLD.seaX + 86, .1, pz); scene.add(pad);
  const H = neon('H', '#ffd23f', 8); H.rotation.x = -Math.PI / 2; H.position.set(WORLD.seaX + 86, .45, pz); scene.add(H);
  WORLD.places.pier = { x0:WORLD.seaX - 12, x1:WORLD.seaX + 95, z0:pz - 6, z1:pz + 6, pad:{ x:WORLD.seaX + 86, z:pz } };
  WORLD.places.boats = [{ x:WORLD.seaX + 20, z:pz + 14 }, { x:WORLD.seaX + 40, z:pz + 14 }, { x:WORLD.seaX + 20, z:pz - 14 }, { x:WORLD.seaX + 55, z:pz - 14 }];
}
// how high the ground is here (pavements, the pier), and whether it is sea
function floorY(x, z) {
  const P = WORLD.places.pier; if (P && x > P.x0 && x < P.x1 && z > P.z0 && z < P.z1) return .4;
  if (P && Math.hypot(x - P.pad.x, z - P.pad.z) < 9) return .4;
  if (x > WORLD.seaX) return -.4 - Math.min(2, (x - WORLD.seaX) * .1);
  { const rf = typeof regionFloor === 'function' ? regionFloor(x, z) : null; if (rf != null) return rf; }
  if (x < WORLD.lo || x > WORLD.hi || z < WORLD.lo || z > WORLD.hi) return 0;
  for (const B of WORLD.blocks) if (Math.abs(x - B.cx) < 30 && Math.abs(z - B.cz) < 30) return .2;
  return 0;
}
function isSea(x, z) { const P = WORLD.places.pier; if (P && x > P.x0 && x < P.x1 && z > P.z0 && z < P.z1) return false; return x > WORLD.seaX + 2; }

/* ---------- build everything ---------- */
function buildWorld() {
  wseed = 1234567; for (const k in BLDI) delete BLDI[k]; upgradeMaterials(); makeEnv(); buildGround(); buildStreets2(); buildBlocks(); buildBeach(); buildDocks(); buildRegion(); buildFurniture();
  // tone down sky reflections on the city itself (more contrast, less haze)
  const seen = new Set(); scene.traverse(o => { const m = o.material; if (m && m.isMeshStandardMaterial && !seen.has(m)) { seen.add(m); m.envMapIntensity *= .55; } });
  drawBuildings(BLDI);   // the city's buildings, with proper facades
  for (const [n, list] of Object.entries(BLDI)) instanced(n, list, 1, 300);
  for (const [t, list] of Object.entries((WORLD.palms || []).reduce((a, p) => ((a[p.t] = a[p.t] || []).push(p), a), {}))) instanced(t, list, 10);
  if (WORLD.bushes) instanced('nt-plant_bushLarge', WORLD.bushes, 10);
  // markers at the heist spots and the hideout
  for (const k of ['bank', 'jewel']) { const P = WORLD.places[k]; if (!P) continue; P.mark = ringMark(P.col); P.mark.position.set(P.x, 0, P.z); scene.add(P.mark); }
  jobsInit();
  const H = WORLD.places.hideout; if (H) { H.mark = ringMark(0xff3fa4); H.mark.position.set(H.x, 0, H.z); scene.add(H.mark); }
}
