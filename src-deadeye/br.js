/* ================= Battle Royale: 50 players ride the blimp over the 3 km Battle Island, drop, glide, loot,
   build (or Zero Build with an overshield), and beat the shrinking storm. Last one standing wins.
   Practice vs bots only (offline), so everything stays in sync. ================= */
MODES.br = { n:'Battle Royale', s:'50 players drop on a 3 km island. Loot, build, beat the storm. Last one standing wins', offline:true, rules:{ br:true, score:999, time:1800, size:50, map:'island' } };
MODES.brz = { n:'Battle Royale · Zero Build', s:'Same island, no building, a regenerating overshield instead', offline:true, rules:{ br:true, zb:true, score:999, time:1800, size:50, map:'island' } };

const RAR = [
  { n:'Common', c:0x9aa3ad, k:1 }, { n:'Uncommon', c:0x3fcf5a, k:1.08 }, { n:'Rare', c:0x3a8dff, k:1.16 },
  { n:'Epic', c:0xb04dff, k:1.25 }, { n:'Legendary', c:0xffb020, k:1.35 } ];
const BR_GUNS = ['ar', 'burst', 'shotgun', 'shorty', 'uzi', 'handgun', 'revolver', 'scout', 'minigun', 'rpg', 'glauncher', 'energy', 'paint', 'burstp', 'apex', 'viper'];
const HEALS = {
  bandage:{ n:'Bandages', i:'🩹', hp:15, cap:75, t:1.5 }, medkit:{ n:'Med Kit', i:'💊', hp:100, cap:100, t:3.2 },
  sshield:{ n:'Small Shield', i:'🔹', sh:25, cap:50, t:1 }, bshield:{ n:'Shield Potion', i:'🛡', sh:50, cap:100, t:2.2 } };
// BR.mats is your wood (older code and tests use it)
// mobility items: they sit in the hotbar like heals and are used with fire
const MOBS = { jpad:{ n:'Launch Pad', i:'🟢', max:2, c:0x2fd3b0 }, grapple:{ n:'Grappler', i:'🪝', max:6, c:0x8a939d }, warp:{ n:'Warpstone', i:'💜', max:3, c:0xb388ff }, horn:{ n:'Rush Horn', i:'📯', max:2, c:0xd9a441 } };
// Sprites: little elemental buddies you find on the island; carry one and it gives you a power
const SPRITES = {
  air:{ n:'Sky Sprite', c:0x9fe8ff, p:'Double jump · no fall slowdown' },
  water:{ n:'Tide Sprite', c:0x3aa0ff, p:'Slowly heals you and tops up shield' },
  fire:{ n:'Ember Sprite', c:0xff7a2a, p:'Your shots hit 15% harder' },
  earth:{ n:'Pebble Sprite', c:0x8bc34a, p:'Builds cost half and are 50% tougher' } };
for (const k of Object.keys(MOBS)) WBY['mob_' + k] = Object.assign({}, WBY.fists, { id:'mob_' + k, n:MOBS[k].n, fire:'none', mag:0, body:0, head:0, move:1, mob:k, desc:'Click to use' });
const HEAL_MAX = { bandage:15, medkit:3, sshield:6, bshield:3 };
// heals sit in the hotbar like guns (Fortnite style): each one gets a pretend weapon that doesn't shoot
for (const k of Object.keys(HEALS)) WBY['heal_' + k] = Object.assign({}, WBY.fists, { id:'heal_' + k, n:HEALS[k].n, fire:'none', mag:0, body:0, head:0, move:1, heal:k, desc:'Click to use' });
// building materials: wood is quick and weak, brick in between, metal slow and strong
const BMAT = { wood:{ n:'Wood', i:'🪵', hp:150, t:.22, c:0xc8955a }, brick:{ n:'Brick', i:'🧱', hp:250, t:.45, c:0xb8735a }, metal:{ n:'Metal', i:'⚙️', hp:400, t:.7, c:0xaab4c0 } }, BMATS = ['wood', 'brick', 'metal'];
const BR = {
  on:false, phase:'off', t:0, bus:null, loot:[], chests:[], built:[], inv:[], items:{}, mats:0, place:0, n:0,
  res:{ wood:0, brick:0, metal:0 }, bmat:'wood',
  storm:null, stormMesh:null, buildOn:false, piece:0, healT:0, healK:null, pois:[], ghost:null, zbT:0,
};
const brRoll = bias => { const r = Math.random() + (bias || 0) * .25, w = [.42, .72, .89, .97]; let i = 0; while (i < 4 && r > w[i]) i++; return i; };
const brAlive = () => [...M.ents.values()].filter(e => !e.out && (e.alive || e.inBus || e.sky));

/* ---------- Battle Island ---------- */
const POI_NAMES = ['Central City', 'Sunny Square', 'Pine Hollow', 'Rusty Docks', 'Crater Camp', 'Maple Mews', 'Windy Ridge', 'Lucky Lake', 'Tilted Tents', 'Frosty Farm', 'Pebble Point', 'Cozy Cove', 'Hilltop Huts', 'Breezy Bay', 'Sandy Shores', 'Mossy Mill', 'Echo Canyon', 'Daisy Dell', 'Lazy Links', 'Pleasant Park', 'Berry Bluffs', 'Clover Corner', 'Honey Hills', 'Rainbow Row', 'Puddle Port', 'Acorn Acres', 'Comet Crossing', 'Jelly Junction', 'Marble Meadow', 'Pumpkin Patch', 'Snowy Summit', 'Tumble Town', 'Willow Woods', 'Zigzag Zone', 'Bubble Bay', 'Cookie Cliffs', 'Dino Dunes', 'Fizzy Fields', 'Gadget Grove', 'Kite Keys', 'Lantern Lane', 'Nugget Narrows', 'Orbit Orchard', 'Pickle Pier', 'Robot Ranch', 'Taco Terrace'];
function brHouse(cx, cz, w, d, side, m, roofM, ramp) {
  const T = .3, H = 3.2, y0 = 0, dg = 1.9, KB = !!(ASSETS.props && ASSETS.props['b-wall']);
  if (KB) return brHouseK(cx, cz, w, d, side, m, roofM, ramp);
  const wall = (x0, x1, z0, z1) => bx(x0, x1, y0, H, z0, z1, m, { bevel:.04 });
  const X0 = cx - w / 2, X1 = cx + w / 2, Z0 = cz - d / 2, Z1 = cz + d / 2;
  const doorWall = (a0, a1, fixed, axis) => {   // a wall with a door gap in the middle and a lintel over it
    const mid = (a0 + a1) / 2;
    if (axis === 'x') { wall(a0, mid - dg / 2, fixed - T / 2, fixed + T / 2); wall(mid + dg / 2, a1, fixed - T / 2, fixed + T / 2); bx(mid - dg / 2, mid + dg / 2, 2.4, H, fixed - T / 2, fixed + T / 2, m, { bevel:.03 }); }
    else { wall(fixed - T / 2, fixed + T / 2, a0, mid - dg / 2); wall(fixed - T / 2, fixed + T / 2, mid + dg / 2, a1); bx(fixed - T / 2, fixed + T / 2, 2.4, H, mid - dg / 2, mid + dg / 2, m, { bevel:.03 }); }
  };
  side === 0 ? doorWall(X0, X1, Z1, 'x') : wall(X0, X1, Z1 - T, Z1);
  side === 1 ? doorWall(X0, X1, Z0, 'x') : wall(X0, X1, Z0, Z0 + T);
  side === 2 ? doorWall(Z0 + T, Z1 - T, X0, 'z') : wall(X0, X0 + T, Z0 + T, Z1 - T);
  side === 3 ? doorWall(Z0 + T, Z1 - T, X1, 'z') : wall(X1 - T, X1, Z0 + T, Z1 - T);
  slab(X0 - .2, X1 + .2, Z0 - .2, Z1 + .2, H + .3, roofM, .3);   // flat roof you can stand on
  // the roof ramp goes on the side away from the door, so it never blocks the way in
  if (ramp) { if (side === 3) rp(X0 - 5.2, X0 - .2, cz - 1.2, cz + 1.2, 'x', 0, H + .3, MAT.metal, .25); else rp(X1 + .2, X1 + 5.2, cz - 1.2, cz + 1.2, 'x', H + .3, 0, MAT.metal, .25); }
  brFurnish(X0 + T, X1 - T, Z0 + T, Z1 - T, side);
  return [{ x:cx, y:0, z:cz }, { x:cx + (w / 4), y:0, z:cz - d / 4 }, { x:cx, y:H + .3, z:cz }];
}
// the same house built from Kenney Building Kit walls, a doorway and a flat roof, with hidden boxes to bump into
function brHouseK(cx, cz, w, d, side, m, roofM, ramp) {
  const T = .3, H = 3.2, dg = 1.9, DW = 4.2, TW = 2.7, col = m.color.getHex();
  const X0 = cx - w / 2, X1 = cx + w / 2, Z0 = cz - d / 2, Z1 = cz + d / 2;
  (BR.houses = BR.houses || []).push({ cx, cz, w, d, side, X0, X1, Z0, Z1 });
  // keep the ground in front of the door clear of crates, other buildings and ramps
  { const dz = [[cx - 1.4, cx + 1.4, Z1, Z1 + 4.5], [cx - 1.4, cx + 1.4, Z0 - 4.5, Z0], [X0 - 4.5, X0, cz - 1.4, cz + 1.4], [X1, X1 + 4.5, cz - 1.4, cz + 1.4]][side]; (BR.doorZones = BR.doorZones || []).push(dz); }
  const solid = (x0, x1, y0, y1, z0, z1) => { const sb = bx(x0, x1, y0, y1, z0, z1, null, { hidden:true }); if (sb) sb.harv = 'wood'; return sb; };
  // lay tiles along one side: axis 'x' runs along x at fixed z, axis 'z' along z at fixed x
  const run = (a0, a1, fixed, axis, door) => {
    const tiles = [], seg = (b0, b1) => { const L = b1 - b0; if (L < .3) return; const n = Math.max(1, Math.round(L / TW)); for (let i = 0; i < n; i++) tiles.push(['b-wall', b0 + L * i / n, b0 + L * (i + 1) / n]); };
    if (door) { const mid = (a0 + a1) / 2; seg(a0, mid - DW / 2); tiles.push(['b-wall-doorway-square', mid - DW / 2, mid + DW / 2]); seg(mid + DW / 2, a1);
      if (axis === 'x') { solid(a0, mid - dg / 2, 0, H, fixed - T / 2, fixed + T / 2); solid(mid + dg / 2, a1, 0, H, fixed - T / 2, fixed + T / 2); solid(mid - dg / 2, mid + dg / 2, 2.8, H, fixed - T / 2, fixed + T / 2); }
      else { solid(fixed - T / 2, fixed + T / 2, 0, H, a0, mid - dg / 2); solid(fixed - T / 2, fixed + T / 2, 0, H, mid + dg / 2, a1); solid(fixed - T / 2, fixed + T / 2, 2.8, H, mid - dg / 2, mid + dg / 2); } }
    else { seg(a0, a1); axis === 'x' ? solid(a0, a1, 0, H, fixed - T / 2, fixed + T / 2) : solid(fixed - T / 2, fixed + T / 2, 0, H, a0, a1); }
    for (const [nm, b0, b1] of tiles) axis === 'x' ? propFit(nm, b0, b1, 0, H, fixed - T / 2, fixed + T / 2, Math.PI / 2, col) : propFit(nm, fixed - T / 2, fixed + T / 2, 0, H, b0, b1, 0, col);
  };
  run(X0, X1, Z1 - T / 2, 'x', side === 0); run(X0, X1, Z0 + T / 2, 'x', side === 1);
  run(Z0 + T, Z1 - T, X0 + T / 2, 'z', side === 2); run(Z0 + T, Z1 - T, X1 - T / 2, 'z', side === 3);
  // flat roof you can stand on
  solid(X0 - .2, X1 + .2, H, H + .3, Z0 - .2, Z1 + .2); propFit('b-roof-flat-center', X0 - .2, X1 + .2, H, H + .3, Z0 - .2, Z1 + .2, 0, roofM.color.getHex());
  if (ramp) { if (side === 3) rp(X0 - 5.2, X0 - .2, cz - 1.2, cz + 1.2, 'x', 0, H + .3, MAT.metal, .25); else rp(X1 + .2, X1 + 5.2, cz - 1.2, cz + 1.2, 'x', H + .3, 0, MAT.metal, .25); }   // ramp away from the door
  brFurnish(X0 + T, X1 - T, Z0 + T, Z1 - T, side);
  return [{ x:cx, y:0, z:cz }, { x:cx + (w / 4), y:0, z:cz - d / 4 }, { x:cx, y:H + .3, z:cz }];
}
// a room's worth of furniture: rug, table with chairs, a bed or sofa, a bookshelf and a lamp (kept clear of the door)
function brFurnish(x0, x1, z0, z1, door) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, pick = Math.abs(Math.round(x0 * 3 + z0 * 7));
  // wooden floor so it feels like a room
  { const fl = new THREE.Mesh(uvTile(new THREE.PlaneGeometry(w, d), w / 2, d / 2), brMat('wood')); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, .05, cz); fl.receiveShadow = SET.shadows; ARENA.add(fl); }
  if (!ASSETS.props) return;
  const KS = .19;   // Kenney furniture is in big units; this makes a bed about 2 m long
  prop('f-rugRectangle', cx, .06, cz, 0, 0, 0, KS);
  // the back wall is opposite the door; turn things to face into the room
  const back = door === 0 ? 'z0' : door === 1 ? 'z1' : door === 2 ? 'x1' : 'x0';
  const face = { z0:0, z1:Math.PI, x0:Math.PI / 2, x1:-Math.PI / 2 }[back];
  const along = back[0] === 'z', bz = back === 'z0' ? z0 + .9 : back === 'z1' ? z1 - .9 : 0, bxp = back === 'x0' ? x0 + .9 : back === 'x1' ? x1 - .9 : 0;
  const at = t => along ? [x0 + t * w, bz] : [bxp, z0 + t * d];
  // searchable spots: in front of the furniture, a step into the room
  const st = (t, n) => { const [a, b] = at(t), ix = along ? a : a + (back === 'x0' ? 1 : -1), iz = along ? b + (back === 'z0' ? 1 : -1) : b; if (BR.stashSpots) BR.stashSpots.push({ x:ix, y:0, z:iz, n }); };
  { const k = pick % 3; if (k === 0) { st(.3, 'bed'); st(.78, 'bookcase'); } else if (k === 1) { st(.4, 'sofa'); } else { st(.2, 'fridge'); st(.68, 'cabinet'); } }
  const kind = pick % 3;   // bedroom, living room or kitchen
  if (kind === 0) { const [a1, b1] = at(.3); prop('f-bedDouble', a1, .05, b1, 0, face, .9, KS); const [a2, b2] = at(.78); prop('f-bookcaseOpen', a2, .05, b2, 0, face, .9, KS); { const [a3, b3] = at(.95); prop('f-lampRoundFloor', a3, .05, b3, 0, face, 0, KS); } }
  else if (kind === 1) { const [a1, b1] = at(.4); prop('f-loungeSofa', a1, .05, b1, 0, face, .9, KS); const [a2, b2] = at(.85); prop('f-pottedPlant', a2, .05, b2, 0, 0, 0, KS); prop('f-tableCoffee', cx, .05, cz, 0, face, .8, KS); }
  else { const [a1, b1] = at(.2); prop('f-kitchenFridge', a1, .05, b1, 0, face, .9, KS); const [a2, b2] = at(.45); prop('f-kitchenStove', a2, .05, b2, 0, face, .9, KS); const [a3, b3] = at(.68); prop('f-kitchenCabinet', a3, .05, b3, 0, face, .9, KS);
    prop('f-table', cx, .05, cz, 0, 0, .8, KS); prop('f-chair', cx - 1, .05, cz, 0, Math.PI / 2, 0, KS); prop('f-chair', cx + 1, .05, cz, 0, -Math.PI / 2, 0, KS); }
}
// Kenney props drawn with instancing: every copy of a model shares one draw call per part
const PROPI = { list:new Map(), info:new Map() };
function propInfo(name) {
  if (PROPI.info.has(name)) return PROPI.info.get(name);
  const src = ASSETS.props && ASSETS.props[name]; if (!src) return null;
  src.position.set(0, 0, 0); src.rotation.set(0, 0, 0); src.scale.set(1, 1, 1); src.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(src), parts = [];
  src.traverse(o => { if (o.isMesh) parts.push({ geo:o.geometry, mat:o.material, m:o.matrixWorld.clone() }); });
  const inf = { bb, h:Math.max(.01, bb.max.y - bb.min.y), parts }; PROPI.info.set(name, inf); return inf;
}
const LOD_FAR = { 'q-CommonTree_3':'n-tree_default', 'q-CommonTree_4':'n-tree_oak', 'q-CommonTree_5':'n-tree_fat', 'q-Pine_1':'n-tree_pineTallA', 'q-Pine_2':'n-tree_pineTallA', 'q-Rock_Medium_1':'n-rock_largeA', 'q-Rock_Medium_2':'n-rock_largeB', 'q-Rock_Medium_3':'n-rock_largeC' };
// place a prop so it is h metres tall (or scaled by sc if h is 0); solid adds a hidden box to bump into
function prop(name, x, y, z, h, rot, solid, sc) {
  const inf = propInfo(name); if (!inf) return null;
  if (y === 0 && WORLD.hills) y = terrainH(x, z) - .05;   // on the ground, which may be a hillside
  const k = sc || h / inf.h, bb = inf.bb, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
  const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y - bb.min.y * k, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot || 0), new THREE.Vector3(k, k, k));
  M.multiply(new THREE.Matrix4().makeTranslation(-cx, 0, -cz));
  if (!PROPI.list.has(name)) PROPI.list.set(name, []); PROPI.list.get(name).push(M); M.col = PROPI.col;
  // detailed trees and rocks get a simple Kenney stand-in for far away (level of detail)
  const far = LOD_FAR[name];
  if (far && propInfo(far)) { const fi = propInfo(far), fk = inf.h * k / fi.h, fb = fi.bb, F = new THREE.Matrix4().compose(new THREE.Vector3(x, y - fb.min.y * fk, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot || 0), new THREE.Vector3(fk, fk, fk));
    F.multiply(new THREE.Matrix4().makeTranslation(-(fb.min.x + fb.max.x) / 2, 0, -(fb.min.z + fb.max.z) / 2)); F.col = null; const key = far + '@far'; if (!PROPI.list.has(key)) PROPI.list.set(key, []); PROPI.list.get(key).push(F); }
  const w = (bb.max.x - bb.min.x) * k, d = (bb.max.z - bb.min.z) * k, c = Math.abs(Math.cos(rot || 0)), s2 = Math.abs(Math.sin(rot || 0));
  const W = w * c + d * s2, D = w * s2 + d * c;
  if (solid) { const sb = box(x - W / 2 * solid, x + W / 2 * solid, y, y + inf.h * k * (solid < .5 ? 1 : .9), z - D / 2 * solid, z + D / 2 * solid, null, { hidden:true, pen:0 }); sb.harv = /rock|stone|Rock/.test(name) ? 'brick' : /barrel|metal/.test(name) ? 'metal' : 'wood'; }
  return { w:W, d:D, h:inf.h * k };
}
// stretch a Kenney piece (turned by rot, a multiple of 90°) to exactly fill a box; col tints it
function propFit(name, x0, x1, y0, y1, z0, z1, rot, col) {
  const inf = propInfo(name); if (!inf) return false;
  const bb = inf.bb, sw = Math.round(rot / (Math.PI / 2)) % 2 !== 0, sx = bb.max.x - bb.min.x, sz = bb.max.z - bb.min.z;
  const kx = (x1 - x0) / (sw ? sz : sx), ky = (y1 - y0) / (bb.max.y - bb.min.y), kz = (z1 - z0) / (sw ? sx : sz);
  const M = new THREE.Matrix4().makeTranslation((x0 + x1) / 2, y0, (z0 + z1) / 2);
  M.multiply(new THREE.Matrix4().makeScale(kx, ky, kz)).multiply(new THREE.Matrix4().makeRotationY(rot || 0)).multiply(new THREE.Matrix4().makeTranslation(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2));
  M.col = col; if (!PROPI.list.has(name)) PROPI.list.set(name, []); PROPI.list.get(name).push(M); return true;
}
function propFlush() {
  const sh = SET.shadows;
  for (const [key, Ms] of PROPI.list) {
    const name = key.replace('@far', ''), lod = key.endsWith('@far') ? 'far' : LOD_FAR[name] && propInfo(LOD_FAR[name]) ? 'near' : null, inf = propInfo(name);
    // split into 80 m squares so the camera can skip the ones behind you
    const small = /n-grass|n-flower|q-Clover|n-mushroom|q-Fern|q-Flower|n-plant|q-Bush|x-hbush|x-fence|x-wall/.test(name), furn = name.startsWith('f-'), CS = furn ? 100 : small ? 200 : 400;   // bigger squares = far fewer objects for the browser to juggle
    const reach = furn ? 70 : small ? 140 : name.startsWith('k-') ? 300 : /x-car|x-lamp/.test(name) ? 320 : name.startsWith('b-') ? 520 : 640;   // how far away each kind is still drawn
    const cells = new Map(); for (const M of Ms) { const k = Math.floor(M.elements[12] / CS) + ',' + Math.floor(M.elements[14] / CS); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(M); }
    const tinted = Ms.some(q => q.col != null);
    for (const L of cells.values()) {
      const c = new V3(); L.forEach(M => c.x += M.elements[12] / L.length, c.z += 0); L.forEach(M => c.z += M.elements[14] / L.length);
      for (const p of inf.parts) {
        const geo = new THREE.BufferGeometry(); for (const k in p.geo.attributes) geo.setAttribute(k, p.geo.attributes[k]); geo.setIndex(p.geo.index); geo.groups = p.geo.groups; geo.userData.keep = true;
        geo.boundingSphere = new THREE.Sphere(new V3(), 1);   // replaced below with the cell's own bounds
        const im = new THREE.InstancedMesh(geo, p.mat, L.length), t = new THREE.Matrix4(), col = new THREE.Color();
        let r = 0; L.forEach((M, i) => { t.multiplyMatrices(M, p.m); im.setMatrixAt(i, t); im.setColorAt(i, col.setHex(M.col != null ? M.col : 0xffffff)); /* always set: materials shared by tinted and plain copies need it */ r = Math.max(r, Math.hypot(M.elements[12] - c.x, M.elements[14] - c.z)); });
        // r128 culls instanced meshes by the geometry's sphere, so give each cell a sphere around all its copies
        const ih = inf.h * 12 + 20; geo.boundingSphere = new THREE.Sphere(new V3(c.x, ih / 2, c.z), r + ih);
        im.castShadow = sh && !small; im.receiveShadow = sh; im.frustumCulled = true;
        ARENA.add(im); if (BR.cull) BR.cull.push({ o:im, x:c.x, z:c.z, r:reach + r, lod, rr:r, tree:/Tree|tree|Pine/.test(name) });
      }
    }
  }
  PROPI.list.clear();
}
const BRT = {};
const BRTX = {};   // ground photos from Poly Haven (CC0): grass, cobblestones, dirt and wood floor
function brMat(kind) {
  if (BRT[kind]) return BRT[kind];
  const t = new THREE.TextureLoader().load(ASSETS.base + 'tex_' + kind + '.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return BRT[kind] = new (SET.q >= 1 ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial)(Object.assign({ map:t, color:0xffffff }, SET.q >= 1 ? { roughness:.95, metalness:0 } : {}));
}
// tile a texture by stretching the UVs instead of making a new material
function uvTile(geo, rx, ry) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * (ry || rx)); return geo; }
// Kenney grass clumps, flowers, bushes, mushrooms and logs scattered over the island
function brGrass(H, R) {
  if (!ASSETS.props) return;
  const G = ['n-grass', 'n-grass_large', 'n-grass_leafs'], F = ['n-flower_redA', 'n-flower_yellowA', 'n-flower_purpleA'];
  let cx = 0, cz = 0, town = false;
  const N = Math.min(70000, Math.round(9000 * (H / 240) ** 2 * .3));   // spread thin: open fields, not a crowded lawn
  for (let i = 0; i < N; i++) {
    if (i % 12 === 0) { cx = (R() * 2 - 1) * (H - 4); cz = (R() * 2 - 1) * (H - 4); town = BR.pois.some(p => Math.abs(p.x - cx) < 70 && Math.abs(p.z - cz) < 70); }
    const x = cx + (R() - .5) * 5, z = cz + (R() - .5) * 5;
    if (town && floorAt(x, z, 1, 0) > .05) continue;
    if (BR.river && Math.abs(z - BR.river.zc) < 90 && (typeof brRiverD === 'function' ? brRiverD(x, z) : 1e9) < 11) continue;   // only towns have floors to keep grass out of (saves a lot of loading time)
    const r = R();
    if (r < .8) prop(G[Math.floor(R() * 3)], x, 0, z, .35 + R() * .3, R() * 6);
    else if (r < .95) prop(F[Math.floor(R() * 3)], x, 0, z, .35 + R() * .2, R() * 6);
    else if (r < .98) { const q = ASSETS.props['q-Bush_Common']; const k = R(); if (q && k < .45) prop(k < .2 ? 'q-Bush_Common_Flowers' : 'q-Bush_Common', x, 0, z, 1 + R() * .6, R() * 6); else if (q && k < .7) prop(k < .58 ? 'q-Fern_1' : 'q-Flower_3_Group', x, 0, z, .7 + R() * .4, R() * 6); else prop(R() < .5 ? 'n-plant_bush' : 'n-plant_bushLarge', x, 0, z, .9 + R() * .6, R() * 6); }
    else if (r < .99) prop('n-mushroom_red', x, 0, z, .3, R() * 6);
    else prop('n-log', x, 0, z, .5, R() * 6, .7);
  }
  propFlush();
}
// a Kenney rock or boulder with a hidden box to stand on
const ROCKS = ['n-rock_largeA', 'n-rock_largeB', 'n-rock_largeC', 'n-stone_largeA', 'n-rock_tallA'];
function brRock(x, z, s, R) {
  const QR = ASSETS.props && ASSETS.props['q-Rock_Medium_1'] ? ['q-Rock_Medium_1', 'q-Rock_Medium_2', 'q-Rock_Medium_3'] : ROCKS;
  if (prop(QR[Math.floor(R() * QR.length)], x, 0, z, s * 1.1, R() * 6, .8)) return;
  const geo = new THREE.DodecahedronGeometry(s, 0); addGeo(geo, mt(0x8d8f94, .95), x, s * .3, z); box(x - s * .7, x + s * .7, 0, s * .85, z - s * .7, z + s * .7, null, { hidden:true, pen:0 });
}
// is this rectangle clear of solid things and of every doorway's path?
function brDoorClear(x0, x1, z0, z1) { return !(BR.doorZones || []).some(d => x1 > d[0] && x0 < d[1] && z1 > d[2] && z0 < d[3]); }
function brFree(x0, x1, z0, z1) { if (typeof brRiverD === 'function' && BR.river && brRiverD((x0 + x1) / 2, (z0 + z1) / 2) < 16 + Math.max(x1 - x0, z1 - z0) / 2) return false; if ((BR.doorZones || []).some(d => x1 > d[0] && x0 < d[1] && z1 > d[2] && z0 < d[3])) return false; return freeRect(x0, x1, z0, z1, 0); }
function buildIsland() {
  let seed = 9173; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + R() * (b - a);   // same seed every time: the island never changes
  const H = WORLD.hx;
  BR.cull = []; BR.houses = []; BR.kits = []; BR.doorZones = [];
  SG.off = false; SG.n = -1; SG.map = null;   // use the nearby-blocks grid while building too: the island has thousands of blocks
  // grassy ground and the sea around the island
  WORLD.hills = null;
  if (typeof water === 'function') water(-3, -H * 3, H * 3, -H * 3, H * 3, 0x2b9be8);
  invisWalls(H, H, 60);
  BR.pois = []; BR.spots = []; BR.chestSpots = []; BR.vehSpots = []; BR.stashSpots = [];
  const cols = [0xfff1dc, 0xffffff, 0xfff6d0, 0xeef8e0, 0xffe6e0, 0xe6f2ff, 0xf3e8ff], roofs = [0xd8644a, 0x4f86c8, 0x5fae58, 0xb07848];   // light pastel walls, bright roofs
  // towns on a wobbly 7 x 7 grid, about 270 m apart; the middle one is a big city and a few others are big too
  const towns = [], GAP = H * .27;
  for (let gx = -3; gx <= 3; gx++) for (let gz = -3; gz <= 3; gz++) {
    const mid = gx === 0 && gz === 0, skip = R() < .3 && !mid; if (skip) continue;
    towns[mid ? 'unshift' : 'push']({ x:mid ? 0 : gx * GAP + rr(-GAP * .28, GAP * .28), z:mid ? 0 : gz * GAP + rr(-GAP * .28, GAP * .28), big:mid || R() < .14 });
  }
  // dirt roads joining each town to its two nearest neighbours
  const roads = new Set(); BR.roads = [];
  towns.forEach((t, i) => {
    const near = towns.map((o, j) => [j, Math.hypot(o.x - t.x, o.z - t.z)]).filter(([j]) => j !== i).sort((p, q) => p[1] - q[1]).slice(0, 2);
    for (const [j] of near) { const k = Math.min(i, j) + '-' + Math.max(i, j); if (roads.has(k)) continue; roads.add(k);
      const o = towns[j], dx = o.x - t.x, dz = o.z - t.z, D = Math.hypot(dx, dz), r0 = t.big ? 26 : 16, r1 = o.big ? 26 : 16, L = D - r0 - r1; if (L < 4) continue;
      const a = Math.atan2(dx, dz), mx = t.x + dx / D * (r0 + L / 2), mz = t.z + dz / D * (r0 + L / 2); BR.roads.push([t.x, t.z, o.x, o.z]);
      const rd = new THREE.Mesh(uvTile(new THREE.PlaneGeometry(3.6, L), 1, Math.round(L / 3.6)), brMat('dirt')); rd.rotation.set(-Math.PI / 2, 0, a); rd.position.set(mx, .02, mz); rd.receiveShadow = SET.shadows; ARENA.add(rd); }
  });
  if (typeof brExtrasEarly === 'function') brExtrasEarly(towns, H);
  towns.forEach((t, i) => {
    const px = t.x, pz = t.z, big = t.big;
    // a cobbled square in the middle of town
    { const r = big ? 26 : 16, pl = new THREE.Mesh(uvTile(new THREE.CircleGeometry(r, 40), r / 1.5), brMat('stone')); pl.rotation.x = -Math.PI / 2; pl.position.set(px, .03, pz); pl.receiveShadow = SET.shadows; ARENA.add(pl); }
    BR.pois.push({ n:POI_NAMES[i % POI_NAMES.length], x:px, z:pz, big, r:i === 0 ? 86 : 0 });   // the middle city keeps a wide ring clear for its towers
    // walk-in houses with furniture
    const n = big ? 8 : 4 + (R() < .5 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2 + rr(-.25, .25), r = big ? 15 : 10.5, cx = px + Math.cos(a) * r, cz = pz + Math.sin(a) * r;
      const w = rr(6, 8.5), d = rr(6, 8), m = mt(cols[(i + k) % cols.length], .85), side = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? (Math.cos(a) > 0 ? 2 : 3) : (Math.sin(a) > 0 ? 1 : 0);
      if (!brFree(cx - w / 2 - 1 - (k % 2 === 0 ? 5.5 : 0), cx + w / 2 + 1 + (k % 2 === 0 ? 5.5 : 0), cz - d / 2 - 1, cz + d / 2 + 1)) continue;   // room for the roof ramp too
      const s2 = brHouse(cx, cz, w, d, side, m, mt(roofs[(i + k) % roofs.length], .8), k % 2 === 0);
      BR.spots.push(s2[1], s2[2]); BR.chestSpots.push(s2[0]);
    }
    // a ring of Kenney city houses (shops and towers in the big towns)
    if (ASSETS.city) {
      const ring = big ? 36 : 25, m = big ? 12 : 6;
      for (let k = 0; k < m; k++) {
        const a = k / m * Math.PI * 2 + rr(-.12, .12) + .35, x = px + Math.cos(a) * ring, z = pz + Math.sin(a) * ring;
        const name = big ? (k % 4 === 0 ? TOWERS[k % 2] : SHOPS[(i + k) % SHOPS.length]) : SUBURB[(i * 3 + k) % SUBURB.length];
        const size = name.includes('skyscraper') ? 9 : name.startsWith('c-') ? 9 : 7.5, est = size * 1.4;
        if (!brFree(x - est / 2, x + est / 2, z - est / 2, z + est / 2)) continue;
        kitBuild(name, x, z, size, Math.atan2(px - x, pz - z));   // front door faces the middle of town
        if (k % 2 === 0) BR.chestSpots.push({ x:x + Math.cos(a) * -(est / 2 + 2), y:0, z:z + Math.sin(a) * -(est / 2 + 2) });
      }
    }
    // crates and barrels to hide behind
    for (let k = 0; k < (big ? 7 : 4); k++) { const cx = px + rr(-8, 8), cz = pz + rr(-8, 8); if (brFree(cx - 1, cx + 1, cz - 1, cz + 1)) { if (!prop(k % 2 ? 'k-barrel' : 'k-box-large', cx, 0, cz, k % 2 ? 1.3 : 1.2, R() * 6, .9)) bc(cx, cz, 1.4, 1.4, 0, 1.3, mt(0x9a6a3a, .9), { bevel:.06 }); BR.spots.push({ x:cx + 1.6, y:0, z:cz }); } }
    sp(px + 3, 0, pz + 3);
  });
  // landmarks between the towns: camps, farms, forts, lookout towers, ruins and shops
  const LM = ['camp', 'farm', 'fort', 'tower', 'ruins', 'shop', 'camp', 'farm', 'tower'];
  let li = 0;
  for (let gx = -3; gx <= 2; gx++) for (let gz = -3; gz <= 2; gz++) {
    if (R() < .12) continue;
    const x = (gx + .5) * GAP + rr(-GAP * .2, GAP * .2), z = (gz + .5) * GAP + rr(-GAP * .2, GAP * .2);
    if ((typeof brRiverD === 'function' ? brRiverD(x, z) : 1e9) < 45 || BR.pois.some(p => Math.hypot(p.x - x, p.z - z) < 140) || !freeRect(x - 14, x + 14, z - 14, z + 14, 0)) continue;
    const type = LM[(li + Math.floor(R() * 3)) % LM.length];
    brLandmark(type, x, z, R, rr); BR.pois.push({ n:LANDMARK_NAMES[li % LANDMARK_NAMES.length], x, z, big:false, lm:type }); li++;
  }
  // 40 more named places: castle, stadium, factory, mansion, lighthouse, motel... (brpoi.js)
  if (typeof brPoiMore === 'function') brPoiMore(R, rr, H);
  // small spots all over the fields so there is always something nearby: cabins, camps, ponds, outposts, rock piles, ruins
  { const placed = []; let tries = 0;
    while (placed.length < 120 && tries++ < 2000) {
      const x = rr(-H + 40, H - 40), z = rr(-H + 40, H - 40);
      if (BR.pois.some(p => Math.hypot(p.x - x, p.z - z) < (p.big ? 110 : p.lm ? 70 : 90)) || placed.some(q => Math.hypot(q[0] - x, q[1] - z) < 75)) continue;
      if (!brFree(x - 9, x + 9, z - 9, z + 9)) continue;
      placed.push([x, z]); BR.micro = placed; brMicro(['cabin', 'camp', 'pond', 'outpost', 'rocks', 'ruin', 'cabin', 'pond'][placed.length % 8], x, z, R, rr);
    } }
  // rolling hills out in the countryside, kept well away from towns, landmarks and the little spots
  { const hills = [], keep = [...BR.pois.map(p => [p.x, p.z, p.big ? 90 : p.lm ? 45 : 65]), ...(BR.micro || []).map(m => [m[0], m[1], 30]), ...(BR.kits || []).map(k => [k.x, k.z, 16]), ...(BR.houses || []).map(h => [h.cx, h.cz, 14])];
    for (let i = 0; i < 260 && hills.length < 70; i++) {
      const r = rr(70, 200), x = rr(-H + r + 20, H - r - 20), z = rr(-H + r + 20, H - r - 20);
      if (keep.some(([kx, kz, kr]) => Math.hypot(kx - x, kz - z) < r + kr) || (typeof brRiverD === 'function' ? brRiverD(x, z) : 1e9) < r + 30) continue;
      hills.push([x, z, r, rr(5, 9) * r / 60]);
    }
    const res = 8, n = Math.round(H * 2 / res) + 1, h = new Float32Array(n * n); let mx = 0;
    for (const [hx, hz, r, hh] of hills) {
      const i0 = Math.max(0, Math.floor((hx - r + H) / res)), i1 = Math.min(n - 1, Math.ceil((hx + r + H) / res)), j0 = Math.max(0, Math.floor((hz - r + H) / res)), j1 = Math.min(n - 1, Math.ceil((hz + r + H) / res));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(-H + i * res - hx, -H + j * res - hz); if (d < r) { const k = j * n + i; h[k] += hh * (.5 + .5 * Math.cos(Math.PI * d / r)); if (h[k] > mx) mx = h[k]; } }
    }
    if (typeof brCarveRiver === 'function') brCarveRiver(h, n, res, H);
    WORLD.hills = { x0:-H, z0:-H, res, n, h, max:mx + .5 }; BR.hills = hills;
    // the grassy ground follows the hills
    const S = H * 2, g = new THREE.PlaneGeometry(S, S, n - 1, n - 1); g.rotateX(-Math.PI / 2);
    const P = g.attributes.position; for (let k = 0; k < P.count; k++) P.setY(k, terrainH(P.getX(k), P.getZ(k)));
    g.computeVertexNormals(); uvTile(g, S / 5);
    const ground = new THREE.Mesh(g, brMat('grass')); ground.receiveShadow = SET.shadows; ARENA.add(ground);
    // a strip of grass past the edge so the shore does not show a gap
    for (const [x0, x1, z0, z1] of [[-H - 4, H + 4, -H - 4, -H + 1], [-H - 4, H + 4, H - 1, H + 4], [-H - 4, -H + 1, -H, H], [H - 1, H + 4, -H, H]]) { const rim = new THREE.Mesh(uvTile(new THREE.PlaneGeometry(x1 - x0, z1 - z0), (x1 - x0) / 5, (z1 - z0) / 5), brMat('grass')); rim.rotation.x = -Math.PI / 2; rim.position.set((x0 + x1) / 2, -.02, (z0 + z1) / 2); ARENA.add(rim); }
  }
  // forests: clumps of trees with open meadows between them
  const Q = ASSETS.props && ASSETS.props['q-CommonTree_3'], TREES = Q ? ['q-CommonTree_3', 'q-CommonTree_4', 'q-CommonTree_5', 'q-Pine_1', 'q-Pine_2'] : ['n-tree_default', 'n-tree_oak', 'n-tree_fat', 'n-tree_pineTallA', 'n-tree_detailed'];
  let trees = 0; const maxT = Q ? 3200 : 5500;
  for (let c = 0; c < 320 && trees < maxT; c++) {
    const fx = rr(-H + 30, H - 30), fz = rr(-H + 30, H - 30), fr = rr(35, 90), pine = R() < .4;
    if (BR.pois.some(p => Math.hypot(p.x - fx, p.z - fz) < (p.r ? p.r + 9 : p.big ? 55 : 40))) continue;
    for (let k = 0; k < fr * .45 && trees < maxT; k++) {
      const a = R() * 6.283, d = Math.sqrt(R()) * fr, x = fx + Math.cos(a) * d, z = fz + Math.sin(a) * d;
      if (Math.abs(x) > H - 4 || Math.abs(z) > H - 4 || BR.pois.some(p => Math.hypot(p.x - x, p.z - z) < (p.r || (p.big ? 46 : 34))) || (BR.river && (typeof brRiverD === 'function' ? brRiverD(x, z) : 1e9) < 15)) continue;
      const nm = pine ? TREES[3 + (trees % 2)] : TREES[trees % 3];
      if (ASSETS.props) prop(nm, x, 0, z, rr(7, 11), R() * 6, Q ? .14 : .18); else tree(x, z, rr(.9, 1.5));
      trees++; if (trees % 7 === 0) BR.spots.push({ x:x + 2, y:0, z:z });
    }
  }
  // lone trees dotted over the meadows
  for (let i = 0; i < 4000 && trees < maxT + 2200; i++) { const x = rr(-H + 6, H - 6), z = rr(-H + 6, H - 6); if (BR.pois.some(p => Math.hypot(p.x - x, p.z - z) < (p.r || (p.big ? 52 : 40))) || (BR.river && (typeof brRiverD === 'function' ? brRiverD(x, z) : 1e9) < 15)) continue; if (ASSETS.props) prop(TREES[i % 5], x, 0, z, rr(6, 10), R() * 6, Q ? .14 : .18); trees++; }
  // rocks and boulders
  for (let i = 0; i < 1500; i++) {
    const x = rr(-H + 6, H - 6), z = rr(-H + 6, H - 6), w = rr(1.6, 3.4), d = rr(1.4, 3);
    if (BR.pois.some(p => Math.hypot(p.x - x, p.z - z) < (p.r || (p.big ? 60 : 30))) || (BR.river && (typeof brRiverD === 'function' ? brRiverD(x, z) : 1e9) < 17) || (BR.micro || []).some(m => Math.hypot(m[0] - x, m[1] - z) < 18) || !brDoorClear(x - w, x + w, z - d, z + d)) continue;
    brRock(x, z, Math.max(w, d) * .8, R); if (i % 4 === 0) { brRock(x + w, z + rr(-1, 1), w * .6, R); brRock(x - w * .8, z + d, d * .7, R); }
    if (i % 3 === 0) BR.chestSpots.push({ x:x + w / 2 + 2, y:0, z:z });
    if (i % 2 === 0) BR.spots.push({ x:x - w - 1.5, y:0, z:z });
  }
  brGrass(H, R);
  if (typeof brExtrasLate === 'function') brExtrasLate(H);
}
const LANDMARK_NAMES = ['Campfire Clearing', 'Haystack Farm', 'Fort Oakwood', 'Lookout Peak', 'Old Ruins', 'Corner Shop', 'Scout Camp', 'Sunflower Farm', 'Eagle Tower', 'Fort Pebble', 'Mossy Ruins', 'Pit Stop', 'Starlight Camp', 'Carrot Farm', 'Owl Tower', 'Fort Thunder', 'Stone Circle', 'Snack Shack', 'Firefly Camp', 'Pumpkin Farm', 'Hawk Tower', 'Fort Frost', 'Crumbly Castle', 'Gas & Go', 'Bear Camp', 'Apple Farm', 'Sky Tower', 'Fort Fizz', 'Lost Temple', 'Toy Store', 'Moon Camp', 'Corn Farm'];
// a tiny spot in the fields: one thing to look at, a bit of loot and usually a chest
function brMicro(type, x, z, R, rr) {
  const loot = (dx, dz) => BR.spots.push({ x:x + dx, y:0, z:z + dz }), chest = (dx, dz) => BR.chestSpots.push({ x:x + dx, y:0, z:z + dz });
  if (type === 'cabin' && ASSETS.city) {
    kitBuild(SUBURB[Math.floor(R() * SUBURB.length)], x, z, 7, Math.floor(R() * 4) * Math.PI / 2);
    for (let k = -1; k <= 1; k++) prop('k-fence-fortified', x + k * 4 + 2, 0, z + 11, 1.4, 0, .9);
    prop('k-barrel', x + 7, 0, z - 3, 1.2, R(), .9); loot(6, 4);
  } else if (type === 'camp') {
    prop('k-campfire-pit', x, 0, z, .6, 0, .8); prop('k-tent-canvas', x - 4, 0, z + 2, 2.6, .8, .9); prop('k-tent-canvas', x + 4, 0, z - 1, 2.6, -.9, .9);
    prop('n-log', x, 0, z + 3, .5, 1.4, .7); prop('k-box-large', x + 2, 0, z + 4, 1.1, R(), .9); loot(-2, -3); chest(3, -4);
  } else if (type === 'pond') {
    const r = rr(7, 12), w = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshStandardMaterial({ color:0x3f9be0, roughness:.15, metalness:.1, transparent:true, opacity:.88 }));
    w.rotation.x = -Math.PI / 2; w.position.set(x, .06, z); ARENA.add(w); if (BR.cull) BR.cull.push({ o:w, x, z, r:600 });
    const bank = new THREE.Mesh(new THREE.RingGeometry(r, r + 1.6, 32), brMat('dirt')); bank.rotation.x = -Math.PI / 2; bank.position.set(x, .04, z); ARENA.add(bank);
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + rr(-.3, .3), d = r + rr(1.5, 3); if (k % 2) brRock(x + Math.cos(a) * d, z + Math.sin(a) * d, rr(.8, 1.5), R); else prop(ASSETS.props['q-Bush_Common'] ? 'q-Bush_Common' : 'n-plant_bush', x + Math.cos(a) * d, 0, z + Math.sin(a) * d, 1.2, R() * 6); }
    prop('n-log', x + r + 3, 0, z, .5, .3, .7); loot(r + 4, 2); chest(-(r + 3), 0);
  } else if (type === 'outpost') {
    const wood = mt(0x9a6a3a, .9), H2 = 5;
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) bc(x + dx, z + dz, .4, .4, 0, H2, wood);
    slab(x - 2.6, x + 2.6, z - 2.6, z + 2.6, H2 + .3, wood, .3); rp(x + 2.6, x + 10, z - 1.1, z + 1.1, 'x', H2 + .3, 0, wood, .25);
    BR.chestSpots.push({ x, y:H2 + .3, z }); loot(-4, 4); prop('k-signpost', x - 4, 0, z - 4, 2, .5, .5);
  } else if (type === 'rocks') {
    for (let k = 0; k < 6; k++) brRock(x + rr(-6, 6), z + rr(-6, 6), rr(1.4, 3), R);
    chest(0, 0); loot(rr(-3, 3), rr(-3, 3));
  } else {
    for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + rr(-.3, .3), cx = x + Math.cos(a) * 6, cz = z + Math.sin(a) * 6, h = rr(1.2, 3), sw = Math.abs(Math.cos(a)) < .7;
      bx(cx - (sw ? 2 : .35), cx + (sw ? 2 : .35), 0, h, cz - (sw ? .35 : 2), cz + (sw ? .35 : 2), mt(0xa7a49a, .95), { bevel:.05 }); }
    chest(0, 0); loot(2, -2);
  }
}
// a small place worth landing at: loot, a chest or two, and something to fight around
function brLandmark(type, x, z, R, rr) {
  const loot = (dx, dz, y) => BR.spots.push({ x:x + dx, y:y || 0, z:z + dz }), chest = (dx, dz, y) => BR.chestSpots.push({ x:x + dx, y:y || 0, z:z + dz });
  const wood = mt(0x9a6a3a, .9);
  // a dirt patch so it stands out from the grass
  { const r = type === 'farm' ? 22 : 14, pl = new THREE.Mesh(uvTile(new THREE.CircleGeometry(r, 28), r / 2), brMat('dirt')); pl.rotation.x = -Math.PI / 2; pl.position.set(x, .025, z); pl.receiveShadow = SET.shadows; ARENA.add(pl); }
  if (type === 'camp') {
    // tents around a campfire, logs to sit on
    prop('k-campfire-pit', x, 0, z, .6, 0, .8);
    for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + rr(-.3, .3); prop('k-tent-canvas', x + Math.cos(a) * 7, 0, z + Math.sin(a) * 7, 2.6, -a + Math.PI / 2, .9); loot(Math.cos(a) * 9.5, Math.sin(a) * 9.5); }
    for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283 + .5; prop('n-log', x + Math.cos(a) * 3, 0, z + Math.sin(a) * 3, .5, a, .7); }
    prop('k-workbench', x + 3, 0, z - 9, 1.1, 0, .9); chest(0, 4);
  } else if (type === 'farm') {
    // a farmhouse, a barn, fences and rows of crops
    if (ASSETS.city) { kitBuild(SUBURB[Math.floor(R() * SUBURB.length)], x - 8, z - 6, 7.5, .3); kitBuild('s-building-type-t', x + 9, z - 7, 8, -.2); }
    for (let r = 0; r < 5; r++) { const cz = z + 6 + r * 2.4, rd = new THREE.Mesh(uvTile(new THREE.PlaneGeometry(16, 1.2), 4, 1), brMat('dirt')); rd.rotation.x = -Math.PI / 2; rd.position.set(x, .04, cz); ARENA.add(rd);
      for (let c = 0; c < 8; c++) prop(c % 2 ? 'n-grass_large' : 'n-plant_bush', x - 7 + c * 2, 0, cz, .6, R() * 6); }
    for (let k = -2; k <= 2; k++) { prop('k-fence-fortified', x + k * 4, 0, z + 19, 1.6, 0, .9); }
    for (let k = 0; k < 4; k++) { const cx = x + rr(-4, 4), cz = z + rr(-2, 2), rot = R() * 6; if (brDoorClear(cx - 1, cx + 1, cz - 1, cz + 1)) prop(k % 2 ? 'k-barrel' : 'k-box-large', cx, 0, cz, 1.2, rot, .9); }
    loot(-3, 1); loot(4, 2); loot(0, 13); chest(0, -1); chest(11, 2);
  } else if (type === 'fort') {
    // a wooden wall ring with a gate, a house inside
    const r = 13, n = 18;
    for (let k = 0; k < n; k++) { if (k === 0 || k === 9) continue; const a = k / n * 6.283; prop('k-fence-fortified', x + Math.cos(a) * r, 0, z + Math.sin(a) * r, 2.4, -a, .95, 0); }
    const s2 = brHouse(x, z, 7.5, 7, 2, mt(0xd9c39a, .85), mt(0x8a5a3a, .8), true); loot(s2[1].x - x, s2[1].z - z); chest(s2[0].x - x, s2[0].z - z);
    loot(9, 4); loot(-9, -4); chest(-8, 6);
  } else if (type === 'tower') {
    // a tall lookout: four posts, a deck at 7 m, a ramp up, a chest on top
    const H2 = 7;
    for (const [dx, dz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) bc(x + dx, z + dz, .5, .5, 0, H2, wood);
    slab(x - 3.2, x + 3.2, z - 3.2, z + 3.2, H2 + .3, wood, .3);
    bx(x - 3.2, x + 3.2, H2 + .3, H2 + 1.3, z + 3, z + 3.2, wood); bx(x - 3.2, x + 3.2, H2 + .3, H2 + 1.3, z - 3.2, z - 3, wood);
    rp(x + 3.2, x + 13, z - 1.2, z + 1.2, 'x', H2 + .3, 0, wood, .25);
    chest(0, 0, H2 + .3); loot(1.5, 1.5, H2 + .3); loot(-4, -6); loot(5, 6);
    for (let k = 0; k < 3; k++) prop('k-box-large', x - 6 + k * 1.6, 0, z + 6, 1.2, R(), .9);
  } else if (type === 'ruins') {
    // broken walls and boulders in a ring
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + rr(-.2, .2), cx = x + Math.cos(a) * 9, cz = z + Math.sin(a) * 9, h = rr(1.2, 3.4), sw = Math.abs(Math.cos(a)) < .7;
      if (R() < .75) bx(cx - (sw ? 2 : .35), cx + (sw ? 2 : .35), 0, h, cz - (sw ? .35 : 2), cz + (sw ? .35 : 2), mt(0xa7a49a, .95), { bevel:.05 }); else brRock(cx, cz, rr(1.5, 2.5), R); }
    for (let k = 0; k < 4; k++) brRock(x + rr(-5, 5), z + rr(-5, 5), rr(.8, 1.6), R);
    chest(0, 0); chest(6, -3); loot(-3, 3); loot(3, 5); loot(-5, -4);
  } else if (type === 'shop') {
    // a lone shop or gas stop on the road with crates out front
    if (ASSETS.city) { kitBuild(SHOPS[Math.floor(R() * SHOPS.length)], x, z - 4, 9, 0); kitBuild(SHOPS[Math.floor(R() * SHOPS.length)], x + 11, z - 3, 8, -.3); }
    for (let k = 0; k < 5; k++) { const rot = R() * 6, cx = x - 6 + k * 2.5; if (brDoorClear(cx - 1, cx + 1, z + 5, z + 7)) prop(k % 2 ? 'k-barrel' : 'k-box-large', cx, 0, z + 6, 1.2, rot, .9); }   // never in front of a shop door
    prop('k-signpost', x - 8, 0, z + 9, 2, .4, .5);
    loot(-4, 8); loot(4, 9); chest(0, 9); chest(10, 6);
  }
  sp(x + 2, 0, z + 2);
}
// a building from the city kits, scaled to size, turned to face the street, with a solid box to match
// where the front door is on each Kenney city building, as a fraction across its front (measured from the models)
const KIT_DOOR = { 's-building-type-a':.5, 's-building-type-b':.2, 's-building-type-c':.49, 's-building-type-d':.59, 's-building-type-f':.53, 's-building-type-h':.5, 's-building-type-k':.72, 's-building-type-m':.55, 's-building-type-p':.12, 's-building-type-t':.49,
  'c-building-a':.5, 'c-building-c':.5, 'c-building-e':.62, 'c-building-g':.5, 'c-building-j':.5, 'c-building-l':.49, 'c-building-skyscraper-a':.5, 'c-building-skyscraper-c':.5 };
// a building from the city kits: you can walk in through its front door (hollow walls, a wooden floor and furniture)
function kitBuild(name, x, z, size, rot) {
  const src = ASSETS.city && ASSETS.city[name]; if (!src) return null;
  const q = ((Math.round((rot || 0) / (Math.PI / 2)) % 4) + 4) % 4, th = q * Math.PI / 2;   // square to the grid so the walls line up
  const o = src.clone(true); o.position.set(0, 0, 0);
  // suburban houses use one of the kit's three colour variations (blue, peach or dark roofs)
  if (name.startsWith('s-building')) { const v = kitVar(Math.round(x * 7 + z * 3)); if (v) o.traverse(m => { if (m.isMesh) m.material = v(m.material); }); }
  // the model's own size before turning, so we know where its door is
  o.scale.setScalar(size); o.updateMatrixWorld(true); const lb = new THREE.Box3().setFromObject(o);
  o.rotation.set(0, th, 0); o.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(o);
  o.position.set(x - (bb.min.x + bb.max.x) / 2, -bb.min.y, z - (bb.min.z + bb.max.z) / 2);
  ARENA.add(o); if (BR.cull) BR.cull.push({ o, x, z, r:520 });
  const w = bb.max.x - bb.min.x, d = bb.max.z - bb.min.z, h = bb.max.y - bb.min.y;
  if (name.includes('tree') || KIT_DOOR[name] == null) { box(x - w / 2 * .92, x + w / 2 * .92, 0, h, z - d / 2 * .92, z + d / 2 * .92, null, { hidden:true, pen:0 }); return { w, d, h }; }
  // door position: local x across the front (+z), turned with the building
  const lcx = (lb.min.x + lb.max.x) / 2, lcz = (lb.min.z + lb.max.z) / 2, dlx = lb.min.x + (lb.max.x - lb.min.x) * KIT_DOOR[name] - lcx, dlz = lb.max.z - lcz;
  const wx = x + dlx * Math.cos(th) + dlz * Math.sin(th), wz = z - dlx * Math.sin(th) + dlz * Math.cos(th);
  const X0 = x - w / 2 + .15, X1 = x + w / 2 - .15, Z0 = z - d / 2 + .15, Z1 = z + d / 2 - .15, T = .35, G = .85, L = 2.5;   // walls sit just inside the model's outline
  const side = q === 0 ? 0 : q === 1 ? 3 : q === 2 ? 1 : 2;   // which face the door is on (same numbering as the walk-in houses)
  const sol = (a, b2, y0, y1, c, e) => { const sb = box(a, b2, y0, y1, c, e, null, { hidden:true, pen:0 }); sb.harv = name.startsWith('c-') ? 'metal' : 'brick'; return sb; };
  const wallX = (zz, door) => { if (door == null) return sol(X0, X1, 0, h, zz - T / 2, zz + T / 2); const g0 = clamp(door - G, X0 + .3, X1 - 2), g1 = g0 + G * 2; sol(X0, g0, 0, h, zz - T / 2, zz + T / 2); sol(g1, X1, 0, h, zz - T / 2, zz + T / 2); sol(g0, g1, L, h, zz - T / 2, zz + T / 2); };
  const wallZ = (xx, door) => { if (door == null) return sol(xx - T / 2, xx + T / 2, 0, h, Z0, Z1); const g0 = clamp(door - G, Z0 + .3, Z1 - 2), g1 = g0 + G * 2; sol(xx - T / 2, xx + T / 2, 0, h, Z0, g0); sol(xx - T / 2, xx + T / 2, 0, h, g1, Z1); sol(xx - T / 2, xx + T / 2, L, h, g0, g1); };
  wallX(Z1, side === 0 ? wx : null); wallX(Z0, side === 1 ? wx : null); wallZ(X0, side === 2 ? wz : null); wallZ(X1, side === 3 ? wz : null);
  sol(X0, X1, Math.min(h, 3.4), Math.min(h, 3.4) + .3, Z0, Z1);   // ceiling (and something to stand on if you build up there)
  // a wooden floor, furniture and a little loot inside
  { const fl = new THREE.Mesh(uvTile(new THREE.PlaneGeometry(X1 - X0 - .4, Z1 - Z0 - .4), (X1 - X0) / 2, (Z1 - Z0) / 2), brMat('wood')); fl.rotation.x = -Math.PI / 2; fl.position.set(x, .05, z); fl.receiveShadow = SET.shadows; ARENA.add(fl); if (BR.cull) BR.cull.push({ o:fl, x, z, r:260 }); }
  brFurnish(X0 + T, X1 - T, Z0 + T, Z1 - T, side);
  BR.spots.push({ x, y:0, z }); BR.chestSpots.push({ x:x + (X1 - X0) * .25, y:0, z:z + (Z1 - Z0) * .25 * (side === 0 ? -1 : 1) });
  { const dz = [[wx - 1.4, wx + 1.4, Z1, Z1 + 4.5], [wx - 1.4, wx + 1.4, Z0 - 4.5, Z0], [X0 - 4.5, X0, wz - 1.4, wz + 1.4], [X1, X1 + 4.5, wz - 1.4, wz + 1.4]][side]; (BR.doorZones = BR.doorZones || []).push(dz); }
  (BR.kits = BR.kits || []).push({ name, x, z, X0, X1, Z0, Z1, side, wx, wz });
  return { w, d, h };
}
const KITV = { tex:[], mats:new Map() };
function kitVar(i) {
  i = Math.abs(i) % 3;
  if (!KITV.tex[i]) { const t = new THREE.TextureLoader().load(ASSETS.base + 'city/variation-' + 'abc'[i] + '.png'); t.flipY = false; t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.NearestFilter; KITV.tex[i] = t; }
  return m => { const k = m.uuid + i; if (!KITV.mats.has(k)) { const c = m.clone(); c.map = KITV.tex[i]; KITV.mats.set(k, c); } return KITV.mats.get(k); };
}
const SUBURB = 'abcdfhkmpt'.split('').map(c => 's-building-type-' + c), SHOPS = 'acegjl'.split('').map(c => 'c-building-' + c), TOWERS = ['c-building-skyscraper-a', 'c-building-skyscraper-c'];
defMap('island', 'Battle Island', 'Battle Royale island: 3.2 km wide, spread-out towns, forests and open fields', 'grass', { hx:1600, hz:1600, big:true, navStep:24 }, () => buildIsland());

// a fresh copy of a Kenney model, sized so its biggest side (or height with byH) is `size`, sitting on y=0 and centred
function kClone(name, size, byH) {
  const src = ASSETS.props && ASSETS.props[name]; if (!src) return null;
  const o = src.clone(true); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new V3()), k = size / (byH ? sz.y : Math.max(sz.x, sz.y, sz.z));
  const g = new THREE.Group(); o.scale.setScalar(k); o.position.set(-(bb.min.x + bb.max.x) / 2 * k, -bb.min.y * k, -(bb.min.z + bb.max.z) / 2 * k); g.add(o);
  o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = SET.shadows; }); return g;
}
const tintM = new Map();
function kTint(g, hex) { g.traverse(m => { if (m.isMesh) { const key = m.material.uuid + hex; if (!tintM.has(key)) { const c = m.material.clone(); c.color.setHex(hex); tintM.set(key, c); } m.material = tintM.get(key); } }); return g; }
Object.defineProperty(BR, 'mats', { get() { return BR.res.wood; }, set(v) { BR.res.wood = v; } });
/* ---------- loot on the ground ---------- */
// an original little elemental creature: a soft glowing body, big eyes, ears or flames in its element's colour
function spriteMesh(k) {
  const S = SPRITES[k], g = new THREE.Group(), glow = new THREE.MeshStandardMaterial({ color:S.c, emissive:S.c, emissiveIntensity:.55, roughness:.35 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(.28, 18, 14), glow); body.scale.set(1, .92, 1); g.add(body);
  const white = new THREE.MeshBasicMaterial({ color:0xffffff }), dark = new THREE.MeshBasicMaterial({ color:0x162033 });
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.075, 10, 8), white); e.position.set(sx * .1, .05, .24); g.add(e); const p = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), dark); p.position.set(sx * .1, .05, .305); g.add(p); }
  // element bits: wisps for air, a droplet tip for water, flames for fire, leaf ears for earth
  const bit = new THREE.MeshStandardMaterial({ color:S.c, emissive:S.c, emissiveIntensity:.9, roughness:.3, transparent:true, opacity:.9 });
  if (k === 'air') for (let i = 0; i < 3; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(.12 + i * .05, .012, 6, 20, 4), bit); w.position.set(0, -.05 - i * .06, -.18 - i * .05); w.rotation.x = Math.PI / 2; g.add(w); }
  if (k === 'water') { const t = new THREE.Mesh(new THREE.ConeGeometry(.16, .3, 14), bit); t.position.y = .34; g.add(t); }
  if (k === 'fire') for (const [x, h] of [[-.12, .26], [0, .36], [.12, .24]]) { const f = new THREE.Mesh(new THREE.ConeGeometry(.07, h, 8), bit); f.position.set(x, .22 + h / 2, -.03); g.add(f); }
  if (k === 'earth') for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), new THREE.MeshStandardMaterial({ color:0x5f9e3a, roughness:.7 })); l.scale.set(.6, 1.4, .3); l.position.set(sx * .2, .28, 0); l.rotation.z = -sx * .5; g.add(l); }
  // a soft halo instead of a real light (lots of lights would slow every material down)
  const halo = new THREE.Mesh(new THREE.SphereGeometry(.5, 14, 10), new THREE.MeshBasicMaterial({ color:S.c, transparent:true, opacity:.18, blending:THREE.AdditiveBlending, depthWrite:false })); g.add(halo);
  return g;
}
function mobMesh(k) {
  const c = MOBS[k].c, g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color:c, roughness:.45, metalness:.2 }), d = new THREE.MeshStandardMaterial({ color:0x2b3038, roughness:.6 });
  if (k === 'jpad') { const b = new THREE.Mesh(new THREE.CylinderGeometry(.32, .36, .1, 20), d); g.add(b); const t = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, .06, 20), m); t.position.y = .08; g.add(t); }
  else if (k === 'grapple') { const h = new THREE.Mesh(new THREE.BoxGeometry(.12, .16, .4), d); g.add(h); const hook = new THREE.Mesh(new THREE.TorusGeometry(.1, .025, 6, 14, 4.2), m); hook.position.set(0, .02, -.26); g.add(hook); }
  else if (k === 'warp') { const s = new THREE.Mesh(new THREE.OctahedronGeometry(.2, 0), new THREE.MeshStandardMaterial({ color:c, emissive:c, emissiveIntensity:.6, roughness:.2 })); g.add(s); }
  else { const h = new THREE.Mesh(new THREE.ConeGeometry(.12, .45, 12, 1, true), m); h.rotation.z = Math.PI / 2; g.add(h); }
  return g;
}
function brLootMesh(it) {
  const g = new THREE.Group(), col = it.kind === 'gun' ? RAR[it.r].c : it.kind === 'mats' ? 0xc8a06a : it.kind === 'mob' ? MOBS[it.id].c : it.kind === 'sprite' ? SPRITES[it.id].c : 0x4ade80;
  let core;
  if (it.kind === 'sprite' || it.kind === 'mob') { core = it.kind === 'sprite' ? spriteMesh(it.id) : mobMesh(it.id); core.position.y = it.kind === 'sprite' ? 1.2 : .35; g.add(core);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.35, .5, 20), new THREE.MeshBasicMaterial({ color:col, transparent:true, opacity:.7, side:THREE.DoubleSide, depthWrite:false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .04; g.add(ring);
    if (it.kind === 'sprite') { const bm = new THREE.Mesh(BR.beamG || (BR.beamG = new THREE.CylinderGeometry(.25, .25, 30, 6, 1, true), BR.beamG.userData.keep = true, BR.beamG), (BR.beamM = BR.beamM || {})[col] || (BR.beamM[col] = new THREE.MeshBasicMaterial({ color:col, transparent:true, opacity:.35, depthWrite:false, side:THREE.DoubleSide }))); bm.userData.shared = true; bm.position.y = 15; g.add(bm); }   // a glowing beam so Sprites are easy to spot
    g.position.set(it.x, it.y, it.z); scene.add(g); it.g = g; it.core = core; it.float = it.kind === 'sprite'; return; }
  if (it.kind === 'gun') { core = gunMesh(WBY[it.id], 'none', true); core.scale.multiplyScalar(1.3); }
  else if (it.kind === 'mats') core = kClone('k-resource-planks', .7) || new THREE.Mesh(new THREE.BoxGeometry(.5, .3, .35), new THREE.MeshStandardMaterial({ color:0xb98a52, roughness:.8 }));
  else if (it.id.includes('shield')) core = kClone(it.id === 'bshield' ? 'k-bottle-large' : 'k-bottle', it.id === 'bshield' ? .55 : .42, true);
  else core = kClone(it.id === 'medkit' ? 'k-box' : 'k-bucket', it.id === 'medkit' ? .45 : .38);
  if (core && it.kind === 'heal') kTint(core, it.id.includes('shield') ? 0x7fb4ff : it.id === 'medkit' ? 0xff9a9a : 0xffffff);
  if (!core) core = new THREE.Mesh(new THREE.BoxGeometry(.32, .42, .32), new THREE.MeshStandardMaterial({ color:it.id.includes('shield') ? 0x3a8dff : 0xf2f2f2, roughness:.4 }));
  core.position.y = it.kind === 'gun' ? .55 : .3; g.add(core);
  // a glowing beam in the rarity colour so you can spot good loot from far away
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 3, 6, 1, true), new THREE.MeshBasicMaterial({ color:col, transparent:true, opacity:.45, blending:THREE.AdditiveBlending, depthWrite:false }));
  beam.position.y = 1.6; g.add(beam); beam.visible = it.kind === 'gun' && it.r >= 2; it.beam = beam;
  const ring = new THREE.Mesh(new THREE.RingGeometry(.35, .5, 20), new THREE.MeshBasicMaterial({ color:col, transparent:true, opacity:.7, side:THREE.DoubleSide, depthWrite:false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .04; g.add(ring);
  g.position.set(it.x, it.y, it.z); scene.add(g); it.g = g; it.core = core;
}
function brDrop(it) { if (WORLD.hills) it.y = Math.max(it.y || 0, terrainH(it.x, it.z)); BR.loot.push(it); if (Math.hypot(it.x - camera.position.x, it.z - camera.position.z) < 70) { brLootMesh(it); if (BR.nearLoot) BR.nearLoot.push(it); } return it; }
// on the big island only things near you get 3D models; they are made and thrown away as you move
function brStream() {
  const cx = camera.position.x, cz = camera.position.z;
  BR.nearLoot = [];
  for (const it of BR.loot) { const d = Math.hypot(it.x - cx, it.z - cz); if (!it.g && d < (it.kind === 'sprite' ? 140 : 70)) brLootMesh(it); else if (it.g && d > (it.kind === 'sprite' ? 170 : 100)) { it.g.removeFromParent(); disposeTree(it.g); it.g = null; it.core = null; it.beam = null; } if (d < 100) BR.nearLoot.push(it); }
  BR.nearCh = [];
  for (const c of BR.chests) { const d = Math.hypot(c.x - cx, c.z - cz); if (c.g || d < 170) BR.nearCh.push(c); if (!c.g && d < 170) brChestMesh(c); else if (c.g && d > 230) { c.g.removeFromParent(); disposeTree(c.g); c.g = null; c.lid = null; } }
  for (const k of BR.cull || []) { const d = Math.hypot(k.x - cx, k.z - cz); k.o.visible = k.lod === 'near' ? d < 230 + k.rr : k.lod === 'far' ? d >= 230 + k.rr && d < k.r : d < k.r; }
}
function brRandomItem(x, y, z, bias) {
  const r = Math.random();
  if (r < .5) return { kind:'gun', id:pick(BR_GUNS), r:brRoll(bias), x, y, z };
  if (r < .6) return { kind:'mob', id:pick(['jpad', 'grapple', 'grapple', 'warp', 'horn']), n:pick([1, 2]), x, y, z };
  if (r < .85) return { kind:'heal', id:pick(['bandage', 'bandage', 'medkit', 'sshield', 'sshield', 'bshield']), n:pick([1, 2, 3]), x, y, z };
  return { kind:'mats', n:30, x, y, z };
}
function brRemoveLoot(it) { it.gone = true; const k = BR.loot.indexOf(it); if (k >= 0) BR.loot.splice(k, 1); if (it.g) { it.g.removeFromParent(); disposeTree(it.g); it.g = null; } }
function brChest(x, y, z, stash) { if (WORLD.hills) y = Math.max(y, terrainH(x, z)); const c = { x, y, z, g:null, lid:null, open:false, t:0, rot:Math.random() * 6, stash:stash || null }; BR.chests.push(c); if (Math.hypot(x - camera.position.x, z - camera.position.z) < 170) brChestMesh(c); }
function brChestMesh(c) {
  const { x, y, z } = c;
  // searchable furniture (fridge, cabinet, bookcase, bed): the furniture is already there, so just a golden sparkle until it's searched
  if (c.stash) {
    const g = new THREE.Group(), m = new THREE.Mesh(BRT.spark || (BRT.spark = new THREE.OctahedronGeometry(.16)), BRT.sparkM || (BRT.sparkM = new THREE.MeshBasicMaterial({ color:0xffd84a, transparent:true, opacity:.9 })));
    m.position.y = 1.05; g.add(m); g.userData.spin = m; g.position.set(x, y, z); g.visible = !c.open; scene.add(g); c.g = g; c.lid = null; return;
  }
  let g = kClone('k-chest', 1), lid = null;
  if (g) { g.traverse(o => { if (o.name.startsWith('lid')) lid = o; }); kTint(g, 0xffe6a0); }
  if (!g || !lid) {
    g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, .6, .6), new THREE.MeshStandardMaterial({ color:0xd9a12a, metalness:.4, roughness:.35, emissive:0x3a2600 })); b.position.y = .3; g.add(b);
    lid = new THREE.Mesh(new THREE.BoxGeometry(1.04, .18, .64), new THREE.MeshStandardMaterial({ color:0xf2c040, metalness:.5, roughness:.3, emissive:0x4a3300 })); lid.position.y = .68; g.add(lid);
  }
  lid.userData.r0 = lid.rotation.x;
  g.position.set(x, y, z); g.rotation.y = c.rot; scene.add(g);
  c.g = g; c.lid = lid; if (c.open) brLidOpen(c);
}
function brLidOpen(c) { if (!c.lid) return; if (c.lid.isGroup || c.lid.parent !== c.g) c.lid.rotation.x = c.lid.userData.r0 - 1.3; else { c.lid.rotation.x = -1.2; c.lid.position.z = -.3; c.lid.position.y = .9; } }
function brOpenChest(c, who) {
  if (c.stash) {   // searching furniture: one find, smaller than a chest
    c.open = true; if (c.g) { c.g.visible = false; sfxAt('click', c.g.position, .7); burst(c.g.position.clone().setY(c.y + 1), 0xffd84a, 8, 2.5, .3, .6); }
    if (who === ME) { const r = Math.random(); brDrop(r < .45 ? brRandomItem(c.x, c.y, c.z, 0) : r < .75 ? { kind:'heal', id:pick(['bandage', 'bandage', 'sshield', 'medkit']), n:pick([1, 2]), x:c.x, y:c.y, z:c.z } : { kind:'mats', n:20, x:c.x, y:c.y, z:c.z });
      if (window.HUD && HUD.feed) try { HUD.feed('🔍 You searched the ' + c.stash); } catch (e) {} }
    else if (who && who.bot && Math.random() < .5) brBotUpgrade(who, 0);
    return;
  }
  c.open = true; brLidOpen(c);
  if (c.g) { sfxAt('power', c.g.position, .8); burst(c.g.position.clone().setY(c.y + .8), 0xffd23f, 16, 4, .5, 1); }
  if (who === ME) { brDrop(brRandomItem(c.x + .8, c.y, c.z, 1)); brDrop({ kind:'heal', id:pick(['bandage', 'sshield', 'bshield', 'medkit']), n:pick([1, 2]), x:c.x - .8, y:c.y, z:c.z }); brDrop({ kind:'mats', n:30, x:c.x, y:c.y, z:c.z + .9 }); }
  else if (who && who.bot) brBotUpgrade(who, 1);
}
function brClearWorld() {
  for (const it of BR.loot) if (it.g) { it.g.removeFromParent(); disposeTree(it.g); } BR.loot = [];
  for (const c of BR.chests) if (c.g) { c.g.removeFromParent(); disposeTree(c.g); } BR.chests = [];
  for (const p of BR.built) brRemovePiece(p, true); BR.built = [];
  if (BR.stormMesh) BR.stormMesh.visible = false; if (BR.blimp) BR.blimp.visible = false; if (BR.ghost) BR.ghost.visible = false;
}

/* ---------- the storm ---------- */
const STORM_PHASES = [ { wait:90, shrink:90, r:1100, dps:1 }, { wait:70, shrink:75, r:620, dps:2 }, { wait:55, shrink:60, r:320, dps:3 }, { wait:45, shrink:45, r:150, dps:5 }, { wait:35, shrink:35, r:45, dps:8 }, { wait:25, shrink:30, r:0, dps:10 } ];
function brStormMesh() {
  if (BR.stormMesh) return BR.stormMesh;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true), new THREE.ShaderMaterial({
    uniforms:{ uTime:{ value:0 } }, transparent:true, depthWrite:false, side:THREE.DoubleSide, fog:false,
    vertexShader:'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader:`uniform float uTime; varying vec2 vUv; varying vec3 vW;
      void main(){ float a = atan(vW.z, vW.x); float s = sin(a * 60. + uTime * 1.5 + vW.y * .15) * .5 + .5, s2 = sin(a * 23. - uTime * .8 + vW.y * .07) * .5 + .5;
        float fade = smoothstep(0., .08, vUv.y) * (1. - smoothstep(.6, 1., vUv.y));
        gl_FragColor = vec4(mix(vec3(.45, .18, .85), vec3(.75, .45, 1.), s * s2), (.28 + .22 * s * s2) * fade); }`,
  }));
  m.renderOrder = 3; m.frustumCulled = false; scene.add(m); BR.stormMesh = m; return m;
}
function brStormInit() {
  const H = WORLD.hx;
  BR.storm = { cx:0, cz:0, r:H * 1.6, fromX:0, fromZ:0, fromR:H * 1.6, nx:rnd(-H * .2, H * .2), nz:rnd(-H * .2, H * .2), nr:STORM_PHASES[0].r, i:0, t:STORM_PHASES[0].wait, shrinking:false, dps:STORM_PHASES[0].dps };
  brStormMesh().visible = true;
}
function brStormTick(dt) {
  const S = BR.storm; if (!S) return;
  S.t -= dt;
  if (S.t <= 0) {
    const P = STORM_PHASES[S.i];
    if (!S.shrinking) { S.shrinking = true; S.t = P.shrink; S.fromX = S.cx; S.fromZ = S.cz; S.fromR = S.r; HUD.big('THE STORM IS MOVING', 'Get inside the white circle'); sfx('horn', .7); }
    else {
      S.shrinking = false; S.cx = S.nx; S.cz = S.nz; S.r = S.nr; S.dps = P.dps; S.i++;
      const N = STORM_PHASES[S.i];
      if (N) { const a = Math.random() * 6.28, d = Math.random() * Math.max(0, S.r - N.r); S.nx = S.cx + Math.cos(a) * d; S.nz = S.cz + Math.sin(a) * d; S.nr = N.r; S.t = N.wait; }
      else { S.t = 1e9; }
    }
  }
  if (S.shrinking) { const P = STORM_PHASES[S.i], k = 1 - Math.max(0, S.t) / P.shrink; S.cx = lerp(S.fromX, S.nx, k); S.cz = lerp(S.fromZ, S.nz, k); S.r = lerp(S.fromR, S.nr, k); }
  const m = BR.stormMesh; m.position.set(S.cx, 40, S.cz); m.scale.set(Math.max(.5, S.r), 260, Math.max(.5, S.r)); m.material.uniforms.uTime.value += dt;
  // storm damage, once a second, to everyone outside
  BR.stormAcc = (BR.stormAcc || 0) + dt;
  if (BR.stormAcc >= 1) {
    BR.stormAcc = 0;
    for (const e of M.ents.values()) {
      if (!e.alive || e.out || e.inBus || e.sky) continue;
      if (Math.hypot(e.pos.x - S.cx, e.pos.z - S.cz) > S.r) { const sh = e.shield; e.shield = 0; e.prot = 0; applyDamage(e, null, S.dps * (S.i >= 3 ? 1.5 : 1)); e.shield = sh; if (e.hp <= 0 && e.alive) M.ko(e.id, null, { w:'storm' }); }
    }
  }
  const out = ME.alive && !ME.inBus && Math.hypot(ME.pos.x - S.cx, ME.pos.z - S.cz) > S.r;
  $('brTint').classList.toggle('on', !!out);
}

/* ---------- the blimp and the drop ---------- */
function brBlimp() {
  if (BR.blimp) { BR.blimp.visible = true; return BR.blimp; }
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ color:0x3a8dff, roughness:.5 })); body.scale.set(4, 4, 13); g.add(body);
  const stripe = new THREE.Mesh(new THREE.SphereGeometry(1.01, 24, 16), new THREE.MeshStandardMaterial({ color:0xffd23f, roughness:.5 })); stripe.scale.set(4.05, 1.1, 13.1); g.add(stripe);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 5), new THREE.MeshStandardMaterial({ color:0xe8eef6, roughness:.6 })); cab.position.y = -4.6; g.add(cab);
  for (const s of [-1, 1]) { const fin = new THREE.Mesh(new THREE.BoxGeometry(.3, 3.4, 2.6), new THREE.MeshStandardMaterial({ color:0xff5a3d })); fin.position.set(s * 2.2, 0, 11); fin.rotation.z = s * .5; g.add(fin); }
  scene.add(g); BR.blimp = g; return g;
}
function brBusStart() {
  const a = Math.random() * Math.PI * 2, L = WORLD.hx * 1.15, dir = new V3(Math.cos(a), 0, Math.sin(a));
  const off = new V3(-dir.z, 0, dir.x).multiplyScalar(rnd(-60, 60));
  BR.bus = { a:dir.clone().multiplyScalar(-L).add(off).setY(160), b:dir.clone().multiplyScalar(L).add(off).setY(160), t:0, T:100, dir };
  const bl = brBlimp(); bl.rotation.y = Math.atan2(dir.x, dir.z);
  BR.phase = 'bus';
  // for each town: when the blimp passes closest to it, and how close that is
  const A = BR.bus.a, Bv = BR.bus.b, AB = new V3().subVectors(Bv, A), L2 = AB.lengthSq();
  const reach = BR.pois.map(p => { const k = clamp(((p.x - A.x) * AB.x + (p.z - A.z) * AB.z) / L2, 0, 1); return { p, t:k * BR.bus.T, d:Math.hypot(A.x + AB.x * k - p.x, A.z + AB.z * k - p.z) }; }).filter(o => o.d < 165 && o.t > 2 && o.t < BR.bus.T - 1);
  for (const e of M.ents.values()) { e.inBus = true; e.sky = null; e.out = false; e.alive = true; e.prot = 0; if (e.bot) { const free = reach.filter(o => (o.n || 0) < 3), o = free.length ? pick(free) : null; if (o) o.n = (o.n || 0) + 1;   // at most 3 bots per town: less crowded
 e.dropP = o && o.p; e.dropT = Math.max(8 + rnd(0, 4), o ? o.t - rnd(0, 2) : rnd(10, BR.bus.T - 2)); } }   // nobody jumps in the first 8 seconds, so you get a fair start
  HUD.big('BATTLE ROYALE', MOBILE ? 'Tap JUMP to drop from the blimp' : 'Press SPACE to drop from the blimp');
}
function brBusPos(out) { const B = BR.bus; return out.copy(B.a).lerp(B.b, Math.min(1, B.t / B.T)); }
function brJump(e) {
  e.inBus = false; brBusPos(e.pos); e.pos.y -= 6; e.vel.copy(BR.bus.dir).multiplyScalar(6); e.vel.y = 0; e.onGround = false;
  e.sky = { glide:false };
  if (e.bot) { const p = e.dropP || BR.pois.reduce((b, q) => Math.hypot(q.x - e.pos.x, q.z - e.pos.z) < Math.hypot(b.x - e.pos.x, b.z - e.pos.z) ? q : b); e.sky.tx = p.x + rnd(-22, 22); e.sky.tz = p.z + rnd(-22, 22); }
  if (e === ME) { sfx('whoosh', .8); HUD.pop('SKYDIVING', 'Steer to where you want to land'); }
}
// skydiving falls fast; the glider opens near the ground and floats you in
function brSkyMove(e, dt, wish) {
  const ground = floorAt(e.pos.x, e.pos.z, e.pos.y + .5, .3), above = e.pos.y - ground;
  if (!e.sky.glide && above < 32) { e.sky.glide = true; if (e === ME) { sfx('slide', .6); HUD.pop('GLIDER OUT', ''); } }
  const sp = e.sky.glide ? 15 : 26, fall = e.sky.glide ? -7 : -30;
  e.vel.x = lerp(e.vel.x, wish.x * sp, Math.min(1, dt * 2.5)); e.vel.z = lerp(e.vel.z, wish.z * sp, Math.min(1, dt * 2.5));
  e.vel.y = lerp(e.vel.y, fall, Math.min(1, dt * 2));
  e.pos.addScaledVector(e.vel, dt);
  const H = WORLD.hx - 1; e.pos.x = clamp(e.pos.x, -H, H); e.pos.z = clamp(e.pos.z, -H, H);
  pushOut(e.pos, 1.8, .36, .1);   // walls and roofs are solid while you glide too: you slide along them instead of ending up inside
  const g2 = floorAt(e.pos.x, e.pos.z, e.pos.y + .5, .3);
  if (e.pos.y <= g2) { e.pos.y = g2; e.vel.set(0, 0, 0); e.sky = null; e.onGround = true; pushOut(e.pos, 1.8, .36, .1); if (typeof brUnstick === 'function') brUnstick(e); if (e === ME) sfx('land', .6); else brBotLand(e); }
}

/* ---------- bots ---------- */
function brBotUpgrade(e, bias) { const r = brRoll(bias); if (r >= (e.rar || 0)) { e.rar = r; e.w = pick(BR_GUNS); } e.shield = Math.min(100, (e.shield || 0) + 25); }
function brBotLand(e) { e.rar = brRoll(0); e.w = pick(BR_GUNS); e.shield = Math.random() < .5 ? 50 : 0; e.hp = 100; e.bot.path = null; e.bot.target = null; e.upT = rnd(30, 50); }

// a nav point at most 110 m from the bot toward (x, z)
function brLiveTick(dt) {}
function brStep(e, x, z) { const dx = x - e.pos.x, dz = z - e.pos.z, D = Math.hypot(dx, dz), k = D > 110 ? 110 / D : 1, H = WORLD.hx - 6; return nearestNode(clamp(e.pos.x + dx * k, -H, H), 0, clamp(e.pos.z + dz * k, -H, H)); }
/* ---------- your inventory: a harvesting tool plus 5 slots ---------- */
function brSyncSlots() {
  BR.inv = BR.inv.filter(s => s.kind !== 'heal' || (BR.items[s.id] || 0) > 0);   // used-up heals leave the hotbar
  BR.inv = BR.inv.filter(s => s.kind !== 'mob' || (BR.items['m_' + s.id] || 0) > 0);
  WEAP.slots = ['axe', ...BR.inv.map(s => s.kind === 'heal' ? 'heal_' + s.id : s.kind === 'mob' ? 'mob_' + s.id : s.id)];
  if (WEAP.slot >= WEAP.slots.length) WEAP.slot = WEAP.slots.length - 1;
  for (const id of WEAP.slots) if (WEAP.ammo[id] == null) WEAP.ammo[id] = WBY[id].mag;
  equipVM(); brInvHUD();
}
function brGive(it) {
  if (it.kind === 'sprite') { brSetSprite(it.id); return true; }
  if (it.kind === 'mob') {
    const have = BR.inv.some(s => s.kind === 'mob' && s.id === it.id), key = 'm_' + it.id;
    if (!have && BR.inv.length >= 5) return false;
    if (have && (BR.items[key] || 0) >= MOBS[it.id].max) return false;
    BR.items[key] = Math.min(MOBS[it.id].max, (BR.items[key] || 0) + (it.n || 1));
    if (!have) BR.inv.push({ kind:'mob', id:it.id, r:-3 });
    HUD.pop(MOBS[it.id].i + ' ' + MOBS[it.id].n, 'Pick its slot and click to use'); sfx('power', .6); brSyncSlots(); return true;
  }
  if (it.kind === 'heal') {
    // stacks onto the same heal if you have it, otherwise needs a free hotbar slot
    const have = BR.inv.some(s => s.kind === 'heal' && s.id === it.id);
    if (!have && BR.inv.length >= 5) return false;
    if (have && (BR.items[it.id] || 0) >= HEAL_MAX[it.id]) return false;
    BR.items[it.id] = Math.min(HEAL_MAX[it.id], (BR.items[it.id] || 0) + (it.n || 1));
    if (!have) BR.inv.push({ kind:'heal', id:it.id, r:-2 });
    HUD.pop(HEALS[it.id].i + ' ' + HEALS[it.id].n + ' ×' + (it.n || 1), ''); sfx('power', .5); brSyncSlots(); return true;
  }
  if (it.kind === 'mats') { BR.mats = Math.min(999, BR.mats + it.n); HUD.pop('🪵 +' + it.n + ' wood', ''); sfx('click', .6); brInvHUD(); return true; }
  if (BR.inv.length < 5) { BR.inv.push({ id:it.id, r:it.r }); WEAP.ammo[it.id] = WBY[it.id].mag; const ns = BR.inv.length; brSyncSlots(); setSlot(ns); brPickedMsg(it); return true; }
  return false;
}
function brPickedMsg(it) { if (it.kind === 'mob') HUD.pop(MOBS[it.id].i + ' ' + MOBS[it.id].n, ''); else if (it.kind === 'heal') HUD.pop(HEALS[it.id].i + ' ' + HEALS[it.id].n, ''); else HUD.pop(RAR[it.r].n.toUpperCase() + ' ' + WBY[it.id].n, ''); sfx('power', .7); }
function brSwapFor(it) {
  if (it.kind === 'sprite' || BR.inv.length < 5 || ((it.kind === 'heal' || it.kind === 'mob') && BR.inv.some(s => s.kind === it.kind && s.id === it.id))) return brGive(it);   // a free slot or a matching stack: just take it
  // holding the pickaxe? swap out the gun you used last (or slot 1) instead of refusing
  let k = WEAP.slot - 1; if (k < 0) k = WEAP.lastSlot > 0 && WEAP.lastSlot <= BR.inv.length ? WEAP.lastSlot - 1 : 0;
  const old = BR.inv[k];
  if (it.kind === 'heal') { BR.inv[k] = { kind:'heal', id:it.id, r:-2 }; BR.items[it.id] = Math.min(HEAL_MAX[it.id], it.n || 1); }
  else if (it.kind === 'mob') { BR.inv[k] = { kind:'mob', id:it.id, r:-3 }; BR.items['m_' + it.id] = Math.min(MOBS[it.id].max, it.n || 1); }
  else { BR.inv[k] = { id:it.id, r:it.r }; WEAP.ammo[it.id] = WBY[it.id].mag; }
  if (old.kind === 'heal') { brDrop({ kind:'heal', id:old.id, n:BR.items[old.id], x:ME.pos.x + rnd(-.6, .6), y:ME.pos.y, z:ME.pos.z + rnd(-.6, .6) }); BR.items[old.id] = 0; }
  else if (old.kind === 'mob') { brDrop({ kind:'mob', id:old.id, n:BR.items['m_' + old.id], x:ME.pos.x + rnd(-.6, .6), y:ME.pos.y, z:ME.pos.z + rnd(-.6, .6) }); BR.items['m_' + old.id] = 0; }
  else brDrop({ kind:'gun', id:old.id, r:old.r, x:ME.pos.x + rnd(-.6, .6), y:ME.pos.y, z:ME.pos.z + rnd(-.6, .6) });
  WEAP.vmW = null; brSyncSlots(); setSlot(k + 1); brPickedMsg(it); return true;
}
function brUseHeal() {
  if (BR.healT > 0) return;
  const hp = ME.hp, sh = ME.shield || 0, I = BR.items;
  let k = null;
  if (hp < 75 && I.bandage) k = 'bandage';
  else if (hp < 100 && I.medkit) k = 'medkit';
  else if (sh < 50 && I.sshield) k = 'sshield';
  else if (sh < 100 && I.bshield) k = 'bshield';
  else if (hp < 100 && I.bandage && hp < 75) k = 'bandage';
  if (!k) { HUD.pop(Object.values(I).some(v => v) ? 'Already topped up' : 'No healing items', ''); return; }
  brStartHeal(k);
}
function brStartHeal(k) {
  if (BR.healT > 0 || !(BR.items[k] > 0)) return;
  const H = HEALS[k], hp = ME.hp, sh = ME.shield || 0;
  if (H.hp ? hp >= H.cap : sh >= H.cap) { HUD.pop(H.hp ? (H.cap < 100 ? 'Bandages only heal to 75' : 'Health is full') : (H.cap < 100 ? 'Small shields only go to 50' : 'Shield is full'), ''); return; }
  BR.healK = k; BR.healT = H.t; sfx('click', .5);
}
function brSetSprite(k) {
  if (BR.sprite === k) return;
  if (BR.sprite) { const a = Math.random() * 6.28; brDrop({ kind:'sprite', id:BR.sprite, x:ME.pos.x + Math.cos(a) * 2.5, y:ME.pos.y, z:ME.pos.z + Math.sin(a) * 2.5, wait:performance.now() + 4000 }); }   // only one buddy at a time (the old one waits a moment before it can be picked up again)
  BR.sprite = k; const S = SPRITES[k];
  HUD.big(S.n.toUpperCase(), S.p); sfx('power', 1); burst(ME.pos.clone().setY(ME.pos.y + 1.4), S.c, 24, 5, .5, 1.2);
  brSpriteHUD();
}
function brSpriteHUD() {
  let el = $('brSprite'); if (!el) { el = document.createElement('div'); el.id = 'brSprite'; $('hud').appendChild(el); }
  const S = BR.sprite && SPRITES[BR.sprite]; el.hidden = !S || !G.rules.br;
  if (S) { el.style.setProperty('--sc', '#' + new THREE.Color(S.c).getHexString()); el.innerHTML = `<i></i><b>${S.n}</b><small>${S.p}</small>`; }
}
function brHoldingHeal() { const id = WEAP.slots[WEAP.slot]; return id && id.startsWith('heal_') ? id.slice(5) : null; }
function brHealTick(dt) {
  const el = $('brHeal');
  if (BR.healT <= 0) { el.hidden = true; return; }
  if ((IN.fire && !brHoldingHeal()) || !ME.alive || BR.buildOn) { BR.healT = 0; BR.healK = null; el.hidden = true; return; }
  BR.healT -= dt; const H = HEALS[BR.healK];
  el.hidden = false; el.innerHTML = `${H.i} ${H.n}<i><s style="width:${Math.round((1 - BR.healT / H.t) * 100)}%"></s></i>`;
  if (BR.healT <= 0) {
    if (H.hp) ME.hp = Math.max(ME.hp, Math.min(H.cap, ME.hp + H.hp)); else ME.shield = Math.max(ME.shield || 0, Math.min(H.cap, (ME.shield || 0) + H.sh));
    BR.items[BR.healK]--; BR.healK = null; sfx('power', .7); HUD.hp(); if (!(BR.items[WEAP.slots[WEAP.slot] && WEAP.slots[WEAP.slot].slice(5)] > 0) && brHoldingHeal()) { brSyncSlots(); setSlot(0); } else brSyncSlots();
  }
}

/* ---------- building: wood walls, floors and ramps on a 4 m grid ---------- */
const PIECES = ['wall', 'floor', 'ramp', 'roof'], PIECE_ICON = { wall:'▮', floor:'▬', ramp:'◢', roof:'▲' }, G4 = 4;
function brPiecePlan(who, ptype) {
  const W = who || ME, f = new V3(-Math.sin(W.yaw), 0, -Math.cos(W.yaw)), type = ptype || PIECES[BR.piece];
  const ax = Math.abs(f.x) > Math.abs(f.z) ? 'x' : 'z', sg = ax === 'x' ? Math.sign(f.x) : Math.sign(f.z);
  const baseY = Math.max(0, Math.round(floorAt(W.pos.x, W.pos.z, W.pos.y + .5, .3) / 3.2) * 3.2) + ((W.pitch || 0) > .55 && type !== 'floor' && type !== 'roof' ? 3.2 : 0);   // look up to build a level higher
  // the grid cell in front of you
  const cx = (Math.floor((W.pos.x + f.x * 2.2) / G4) + .5) * G4, cz = (Math.floor((W.pos.z + f.z * 2.2) / G4) + .5) * G4;
  if (type === 'wall') {
    // the next grid line in front of you, at least a step away (never right on top of you)
    const edge = (p, d) => d > 0 ? Math.ceil((p + .9) / G4) * G4 : Math.floor((p - .9) / G4) * G4;
    const ex = ax === 'x' ? edge(W.pos.x, sg) : cx, ez = ax === 'z' ? edge(W.pos.z, sg) : cz;
    return ax === 'x' ? { type, x0:ex - .15, x1:ex + .15, z0:cz - G4 / 2, z1:cz + G4 / 2, y0:baseY, y1:baseY + 3.2 } : { type, x0:cx - G4 / 2, x1:cx + G4 / 2, z0:ez - .15, z1:ez + .15, y0:baseY, y1:baseY + 3.2 };
  }
  if (type === 'floor' || type === 'roof') return { type, x0:cx - G4 / 2, x1:cx + G4 / 2, z0:cz - G4 / 2, z1:cz + G4 / 2, y0:baseY + 3.0, y1:baseY + 3.2 };
  return { type, x0:cx - G4 / 2, x1:cx + G4 / 2, z0:cz - G4 / 2, z1:cz + G4 / 2, axis:ax, h0:sg > 0 ? baseY : baseY + 3.2, h1:sg > 0 ? baseY + 3.2 : baseY, y0:baseY, y1:baseY + 3.2 };
}
const WOOD = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#c8955a'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#9a6a3a'; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 32); g.lineTo(128, i * 32); g.stroke(); } g.lineWidth = 6; g.strokeRect(3, 3, 122, 122); const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return t; })();
const WOODM = new THREE.MeshStandardMaterial({ map:WOOD, roughness:.85 });
// Kenney's wooden plank floor tile, squashed into a 1x1x1 cube so it can be stretched into walls, floors and ramps
let KPLANK = null;
function kPlank(rot) {
  if (KPLANK === null) { KPLANK = false; const src = ASSETS.props && ASSETS.props['k-floor']; let mesh = null; if (src) src.traverse(o => { if (o.isMesh && !mesh) mesh = o; });
    if (mesh) { const g = mesh.geometry.clone(); g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2); g.scale(1 / (b.max.x - b.min.x), 1 / (b.max.y - b.min.y), 1 / (b.max.z - b.min.z));
      // fill the gaps between the planks with a thinner solid board in the same wood colour
      const flat = (geo, k, n) => { const at = geo.attributes[k], idx = geo.index, cnt = idx ? idx.count : at.count, out = new Float32Array(cnt * n), get = ['getX', 'getY', 'getZ'];
        for (let i = 0; i < cnt; i++) { const j = idx ? idx.getX(i) : i; for (let c = 0; c < n; c++) out[i * n + c] = at[get[c]](j); } return out; };
      const back = new THREE.BoxGeometry(.98, .55, .98), uv = g.attributes.uv, u0 = uv.getX(0), v0 = uv.getY(0), m = new THREE.BufferGeometry();
      for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const A = flat(g, k, n), B = flat(back, k, n); if (k === 'uv') for (let i = 0; i < B.length; i += 2) { B[i] = u0; B[i + 1] = v0; } const C = new Float32Array(A.length + B.length); C.set(A); C.set(B, A.length); m.setAttribute(k, new THREE.BufferAttribute(C, n)); }
      KPLANK = m; WOODM_K = mesh.material.clone(); WOODM_K.color.setHex(0xfff0dd); } }
  if (!KPLANK) return null; const g = KPLANK.clone(); if (rot === 'z') g.rotateX(Math.PI / 2); else if (rot === 'x') g.rotateZ(Math.PI / 2); return g;
}
let WOODM_K = null;
function mergeGeos(list) {
  const out = new THREE.BufferGeometry(), keys = ['position', 'normal', 'uv'], parts = list.map(g => g.index ? g.toNonIndexed() : g);
  for (const k of keys) { const n = k === 'uv' ? 2 : 3, tot = parts.reduce((a, g) => a + g.attributes[k].count * n, 0), arr = new Float32Array(tot); let o = 0;
    for (const g of parts) { const at = g.attributes[k]; for (let i = 0; i < at.count; i++) { arr[o++] = at.getX(i); arr[o++] = at.getY(i); if (n === 3) arr[o++] = at.getZ(i); } } out.setAttribute(k, new THREE.BufferAttribute(arr, n)); }
  return out;
}
// the solid boxes a wall is made of: a full wall, or one with a door or a window cut out
function brWallParts(P) {
  const alongX = P.x1 - P.x0 > 1, u0 = alongX ? P.x0 : P.z0, u1 = alongX ? P.x1 : P.z1, c = (u0 + u1) / 2, y0 = P.y0, y1 = P.y1, hw = .75;
  const R = P.edit === 'door' ? [[u0, c - hw, y0, y1], [c + hw, u1, y0, y1], [c - hw, c + hw, y0 + 2.4, y1]]
          : P.edit === 'window' ? [[u0, c - hw, y0, y1], [c + hw, u1, y0, y1], [c - hw, c + hw, y0, y0 + 1.1], [c - hw, c + hw, y0 + 2.3, y1]] : [[u0, u1, y0, y1]];
  return R.map(([a, b, ya, yb]) => alongX ? [a, b, ya, yb, P.z0, P.z1] : [P.x0, P.x1, ya, yb, a, b]);
}
function brBoxGeo(b, mat) {   // one box of a build, in the look of its material
  const [x0, x1, y0, y1, z0, z1] = b, w = x1 - x0, h = y1 - y0, d = z1 - z0;
  let g;
  if (mat !== 'brick' && kPlank()) { g = kPlank(w < d ? 'x' : h > Math.max(w, d) * .5 ? 'z' : null); g.scale(w, h, d); }
  else { g = new THREE.BoxGeometry(w, h, d); uvTile(g, Math.max(w, d) / 1.5, Math.max(h, .3) / 1.5); }
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g;
}
function brPieceGeo(P) {
  const mat = P.mat || BR.bmat;
  if (P.type === 'wall') return mergeGeos(brWallParts(P).map(b => brBoxGeo(b, mat)));
  if (P.type === 'floor') return brBoxGeo([P.x0, P.x1, P.y0, P.y1, P.z0, P.z1], mat);
  if (P.type === 'roof') {
    const cone = new THREE.ConeGeometry(G4 / Math.SQRT2, 1.6, 4, 1); cone.rotateY(Math.PI / 4); cone.translate((P.x0 + P.x1) / 2, P.y1 + .8, (P.z0 + P.z1) / 2);
    return cone;
  }
  if (mat !== 'brick' && kPlank()) {
    if (P.type === 'floor') { const g = kPlank(); g.scale(P.x1 - P.x0, P.y1 - P.y0, P.z1 - P.z0); g.translate((P.x0 + P.x1) / 2, (P.y0 + P.y1) / 2, (P.z0 + P.z1) / 2); return g; }
    if (P.type === 'wall') { const thinX = P.x1 - P.x0 < 1, g = kPlank(thinX ? 'x' : 'z'); g.scale(P.x1 - P.x0, P.y1 - P.y0, P.z1 - P.z0); g.translate((P.x0 + P.x1) / 2, (P.y0 + P.y1) / 2, (P.z0 + P.z1) / 2); return g; }
    const L = G4, rise = 3.2, g = kPlank(); g.scale(G4, .25, Math.hypot(L, rise));
    const up = P.h1 > P.h0 ? 1 : -1, ang = Math.atan2(rise, L) * up;
    if (P.axis === 'x') { g.rotateY(Math.PI / 2); g.rotateZ(ang); } else g.rotateX(-ang);
    g.translate((P.x0 + P.x1) / 2, P.y0 + 1.6, (P.z0 + P.z1) / 2); return g;
  }
  if (P.type !== 'ramp') { const g = new THREE.BoxGeometry(P.x1 - P.x0, P.y1 - P.y0, P.z1 - P.z0); g.translate((P.x0 + P.x1) / 2, (P.y0 + P.y1) / 2, (P.z0 + P.z1) / 2); return g; }
  const L = G4, rise = 3.2, g = uvTile(new THREE.BoxGeometry(G4, .25, Math.hypot(L, rise)), 2.7, 3.4); const m = new THREE.Matrix4();
  const up = P.h1 > P.h0 ? 1 : -1, ang = Math.atan2(rise, L) * up;
  if (P.axis === 'x') { g.rotateY(Math.PI / 2); g.rotateZ(ang); } else g.rotateX(-ang);
  g.translate((P.x0 + P.x1) / 2, P.y0 + 1.6, (P.z0 + P.z1) / 2); return g;
}
function brPlace() {
  const bm = BR.bmat, cost = BR.sprite === 'earth' ? 5 : 10; if (BR.res[bm] < cost) { HUD.pop('Need ' + cost + ' ' + BMAT[bm].n.toLowerCase(), bm === 'wood' ? 'Hit trees and crates with your pickaxe' : bm === 'brick' ? 'Hit rocks and houses with your pickaxe' : 'Hit shops, towers and barrels with your pickaxe'); sfx('click', .4); return; }
  const P = brPiecePlan();
  if (BR.built.some(b => Math.abs(b.P.x0 - P.x0) < .2 && Math.abs(b.P.z0 - P.z0) < .2 && Math.abs(b.P.y0 - P.y0) < .2 && b.P.type === P.type && b.P.x1 - b.P.x0 === P.x1 - P.x0)) return;
  BR.res[bm] -= cost;
  brSpawnPiece(P, bm, BR.sprite === 'earth' ? 1.5 : 1);
  pushOut(ME.pos, 1.8, .36, .1); brInvHUD();
}
function brSpawnPiece(P, bm, hpK) {
  const s = P.type === 'ramp' ? { t:'ramp', x0:P.x0, x1:P.x1, z0:P.z0, z1:P.z1, axis:P.axis, h0:P.h0, h1:P.h1, y0:P.y0, thick:.25, built:true }
                              : { t:'box', x0:P.x0, x1:P.x1, y0:P.y0, y1:P.y1, z0:P.z0, z1:P.z1, pen:0, built:true };
  SOLIDS.push(s);
  P.mat = bm; const mat = brPieceMat(P);   // own material so damage can darken just this piece
  const m = new THREE.Mesh(brPieceGeo(P), mat); m.castShadow = m.receiveShadow = SET.shadows; scene.add(m);
  // builds rise into place quickly, Fortnite style
  m.userData.base = P.y0; m.userData.grow = 0; m.userData.gt = BMAT[bm].t; m.scale.y = .05; m.position.y = P.y0 * .95; BR.grow = BR.grow || []; BR.grow.push(m);   // grows up from its own bottom edge
  const hpMax = BMAT[bm].hp * (hpK || 1), piece = { P, s, m, hp:hpMax, max:hpMax, extra:[] }; s.piece = piece; BR.built.push(piece);
  if (BR.built.length > 240) brRemovePiece(BR.built[0]);
  sfxAt('thump', m.position, .7); burst(new V3((P.x0 + P.x1) / 2, P.y0 + 1, (P.z0 + P.z1) / 2), 0xc8955a, 6, 3, .4);
  return piece;
}
function brPieceMat(P) {
  const m = P.mat || 'wood';
  if (P.type === 'roof') return new THREE.MeshStandardMaterial({ color:BMAT[m].c, roughness:m === 'metal' ? .4 : .85, metalness:m === 'metal' ? .5 : 0, flatShading:true });
  if (m === 'brick') { const b = brMat('stone').clone(); b.color.setHex(0xe0a088); return b; }
  if (m === 'metal') return new THREE.MeshStandardMaterial({ color:0xb4bcc8, roughness:.4, metalness:.55 });
  return (WOODM_K || WOODM).clone();
}
function brHurtPiece(p) { if (!p.m || !p.m.material) return; const k = Math.max(.35, p.hp / p.max); p.m.material.color.setRGB(k, k * .95, k * .9); p.m.userData.shake = .15; }
function brEdit() {
  const h = rayWorld(camera.position, aimDir(0), 6); const p = h && h.s && h.s.piece;
  if (!p || p.P.type !== 'wall') { HUD.pop('Look at one of your walls to edit it', ''); return; }
  p.P.edit = p.P.edit === 'door' ? 'window' : p.P.edit === 'window' ? null : 'door';
  // swap the solid boxes for the new shape
  for (const e of [p.s, ...p.extra]) { const j = SOLIDS.indexOf(e); if (j >= 0) SOLIDS.splice(j, 1); }
  const parts = brWallParts(p.P).map(b => ({ t:'box', x0:b[0], x1:b[1], y0:b[2], y1:b[3], z0:b[4], z1:b[5], pen:0, built:true, piece:p }));
  p.s = parts[0]; p.extra = parts.slice(1); for (const q of parts) SOLIDS.push(q);
  p.m.geometry.dispose(); p.m.geometry = brPieceGeo(p.P);
  HUD.pop(p.P.edit === 'door' ? '🚪 Door' : p.P.edit === 'window' ? '🪟 Window' : '▮ Wall', ''); sfx('click', .7);
}
// grow animation and damage shake, every frame
function brBuildAnim(dt) {
  if (BR.grow && BR.grow.length) BR.grow = BR.grow.filter(m => { m.userData.grow = Math.min(1, m.userData.grow + dt / (m.userData.gt || .22)); const e = 1 - Math.pow(1 - m.userData.grow, 3); m.scale.y = .05 + .95 * e; m.position.y = m.userData.base * (1 - m.scale.y); return m.userData.grow < 1; });
  for (const p of BR.built) if (p.m.userData.shake > 0) { p.m.userData.shake -= dt; const a = p.m.userData.shake; if (p.m.userData.grow < 1) continue; p.m.position.x = (Math.random() - .5) * a * .3; p.m.position.z = (Math.random() - .5) * a * .3; if (a <= 0) p.m.position.set(0, p.m.position.y, 0); }
}
function brRemovePiece(p, quiet) {
  const k = SOLIDS.indexOf(p.s); if (k >= 0) SOLIDS.splice(k, 1);
  for (const e of p.extra || []) { const j = SOLIDS.indexOf(e); if (j >= 0) SOLIDS.splice(j, 1); }
  p.m.removeFromParent(); p.m.geometry.dispose();
  const j = BR.built.indexOf(p); if (j >= 0) BR.built.splice(j, 1);
  if (!quiet) burst(p.m.position.clone().set((p.P.x0 + p.P.x1) / 2, p.P.y0 + 1.2, (p.P.z0 + p.P.z1) / 2), 0xc8955a, 14, 5, .6, 1);
}
function brGhostTick() {
  if (!BR.buildOn || !ME.alive || ME.inBus || ME.sky) { if (BR.ghost) BR.ghost.visible = false; return; }
  const P = brPiecePlan();
  if (!BR.ghost) { BR.ghost = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color:0x4ea1ff, transparent:true, opacity:.55, depthWrite:false })); scene.add(BR.ghost); }
  const key = P.type + P.x0 + P.z0 + P.y0 + P.axis + P.h0 + BR.bmat;
  if (BR.ghost.userData.k !== key) { BR.ghost.geometry.dispose(); BR.ghost.geometry = brPieceGeo(P); BR.ghost.userData.k = key; }
  BR.ghost.material.color.setHex(BR.res[BR.bmat] >= 10 ? 0x4ea1ff : 0xff5a5a); BR.ghost.visible = true;
}

/* ---------- HUD bits ---------- */
function brInvHUD() {
  const el = $('brInv'); if (!el) return;
  el.hidden = !G.rules.br;
  if (!G.rules.br) return;
  const slots = [{ id:'axe', r:-1 }, ...BR.inv];
  const lab = s => s.r === -1 ? '⛏' : s.kind === 'mob' ? `${MOBS[s.id].i}<small>${BR.items['m_' + s.id] || 0}</small>` : s.kind === 'heal' ? `${HEALS[s.id].i}<small>${BR.items[s.id] || 0}</small>` : esc(WBY[s.id].n.split(' ')[0]);
  while (slots.length < 6) slots.push(null);
  el.innerHTML = slots.map((s, i) => s ? `<button class="bri ${i === WEAP.slot ? 'on' : ''}" data-bri="${i}" style="--rc:#${s.r === -1 ? '8a94a6' : s.kind === 'heal' ? '4ade80' : s.kind === 'mob' ? 'b388ff' : new THREE.Color((RAR[s.r] || RAR[0]).c).getHexString()}"><b>${i === 0 ? 'F' : i}</b>${lab(s)}</button>` : `<button class="bri empty" disabled><b>${i}</b></button>`).join('')
    + `<span class="brStock">${G.rules.zb ? '' : BMATS.map(m => `<b class="${m === BR.bmat ? 'cur' : ''}">${BMAT[m].i}${BR.res[m]}</b>`).join(' ')}${BR.buildOn ? ` · building ${PIECE_ICON[PIECES[BR.piece]]} <small>${MOBILE ? 'FIRE places' : 'Q wall · Z floor · C ramp · V roof · right-click material · G edit · look up to build higher'}</small>` : G.rules.zb ? '' : ` <small>${MOBILE ? 'tap 🧱 to build' : 'B or Q / Z / C / V to build'}</small>`}</span>`;
  { const mb = $('brMatB'), eb = $('brEditB'); if (mb) { mb.hidden = !BR.buildOn; mb.textContent = BMAT[BR.bmat].i; } if (eb) eb.hidden = !!G.rules.zb || !G.rules.br; }
  $('brBuildB').hidden = !!G.rules.zb; $('brBuildB').classList.toggle('on', BR.buildOn); $('brBuildB').innerHTML = BR.buildOn ? PIECE_ICON[PIECES[BR.piece]] : '🧱';
}
function brTopHUD() {
  const S = BR.storm, left = brAlive().length;
  let txt = `👥 ${left} left`;
  if (ME.inBus) txt += ' · in the blimp';
  else if (S) txt += S.shrinking ? ` · ⛈ storm closing ${Math.ceil(S.t)}s` : S.t < 1e8 ? ` · ⛈ storm moves in ${Math.ceil(S.t)}s` : ' · ⛈ final circle';
  $('score').innerHTML = `<i>${txt}</i>`;
  $('timer').textContent = '';
}

/* ---------- the big map (M) ---------- */
function brMapOpen(on) { const el = $('brMap'); el.hidden = !on; if (on) brMapDraw(); }
function brMapDraw() {
  const el = $('brMap'); if (!el || el.hidden) return;
  const cv = $('brMapC'), g = cv.getContext('2d'), W = cv.width, H = WORLD.hx, k = W / (H * 2 + 120), X = x => W / 2 + x * k, Z = z => W / 2 + z * k;
  g.fillStyle = '#2b9be8'; g.fillRect(0, 0, W, W);
  g.fillStyle = '#6fb04f'; g.fillRect(X(-H), Z(-H), H * 2 * k, H * 2 * k);
  // forests show as darker green blobs where trees are thick
  for (const [hx, hz, r, hh] of BR.hills || []) { const gr = g.createRadialGradient(X(hx), Z(hz), 0, X(hx), Z(hz), r * k); gr.addColorStop(0, `rgba(170,215,120,${Math.min(.8, hh / 30)})`); gr.addColorStop(1, 'rgba(170,215,120,0)'); g.fillStyle = gr; g.beginPath(); g.arc(X(hx), Z(hz), r * k, 0, 7); g.fill(); }
  g.strokeStyle = '#b89a6a'; g.lineWidth = 2; for (const [a1, b1, a2, b2] of BR.roads || []) { g.beginPath(); g.moveTo(X(a1), Z(b1)); g.lineTo(X(a2), Z(b2)); g.stroke(); }
  g.fillStyle = 'rgba(30,90,40,.35)'; for (const c of BR.cull || []) if (c.tree && c.lod !== 'far') { g.beginPath(); g.arc(X(c.x), Z(c.z), 60 * k, 0, 7); g.fill(); }
  g.font = 'bold 13px system-ui'; g.textAlign = 'center';
  for (const p of BR.pois) { g.font = p.lm ? '600 11px system-ui' : 'bold 13px system-ui'; g.fillStyle = p.lm ? '#a98a5f' : '#c9b48a'; g.beginPath(); g.arc(X(p.x), Z(p.z), (p.big ? 40 : p.lm ? 16 : 26) * k, 0, 7); g.fill(); g.fillStyle = p.lm ? '#ffe9b8' : '#fff'; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 3; g.strokeText(p.n, X(p.x), Z(p.z) - (p.big ? 46 : 32) * k); g.fillText(p.n, X(p.x), Z(p.z) - (p.big ? 46 : 32) * k); }
  const S = BR.storm;
  if (S) {
    // purple storm outside the circle
    g.save(); g.beginPath(); g.rect(0, 0, W, W); g.moveTo(X(S.cx) + S.r * k, Z(S.cz)); g.arc(X(S.cx), Z(S.cz), S.r * k, 0, Math.PI * 2, true); g.fillStyle = 'rgba(140,60,220,.38)'; g.fill('evenodd'); g.restore();
    g.strokeStyle = '#c07bff'; g.lineWidth = 3; g.beginPath(); g.arc(X(S.cx), Z(S.cz), S.r * k, 0, 7); g.stroke();
    if (S.t < 1e8) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.setLineDash([8, 6]); g.beginPath(); g.arc(X(S.nx), Z(S.nz), S.nr * k, 0, 7); g.stroke(); g.setLineDash([]); }
  }
  if (BR.bus && (BR.phase === 'bus' || ME.inBus)) { g.strokeStyle = '#ffd23f'; g.lineWidth = 3; g.setLineDash([12, 8]); g.beginPath(); g.moveTo(X(BR.bus.a.x), Z(BR.bus.a.z)); g.lineTo(X(BR.bus.b.x), Z(BR.bus.b.z)); g.stroke(); g.setLineDash([]); }
  // you: an arrow pointing where you look
  const px = X(ME.pos.x), pz = Z(ME.pos.z), a = -ME.yaw;
  g.save(); g.translate(px, pz); g.rotate(a); g.fillStyle = '#ffd23f'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 9); g.lineTo(0, 4); g.lineTo(-8, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
  g.fillStyle = '#fff'; g.font = 'bold 15px system-ui'; g.textAlign = 'left'; g.fillText(`👥 ${brAlive().length} left`, 12, 24);
}

/* ---------- hooks into the game ---------- */
{
  // a new Battle Royale after the last one: a fresh drop on the same island, not a respawn on some other map
  const _rm = rematch;
  rematch = function (map) { if (G.rules && G.rules.br && !G.online) { VOTE.on = false; VOTE.opts = []; return startMatch(G.mode, {}, false); } return _rm(map); };
  const _sm = startMatch;
  startMatch = function (mode, rules, online) {
    // Battle Island needs its models: wait for them (with a little banner) instead of building an empty island
    if (MODES[mode] && MODES[mode].rules.br && !ASSETS.ready && THREE.GLTFLoader) {
      let w = $('brWait'); if (!w) { w = document.createElement('div'); w.id = 'brWait'; w.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9000;padding:16px 26px;border-radius:14px;background:rgba(8,16,30,.9);color:#fff;font:700 17px system-ui;box-shadow:0 8px 30px rgba(0,0,0,.5)'; document.body.appendChild(w); }
      w.textContent = '🪂 Loading Battle Island…'; w.hidden = false;
      const iv = setInterval(() => { if (ASSETS.ready) { clearInterval(iv); w.hidden = true; startMatch(mode, rules, online); } }, 200);
      return;
    }
    if (MODES[mode] && MODES[mode].rules.br) { online = false; rules = Object.assign({}, rules, { map:'island' }); }
    brClearWorld(); BR.on = false; BR.phase = 'off'; BR.storm = null; $('brTint').classList.remove('on');
    const r = _sm(mode, rules, online);
    document.body.classList.toggle('br', !!G.rules.br);
    if (!G.rules.br) { if (camera.far !== 600) { camera.far = 600; camera.updateProjectionMatrix(); if (window.SKY) SKY.scale.setScalar(1); } brInvHUD(); for (const id of ['brBuildB', 'brHealB', 'brPickB', 'brMapB', 'brMap', 'brMatB', 'brEditB']) $(id).hidden = true; return r; }
    // see much further on the big island (light haze instead of a white wall)
    if (scene.fog) { scene.fog.near = 140; scene.fog.far = 680; }
    camera.far = 1100; camera.updateProjectionMatrix();
    if (window.SKY) { SKY.material.depthWrite = false; SKY.renderOrder = -10; SKY.scale.setScalar(2.5); }   // the sky must sit behind far-away land
    for (const e of M.ents.values()) e.brPlace = 0;
    BR.nearLoot = null; BR.nearCh = null; BR.sprite = null; BR.padBoost = false; BR.dj = false;
    BR.on = true; BR.inv = []; BR.items = {}; BR.res = { wood:G.rules.zb ? 0 : 100, brick:G.rules.zb ? 0 : 30, metal:0 }; BR.bmat = 'wood'; BR.buildOn = false; BR.piece = 0; BR.healT = 0; BR.n = M.ents.size; BR.place = 0; BR.ending = 0;
    WEAP.utilN = 0; brSyncSlots(); setSlot(0);
    for (const s of BR.spots) if (Math.random() < .7) brDrop(brRandomItem(s.x, s.y, s.z, 0));
    { const ks = Object.keys(SPRITES); for (let i = 0; i < 100; i++) { const s = pick(BR.spots); brDrop({ kind:'sprite', id:ks[i % ks.length], x:s.x + rnd(-2, 2), y:s.y, z:s.z + rnd(-2, 2) }); } }
    brSpriteHUD();
    for (const s of BR.chestSpots) if (Math.random() < .75) brChest(s.x, s.y, s.z);
    for (const s of BR.stashSpots || []) if (Math.random() < .85) brChest(s.x, s.y, s.z, s.n);
    brBusStart(); brStormInit();
    $('brHealB').hidden = false; $('brMapB').hidden = false; $('brPickB').hidden = true; brMapOpen(false); brInvHUD();
    return r;
  };
  // fall back to random maps: the island is only for Battle Royale
  const _pm = pickMap;
  pickMap = function (pref) { const m = _pm(pref); return m === 'island' && !(G.rules && G.rules.br) ? _pm('foundry') : m; };
  // in Battle Royale your harvesting tool is Kenney's pickaxe
  const _gm = gunMesh;
  gunMesh = function (w, camo, third) {
    if (w && w.mob) { const m = mobMesh(w.mob); const g = new THREE.Group(); m.position.set(0, -.06, -.15); m.scale.setScalar(.8); g.add(m); g.userData = { muz:.2, grip:[0, 0], fore:null, s:1, custom:true };
      if (!third && typeof fpArms === 'function') fpArms(g, { s:1, grip:[0, 0], fore:null, knife:true }); if (!third) g.traverse(o => { if (o.isMesh) o.renderOrder = 10; }); return g; }
    if (w && w.heal) {   // holding a heal: show the item in your hand
      const it = { bandage:['k-bucket', .3], medkit:['k-box', .34], sshield:['k-bottle', .3], bshield:['k-bottle-large', .4] }[w.heal];
      const m = kClone(it[0], it[1], true) || new THREE.Mesh(new THREE.BoxGeometry(.2, .25, .2), mt(0xffffff, .5));
      if (w.heal !== 'bandage') kTint(m, w.heal.includes('shield') ? 0x7fb4ff : 0xff9a9a);
      const g = new THREE.Group(); m.position.set(0, -.08, -.12); g.add(m); g.userData = { muz:.2, grip:[0, 0], fore:null, s:1, custom:true };
      if (!third && typeof fpArms === 'function') fpArms(g, { s:1, grip:[0, 0], fore:null, knife:true });
      if (!third) g.traverse(o => { if (o.isMesh) o.renderOrder = 10; });
      return g;
    }
    if (!(G.rules && G.rules.br && w.id === 'axe' && ASSETS.props && ASSETS.props['k-tool-pickaxe'] && !third)) return _gm(w, camo, third);
    const pk = kClone(typeof SHOP !== 'undefined' && ASSETS.props[SHOP.get('pick')] ? SHOP.get('pick') : 'k-tool-pickaxe', .5, true);   // the pickaxe from your Locker
    pk.rotation.x = -Math.PI / 2; pk.position.z = .12;   // handle points forward, head at the far end
    const r = new THREE.Group(); r.add(pk); r.rotation.x = .95;
    const g = new THREE.Group(); g.add(r); g.userData = { muz:.7, grip:[0, 0], fore:null, s:1, custom:true };
    if (!third && typeof fpArms === 'function') fpArms(g, { s:1, grip:[0, 0], fore:null, knife:true });
    if (!third) g.traverse(o => { if (o.isMesh) o.renderOrder = 10; });
    return g;
  };
  const _rw = resetWeapons;
  resetWeapons = function (oitc) { WBY.axe.n = G.rules.br ? 'Pickaxe' : 'Battle Axe'; _rw(oitc); if (G.rules.br) { WEAP.utilN = 0; brSyncSlots(); } };
  // no respawns, placement and the win
  const _ko = onKO;
  onKO = function (ev) {
    _ko(ev);
    if (!G.rules.br) return;
    const V = M.ents.get(M.lid(ev.v)); if (!V) return;
    V.out = true;
    const left = brAlive().length; V.brPlace = left + 1;
    if (V === ME) { BR.place = left + 1; HUD.big('#' + BR.place + ' PLACE', 'You were knocked out'); BR.ending = 3; }
    else {
      // knocked-out players drop some loot
      if (V.w && BR_GUNS.includes(V.w)) brDrop({ kind:'gun', id:V.w, r:V.rar || 0, x:V.pos.x, y:V.pos.y, z:V.pos.z });
      brDrop({ kind:'heal', id:pick(['bandage', 'sshield']), n:2, x:V.pos.x + .8, y:V.pos.y, z:V.pos.z });
      if (!G.rules.zb) brDrop({ kind:'mats', n:30, x:V.pos.x - .8, y:V.pos.y, z:V.pos.z });
      if (ME.alive && !ME.out) { if (M.lid(ev.a) === 'me') HUD.pop('YOU KNOCKED OUT ' + esc(V.name).toUpperCase(), left + ' players left'); else HUD.pop(left + ' players left', ''); }
    }
  };
  const _mt = matchTick;
  matchTick = function (dt) {
    if (!G.rules.br) return _mt(dt);
    G.timeLeft = 999;   // no clock in Battle Royale: the storm is the clock
    _mt(dt);            // spawn protection, timers and the rest of the normal match upkeep
    if (BR.phase === 'bus') {
      BR.bus.t += dt; brBusPos(BR.blimp.position); BR.blimp.position.y += 5;
      for (const e of M.ents.values()) if (e.inBus && e.bot && BR.bus.t >= e.dropT) brJump(e);
      if (BR.bus.t >= BR.bus.T) { for (const e of M.ents.values()) if (e.inBus) brJump(e); BR.phase = 'drop'; }
    } else if (BR.blimp && BR.blimp.visible) { BR.bus.t += dt; brBusPos(BR.blimp.position); BR.blimp.position.y += 5; if (BR.bus.t > BR.bus.T + 12) BR.blimp.visible = false; }
    if (BR.phase !== 'bus') brStormTick(dt);
    brLiveTick(dt);   // things that run all match long, even while the blimp is still flying (vehicles, ammo boxes, hiding)
    // overshield in Zero Build: refills after 6 s without taking damage
    if (G.rules.zb && ME.alive) { BR.zbT = (BR.zbT || 0) + dt; if (BR.zbT > 6 && (ME.shield || 0) < 50) { ME.shield = Math.min(50, (ME.shield || 0) + dt * 12); HUD.hp(); } }
    if (BR.ending > 0) { BR.ending -= dt; if (BR.ending <= 0) { const al = brAlive(); return endMatch(al.length === 1 ? al[0].id : 'nobody'); } }
    else { const al = brAlive(); if (al.length <= 1 && BR.phase !== 'bus') { if (al[0] === ME) { BR.place = 1; HUD.big('#1 LAST ONE STANDING', 'You won the Battle Royale!'); sfx('streak', 1); } BR.ending = 3; } }
    brTopHUD();
  };
  const _ad = applyDamage;
  applyDamage = function (T, attacker, dmg, info) {
    if (G.rules.br) { if (T.inBus || (T.sky && T.pos.y > 70)) return; if (T === ME) BR.zbT = 0;   // the blimp and high skydives are safe; low gliders can be shot
      const A = attacker && M.ents.get(attacker); if (A && A.bot && T.bot) dmg *= .4; }   // bots go easier on each other so you get to fight
    return _ad.call(this, T, attacker, dmg, info);
  };
  // rarity makes guns hit harder
  const _db = dmgBoost;
  dmgBoost = function (id) {
    let k = _db(id); if (!G.rules.br) return k;
    if (id === 'me') { const s = BR.inv[WEAP.slot - 1]; if (s && RAR[s.r]) k *= RAR[s.r].k; if (BR.sprite === 'fire') k *= 1.15; }
    else { const e = M.ents.get(id); if (e && e.rar) k *= RAR[e.rar].k; }
    return k;
  };
  // your movement in the blimp and while skydiving
  const _mp = movePlayer;
  movePlayer = function (dt, pad) {
    if (!G.rules.br) return _mp(dt, pad);
    if (ME.inBus) { brBusPos(ME.pos); ME.pos.y -= 2; ME.vel.set(0, 0, 0); if (IN.jumpPress) { IN.jumpPress = false; brJump(ME); } return; }
    if (ME.sky) { brSkyMove(ME, dt, wishDir(pad)); IN.jumpPress = false; return; }
    // Sky Sprite: a second jump in the air
    if (ME.onGround) BR.dj = false;
    if (BR.sprite === 'air' && IN.jumpPress && !ME.onGround && ME.coyote <= 0 && !BR.dj && ME.alive) { IN.jumpPress = false; BR.dj = true; ME.vel.y = 8.2; sfx('pad', .5); burst(ME.pos.clone(), SPRITES.air.c, 10, 3, .3, .6); }
    // your own launch pad: a big launch, then the glider comes out on the way down
    if (BR.padBoost === true && ME.padAir && ME.vel.y > 5) { ME.vel.y *= 1.7; BR.padBoost = 'up'; }
    if (BR.padBoost === 'up' && ME.vel.y < 0) { const above = ME.pos.y - floorAt(ME.pos.x, ME.pos.z, ME.pos.y + .5, .3); BR.padBoost = false; if (above > 6) { ME.sky = { glide:true }; HUD.pop('GLIDER OUT', ''); } }
    if (BR.padBoost === true && ME.onGround && !ME.padAir) { BR.padT = (BR.padT || 0) + dt; if (BR.padT > 8) { BR.padBoost = false; BR.padT = 0; } }
    return _mp(dt, pad);
  };
  const _wt = weaponTick;
  weaponTick = function (dt) {
    if (!G.rules.br) return _wt(dt);
    if (ME.inBus || ME.sky) { if (WEAP.vm) WEAP.vm.visible = false; IN.firePress = false; return; }
    if (BR.buildOn) {
      if (WEAP.vm) WEAP.vm.visible = false;
      if (IN.firePress || (IN.fire && (BR.autoT = (BR.autoT || 0) - dt) <= 0)) { IN.firePress = false; BR.autoT = .22; brPlace(); }   // hold to keep building
      if (IN.reloadPress) { IN.reloadPress = false; BR.piece = (BR.piece + 1) % PIECES.length; brInvHUD(); }
      if (IN.aim && !BR.aimWas) { BR.bmat = BMATS[(BMATS.indexOf(BR.bmat) + 1) % 3]; brInvHUD(); }   // right-click: next material
      BR.aimWas = IN.aim;
      if (IN.swapPress) { BR.buildOn = false; brInvHUD(); } else return;
    }
    const mk = (WEAP.slots[WEAP.slot] || '').startsWith('mob_') ? WEAP.slots[WEAP.slot].slice(4) : null;
    if (mk) { if (IN.firePress) { const u0 = WEAP.util, n0 = WEAP.utilN, t0 = WEAP.utilT; WEAP.util = mk; WEAP.utilN = 1; WEAP.utilT = 0; useUtil(); const used = WEAP.utilN === 0; WEAP.util = u0; WEAP.utilN = n0; WEAP.utilT = t0;
        if (used) { BR.items['m_' + mk]--; if (mk === 'jpad') BR.padBoost = true; if (!(BR.items['m_' + mk] > 0)) { brSyncSlots(); setSlot(0); } else brInvHUD(); } }
      IN.firePress = false; IN.fire = false; IN.meleePress = false; }
    const hk = brHoldingHeal();
    if (hk) { if (IN.firePress || IN.fire) brStartHeal(hk); IN.firePress = false; IN.fire = false; IN.meleePress = false; }
    return _wt(dt);
  };
  // bots: hidden in the blimp, then glide to a town, then fight (and keep inside the storm)
  const _bt = botThink;
  botThink = function (e, dt) {
    if (!G.rules.br) return _bt(e, dt);
    if (e.inBus) { brBusPos(e.pos); return; }
    // bots far from you think less often (same total time, bigger steps): keeps 50 players smooth
    if (!e.sky) { const d2 = e.pos.distanceToSquared(camera.position), every = d2 > 500 * 500 ? 3 : d2 > 250 * 250 ? 2 : 1;
      if (every > 1) { e.thAcc = (e.thAcc || 0) + dt; if (((e.thN = (e.thN || 0) + 1) % every) !== 0) return; dt = Math.min(.1, e.thAcc); } e.thAcc = 0; }
    if (e.sky) { const d = new V3(e.sky.tx - e.pos.x, 0, e.sky.tz - e.pos.z), L = d.length(); brSkyMove(e, dt, L > 2 ? d.divideScalar(L) : d.set(0, 0, 0)); e.yaw = Math.atan2(-e.vel.x, -e.vel.z); return; }
    e.upT = (e.upT || 40) - dt; if (e.upT <= 0) { e.upT = rnd(35, 55); brBotUpgrade(e, 0); }
    // run from the storm
    const S = BR.storm;
    if (S) { const tx = S.shrinking || S.t < 12 ? S.nx : S.cx, tz = S.shrinking || S.t < 12 ? S.nz : S.cz, tr = S.shrinking || S.t < 12 ? S.nr : S.r;
      if (Math.hypot(e.pos.x - tx, e.pos.z - tz) > tr * .85 + 2 && !(e.bot.target && e.bot.vis)) { if (!e.bot.stormRun || e.bot.path == null || e.bot.pi >= e.bot.path.length) { const g = brStep(e, tx + rnd(-tr * .4, tr * .4), tz + rnd(-tr * .4, tr * .4)); e.bot.path = findPath(nearestNode(e.pos.x, e.pos.y, e.pos.z), g) || [g]; e.bot.pi = e.bot.path.length > 1 ? 1 : 0; e.bot.t = 12; e.bot.state = 'roam'; e.bot.stormRun = true; } }
      else e.bot.stormRun = false; }
    return _bt(e, dt);
  };
  const _bg = botGoal;
  botGoal = function (e) {
    if (!G.rules.br || !BR.storm) return _bg(e);
    const S = BR.storm, tr = Math.max(4, (S.shrinking ? S.nr : S.r) * .7), cx = S.shrinking ? S.nx : S.cx, cz = S.shrinking ? S.nz : S.cz;
    // wander around nearby, drifting toward the safe zone (short trips keep path-finding quick on the big island)
    const inZ = Math.hypot(e.pos.x - cx, e.pos.z - cz) < tr;
    return inZ ? brStep(e, e.pos.x + rnd(-70, 70), e.pos.z + rnd(-70, 70)) : brStep(e, cx + rnd(-tr, tr), cz + rnd(-tr, tr));
  };
  // bots in the blimp are hidden; gliding bots show a little glider
  const _ao = animOp;
  animOp = function (e, dt) {
    if (G.rules.br && e.av && e !== ME && e.pos.distanceToSquared(camera.position) > 360 * 360) { e.av.root.visible = false; return; }
    _ao(e, dt); if (!G.rules.br || !e.av) return;
    if (e.inBus) { e.av.root.visible = false; return; }
    if (!e.av.glider) { const g = new THREE.Mesh(new THREE.ConeGeometry(1.3, .5, 4, 1, true), new THREE.MeshStandardMaterial({ color:e.col || 0xff8a3d, side:THREE.DoubleSide })); g.rotation.y = Math.PI / 4; g.position.y = 3.1; e.av.root.add(g); e.av.glider = g; }
    e.av.glider.visible = !!(e.sky && e.sky.glide);
  };
  // harvesting: the axe gives wood when it hits the world
  const _ms = meleeSwing;
  meleeSwing = function (w, quick) {
    _ms(w, quick);
    if (!G.rules.br || G.rules.zb) return;
    const h = rayWorld(camera.position, aimDir(0), 2.6);
    if (h) {
      if (h.s && h.s.piece) { h.s.piece.hp -= 50; brHurtPiece(h.s.piece); if (h.s.piece.hp <= 0) brRemovePiece(h.s.piece); }
      else { const m = (h.s && h.s.harv) || 'wood'; BR.res[m] = Math.min(999, BR.res[m] + (m === 'wood' ? 6 : m === 'brick' ? 5 : 4)); burst(camera.position.clone().addScaledVector(aimDir(0), h.d), BMAT[m].c, 5, 3, .3); sfx('thump', .4); HUD.pop(BMAT[m].i + ' +' + (m === 'wood' ? 6 : m === 'brick' ? 5 : 4), ''); brInvHUD(); }
    }
  };
  // bullets break built pieces
  const _fs = fireShot;
  fireShot = function (owner, w, org, dir, mz, spread, power) {
    if (G.rules.br && BR.built.length && !w.proj) { const h = rayWorld(org, dir, 300); if (h && h.s && h.s.piece) { const p = h.s.piece; p.hp -= (w.body || 20) * (w.pellets ? 3 : 1); brHurtPiece(p); if (p.hp <= 0) brRemovePiece(p); } }
    return _fs(owner, w, org, dir, mz, spread, power);
  };
  const _ft = fxTick;
  fxTick = function (dt) {
    _ft(dt); if (!G.rules.br) return;
    const t = performance.now() / 1000;
    let near = null, nd = 2.2;
    for (const it of BR.nearLoot || BR.loot) {
      if (it.gone) continue;
      if (it.g) { const far = Math.hypot(it.x - ME.pos.x, it.z - ME.pos.z) > 45; it.g.visible = !far; }   // only nearby loot is drawn: a calmer screen
      if (it.core && it.g && it.g.visible) { it.core.rotation.y += dt * 1.5; it.core.position.y = (it.float ? 1.2 : .55) + Math.sin(t * 2 + it.x) * (it.float ? .15 : .08); }
      if (!ME.alive || ME.inBus || ME.sky) continue;
      const d = Math.hypot(it.x - ME.pos.x, it.z - ME.pos.z); if (d > nd || Math.abs(it.y - ME.pos.y) > 1.6) continue;
      // healing items and wood are picked up just by walking over them; guns too while you have a free slot
      if (d < 1.4 && (it.kind !== 'gun' || BR.inv.length < 5) && !(it.wait > performance.now())) { if (brGive(it)) { brRemoveLoot(it); break; } }
      if (it.kind === 'gun' || it.kind === 'heal' || it.kind === 'mob') { near = it; nd = d; }
    }
    BR.near = near;
    const pb = $('brPickB');
    pb.hidden = !near; if (near) pb.innerHTML = near.kind === 'mob' ? `✋ Swap for <b>${MOBS[near.id].i} ${MOBS[near.id].n}</b>${MOBILE ? '' : ' <small>(E)</small>'}` : near.kind === 'heal' ? `✋ Swap for <b>${HEALS[near.id].i} ${HEALS[near.id].n}</b>${MOBILE ? '' : ' <small>(E)</small>'}` : `✋ Swap for <b style="color:#${new THREE.Color(RAR[near.r].c).getHexString()}">${RAR[near.r].n} ${esc(WBY[near.id].n)}</b>${MOBILE ? '' : ' <small>(E)</small>'}`;
    // chests open when someone walks up to them (checked a few times a second)
    BR.chT = (BR.chT || 0) - dt;
    if (BR.chT <= 0) { BR.chT = .15; const ents = [...M.ents.values()].filter(e => e.alive && !e.inBus && !e.sky);
      for (const c of BR.chests) { if (c.open) continue; for (const e of ents) { if (Math.abs(c.x - e.pos.x) < 1.6 && Math.abs(c.z - e.pos.z) < 1.6 && Math.abs(c.y - e.pos.y) < 1.5) { brOpenChest(c, e); break; } } } }
    for (const c of BR.nearCh || []) { if (c.lid && !c.open) c.lid.rotation.z = Math.sin(t * 3 + c.x) * .02; else if (c.stash && c.g && c.g.userData.spin) { const s = c.g.userData.spin; s.rotation.y = t * 2.5; s.position.y = 1.05 + Math.sin(t * 3 + c.x) * .08; } }
    BR.stT = (BR.stT || 0) - dt; if (BR.stT <= 0) { BR.stT = .3; brStream(); brMapDraw(); }
    brHealTick(dt); brGhostTick(); brBuildAnim(dt);
    { const on = !!(ME.sky && ME.sky.glide); if (on && !BR.myGl) { const c = typeof SHOP !== 'undefined' ? GLIDER_HEX[SHOP.get('glider')] : 0xff8a3d; BR.myGl = new THREE.Mesh(new THREE.ConeGeometry(1.6, .6, 4, 1, true), new THREE.MeshStandardMaterial({ color:c, side:THREE.DoubleSide, roughness:.6 })); BR.myGl.rotation.y = Math.PI / 4; scene.add(BR.myGl); }
      if (BR.myGl) { BR.myGl.visible = on; if (on) BR.myGl.position.set(ME.pos.x, ME.pos.y + 3.6, ME.pos.z); if (!on && !ME.sky) { BR.myGl.removeFromParent(); BR.myGl = null; } } }
    // Tide Sprite: slow healing, then shield
    if (BR.sprite === 'water' && ME.alive) { if (ME.hp < 100) { ME.hp = Math.min(100, ME.hp + 2 * dt); BR.hpT = (BR.hpT || 0) + dt; if (BR.hpT > .5) { BR.hpT = 0; HUD.hp(); } } else if ((ME.shield || 0) < 50) { ME.shield = Math.min(50, (ME.shield || 0) + dt); BR.hpT = (BR.hpT || 0) + dt; if (BR.hpT > .5) { BR.hpT = 0; HUD.hp(); } } }
    if (IN.brPick) { IN.brPick = false; if (BR.near) { const it = BR.near; if (brSwapFor(it)) brRemoveLoot(it); } }
    if (IN.brHeal) { IN.brHeal = false; brUseHeal(); }
    if (IN.brBuild) { IN.brBuild = false; if (!G.rules.zb && ME.alive) { BR.buildOn = !BR.buildOn; if (!BR.buildOn && WEAP.vm) WEAP.vm.visible = true; brInvHUD(); } }
  };
  const _top = HUD.top;
  HUD.top = function () { if (!G.rules.br) return _top.call(this); brTopHUD(); $('hillI').hidden = true; };
  // (the minimap in fx.js draws the storm, towns and blimp path itself)
  // the result screen shows your placement
  const _em = endMatch;
  endMatch = function (win) {
    if (G.rules.br) for (const e of brAlive()) e.brPlace = 1;
    if (G.rules.br && M.myStats) { if (!BR.place) BR.place = win === 'me' ? 1 : brAlive().length; M.myStats.brPlace = BR.place; M.myStats.brN = BR.n; M.myStats.credits += Math.max(0, (BR.n - BR.place) * 25); }
    return _em(win);
  };
}
// keys: E pick up / swap, H heal, B build, F pickaxe, 1-5 gun slots, M map
addEventListener('keydown', e => {
  if (!G.rules || !G.rules.br || G.state !== 'play' || e.repeat) return;
  if (e.code === 'KeyE') IN.brPick = true;
  if (e.code === 'KeyH') IN.brHeal = true;
  if (e.code === 'KeyB') IN.brBuild = true;
  if (e.code === 'KeyT' && BR.buildOn) { BR.bmat = BMATS[(BMATS.indexOf(BR.bmat) + 1) % 3]; brInvHUD(); }
  if (e.code === 'KeyG' && !G.rules.zb && ME.alive) brEdit();
  const bp = { KeyQ:0, KeyZ:1, KeyC:2, KeyV:3 }[e.code];
  if (bp != null && !G.rules.zb && ME.alive) { IN.swapPress = false; IN.meleePress = false; BR.piece = bp; if (!BR.buildOn) { BR.buildOn = true; } brInvHUD(); }
  if (e.code === 'KeyM') brMapOpen($('brMap').hidden);
  // Fortnite keys: F = pickaxe, 1-5 = your five gun slots (switching also leaves build mode)
  const slot = e.code === 'KeyF' ? 0 : /^Digit[1-5]$/.test(e.code) ? +e.code[5] : -1;
  if (slot >= 0) { IN.meleePress = false; IN.utilPress = false; if (slot < WEAP.slots.length) IN.swapPress = 'Digit' + (slot + 1); else IN.swapPress = false; if (BR.buildOn) { BR.buildOn = false; brInvHUD(); } }
  if (e.code === 'Digit6') IN.swapPress = false;
});
// mouse wheel flips through your slots in Battle Royale
addEventListener('wheel', e => {
  if (!G.rules || !G.rules.br || G.state !== 'play' || !IN.locked || BR.buildOn) return;
  IN.zoomPress = false; const n = WEAP.slots.length; if (n < 2) return;
  BR.whT = BR.whT || 0; if (performance.now() - BR.whT < 90) return; BR.whT = performance.now();
  IN.swapPress = 'Digit' + (((WEAP.slot + (e.deltaY > 0 ? 1 : -1)) % n + n) % n + 1);
}, { passive:true });
{ const _ss = setSlot; setSlot = function (i) { _ss(i); if (G.rules && G.rules.br) brInvHUD(); }; }
document.addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('[data-bri],#brHealB,#brBuildB,#brPickB,#brMapB,#brMap,#brMatB,#brEditB'); if (!b || !G.rules || !G.rules.br) return;
  e.preventDefault(); e.stopPropagation();
  if (b.dataset.bri != null) { BR.buildOn = false; setSlot(+b.dataset.bri); brInvHUD(); }
  else if (b.id === 'brHealB') IN.brHeal = true;
  else if (b.id === 'brBuildB') { if (BR.buildOn) { BR.piece = (BR.piece + 1) % PIECES.length; if (BR.piece === 0) BR.buildOn = false; brInvHUD(); } else IN.brBuild = true; }
  else if (b.id === 'brPickB') IN.brPick = true;
  else if (b.id === 'brMapB') brMapOpen($('brMap').hidden);
  else if (b.id === 'brMatB') { BR.bmat = BMATS[(BMATS.indexOf(BR.bmat) + 1) % 3]; brInvHUD(); }
  else if (b.id === 'brEditB') brEdit();
  else if (b.id === 'brMap') brMapOpen(false);
}, true);

/* ---------- online: everyone sees the same builds (they used to only exist for the person who built them) ---------- */
{
  const key = P => [P.type, +P.x0.toFixed(2), +P.z0.toFixed(2), +(P.y0 || 0).toFixed(2), +(P.x1 - P.x0).toFixed(2)].join(',');
  const pack = P => { const o = {}; for (const k of ['type', 'x0', 'x1', 'y0', 'y1', 'z0', 'z1', 'axis', 'h0', 'h1', 'edit']) if (P[k] != null) o[k] = P[k]; return o; };
  let inNet = false;
  const _sp = brSpawnPiece;
  brSpawnPiece = function (P, bm, hpK) {
    const piece = _sp.apply(this, arguments);
    if (!inNet && NET.role !== 'off') try { NET.send({ t:'bp', P:pack(P), bm, k:hpK || 1 }); } catch (e) {}
    return piece;
  };
  const _rp = brRemovePiece;
  brRemovePiece = function (p, quiet) {
    const r = _rp.apply(this, arguments);
    if (!inNet && NET.role !== 'off' && p && p.P) try { NET.send({ t:'bx', key:key(p.P) }); } catch (e) {}
    return r;
  };
  NETX.bp = (m, from) => {
    if (!m || !m.P || !G.rules.br || !BMAT[m.bm]) return;
    const P = Object.assign({}, m.P); for (const k of ['x0', 'x1', 'y0', 'y1', 'z0', 'z1', 'h0', 'h1']) if (P[k] != null && !isFinite(+P[k])) return;
    const kk = key(P);
    if (!BR.built.some(b => key(b.P) === kk)) { inNet = true; try { brSpawnPiece(P, m.bm, clamp(+m.k || 1, .5, 2)); } catch (e) {} inNet = false; }
    if (from != null) NET.bcast(m, from);
  };
  NETX.bx = (m, from) => {
    const p = BR.built.find(b => key(b.P) === m.key);
    if (p) { inNet = true; try { brRemovePiece(p); } catch (e) {} inNet = false; }
    if (from != null) NET.bcast(m, from);
  };
}
