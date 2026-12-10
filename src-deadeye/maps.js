/* ================= maps: 30 arenas + 7 big variants + the original Foundry =================
   Every map is organised as Geometry, Cover, Decor, Hazards and Spawns. Units from the design brief are
   halved into metres (a "110x130" arena is 55 x 65 m). Big variants scale the footprint 1.75x and add a
   flanking tier. Spawns: team 0 on the negative side of WORLD.teamAxis, team 1 on the positive side. */
let K = 1;                                   // footprint scale: TIGHT squeezes roomy maps, Big variants grow
// every map was laid out roomy; these squeeze the empty space out so fights happen sooner
const TIGHT = { arena:.9, backrooms:.85, battleground:.6, bridge:.75, chess:.8, construction:.8, crossroads:.6, delta:.8, dimension:.85, docks:.7, graveyard:.75, iceberg:.85, museum:.8, onyx:.9, playground:.85, sandbox:.85, range:.6, splash:.85, station:.7, editor:.85, village:.75, westown:.75, gate:.8, factory:.75, colosseum:.6, obstacle:.85 };
const BIGK = 1.3;
const S = v => v * K;
const MC = {};
const mt = (hex, r, m, lib) => MC['m' + hex + r + m + lib] || (MC['m' + hex + r + m + lib] = worldMat(lib || ((m || 0) >= .3 ? 'metal' : 'plaster'), 0, hex, r == null ? .85 : r, m || 0, lib ? 1 : .45));
const glow = hex => MC['g' + hex] || (MC['g' + hex] = new THREE.MeshBasicMaterial({ color:hex }));
const tmat = (key, base, line, n, size, r) => MC['t' + key] || (MC['t' + key] = worldMat(panelTex(base, line, n), size || 3, 0xffffff, r == null ? .85 : r));
const HILLS_ = [];

/* ---------- builder helpers (all x/z go through S() so Big variants scale) ---------- */
function bx(x0, x1, y0, y1, z0, z1, m, o) { return box(S(Math.min(x0, x1)), S(Math.max(x0, x1)), y0, y1, S(Math.min(z0, z1)), S(Math.max(z0, z1)), m, o); }
function bc(cx, cz, w, d, y0, h, m, o) { return bx(cx - w / 2, cx + w / 2, y0, y0 + h, cz - d / 2, cz + d / 2, m, o); }
function rp(x0, x1, z0, z1, axis, h0, h1, m, th) { return ramp(S(x0), S(x1), S(z0), S(z1), axis, h0, h1, m, th); }
function vb(x0, x1, y0, y1, z0, z1, m, b) { vbox(S(x0), S(x1), y0, y1, S(z0), S(z1), m, b); }
function cover(cx, cz, len, axis, h, m, cap) { return axis === 'x' ? bc(cx, cz, len, .7, 0, h || 1.25, m || MAT.wall, { cap:cap, bevel:.06 }) : bc(cx, cz, .7, len, 0, h || 1.25, m || MAT.wall, { cap:cap, bevel:.06 }); }
function coverAt(cx, cz, len, axis, y0, h, m) { return axis === 'x' ? bc(cx, cz, len, .7, y0, h || 1.15, m || MAT.metal) : bc(cx, cz, .7, len, y0, h || 1.15, m || MAT.metal); }
function slab(x0, x1, z0, z1, y, m, th) { return bx(x0, x1, y - (th || .5), y, z0, z1, m || MAT.metal, { curb:false, ao:false }); }
function cylV(cx, cz, r, y0, h, m, seg, rTop) { addGeo(new THREE.CylinderGeometry(rTop == null ? r : rTop, r, h, seg || 14), m, S(cx), y0 + h / 2, S(cz)); }
function cylS(cx, cz, r, y0, h, m, seg, rTop) { cylV(cx, cz, r, y0, h, m, seg, rTop); const q = r * .78 / K; return bx(cx - q, cx + q, y0, y0 + h, cz - q, cz + q, m, { hidden:true }); }
function coneV(cx, cz, r, y0, h, m, seg) { addGeo(new THREE.ConeGeometry(r, h, seg || 10), m, S(cx), y0 + h / 2, S(cz)); }
function sphV(cx, y, cz, r, m) { addGeo(new THREE.SphereGeometry(r, 14, 10), m, S(cx), y, S(cz)); }
function beam(a, b, r, m) { const A = new V3(S(a[0]), a[1], S(a[2])), B = new V3(S(b[0]), b[1], S(b[2])), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), 6); const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize()); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)); addGeo(g, m, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); }
function plane(y, x0, x1, z0, z1, m) { const p = new THREE.Mesh(new THREE.PlaneGeometry(S(x1 - x0), S(z1 - z0)), m); p.rotation.x = -Math.PI / 2; p.position.set(S((x0 + x1) / 2), y, S((z0 + z1) / 2)); ARENA.add(p); return p; }
function floorMesh(hx, hz, m) { plane(0, -hx - 2, hx + 2, -hz - 2, hz + 2, m || MAT.floor).receiveShadow = SET.shadows; }
function ground(x0, x1, z0, z1, y, m) { return bx(x0, x1, (y || 0) - 1.2, y || 0, z0, z1, m || MAT.floor, { curb:false, ao:false, bevel:.12 }); }
function perim(hx, hz, h, m, cap) {
  bx(-hx - 1, hx + 1, 0, h, -hz - 1, -hz, m, { pen:0, cap }); bx(-hx - 1, hx + 1, 0, h, hz, hz + 1, m, { pen:0, cap });
  bx(-hx - 1, -hx, 0, h, -hz, hz, m, { pen:0, cap }); bx(hx, hx + 1, 0, h, -hz, hz, m, { pen:0, cap });
}
function invisWalls(hx, hz, h) { for (const [a, b, c, d] of [[-hx - 1, hx + 1, -hz - 1, -hz], [-hx - 1, hx + 1, hz, hz + 1], [-hx - 1, -hx, -hz, hz], [hx, hx + 1, -hz, hz]]) bx(a, b, -30, h || 30, c, d, null, { hidden:true, pen:0 }); }
function padTo(x, z, y, tx, tz, ty, apex) {
  x = S(x); z = S(z); tx = S(tx); tz = S(tz);
  const g = GRAV.v, top = Math.max(y, ty) + (apex || 3), vy = Math.sqrt(2 * g * (top - y)), T = vy / g + Math.sqrt(2 * (top - ty) / g);
  pad(x, z, y, (tx - x) / T, vy, (tz - z) / T);
}
function tpPad(x, z, y, tx, ty, tz) {
  PADS.push({ x:S(x), z:S(z), y, r:1.4, tp:[S(tx), ty + .05, S(tz)] });
  addGeo(new THREE.CylinderGeometry(1.5, 1.6, .2, 28), MAT.metal, S(x), y + .1, S(z));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, .14, 8, 32), glow(0xa66bff)); ring.rotation.x = Math.PI / 2; ring.position.set(S(x), y + 1.6, S(z)); ARENA.add(ring); PADS[PADS.length - 1].arrow = ring;
  addGeo(new THREE.CylinderGeometry(1.25, 1.25, .05, 28), glow(0xc9a6ff), S(x), y + .22, S(z));
}
function zipPad(x, z, y, tx, ty, tz) {
  PADS.push({ x:S(x), z:S(z), y, r:1.2, zip:[S(tx), ty, S(tz)] });
  addGeo(new THREE.CylinderGeometry(1.2, 1.3, .16, 20), MAT.metal, S(x), y + .08, S(z));
  addGeo(new THREE.CylinderGeometry(.95, .95, .05, 20), MAT.yellow, S(x), y + .18, S(z));
  beam([x, y + 3.2, z], [tx, ty + 3.2, tz], .05, mt(0x30343b, .4, .6));
  for (const p of [[x, y, z], [tx, ty, tz]]) { vb(p[0] - .12, p[0] + .12, p[1], p[1] + 3.4, p[2] - .12, p[2] + .12, MAT.steel, .03); }
}
function sp(x, y, z) { SPAWNS.push([S(x), y, S(z)]); }
function hill(x, y, z, r) { HILLS_.push({ x:S(x), y, z:S(z), r:r * clamp(K, .85, 1.4) }); }
const sym4 = f => { for (const [a, b] of M4(true, true)) f(a, b); };
const sym2 = f => { for (const a of [1, -1]) f(a); };
function tree(x, z, s, snow) { s = s || 1; cylS(x, z, .35 * s, 0, 2.2 * s, mt(0x6b4a2f, .9)); const L = mt(snow ? 0x2f5d4a : 0x3f7d43, .9); coneV(x, z, 1.9 * s, 1.8 * s, 2.6 * s, L); coneV(x, z, 1.5 * s, 3.4 * s, 2.2 * s, L); coneV(x, z, 1.0 * s, 4.8 * s, 1.8 * s, snow ? mt(0xf4f8fb, .9) : L); }
function deadTree(x, z) { const W = mt(0x3b3238, .95); cylS(x, z, .3, 0, 4.2, W, 8, .18); beam([x, 2.6, z], [x + 1.4, 3.8, z + .3], .1, W); beam([x, 3.2, z], [x - 1.1, 4.4, z - .4], .09, W); beam([x, 3.8, z], [x + .2, 5.1, z + 1], .07, W); }
function crate(cx, cz, sz, y0, m) { sz = sz || 1.6; const M_ = m || mt(0xb07a45, .8); bc(cx, cz, sz, sz, y0 || 0, sz, M_, { bevel:.05 }); vb(cx - sz / 2 - .03, cx + sz / 2 + .03, (y0 || 0) + sz * .45, (y0 || 0) + sz * .55, cz - sz / 2 - .03, cz + sz / 2 + .03, mt(0x7a5230, .8), .01); }
function gable(x0, x1, z0, z1, y, h, m, axis) {     // pitched roof on a building (axis = ridge direction)
  if (axis === 'x') { const zm = (z0 + z1) / 2; rp(x0, x1, z0, zm, 'z', y, y + h, m); rp(x0, x1, zm, z1, 'z', y + h, y, m); }
  else { const xm = (x0 + x1) / 2; rp(x0, xm, z0, z1, 'x', y, y + h, m); rp(xm, x1, z0, z1, 'x', y + h, y, m); }
}
function windows(x0, x1, z, y0, y1, step, m) { for (let x = x0; x + 1.4 <= x1; x += step) vb(x, x + 1.4, y0, y1, z - .04, z + .04, m || mt(0x2c3e55, .2, .3), .01); }
function windowsZ(x, z0, z1, y0, y1, step, m) { for (let z = z0; z + 1.4 <= z1; z += step) vb(x - .04, x + .04, y0, y1, z, z + 1.4, m || mt(0x2c3e55, .2, .3), .01); }

/* ---------- breakable tiles ---------- */
const TILES = { list:[], grid:{}, mesh:null, dummy:new THREE.Object3D() };
function tilesUnder(p) { const out = []; const gx = Math.floor(p.x / 2), gz = Math.floor(p.z / 2); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const g = TILES.grid[(gx + a) * 1000 + gz + b]; if (g) out.push(...g); } return out; }
function tileGrid(x0, z0, n, m, size, y, cols) {
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const tx = x0 + i * size, tz = z0 + j * size;
    const s = box(S(tx) + .04, S(tx + size) - .04, y - .6, y, S(tz) + .04, S(tz + size) - .04, null, { hidden:true, curb:false, ao:false });
    s.tile = TILES.list.length; s.pen = 1;
    const T_ = { i:TILES.list.length, s, x:S(tx + size / 2), z:S(tz + size / 2), y, w:S(size) - .08, col:cols[(i + j * 3) % cols.length], t:0, back:0 }; TILES.list.push(T_);
    const k = Math.floor(T_.x / 2) * 1000 + Math.floor(T_.z / 2); (TILES.grid[k] = TILES.grid[k] || []).push(T_);
  }
}
function tilesFlush() {
  if (!TILES.list.length) return;
  const g = chamferBox(1, .6, 1, .06), m = new THREE.MeshLambertMaterial({ color:0xffffff });
  const im = new THREE.InstancedMesh(g, m, TILES.list.length);
  TILES.list.forEach((t, i) => { TILES.dummy.position.set(t.x, t.y - .3, t.z); TILES.dummy.scale.set(t.w, 1, t.w); TILES.dummy.updateMatrix(); im.setMatrixAt(i, TILES.dummy.matrix); im.setColorAt(i, new THREE.Color(t.col)); });
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  ARENA.add(im); TILES.mesh = im;
}
function tileSet(i, on, fromNet) {
  const t = TILES.list[i]; if (!t || !!t.s.off === !on) return;
  t.s.off = !on; t.t = 0; t.back = on ? 0 : 8;
  TILES.dummy.position.set(t.x, t.y - .3, t.z); TILES.dummy.scale.set(on ? t.w : 0, on ? 1 : 0, on ? t.w : 0); TILES.dummy.updateMatrix();
  TILES.mesh.setMatrixAt(i, TILES.dummy.matrix); TILES.mesh.instanceMatrix.needsUpdate = true;
  if (!on) { burst(new V3(t.x, t.y, t.z), t.col, 10, 5, .6, 1.2); if (!fromNet) NET.send({ t:'fx', k:'tile', i, by:M.gid('me') }); }
}
function tilesTick(dt) {
  if (!TILES.list.length) return;
  TILES.list.forEach((t, i) => { if (t.s.off) { t.back -= dt; if (t.back <= 0) tileSet(i, true, true); } });
  // standing on a tile for half a second breaks it (only for things this device controls)
  for (const e of M.ents.values()) {
    if (!e.alive || !e.onGround || !M.owns(e.id)) continue;
    for (const t of tilesUnder(e.pos)) { if (t.s.off) continue; if (Math.abs(e.pos.x - t.x) < t.w / 2 && Math.abs(e.pos.z - t.z) < t.w / 2 && Math.abs(e.pos.y - t.y) < .1) { t.t += dt; if (e.bot && t.t > .35) { e.bot.holdT = 0; if (e.bot.state === 'hold') e.bot.state = 'roam'; } if (t.t > 1) tileSet(t.i, false); } }
  }
}

/* ---------- themes ---------- */
const THEMES = {
  day:     { tex:['concrete','plaster','metal'], sky:[0x3f7fd0, 0xd8e9f8], fog:[0xc9dcef, 70, 220], hemi:[0xdce9fb, 0x6f6656, .62], sun:[0xfff1dc, .95, [-30, 60, 25]], floor:['#a39c90', '#a59f94', 2], wall:['#ebe6dc', '#d9d3c8', 1], slate:['#3f6ea8', '#3a6399', 1], trim:0xf2a33a },
  clean:   { tex:['tiles','plaster','concrete'], sky:[0x8fb7e6, 0xf3f6fa], fog:[0xeef2f7, 60, 200], hemi:[0xffffff, 0x9aa0a8, .75], sun:[0xffffff, .8, [-20, 60, 30]], floor:['#8e9bb0', '#97a3b6', 4], wall:['#e6eaf0', '#e3e6ea', 1], slate:['#4f6d96', '#46628a', 1], trim:0xff8a2e },
  backrooms:{ cloud:0, tex:['carpet','plaster','plaster'], sky:[0x6e6640, 0x9c9260], fog:[0xb7a86a, 12, 70], hemi:[0xfff3c4, 0x7a6a3a, .85], sun:[0xfff6d0, .25, [0, 60, 0]], floor:['#a39466', '#93865a', 6], wall:['#d8c879', '#c8b867', 6], slate:['#c4b46a', '#b4a45c', 6], trim:0x8a7c48 },
  snow:    { tex:['snow','rock','stone'], sky:[0x7ea9d8, 0xeef4fa], fog:[0xe8eff6, 80, 280], hemi:[0xf2f7ff, 0x9fb4c8, .8], sun:[0xffffff, .9, [-40, 50, 30]], floor:['#f3f7fb', '#e1e9f1', 2], wall:['#cfe4f4', '#b8d3ea', 1], slate:['#a9c7e0', '#95b8d6', 1], trim:0x8fb3cf },
  pit:     { cloud:0xffd9c0, tex:['dirt','stone','metal'], sky:[0x5d4a7a, 0xe0a87a], fog:[0xc9a07c, 50, 160], hemi:[0xffe0c4, 0x5a4a50, .65], sun:[0xffcf9a, .95, [30, 40, -20]], floor:['#a0785a', '#8f6a4f', 2], wall:['#4b4f58', '#43474f', 1], slate:['#3d4049', '#353840', 1], trim:0xe8772e },
  bridge:  { tex:['asphalt','concrete','metal'], sky:[0x5f86b8, 0xd7e3ee], fog:[0xc5d3e0, 60, 230], hemi:[0xdde8f5, 0x55606b, .65], sun:[0xfff3e0, .9, [40, 50, -30]], floor:['#55595f', '#4b4f55', 2], wall:['#c9ccd1', '#b8bcc2', 1], slate:['#6d7682', '#626b77', 1], trim:0x8b939d },
  chess:   { rampTrim:false, tex:['planks','planks','planks'], sky:[0x6c7fa8, 0xe9e4da], fog:[0xddd7cc, 70, 230], hemi:[0xfff8ec, 0x6d6152, .7], sun:[0xfff1dc, .9, [-30, 60, 20]], floor:['#2d2a27', '#2d2a27', 1], wall:['#5a3d28', '#4e3523', 1], slate:['#5a3d28', '#4e3523', 1], trim:0x3a2818 },
  build:   { tex:['concrete','concrete','metal'], sky:[0x4f8bd6, 0xe9eef3], fog:[0xd9e2ea, 70, 230], hemi:[0xe9f0fb, 0x7a6e5e, .65], sun:[0xfff1dc, 1, [-30, 60, 25]], floor:['#a79f92', '#958d80', 2], wall:['#d7d2c8', '#c5bfb3', 1], slate:['#79828e', '#6d7682', 1], trim:0x5b636e },
  grass:   { tex:['grass','stone','stone'], sky:[0x4d8fd6, 0xdbeaf5], fog:[0xcfe0ee, 90, 300], hemi:[0xe8f3ff, 0x5d6e45, .7], sun:[0xfff1dc, 1, [-30, 60, 25]], floor:['#6f9a55', '#679050', 3], wall:['#a5a29a', '#97948c', 1], slate:['#7d7a73', '#706d66', 1], trim:0x5e5b55 },
  scifi:   { cloud:0x8aa0c0, tex:['tiles','plaster','metal'], sky:[0x1d2b48, 0x6b88b0], fog:[0x5c7392, 60, 220], hemi:[0xd8e6ff, 0x39414f, .7], sun:[0xdff0ff, .8, [-20, 60, 30]], floor:['#c9d2dc', '#b6c0cc', 4], wall:['#e8edf2', '#d4dbe3', 2], slate:['#7d8a99', '#717e8d', 1], trim:0x4f5c6c },
  void:    { cloud:0x7a55b8, tex:['tiles','plaster','metal'], sky:[0x150a2e, 0x6b3fa0], fog:[0x3a2560, 60, 220], hemi:[0xd8c8ff, 0x2a1a40, .7], sun:[0xe6d8ff, .8, [-30, 60, 20]], floor:['#c8c2dc', '#b4aed0', 2], wall:['#e6e2f2', '#d2cde6', 1], slate:['#6b5f8a', '#5f547c', 1], trim:0x8a6bd6 },
  docks:   { cloud:0xffd9c0, tex:['asphalt','plaster','metal'], sky:[0x3c5fa8, 0xffb27a], fog:[0xe8b99a, 70, 240], hemi:[0xffd9b8, 0x5a5560, .62], sun:[0xffc48a, 1, [50, 25, -30]], floor:['#6f7277', '#5f6267', 2], wall:['#d9d2c6', '#c4bcae', 1], slate:['#46566b', '#3d4b5e', 1], trim:0x3d4b5e },
  grave:   { rampTrim:false, cloud:0x6a5c8a, tex:['grass','stone','stone'], sky:[0x1c1830, 0x5b4a7a], fog:[0x463c5e, 30, 150], hemi:[0xb9b0e6, 0x2a2a30, .75], sun:[0xc9c4ff, .6, [-30, 50, 20]], floor:['#4b5a3a', '#435234', 2], wall:['#8f8a86', '#827d79', 1], slate:['#2c2a33', '#25232b', 1], trim:0x5e5a64 },
  ice:     { tex:['snow','rock','rock'], sky:[0x5e86b6, 0xd6e6f2], fog:[0xbfd4e6, 60, 220], hemi:[0xeef6ff, 0x5d7891, .75], sun:[0xffffff, .9, [-30, 50, 25]], floor:['#e9f3fb', '#d6e7f4', 2], wall:['#c8e4f6', '#b0d6ef', 1], slate:['#9cc6e6', '#88b8dd', 1], trim:0x6fa4cf },
  museum:  { rampTrim:false, tex:['marble','plaster','marble'], sky:[0x9db8d8, 0xf2efe8], fog:[0xece6da, 60, 200], hemi:[0xfffaf0, 0x8c8070, .8], sun:[0xfff6e6, .7, [-20, 60, 25]], floor:['#efebe4', '#ddd6cb', 2], wall:['#efe6d6', '#e0d5c2', 1], slate:['#c9b99c', '#b9a98c', 1], trim:0xb89a62 },
  onyx:    { cloud:0x5c2a1c, tex:['rock','rock','rock'], sky:[0x1a0d0a, 0x5c1d0c], fog:[0x3a1208, 30, 140], hemi:[0xffb48a, 0x3a1008, .55], sun:[0xff8a4a, .7, [0, 50, 0]], floor:['#24222a', '#1d1b22', 1], wall:['#2c2a33', '#25232b', 1], slate:['#1d1b22', '#17151b', 1], trim:0xff6a1a },
  play:    { tex:['grass','planks','planks'], sky:[0x4d98e6, 0xe2f0fa], fog:[0xd6e8f5, 80, 260], hemi:[0xeef7ff, 0x6a7d4a, .75], sun:[0xfff6e0, 1, [-30, 60, 25]], floor:['#79b35c', '#71a856', 3], wall:['#c99a62', '#b88a55', 1], slate:['#a87c4c', '#9a7044', 1], trim:0x8a6238 },
  sand:    { tex:['sand','planks','planks'], sky:[0x5fa8e8, 0xf6e8cc], fog:[0xf1e2c4, 80, 260], hemi:[0xfff5e0, 0xb59a6a, .75], sun:[0xfff3d8, 1.05, [35, 60, 10]], floor:['#e6cf9e', '#dcc390', 1], wall:['#c99a62', '#b88a55', 1], slate:['#b4864f', '#a67a46', 1], trim:0x8a6238 },
  range:   { tex:['dirt','concrete','concrete'], sky:[0x5a92d6, 0xe8eef0], fog:[0xd8e0e4, 100, 340], hemi:[0xeef4fb, 0x7a7356, .7], sun:[0xfff1dc, 1, [-30, 60, 25]], floor:['#9b9a7a', '#918f70', 3], wall:['#bdbab2', '#aeaba3', 1], slate:['#8a877f', '#7d7a73', 1], trim:0x6b6860 },
  splash:  { tex:['tiles','plaster','tiles'], sky:[0x46a6ff, 0xe6f6ff], fog:[0xd8eefa, 80, 260], hemi:[0xffffff, 0x7fb4c8, .8], sun:[0xfffaf0, 1, [-30, 60, 25]], floor:['#e9e4d8', '#d9d3c5', 3], wall:['#ffffff', '#eef2f5', 1], slate:['#7cc8e8', '#6ab9db', 1], trim:0x2b8fd6 },
  west:    { rampTrim:false, cloud:0xffd2b0, tex:['dirt','planks','planks'], sky:[0x4a5ea8, 0xffa865], fog:[0xe7b28a, 70, 260], hemi:[0xffd8b0, 0x6a5040, .65], sun:[0xffb878, 1.05, [50, 22, -30]], floor:['#c99a68', '#bb8d5d', 2], wall:['#a8743f', '#986836', 1], slate:['#7a5535', '#6c4a2d', 1], trim:0x5a3d24 },
  editor:  { tex:['panel','plaster','plaster'], sky:[0x8ab4e8, 0xf4f8fc], fog:[0xe8eef5, 80, 280], hemi:[0xffffff, 0x8a9099, .8], sun:[0xffffff, .8, [-30, 60, 25]], floor:['#8f9399', '#80848a', 4], wall:['#b9bdc3', '#aaaeb4', 1], slate:['#9ea2a8', '#8f9399', 1], trim:0x6f7379 },
  village: { rampTrim:false, tex:['snow','planks','stone'], sky:[0x7d9ec8, 0xe6edf4], fog:[0xdfe7ef, 60, 220], hemi:[0xf2f6ff, 0x8a8f99, .75], sun:[0xfff1e0, .85, [-30, 45, 25]], floor:['#f2f6fa', '#e2e9f0', 2], wall:['#8a5a36', '#7a4e2e', 1], slate:['#9aa1aa', '#8c939c', 1], trim:0x5e4030 },
  factory: { tex:['concrete','metal','metal'], sky:[0x6d7c8f, 0xc9cfd6], fog:[0xa9b2bc, 50, 200], hemi:[0xe6ecf2, 0x55595f, .7], sun:[0xfff6e6, .8, [-20, 60, 25]], floor:['#7d8186', '#71757a', 3], wall:['#c4c7cb', '#b4b8bd', 1], slate:['#5d6670', '#535b64', 1], trim:0xf2c230 },
  colosseum:{ rampTrim:false, tex:['sand','stone','granite'], sky:[0x5a8fd0, 0xf3e6cf], fog:[0xeadcc2, 90, 300], hemi:[0xfff5e2, 0xb09a72, .75], sun:[0xfff1d8, 1.05, [30, 60, 15]], floor:['#e3c99a', '#d8bd8c', 1], wall:['#d8c7a8', '#c9b796', 1], slate:['#c4b08c', '#b5a17e', 1], trim:0x9a8460 },
  obstacle:{ tex:['tiles','plaster','rubber'], sky:[0x3a7fd6, 0xeaf4ff], fog:[0xcfe2f5, 90, 320], hemi:[0xf2f8ff, 0x7b8596, .75], sun:[0xffffff, .95, [-30, 60, 25]], floor:['#e4e9ef', '#d0d7df', 2], wall:['#f2f4f7', '#e2e6eb', 1], slate:['#8fa0b5', '#8091a6', 1], trim:0xff7a1a },
  tiles:   { cloud:0xb8c8f0, tex:['granite','plaster','metal'], sky:[0x2a3a6a, 0x9ab6e6], fog:[0x7d92c0, 70, 240], hemi:[0xf0f4ff, 0x3a4060, .75], sun:[0xffffff, .85, [-30, 60, 25]], floor:['#8a93a6', '#7c8598', 2], wall:['#d8dde6', '#c8ced8', 1], slate:['#5a6478', '#4e586c', 1], trim:0x4e586c },
  grid:    { tex:['panel','plaster','plaster'], sky:[0x4f95ea, 0xf0f6fc], fog:[0xe4edf6, 160, 560], hemi:[0xffffff, 0x8a8f96, .8], sun:[0xffffff, .9, [-30, 60, 25]], floor:['#9aa0a7', '#7f858c', 8], wall:['#b9bec4', '#aab0b6', 1], slate:['#9aa0a7', '#8c9299', 1], trim:0x6f757c },
};
function applyTheme(T) {
  skyColors(T.sky[0], T.sky[1]);
  scene.fog.color.setHex(T.fog[0]); scene.fog.near = T.fog[1]; scene.fog.far = T.fog[2];
  HEMI.color.setHex(T.hemi[0]); HEMI.groundColor.setHex(T.hemi[1]); HEMI.intensity = T.hemi[2] * .72;   // softer fill + stronger sun = real light and shadow contrast
  MOON.color.setHex(T.sun[0]); MOON.intensity = T.sun[1] * 1.6; MOON.userData.dir = T.sun[2];
  const tx = T.tex || ['concrete', 'plaster', 'metal'];
  const set = (m, a, lib) => {
    const U = m.userData.tri;
    if (NOTEX) { capAlbedo(m.color.set(a[0]).convertSRGBToLinear().multiplyScalar(lib === 'panel' ? 1 : .82)); m.needsUpdate = true; return; }
    if (lib === 'panel') { if (m.map && m.map.isCanvasTexture) m.map.dispose(); m.map = panelTex(a[0], a[1], a[2]); U.detK.value = 1; U.nrmK.value = 0; U.triS.value = 4; m.color.set(0xffffff); }
    else { if (m.map && m.map.isCanvasTexture) m.map.dispose(); m.map = texLib(lib); U.detK.value = 1.28; U.nrmK.value = m.userData.nk0 == null ? (m.userData.nk0 = U.nrmK.value || 1) : m.userData.nk0; U.triS.value = TEXLIB.size[lib] || 3; if (U.nrmMap.value) U.nrmMap.value = texLib(lib, true); m.color.set(a[0]).convertSRGBToLinear(); }
    m.needsUpdate = true;
  };
  set(MAT.floor, T.floor, tx[0]); set(MAT.wall, T.wall, tx[1]); set(MAT.dark, T.slate, tx[2]);
  buildEnv(T.sky[0], T.sky[1], T.hemi[1]);
  SKYD.set(T.sun[2], T.sun[0], T.cloud);
  MAT.trim.color.setHex(T.trim);
  window.RAMP_TRIM = T.rampTrim !== false;
}

/* ---------- the maps ---------- */
const MAPS = {};
const defMap = (id, n, desc, theme, w, build) => { MAPS[id] = { id, n, desc, theme, w, build }; };

// 0. Foundry (the original arena)
defMap('foundry', 'Foundry', 'Industrial yard: catwalks, containers and corner towers', 'day', { hx:34, hz:34, teamAxis:'x' }, () => {
  buildFoundry();
  sym4((a, b) => { sp(a * 23, 9, b * 23); sp(a * 30, 0, b * 4); sp(a * 4, 0, b * 30); sp(a * 12, 0, b * 5); });
  sp(0, 4, 24); sp(0, 4, -24); sp(24, 4, 0); sp(-24, 4, 0);
  [[0, 6, 0, 3.6], [0, 4, 24, 3.6], [-24, 4, 0, 3.6], [0, 4, -24, 3.6], [24, 4, 0, 3.6], [12, 0, -12, 4], [-12, 0, 12, 4]].forEach(h => hill(...h));
});

// 1. Arena
function buildArena(hx, hz) {
  const W = MAT.wall, G = mt(0xb9bfc7, .7), C = MAT.teal;
  floorMesh(hx, hz); perim(hx, hz, 8, MAT.dark, MAT.trim);
  // Geometry: central raised platform and two flank platforms with side ramps
  bc(0, 0, 12, 10, 0, 2.2, G, { cap:C });
  rp(-1.6, 1.6, 5, 11, 'z', 2.2, 0, G); rp(-1.6, 1.6, -11, -5, 'z', 0, 2.2, G);
  coverAt(0, 0, 4, 'x', 2.2, 1.1, W);
  sym2(a => {
    bx(a * 20, a * 26, 0, 3.2, -9, 9, G, { cap:C });
    rp(a > 0 ? 21.5 : -24.5, a > 0 ? 24.5 : -21.5, 9, 17, 'z', 3.2, 0, G); rp(a > 0 ? 21.5 : -24.5, a > 0 ? 24.5 : -21.5, -17, -9, 'z', 0, 3.2, G);
    coverAt(a * 20.5, -4, 3, 'z', 3.2); coverAt(a * 20.5, 4, 3, 'z', 3.2);
  });
  // Cover: evenly spaced waist-high walls
  sym4((a, b) => { cover(a * 11, b * 9, 4, 'x', 1.25, W, MAT.trim); cover(a * 8, b * 17, 3, 'z', 1.25, W, MAT.trim); cover(a * 15, b * 2.5, 3, 'z', 1.25, W, MAT.trim); });
  sym2(b => { cover(0, b * 17, 4, 'x', 1.25, W, MAT.trim); for (const x of [-14, -5, 5, 14]) cover(x, b * (hz - 8), 3.5, 'x', 1.25, W, MAT.trim); });
  // Spawns: identical rows facing each other
  sym2(b => { for (const x of [-18, -9, 0, 9, 18]) sp(x, 0, b * (hz - 3)); sp(-12, 0, b * (hz - 12)); sp(12, 0, b * (hz - 12)); });
  [[0, 2.2, 0, 3.5], [23, 3.2, 0, 3], [-23, 3.2, 0, 3], [0, 0, 13, 3.5], [0, 0, -13, 3.5]].forEach(h => hill(...h));
}
defMap('arena', 'Arena', 'Small mirrored arena with flank platforms and a raised centre', 'clean', { hx:27, hz:32, teamAxis:'z' }, () => buildArena(27, 32));

// 2. Backrooms
function buildBackrooms(hx, hz) {
  const W = MAT.wall, P = mt(0xc9b869, .9);
  floorMesh(hx, hz); perim(hx, hz, 3.4, W);
  // low ceiling with fluorescent panels (blocks shots and jumps, nobody walks on it)
  bx(-hx - 1, hx + 1, 3.4, 4, -hz - 1, hz + 1, mt(0xd9d0a8, .95), { noWalk:true, curb:false, ao:false, pen:0 });
  for (let x = -hx + 4; x < hx - 2; x += 8) for (let z = -hz + 4; z < hz - 2; z += 8) vb(x - 1.1, x + 1.1, 3.34, 3.4, z - .5, z + .5, glow(0xfffbe6), .01);
  // Geometry: a mirrored maze (one quadrant is drawn, the other three are mirrors)
  const H = 3.4, t = .35;
  const segX = [[2, 10, 6], [16, 22, 6], [6, 14, 12], [20, 30, 12], [0, 5, 18], [12, 20, 18], [26, 33, 18], [6, 12, 24], [18, 26, 24], [2, 8, 30], [14, 22, 30]];
  const segZ = [[6, 0, 4], [12, 6, 12], [26, 2, 8], [20, 14, 20], [8, 20, 26], [30, 22, 30], [14, 26, 33], [24, 28, 33]];
  sym4((a, b) => {
    for (const [x0, x1, z] of segX) bx(a * x0, a * x1, 0, H, b * (z - t / 2), b * (z + t / 2), W, { curb:false, bevel:.03 });
    for (const [x, z0, z1] of segZ) bx(a * (x - t / 2), a * (x + t / 2), 0, H, b * z0, b * z1, W, { curb:false, bevel:.03 });
    for (const [px, pz] of [[9, 9], [16, 15], [28, 6], [22, 28], [4, 22], [30, 26]]) bc(a * px, b * pz, .9, .9, 0, H, P, { curb:false });
    sp(a * 31, 0, b * 31); sp(a * 3, 0, b * 15); sp(a * 23, 0, b * 9); sp(a * 11, 0, b * 27);
  });
  [[0, 0, 0, 4], [17, 0, 15, 3], [-17, 0, -15, 3], [-17, 0, 15, 3], [17, 0, -15, 3]].forEach(h => hill(...h));
}
defMap('backrooms', 'Backrooms', 'Endless yellow hallways for close-range hide and seek', 'backrooms', { hx:34, hz:34, teamAxis:'x' }, () => buildBackrooms(34, 34));

// 3. Battleground
defMap('battleground', 'Battleground', 'Huge snowy field, side walkways and a central bridge for long duels', 'snow', { hx:55, hz:60, teamAxis:'z', navStep:5 }, () => {
  const hx = 55, hz = 60, I = MAT.wall, Sn = mt(0xf6f9fc, .95);
  floorMesh(hx, hz); perim(hx, hz, 10, MAT.dark, mt(0xffffff, .9));
  // Geometry: high-ground walkways on both sides, central bridge
  sym2(a => {
    bx(a * 44, a * 52, 0, 5, -38, 38, I, { cap:Sn });
    rp(a > 0 ? 46 : -50, a > 0 ? 50 : -46, 38, 48, 'z', 5, 0, I); rp(a > 0 ? 46 : -50, a > 0 ? 50 : -46, -48, -38, 'z', 0, 5, I);
    for (const z of [-26, -10, 10, 26]) coverAt(a * 44.6, z, 4, 'z', 5, 1.15, Sn);
    padTo(a * 38, 0, 0, a * 48, 0, 5, 2);
  });
  slab(-18, 18, -3, 3, 4, mt(0x8fb3cf, .5, .3), .7);
  rp(18, 30, -3, 3, 'x', 4, 0, mt(0x8fb3cf, .5, .3)); rp(-30, -18, -3, 3, 'x', 0, 4, mt(0x8fb3cf, .5, .3));
  for (const x of [-12, 0, 12]) { coverAt(x, -2.3, 3, 'x', 4, 1.1, I); coverAt(x + 4, 2.3, 3, 'x', 4, 1.1, I); }
  // Cover: low snow drifts, kept away from the centre lane
  sym4((a, b) => { bc(a * 16, b * 24, 5, 2.2, 0, 1.1, Sn, { bevel:.4, curb:false }); bc(a * 32, b * 12, 2.2, 5, 0, 1.1, Sn, { bevel:.4, curb:false }); bc(a * 26, b * 40, 6, 2.4, 0, 1.3, I, { curb:false }); tree(a * 38, b * 52, 1.3, true); });
  sym2(b => { for (const x of [-24, -8, 8, 24]) cover(x, b * 49, 5, 'x', 1.3, I, Sn); });
  // Spawns
  sym2(b => { for (const x of [-30, -18, -6, 6, 18, 30]) sp(x, 0, b * 55); sp(-40, 0, b * 44); sp(40, 0, b * 44); });
  fillCover(40, 50, 14, I, Sn);
  [[0, 4, 0, 3.5], [48, 5, 0, 3], [-48, 5, 0, 3], [0, 0, 25, 4], [0, 0, -25, 4]].forEach(h => hill(...h));
});

// 4. Brawl
defMap('brawl', 'Brawl', 'Tiny octagon pit: non-stop close-range fights', 'pit', { hx:25, hz:25, teamAxis:'x' }, () => {
  const hx = 25, D = MAT.dark, O = MAT.orange;
  floorMesh(hx, hx); perim(hx, hx, 6, D, O);
  // Geometry: corner platforms cut the square into an octagon, with angled ramps up
  sym4((a, b) => {
    bx(a * 17, a * 25, 0, 2.4, b * 17, b * 25, D, { cap:O });
    rp(a > 0 ? 11 : -17, a > 0 ? 17 : -11, b > 0 ? 18.5 : -21.5, b > 0 ? 21.5 : -18.5, 'x', a > 0 ? 0 : 2.4, a > 0 ? 2.4 : 0, D);
    coverAt(a * 17.4, b * 20, 2.4, 'z', 2.4, 1);
  });
  // low perimeter barriers along the straight sides
  sym2(a => { cover(a * 21, 0, 10, 'z', 1.0, MAT.wall, O); cover(0, a * 21, 10, 'x', 1.0, MAT.wall, O); });
  // Cover: three central pillars
  for (const [x, z] of [[0, -5.5], [-4.8, 2.8], [4.8, 2.8]]) { cylS(x, z, 1.3, 0, 4.5, MAT.wall, 16); cylV(x, z, 1.45, 4.3, .3, O, 16); }
  for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2; sp(Math.cos(an) * 15, 0, Math.sin(an) * 15); }
  [[0, 0, 0, 4], [20, 2.4, 20, 2.5], [-20, 2.4, -20, 2.5], [-20, 2.4, 20, 2.5], [20, 2.4, -20, 2.5]].forEach(h => hill(...h));
});

// 5. Bridge
defMap('bridge', 'Bridge', 'Long suspension bridge over water: buses, barriers and side catwalks', 'bridge', { hx:45, hz:22, teamAxis:'x', floor:false, killY:-3 }, () => {
  const hx = 45, R = mt(0x4a4e55, .9), St = mt(0xb84a3a, .5, .4);
  water(-6, -150, 150, -150, 150, 0x2f7fa8);
  // Geometry: deck, side catwalks, toll walls at both ends
  ground(-hx, hx, -12, 12, 0, R); invisWalls(hx, 12.2, 30);
  for (let x = -hx + 4; x < hx; x += 8) vb(x, x + 3, 0, .02, -.12, .12, MAT.white, .005);
  sym2(s => {
    bx(-hx, hx, 0, .3, s > 0 ? 9.5 : -12, s > 0 ? 12 : -9.5, mt(0x6d7682, .6, .4), { curb:false, ao:false });
    for (let x = -hx + 6; x < hx - 4; x += 12) bx(x, x + 7, 0, .9, s > 0 ? 8.5 : -9.5, s > 0 ? 9.5 : -8.5, MAT.wall, { curb:false });
    beam([-hx, 1.2, s * 12], [hx, 1.2, s * 12], .06, MAT.steel);
  });
  sym2(a => { bx(a * hx, a * (hx + 1), 0, 9, -13, 13, MAT.dark, { pen:0, cap:MAT.trim }); });
  // steel towers and cables
  sym2(a => sym2(s => { bx(a * 21, a * 23, 0, 20, s > 0 ? 9.6 : -11.6, s > 0 ? 11.6 : -9.6, St, { curb:false }); beam([a * 22, 20, s * 10.6], [a * 45, 1, s * 10.6], .12, St); beam([a * 22, 20, s * 10.6], [0, 4, s * 10.6], .12, St); }));
  sym2(a => vb(a * 23, a * 21, 18, 19, -9.6, 9.6, St, .05));
  // Cover: abandoned buses (with a crashed car as a step up) and road barriers
  const bus = (cx, cz, col) => { bc(cx, cz, 11, 2.6, 0, 3, mt(col, .55, .1), { bevel:.15 }); vb(cx - 5.4, cx + 5.4, 1.7, 2.5, cz - 1.33, cz + 1.33, mt(0x2c3e55, .2, .3), .02); rp(cx - 9.5, cx - 5.5, cz - 1.2, cz + 1.2, 'x', 0, 3, mt(0x555a62, .6, .3)); };
  bus(-12, 4, 0xe8b02e); bus(12, -4, 0xe8b02e); bus(30, 3.5, 0x2e7de8); bus(-30, -3.5, 0x2e7de8);
  for (const [x, z] of [[-20, -4], [20, 4], [0, 2.5], [-38, 2], [38, -2], [-4, 6], [4, -6]]) cover(x, z, 3, 'x', 1.0, MAT.wall, MAT.red);
  sym2(a => { for (const z of [-6, -2, 2, 6]) sp(a * 42, 0, z); sp(a * 40, .3, 10.7); sp(a * 40, .3, -10.7); sp(a * 34, 0, 0); });
  [[0, 0, 0, 4], [12, 3, -4, 2], [-12, 3, 4, 2], [30, 3, 3.5, 2], [-30, 3, -3.5, 2]].forEach(h => hill(...h));
});

// 6. Chess
function chessTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const g = cv.getContext('2d'), B = 64, sq = (1024 - B * 2) / 8;
  g.fillStyle = '#4a3220'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#26282d' : '#efeae0'; g.fillRect(B + i * sq, B + j * sq, sq, sq); }
  g.fillStyle = '#f3dfb8'; g.font = 'bold 40px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) { const c = B + i * sq + sq / 2; g.fillText('abcdefgh'[i], c, B / 2); g.fillText('abcdefgh'[i], c, 1024 - B / 2); g.fillText(String(8 - i), B / 2, c); g.fillText(String(8 - i), 1024 - B / 2, c); }
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
}
defMap('chess', 'Chess', 'Giant chessboard with climbable pieces as cover and perches', 'chess', { hx:40, hz:40, teamAxis:'z' }, () => {
  const hx = 40;
  plane(0, -hx - 4, hx + 4, -hx - 4, hx + 4, new THREE.MeshLambertMaterial({ map:chessTex() }));
  perim(hx + 4, hx + 4, 6, MAT.dark, MAT.trim);
  const piece = (kind, x, z, white) => {
    const C = white ? mt(0xf1ece0, .5) : mt(0x2a2c33, .45, .1);
    cylS(x, z, 2.6, 0, .9, C, 24, 2.3); cylV(x, z, 2.0, .9, .4, C, 24, 1.7);
    if (kind === 'pawn') { cylS(x, z, 1.4, 1.3, 2.0, C, 18, .9); sphV(x, 3.9, z, 1.15, C); bc(x, z, 1.6, 1.6, 3.3, 1.2, C, { hidden:true }); }
    else if (kind === 'rook') { cylS(x, z, 2.0, 1.3, 5.2, C, 20, 1.9); cylV(x, z, 2.4, 6.5, .6, C, 20); for (let i = 0; i < 4; i++) { const an = i * Math.PI / 2 + Math.PI / 4; coverAt(x + Math.cos(an) * 1.75, z + Math.sin(an) * 1.75, 1.1, i % 2 ? 'x' : 'z', 7.1, .9, C); } bc(x, z, 3.6, 3.6, 1.3, 5.8, C, { hidden:true }); }
    else if (kind === 'knight') { bc(x, z, 2.6, 2.6, 1.3, 3.2, C, { bevel:.3 }); bc(x, z + (white ? 1 : -1), 2.4, 3.6, 4.5, 2.0, C, { bevel:.35 }); bc(x, z + (white ? 2.2 : -2.2), 1.8, 1.4, 3.4, 1.4, C, { bevel:.3 }); }
    else { const h = kind === 'bishop' ? 5.6 : kind === 'queen' ? 6.6 : 7.4; cylS(x, z, 1.5, 1.3, h, C, 18, .95); cylV(x, z, 1.9, 1.3 + h, .45, C, 18); if (kind === 'bishop') sphV(x, 2.2 + h, z, 1.2, C); if (kind === 'queen') { cylS(x, z, 1.6, 1.75 + h, .9, C, 16, 1.9); } if (kind === 'king') { bc(x, z, .5, .5, 1.75 + h, 2.2, C); bc(x, z, 1.8, .5, 2.9 + h, .5, C); } bc(x, z, 3.2, 3.2, 1.3 + h, .45, C, { hidden:true }); }
  };
  sym2(b => {
    const white = b < 0, z = b * 35;
    piece('rook', -35, z, white); piece('rook', 35, z, white); piece('knight', -25, z, white); piece('knight', 25, z, white);
    piece('bishop', -15, z, white); piece('bishop', 15, z, white); piece('queen', -5, z, white); piece('king', 5, z, white);
    for (const x of [-30, -15, 0, 15, 30]) piece('pawn', x, b * 23, white);
    piece('pawn', -10, b * 9, white); piece('pawn', 20, b * 12, white); piece('pawn', -22, b * 12, white);
    // jump pads up to the perches
    padTo(-35, b * 27, 0, -35, b * 35, 7.1, 2); padTo(35, b * 27, 0, 35, b * 35, 7.1, 2); padTo(0, b * 30, 0, -5, b * 35, 8.6, 2);
    for (const x of [-30, -20, -10, 10, 20, 30]) sp(x, 0, b * 39); sp(-38, 0, b * 28); sp(38, 0, b * 28);
  });
  [[0, 0, 0, 5], [-35, 7.1, -35, 1.6], [35, 7.1, 35, 1.6], [-20, 0, 0, 4], [20, 0, 0, 4]].forEach(h => hill(...h));
});

// 7. Construction
defMap('construction', 'Construction', 'Building site: L-shaped balconies, scaffolds, a crane and a blimp', 'build', { hx:37, hz:42, teamAxis:'z' }, () => {
  const hx = 37, hz = 42, Cn = MAT.wall, Y = MAT.yellow, Sc = mt(0x8a939d, .4, .6);
  floorMesh(hx, hz); perim(hx, hz, 9, MAT.dark, Y);
  sym2(b => {
    // Geometry: L-shaped second-floor spawn balcony, columns underneath, scaffold ramp
    slab(-30, 30, b * 33, b * 41.5, 4.5, Cn, .45); slab(a1(26), a1(34), b * 17, b * 33, 4.5, Cn, .45); slab(-34, -26, b * 17, b * 33, 4.5, Cn, .45);
    for (let x = -28; x <= 28; x += 8) bc(x, b * 33.6, .6, .6, 0, 4.05, Cn, { curb:false });
    for (const x of [-30, 30]) for (const z of [19, 25, 31]) bc(x, b * z, .6, .6, 0, 4.05, Cn, { curb:false });
    for (const a of [1, -1]) {
      rp(a > 0 ? 23 : -26, a > 0 ? 26 : -23, b > 0 ? 17 : -29, b > 0 ? 29 : -17, 'z', b > 0 ? 0 : 4.5, b > 0 ? 4.5 : 0, Sc, .35);
      coverAt(a * 26.4, b * 22, 3, 'z', 4.5, 1.1, Sc);
    }
    for (const x of [-20, -8, 8, 20]) coverAt(x, b * 33.4, 4, 'x', 4.5, 1.0, Sc);
    // scaffolding frame on the building front
    for (let x = -30; x <= 30; x += 5) vb(x - .06, x + .06, 4.5, 9, b * 41.6 - .06, b * 41.6 + .06, Sc, .02);
    vb(-30, 30, 7, 7.12, b * 41.6 - .06, b * 41.6 + .06, Sc, .02);
    for (const x of [-25, -15, -5, 5, 15, 25]) sp(x, 4.5, b * 38);
    // Cover: sand piles, rebar stacks, cement mixers
    bc(-14, b * 14, 4, 2.5, 0, 1.2, mt(0xc9a86a, .95), { bevel:.4, curb:false }); bc(14, b * 14, 2.5, 4, 0, 1.2, mt(0xc9a86a, .95), { bevel:.4, curb:false });
    crate(-22, b * 8); crate(22, b * 8); crate(-6, b * 20); crate(6, b * 20);
    cylS(-28, b * 8, 1.2, 0, 2.2, mt(0xe8772e, .5)); cylS(28, b * 8, 1.2, 0, 2.2, mt(0xe8772e, .5));
  });
  function a1(v) { return v; }
  // the red container and the tower crane
  container(S(3), S(15), 2.6, S(-1.3), S(1.3), MAT.red);
  bc(-8, 0, 2.4, 2.4, 0, 14, Y, { curb:false }); for (let y = 1; y < 14; y += 1.6) { vb(-9.25, -6.75, y, y + .08, -1.25, -1.15, Y, .02); vb(-9.25, -6.75, y, y + .08, 1.15, 1.25, Y, .02); }
  bc(-8, 0, 4.5, 4.5, 14, .4, Y); coverAt(-8, -2, 4, 'x', 14.4, 1.0, Y); coverAt(-8, 2, 4, 'x', 14.4, 1.0, Y);
  vb(-30, 10, 15.6, 16.4, -.5, .5, Y, .05); vb(-30, -26, 13.6, 15.6, -1, 1, mt(0x5b636e, .5, .4), .05);
  padTo(-12, 0, 0, -8, 0, 14.4, 2); padTo(-4, 0, 0, -8, 0, 14.4, 2);
  // the blimp
  const bl = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), mt(0xd9d9de, .5, .2)); bl.scale.set(14, 4, 4); bl.position.set(0, 34, 20); ARENA.add(bl); MAPFX.push(t => { bl.position.x = Math.sin(t * .05) * 25; bl.position.z = Math.cos(t * .05) * 18; bl.rotation.y = -t * .05; });
  sym2(a => { sp(a * 32, 0, 0); sp(a * 18, 0, 0); });
  [[9, 2.6, 0, 2.5], [-8, 14.4, 0, 2], [22, 0, 0, 4], [-22, 0, 0, 4], [30, 4.5, 25, 3], [-30, 4.5, -25, 3]].forEach(h => hill(...h));
});
const MAPFX = [];

// 8. Crossroads
function buildCrossroads(hx) {
  const St = mt(0x8f8a86, .9), Dk = mt(0x3d3a42, .9), Gr = mt(0x5e8a48, .95);
  floorMesh(hx, hx); perim(hx, hx, 8, MAT.dark, Gr);
  // Geometry: central stone tower with a mid level, bridges out to two side platforms
  bc(0, 0, 8, 8, 0, 12, St, { cap:Dk }); bc(0, 0, 14, 14, 0, 6, St, { cap:Dk });
  rp(7, 17, -1.6, 1.6, 'x', 6, 0, St); rp(-17, -7, -1.6, 1.6, 'x', 0, 6, St);
  padTo(0, 9, 0, 0, 5.5, 6, 2);
  padTo(5.5, 5.5, 6, 2, 2, 12, 2);
  coverAt(0, -3.6, 3, 'x', 12, 1); coverAt(0, 3.6, 3, 'x', 12, 1);
  sym2(a => { slab(-7, 7, a * 7, a * 24, 6, St, .7); bc(0, a * 30, 12, 12, 0, 6, St, { cap:Dk }); rp(-1.6, 1.6, a > 0 ? 36 : -46, a > 0 ? 46 : -36, 'z', a > 0 ? 6 : 0, a > 0 ? 0 : 6, St); coverAt(-4, a * 26, 3, 'x', 6); coverAt(4, a * 34, 3, 'x', 6); });
  // dark stone fortress corners (mirrored so both sides are fair)
  sym2(a => {
    const cx = a * 44, cz = -a * 44;
    bx(cx - 10, cx + 10, 0, 5, cz - 10, cz - 8.8, Dk); bx(cx - 10, cx + 10, 0, 5, cz + 8.8, cz + 10, Dk); bx(cx - 10, cx - 8.8, 0, 5, cz - 8.8, cz - 1.8, Dk); bx(cx - 10, cx - 8.8, 0, 5, cz + 1.8, cz + 8.8, Dk); bx(cx + 8.8, cx + 10, 0, 5, cz - 8.8, cz + 8.8, Dk);
    for (const [dx, dz] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) bc(cx + dx, cz + dz, 3, 3, 0, 7.5, Dk, { cap:St });
    cover(cx, cz, 4, 'x', 1.3, Dk);
    // a short underground-style tunnel: a covered passage through a grassy mound
    const tx = -a * 30, tz = a * 30;
    bx(tx - 7, tx + 7, 0, 4.2, tz - 4.5, tz - 1.6, Gr, { bevel:.6 }); bx(tx - 7, tx + 7, 0, 4.2, tz + 1.6, tz + 4.5, Gr, { bevel:.6 }); bx(tx - 7, tx + 7, 3.2, 4.4, tz - 1.6, tz + 1.6, Gr, { bevel:.4, curb:false, ao:false });
    padTo(a * 20, -a * 6, 0, a * 2, -a * 2, 12, 3);
  });
  // Cover/Decor: trees and rocks along open grassy lanes
  sym4((a, b) => { tree(a * 24, b * 48, 1.4); tree(a * 50, b * 22, 1.2); bc(a * 36, b * 14, 4, 2.6, 0, 1.4, St, { bevel:.5, curb:false }); bc(a * 14, b * 40, 2.6, 4, 0, 1.4, St, { bevel:.5, curb:false }); });
  sym4((a, b) => { sp(a * 52, 0, b * 6); sp(a * 6, 0, b * 52); sp(a * 22, 0, b * 20); });
  sp(44, 0, -40); sp(-44, 0, 40);
  fillCover(56, 56, 16, St, Gr);
  [[0, 6, 0, 3.5], [0, 6, 30, 3.5], [0, 6, -30, 3.5], [44, 0, -44, 4], [-44, 0, 44, 4], [-30, 0, 30, 2.5]].forEach(h => hill(...h));
}
defMap('crossroads', 'Crossroads', 'Grassy battlefield with a stone tower, bridges, fortresses and a tunnel', 'grass', { hx:60, hz:60, teamAxis:'x', navStep:5 }, () => buildCrossroads(60));

// 9. Delta
defMap('delta', 'Delta', 'Sci-fi lab: glass partitions, walkways, an energy core and flank tunnels', 'scifi', { hx:42, hz:42, teamAxis:'z' }, () => {
  const hx = 42, Mt = mt(0xaab4c0, .35, .6), W = MAT.wall, Gl = new THREE.MeshStandardMaterial({ color:0x7fd6ff, transparent:true, opacity:.35, roughness:.1, metalness:.3 });
  floorMesh(hx, hx); perim(hx, hx, 8, MAT.dark, Mt);
  // Geometry: energy core with cover ring
  cylS(0, 0, 3, 0, 6, Mt, 24); cylV(0, 0, 2.2, 6, 1.2, glow(0x5fe0ff), 24); for (let i = 0; i < 6; i++) cylV(0, 0, 3.1, .8 + i * .9, .18, glow(0x5fe0ff), 24);
  sym4((a, b) => coverAt(a * 6.5, b * 6.5, 3, a * b > 0 ? 'x' : 'z', 0, 1.2, W));
  // raised metal walkways with ramps
  sym2(b => { slab(-22, 22, b * 13, b * 16, 3.5, Mt, .4); rp(-30, -22, b > 0 ? 13 : -16, b > 0 ? 16 : -13, 'x', 0, 3.5, Mt); rp(22, 30, b > 0 ? 13 : -16, b > 0 ? 16 : -13, 'x', 3.5, 0, Mt); coverAt(-8, b * 13.3, 3, 'x', 3.5, 1.1, Mt); coverAt(8, b * 15.7, 3, 'x', 3.5, 1.1, Mt); });
  // glass partitions (visual glass with solid cores)
  sym4((a, b) => { bx(a * 12, a * 12.3, 0, 3, b * 22, b * 28, null, { hidden:true }); const g = new THREE.Mesh(new THREE.BoxGeometry(.3, 3, 6), Gl); g.position.set(S(a * 12.15), 1.5, S(b * 25)); ARENA.add(g); vb(a * 12, a * 12.3, 3, 3.15, b * 22, b * 28, Mt, .02); });
  // dual flanking tunnels
  sym2(a => { bx(a * 31, a * 32, 0, 3.4, -24, -4, W); bx(a * 31, a * 32, 0, 3.4, 4, 24, W); bx(a * 31, a * 41.9, 3.4, 4, -24, 24, Mt, { noWalk:true, curb:false, ao:false }); for (let z = -20; z <= 20; z += 8) vb(a * 34, a * 38, 3.34, 3.4, z - .4, z + .4, glow(0xdff6ff), .01); });
  sym2(b => { for (const x of [-24, -12, 0, 12, 24]) sp(x, 0, b * 38); sp(-36, 0, b * 30); sp(36, 0, b * 30); });
  fillCover(30, 40, 11, W, Mt);
  [[0, 0, 9, 3], [0, 0, -9, 3], [0, 3.5, 14.5, 2.5], [0, 3.5, -14.5, 2.5], [36, 0, 0, 3], [-36, 0, 0, 3]].forEach(h => hill(...h));
});

// 10. Dimension
defMap('dimension', 'Dimension', 'Floating platforms over a void, glass floors and a portal to the top', 'void', { hx:40, hz:45, teamAxis:'z', floor:false, killY:-14 }, () => {
  const P = MAT.wall, Gl = new THREE.MeshStandardMaterial({ color:0x9fe6ff, transparent:true, opacity:.45, roughness:.1, metalness:.2 });
  const glassSlab = (x0, x1, z0, z1, y) => { slab(x0, x1, z0, z1, y, null); const g = new THREE.Mesh(new THREE.BoxGeometry(S(x1 - x0), .5, S(z1 - z0)), Gl); g.position.set(S((x0 + x1) / 2), y - .25, S((z0 + z1) / 2)); ARENA.add(g); STATIC.get(MAT.metal) && 0; };
  sym2(b => {
    slab(-12, 12, b * 34, b * 44, 0, P, 1.2); coverAt(-5, b * 34.4, 3, 'x', 0, 1.1); coverAt(5, b * 34.4, 3, 'x', 0, 1.1);
    for (const a of [1, -1]) {
      slab(a * 10, a * 22, b * 12, b * 24, 4, P, 1); coverAt(a * 16, b * 12.4, 3, 'x', 4, 1.1);
      rp(a > 0 ? 2 : -6, a > 0 ? 6 : -2, b > 0 ? 24 : -34, b > 0 ? 34 : -24, 'z', b > 0 ? 4 : 0, b > 0 ? 0 : 4, MAT.metal, .5);   // floating stairs
      glassSlab(a > 0 ? 6 : -10, a > 0 ? 10 : -6, b > 0 ? 24 : -26, b > 0 ? 26 : -24, 3.8);
      rp(a > 0 ? 6 : -10, a > 0 ? 10 : -6, b > 0 ? 4 : -12, b > 0 ? 12 : -4, 'z', b > 0 ? 10 : 4, b > 0 ? 4 : 10, MAT.metal, .5);
    }
    glassSlab(-4, 4, b * 6, b * 12, 6);
  });
  slab(-6, 6, -6, 6, 10, P, 1.2); coverAt(0, -3, 3, 'x', 10, 1.1); coverAt(0, 3, 3, 'x', 10, 1.1);
  glassSlab(-6, 6, -4, 4, 10);
  sym2(a => { slab(a * 6, a * 10, -4, 4, 10, P, .8); });
  // the portal at the bottom teleports up to the top platform
  slab(-5, 5, -5, 5, -6, MAT.dark, 1);
  sym2(b => rp(-1.6, 1.6, b > 0 ? 5 : -16, b > 0 ? 16 : -5, 'z', b > 0 ? -6 : 0, b > 0 ? 0 : -6, MAT.metal, .5));
  sym2(b => slab(-3, 3, b * 16, b * 20, 0, P, .8));
  sym2(b => slab(-1.6, 1.6, b * 20, b * 34, 0, P, .6));
  tpPad(0, 0, -6, 0, 10, 4.5);
  sym2(b => { for (const x of [-9, -3, 3, 9]) sp(x, 0, b * 40); sp(-16, 4, b * 20); sp(16, 4, b * 20); });
  [[0, 10, 0, 3.5], [16, 4, 18, 3], [-16, 4, -18, 3], [0, -6, 0, 3]].forEach(h => hill(...h));
});

// 11. Docks
defMap('docks', 'Docks', 'Shipping yard: cargo ship, container stacks, warehouses and gantry cranes', 'docks', { hx:58, hz:52, teamAxis:'z', floor:false, killY:-2.5 }, () => {
  const hx = 47, hz = 52, Q = mt(0x9aa0a6, .9), Wh = MAT.wall, Hull = mt(0x2f4a6b, .6, .2), Red = MAT.red;
  water(-3, -160, 160, -160, 160, 0x2f7fa8);
  // Geometry: land, quay edge, warehouses with sloped roofs, the ship on the sea side
  ground(-hx, 38, -hz, hz, 0, MAT.floor);
  bx(-hx - 1, -hx, 0, 8, -hz, hz, MAT.dark, { pen:0 }); bx(-hx - 1, 60, 0, 8, -hz - 1, -hz, MAT.dark, { pen:0 }); bx(-hx - 1, 60, 0, 8, hz, hz + 1, MAT.dark, { pen:0 });
  invisWalls(60, hz, 30);
  for (let z = -hz + 2; z < hz; z += 6) cylV(37.6, z, .25, 0, .7, MAT.yellow, 8);
  sym2(b => {
    bx(-44, -28, 0, 6, b * 18, b * 32, Wh, { cap:MAT.trim }); gable(-44, -28, b > 0 ? 18 : -32, b > 0 ? 32 : -18, 6, 2.5, mt(0x8a4a3a, .6), 'x');
    windows(-42, -30, b > 0 ? 17.96 : -17.96, 2.2, 3.6, 3);
    padTo(-24, b * 25, 0, -36, b * 25, 6, 2.5);
  });
  // ship: hull, deck, superstructure, gangways
  bx(41, 57, -3, 5, -30, 30, Hull, { curb:false, ao:false }); vb(40.9, 57.1, 4.4, 5.05, -30.1, 30.1, mt(0xe8e8e8, .6), .03);
  bx(45, 55, 5, 13, 18, 28, MAT.white, { cap:Red }); windows(45.5, 54.5, 17.96, 9, 11, 2.4);
  for (const [z, col] of [[-22, MAT.orange], [-12, MAT.teal], [-2, MAT.blue], [8, MAT.red]]) { container(S(43), S(55), 2.6, S(z - 1.3), S(z + 1.3), col, 5); }
  sym2(b => rp(37, 41, b * 4, b * 7, 'x', 0, 5, MAT.metal, .4));
  // Cover: colourful container stacks (2 high with stairs)
  const CC = [MAT.orange, MAT.teal, MAT.blue, MAT.red];
  sym2(b => {
    for (let i = 0; i < 3; i++) { const x = -14 + i * 12; container(S(x - 5), S(x + 1), 2.6, S(b * 6.7), S(b * 9.3) > S(b * 6.7) ? S(b * 9.3) : S(b * 6.7), CC[i], 0); }
    for (let i = 0; i < 3; i++) { const x = -14 + i * 12; const z0 = Math.min(b * 6.7, b * 9.3), z1 = Math.max(b * 6.7, b * 9.3); container(S(x - 5), S(x + 1), 2.6, S(z0), S(z1), CC[(i + 1) % 4], 2.6); }
    rp(-26, -19, b > 0 ? 6.7 : -9.3, b > 0 ? 9.3 : -6.7, 'x', 0, 5.2, MAT.metal);
    for (const [x, z] of [[-6, 22], [8, 30], [20, 16], [26, 38], [-18, 40]]) container(S(x - 3), S(x + 3), 2.6, S(b * z - 1.3), S(b * z + 1.3), CC[(x + 30) % 4], 0);
    crate(30, b * 26); crate(-6, b * 44); crate(14, b * 2);
  });
  // overhead gantry cranes for sniping
  sym2(b => {
    for (const x of [-4, 30]) bc(x, b * 20, 1.4, 1.4, 0, 14, MAT.yellow, { curb:false });
    bx(-5, 31, 14, 15, b * 19, b * 21, MAT.yellow, { cap:MAT.metal }); coverAt(6, b * 20.7, 4, 'x', 15, 1.0, MAT.yellow); coverAt(20, b * 19.3, 4, 'x', 15, 1.0, MAT.yellow);
    padTo(-4, b * 16, 0, -1, b * 20, 15, 2);
  });
  sym2(b => { for (const x of [-38, -26, -14, -2, 10, 22]) sp(x, 0, b * 48); sp(-36, 6, b * 25); sp(30, 0, b * 44); });
  [[49, 5, 0, 4], [12, 15, 20, 2.2], [12, 15, -20, 2.2], [-4, 5.2, 8, 2], [0, 0, 0, 4]].forEach(h => hill(...h));
});

// 12. Graveyard
function buildGraveyard(hx) {
  const Stn = mt(0x8f8a86, .9), Dk = mt(0x5b5660, .9), Fe = mt(0x22222a, .5, .6), Dirt = mt(0x6b5440, .95);
  floorMesh(hx, hx); invisWalls(hx, hx, 6);
  // wrought-iron perimeter fence
  for (let i = -hx; i <= hx; i += 1.2) for (const [x, z] of [[i, -hx], [i, hx], [-hx, i], [hx, i]]) vb(x - .05, x + .05, 0, 2.4, z - .05, z + .05, Fe, .01);
  for (const y of [.5, 2.1]) { vb(-hx, hx, y, y + .08, -hx - .05, -hx + .05, Fe, .01); vb(-hx, hx, y, y + .08, hx - .05, hx + .05, Fe, .01); vb(-hx - .05, -hx + .05, y, y + .08, -hx, hx, Fe, .01); vb(hx - .05, hx + .05, y, y + .08, -hx, hx, Fe, .01); }
  // dirt paths
  vb(-hx, hx, 0, .02, -2.2, 2.2, Dirt, .005); vb(-2.2, 2.2, 0, .02, -hx, hx, Dirt, .005);
  // Geometry: stone mausoleums with steep roofs (no roof camping), a central crypt
  bc(0, 0, 8, 8, 0, 3.6, Stn, { cap:Dk }); gable(-4, 4, -4, 4, 3.6, 3.4, Dk, 'z');
  sym4((a, b) => {
    bx(a * 18, a * 26, 0, 4, b * 14, b * 20, Stn, { cap:Dk }); gable(a > 0 ? 18 : -26, a > 0 ? 26 : -18, b > 0 ? 14 : -20, b > 0 ? 20 : -14, 4, 3.2, Dk, 'x');
    vb(a * 21, a * 23, 0, 2.6, b * (b > 0 ? 13.95 : 20.05), b * (b > 0 ? 13.98 : 20.02), mt(0x2b2830, .9), .01);
    // tombstone rows (cover) and plot fences
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) bc(a * (8 + i * 3), b * (26 + j * 4), 1.0, .35, 0, 1.15, Stn, { bevel:.12, curb:false });
    for (let i = 0; i < 3; i++) bc(a * (30), b * (4 + i * 4), .35, 1.0, 0, 1.15, Stn, { bevel:.12, curb:false });
    bx(a * 6, a * 6.2, 0, 1.1, b * 6, b * 12, Fe, { curb:false }); bx(a * 6, a * 12, 0, 1.1, b * 6, b * 6.2, Fe, { curb:false });
    deadTree(a * 12, b * 36); deadTree(a * 36, b * 30); deadTree(a * 34, b * 8);
    sp(a * 38, 0, b * 38); sp(a * 14, 0, b * 20); sp(a * 36, 0, b * 18);
  });
  sym2(a => { sp(a * 38, 0, 0); sp(0, 0, a * 38); });
  [[0, 0, 7, 3], [0, 0, -7, 3], [22, 0, 0, 4], [-22, 0, 0, 4], [0, 0, 30, 3]].forEach(h => hill(...h));
}
defMap('graveyard', 'Graveyard', 'Spooky cemetery: mausoleums, tombstones and dead trees', 'grave', { hx:42, hz:42, teamAxis:'x' }, () => buildGraveyard(42));

// 13. Iceberg
defMap('iceberg', 'Iceberg', 'Tiered glacier in arctic water: slopes, caves and ice bridges', 'ice', { hx:40, hz:40, teamAxis:'x', floor:false, killY:-2 }, () => {
  const I = MAT.wall, Sn = mt(0xf6f9fc, .95), Bl = mt(0x9fd0f0, .25, .2);
  water(-1.5, -160, 160, -160, 160, 0x1d4f78);
  // Geometry: base shelf, four tier-2 blocks with caves, a summit, slopes and flat ice bridges
  ground(-34, 34, -34, 34, 0, MAT.floor);
  sym4((a, b) => { ground(a * 34, a * 38, b * 10, b * 26, -.3, MAT.floor); ground(a * 10, a * 26, b * 34, b * 38, -.3, MAT.floor); });
  sym4((a, b) => {
    const x0 = a * 10, x1 = a * 24, z0 = b * 10, z1 = b * 24;
    bx(x0, x1, 0, 3.5, z0, b * 15.8, I, { cap:Sn, bevel:.3 }); bx(x0, x1, 0, 3.5, b * 18.2, z1, I, { cap:Sn, bevel:.3 }); bx(x0, x1, 2.3, 3.5, b * 15.8, b * 18.2, I, { curb:false, ao:false });   // cave through the block
    rp(a > 0 ? 24 : -30, a > 0 ? 30 : -24, b > 0 ? 18.2 : -24, b > 0 ? 24 : -18.2, 'x', a > 0 ? 3.5 : 0, a > 0 ? 0 : 3.5, I);
    bc(a * 30, b * 30, 4, 2.4, 0, 1.0, Sn, { bevel:.4, curb:false }); bc(a * 4, b * 28, 2.4, 4, 0, 1.0, Sn, { bevel:.4, curb:false });
    coverAt(a * 17, b * 10.4, 3, 'x', 3.5, 1.0, Sn);
  });
  sym2(a => { slab(-10, 10, a * 15, a * 18.5, 3.5, Bl, .4); slab(a * 15, a * 18.5, -10, 10, 3.5, Bl, .4); });
  bc(0, 0, 12, 12, 0, 7, I, { cap:Sn, bevel:.35 });
  sym2(a => rp(a > 0 ? 6 : -10, a > 0 ? 10 : -6, -1.6, 1.6, 'x', a > 0 ? 7 : 3.5, a > 0 ? 3.5 : 7, I));
  sym2(a => slab(a * 10, a * 15, -2.5, 2.5, 3.5, I, .6));
  coverAt(0, -3, 3, 'x', 7, 1.0, Sn); coverAt(0, 3, 3, 'x', 7, 1.0, Sn);
  sym4((a, b) => { sp(a * 30, 0, b * 5); sp(a * 5, 0, b * 31); sp(a * 17, 3.5, b * 21); });
  [[0, 7, 0, 3.5], [17, 3.5, 12, 2.5], [-17, 3.5, -12, 2.5], [0, 0, 28, 3.5], [0, 0, -28, 3.5]].forEach(h => hill(...h));
});

// 14. Museum
defMap('museum', 'Museum', 'Grand exhibition hall: lobby staircase, balconies, pedestals and statues', 'museum', { hx:40, hz:45, teamAxis:'z' }, () => {
  const hx = 40, hz = 45, Mb = mt(0xf3f0ea, .35), Gd = mt(0xc9a45a, .4, .6), Wl = MAT.wall;
  floorMesh(hx, hz); perim(hx, hz, 12, Wl, Gd);
  bx(-hx - 1, hx + 1, 12, 12.6, -hz - 1, hz + 1, mt(0xe9e2d4, .9), { noWalk:true, curb:false, ao:false, pen:0 });
  vb(-12, 12, 11.94, 12, -12, 12, glow(0xfff8e8), .01);
  // Geometry: wrap-around second-floor balcony on columns
  sym2(b => { slab(-hx, hx, b * 37, b * hz, 5, Mb, .5); for (let x = -36; x <= 36; x += 8) cylS(x, b * 36.6, .5, 0, 4.5, Mb, 12); for (let x = -36; x <= 36; x += 6) coverAt(x, b * 36.7, 3.2, 'x', 5, 1.0, Gd); });
  sym2(a => { slab(a * 33, a * hx, -37, 37, 5, Mb, .5); for (let z = -30; z <= 30; z += 10) cylS(a * 32.6, z, .5, 0, 4.5, Mb, 12); });
  // central lobby staircase (two flights up to the balconies)
  bc(0, 0, 10, 6, 0, 2.5, Mb, { cap:Gd });
  sym2(b => { rp(-2.5, 2.5, b > 0 ? 3 : -10, b > 0 ? 10 : -3, 'z', b > 0 ? 2.5 : 0, b > 0 ? 0 : 2.5, Mb); });
  sym2(a => { rp(a > 0 ? 5 : -14, a > 0 ? 14 : -5, -2, 2, 'x', a > 0 ? 2.5 : 5, a > 0 ? 5 : 2.5, Mb, .4); slab(a * 14, a * 33, -2, 2, 5, Mb, .4); });
  // Cover: display pedestals with exhibits and statue pillars
  sym4((a, b) => {
    for (const [x, z] of [[10, 18], [22, 12], [18, 26], [6, 30]]) { bc(a * x, b * z, 2, 2, 0, 1.2, Mb, { cap:Gd }); sphV(a * x, 1.8, b * z, .55, Gd); }
    cylS(a * 26, b * 22, 1.1, 0, 5, Mb, 16); sphV(a * 26, 5.8, b * 22, .8, mt(0xd8d2c6, .6));
    cylS(a * 12, b * 8, 1.1, 0, 5, Mb, 16);
  });
  sym2(b => { for (const x of [-24, -12, 0, 12, 24]) sp(x, 0, b * 42); sp(-30, 5, b * 41); sp(30, 5, b * 41); });
  [[0, 2.5, 0, 3], [0, 0, 20, 4], [0, 0, -20, 4], [36, 5, 0, 2.5], [-36, 5, 0, 2.5]].forEach(h => hill(...h));
});

// 15. Onyx
function buildOnyx(hx) {
  const O = mt(0x2a2730, .55, .1, 'rock'), O2 = mt(0x3a3640, .6, .1, 'rock');
  const lava = plane(-3, -140, 140, -140, 140, glow(0xff5a14)); MAPFX.push(t => { lava.material.color.setHSL(.04 + Math.sin(t * 1.3) * .01, 1, .5 + Math.sin(t * 2) * .03); });
  // Geometry: jagged obsidian platforms, narrow bridges and a tight hallway ring
  slab(-7, 7, -7, 7, 0, O, 1.5); bc(-2, 2, 1, 1, 0, 0.5, O2, { curb:false });
  sym4((a, b) => {
    slab(a * 17, a * 29, b * 17, b * 29, .6, O, 1.5); bc(a * 21, b * 24, 3, 2, .6, .9, O2, { bevel:.3, curb:false }); bc(a * 26, b * 20, 2, 2.5, .6, 1.4, O2, { bevel:.3, curb:false });
  });
  sym2(a => {
    slab(-1.2, 1.2, a * 7, a * 17, 0, O, .8);                       // narrow bridge
    slab(a * 7, a * 17, -1.2, 1.2, 0, O, .8);
    slab(-12, 12, a * 17, a * 21, .3, O2, 1);                      // hallway floor with walls
    bx(-12, -2, .3, 3.2, a * 20.6, a * 21, O, { curb:false }); bx(2, 12, .3, 3.2, a * 20.6, a * 21, O, { curb:false });
    slab(a * 17, a * 21, -12, 12, .3, O2, 1);
    bx(a * 20.6, a * 21, .3, 3.2, -12, -2, O, { curb:false }); bx(a * 20.6, a * 21, .3, 3.2, 2, 12, O, { curb:false });
  });
  sym4((a, b) => { slab(a * 12, a * 17, b * 17, b * 21, .3, O2, 1); slab(a * 17, a * 21, b * 12, b * 17, .3, O2, 1); });
  sym4((a, b) => { sp(a * 23, .6, b * 27); sp(a * 27, .6, b * 23); sp(a * 19, .6, b * 19); });
  [[0, 0, 0, 3.5], [23, .6, 23, 3], [-23, .6, -23, 3], [0, .3, 19, 2.5], [0, .3, -19, 2.5]].forEach(h => hill(...h));
}
defMap('onyx', 'Onyx', 'Black obsidian platforms over lava: narrow bridges, minimal cover', 'onyx', { hx:30, hz:30, teamAxis:'x', floor:false, killY:-2.5 }, () => buildOnyx(30));

// 16. Playground
defMap('playground', 'Playground', 'Colourful park: fences, crates, a big playset with slides', 'play', { hx:35, hz:37, teamAxis:'z' }, () => {
  const hx = 35, hz = 37, Wd = MAT.wall, R = MAT.red, B = MAT.blue, Yl = MAT.yellow, Gn = mt(0x3fae5a, .5);
  floorMesh(hx, hz); perim(hx, hz, 3.2, Wd, mt(0x8a6238, .8));
  for (let x = -hx; x <= hx; x += 2) for (const z of [-hz - .5, hz + .5]) vb(x - .5, x + .5, 3.2, 3.6, z - .45, z + .45, Wd, .05);
  // Geometry: central playset: tower, bridge, slides and a ladder
  sym2(a => { bc(a * 6, 0, 5, 5, 0, 3.5, a > 0 ? R : B, { cap:Yl }); coverAt(a * 6, -2.2, 2.5, 'x', 3.5, 1.0, Yl); });
  slab(-3.5, 3.5, -1.2, 1.2, 3.5, Yl, .3);
  sym2(a => { rp(a > 0 ? 8.5 : -16.5, a > 0 ? 16.5 : -8.5, -1.2, 1.2, 'x', a > 0 ? 3.5 : 0, a > 0 ? 0 : 3.5, Gn); rp(a > 0 ? 4.8 : -7.2, a > 0 ? 7.2 : -4.8, a > 0 ? 2.5 : -9, a > 0 ? 9 : -2.5, 'z', a > 0 ? 3.5 : 0, a > 0 ? 0 : 3.5, a > 0 ? B : R); padTo(a * 6, -a * 5, 0, a * 6, -a * 1, 3.5, 1.5); });
  // Cover: stacked crates, picnic tables, small fences
  sym4((a, b) => {
    crate(a * 20, b * 14, 1.8); crate(a * 20, b * 14, 1.8, 1.8); crate(a * 22, b * 14, 1.8); crate(a * 12, b * 24, 1.6);
    bc(a * 26, b * 26, 3, 1.4, 0, .8, Wd, { curb:false }); cover(a * 8, b * 16, 5, 'x', 1.2, Wd);
    tree(a * 30, b * 6, 1.1);
  });
  sym2(b => { cover(-20, b * 30, 6, 'x', 1.1, Wd); cover(20, b * 30, 6, 'x', 1.1, Wd); for (const x of [-24, -12, 0, 12, 24]) sp(x, 0, b * 34); sp(-30, 0, b * 24); sp(30, 0, b * 24); });
  [[0, 3.5, 0, 2.5], [20, 0, 0, 4], [-20, 0, 0, 4], [0, 0, 20, 4], [0, 0, -20, 4]].forEach(h => hill(...h));
});

// 17. Sandbox
defMap('sandbox', 'Sandbox', 'Giant toy sandbox: buckets, shovels and sandcastle towers', 'sand', { hx:37, hz:37, teamAxis:'x' }, () => {
  const hx = 37, Wd = MAT.wall, Sd = mt(0xe2c48e, .95);
  floorMesh(hx, hx); perim(hx, hx, 3, Wd, mt(0x8a6238, .8));
  // Geometry: central sandcastle with towers and ramps
  bc(0, 0, 14, 14, 0, 3, Sd, { bevel:.2 });
  sym4((a, b) => { bc(a * 6, b * 6, 3.5, 3.5, 3, 3, Sd, { bevel:.2 }); for (const [dx, dz] of [[-1.2, -1.75], [1.2, -1.75], [-1.2, 1.75], [1.2, 1.75]]) bc(a * 6 + dx, b * 6 + dz, .7, .35, 6, .7, Sd); });
  sym2(a => rp(a > 0 ? 7 : -15, a > 0 ? 15 : -7, -1.6, 1.6, 'x', a > 0 ? 3 : 0, a > 0 ? 0 : 3, Sd));
  sym2(b => rp(-1.6, 1.6, b > 0 ? 7 : -15, b > 0 ? 15 : -7, 'z', b > 0 ? 3 : 0, b > 0 ? 0 : 3, Sd));
  sym4((a, b) => padTo(a * 9, b * 9, 3, a * 6, b * 6, 6, 1.5));
  // Cover: giant buckets, shovels, small castles
  const toy = [MAT.red, MAT.blue, MAT.yellow, mt(0x3fae5a, .5)];
  sym4((a, b) => {
    const k = (a > 0 ? 1 : 0) + (b > 0 ? 2 : 0);
    cylS(a * 22, b * 20, 2.4, 0, 3.6, toy[k], 20, 2.9); cylV(a * 22, b * 20, 2.95, 3.5, .25, toy[(k + 1) % 4], 20);
    vb(a * 14, a * 24, .3, .6, b * 30 - .3, b * 30 + .3, toy[(k + 2) % 4], .1); bc(a * 26, b * 30, 3, 2.2, 0, .6, toy[(k + 2) % 4], { bevel:.2 });
    bc(a * 30, b * 8, 4, 4, 0, 2, Sd, { bevel:.3 }); bc(a * 30, b * 8, 2, 2, 2, 1.6, Sd, { bevel:.2 });
    rp(a > 0 ? 25 : -28, a > 0 ? 28 : -25, b > 0 ? 9.5 : -12, b > 0 ? 12 : -9.5, 'x', a > 0 ? 0 : 2, a > 0 ? 2 : 0, Sd);
    cover(a * 12, b * 22, 4, 'z', 1.2, Sd);
  });
  sym2(a => { for (const z of [-24, -12, 0, 12, 24]) sp(a * 34, 0, z); sp(a * 22, 0, 32); sp(a * 22, 0, -32); });
  [[0, 3, 0, 4], [6, 6, 6, 1.4], [-6, 6, -6, 1.4], [22, 0, 0, 4], [-22, 0, 0, 4]].forEach(h => hill(...h));
});

// 18. Shooting Range
defMap('range', 'Shooting Range', 'Long firing lanes: targets, pillars, crates, markers and ziplines', 'range', { hx:62, hz:50, teamAxis:'x', navStep:5 }, () => {
  const hx = 62, hz = 50, C = MAT.wall, Wd = mt(0xb07a45, .8);
  floorMesh(hx, hz); perim(hx, hz, 6, MAT.dark, MAT.yellow);
  // Geometry: lanes separated by berms; firing-line shelters at both ends; zipline towers
  for (const z of [-30, -10, 10, 30]) { bx(-40, -8, 0, 1.6, z - 1.2, z + 1.2, mt(0x7a7a5a, .95), { bevel:.6, curb:false }); bx(8, 40, 0, 1.6, z - 1.2, z + 1.2, mt(0x7a7a5a, .95), { bevel:.6, curb:false }); }
  sym2(a => {
    bx(a * 50, a * 58, 3.2, 3.6, -40, 40, mt(0x5b636e, .6, .3), { noWalk:true, curb:false, ao:false }); for (let z = -38; z <= 38; z += 8) bc(a * 50.3, z, .5, .5, 0, 3.2, C, { curb:false });
    for (const z of [-20, 0, 20]) cover(a * 46, z, 6, 'z', 1.2, C, MAT.yellow);
    for (const z of [-40, 40]) { bc(a * 44, z, 5, 5, 0, 6, C, { cap:MAT.yellow }); rp(a > 0 ? 46.5 : -50.5, a > 0 ? 50.5 : -46.5, z > 0 ? 37.5 : -42.5, z > 0 ? 42.5 : -37.5, 'x', a > 0 ? 6 : 0, a > 0 ? 0 : 6, C); }
  });
  // ziplines between the towers, both directions
  zipPad(-44, -40, 6, 44, 6, -40); zipPad(44, 40, 6, -44, 6, 40);
  // Cover: concrete pillars, wooden target cutouts, coloured crates, distance markers
  const CC = [MAT.red, MAT.blue, MAT.yellow, MAT.teal];
  sym4((a, b) => {
    for (const x of [14, 28]) bc(a * x, b * 20, 1.4, 1.4, 0, 3, C);
    for (const x of [6, 20, 34]) { vb(a * x - .1, a * x + .1, 0, 1.6, b * 4 - .1, b * 4 + .1, Wd, .02); bc(a * x, b * 4, 1.4, .12, 1.4, 1.8, mt(0xf2efe8, .8), { pen:1 }); sphV(a * x, 2.4, b * 4 - .08 * b, .25, MAT.red); }
    crate(a * 22, b * 40, 1.6, 0, CC[(a + 1 + (b + 1) / 2) % 4]); crate(a * 36, b * 2, 1.6, 0, CC[(a + 2 + (b + 1)) % 4]);
  });
  for (let x = -40; x <= 40; x += 20) { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#f2c230'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#222'; g.font = 'bold 40px system-ui'; g.textAlign = 'center'; g.fillText(Math.abs(x) + 'm', 64, 46); const sgn = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshLambertMaterial({ map:new THREE.CanvasTexture(cv), side:THREE.DoubleSide })); sgn.position.set(S(x), 2.2, S(-46)); ARENA.add(sgn); vb(x - .06, x + .06, 0, 1.7, -46.06, -45.94, Wd, .01); }
  sym2(a => { for (const z of [-36, -24, -12, 12, 24, 36]) sp(a * 56, 0, z); sp(a * 44, 6, -40); sp(a * 44, 6, 40); });
  [[0, 0, 0, 4], [0, 0, 20, 4], [0, 0, -20, 4], [44, 6, 40, 2], [-44, 6, -40, 2]].forEach(h => hill(...h));
});

// 19. Splash
function buildSplash(hx, hz) {
  const W = MAT.wall, Wa = new THREE.MeshStandardMaterial({ color:0x3fb6f0, transparent:true, opacity:.75, roughness:.1, metalness:.1 }), Tl = mt(0x2b8fd6, .4);
  floorMesh(hx, hz); perim(hx, hz, 3.5, MAT.dark, W);
  // Hazards: none deadly. Shallow pools are only visual water over the tiles
  sym2(a => { vb(a * 12, a * 26, 0, .35, -8, -7.6, Tl, .05); vb(a * 12, a * 26, 0, .35, 7.6, 8, Tl, .05); vb(a * 12, a * 12.4, 0, .35, -8, 8, Tl, .05); vb(a * 25.6, a * 26, 0, .35, -8, 8, Tl, .05); plane(.22, Math.min(a * 12.4, a * 25.6), Math.max(a * 12.4, a * 25.6), -7.6, 7.6, Wa); });
  sym2(b => water(.22, -8, 8, b * 20, b * 28, 0x3fb6f0, .8));
  // pool floaties
  sym4((a, b) => { const f = new THREE.Mesh(new THREE.TorusGeometry(1, .35, 8, 20), [MAT.red, MAT.yellow, mt(0x3fae5a, .5), MAT.orange][(a + 1 + b + 1) % 4]); f.rotation.x = Math.PI / 2; f.position.set(S(a * 19), .45, S(b * 3)); ARENA.add(f); bx(a * 19 - .6, a * 19 + .6, 0, .7, b * 3 - .6, b * 3 + .6, null, { hidden:true }); });
  // Geometry: water slides on the sides (tower + slide), central bouncy castle that launches you
  sym2(a => {
    bc(a * (hx - 4), 0, 5, 5, 0, 7, MAT.yellow, { cap:MAT.red }); padTo(a * (hx - 4), 4.5, 0, a * (hx - 4), 1, 7, 1.5);
    rp(a > 0 ? hx - 6.5 : -hx + 4.5, a > 0 ? hx - 4.5 : -hx + 6.5, -20, -2.5, 'z', 0, 7, MAT.blue); rp(a > 0 ? hx - 6.5 : -hx + 4.5, a > 0 ? hx - 4.5 : -hx + 6.5, 2.5, 20, 'z', 7, 0, MAT.red);
  });
  bc(0, 0, 8, 8, 0, 2.2, MAT.red, { bevel:.6, cap:MAT.yellow }); sym4((a, b) => { cylS(a * 3.6, b * 3.6, .9, 2.2, 2, [MAT.blue, MAT.yellow][(a + b + 2) / 2 % 2 | 0], 12); coneV(a * 3.6, b * 3.6, 1.1, 4.2, 1.2, MAT.red, 12); });
  sym2(b => rp(-1.6, 1.6, b > 0 ? 4 : -9, b > 0 ? 9 : -4, 'z', b > 0 ? 2.2 : 0, b > 0 ? 0 : 2.2, MAT.yellow));
  PADS.push({ x:0, z:0, y:2.2, r:2.6, vx:0, vy:21, vz:0 }); addGeo(new THREE.CylinderGeometry(2.2, 2.2, .05, 24), MAT.yellow, 0, 2.25, 0);
  sym4((a, b) => { cover(a * 6, b * 14, 3, 'x', 1.0, W); bc(a * 22, b * 26, 3, 1, 0, .9, mt(0xf2efe8, .7), { curb:false }); });
  sym2(b => { for (const x of [-24, -12, 0, 12, 24]) sp(x, 0, b * (hz - 3)); sp(-18, 0, b * 14); sp(18, 0, b * 14); });
  [[0, 0, 12, 4], [0, 0, -12, 4], [hx - 4, 7, 0, 2], [-hx + 4, 7, 0, 2], [19, 0, 0, 4]].forEach(h => hill(...h));
}
defMap('splash', 'Splash', 'Waterpark: pools, floaties, slides and a bouncy castle launcher', 'splash', { hx:37, hz:40, teamAxis:'z' }, () => buildSplash(37, 40));

// 20. Station
function buildStation(hx, hz) {
  const Wd = MAT.wall, Dk = mt(0x5a3d24, .85), Rl = mt(0x6b6e73, .4, .7), Loco = mt(0x2c2f36, .5, .4);
  floorMesh(hx, hz); perim(hx, hz, 7, MAT.dark, Dk);
  // Geometry: tracks down the middle, raised platform, parked train cars
  for (const x of [-3.2, -1.8, 1.8, 3.2]) vb(x - .08, x + .08, 0, .15, -hz, hz, Rl, .02);
  for (let z = -hz; z < hz; z += 1.4) { vb(-4, -1, 0, .08, z, z + .3, Dk, .01); vb(1, 4, 0, .08, z, z + .3, Dk, .01); }
  bx(-9, -5.5, 0, .9, -30, 30, mt(0x8a7a66, .9), { cap:MAT.trim }); bx(5.5, 9, 0, .9, -30, 30, mt(0x8a7a66, .9), { cap:MAT.trim });
  bx(-9, -5.5, 4, 4.3, -12, 12, Dk, { noWalk:true, curb:false, ao:false }); for (const z of [-10, 0, 10]) bc(-7.2, z, .4, .4, .9, 3.1, Dk, { curb:false });
  const car = (x, z, len, col) => { bc(x, z, 3, len, 0, 3.6, col, { bevel:.15 }); vb(x - 1.55, x + 1.55, 2.2, 2.9, z - len / 2 + .5, z + len / 2 - .5, mt(0x2c3e55, .2, .3), .01); };
  car(-2.5, -26, 12, Loco); car(-2.5, -13, 12, mt(0x8a3a2a, .6)); car(2.5, 14, 12, mt(0x8a3a2a, .6)); car(2.5, 27, 12, Loco);
  cylV(-2.5, -31, .7, 3.6, 1.6, Loco, 10);
  // wooden town buildings with rooftop walkways and plank bridges across alleys
  sym2(a => {
    for (const z of [-42, -22, 0, 22, 42]) {
      const h = Math.abs(z) === 22 ? 5 : 6;
      bx(a * 16, a * 30, 0, h, z - 7, z + 7, Wd, { cap:Dk }); windowsZ(a * 15.96, z - 6, z + 6, 2.2, 3.6, 3, mt(0x3a2a1e, .5));
      bc(a * 15.2, z, 1.4, 6, 0, 3, Dk, { curb:false });
    }
    for (const z of [-32, -11, 11, 32]) { const h0 = Math.abs(z) === 11 ? 6 : 6; slab(a * 22, a * 25, z - 3, z + 3, h0 === 6 && Math.abs(z) === 11 ? 5.5 : 5.5, Dk, .3); }
    rp(a > 0 ? 30 : -34, a > 0 ? 34 : -30, -14, -2, 'z', 0, 6, Dk); rp(a > 0 ? 30 : -34, a > 0 ? 34 : -30, 2, 14, 'z', 6, 0, Dk);
    for (const z of [-42, 0, 42]) coverAt(a * 23, z, 4, 'x', 6, 1.0, Dk);
  });
  // power lines along the street
  sym2(a => { for (let z = -48; z <= 48; z += 16) { cylV(a * 12, z, .15, 0, 7.5, Dk, 6); vb(a * 11, a * 13, 7.2, 7.35, z - .08, z + .08, Dk, .01); } beam([a * 11.2, 7.3, -48], [a * 11.2, 7.3, 48], .03, mt(0x111111, .5)); beam([a * 12.8, 7.3, -48], [a * 12.8, 7.3, 48], .03, mt(0x111111, .5)); });
  // Cover: crates, barrels, a water trough
  sym4((a, b) => { crate(a * 11, b * 18); crate(a * 11, b * 36, 1.4); cylS(a * 12.5, b * 6, .55, 0, 1.2, mt(0x7a5230, .8), 12); cover(a * 38, b * 26, 4, 'z', 1.2, Wd, Dk); });
  sym2(a => { for (const z of [-40, -26, -12, 12, 26, 40]) sp(a * 40, 0, z); sp(a * 23, 6, -42); sp(a * 23, 6, 42); });
  [[0, 0, 0, 4], [7.2, .9, 20, 2.5], [-7.2, .9, -20, 2.5], [23, 6, 4, 2.5], [-23, 6, -4, 2.5]].forEach(h => hill(...h));
}
defMap('station', 'Station', 'Sunset Western train station: tracks, trains, rooftops and power lines', 'west', { hx:50, hz:55, teamAxis:'x', navStep:4 }, () => buildStation(50, 55));

// 21. Editor Workspace
defMap('editor', 'Editor Workspace', 'Inside a level editor: grid baseplate, giant axis arrows, grey blockout', 'editor', { hx:37, hz:37, teamAxis:'x' }, () => {
  const hx = 37, Gy = mt(0xa9adb3, .9), Gy2 = mt(0x8f9399, .9);
  floorMesh(hx, hx); perim(hx, hx, 5, Gy2);
  // Decor: giant floating transform arrows (x red, y green, z blue)
  const arrow = (axis, col) => { const m = glow(col), L = 14; const g = new THREE.Group(); const sh = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, L, 12), m); sh.position.y = L / 2; const hd = new THREE.Mesh(new THREE.ConeGeometry(1, 2.6, 16), m); hd.position.y = L + 1.3; g.add(sh, hd); if (axis === 'x') g.rotation.z = -Math.PI / 2; if (axis === 'z') g.rotation.x = Math.PI / 2; g.position.set(0, 12, 0); ARENA.add(g); };
  arrow('x', 0xff4d4d); arrow('y', 0x4dff7a); arrow('z', 0x4d8dff);
  const cube = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), glow(0xffffff)); cube.position.set(0, 12, 0); ARENA.add(cube);
  // Geometry/Cover: untextured grey blockout
  bc(0, 0, 8, 8, 0, 2.5, Gy); sym2(a => rp(a > 0 ? 4 : -10, a > 0 ? 10 : -4, -1.5, 1.5, 'x', a > 0 ? 2.5 : 0, a > 0 ? 0 : 2.5, Gy));
  sym4((a, b) => {
    bc(a * 18, b * 18, 6, 6, 0, 4, Gy); padTo(a * 13, b * 13, 0, a * 18, b * 18, 4, 1.5); coverAt(a * 16, b * 18, 2, 'z', 4, 1);
    bc(a * 8, b * 22, 2, 6, 0, 1.3, Gy2); bc(a * 26, b * 6, 6, 2, 0, 1.3, Gy2); bc(a * 30, b * 28, 3, 3, 0, 2, Gy); bc(a * 12, b * 6, 2, 2, 0, 2.6, Gy);
  });
  // glowing spawn pads
  sym2(a => { for (const z of [-24, -12, 0, 12, 24]) { sp(a * 33, 0, z); vb(a * 33 - 1, a * 33 + 1, 0, .03, z - 1, z + 1, glow(a > 0 ? 0xff7a7a : 0x7aa8ff), .005); } sp(a * 20, 0, 34); sp(a * 20, 0, -34); });
  [[0, 2.5, 0, 3], [18, 4, 18, 2.5], [-18, 4, -18, 2.5], [0, 0, 18, 4], [0, 0, -18, 4]].forEach(h => hill(...h));
});

// 22. Village
defMap('village', 'Village', 'Snowy mountain village: cabins, chimneys, a town well and fences', 'village', { hx:42, hz:42, teamAxis:'x' }, () => {
  const hx = 42, Wd = MAT.wall, Rf = mt(0x8a3a2a, .8), St = mt(0x8f8a86, .9), Sn = mt(0xf6f9fc, .95);
  floorMesh(hx, hx); perim(hx, hx, 6, mt(0xa9b3c0, .9), Sn);
  // Geometry: cabins with pitched roofs and stone chimneys
  const cabin = (cx, cz, w, d, ridge) => { bc(cx, cz, w, d, 0, 3.4, Wd, { cap:mt(0x5e4030, .9) }); gable(cx - w / 2 - .3, cx + w / 2 + .3, cz - d / 2 - .3, cz + d / 2 + .3, 3.4, 2.2, Rf, ridge); bc(cx + w / 2 - 1.2, cz, 1, 1, 3.4, 3.4, St); vb(cx - .7, cx + .7, 0, 2.2, cz - d / 2 - .05, cz - d / 2 - .02, mt(0x3a2a1e, .8), .01); };
  sym4((a, b) => { cabin(a * 14, b * 14, 7, 6, 'x'); cabin(a * 30, b * 12, 6, 7, 'z'); cabin(a * 14, b * 32, 6, 6, 'x'); });
  // central town square well
  cylS(0, 0, 1.6, 0, 1.1, St, 16); sym4((a, b) => bc(a * 1.3, b * 1.3, .25, .25, 1.1, 2, Wd, { curb:false })); gable(-1.8, 1.8, -1.8, 1.8, 3.1, 1.1, Rf, 'x');
  // Cover: fences, woodpiles, pine trees, snowdrifts
  sym4((a, b) => {
    bx(a * 22, a * 22.2, 0, 1.1, b * 20, b * 30, Wd, { curb:false }); bx(a * 4, a * 10, 0, 1.1, b * 24, b * 24.2, Wd, { curb:false });
    bc(a * 6, b * 7, 3, 1.2, 0, 1.0, mt(0x7a5230, .9), { bevel:.2 }); bc(a * 24, b * 4, 2.4, 3, 0, 1.0, Sn, { bevel:.4, curb:false });
    tree(a * 36, b * 36, 1.4, true); tree(a * 26, b * 38, 1.1, true); tree(a * 38, b * 24, 1.2, true);
  });
  sym2(a => { for (const z of [-32, -20, -6, 6, 20, 32]) sp(a * 38, 0, z); sp(a * 22, 0, 0); });
  [[0, 0, 0, 4], [22, 0, 18, 3], [-22, 0, -18, 3], [0, 0, 24, 4], [0, 0, -24, 4]].forEach(h => hill(...h));
});

// 23. Westown
defMap('westown', 'Westown', 'Dusty main street: saloons with porches, water towers and wagons', 'west', { hx:45, hz:45, teamAxis:'z' }, () => {
  const hx = 45, Wd = MAT.wall, Dk = mt(0x5a3d24, .85), Cv = mt(0xf2e6cc, .9);
  floorMesh(hx, hx); perim(hx, hx, 7, MAT.dark, Dk);
  // Geometry: two-storey saloons both sides of the main street, walkable porch roofs with stairs
  sym2(a => {
    for (const z of [-30, -10, 10, 30]) {
      bx(a * 14, a * 28, 0, 7, z - 7, z + 7, Wd, { cap:Dk }); windowsZ(a * 13.96, z - 6, z + 6, 4.4, 5.8, 3, mt(0x3a2a1e, .5));
      slab(a * 10, a * 14, z - 7, z + 7, 3.4, Dk, .3); for (const dz of [-6.5, 0, 6.5]) bc(a * 10.4, z + dz, .3, .3, 0, 3.1, Dk, { curb:false });
      coverAt(a * 10.3, z, 3, 'z', 3.4, 1.0, Dk);
    }
    for (const z of [-20, 20]) rp(a > 0 ? 10 : -14, a > 0 ? 14 : -10, z > 0 ? 17 : -23, z > 0 ? 23 : -17, 'z', z > 0 ? 0 : 3.4, z > 0 ? 3.4 : 0, Dk);
  });
  // water towers (top reachable by pad), hitching posts, covered wagons
  sym2(a => sym2(b => { for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) bc(a * 36 + dx, b * 4 + dz, .3, .3, 0, 7, Dk, { curb:false }); cylS(a * 36, b * 4, 2.6, 7, 3.2, mt(0x8a5a36, .8), 16); slab(a * 36 - 2, a * 36 + 2, b * 4 - 2, b * 4 + 2, 10.2, Dk, .2); padTo(a * 36, b * 9, 0, a * 36, b * 4, 10.2, 2); }));
  sym4((a, b) => {
    for (const z of [6, 14, 26]) bx(a * 8.5, a * 8.7, 0, 1.1, b * z - 1.5, b * z + 1.5, Dk, { curb:false });
    bc(a * 4, b * 20, 2.2, 5, 0, 1.6, Wd, { bevel:.1 }); for (const dz of [-1.8, 0, 1.8]) cylV(a * 4, b * 20 + dz, 1.15, 1.6, .1, Cv, 12);
    cylV(a * 4, b * 20, 1.1, 1.6, 1.4, Cv, 10); crate(a * 38, b * 22); crate(a * 38, b * 38, 1.4);
  });
  sym2(b => { for (const x of [-30, -18, -6, 6, 18, 30]) sp(x, 0, b * 42); sp(-12, 3.4, b * 30); sp(12, 3.4, b * 30); });
  [[0, 0, 0, 4], [12, 3.4, 10, 2.5], [-12, 3.4, -10, 2.5], [36, 10.2, 4, 1.6], [-36, 10.2, -4, 1.6]].forEach(h => hill(...h));
});

// 25. Gate
defMap('gate', 'Gate', 'A giant wall with seven openings at different heights, ramps over blue water', 'clean', { hx:42, hz:45, teamAxis:'z', floor:false, killY:-2.5 }, () => {
  const W = mt(0xe9e4da, .85), Cap = MAT.teal, Br = mt(0x6d7682, .5, .4);
  water(-3, -160, 160, -160, 160, 0x2b9be8);
  sym2(b => ground(-42, 42, b * 14, b * 45, 0, MAT.floor)); invisWalls(42, 45, 30);
  // the monumental wall (z -2..2) with 7 openings: 3 at ground, 2 mid (y 6), 2 high (y 12)
  const cols = [[-42, -33, null], [-33, -27, [12, 15.5]], [-27, -18, null], [-18, -12, [0, 4]], [-12, -9, null], [-9, -3, [6, 9.5]], [-3, 3, [0, 4]], [3, 9, [6, 9.5]], [9, 12, null], [12, 18, [0, 4]], [18, 27, null], [27, 33, [12, 15.5]], [33, 42, null]];
  for (const [x0, x1, gap] of cols) { if (!gap) { bx(x0, x1, 0, 18, -2, 2, W, { cap:Cap, curb:false }); continue; } if (gap[0] > 0) bx(x0, x1, 0, gap[0], -2, 2, W, { curb:false }); bx(x0, x1, gap[1], 18, -2, 2, W, { curb:false, cap:Cap }); }
  for (const x of [-15, 0, 15]) slab(x - 3, x + 3, -2, 2, 0, Br, .5);
  sym2(b => {
    // flat bridges to the ground openings, ramps to the mid and high openings (crisscrossing over the water)
    for (const x of [-15, 0, 15]) slab(x - 2.5, x + 2.5, Math.min(b * 2, b * 14), Math.max(b * 2, b * 14), 0, Br, .5);
    for (const x of [-6, 6]) rp(x - 1.6, x + 1.6, b > 0 ? 2 : -14, b > 0 ? 14 : -2, 'z', b > 0 ? 6 : 0, b > 0 ? 0 : 6, Br, .5);
    for (const x of [-30, 30]) rp(x - 1.6, x + 1.6, b > 0 ? 2 : -30, b > 0 ? 30 : -2, 'z', b > 0 ? 12 : 0, b > 0 ? 0 : 12, Br, .5);
    rp(-24, -9, b * 6.5 - 1.5, b * 6.5 + 1.5, 'x', 0, 4.5, Br, .4); rp(9, 24, b * 6.5 - 1.5, b * 6.5 + 1.5, 'x', 4.5, 0, Br, .4);
    for (const x of [-30, -15, 0, 15, 30]) cover(x, b * 20, 4, 'x', 1.25, W, Cap);
    for (const x of [-24, -8, 8, 24]) cover(x, b * 32, 3, 'z', 1.25, W, Cap);
    for (const x of [-35, -21, -7, 7, 21, 35]) sp(x, 0, b * 42);
  });
  [[0, 0, 0, 2.5], [6, 6, 0, 2], [-6, 6, 0, 2], [0, 0, 22, 4], [0, 0, -22, 4], [30, 12, 0, 2]].forEach(h => hill(...h));
});

// 26. Factory
defMap('factory', 'Factory', 'Industrial warehouse: conveyors, catwalks, giant vats and machinery', 'factory', { hx:45, hz:45, teamAxis:'x' }, () => {
  const hx = 45, Mt = mt(0x6d7682, .45, .55), Vat = mt(0xb9c2cc, .3, .7), Bl = MAT.yellow;
  floorMesh(hx, hx); perim(hx, hx, 12, MAT.wall, MAT.yellow);
  // conveyor belts (moving stripes)
  const beltTex = (() => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#26282d'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#3a3d44'; for (let i = 0; i < 64; i += 16) g.fillRect(0, i, 64, 6); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  sym2(b => { bx(-26, 26, 0, 1.1, b * 6 - 1.2, b * 6 + 1.2, Mt, { curb:false }); const top = new THREE.Mesh(new THREE.PlaneGeometry(S(52), S(2.2)), new THREE.MeshLambertMaterial({ map:beltTex })); top.rotation.x = -Math.PI / 2; top.position.set(0, 1.12, S(b * 6)); beltTex.repeat.set(26, 1); ARENA.add(top); });
  MAPFX.push(t => { beltTex.offset.x = -t * .6; });
  // giant vats with catwalks between them
  sym4((a, b) => { cylS(a * 20, b * 20, 4, 0, 7, Vat, 24); cylV(a * 20, b * 20, 4.3, 7, .35, Mt, 24); });
  sym2(b => { slab(-16, 16, b * 19, b * 21, 6, Mt, .3); slab(-24, 24, b * 15.5, b * 16, 6, Mt, .3); });
  sym2(a => { slab(a * 19, a * 21, -16, 16, 6, Mt, .3); rp(a > 0 ? 24 : -34, a > 0 ? 34 : -24, -1.5, 1.5, 'x', a > 0 ? 6 : 0, a > 0 ? 0 : 6, Mt, .4); slab(a * 21, a * 24, -1.5, 1.5, 6, Mt, .3); });
  sym4((a, b) => { slab(a * 16, a * 20, b * 20, b * 21, 6, Mt, .3); bc(a * 20, b * 20, 9, 9, 6.6, .3, Mt, { hidden:true }); });
  // Cover: shipping crates, stacked machinery with pipes
  sym4((a, b) => {
    container(S(a * 34 - 3), S(a * 34 + 3), 2.6, S(b * 28 - 1.3), S(b * 28 + 1.3), a * b > 0 ? MAT.blue : MAT.orange);
    bc(a * 8, b * 30, 4, 4, 0, 2.6, Mt); bc(a * 8, b * 30, 2.4, 2.4, 2.6, 2, Bl); cylV(a * 8, b * 30, .3, 4.6, 4, Mt, 8);
    bc(a * 36, b * 10, 3, 6, 0, 2.2, Mt, { cap:Bl }); crate(a * 30, b * 18, 1.6, 0, mt(0x7a5230, .8));
  });
  sym2(a => { for (const z of [-36, -24, -12, 12, 24, 36]) sp(a * 42, 0, z); sp(a * 22.5, 6, 0); });
  [[0, 0, 0, 4], [0, 6, 20, 2.5], [0, 6, -20, 2.5], [20, 6, 0, 2.5], [-20, 6, 0, 2.5]].forEach(h => hill(...h));
});

// 27. Colosseum
defMap('colosseum', 'Colosseum', 'Huge round Roman arena: tiered walls, broken pillars and a sand pit', 'colosseum', { hx:58, hz:58, teamAxis:'x', navStep:5 }, () => {
  const St = MAT.wall, St2 = mt(0xc4b08c, .9), R = 52;
  floorMesh(58, 58); invisWalls(58, 58, 30);
  // tiered stadium seating: three rings of blocks around the pit
  for (let i = 0; i < 64; i++) {
    const an = i / 64 * Math.PI * 2, c = Math.cos(an), s = Math.sin(an);
    bc(c * R, s * R, 3.2, 3.2, 0, 3, St, { curb:false, bevel:.1 }); bc(c * (R + 2.5), s * (R + 2.5), 3.2, 3.2, 0, 5.5, St2, { curb:false, bevel:.1 }); bc(c * (R + 5), s * (R + 5), 3.4, 3.4, 0, 8, St, { curb:false, bevel:.1 });
    if (i % 4 === 0) vb(c * (R - 1.6) - .6, c * (R - 1.6) + .6, 0, 2.6, s * (R - 1.6) - .6, s * (R - 1.6) + .6, mt(0x3a2f25, .9), .05);
  }
  // broken pillars around the outer ring
  for (let i = 0; i < 16; i++) { const an = (i + .5) / 16 * Math.PI * 2, h = [6, 3.5, 5, 2.4][i % 4]; cylS(Math.cos(an) * 44, Math.sin(an) * 44, 1.2, 0, h, St2, 14); cylV(Math.cos(an) * 44, Math.sin(an) * 44, 1.45, h, .35, St, 14); }
  // central dais with ramps, and broken arches in a ring
  bc(0, 0, 10, 10, 0, 2, St2, { cap:St }); sym2(a => { rp(a > 0 ? 5 : -10, a > 0 ? 10 : -5, -1.6, 1.6, 'x', a > 0 ? 2 : 0, a > 0 ? 0 : 2, St2); rp(-1.6, 1.6, a > 0 ? 5 : -10, a > 0 ? 10 : -5, 'z', a > 0 ? 2 : 0, a > 0 ? 0 : 2, St2); });
  for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2, c = Math.round(Math.cos(an) * 1e3) / 1e3, sn = Math.round(Math.sin(an) * 1e3) / 1e3, px = c * 22, pz = sn * 22;
    if (i % 2 === 0) { const ax = Math.abs(c) > .5; bc(px + (ax ? 0 : 2.6), pz + (ax ? 2.6 : 0), 1.4, 1.4, 0, 4.5, St2); bc(px - (ax ? 0 : 2.6), pz - (ax ? 2.6 : 0), 1.4, 1.4, 0, 4.5, St2); bc(px, pz, ax ? 1.4 : 6.6, ax ? 6.6 : 1.4, 4.5, 1, St); }
    else { cylS(px, pz, 1, 0, 3.2, St2, 12); bc(px + 2.4, pz, 2.2, 1.2, 0, 1.2, St2, { bevel:.25 }); } }
  // rubble cover and ramps up the first tier
  sym4((a, b) => { bc(a * 18, b * 14, 4, 2, 0, 1.2, St2, { bevel:.3 }); bc(a * 30, b * 26, 2, 4, 0, 1.3, St2, { bevel:.3 }); });
  for (let i = 0; i < 4; i++) { const an = i / 4 * Math.PI * 2 + Math.PI / 4, c = Math.cos(an), s = Math.sin(an); padTo(c * 46, s * 46, 0, c * 52, s * 52, 3, 1.5); }
  for (let i = 0; i < 16; i++) { const an = i / 16 * Math.PI * 2; sp(Math.cos(an) * 38, 0, Math.sin(an) * 38); }
  fillCover(36, 36, 9, St2, St, (x, z) => Math.hypot(x, z) > 36 || Math.hypot(x, z) < 8);
  [[0, 0, 0, 6], [26, 0, 0, 4], [-26, 0, 0, 4], [0, 0, 26, 4], [0, 0, -26, 4]].forEach(h => hill(...h));
});

// 28. Obstacle Course
defMap('obstacle', 'Obstacle Course', 'Parkour course over a void: step-ups, balance beams, a launch pad and cover walls', 'obstacle', { hx:20, hz:87, teamAxis:'z', floor:false, killY:-12, navStep:2 }, () => {
  const P = MAT.wall, Or = MAT.orange, Bm = mt(0x5b636e, .5, .4), Bl = MAT.blue;
  sym2(b => {
    const z = s => b * s, Z = (a, c) => [Math.min(z(a), z(c)), Math.max(z(a), z(c))];
    const sl = (x0, x1, a, c, y, m, th) => { const [z0, z1] = Z(a, c); slab(x0, x1, z0, z1, y, m || P, th || 1); };
    sl(-14, 14, 76, 87, 0); coverAt(-6, z(76.4), 4, 'x', 0, 1.2, Or); coverAt(6, z(76.4), 4, 'x', 0, 1.2, Or);
    sl(-1.2, 1.2, 73, 76, 0, Bl, .5);                                   // bridge
    sl(-6, 6, 66, 73, 0);                                               // step 1
    sl(-12, -4, 56, 63, .5); sl(4, 12, 56, 63, .5);                     // split step-ups
    sl(-6, -4, 63, 66, .5, Bl, .5); sl(4, 6, 63, 66, .5, Bl, .5);
    sl(-9, 9, 46, 53, 1); coverAt(0, z(49.5), 3, 'x', 1, 1.2, Or);       // step 3
    sl(-6, -4, 53, 56, 1, Bl, .5); sl(4, 6, 53, 56, 1, Bl, .5);
    for (const x of [-8, 0, 8]) sl(x - .9, x + .9, 34, 46, 1.5, Bm, .4);  // balance beams
    sl(-9, 9, 26, 34, 2); coverAt(-4, z(30), 3, 'x', 2, 1.2, Or); coverAt(4, z(28), 3, 'x', 2, 1.2, Or);
    padTo(0, z(31), 2, 0, z(19), 6, 1.5);                               // launch pad to the high ledge
    sl(-4, 4, 16, 22, 6); coverAt(0, z(16.4), 3, 'x', 6, 1.0, Or);
    rp(-1.6, 1.6, b > 0 ? 8 : -16, b > 0 ? 16 : -8, 'z', b > 0 ? 2 : 6, b > 0 ? 6 : 2, Bm, .4);
    sl(-12, -6, 10, 24, 2); sl(6, 12, 10, 24, 2);                       // side paths
    sl(-9, -7, 24, 26, 2, Bl, .5); sl(7, 9, 24, 26, 2, Bl, .5);
    for (const x of [-9, 0, 9]) sp(x, 0, b * 82); sp(-4, 0, b * 70); sp(4, 0, b * 70); sp(-8, .5, b * 60);
  });
  slab(-12, 12, -8, 8, 2, P, 1); coverAt(-5, 0, 3, 'z', 2, 1.2, Or); coverAt(5, 0, 3, 'z', 2, 1.2, Or); coverAt(0, -4, 3, 'x', 2, 1.2, Or); coverAt(0, 4, 3, 'x', 2, 1.2, Or);
  sym2(a => slab(a > 0 ? 6 : -12, a > 0 ? 12 : -6, -10, 10, 2, P, 1));
  [[0, 2, 0, 3.5], [0, 6, 19, 2.5], [0, 6, -19, 2.5], [9, 2, 17, 2.5], [-9, 2, -17, 2.5]].forEach(h => hill(...h));
});

// 29. Breakable Tiles
defMap('tiles', 'Breakable Tiles', 'Two floating layers of tiles that break when shot or stood on', 'tiles', { hx:35, hz:35, teamAxis:'x', floor:false, killY:-16 }, () => {
  const cols = [0xff5d73, 0xffc83d, 0x4ade80, 0x4ea1ff, 0xb388ff, 0xff8a3d];
  tileGrid(-28, -28, 16, 16, 3.5, 0, cols);
  tileGrid(-28, -28, 16, 16, 3.5, -8, cols.slice().reverse());
  // a few solid safe spots on the top layer
  sym4((a, b) => { slab(a * 26, a * 31, b * 26, b * 31, .01, MAT.dark, .6); });
  sym4((a, b) => { sp(a * 24, 0, b * 10); sp(a * 10, 0, b * 24); sp(a * 28.5, 0, b * 28.5); });
  [[0, 0, 0, 4], [14, 0, 14, 3], [-14, 0, -14, 3], [0, -8, 0, 4]].forEach(h => hill(...h));
});

// 30. Flat Testing Grid
defMap('grid', 'Flat Testing Grid', 'Huge flat grid with two distant spawns for movement and aim practice', 'grid', { hx:128, hz:128, teamAxis:'x', navStep:8 }, () => {
  floorMesh(128, 128); perim(128, 128, 4, MAT.dark);
  sym2(a => { for (const z of [-12, -6, 0, 6, 12]) { sp(a * 100, 0, z); sp(a * 106, 0, z); } });
  [[0, 0, 0, 6], [50, 0, 0, 5], [-50, 0, 0, 5]].forEach(h => hill(...h));
});

// 24. Big variants: 1.75x footprint, wider lanes, an extra flanking tier
// is this rectangle on open, safe ground (no solids, spawns or pads nearby)?
function freeRect(x0, x1, z0, z1, y) {
  const hit = s => !s.off && s.x1 > x0 && s.x0 < x1 && s.z1 > z0 && s.z0 < z1 && (s.t === 'ramp' || s.y1 > y + .05) && (s.t === 'ramp' ? true : s.y0 < y + 3);
  if (SOLIDS.length < 3000 || x1 - x0 > 60 || z1 - z0 > 60) { if (SOLIDS.some(hit)) return false; }
  else for (let x = x0; x <= x1 + SG.cell; x += SG.cell) for (let z = z0; z <= z1 + SG.cell; z += SG.cell) { for (const s of solidsNear(Math.min(x, x1), Math.min(z, z1))) if (hit(s)) return false; }   // big maps: only look at nearby blocks
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2]]) if (Math.abs(floorAt(x, z, y + .5, 0) - y) > .05) return false;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (SPAWNS.some(p => Math.hypot(p[0] - cx, p[2] - cz) < 4.5) || PADS.some(p => Math.hypot(p.x - cx, p.z - cz) < 5)) return false;
  return true;
}
// scatter mirrored waist-high cover over open ground (keeps big, open maps fun)
const COVER_COLS = [() => mt(0xf28a2e, .7), () => mt(0x3aa0e8, .7), () => mt(0xf2c230, .7), () => mt(0x47c27a, .7), () => mt(0xe8556a, .7)];
function fillCover(hx, hz, step, m, cap, keep) {
  let n = 0; const k = K; hx *= k; hz *= k; step *= Math.sqrt(k);   // called in map units; works in world metres
  for (let x = step / 2; x < hx - 4; x += step) for (let z = step / 2; z < hz - 4; z += step) {
    if (keep && keep(x / k, z / k)) continue;
    const ax = ((x / step | 0) + (z / step | 0)) % 2 ? 'x' : 'z', w = ax === 'x' ? 2.2 : .45, d = ax === 'x' ? .45 : 2.2;
    const pts = [[x, z], [-x, z], [x, -z], [-x, -z]];
    if (!pts.every(([px, pz]) => freeRect(px - w - 1.2, px + w + 1.2, pz - d - 1.2, pz + d + 1.2, 0))) continue;
    // plain cover gets a bright play-area palette so maps aren't all grey
    const cm = m || COVER_COLS[(n + (x * 7 | 0)) % COVER_COLS.length]();
    for (const [px, pz] of pts) box(px - w, px + w, 0, 1.25, pz - d, pz + d, cm, { cap:cap || MAT.trim, bevel:.06 });
    n++;
  }
  return n;
}
function extraTier(hx, hz) {
  // raised flank walkways along both long sides, added only where they fit
  for (const a of [1, -1]) for (let z = -hz * .7; z < hz * .7; z += hz * .35) {
    const x0 = a > 0 ? hx - 7 : -hx + 2, x1 = a > 0 ? hx - 2 : -hx + 7, z0 = z, z1 = z + hz * .28;
    if (!freeRect(x0 - .5, x1 + .5, z0 - 7, z1 + 7, 0)) continue;
    box(x0, x1, 0, 3.5, z0, z1, MAT.wall, { cap:MAT.orange });
    ramp(x0, x1, z0 - 6, z0, 'z', 0, 3.5); ramp(x0, x1, z1, z1 + 6, 'z', 3.5, 0);
    box(a > 0 ? x0 : x1 - .6, a > 0 ? x0 + .6 : x1, 3.5, 4.6, (z0 + z1) / 2 - 1.5, (z0 + z1) / 2 + 1.5, MAT.metal);
  }
  fillCover(hx, hz, 15);
}
const BIG = [['arena', buildArena, [27, 32]], ['backrooms', buildBackrooms, [34, 34]], ['crossroads', buildCrossroads, [60]], ['graveyard', buildGraveyard, [42]], ['onyx', buildOnyx, [30]], ['splash', buildSplash, [37, 40]], ['station', buildStation, [50, 55]]];
for (const [id, fn, args] of BIG) {
  const base = MAPS[id];
  const kk0 = BIGK * (TIGHT[id] || 1);
  defMap('big-' + id, 'Big ' + base.n, base.desc + ' · bigger, with an extra flanking tier', base.theme, Object.assign({}, base.w, { hx:Math.round(base.w.hx * kk0), hz:Math.round(base.w.hz * kk0), navStep:Math.max(3, Math.round(base.w.hx * kk0 / 12)), big:true }), () => {
    const kk = BIGK * (TIGHT[id] || 1);
    K = kk; try { fn(...args); } finally { K = 1; }
    if (id !== 'onyx' && id !== 'backrooms') extraTier(base.w.hx * kk, base.w.hz * kk);
  });
}
const MAP_ORDER = ['foundry', 'arena', 'backrooms', 'battleground', 'brawl', 'bridge', 'chess', 'construction', 'crossroads', 'delta', 'dimension', 'docks', 'graveyard', 'iceberg', 'museum', 'onyx', 'playground', 'sandbox', 'range', 'splash', 'station', 'editor', 'village', 'westown', 'gate', 'factory', 'colosseum', 'obstacle', 'tiles', 'grid', 'big-arena', 'big-backrooms', 'big-crossroads', 'big-graveyard', 'big-onyx', 'big-splash', 'big-station'];

/* ---------- loading a map ---------- */
function loadMap(id) {
  const Mp = MAPS[id] || MAPS.foundry;
  const keepM = new Set(Object.values(MAT));
  ARENA.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m && !Array.isArray(m) && !keepM.has(m) && m.map && m.map.isCanvasTexture && m.map !== TEX.floor && m.map !== TEX.concrete && m.map !== TEX.slate) m.map.dispose(); });
  ARENA.clear(); if (typeof WATER !== 'undefined') { WATER.list.length = 0; for (const m of WATER.mats) m.dispose(); WATER.mats.length = 0; } SOLIDS.length = 0; PADS.length = 0; SPAWNS.length = 0; HILLS_.length = 0; STATIC.clear(); AO.pos = []; AO.uv = []; MAPFX.length = 0; TILES.list = []; TILES.grid = {}; TILES.mesh = null;
  const k = Mp.w.big ? 1 : TIGHT[Mp.id] || 1;
  Object.assign(WORLD, { floor:true, killY:-20, teamAxis:'x', navStep:3, big:false, hills:null }, Mp.w, { id:Mp.id, hx:Math.round(Mp.w.hx * k), hz:Math.round(Mp.w.hz * k), navStep:Math.max(2.5, (Mp.w.navStep || 3) * Math.min(1, k + .1)) });
  applyTheme(THEMES[Mp.theme] || THEMES.day);
  SG.off = true; K = k; try { Mp.build(); } finally { K = 1; SG.off = false; SG.n = -1; }
  flushStatic(); flushAO(); tilesFlush();
  HILLS.length = 0; HILLS.push(...HILLS_);
  NAV.nodes.length = 0; try { buildNav(); } catch (e) { console.warn('nav', e); }
  const far = Math.min(34, Math.max(WORLD.hx, WORLD.hz)); MOON.shadow.camera.left = MOON.shadow.camera.bottom = -far; MOON.shadow.camera.right = MOON.shadow.camera.top = far; MOON.shadow.camera.far = 220; MOON.shadow.camera.updateProjectionMatrix();
  return Mp;
}
function pickMap(pref) { if (pref && MAPS[pref]) return pref; const ids = MAP_ORDER.filter(i => i !== WORLD.id && i !== 'grid'); return ids[(Math.random() * ids.length) | 0]; }

/* ---------- pads that teleport or ride a zipline; tiles and map animations every frame ---------- */
function padUse(e, pd) {
  const V = e.vel, P = e.pos; e.onGround = false;
  if (pd.tp) { P.set(pd.tp[0], pd.tp[1], pd.tp[2]); V.set(0, 0, 0); burst(P.clone().setY(P.y + 1), 0xc9a6ff, 18, 4, .6, 1); return; }
  if (pd.zip) { const a = P.clone(), b = new V3(pd.zip[0], pd.zip[1] + .05, pd.zip[2]); e.zip = { a, b, t:0, d:a.distanceTo(b) }; return; }
  V.set(pd.vx, pd.vy * Math.sqrt(G.rules.gravity || 1), pd.vz);
}
function zipStep(e, dt) {
  const z = e.zip; z.t = Math.min(1, z.t + dt * 20 / z.d);
  const p = z.a.clone().lerp(z.b, z.t); p.y += Math.sin(z.t * Math.PI) * -.8; e.pos.copy(p);
  e.vel.copy(z.b).sub(z.a).setLength(20); e.onGround = false;
  if (z.t >= 1) { e.zip = null; e.vel.multiplyScalar(.3); e.vel.y = 2; }
}
{
  const _mp = movePlayer; movePlayer = function (dt, pad) { if (ME.zip) { zipStep(ME, dt); return; } return _mp(dt, pad); };
  const _bm = botMove; botMove = function (e, wish, dt, w, k) { if (e.zip) { zipStep(e, dt); return; } return _bm(e, wish, dt, w, k); };
  const _hs = hitscan; hitscan = function (org, dir, maxD, shooterId, pen) { const h = _hs(org, dir, maxD, shooterId, pen); if (!h.ent && TILES.list.length && (shooterId === 'me' || M.owns(shooterId))) { const w = rayWorld(org, dir, maxD, false); if (w && w.s && w.s.tile != null && !w.s.off) tileSet(w.s.tile, false); } return h; };
  const _rfx = renderFx; renderFx = function (m) { if (m.k === 'tile') { tileSet(m.i, false, true); return; } return _rfx(m); };
}
