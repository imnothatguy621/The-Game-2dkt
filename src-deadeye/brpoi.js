/* ================= 40 more named places on the Battle Royale island (about 100 in all) =================
   Big landmarks (castle, stadium, factory, mansion, lighthouse, motel, gas station, junkyard, radio station,
   market, school, fire station) built from blocks, walk-in houses and the city kits. Every one has
   walk-in rooms, loot, chests and searchable furniture. Placed in the empty countryside between the towns. */
const POI2_NAMES = ['Castle Crag', 'Thunder Stadium', 'Gearworks Factory', 'Hillcrest Mansion', 'Beacon Point', 'Sleepy Motel', 'Fuel Stop', 'Rusty Junkyard',
  'Signal Hill', 'Market Row', 'Oak School', 'Station 9', 'King\'s Keep', 'Arena Park', 'Steelyard', 'Golden Manor', 'Gull Lighthouse', 'Roadside Inn',
  'Pump & Go', 'Scrapper\'s Pit', 'Radio Ridge', 'Bazaar Lane', 'Maple Academy', 'Engine House', 'Stone Bastion', 'Victory Field', 'Cog Mill', 'Palm Villa',
  'North Light', 'Starlite Motel', 'Gas Gulch', 'Wreck Yard', 'Tower Hill', 'Corner Market', 'Pine High', 'Fire Hall', 'Old Citadel', 'Champion Bowl', 'Smelter', 'Lakeview Estate'];
const POI2_TYPES = ['castle', 'stadium', 'factory', 'mansion', 'lighthouse', 'motel', 'gas', 'junkyard', 'radio', 'market', 'school', 'fire'];
function brPoiMore(R, rr, H) {
  let made = 0, tries = 0;
  while (made < 40 && tries++ < 3000) {
    const x = rr(-H + 90, H - 90), z = rr(-H + 90, H - 90);
    if (BR.pois.some(p => Math.hypot(p.x - x, p.z - z) < (p.big ? 170 : 130))) continue;
    if ((typeof brRiverD === 'function' ? brRiverD(x, z) : 1e9) < 70) continue;
    if (!brFree(x - 30, x + 30, z - 30, z + 30)) continue;
    const type = POI2_TYPES[made % POI2_TYPES.length];
    try { brPoi2(type, x, z, R, rr); } catch (e) { console.warn('poi', type, e); }
    BR.pois.push({ n:POI2_NAMES[made % POI2_NAMES.length], x, z, big:false, lm:type, r:0 }); made++;
  }
}
function brPoi2(type, x, z, R, rr) {
  const loot = (dx, dz, y) => BR.spots.push({ x:x + dx, y:y || 0, z:z + dz }), chest = (dx, dz, y) => BR.chestSpots.push({ x:x + dx, y:y || 0, z:z + dz });
  const stone = mt(0xa9a59b, .95), dark = mt(0x55585e, .8), wood = mt(0x9a6a3a, .9), white = mt(0xf2efe8, .85), red = mt(0xc8463c, .8), steel = mt(0xb8c0c8, .6, .4), glass = mt(0x9fc4d8, .2, .2);
  const ground = (r, kind) => { const pl = new THREE.Mesh(uvTile(new THREE.CircleGeometry(r, 36), r / 2), brMat(kind || 'dirt')); pl.rotation.x = -Math.PI / 2; pl.position.set(x, .026, z); pl.receiveShadow = SET.shadows; ARENA.add(pl); };
  const house = (dx, dz, w, d, side, col, roof, ramp) => { const s = brHouse(x + dx, z + dz, w, d, side, mt(col, .85), mt(roof, .8), ramp); BR.spots.push(s[1], s[2]); BR.chestSpots.push(s[0]); };
  const crate = (dx, dz, k) => { const cx = x + dx, cz = z + dz; if (brDoorClear(cx - 1, cx + 1, cz - 1, cz + 1)) prop(k ? 'k-barrel' : 'k-box-large', cx, 0, cz, 1.2, R() * 6, .9); };
  // a hollow hall: four walls with a doorway in the middle of each, a roof you can stand on
  const hall = (cx, cz, w, d, h, m, roofM) => {
    const T = .4, X0 = cx - w / 2, X1 = cx + w / 2, Z0 = cz - d / 2, Z1 = cz + d / 2, g = 1.6;
    bx(X0, cx - g, 0, h, Z0, Z0 + T, m); bx(cx + g, X1, 0, h, Z0, Z0 + T, m); bx(cx - g, cx + g, 3, h, Z0, Z0 + T, m);
    bx(X0, cx - g, 0, h, Z1 - T, Z1, m); bx(cx + g, X1, 0, h, Z1 - T, Z1, m); bx(cx - g, cx + g, 3, h, Z1 - T, Z1, m);
    bx(X0, X0 + T, 0, h, Z0, cz - g, m); bx(X0, X0 + T, 0, h, cz + g, Z1, m); bx(X0, X0 + T, 3, h, cz - g, cz + g, m);
    bx(X1 - T, X1, 0, h, Z0, cz - g, m); bx(X1 - T, X1, 0, h, cz + g, Z1, m); bx(X1 - T, X1, 3, h, cz - g, cz + g, m);
    slab(X0, X1, Z0, Z1, h + .3, roofM || m, .3);
    const fl = new THREE.Mesh(uvTile(new THREE.PlaneGeometry(w - 1, d - 1), w / 3, d / 3), brMat('stone')); fl.rotation.x = -Math.PI / 2; fl.position.set(cx, .05, cz); fl.receiveShadow = SET.shadows; ARENA.add(fl);
    (BR.doorZones = BR.doorZones || []).push([cx - 2, cx + 2, Z0 - 4, Z0 + 1], [cx - 2, cx + 2, Z1 - 1, Z1 + 4], [X0 - 4, X0 + 1, cz - 2, cz + 2], [X1 - 1, X1 + 4, cz - 2, cz + 2]);
  };
  if (type === 'castle') {
    ground(30, 'stone');
    const r = 22, T = 1.4, h = 6;   // curtain walls with a gate on the south side, corner towers you can climb
    bx(x - r, x - 3, 0, h, z + r - T, z + r, stone); bx(x + 3, x + r, 0, h, z + r - T, z + r, stone); bx(x - 3, x + 3, 4, h, z + r - T, z + r, stone);
    bx(x - r, x + r, 0, h, z - r, z - r + T, stone); bx(x - r, x - r + T, 0, h, z - r, z + r, stone); bx(x + r - T, x + r, 0, h, z - r, z + r, stone);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { bc(x + sx * r, z + sz * r, 6, 6, 0, 9, stone); chest(sx * r, sz * r, 9); }
    rp(x - r + T, x - r + 12, z - 4, z - 1.5, 'x', h, 0, wood, .3);   // ramp up onto the wall walk
    slab(x - r, x + r, z - r, z - r + 3, h + .3, stone, .3); slab(x - r, x - r + 3, z - r, z + r, h + .3, stone, .3);
    // the keep: a big hall in the middle with a second floor ramp
    hall(x, z - 4, 16, 12, 7, stone, dark); rp(x - 6, x + 3, z - 8.5, z - 6.5, 'x', 0, 3.6, wood, .25); slab(x + 3, x + 7.6, z - 9.6, z - 5, 3.6, wood, .25);
    chest(5, -7, 3.6); loot(0, -4); loot(-5, -1); loot(5, 0); loot(-14, 12); loot(14, 12); loot(0, 16); chest(0, 6);
    for (let k = 0; k < 6; k++) crate(rr(-15, 15), rr(8, 15), k % 2);
  } else if (type === 'stadium') {
    ground(42, 'dirt');
    const W = 34, D = 22;   // stepped stands round a grass pitch, tunnels in the middle of each long side
    const pitch = new THREE.Mesh(uvTile(new THREE.PlaneGeometry(W * 2 - 10, D * 2 - 10), 8, 5), brMat('grass')); pitch.rotation.x = -Math.PI / 2; pitch.position.set(x, .04, z); ARENA.add(pitch);
    for (let s = 0; s < 4; s++) { const o = s * 1.6, y = s * 1.2, c = s % 2 ? white : red;
      bx(x - W - o, x - 3, y, y + 1.2, z - D - o - 1.6, z - D - o, c); bx(x + 3, x + W + o, y, y + 1.2, z - D - o - 1.6, z - D - o, c);
      bx(x - W - o, x - 3, y, y + 1.2, z + D + o, z + D + o + 1.6, c); bx(x + 3, x + W + o, y, y + 1.2, z + D + o, z + D + o + 1.6, c);
      bx(x - W - o - 1.6, x - W - o, y, y + 1.2, z - D, z + D, c); bx(x + W + o, x + W + o + 1.6, y, y + 1.2, z - D, z + D, c); }
    for (const sx of [-1, 1]) { bc(x + sx * (W - 6), z, .3, 6, 0, 2.4, white); bc(x + sx * (W - 6), z, 1, 1, 2.4, .2, white); }   // goals
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { bc(x + sx * (W + 8), z + sz * (D + 8), .8, .8, 0, 16, steel); bc(x + sx * (W + 8), z + sz * (D + 8), 3, 1, 16, 1.5, white); }   // floodlights
    house(-W - 14, 0, 8, 8, 3, 0xe6f2ff, 0x4f86c8, true); house(W + 14, 0, 8, 8, 2, 0xe6f2ff, 0x4f86c8, true);   // ticket offices / changing rooms
    chest(0, 0); chest(-W + 4, 0); chest(W - 4, 0); chest(0, -D - 4, 4.8); chest(0, D + 4, 4.8);
    loot(-10, 5); loot(10, -5); loot(0, 10); loot(-20, -8); loot(20, 8); loot(-12, -D - 3, 3.6); loot(12, D + 3, 3.6);
  } else if (type === 'factory') {
    ground(34, 'stone');
    hall(x, z, 30, 20, 9, mt(0x8e8a84, .9), dark);
    for (const k of [-8, 0, 8]) { bc(x + k, z - 3, 4, 3, 0, 2.2, steel); loot(k, 1); }   // machines
    rp(x - 13, x - 4, z + 7, z + 9, 'x', 0, 4.5, steel, .25); slab(x - 4, x + 13, z + 6, z + 9.4, 4.5, steel, .25);   // catwalk
    chest(8, 8, 4.5); loot(0, 7.5, 4.5); chest(-10, -6); chest(11, -7);
    for (const [cx, cz] of [[17, -14], [21, -14]]) bc(x + cx, z + cz, 2.6, 2.6, 0, 22, mt(0x7a4a3a, .9));   // chimneys
    for (let k = 0; k < 8; k++) crate(rr(-26, 26), rr(14, 22), k % 3 === 0);
    house(-24, -14, 8, 7, 0, 0xf3e8ff, 0x55585e, false);
    for (const [px, pz] of [[22, 16], [26, 16], [-26, 18]]) BR.vehSpots.push([x + px, z + pz, 0, 'p4']);
  } else if (type === 'mansion') {
    ground(34, 'stone');
    house(0, -4, 14, 11, 0, 0xfff1dc, 0x4a4a4a, true); house(-12, -4, 8, 8, 3, 0xfff1dc, 0x4a4a4a, false); house(12, -4, 8, 8, 2, 0xfff1dc, 0x4a4a4a, false);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), new THREE.MeshStandardMaterial({ color:0x39b6e8, roughness:.1, metalness:.1 })); pool.rotation.x = -Math.PI / 2; pool.position.set(x, .06, z + 12); ARENA.add(pool);
    bx(x - 5.4, x + 5.4, 0, .4, z + 9.1, z + 9.5, white); bx(x - 5.4, x + 5.4, 0, .4, z + 14.5, z + 14.9, white);
    for (let k = -4; k <= 4; k++) { if (Math.abs(k) < 1) continue; prop('n-plant_bush', x + k * 3.5, 0, z + 20, 1.6, R() * 6, .5); }
    BR.vehSpots.push([x - 16, z + 14, 0, 'p2'], [x + 16, z + 14, 0, 'sports']);
    chest(0, 12); loot(-6, 12); loot(6, 12); loot(-14, 10); loot(14, 10);
  } else if (type === 'lighthouse') {
    ground(20, 'stone');
    const t = mt(0xf4f1ea, .8);
    for (let k = 0; k < 6; k++) { const y = k * 3, w = 5 - k * .35; bc(x, z, w, w, y, 3, k % 2 ? red : t); }
    bc(x, z, 3.8, 3.8, 18, 2.4, glass); bc(x, z, 4.6, 4.6, 20.4, .5, red);
    // a winding ramp up the outside
    for (let k = 0; k < 6; k++) { const y0 = k * 3, y1 = y0 + 3, a = k % 4, r = 4.2;
      if (a === 0) rp(x - r, x + r, z + r - 1.2, z + r, 'x', y0, y1, wood, .2); else if (a === 1) rp(x + r - 1.2, x + r, z - r, z + r, 'z', y1, y0, wood, .2);
      else if (a === 2) rp(x - r, x + r, z - r, z - r + 1.2, 'x', y1, y0, wood, .2); else rp(x - r, x - r + 1.2, z - r, z + r, 'z', y0, y1, wood, .2); }
    slab(x - 3, x + 3, z - 3, z + 3, 18.2, wood, .3); chest(0, 0, 18.2);
    house(10, 6, 7, 6, 2, 0xffffff, 0xc8463c, false); loot(-7, -6); loot(7, -6);
  } else if (type === 'motel') {
    ground(30, 'dirt');
    for (let k = 0; k < 5; k++) house(-18 + k * 9, -6, 7.5, 7, 0, [0xffe6e0, 0xe6f2ff, 0xfff6d0][k % 3], 0x5fae58, k === 2);
    bc(x + 22, z + 8, .5, .5, 0, 6, steel); bc(x + 22, z + 8, 4, .4, 6, 2, red);   // sign
    for (let k = 0; k < 4; k++) BR.vehSpots.push([x - 14 + k * 8, z + 6, Math.PI / 2, 'p' + (k % 5)]);
    loot(0, 4); loot(-10, 4); loot(10, 4); chest(0, 10);
  } else if (type === 'gas') {
    ground(24, 'stone');
    for (const k of [-5, 5]) for (const j of [-3, 3]) bc(x + k, z + j, .5, .5, 0, 4.2, steel);
    slab(x - 8, x + 8, z - 5, z + 5, 4.6, red, .4);   // canopy you can stand on
    for (const k of [-5, 5]) bc(x + k, z, 1, .6, 0, 1.6, white);   // pumps
    if (ASSETS.city) kitBuild(SHOPS[Math.floor(R() * SHOPS.length)], x, z - 13, 9, 0); else house(0, -13, 8, 7, 1, 0xffffff, 0xc8463c, false);
    BR.vehSpots.push([x - 2, z + 2, Math.PI / 2, 'p' + Math.floor(R() * 5)], [x + 12, z + 8, 0, 'p1']);
    chest(0, 0, 4.6); loot(-6, 7); loot(6, 7); loot(10, -10);
    for (let k = 0; k < 4; k++) crate(rr(10, 16), rr(-6, 6), k % 2);
  } else if (type === 'junkyard') {
    ground(30, 'dirt');
    for (let k = 0; k < 22; k++) { const a = k / 22 * 6.283, cx = x + Math.cos(a) * 24, cz = z + Math.sin(a) * 24; if (k % 11 === 0) continue; prop('k-fence-fortified', cx, 0, cz, 2.2, -a, .9); }
    for (let k = 0; k < 10; k++) { const cx = x + rr(-16, 16), cz = z + rr(-16, 16), q = Math.floor(R() * 5); if (brFree(cx - 2.5, cx + 2.5, cz - 2.5, cz + 2.5)) prop(xCar(q), cx, 0, cz, 0, R() * 6, .9, xCarS(q)); }   // wrecks: these ones don't drive
    for (let k = 0; k < 4; k++) { const cx = x + rr(-12, 12), cz = z + rr(-12, 12); bc(cx, cz, 5, 2.5, 0, 2.6, mt([0xc8463c, 0x2f7cff, 0x3ddc84, 0xffc83d][k], .8)); bc(cx, cz, 5, 2.5, 2.6, 2.6, mt([0x2f7cff, 0xffc83d, 0xc8463c, 0x3ddc84][k], .8)); loot(cx - x, cz - z + 2.2); }   // stacked containers
    house(0, 0, 7, 6, 1, 0xd9d2c4, 0x55585e, true); chest(10, 10); chest(-10, -12); loot(-14, 8); loot(14, -6);
  } else if (type === 'radio') {
    ground(22, 'dirt');
    for (let k = 0; k < 10; k++) bc(x, z, 1.6 - k * .1, 1.6 - k * .1, k * 3, 3, k % 2 ? red : white);
    bc(x, z, .3, .3, 30, 4, steel);
    hall(x + 12, z, 10, 8, 4, mt(0xd8d4cc, .9), dark); chest(12, 0); loot(10, 2); loot(14, -2);
    rp(x - 14, x - 4, z - 1, z + 1, 'x', 0, 4, wood, .25); slab(x - 4, x + 4, z - 4, z + 4, 4, wood, .3); chest(0, 3, 4); loot(-8, 8); loot(-8, -8);
  } else if (type === 'market') {
    ground(30, 'stone');
    for (let k = 0; k < 6; k++) { const cx = x - 15 + k * 6, cz = z + (k % 2 ? 4 : -4);   // stalls with striped tops
      for (const [dx, dz] of [[-2, -1.5], [2, -1.5], [-2, 1.5], [2, 1.5]]) bc(cx + dx, cz + dz, .2, .2, 0, 2.6, wood);
      bc(cx, cz, 4.6, 3.6, 2.6, .25, k % 2 ? red : mt(0x2f7cff, .8)); bc(cx, cz, 3.6, 1, 0, 1, wood); loot(cx - x, cz - z + (k % 2 ? -2.5 : 2.5)); }
    if (ASSETS.city) { kitBuild(SHOPS[Math.floor(R() * SHOPS.length)], x - 10, z - 16, 9, 0); kitBuild(SHOPS[Math.floor(R() * SHOPS.length)], x + 10, z - 16, 9, 0); }
    chest(0, 0); chest(-18, 10); chest(18, 10);
  } else if (type === 'school') {
    ground(34, 'stone');
    hall(x - 8, z - 6, 22, 12, 4, mt(0xd8a070, .9), mt(0x6a6e74, .85)); hall(x + 12, z - 6, 12, 12, 4, mt(0xd8a070, .9), mt(0x6a6e74, .85));
    rp(x - 19, x - 12, z + 1, z + 3, 'x', 0, 4.3, steel, .25);   // up to the roof
    for (const k of [-14, -8, -2]) { bc(x + k, z - 8, 2.4, 1, 0, .8, wood); loot(k, -6); }   // desks
    const court = new THREE.Mesh(new THREE.PlaneGeometry(20, 12), mt(0xb86a48, .9)); court.rotation.x = -Math.PI / 2; court.position.set(x, .05, z + 14); ARENA.add(court);
    for (const sx of [-1, 1]) bc(x + sx * 9, z + 14, .3, .3, 0, 3, steel);
    chest(-8, -4); chest(12, -6); chest(0, 14); loot(0, 0, 4.3); loot(-5, 12); loot(5, 16);
  } else if (type === 'fire') {
    ground(26, 'stone');
    hall(x, z - 4, 18, 12, 5, red, dark);
    BR.vehSpots.push([x - 3, z - 4, 0, 'p4'], [x + 4, z - 4, 0, 'p3']);
    bc(x + 13, z - 8, 3, 3, 0, 12, red); rp(x + 14.5, x + 24, z - 9, z - 7, 'x', 12, 0, steel, .25); chest(13, -8, 12);   // drill tower
    house(-14, 8, 7, 6, 1, 0xfff1dc, 0xc8463c, false); chest(0, 6); loot(-4, -2); loot(4, -6); loot(10, 6);
  }
  sp(x + 3, 0, z + 3);
}
