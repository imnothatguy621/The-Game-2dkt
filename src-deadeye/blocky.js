/* ---------- better blocky operators ----------
   Kabir wanted the blocky characters back, but nicer. On top of the Kenney model:
   - crisp skins (pixel-sharp up close instead of blurry)
   - tactical gear with soft rounded edges: a vest with a team-colour stripe, a helmet or cap,
     a backpack, gloves and knee pads (every player gets their own mix from their name)
   - a small breathing idle so they don't stand frozen
   The special outfits (and the Infected) keep their own look. */
const BLK = { geo:{}, mat:{} };
// a box with rounded edges: a segmented box whose corners are pulled onto a rounded shape
function roundBox(w, h, d, r) {
  const key = [w, h, d, r].map(v => v.toFixed(3)).join(); if (BLK.geo[key]) return BLK.geo[key];
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
  const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
    v.sub(c); if (v.lengthSq() > 0) v.normalize().multiplyScalar(r); v.add(c); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); g.userData.keep = true; return BLK.geo[key] = g;
}
function blkMat(hex, rough = .85, metal = 0) {
  const k = hex + '_' + rough; if (BLK.mat[k]) return BLK.mat[k];
  return BLK.mat[k] = SET.q >= 1 ? new THREE.MeshStandardMaterial({ color:hex, roughness:rough, metalness:metal }) : new THREE.MeshLambertMaterial({ color:hex });
}
function partBox(g) { const m = g.children[0]; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.clone(); b.min.multiply(m.scale); b.max.multiply(m.scale); return b; }
const GEAR_COLS = [0x2b2f33, 0x3b4232, 0x4a4036, 0x1f2a36, 0x55524a];   // black, olive, coyote brown, navy, grey
function addGear(A, name, col) {
  const h = hashStr(name), team = new THREE.Color(col).getHex(), gear = GEAR_COLS[h % GEAR_COLS.length], shadow = SET.shadows;
  const put = (parent, w, hh, d, x, y, z, m, r) => { const o = new THREE.Mesh(roundBox(w, hh, d, r == null ? Math.min(w, hh, d) * .18 : r), m); o.position.set(x, y, z); o.castShadow = shadow; parent.add(o); return o; };
  const tb = partBox(A.torso), tw = tb.max.x - tb.min.x, th = tb.max.y - tb.min.y, td = tb.max.z - tb.min.z, tc = tb.getCenter(new THREE.Vector3());
  // vest over the chest and back, with a team stripe across the front
  put(A.torso, tw * 1.1, th * .62, td * 1.18, tc.x, tb.min.y + th * .55, tc.z, blkMat(gear));
  put(A.torso, tw * 1.12, th * .1, td * 1.2, tc.x, tb.min.y + th * .62, tc.z + td * .02, blkMat(team, .6), 0.01);
  // pouches on the front (the model faces +z)
  for (const s of [-1, 1]) put(A.torso, tw * .26, th * .2, td * .22, tc.x + s * tw * .24, tb.min.y + th * .38, tb.max.z + td * .12, blkMat(gear, .9));
  // backpack on most players
  if ((h >>> 4) % 4) put(A.torso, tw * .78, th * .7, td * .45, tc.x, tb.min.y + th * .52, tb.min.z - td * .25, blkMat(GEAR_COLS[(h >>> 7) % GEAR_COLS.length], .9));
  // helmet, cap or nothing
  const hb = partBox(A.head), hw = hb.max.x - hb.min.x, hh = hb.max.y - hb.min.y, hd = hb.max.z - hb.min.z, hc = hb.getCenter(new THREE.Vector3());
  const hat = (h >>> 10) % 5;
  if (hat < 2) { // helmet with a team band
    put(A.head, hw * 1.12, hh * .42, hd * 1.12, hc.x, hb.max.y - hh * .14, hc.z, blkMat(gear, .7, .1));
    put(A.head, hw * 1.14, hh * .07, hd * 1.14, hc.x, hb.max.y - hh * .3, hc.z, blkMat(team, .6), 0.008);
  } else if (hat < 4) { // cap in team colour with a peak
    put(A.head, hw * 1.06, hh * .26, hd * 1.06, hc.x, hb.max.y - hh * .06, hc.z, blkMat(team, .8));
    put(A.head, hw * .9, hh * .05, hd * .4, hc.x, hb.max.y - hh * .17, hb.max.z + hd * .16, blkMat(team, .8), 0.01);
  }
  // gloves and knee pads
  for (const a of A.arms) { const b = partBox(a.sh), w = b.max.x - b.min.x, l = b.max.y - b.min.y, d = b.max.z - b.min.z, c = b.getCenter(new THREE.Vector3()); put(a.sh, w * 1.12, l * .2, d * 1.12, c.x, b.min.y + l * .09, c.z, blkMat(0x1c1c1c, .9)); }
  for (const g of A.legs) { const b = partBox(g), w = b.max.x - b.min.x, l = b.max.y - b.min.y, d = b.max.z - b.min.z, c = b.getCenter(new THREE.Vector3()); put(g, w * 1.1, l * .16, d * .5, c.x, b.min.y + l * .42, b.max.z, blkMat(gear, .9)); put(g, w * 1.12, l * .14, d * 1.12, c.x, b.min.y + l * .06, c.z, blkMat(0x22201e, .9)); }
}
{
  const _bo = buildOperator;
  buildOperator = function (col, name, wid, camo) {
    const A = _bo(col, name, wid, camo);
    if (A.kenney && CHAR.parts && !/^__x_/.test(name) && !(G.rules && G.rules.infect && col === TEAM_COLS[1])) { try { addGear(A, name, col); } catch (e) { console.warn('gear', e); } }
    return A;
  };
  // crisp skins: the Kenney skins are small pixel-art pictures, so sharp pixels look better than a blur
  const _sm = skinMat;
  skinMat = function (k) { const m = _sm(k); if (m.map && !m.map.__crisp) { m.map.__crisp = 1; m.map.magFilter = THREE.NearestFilter; m.map.needsUpdate = true; } return m; };
  // a little breathing and sway while standing
  const _ao = animOp;
  animOp = function (e, dt) {
    _ao(e, dt); const A = e.av; if (!A || !A.kenney || !A.root.visible) return;
    const hs = Math.hypot(e.vel.x, e.vel.z); A.bt = (A.bt || Math.random() * 9) + dt;
    if (hs < .5 && !e.air && !e.slide && !e.crouch) { A.body.position.y += Math.sin(A.bt * 2.1) * .012; A.head.rotation.y = Math.sin(A.bt * .7) * .12; }
    else if (!e.air && !e.slide) { A.body.position.y += Math.abs(Math.sin(A.ph)) * .05 * Math.min(1, hs / 7); A.head.rotation.y = 0; }
  };
}
