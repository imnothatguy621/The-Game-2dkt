/* ================= see yourself: third-person camera (O, or the 👁 button) with your Locker outfit, pickaxe and glider,
   automatic while skydiving and gliding in Battle Royale; and a spinning 3D model in the Locker and Item Shop ================= */
const TP = { on:false, av:null, key:'', ent:null, d:3.6 };
function tpActive() { return G.state === 'play' && ME.alive && (TP.on || (G.rules.br && !!ME.sky)) && !WEAP.scoped(); }
function tpToggle() { TP.on = !TP.on; try { localStorage.setItem('dp_tp2', TP.on ? '1' : '0'); } catch (e) {} HUD.pop(TP.on ? '👁 Third person' : '👁 First person', ''); tpBtn(); }
TP.on = true; try { TP.on = localStorage.getItem('dp_tp2') !== '0'; } catch (e) {}   // third person unless you switched it off
addEventListener('keydown', e => { if (e.code === 'KeyO' && !e.repeat && G.state === 'play' && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) tpToggle(); });
// your own model, rebuilt when your outfit or colour changes
function tpAvatar() {
  const nm = PROG.name(), sk = (typeof SKIN_OF !== 'undefined' && SKIN_OF[nm]) || '', col = G.rules.teams ? TEAM_COLS[ME.team || 0] : ME.col, key = nm + '|' + sk + '|' + col;
  if (TP.av && TP.key === key) return TP.av;
  if (TP.av) disposeOp(TP.av);
  TP.av = buildOperator(col, nm, ME.w, ME.camo); TP.key = key; if (TP.av.tag) TP.av.tag.visible = false;
  TP.ent = Object.create(ME); TP.ent.isLocal = false; TP.ent.av = TP.av;   // a stand-in that reads everything else from you
  return TP.av;
}
function tpHide() { if (TP.av) TP.av.root.visible = false; }
const _tpRay = new V3(), _tpRight = new V3(), _tpHead = new V3();
{
  const _cu = cameraUpdate;
  cameraUpdate = function (dt) {
    _cu(dt);
    if (!tpActive()) { tpHide(); return; }
    const A = tpAvatar(), E = TP.ent;
    const wid = G.rules.br && WEAP.cur() && WEAP.cur().id === 'axe' ? 'axe' : ME.w;
    if (A.gunId !== wid) setOpGun(A, wid, ME.camo);
    animOp(E, dt);
    A.root.visible = true; A.root.traverse(m => { if (m.isSprite) m.visible = false; });   // no name tag over your own head
    // over the shoulder, a little further out while skydiving; pulled in if a wall is behind you
    const sky = !!ME.sky, back = sky ? 6 : TP.d, side = sky ? 0 : 1.05, up = sky ? 1.2 : .45;
    _tpHead.set(ME.pos.x, ME.pos.y + (sky ? 1.2 : ME.eyeCur || 1.6), ME.pos.z);
    const fw = new V3(-Math.sin(ME.yaw) * Math.cos(ME.pitch), Math.sin(ME.pitch), -Math.cos(ME.yaw) * Math.cos(ME.pitch));
    _tpRight.set(Math.cos(ME.yaw), 0, -Math.sin(ME.yaw));
    const want = _tpHead.clone().addScaledVector(_tpRight, side).add(new V3(0, up, 0)).addScaledVector(fw, -back);
    const dir = want.clone().sub(_tpHead), L = dir.length(); dir.divideScalar(L || 1);
    const h = rayWorld(_tpHead, dir, L + .3), d = h ? Math.max(.4, h.d - .3) : L;
    TP.cur = lerp(TP.cur == null ? d : TP.cur, d, Math.min(1, dt * (d < (TP.cur || 0) ? 30 : 6)));
    camera.position.copy(_tpHead).addScaledVector(dir, TP.cur);
  };
  // leaving a match or dying: back to normal
  const _em = endMatch; endMatch = function () { tpHide(); return _em.apply(this, arguments); };
}
// a 👁 button for iPads (in the pause menu too)
function tpBtn() { let b = $('tpB'); if (!b) { b = document.createElement('button'); b.id = 'tpB'; b.type = 'button'; b.textContent = '👁'; b.title = 'Third person (O)'; b.addEventListener('click', e => { e.stopPropagation(); tpToggle(); }); ($('hud') || document.body).appendChild(b); } b.classList.toggle('on', TP.on); }
setTimeout(tpBtn, 0);

/* ---------- the spinning model in the Locker and the Item Shop ---------- */
const SPIN = { r:null, sc:null, cam:null, o:null, key:'', yaw:0, drag:null, raf:0, pv:null };
function spinShow(kind, id) {
  if (!SPIN.r) {
    SPIN.r = new THREE.WebGLRenderer({ antialias:true, alpha:true }); SPIN.r.outputEncoding = THREE.sRGBEncoding; SPIN.r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    SPIN.sc = new THREE.Scene(); SPIN.sc.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.1)); const dl = new THREE.DirectionalLight(0xffffff, .85); dl.position.set(1.5, 3, 3); SPIN.sc.add(dl);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, .12, 40), new THREE.MeshStandardMaterial({ color:0x2a3550, roughness:.6 })); disc.position.y = -.06; SPIN.sc.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, .03, 8, 48), new THREE.MeshBasicMaterial({ color:0x4ea1ff })); ring.rotation.x = Math.PI / 2; ring.position.y = .01; SPIN.sc.add(ring);
    SPIN.cam = new THREE.PerspectiveCamera(30, .75, .1, 50); SPIN.cam.position.set(0, 1.35, 6); SPIN.cam.lookAt(0, 1.05, 0);
    const cv = SPIN.r.domElement; cv.className = 'spinCv';
    cv.addEventListener('pointerdown', e => { SPIN.drag = e.clientX; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (SPIN.drag != null) { SPIN.yaw += (e.clientX - SPIN.drag) * .015; SPIN.drag = e.clientX; } });
    cv.addEventListener('pointerup', () => SPIN.drag = null); cv.addEventListener('pointercancel', () => SPIN.drag = null);
  }
  const outfit = kind === 'outfit' ? id : SHOP.get('outfit'), pick = kind === 'pick' ? id : SHOP.get('pick'), glider = kind === 'glider' ? id : null;
  const key = [outfit, pick, glider].join('|'); if (key === SPIN.key && SPIN.o) return; SPIN.key = key;
  if (SPIN.o) { SPIN.o.removeFromParent(); disposeTree(SPIN.o); SPIN.o = null; }
  try {
    const g = new THREE.Group(), nm = '__spin_' + (outfit || 'rnd'); SKIN_OF[nm] = outfit || undefined;
    const av = buildOperator(0x4ea1ff, outfit ? nm : PROG.name(), 'scout', 'none'), root = av.root || av; if (av.tag) av.tag.visible = false; root.traverse(m => { if (m.isSprite) m.visible = false; });
    root.removeFromParent(); root.position.set(0, 0, 0); g.add(root);
    if (av.gun) av.gun.visible = false;
    // the pickaxe in hand
    const pk = ASSETS.props && ASSETS.props[pick] ? kClone(pick, .95, true) : null;
    if (pk) { pk.position.set(.55, .95, .15); pk.rotation.set(0, 0, -.5); g.add(pk); }
    // the glider above, when you are looking at one
    if (glider) { const c = GLIDER_HEX[glider] || 0xff8a3d, gl = new THREE.Mesh(new THREE.ConeGeometry(1.5, .55, 4, 1, true), new THREE.MeshStandardMaterial({ color:c, roughness:.5, side:THREE.DoubleSide, emissive:glider === 'rainbow' ? 0x331133 : 0 })); gl.rotation.y = Math.PI / 4; gl.position.y = 3; gl.scale.set(1, 1, .7); g.add(gl);
      for (const sx of [-.9, .9]) { const ln = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.4, 4), new THREE.MeshBasicMaterial({ color:0x333333 })); ln.position.set(sx * .55, 2.15, 0); ln.rotation.z = sx * -.45; g.add(ln); } SPIN.cam.position.set(0, 2, 7.4); SPIN.cam.lookAt(0, 1.6, 0); }
    else { SPIN.cam.position.set(0, 1.35, 6); SPIN.cam.lookAt(0, 1.05, 0); }
    SPIN.sc.add(g); SPIN.o = g;
  } catch (e) { console.warn('spin', e); }
}
function spinLoop() {
  SPIN.raf = 0; const box = document.querySelector('#ui .spinStage'); if (!box || !SPIN.r) return;
  const W = box.clientWidth ? Math.min(260, box.querySelector('.spinHold').clientWidth || 200) : 200, H = Math.round(W * 1.3);
  const sz = SPIN.r.getSize(new THREE.Vector2()); if (sz.x !== W || sz.y !== H) { SPIN.r.setSize(W, H); SPIN.cam.aspect = W / H; SPIN.cam.updateProjectionMatrix(); }
  if (SPIN.drag == null) SPIN.yaw += .012; if (SPIN.o) SPIN.o.rotation.y = SPIN.yaw;
  SPIN.r.render(SPIN.sc, SPIN.cam); SPIN.raf = requestAnimationFrame(spinLoop);
}
function spinStageHTML() { return `<div class="spinStage"><div class="spinHold"></div><div class="spinTxt"><b id="spinN"></b><small>Drag to turn · tap a card to try it on</small></div></div>`; }
function spinName(kind, id) { const it = (COS[kind] || []).find(x => x.id === id); return it ? it.n + ' · ' + COS_KIND[kind] : kind === 'outfit' && !id ? 'Random outfit' : ''; }
{
  // put the stage at the top of the Locker and the Item Shop
  const _sh = UI.s_shop, _sl = UI.s_locker;
  UI.s_shop = function () { return _sh.apply(this, arguments).replace('<div class="shopw">', '<div class="shopw">' + spinStageHTML()); };
  UI.s_locker = function () { return _sl.apply(this, arguments).replace('<div class="shopw">', '<div class="shopw">' + spinStageHTML()); };
  const _show = UI.show;
  UI.show = function (name) {
    const r = _show.apply(this, arguments);
    if (name !== 'shop' && name !== 'locker') return r;
    try {
      let kind = 'outfit', id = SHOP.get('outfit');
      if (name === 'locker') { kind = UI.lockTab || 'outfit'; id = SHOP.get(kind); }
      else if (SPIN.pv) [kind, id] = SPIN.pv; else { const L = SHOP.ltdNow(); if (L && L.ids && L.ids[0]) id = L.ids[0]; }
      spinShow(kind, id); const hold = document.querySelector('#ui .spinHold'); if (hold && SPIN.r) hold.appendChild(SPIN.r.domElement);
      const n = $('spinN'); if (n) n.textContent = spinName(kind, id);
      // tap any card to try it on
      document.querySelectorAll('#ui .shopc').forEach(c => c.addEventListener('click', () => { const b = c.querySelector('[data-v]'); if (!b) return; const [k, i] = b.dataset.v.split(':'); SPIN.pv = [k, i]; spinShow(k, i); const nn = $('spinN'); if (nn) nn.textContent = spinName(k, i); }));
      if (!SPIN.raf) SPIN.raf = requestAnimationFrame(spinLoop);
    } catch (e) { console.warn('spin', e); }
    return r;
  };
}
{
  // pause menu: a camera switch
  const _sp = UI.s_pause; UI.s_pause = function () { return _sp.apply(this, arguments).replace('<button data-a="go" data-v="settings">', `<button data-a="tp">👁 ${TP.on ? 'First' : 'Third'} person</button><button data-a="go" data-v="settings">`); };
  const _act = UI.act; UI.act = function (a, v, b) { if (a === 'tp') { tpToggle(); return this.refresh(); } return _act.apply(this, arguments); };
}
