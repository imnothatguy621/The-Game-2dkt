/* ================= going inside buildings: walk up to the front of any building and press E (✋ on iPad).
   Inside is a room (apartment, shop or office, picked by the building) with furniture and something to find.
   The rooms are built once far outside the city; going in moves you there, the door brings you back. ================= */
const INT = { blds:[], rooms:[], inside:null, built:false, looted:new Set() };
const INT_ORG = { x:0, z:0, ok:false };
// somewhere empty inside the map (the game keeps you inside its edges): no buildings, flat ground
function intFindSpot() {
  if (INT_ORG.ok) return; const L = WORLD.half - 120;
  for (let tries = 0; tries < 400; tries++) { const x = (Math.random() * 2 - 1) * L, z = (Math.random() * 2 - 1) * L;
    if (x > WORLD.seaX - 250) continue; let clear = true; const f0 = floorY(x, z);
    for (const b of COL.boxes) if (b.x1 > x - 140 && b.x0 < x + 140 && b.z1 > z - 30 && b.z0 < z + 30) { clear = false; break; }
    if (!clear) continue; let flat = true; for (let dx = -130; dx <= 130; dx += 26) for (const dz of [-20, 0, 20]) if (Math.abs(floorY(x + dx, z + dz) - f0) > .6) flat = false;
    if (!flat) continue; INT_ORG.x = x; INT_ORG.z = z; INT_ORG.y = f0; INT_ORG.ok = true; return; }
}
{
  const _fy = floorY;
  floorY = function (x, z) { if (INT_ORG.ok && INT.built && Math.abs(z - INT_ORG.z) < 8 && Math.abs(x - INT_ORG.x) < 120) return INT_ORG.y; return _fy(x, z); };
}
function intBox(g, mat, w, h, d, x, y, z, solid) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m);
  if (solid) colAdd(x - w / 2, x + w / 2, z - d / 2, z + d / 2, INT_ORG.y + y + h, 'int');
  return m;
}
function intBuild() {
  if (INT.built) return; intFindSpot(); if (!INT_ORG.ok) return; INT.built = true;
  const M = (c, map, rep) => new THREE.MeshStandardMaterial({ color:c, roughness:.85, map:map ? ptex(map, rep || 1) : null });
  const wallM = M(0xe8dccb, 'plaster', 2), floorM = M(0xa0724a, 'planks', 3), tileM = M(0xd8d8d8, 'tiles', 4), ceilM = M(0xf2efe8);
  const wood = M(0x6b4a2e, 'planks', 1), fabric = M(0x3a5a8a), fabric2 = M(0x8a3a4a), metal = new THREE.MeshStandardMaterial({ color:0x9aa3ad, roughness:.35, metalness:.6 }), black = M(0x16181c), white = M(0xf4f4f4), green = M(0x2f7a3a);
  const kinds = ['flat', 'shop', 'office'];
  kinds.forEach((kind, i) => {
    const ox = INT_ORG.x + (i - 1) * 40, oz = INT_ORG.z, W = 16, D = 12, H = 3.6, g = new THREE.Group(); g.position.y = INT_ORG.y; scene.add(g);
    // floor, ceiling, four walls (a gap in the front wall for the door)
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), kind === 'shop' ? tileM : kind === 'office' ? M(0x55606e, 'concrete', 3) : floorM); fl.rotation.x = -Math.PI / 2; fl.position.set(ox, .01, oz); fl.receiveShadow = true; g.add(fl);
    const ce = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilM); ce.rotation.x = Math.PI / 2; ce.position.set(ox, H, oz); g.add(ce);
    intBox(g, wallM, W, H, .3, ox, 0, oz - D / 2, true);                       // back
    intBox(g, wallM, .3, H, D, ox - W / 2, 0, oz, true); intBox(g, wallM, .3, H, D, ox + W / 2, 0, oz, true);
    intBox(g, wallM, W / 2 - 1, H, .3, ox - W / 4 - .5, 0, oz + D / 2, true); intBox(g, wallM, W / 2 - 1, H, .3, ox + W / 4 + .5, 0, oz + D / 2, true);
    intBox(g, wallM, 2, H - 2.4, .3, ox, 2.4, oz + D / 2, false);
    // the way out: a glowing door frame
    const door = intBox(g, new THREE.MeshStandardMaterial({ color:0x2a1a10, emissive:0x3a2a10 }), 2, 2.4, .1, ox, 0, oz + D / 2 + .25, false);
    colAdd(ox - 1, ox + 1, oz + D / 2 + .2, oz + D / 2 + .6, INT_ORG.y + 3, 'int');
    // lights
    for (const lx of [-W / 4, W / 4]) { const L = new THREE.PointLight(0xffe2b8, 1.1, 14, 1.6); L.position.set(ox + lx, H - .3, oz); g.add(L); intBox(g, new THREE.MeshBasicMaterial({ color:0xfff3d6 }), .9, .06, .9, ox + lx, H - .07, oz, false); }
    // furniture
    if (kind === 'flat') {
      intBox(g, fabric, 3.2, .8, 1, ox - 4, 0, oz - D / 2 + 1.2, true); intBox(g, fabric, 3.2, .9, .3, ox - 4, .4, oz - D / 2 + .75, false);   // sofa
      intBox(g, wood, 1.6, .45, .9, ox - 4, 0, oz - 2.6, true);                                                                             // coffee table
      intBox(g, black, 2.2, 1.2, .1, ox - 4, 1.1, oz + 1.2, false); intBox(g, wood, 2.4, .6, .5, ox - 4, 0, oz + 1.4, true);                 // TV + stand
      intBox(g, white, 2.2, .5, 3, ox + 5, 0, oz - D / 2 + 2, true); intBox(g, fabric2, 2.2, .2, 2.4, ox + 5, .5, oz - D / 2 + 2.3, false);  // bed
      intBox(g, wood, 3.4, .95, .7, ox + 4.5, 0, oz + D / 2 - 1.2, true);                                                                   // kitchen counter
      intBox(g, green, .5, 1.3, .5, ox - 7, 0, oz + D / 2 - 1, true);                                                                      // plant
    } else if (kind === 'shop') {
      for (const sx of [-5, -1.5, 2]) { intBox(g, metal, 2.6, 1.8, .6, ox + sx, 0, oz - 1, true);                                           // shelves full of stuff
        for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) intBox(g, M([0xff5a3d, 0x3ddc84, 0x4ea1ff, 0xffd23f][(r + c) % 4]), .45, .35, .35, ox + sx - .9 + c * .6, .3 + r * .55, oz - 1, false); }
      intBox(g, wood, 3, 1, .8, ox + 5, 0, oz + 2.5, true); intBox(g, black, .5, .4, .4, ox + 5.6, 1, oz + 2.5, false);                    // till
      intBox(g, white, 1.4, 2, .9, ox - 6.8, 0, oz - D / 2 + .8, true);                                                                    // fridge
    } else {
      for (const dx of [-5, 0, 5]) for (const dz of [-2.5, 1.5]) { intBox(g, wood, 1.8, .75, .9, ox + dx, 0, oz + dz, true); intBox(g, black, .7, .45, .05, ox + dx, .75, oz + dz - .2, false); intBox(g, fabric, .55, .5, .55, ox + dx, 0, oz + dz + .8, false); }
      intBox(g, metal, 1, 1.9, .6, ox + 7.2, 0, oz - D / 2 + .7, true); intBox(g, green, .5, 1.3, .5, ox - 7.2, 0, oz - D / 2 + .8, true);
    }
    INT.rooms.push({ kind, ox, oz, W, D, door:{ x:ox, z:oz + D / 2 - 1.2 }, g });
  });
}
function intLootMesh(R) {
  if (R.loot) { R.loot.removeFromParent(); R.loot = null; }
  const m = new THREE.Mesh(new THREE.BoxGeometry(.5, .3, .35), new THREE.MeshStandardMaterial({ color:0x3ddc84, emissive:0x1a6a3a }));
  const spots = R.kind === 'flat' ? [[-4, -2.6, .5], [5, -4, .75], [4.5, 4.8, 1]] : R.kind === 'shop' ? [[5, 2.5, 1.05], [-6.8, -5, .1]] : [[-5, -2.5, .8], [5, 1.5, .8], [7.2, -5.3, 1.95]];
  const s = spots[(Math.random() * spots.length) | 0]; m.position.set(R.ox + s[0], INT_ORG.y + s[2] + .15, R.oz + s[1]); scene.add(m); R.loot = m;
}
function intEnter(b, idx) {
  intBuild(); if (!INT.built) { toast('Can\'t go in here right now'); return; }
  const R = INT.rooms[idx % INT.rooms.length];
  INT.inside = { R, back:{ x:b.ox, z:b.oz, yaw:b.face }, idx };
  HERO.pos.set(R.door.x, INT_ORG.y, R.door.z - 4.5); HERO.yaw = Math.PI; HERO.vel && HERO.vel.set(0, 0, 0); CAM.yaw = 0;
  if (!INT.looted.has(idx)) intLootMesh(R); else if (R.loot) { R.loot.removeFromParent(); R.loot = null; }
  toast(R.kind === 'flat' ? '🏠 You went inside an apartment' : R.kind === 'shop' ? '🛒 You went inside a shop' : '🏢 You went inside an office');
}
function intLeave() {
  const I = INT.inside; if (!I) return; INT.inside = null;
  HERO.pos.set(I.back.x, floorY(I.back.x, I.back.z), I.back.z); HERO.yaw = I.back.yaw; CAM.yaw = I.back.yaw + Math.PI;
  if (I.R.loot) { I.R.loot.removeFromParent(); I.R.loot = null; }
}
function intTick() {
  const h = HERO; if (G.state !== 'play' || !h.c || h.dead) return;
  if (INT.inside) {
    const I = INT.inside, R = I.R;
    if (R.loot) { R.loot.rotation.y += .05; if (Math.hypot(h.pos.x - R.loot.position.x, h.pos.z - R.loot.position.z) < 1.3) {
      const got = Math.round(rnd(60, 400)); h.cash = (h.cash || 0) + got; INT.looted.add(I.idx); R.loot.removeFromParent(); R.loot = null; toast('💵 Found $' + got + ' (stash it at your garage)'); if (typeof sfx === 'function') try { sfx('cash'); } catch (e) {} } }
    if (Math.hypot(h.pos.x - R.door.x, h.pos.z - R.door.z) < 1.8) { showPrompt('🚪 Go back outside' + (TOUCH ? '' : ' (E)'), 'int'); if (pressed('KeyE')) { hidePrompt('int'); intLeave(); } }
    else hidePrompt('int');
    if (h.car || Math.abs(h.pos.z - INT_ORG.z) > 30) INT.inside = null;   // somehow left (respawn, mission teleport)
    return;
  }
  if (h.car || (typeof PROMPT !== 'undefined' && PROMPT.who && PROMPT.who !== 'int' && !$('prompt').hidden)) { hidePrompt('int'); return; }
  // standing right against the wall of a building (any side): you can go in
  if (performance.now() - (INT.scanT || 0) > 200) { INT.scanT = performance.now(); INT.near = null;
    for (let i = 0; i < COL.boxes.length; i++) { const b = COL.boxes[i]; if (b.tag !== 'bld' || b.y1 < 6 || h.pos.y > 1.5) continue;
      const cx = clamp(h.pos.x, b.x0, b.x1), cz = clamp(h.pos.z, b.z0, b.z1), d = Math.hypot(h.pos.x - cx, h.pos.z - cz); if (d > 1.4) continue;
      const nx = h.pos.x - cx, nz = h.pos.z - cz, L = Math.hypot(nx, nz) || 1;   // the outside spot to come back to
      INT.near = { i, ox:cx + nx / L * 1.6, oz:cz + nz / L * 1.6, face:Math.atan2(nx, nz) }; break; } }
  const best = INT.near, bi = best ? best.i : -1;
  if (best) { showPrompt('🚪 Go inside' + (TOUCH ? ' (tap ✋)' : ' (E)'), 'int'); if (pressed('KeyE')) { hidePrompt('int'); intEnter(best, bi); } }
  else hidePrompt('int');
}
{ const _ht = hudTick; hudTick = function (dt) { const r = _ht.apply(this, arguments); try { intTick(); } catch (e) {} return r; }; }
// inside, the camera stays within the room's walls
{ const _ct = camTick; camTick = function (dt) { const r = _ct.apply(this, arguments);
  const I = INT.inside; if (I) { const R = I.R, p = camera.position, y0 = INT_ORG.y;
    const cx = clamp(p.x, R.ox - R.W / 2 + .4, R.ox + R.W / 2 - .4), cz = clamp(p.z, R.oz - R.D / 2 + .4, R.oz + R.D / 2 - .4), cy = clamp(p.y, y0 + .5, y0 + 3.3);
    if (cx !== p.x || cz !== p.z || cy !== p.y) { p.set(cx, cy, cz); const h = HERO.pos; camera.lookAt(h.x, h.y + 1.4, h.z); } }
  return r; }; }
