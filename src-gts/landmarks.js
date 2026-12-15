/* ================= finding your way: a full city map (🗺 or M) with every landmark named — tap one to get a route arrow and beam —
   and big floating name signs above the landmarks you can see from far away ================= */
const LMK = { list:null, wp:null, signs:[], open:false };
function lmkList() {
  if (LMK.list) return LMK.list;
  const P = WORLD.places, L = [];
  const add = (k, n, ic, col) => { const p = P[k]; if (p && isFinite(p.x)) L.push({ k, n, ic, col, x:p.x, z:p.z }); };
  add('hideout', 'Your Garage', '🏠', '#ff3fa4'); add('bank', 'Neon Bay Bank', '💰', '#20c060'); add('jewel', 'Sparkle Diamonds', '💎', '#1aa8d8');
  add('police', 'Police Station', '🚓', '#3a6bff'); add('hospital', 'Hospital', '🏥', '#ffffff'); add('guns', 'Gun Shop', '🔫', '#ff5a3d');
  add('clothes', 'Clothes Shop', '👕', '#ff6fb3'); add('docks', 'The Docks', '⚓', '#ffb347'); add('turf', 'Viper Turf', '🐍', '#57e07a');
  add('office', 'Viper Office', '🏢', '#57e07a'); add('airport', 'Airport', '✈️', '#9ad0ff'); add('suburbs', 'Suburbs', '🏡', '#c8e6a0');
  if (P.pier) L.push({ k:'pier', n:'The Pier', ic:'🛥️', col:'#6fd3ff', x:(P.pier.x0 + P.pier.x1) / 2, z:(P.pier.z0 + P.pier.z1) / 2 });
  if (typeof HOUSES !== 'undefined') HOUSES.forEach((H, i) => L.push({ k:'house' + i, n:H.n || 'House for sale', ic:'🔑', col:'#ffd23f', x:H.x, z:H.z, small:true }));
  if (typeof RACES !== 'undefined') RACES.forEach((r, i) => L.push({ k:'race' + i, n:r.n || 'Street race', ic:'🏁', col:'#ffffff', x:r.x, z:r.z, small:true }));
  return LMK.list = L;
}
/* ---------- the guide arrow can also point at a spot you picked on the map ---------- */
{
  const _gt = guideTarget;
  guideTarget = function () {
    if (LMK.wp && !(RACE.on || TAXI.on || (MIS && MIS.tgt))) { const h = HERO.car ? HERO.car.pos : HERO.pos; if (Math.hypot(LMK.wp.x - h.x, LMK.wp.z - h.z) < 14) { hint && hint('📍 You made it: ' + LMK.wp.n); LMK.wp = null; return null; } return { x:LMK.wp.x, z:LMK.wp.z, n:'📍 ' + LMK.wp.n }; }
    return _gt();
  };
}
/* ---------- floating signs ---------- */
function lmkSigns() {
  if (LMK.signs.length) return;
  for (const l of lmkList()) { if (l.small) continue;
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d');
    g.fillStyle = 'rgba(10,14,30,.72)'; const r = 30; g.beginPath(); g.moveTo(r, 8); g.arcTo(504, 8, 504, 120, r); g.arcTo(504, 120, 8, 120, r); g.arcTo(8, 120, 8, 8, r); g.arcTo(8, 8, 504, 8, r); g.fill();
    g.strokeStyle = l.col; g.lineWidth = 6; g.stroke(); g.font = '800 54px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(l.ic + ' ' + l.n, 256, 66, 480);
    const tx = new THREE.CanvasTexture(cv); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:tx, transparent:true, depthTest:false, fog:false })); s.renderOrder = 20;
    s.position.set(l.x, floorY(l.x, l.z) + 26, l.z); s.scale.set(22, 5.5, 1); scene.add(s); LMK.signs.push({ s, l }); }
}
function lmkSignTick() {
  if (!LMK.signs.length) { if (WORLD.places && WORLD.places.bank) lmkSigns(); return; }
  const p = camera.position, show = G.state === 'play' && !(typeof INT !== 'undefined' && INT.inside);
  for (const { s } of LMK.signs) { const d = Math.hypot(s.position.x - p.x, s.position.z - p.z);
    s.visible = show && d > 35 && d < 900;   // hidden when you're right there (no clutter) and when far away
    const k = clamp(d / 140, 1, 4); s.scale.set(22 * k, 5.5 * k, 1); s.material.opacity = clamp((d - 35) / 40, 0, 1) * .95; }
}
/* ---------- the full map ---------- */
function lmkMap() {
  if (LMK.open) return lmkMapClose();
  LMK.open = true; LMK.was = G.state; if (G.state === 'play') G.state = 'paused'; if (document.pointerLockElement) document.exitPointerLock();
  const d = document.createElement('div'); d.id = 'lmkMap';
  d.style.cssText = 'position:fixed;inset:0;z-index:40;background:rgba(6,10,20,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;font:700 14px system-ui,sans-serif;color:#fff';
  d.innerHTML = '<div style="display:flex;gap:10px;align-items:center;margin-bottom:8px"><b style="font-size:20px">🗺 Neon Bay</b><span style="opacity:.75">Tap a place to get directions</span><button id="lmkX" style="margin-left:14px;background:#ff4d6a;color:#fff;border:0;border-radius:10px;padding:8px 14px;font-weight:800">✕ Close</button></div><canvas id="lmkC" style="border-radius:14px;touch-action:none;max-width:96vw;max-height:80vh"></canvas>';
  document.body.appendChild(d); $('lmkX').onclick = lmkMapClose;
  const cv = $('lmkC'), S = Math.min(innerWidth * .96, innerHeight * .8), dpr = Math.min(2, devicePixelRatio || 1); cv.width = S * dpr; cv.height = S * dpr; cv.style.width = cv.style.height = S + 'px';
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  // the area to show: the city plus every landmark
  const L = lmkList(); let x0 = WORLD.lo, x1 = WORLD.hi, z0 = WORLD.lo, z1 = WORLD.hi;
  for (const l of L) { x0 = Math.min(x0, l.x); x1 = Math.max(x1, l.x); z0 = Math.min(z0, l.z); z1 = Math.max(z1, l.z); }
  const pad = 60; x0 -= pad; x1 += pad; z0 -= pad; z1 += pad; const span = Math.max(x1 - x0, z1 - z0), k = S / span, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const M = (x, z) => [S / 2 + (x - cx) * k, S / 2 + (z - cz) * k];
  const draw = () => {
    g.fillStyle = '#2c4a2a'; g.fillRect(0, 0, S, S);
    { const a = M(WORLD.seaX, -4000), b = M(5000, 4000); g.fillStyle = '#1f5f8f'; g.fillRect(a[0], 0, S, S); }
    g.strokeStyle = '#d9d2c8'; g.lineWidth = Math.max(1.5, 10 * k); g.beginPath();
    for (const a of WORLD.lines) { let s = M(a, WORLD.lo), e = M(a, WORLD.hi); g.moveTo(...s); g.lineTo(...e); s = M(WORLD.lo, a); e = M(WORLD.hi, a); g.moveTo(...s); g.lineTo(...e); }
    g.stroke();
    for (const r of REG.roads) { const s = M(r[0], r[1]), e = M(r[2], r[3]); g.lineWidth = Math.max(1.5, r[4] * k); g.beginPath(); g.moveTo(...s); g.lineTo(...e); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const l of L) { const [X, Y] = M(l.x, l.z), r = l.small ? 9 : 14;
      g.fillStyle = l === LMK.sel || (LMK.wp && LMK.wp.k === l.k) ? '#ffd23f' : 'rgba(10,14,30,.85)'; g.strokeStyle = l.col; g.lineWidth = 3; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); g.stroke();
      g.font = (l.small ? 11 : 16) + 'px system-ui'; g.fillText(l.ic, X, Y + 1);
      if (!l.small) { g.font = '800 12px system-ui,sans-serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(l.n, X, Y + r + 10); g.fillStyle = '#fff'; g.fillText(l.n, X, Y + r + 10); } }
    // you
    const h = HERO.car ? HERO.car.pos : HERO.pos, [hx, hy] = M(h.x, h.z), ya = HERO.car ? HERO.car.yaw : HERO.yaw;
    g.save(); g.translate(hx, hy); g.rotate(-ya + Math.PI); g.fillStyle = HERO.col || '#fff'; g.strokeStyle = '#000'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -12); g.lineTo(-8, 9); g.lineTo(0, 5); g.lineTo(8, 9); g.closePath(); g.fill(); g.stroke(); g.restore();
    g.font = '800 11px system-ui'; g.fillStyle = '#fff'; g.fillText('YOU', hx, hy + 20);
  };
  draw();
  cv.addEventListener('pointerdown', ev => {
    const b = cv.getBoundingClientRect(), mx = (ev.clientX - b.left) * S / b.width, my = (ev.clientY - b.top) * S / b.height;
    let best = null, bd = 30; for (const l of L) { const [X, Y] = M(l.x, l.z), dd = Math.hypot(X - mx, Y - my); if (dd < bd) { bd = dd; best = l; } }
    if (best) { LMK.wp = best; draw(); setTimeout(lmkMapClose, 350); if (typeof hint === 'function') hint('📍 Follow the arrow to ' + best.n); }
    else { const x = cx + (mx - S / 2) / k, z = cz + (my - S / 2) / k; LMK.wp = { k:'pin', n:'Your pin', x, z }; draw(); setTimeout(lmkMapClose, 350); }
  });
}
function lmkMapClose() { LMK.open = false; const d = $('lmkMap'); if (d) d.remove(); if (G.state === 'paused' && LMK.was === 'play') { G.state = 'play'; if (!TOUCH && canvas.requestPointerLock) try { canvas.requestPointerLock(); } catch (e) {} } }
addEventListener('keydown', e => { if (e.target && /INPUT/.test(e.target.tagName)) return; if (e.code === 'KeyM' && (G.state === 'play' || LMK.open)) { e.preventDefault(); lmkMap(); } });
// a 🗺 button under the minimap (works on iPad and with a mouse)
setInterval(() => {
  let b = $('lmkB'); const on = G.state === 'play';
  if (!b) { b = document.createElement('button'); b.id = 'lmkB'; b.textContent = '🗺 Map'; b.style.cssText = 'position:fixed;z-index:8;left:calc(14px + env(safe-area-inset-left));font:800 14px system-ui;padding:7px 12px;border-radius:12px;border:1px solid #fff6;background:rgba(10,14,30,.7);color:#fff';
    b.onclick = e => { e.stopPropagation(); lmkMap(); }; document.body.appendChild(b); }
  const r = $('radar'); if (r) { const rb = r.getBoundingClientRect(); b.style.top = (rb.bottom + 8) + 'px'; b.style.left = (rb.left + rb.width / 2 - 40) + 'px'; }
  b.hidden = !on;
}, 400);
{ const _rd = radarDraw; radarDraw = function () { _rd.apply(this, arguments); try { lmkSignTick(); if (LMK.wp) { /* a pin on the minimap too */ } } catch (e) {} }; }
