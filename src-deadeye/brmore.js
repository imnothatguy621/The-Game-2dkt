/* ================= Battle Island, fuller: a river with bridges, the Cargo Yard, rocky cliffs,
   tall towers in the middle city, parked cars, streetlamps, low walls, fences and bushes you can hide in.
   Everything uses its own seeded random numbers, so every player builds exactly the same island. ================= */
const BRX = { seed:4242 };
const xr = () => (BRX.seed = (BRX.seed * 16807) % 2147483647) / 2147483647, xrr = (a, b) => a + xr() * (b - a);

/* ---------- little models, made once and drawn with instancing like the Kenney props ---------- */
function xMat(hex, o) { o = o || {}; return SET.q >= 1 ? new THREE.MeshStandardMaterial(Object.assign({ color:hex, roughness:.7, metalness:0 }, o)) : new THREE.MeshLambertMaterial(Object.assign({ color:hex }, o.emissive ? { emissive:o.emissive } : {})); }
function xPart(g, geo, mat, x, y, z, rx, ry, rz) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); g.add(m); return m; }
const BOX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// squash a model's parts into one mesh with vertex colours (keeps draw calls low on iPad)
function xFlat(g, flat) {
  g.updateMatrixWorld(true); const pos = [], nor = [], col = [];
  g.traverse(m => { if (!m.isMesh) return; const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()); geo.applyMatrix4(m.matrixWorld);
    const c = m.material.color.clone(); if (m.material.emissive) c.add(m.material.emissive); if (renderer.outputEncoding === THREE.sRGBEncoding) c.convertSRGBToLinear();   // vertex colours are linear
    const P = geo.attributes.position, N = geo.attributes.normal; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(c.r, c.g, c.b); } geo.dispose(); });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.userData.keep = true;
  const key = flat ? 'vf' : 'v'; BRX[key] = BRX[key] || (SET.q >= 1 ? new THREE.MeshStandardMaterial({ vertexColors:true, roughness:flat ? .9 : .6, metalness:flat ? 0 : .1, flatShading:!!flat }) : new THREE.MeshLambertMaterial({ vertexColors:true, flatShading:!!flat }));
  const out = new THREE.Group(); out.add(new THREE.Mesh(geo, BRX[key])); return out;
}
function xModels() {
  if (BRX.made || !ASSETS.props) return; BRX.made = true;
  const P = ASSETS.props, dark = xMat(0x22252b, { roughness:.9 }), glass = xMat(0x9fd3ff, { roughness:.15, metalness:.2 }), chrome = xMat(0xc9ced6, { roughness:.35, metalness:.5 });
  const head = xMat(0xfff4c2, { emissive:0xffe9a0 }), tail = xMat(0xff4040, { emissive:0x801010 });
  // cars: five paint colours, chunky and friendly
  [0xe74c3c, 0x3b82f6, 0xf5c242, 0xf2f2f2, 0x3fae6a].forEach((c, i) => {
    const g = new THREE.Group(), paint = xMat(c, { roughness:.35, metalness:.15 });
    xPart(g, BOX(1.9, .7, 4.3), paint, 0, .62, 0);
    xPart(g, BOX(1.7, .62, 2.3), glass, 0, 1.28, .15);
    xPart(g, BOX(1.74, .1, 2.2), paint, 0, 1.62, .15);
    for (const z of [-.85, 1.15]) xPart(g, BOX(1.74, .62, .14), paint, 0, 1.28, z);   // pillars
    xPart(g, BOX(2, .22, .2), chrome, 0, .42, -2.16); xPart(g, BOX(2, .22, .2), chrome, 0, .42, 2.16);
    for (const x of [-.65, .65]) { xPart(g, BOX(.38, .16, .06), head, x, .74, -2.16); xPart(g, BOX(.38, .16, .06), tail, x, .74, 2.16); }
    const wh = new THREE.CylinderGeometry(.4, .4, .32, 14);
    for (const [x, z] of [[-.92, -1.35], [.92, -1.35], [-.92, 1.35], [.92, 1.35]]) { xPart(g, wh, dark, x, .4, z, 0, 0, Math.PI / 2); xPart(g, new THREE.CylinderGeometry(.2, .2, .34, 10), chrome, x, .4, z, 0, 0, Math.PI / 2); }
    P['x-car' + i] = xFlat(g);
  });
  // shipping containers with ribbed sides
  [0xc0392b, 0x2e86de, 0x27ae60, 0xe67e22, 0x16a085, 0x8e44ad].forEach((c, i) => {
    const g = new THREE.Group(), m = xMat(c, { roughness:.6, metalness:.25 }), rib = xMat(new THREE.Color(c).multiplyScalar(.75).getHex(), { roughness:.6, metalness:.25 });
    xPart(g, BOX(2.44, 2.59, 6.06), m, 0, 1.295, 0);
    for (let k = 0; k < 14; k++) { const z = -2.8 + k * .43; xPart(g, BOX(2.52, 2.4, .12), rib, 0, 1.3, z); }
    xPart(g, BOX(2.5, .14, 6.1), rib, 0, 2.55, 0); xPart(g, BOX(2.5, .14, 6.1), rib, 0, .07, 0);
    for (const x of [-.45, .45]) xPart(g, BOX(.06, 2.3, .08), chrome, x, 1.3, 3.06);
    P['x-cont' + i] = xFlat(g);
  });
  // streetlamp
  { const g = new THREE.Group(), pole = xMat(0x3a4048, { roughness:.5, metalness:.4 });
    xPart(g, new THREE.CylinderGeometry(.09, .13, 5.2, 8), pole, 0, 2.6, 0); xPart(g, BOX(.1, .1, 1.3), pole, 0, 5.15, .6);
    xPart(g, BOX(.42, .18, .62), pole, 0, 5.05, 1.2); xPart(g, BOX(.34, .06, .5), xMat(0xfff2b0, { emissive:0xffe08a }), 0, 4.95, 1.2);
    xPart(g, new THREE.CylinderGeometry(.22, .26, .3, 8), pole, 0, .15, 0); P['x-lamp'] = xFlat(g); }
  // a big round bush you can hide in
  { const g = new THREE.Group(), lf = [xMat(0x3f8f3a, { roughness:.9, flatShading:true }), xMat(0x4fa346, { roughness:.9, flatShading:true }), xMat(0x2f7a30, { roughness:.9, flatShading:true })];
    // one big leafy dome (from inside it you can see out: its faces only show from outside) and small clumps round the bottom
    const dome = xPart(g, new THREE.IcosahedronGeometry(1.4, 1), lf[1], 0, .95, 0); dome.scale.set(1, .8, 1);
    [[1.15, .4, .35], [-1.1, .42, -.3], [.3, .38, -1.15], [-.35, .4, 1.12]].forEach(([x, y, z], k) => xPart(g, new THREE.IcosahedronGeometry(.55, 0), lf[k % 2 ? 0 : 2], x, y, z));
    P['x-hbush'] = xFlat(g, true); }
  // a gantry crane
  { const g = new THREE.Group(), y = xMat(0xf2c12e, { roughness:.5, metalness:.3 });
    for (const x of [-9, 9]) for (const z of [-1.5, 1.5]) xPart(g, BOX(.7, 16, .7), y, x, 8, z);
    xPart(g, BOX(20, 1.2, 1.2), y, 0, 16.4, -1.5); xPart(g, BOX(20, 1.2, 1.2), y, 0, 16.4, 1.5);
    xPart(g, BOX(2.6, 1.6, 3.6), y, 2, 15.4, 0); xPart(g, new THREE.CylinderGeometry(.04, .04, 8, 4), dark, 2, 10.6, 0);
    for (const x of [-9, 9]) xPart(g, BOX(.5, .5, 3.4), y, x, 1, 0);
    P['x-crane'] = xFlat(g); }
  // a wooden fence piece (4 m) and a stone wall piece (4 m)
  { const g = new THREE.Group(), w = xMat(0xa8743f, { roughness:.9 });
    for (const x of [-1.95, 0, 1.95]) xPart(g, BOX(.16, 1.2, .16), w, x, .6, 0);
    xPart(g, BOX(4, .14, .07), w, 0, .45, 0); xPart(g, BOX(4, .14, .07), w, 0, .95, 0); P['x-fence'] = xFlat(g); }
  { const g = new THREE.Group(), st = xMat(0xa6a092, { roughness:.95, flatShading:true }), st2 = xMat(0x8f8a7d, { roughness:.95 });
    for (let k = 0; k < 5; k++) xPart(g, BOX(.84, .5, .62), k % 2 ? st : st2, -1.6 + k * .8, .25, 0);
    for (let k = 0; k < 4; k++) xPart(g, BOX(.84, .5, .6), k % 2 ? st2 : st, -1.2 + k * .8, .74, 0);
    xPart(g, BOX(4.05, .1, .66), st2, 0, 1.02, 0); P['x-wall'] = xFlat(g, true); }
}

// parked cars: Kenney Car Kit models when they loaded, otherwise the simple ones above
const XCARS = ['c-sedan', 'c-taxi', 'c-hatchback-sports', 'c-police', 'c-van'];
function xCar(i) { return ASSETS.props && ASSETS.props[XCARS[i % 5]] ? XCARS[i % 5] : 'x-car' + (i % 5); }
// parked cars are real cars now: with the car models loaded, each one becomes a drivable vehicle (veh.js)
function xParked(q, x, z, a) { const m = XCARS[q % 5]; if (ASSETS.props && ASSETS.props[m] && typeof VTYPES !== 'undefined') { (BR.vehSpots = BR.vehSpots || []).push([x, z, a + Math.PI, 'p' + (q % 5)]); return; } prop(xCar(q), x, 0, z, 0, a, .9, xCarS(q)); }
function xCarS(i) { return ASSETS.props && ASSETS.props[XCARS[i % 5]] ? 1.5 : 1; }
/* ---------- the river ---------- */
// one river across the island, between the rows of towns, bending around them
function brRiverPlan(towns, H) {
  const GAP = H * .27, zc = GAP * .5, pts = [];
  for (let x = -H - 30; x <= H + 30; x += 40) pts.push([x, zc + 30 * Math.sin(x / 190 + .7) + 14 * Math.sin(x / 63 + 1.3)]);
  for (const p of pts) for (const t of towns) {
    if (Math.abs(t.x - p[0]) > 110) continue; const need = t.big ? 100 : 82;
    if (t.z < zc && p[1] < t.z + need) p[1] = t.z + need; if (t.z > zc && p[1] > t.z - need) p[1] = t.z - need;
  }
  for (let it = 0; it < 2; it++) for (let i = 1; i < pts.length - 1; i++) pts[i][1] = (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4;
  const zs = pts.map(p => p[1]);
  BR.river = { pts, w:20, zc, z0:Math.min(...zs), z1:Math.max(...zs) };
}
// how far a point is from the middle of the river
function brRiverD(x, z) {
  const R = BR.river; if (!R || z < R.z0 - 120 || z > R.z1 + 120) return 1e9;
  const P = R.pts, i = Math.max(0, Math.min(P.length - 2, Math.floor((x - P[0][0]) / 40)));
  let best = 1e9;
  for (let k = Math.max(0, i - 1); k <= Math.min(P.length - 2, i + 1); k++) {
    const [ax, az] = P[k], [bx2, bz] = P[k + 1], dx = bx2 - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
// dig the river bed into the ground's height grid (about 2.8 m deep in the middle)
function brCarveRiver(h, n, res, H) {
  if (!BR.river) return;
  for (let j = 0; j < n; j++) { const z = -H + j * res; if (z < BR.river.z0 - 30 || z > BR.river.z1 + 30) continue;
    for (let i = 0; i < n; i++) { const d = brRiverD(-H + i * res, z); if (d < 17) h[j * n + i] -= 2.8 * (.5 + .5 * Math.cos(Math.PI * d / 17)); } }
}
// the water ribbon along the river
function brRiverWater() {
  const P = BR.river.pts, v = [], idx = [], W = 13, y = 0;
  P.forEach(([x, z], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
    v.push(x + nx * W, y, z + nz * W, x - nx * W, y, z - nz * W); if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, waterMat(0x2f9be0)); m.position.y = -.9; m.userData.water = true; ARENA.add(m); WATER.list.push(m);
}
// a wooden bridge wherever a road crosses the river
function brBridges() {
  const wood = mt(0x9a6a3a, .9), rail = mt(0x6e4a28, .9), P = BR.river.pts; BR.bridges = [];
  for (const [ax, az, bx2, bz] of BR.roads || []) {
    for (let k = 0; k < P.length - 1; k++) {
      const [px, pz] = P[k], [qx, qz] = P[k + 1], rx = bx2 - ax, rz = bz - az, sx = qx - px, sz = qz - pz, den = rx * sz - rz * sx; if (Math.abs(den) < 1e-6) continue;
      const t = ((px - ax) * sz - (pz - az) * sx) / den, u = ((px - ax) * rz - (pz - az) * rx) / den; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const cx = ax + rx * t, cz = az + rz * t, L = Math.hypot(rx, rz), dx = rx / L, dz = rz / L, a = Math.atan2(dx, dz), len = 34;
      BR.bridges.push([cx, cz, a]);
      addGeo(new THREE.BoxGeometry(4.6, .35, len), wood, cx, .15, cz, 0, a, 0);
      for (const sd of [-1, 1]) { const ox = dz * 2.2 * sd, oz = -dx * 2.2 * sd;   // side rails and posts
        addGeo(new THREE.BoxGeometry(.14, .14, len), rail, cx + ox, 1.15, cz + oz, 0, a, 0);
        for (let q = -len / 2; q <= len / 2; q += 3.4) addGeo(new THREE.BoxGeometry(.18, 1.1, .18), rail, cx + ox + dx * q, .8, cz + oz + dz * q, 0, a, 0); }
      for (const q of [-9, 0, 9]) addGeo(new THREE.CylinderGeometry(.35, .35, 3.4, 8), rail, cx + dx * q, -1.6, cz + dz * q);   // legs in the water
      // walkable deck: small square steps along the line (the game's solid boxes cannot turn)
      for (let q = -len / 2; q <= len / 2; q += 1) box(cx + dx * q - 1.3, cx + dx * q + 1.3, -.05, .32, cz + dz * q - 1.3, cz + dz * q + 1.3, null, { hidden:true, pen:0 });
    }
  }
}

/* ---------- the Cargo Yard: containers, a crane, warehouses ---------- */
function brCargoYard(x, z) {
  const conc = mt(0xd2cec4, .95), steel = mt(0xc4ccd6, .7), roofM = mt(0x9aa6b4, .7), loot = (dx, dz, y) => BR.spots.push({ x:x + dx, y:y || 0, z:z + dz }), chest = (dx, dz, y) => BR.chestSpots.push({ x:x + dx, y:y || 0, z:z + dz });
  bx(x - 40, x + 40, -.6, .06, z - 32, z + 32, conc, { curb:false, ao:false, bevel:.04 });   // concrete yard
  // two warehouses with big doors at both ends, crates and a chest inside
  for (const [wx, wz] of [[x - 22, z - 16], [x - 22, z + 16]]) {
    const W = 11, D = 7, Hh = 7.5, t = .4, door = 2.8;
    for (const sd of [-1, 1]) { bx(wx - W, wx + W, 0, Hh, wz + sd * D - t / 2, wz + sd * D + t / 2, steel); }
    for (const sd of [-1, 1]) { const ex = wx + sd * W; bx(ex - t / 2, ex + t / 2, 0, Hh, wz - D, wz - door, steel); bx(ex - t / 2, ex + t / 2, 0, Hh, wz + door, wz + D, steel); bx(ex - t / 2, ex + t / 2, 4.6, Hh, wz - door, wz + door, steel);
      BR.doorZones.push([ex - 3, ex + 3, wz - door, wz + door]); }
    slab(wx - W - .3, wx + W + .3, wz - D - .3, wz + D + .3, Hh + .35, roofM, .35);
    for (let k = 0; k < 4; k++) prop(k % 2 ? 'k-barrel' : 'k-box-large', wx - 7 + k * 4.5, .06, wz + (k % 2 ? 4.5 : -4.5), 1.3, k, .9);
    BR.chestSpots.push({ x:wx, y:.06, z:wz }); BR.spots.push({ x:wx - 5, y:.06, z:wz }, { x:wx + 5, y:.06, z:wz + 1 });
  }
  // rows of containers, some stacked two or three high, with walkways between
  let n = 0;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
    if (xr() < .18) continue;
    const cx = x + 2 + c * 6.4, cz = z - 24 + r * 15 + (c % 2) * 1.2, h = xr() < .25 ? 3 : xr() < .55 ? 2 : 1;
    for (let k = 0; k < h; k++) prop('x-cont' + ((n + k * 2) % 6), cx, .06 + k * 2.59, cz, 0, 0, 0, 1);
    box(cx - 1.22, cx + 1.22, 0, .06 + h * 2.59, cz - 3.03, cz + 3.03, null, { hidden:true, pen:0 }).harv = 'metal';
    if (h > 1) chest(cx - x, cz - z, .06 + h * 2.59); else loot(cx - x - 3.2, cz - z);
    n++;
  }
  // an open container to duck into
  { const ox = x - 6, oz = z; bx(ox - 1.25, ox + 1.25, .06, 2.65, oz - 3.05, oz - 2.85, steel); bx(ox - 1.25, ox - 1.05, .06, 2.65, oz - 3.05, oz + 3.05, mt(0x3d95e8, .7)); bx(ox + 1.05, ox + 1.25, .06, 2.65, oz - 3.05, oz + 3.05, mt(0x3d95e8, .7));
    slab(ox - 1.25, ox + 1.25, oz - 3.05, oz + 3.05, 2.8, mt(0x3d95e8, .7), .15); chest(-6, -1.5, .06); }
  prop('x-crane', x + 18, .06, z - 9, 0, 0, 0, 1); prop('x-crane', x + 18, .06, z + 15, 0, 0, 0, 1);
  for (const [cx, cz] of [[x + 9, z - 9], [x + 27, z - 9], [x + 9, z + 15], [x + 27, z + 15]]) for (const dz of [-1.5, 1.5]) box(cx - .35, cx + .35, 0, 16, cz + dz - .35, cz + dz + .35, null, { hidden:true, pen:0 });   // crane legs
  // fence round the yard with four gates
  for (let k = -9; k <= 9; k++) { const fx = x + k * 4.2; if (Math.abs(k) > 1) { prop('x-fence', fx, .06, z - 33, 0, 0, 0, 1); prop('x-fence', fx, .06, z + 33, 0, 0, 0, 1); box(fx - 2, fx + 2, 0, 1.2, z - 33.1, z - 32.9, null, { hidden:true }); box(fx - 2, fx + 2, 0, 1.2, z + 32.9, z + 33.1, null, { hidden:true }); } }
  for (let k = -7; k <= 7; k++) { const fz = z + k * 4.2; if (Math.abs(k) > 1) { prop('x-fence', x - 41, .06, fz, 0, Math.PI / 2, 0, 1); prop('x-fence', x + 41, .06, fz, 0, Math.PI / 2, 0, 1); box(x - 41.1, x - 40.9, 0, 1.2, fz - 2, fz + 2, null, { hidden:true }); box(x + 40.9, x + 41.1, 0, 1.2, fz - 2, fz + 2, null, { hidden:true }); } }
  for (const [lx, lz] of [[-38, -30], [38, -30], [-38, 30], [38, 30], [0, -30], [0, 30]]) prop('x-lamp', x + lx, .06, z + lz, 0, 0, .3, 1);
  for (let k = 0; k < 3; k++) xParked(k, x - 32 + k * 4, z, 0);
  loot(0, 0); loot(-10, 26); loot(12, -28); loot(30, 3); chest(-34, -26);
  sp(x, 0, z);
}

/* ---------- Granite cliffs: three rocky steps you climb by ramps, with loot at the top ---------- */
function brCliff(x, z, flip) {
  const rock = mt(0xd9c6a2, .95), rock2 = mt(0xc8b48e, .95), grass = mt(0x7cc35a, .95), s = flip ? -1 : 1;
  const tiers = [[36, 30, 7], [26, 20, 6], [15, 12, 5]]; let y = 0, ox = 0;
  tiers.forEach(([w, d, h], i) => {
    const cx = x + ox * s;
    bx(cx - w / 2, cx + w / 2, y, y + h, z - d / 2, z + d / 2, i % 2 ? rock2 : rock, { bevel:.3, curb:false });
    vb(cx - w / 2 + .05, cx + w / 2 - .05, y + h, y + h + .06, z - d / 2 + .05, z + d / 2 - .05, grass, .02);
    // a ramp up the front of this step
    if (i === 0) rp(cx - 4, cx + 12, z - d / 2 - 3.2, z - d / 2, 'x', 0, h, rock2);   // solid wedge ramps, like a path cut into the rock
    else rp(cx - w / 2 + 1, cx - w / 2 + 1 + h / .42, z - d / 2 - 3.1, z - d / 2, 'x', y, y + h, rock2);
    y += h; ox += 2;
  });
  // boulders round the foot, trees and loot on top
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, r = 21 + xr() * 3; if (Math.sin(a) < -.45) continue; /* leave the ramp side clear */ brRock(x + Math.cos(a) * r, z + Math.sin(a) * r * .9, 1.4 + xr() * 1.4, xr); }
  prop('q-Pine_1', x + 3 * s, y, z + 3, 9, 0, .14); prop('q-Pine_2', x - 5 * s, y - 5, z - 7, 8, 1, .14);
  BR.chestSpots.push({ x:x + 4 * s, y, z:z - 1 }, { x:x - 10 * s, y:7, z:z + 12.6 }); BR.spots.push({ x:x + 4 * s, y, z:z + 2 }, { x:x + 16.4 * s, y:7, z:z + 12.6 }, { x:x - 14, y:0, z:z - 19 });
}

// an indoor ramp: a sloped slab with no support pillar or railings (the catwalk ramp adds both)
function xRamp(x0, x1, z0, z1, axis, h0, h1, mat, th) {
  SOLIDS.push({ t:'ramp', x0, x1, z0, z1, axis, h0, h1, y0:0, thick:th });
  const L = axis === 'x' ? x1 - x0 : z1 - z0, W = axis === 'x' ? z1 - z0 : x1 - x0, dh = h1 - h0, len = Math.hypot(L, dh), ang = Math.atan2(dh, L);
  const g = axis === 'x' ? new THREE.BoxGeometry(len, th, W) : new THREE.BoxGeometry(W, th, len);
  if (axis === 'x') addGeo(g, mat, (x0 + x1) / 2, (h0 + h1) / 2 - th / 2, (z0 + z1) / 2, 0, 0, ang);
  else addGeo(g, mat, (x0 + x1) / 2, (h0 + h1) / 2 - th / 2, (z0 + z1) / 2, -ang, 0, 0);
}
/* ---------- tall towers in the middle city: 3 or 4 floors, ramps inside, a flat roof ---------- */
function brTower(cx, cz, floors, door) {
  const W = 12, F = 3.6, wallM = mt([0xe9e2d6, 0xd6e4f0, 0xf0dcd2][floors % 3], .85), trim = mt(0x6b7280, .6), floorM = mt(0xb08860, .85);
  const x0 = cx - W / 2, x1 = cx + W / 2, z0 = cz - W / 2, z1 = cz + W / 2, t = .35;
  (BR.towers || (BR.towers = [])).push({ cx, cz, floors, door });
  // ramps up the west side: two lanes that switch back, so you never walk over a hole
  const lA = [x0 + .4, x0 + 3], lB = [x0 + 3, x0 + 5.6], zl = z0 + 1.6, zh = z0 + 9.6;
  for (let f = 0; f < floors; f++) {
    const y0 = f * F;
    // walls: a band under the windows, a band above, pillars between; the ground floor has a door
    const side = (a0, a1, fixed, axis, hasDoor) => {
      const seg = (p0, p1, ya, yb) => axis === 'x' ? bx(p0, p1, ya, yb, fixed - t / 2, fixed + t / 2, wallM, { curb:false }) : bx(fixed - t / 2, fixed + t / 2, ya, yb, p0, p1, wallM, { curb:false });
      const mid = (a0 + a1) / 2;
      if (hasDoor) { seg(a0, mid - 1.3, y0, y0 + 1); seg(mid + 1.3, a1, y0, y0 + 1); } else seg(a0, a1, y0, y0 + 1);
      seg(a0, a1, y0 + 2.5, y0 + F);
      for (const p of [a0, a0 + 3.4, a1 - 3.4 - .9, a1 - .9]) if (!hasDoor || Math.abs(p + .45 - mid) > 1.8) seg(p, p + .9, y0 + 1, y0 + 2.5);
      if (hasDoor) { seg(mid - 2.2, mid - 1.3, y0 + 1, y0 + 2.5); seg(mid + 1.3, mid + 2.2, y0 + 1, y0 + 2.5); }
    };
    side(x0, x1, z0, 'x', f === 0 && door === 0); side(x0, x1, z1, 'x', f === 0 && door === 1);
    side(z0 + t / 2, z1 - t / 2, x0, 'z', false); side(z0 + t / 2, z1 - t / 2, x1, 'z', f === 0 && door === 2);
    // the floor above (or the roof), with a hole over the ramp you come up
    const yT = y0 + F, lane = f % 2 ? lB : lA;
    const fl = (a, b, c, d) => { if (b - a > .05 && d - c > .05) slab(a, b, c, d, yT, f === floors - 1 ? trim : floorM, .3); };
    fl(x0, lane[0], z0, z1); fl(lane[1], x1, z0, z1); fl(lane[0], lane[1], z0, zl); fl(lane[0], lane[1], zh, z1);
    // the ramp: even floors go up toward +z, odd floors back toward -z
    if (f % 2 === 0) xRamp(lane[0], lane[1], zl, zh, 'z', y0 + .02, yT, trim, .25); else xRamp(lane[0], lane[1], zl, zh, 'z', yT, y0 + .02, trim, .25);
    // a chest and loot on every floor
    BR.chestSpots.push({ x:x1 - 2, y:y0 + (f ? 0 : .02), z:z1 - 2 }); BR.spots.push({ x:cx + 2, y:y0 + .02, z:cz }, { x:x1 - 2.5, y:y0 + .02, z:z0 + 2.5 });
    prop('f-table', cx + 2.5, y0 + .02, cz - 2, 0, 0, .8, .19);
  }
  // roof railing you can hide behind, and a loot spot up top
  const yR = floors * F;
  bx(x0, x1, yR, yR + 1, z0, z0 + .3, trim, { curb:false }); bx(x0, x1, yR, yR + 1, z1 - .3, z1, trim, { curb:false }); bx(x1 - .3, x1, yR, yR + 1, z0, z1, trim, { curb:false }); bx(x0, x0 + .3, yR, yR + 1, zh + .3, z1, trim, { curb:false });
  BR.chestSpots.push({ x:cx + 2, y:yR, z:cz + 2 });
  const dz = door === 0 ? [cx - 1.5, cx + 1.5, z0 - 4, z0] : door === 1 ? [cx - 1.5, cx + 1.5, z1, z1 + 4] : [x1, x1 + 4, cz - 1.5, cz + 1.5]; BR.doorZones.push(dz);
}

/* ---------- placed before the towns are filled in, so houses, trees and hills keep clear ---------- */
function brExtrasEarly(towns, H) {
  BRX.seed = 4242; xModels(); BR.towers = [];
  brRiverPlan(towns, H);
  const far = (x, z, d) => towns.every(t => Math.hypot(t.x - x, t.z - z) > d) && brRiverD(x, z) > 80 && (BR.roads || []).every(([ax, az, bx2, bz]) => { const dx = bx2 - ax, dz = bz - az, L2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); return Math.hypot(x - ax - dx * t, z - az - dz * t) > 55; });
  // the Cargo Yard
  for (let i = 0; i < 400; i++) { const x = xrr(-H * .7, H * .7), z = xrr(-H * .7, H * .7); if (!far(x, z, 190)) continue;
    brCargoYard(x, z); BR.pois.push({ n:'Cargo Yard', x, z, big:true, r:60 }); break; }
  // four Granite Cliffs
  const CN = ['Granite Cliffs', 'Eagle Bluff', 'Thunder Rock', 'Echo Ledge']; let c = 0;
  for (let i = 0; i < 600 && c < 4; i++) { const x = xrr(-H * .85, H * .85), z = xrr(-H * .85, H * .85); if (!far(x, z, 170) || BR.pois.some(p => Math.hypot(p.x - x, p.z - z) < 260)) continue;
    brCliff(x, z, c % 2); BR.pois.push({ n:CN[c], x, z, big:false, lm:'cliff', r:34 }); c++; }
  // towers round the middle city
  const C = towns[0]; let k = 0;
  for (const a of [.8, 2.4, 3.9, 5.5]) { const r = 60, x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r;
    const dx = C.x - x, dz = C.z - z, door = dx > 0 && Math.abs(dx) > Math.abs(dz) ? 2 : dz > 0 ? 1 : 0;
    if (!brFree(x - 7, x + 7, z - 7, z + 7)) continue; brTower(x, z, 3 + (k++ % 2), door); }
  BRX.city = C;
}

/* ---------- after the trees: water, bridges, cars, lamps, walls, fences and hiding bushes ---------- */
function brExtrasLate(H) {
  if (BR.river) { brRiverWater(); brBridges(); }
  // keep trees out of the middle city's tower ring next time round (they were placed by distance, so just mark it)
  const towns = BR.pois.filter(p => !p.lm && p.n !== 'Cargo Yard');
  // streetlamps and parked cars along the roads near towns
  for (const [ax, az, bx2, bz] of BR.roads || []) {
    const L = Math.hypot(bx2 - ax, bz - az), dx = (bx2 - ax) / L, dz = (bz - az) / L, a = Math.atan2(dx, dz);
    for (let q = 30, side = 1; q < L - 30; q += 32, side = -side) {
      const nearT = q < 160 || q > L - 160, x = ax + dx * q + dz * 2.9 * side, z = az + dz * q - dx * 2.9 * side;
      if (brRiverD(x, z) < 22 || !brDoorClear(x - .5, x + .5, z - .5, z + .5)) continue;
      if (nearT && floorAt(x, z, 1) < .3) prop('x-lamp', x, 0, z, 0, a + (side > 0 ? -Math.PI / 2 : Math.PI / 2), .25, 1);
      if (xr() < (nearT ? .3 : .08)) { const cx = ax + dx * (q + 12) + dz * 3.4 * side, cz = az + dz * (q + 12) - dx * 3.4 * side; if (brRiverD(cx, cz) > 24 && brFree(cx - 2.3, cx + 2.3, cz - 2.3, cz + 2.3)) { const q = Math.floor(xr() * 5); xParked(q, cx, cz, a); }; }
    }
  }
  // in and around each town: cars, low stone walls, fences and hiding bushes
  for (const t of towns) {
    const big = t.big;
    for (let k = 0; k < (big ? 5 : 3); k++) { const a = xr() * 6.283, r = big ? 28 + xr() * 6 : 20 + xr() * 4, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r;
      if (brFree(x - 2.4, x + 2.4, z - 2.4, z + 2.4)) { const q = Math.floor(xr() * 5); xParked(q, x, z, a + Math.PI / 2); }; }
    for (let k = 0; k < (big ? 10 : 7); k++) { const a = k / (big ? 10 : 7) * 6.283 + xr() * .4, r = (big ? 52 : 38) + xr() * 8, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r;
      const along = Math.abs(Math.sin(a)) > Math.abs(Math.cos(a)), w = along ? [x - 2.1, x + 2.1, z - .35, z + .35] : [x - .35, x + .35, z - 2.1, z + 2.1];
      if (!brFree(w[0] - .5, w[1] + .5, w[2] - .5, w[3] + .5) || brRiverD(x, z) < 20) continue;
      const kind = k % 3 === 1 ? 'x-fence' : 'x-wall', y = WORLD.hills ? terrainH(x, z) : 0;
      prop(kind, x, 0, z, 0, along ? 0 : Math.PI / 2, 0, 1); box(w[0], w[1], y, y + (kind === 'x-wall' ? 1.05 : 1.2), w[2], w[3], null, { hidden:true });
      if (k % 2 === 0) BR.spots.push({ x:x + (along ? 0 : 1.6), y:0, z:z + (along ? 1.6 : 0) });
      if (xr() < .7) brHideBush(x + (along ? 3.6 : 1.8), z + (along ? 1.8 : 3.6));
    }
  }
  // hiding bushes out in the fields too
  for (let i = 0; i < 2500 && (BR.hb || []).length < 520; i++) { const x = xrr(-H + 20, H - 20), z = xrr(-H + 20, H - 20);
    if (BR.pois.some(p => Math.hypot(p.x - x, p.z - z) < (p.r || (p.big ? 50 : 30))) || brRiverD(x, z) < 15 || !brDoorClear(x - 1.4, x + 1.4, z - 1.4, z + 1.4)) continue;
    brHideBush(x, z); if (i % 3 === 0) brHideBush(x + 2.6, z + xrr(-1, 1)); }
  propFlush();
}
function brHideBush(x, z) {
  prop('x-hbush', x, 0, z, 0, xr() * 6, 0, 1 + xr() * .15);
  (BR.hb || (BR.hb = [])).push([x, z]); const k = Math.floor(x / 50) + ',' + Math.floor(z / 50); (BR.hbg || (BR.hbg = new Map())).has(k) || BR.hbg.set(k, []); BR.hbg.get(k).push([x, z]);
}
function brInBush(e) {
  if (!BR.hbg) return false; const x = e.pos.x, z = e.pos.z, L = BR.hbg.get(Math.floor(x / 50) + ',' + Math.floor(z / 50)); if (!L) return false;
  if (e.pos.y - (WORLD.hills ? terrainH(x, z) : 0) > .6) return false;
  for (const [bx2, bz] of L) if ((bx2 - x) ** 2 + (bz - z) ** 2 < .95 * .95) return true; return false;
}
// clear the old hiding-bush list when a new island is built
{ const _cw = brClearWorld; brClearWorld = function () { BR.hb = []; BR.hbg = new Map(); BR.bridges = []; return _cw.apply(this, arguments); }; }
// standing in a bush hides you from bots further than 7 m, until you shoot
const HIDE = { t:0 };
{
  const _ff = fireShot;
  fireShot = function (owner, w, org, dir, mz, spread, power) { const e = M.ents.get(owner); if (e) e.shotAt = performance.now(); return _ff.apply(this, arguments); };
}
function brHideTick(dt) {
  if (!G.rules.br) { document.body.classList.remove('inbush'); return; } HIDE.t -= dt; if (HIDE.t > 0) return; HIDE.t = .15; const now = performance.now();
  for (const e of M.ents.values()) { if (!e.alive || e.inBus || e.sky) { e.hid = false; continue; } e.hid = brInBush(e) && !(now - (e.shotAt || 0) < 1500); }
  const el = $('hideTag'); if (el) el.hidden = !ME.hid; document.body.classList.toggle('inbush', !!ME.hid);
}
// in the river: you wade slower
{
  const _mp = movePlayer;
  movePlayer = function (dt, pad) {
    const r = _mp(dt, pad);
    const wet = G.rules.br && BR.river && ME.pos.y < -.7 && !ME.mantle;
    if (wet) { const sp = Math.hypot(ME.vel.x, ME.vel.z); if (sp > 5.5) { ME.vel.x *= 5.5 / sp; ME.vel.z *= 5.5 / sp; } }
    if (wet && !ME.wet) sfx('land', .4); ME.wet = wet;
    return r;
  };
}
{ const _lt = brLiveTick; brLiveTick = function (dt) { _lt(dt); brHideTick(dt); }; }
// leaving a match: no leftover bush overlay
{ const _em = endMatch; endMatch = function () { document.body.classList.remove('inbush'); const el = $('hideTag'); if (el) el.hidden = true; return _em.apply(this, arguments); }; }
