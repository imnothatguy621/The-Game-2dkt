/* ================= realistic operators: the same real-proportioned, motion-captured people as GTS
   (Quaternius Universal Animation Library, CC0), dressed in tactical outfits. The special animated outfits
   (galaxy, lava, hologram...) keep their stylised bodies. ================= */
const FEM = {};
function blobShadow(r) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map:new THREE.CanvasTexture(cv), transparent:true, depthWrite:false })); m.rotation.x = -Math.PI / 2; m.position.y = .03; return m;
}
// load the bodies and the animations
async function loadHumans() {
  const L = new THREE.GLTFLoader(), get = f => new Promise((res, rej) => L.load(ASSETS.base + 'people/' + f + '.glb', res, null, rej));
  const [m, mlo, f, flo, a2] = await Promise.all(['h-male', 'h-male_lo', 'h-female', 'h-female_lo', 'h-anims2'].map(get));
  humPrep(m, 'm'); humPrep(mlo, 'mlo'); humPrep(f, 'f'); humPrep(flo, 'flo');
  for (const k of Object.keys(HUM.T)) HUM.T[k].scene.traverse(o => { if (o.geometry) o.geometry.userData.keep = true; });
  const p2 = a2.scene.getObjectByName('pelvis');
  humFinish(humClips(m, HUM.T.m.pelvis).concat(humClips(a2, p2 ? p2.position.length() : 0)));
  // swap everyone who's already on the map
  for (const e of M.ents.values()) if (e.av && e !== ME && !e.av.xskin) { disposeOp(e.av); e.av = buildOperator(G.rules.teams ? TEAM_COLS[e.team] : e.col, e.name, e.w, e.camo); }
  if (typeof TP !== 'undefined') TP.key = '';
}
// one tactical outfit per character skin (and the team colour on the shirt in team modes)
const DE_FEM = { c:1, f:1, j:1, n:1, q:1 };
function deOutfit(k, col) {
  const i = Math.max(0, 'abcdefghijklmnopqr'.indexOf(k)), r = (n => () => (n = (n * 16807) % 2147483647) / 2147483647)(i * 977 + 13), P = a => a[Math.floor(r() * a.length)];
  const fem = !!DE_FEM[k], zombie = ZOMBIE_SKINS.includes(k);
  const o = { b:fem ? 'f' : 'm', skin:zombie ? 0x7aa868 : P(SKINS_HUM), shirt:P([0x3a4a2a, 0x4a5a3a, 0x22252b, 0x2a3446, 0x5a5f66, 0x6a3a2a, 0x2f4f4f, 0x4a3a5a, 0x7a2a2a, 0x2a4a6a]), pants:P([0x2b2b2e, 0x4a4a3a, 0x5a5048, 0x22252b, 0x3a4a2a]),
    shoes:P([0x1a1a1a, 0x3a2a1a, 0x2a2a2a]), sleeve:r() < .65 ? 'long' : 'short', hair:fem ? P(['pony', 'bun', 'bob']) : P(['buzz', 'short', 'buzz', 'bald']), hairC:P([0x1a120c, 0x3a2418, 0x6a4a2a, 0xb08a50, 0x101010]), beard:!fem && r() < .3 ? 'stubble' : null };
  if (zombie) { o.shirt = 0x4a5a3a; o.pants = 0x3a3a2a; o.hair = 'bald'; o.eyes = 0xa0ff40; }
  if (G.rules && G.rules.teams && col != null && !zombie) { o.shirt = col; o.sleeve = 'long'; }
  return o;
}
const SKINS_HUM = [0xf1c8a8, 0xe0ac87, 0xc68a62, 0x9c6644, 0x6e4630];
// keep the old builder for the special outfits and for when the people haven't loaded yet
const _buildOpKenney = buildOperator;
buildOperator = function (col, name, wid, camo) {
  const k = skinFor(name, col);
  if (!HUM.ok || /^__x_/.test(name) || (typeof XSKINS !== 'undefined' && XSKINS[k])) return _buildOpKenney(col, name, wid, camo);
  const local = /^__(spin|pic)_/.test(name) || name === PROG.name();
  const c = makeHuman('op', { outfit:deOutfit(k, col), lo:!local, hero:local });
  c.body.rotation.y = Math.PI;   // our operators face -z
  const root = c.root, gunHolder = new THREE.Group(); gunHolder.position.set(.16, 1.38, -.32); root.add(gunHolder);
  const tag = nameSprite(name, col); tag.position.y = 2.25; root.add(tag);
  const A = { root, body:c.body, torso:c.body, head:c.headA, legs:[], arms:[], gunHolder, tag, col, gunId:null, ph:0, human:c, kenney:false };
  setOpGun(A, wid, camo);
  c.mixer.update(.016); root.updateMatrixWorld(true); dhArms(A, 0);   // a proper pose straight away (shop pictures)
  return A;
};
// arms on the gun: a little two-bone reach for each hand
const _dha = new V3(), _dhb = new V3(), _dhq = new THREE.Quaternion(), _dhq2 = new THREE.Quaternion(), _dhq3 = new THREE.Quaternion();
function dhAxis(b) { if (b.userData.ax) return b.userData.ax; const ch = b.children.find(o => o.isBone); return b.userData.ax = ch && ch.position.lengthSq() > 1e-10 ? ch.position.clone().normalize() : new V3(0, 1, 0); }
function dhAim(b, to) { b.getWorldPosition(_dha); _dhb.copy(to).sub(_dha); if (_dhb.lengthSq() < 1e-8) return; _dhb.normalize(); b.getWorldQuaternion(_dhq3); const cur = dhAxis(b).clone().applyQuaternion(_dhq3); _dhq2.setFromUnitVectors(cur, _dhb); _dhq3.premultiply(_dhq2); b.parent.getWorldQuaternion(_dhq).invert(); b.quaternion.copy(_dhq).multiply(_dhq3); b.updateMatrixWorld(true); }
function dhReach(up, lo, hand, T, pole) {
  const S = up.getWorldPosition(new V3()), E0 = lo.getWorldPosition(new V3()), H0 = hand.getWorldPosition(new V3()), la = S.distanceTo(E0), lb = E0.distanceTo(H0);
  const d0 = T.clone().sub(S), d = clamp(d0.length(), .05, (la + lb) * .995); d0.normalize(); const ca = clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
  const pp = pole.clone().addScaledVector(d0, -pole.dot(d0)); if (pp.lengthSq() < 1e-6) pp.set(0, -1, 0); pp.normalize();
  dhAim(up, S.clone().addScaledVector(d0, ca * la).addScaledVector(pp, sa * la)); dhAim(lo, S.clone().addScaledVector(d0, d));
}
function dhArms(A, pitch) {
  const B = A.human.bones; if (!B || !B.RightArm || !A.gripP) return;
  A.gunHolder.rotation.x = pitch; A.root.updateMatrixWorld(true);
  const g = A.gunHolder.localToWorld(A.gripP.clone()), f = A.gunHolder.localToWorld(A.foreP.clone()), down = new V3(0, -1, 0), right = new V3(1, 0, 0).applyQuaternion(A.root.quaternion);
  dhReach(B.RightArm, B.RightForeArm, B.RightHand, g, down.clone().addScaledVector(right, .6));
  dhReach(B.LeftArm, B.LeftForeArm, B.LeftHand, f, down.clone().addScaledVector(right, -.6));
  const fwd = new V3(0, 0, -1).applyQuaternion(A.gunHolder.getWorldQuaternion(new THREE.Quaternion()));
  dhAim(B.RightHand, g.clone().add(fwd)); dhAim(B.LeftHand, f.clone().add(fwd));
}
function dhPlay(c, k) { if (c.cur === k || !c.acts[k]) return; const a = c.acts[k], b = c.acts[c.cur]; a.reset().setEffectiveWeight(1).play(); if (b) a.crossFadeFrom(b, .2, false); c.cur = k; }
// the animation for a human operator; everything else (name tags, BR extras) carries on as before
const _animOpOld = animOp;
animOp = function (e, dt) {
  const A = e.av; if (!A || !A.human) return _animOpOld(e, dt);
  const c = A.human; A.root.visible = e.alive && !(e.isLocal); if (!A.root.visible) return;
  A.root.position.copy(e.pos); A.root.rotation.y = e.yaw;
  const hs = Math.hypot(e.vel.x, e.vel.z), fwd = (-Math.sin(e.yaw) * e.vel.x - Math.cos(e.yaw) * e.vel.z) >= -.5 ? 1 : -1;
  const k = e.air ? 'jump' : e.slide ? 'sneak' : e.crouch ? (hs > .4 ? 'sneak' : 'sneakIdle') : hs < .4 ? 'idle' : hs < 3 ? 'walk' : hs < 6.8 ? 'run' : 'sprint';
  dhPlay(c, k); const REF = { walk:1.45, run:3.7, sprint:6.6, sneak:1.5 }; if (REF[k]) c.acts[k].timeScale = clamp(hs / REF[k], .6, 1.6) * fwd;
  const far = camera.position.distanceToSquared(e.pos) > 45 * 45; c.lod = (c.lod || 0) + dt; if (!far || c.lod > .12) { c.mixer.update(c.lod); c.lod = 0; }
  if (!far) dhArms(A, clamp(e.pitch || 0, -1.2, 1.2) * .75);
  // name tags only when you can see them (as before)
  const mate = G.rules.teams && M.sameTeam(e.id, 'me');
  if (mate) A.tag.visible = true; else { const now = performance.now(); if (!(e._losAt > now)) { e._losAt = now + 160 + Math.random() * 60; const hp = A.root.position.clone().setY(A.root.position.y + 1.7), dd = camera.position.distanceTo(hp); e._los = dd < 60 && lineOfSight(camera.position, hp); } A.tag.visible = !!e._los; }
};
