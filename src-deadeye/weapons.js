/* ================= weapons: the full arsenal (primaries, sidearms, melee, gadgets), firing, projectiles, viewmodels =================
   Every weapon is data. `fire` picks how the trigger works:
     scope  hold to scope in, let go to fire (the classic quick-scope snipers)
     semi   one shot per press          auto   fires while held
     spin   spins up, then fires while held (minigun)
     flame  short-range cone while held (flamethrower)
     charge hold to draw, let go to loose (bow)
     melee  a swing per press (or while held for the chainsaw)
   slot: pri (primary), sec (secondary), mel (melee), util (gadget on G / 💣). */
const WDEF = [
  // ---- primaries: snipers ----
  { id:'scout', n:'Scout .308', slot:'pri', cat:'sniper', fire:'scope', cost:0, body:100, head:150, cycle:1.0, mag:5, reload:2.1, move:.93, zoom:[30, 16], scopeT:.13, hip:.085, snd:'sniper', col:0x2b3346, acc:0x00e5ff, len:1.0, bolt:true, desc:'One-shot body KOs. The classic quick-scope rifle.' },
  { id:'apex', n:'Apex Heavy', slot:'pri', cat:'sniper', fire:'scope', cost:1500, body:125, head:200, cycle:1.3, mag:4, reload:2.5, move:.86, zoom:[26, 12], scopeT:.17, hip:.1, snd:'sniper', col:0x3a2d22, acc:0xff8a1a, len:1.15, bolt:true, desc:'Hits harder, longer zoom, heavier to carry.' },
  { id:'rail', n:'Rail-Bolt X', slot:'pri', cat:'sniper', fire:'scope', cost:4000, body:100, head:150, cycle:.72, mag:6, reload:2.0, move:.95, zoom:[30, 16], scopeT:.12, hip:.08, snd:'sniper', col:0x1a2433, acc:0x7cf7ff, len:1.05, rail:true, bolt:true, desc:'Fast bolt and a glowing rail tracer.' },
  { id:'viper', n:'Viper DMR', slot:'pri', cat:'sniper', fire:'scope', cost:1000, body:55, head:110, cycle:.3, mag:10, reload:1.8, move:1.0, zoom:[46, 32], scopeT:.08, hip:.05, snd:'dmr', col:0x23302a, acc:0x7cff6b, len:.85, desc:'Two body shots or one headshot. Light and quick.' },
  { id:'phantom', n:'Phantom 21', slot:'pri', cat:'sniper', fire:'scope', cost:2500, body:52, head:105, cycle:.24, mag:12, reload:1.7, move:1.03, zoom:[50, 36], scopeT:.07, hip:.045, snd:'dmr', col:0x2a2236, acc:0xc08bff, len:.8, desc:'Fastest marksman rifle. Rewards tracking.' },
  { id:'pulse', n:'Pulse Carbine', slot:'pri', cat:'sniper', fire:'scope', cost:5000, body:36, head:72, cycle:.5, mag:18, reload:1.9, move:1.02, zoom:[52, 38], scopeT:.08, hip:.04, snd:'dmr', col:0x1c2c33, acc:0x00ffc8, len:.78, burst:3, gap:.065, desc:'Three-round burst with a scope.' },
  { id:'bow', n:'Crossbow', slot:'pri', cat:'sniper', fire:'scope', cost:3000, body:100, head:150, cycle:1.0, mag:1, reload:.85, move:1.0, zoom:[42, 28], scopeT:.1, hip:.05, snd:'bow', col:0x3b2a1c, acc:0xffd23f, len:.9, proj:{ speed:58, grav:9.8, kind:'bolt' }, silent:true, desc:'Silent scoped bolts that drop over distance.' },
  { id:'tesla', n:'Tesla Rifle', slot:'pri', cat:'sniper', fire:'scope', cost:6000, body:70, head:120, cycle:.9, mag:6, reload:2.2, move:.97, zoom:[40, 26], scopeT:.12, hip:.06, snd:'tesla', col:0x1b1f3a, acc:0x6ea8ff, len:.95, chain:{ dmg:40, r:7, n:2 }, desc:'Lightning jumps to two more players nearby.' },
  { id:'cannon', n:'Anti-Materiel Cannon', slot:'pri', cat:'sniper', fire:'scope', cost:8000, body:130, head:220, cycle:1.8, mag:3, reload:3.0, move:.8, zoom:[24, 11], scopeT:.2, hip:.12, snd:'cannon', col:0x30343a, acc:0xff3b5c, len:1.3, pen:2, bolt:true, desc:'Shoots through walls and crates (wall-bangs).' },
  // ---- primaries: everything else ----
  { id:'ar', n:'Assault Rifle', slot:'pri', cat:'auto', fire:'auto', cost:0, body:20, head:32, cycle:.095, mag:30, reload:2.0, move:.98, zoom:[58], hip:.028, ads:.008, fall:[25, 60, .65], snd:'rifle', acc:0xffb020, len:.85, desc:'Fully automatic, steady recoil, reliable at mid range.' },
  { id:'burst', n:'Burst Rifle', slot:'pri', cat:'auto', fire:'semi', cost:600, body:25, head:44, cycle:.42, mag:24, reload:1.9, move:1.0, zoom:[54], hip:.02, ads:.004, burst:3, gap:.07, fall:[30, 70, .7], snd:'rifle', acc:0x4ea1ff, len:.8, desc:'Three-round bursts with strong headshot damage.' },
  { id:'shotgun', n:'Shotgun', slot:'pri', cat:'close', fire:'semi', cost:0, body:13, head:19, pellets:8, cycle:.85, mag:5, reload:2.3, move:.98, zoom:[66], hip:.085, ads:.06, fall:[8, 22, .25], snd:'shotgun', acc:0xff5d3a, len:.85, kick:.06, desc:'Pump-action spread of eight pellets. Huge up close.' },
  { id:'minigun', n:'Minigun', slot:'pri', cat:'heavy', fire:'spin', cost:2200, body:10, head:15, cycle:.045, spinT:.65, mag:160, reload:4.2, move:.8, zoom:[66], hip:.05, ads:.035, fall:[20, 50, .6], snd:'mini', acc:0xffc83d, len:1.0, desc:'Spins up, then shreds. Slow to carry.' },
  { id:'rpg', n:'RPG', slot:'pri', cat:'heavy', fire:'semi', cost:1800, body:0, head:0, cycle:.8, mag:1, reload:2.2, move:.9, zoom:[58], hip:.01, ads:.004, proj:{ speed:34, grav:0, kind:'rocket', splash:{ r:4.6, dmg:105, kb:13, self:.3 } }, snd:'rocket', acc:0x6b7d3a, len:1.1, kick:.07, desc:'Big splash damage and knockback. Rocket-jump by shooting the floor!' },
  { id:'glauncher', n:'Grenade Launcher', slot:'pri', cat:'heavy', fire:'semi', cost:1600, body:0, head:0, cycle:.55, mag:4, reload:2.6, move:.92, zoom:[60], hip:.01, ads:.005, proj:{ speed:24, grav:16, kind:'grenade', bounce:.5, fuse:1.4, impact:true, splash:{ r:4, dmg:90, kb:9, self:.3 } }, snd:'thump', acc:0x6bcf3a, len:.85, desc:'Bouncy grenades that pop on players or after a short fuse.' },
  { id:'flamer', n:'Flamethrower', slot:'pri', cat:'close', fire:'flame', cost:1400, body:6, head:6, cycle:.07, mag:90, reload:3, move:1.0, zoom:[70], hip:0, flame:{ range:9, burn:2.5 }, snd:'flame', acc:0xff8a1a, len:.9, desc:'Short-range fire that keeps burning your target.' },
  { id:'energy', n:'Energy Rifle', slot:'pri', cat:'auto', fire:'auto', cost:2600, body:18, head:28, cycle:.11, mag:28, reload:1.6, move:1.0, zoom:[56], hip:.022, ads:.006, energy:9, snd:'laser', acc:0x00e5ff, len:.85, beam:0x41e6ff, desc:'Laser beams. Ammo recharges by itself; let it rest if it overheats.' },
  { id:'paint', n:'Paintball Gun', slot:'pri', cat:'auto', fire:'auto', cost:900, body:24, head:36, cycle:.15, mag:25, reload:2, move:1.02, zoom:[60], hip:.02, ads:.008, proj:{ speed:62, grav:7, kind:'paint' }, snd:'pop', acc:0xff5dc8, len:.75, desc:'Rapid paintballs that splat colour everywhere.' },
  { id:'longbow', n:'Bow', slot:'pri', cat:'close', fire:'charge', cost:700, body:95, head:140, cycle:.3, mag:1, reload:.35, move:1.04, zoom:[56], hip:.004, charge:.9, proj:{ speed:78, grav:10, kind:'arrow' }, silent:true, snd:'bow', acc:0xc9a26b, len:.9, desc:'Hold to draw, let go to loose. A full draw flies far and hits hard.' },
  { id:'permafrost', n:'Permafrost', slot:'pri', cat:'auto', fire:'semi', cost:2000, body:34, head:52, cycle:.45, mag:8, reload:2, move:1.0, zoom:[56], hip:.012, ads:.004, proj:{ speed:46, grav:3, kind:'ice', fx:{ slow:2.2 } }, snd:'ice', acc:0x9fe6ff, len:.85, desc:'Freezing shots that slow enemies down.' },
  // ---- secondaries ----
  { id:'revolver', n:'Revolver', slot:'sec', cat:'side', fire:'semi', cost:0, body:45, head:95, cycle:.42, mag:6, reload:1.7, move:1.12, zoom:[62], hip:.018, ads:.004, snd:'pistol', col:0x2e2e33, acc:0xffd23f, len:.35, pistol:true, desc:'Six heavy shots. Finishes off wounded players.' },
  { id:'handgun', n:'Handgun', slot:'sec', cat:'side', fire:'semi', cost:0, body:20, head:36, cycle:.15, mag:12, reload:1.3, move:1.14, zoom:[62], hip:.015, ads:.004, fall:[20, 45, .7], snd:'pistol', acc:0x9aa3ad, len:.3, pistol:true, desc:'Light, fast and accurate when you tap.' },
  { id:'burstp', n:'Spray', slot:'sec', cat:'side', fire:'semi', cost:800, body:20, head:40, cycle:.42, mag:15, reload:1.5, move:1.12, zoom:[62], hip:.022, ads:.006, burst:3, gap:.06, snd:'pistol', col:0x24303a, acc:0x00e5ff, len:.33, pistol:true, desc:'Three quick rounds per pull.' },
  { id:'uzi', n:'Uzi', slot:'sec', cat:'side', fire:'auto', cost:500, body:11, head:16, cycle:.06, mag:30, reload:1.6, move:1.12, zoom:[64], hip:.04, ads:.025, fall:[10, 28, .55], snd:'smg', acc:0xffc83d, len:.45, pistol:true, desc:'Sprays fast up close.' },
  { id:'shorty', n:'Shorty', slot:'sec', cat:'side', fire:'semi', cost:700, body:15, head:21, pellets:7, cycle:.3, mag:2, reload:1.2, move:1.1, zoom:[66], hip:.075, ads:.06, fall:[5, 14, .2], snd:'shotgun', acc:0xd99a4e, len:.5, pistol:true, kick:.05, desc:'Pocket double-barrel. Point blank only.' },
  { id:'daggers', n:'Daggers', slot:'sec', cat:'side', fire:'semi', cost:900, body:45, head:100, cycle:.32, mag:4, reload:1.2, move:1.18, zoom:[62], hip:.006, proj:{ speed:48, grav:9, kind:'dagger' }, silent:true, snd:'knife', acc:0x7cff6b, len:.3, pistol:true, desc:'Throwing knives. Headshots KO. You run faster with them.' },
  { id:'flare', n:'Flare Gun', slot:'sec', cat:'side', fire:'semi', cost:600, body:28, head:40, cycle:.6, mag:1, reload:1.3, move:1.1, zoom:[62], hip:.008, proj:{ speed:44, grav:7, kind:'flare', fx:{ burn:4 } }, snd:'pop', acc:0xff8a1a, len:.35, pistol:true, desc:'Sets your target on fire.' },
  { id:'exogun', n:'Exogun', slot:'sec', cat:'side', fire:'semi', cost:1200, body:0, head:0, cycle:.34, mag:6, reload:1.6, move:1.1, zoom:[62], hip:.008, proj:{ speed:42, grav:0, kind:'orb', splash:{ r:2.4, dmg:38, kb:5, self:.25 } }, snd:'laser', acc:0x41e6ff, len:.33, pistol:true, desc:'Plasma bolts that pop in a small blast.' },
  { id:'epist', n:'Energy Pistols', slot:'sec', cat:'side', fire:'auto', cost:1500, body:12, head:19, cycle:.09, mag:36, reload:1.4, move:1.12, zoom:[62], hip:.03, ads:.015, energy:12, snd:'laser', acc:0x41e6ff, len:.3, pistol:true, beam:0x41e6ff, desc:'Rapid lasers with a self-charging battery.' },
  { id:'sling', n:'Slingshot', slot:'sec', cat:'side', fire:'semi', cost:400, body:30, head:48, cycle:.36, mag:8, reload:1.3, move:1.12, zoom:[62], hip:.01, proj:{ speed:46, grav:12, kind:'pellet', bounce:.75, bounces:2 }, silent:true, snd:'sling', acc:0xc9a26b, len:.3, pistol:true, desc:'Pellets bounce off walls twice. Trick shots!' },
  // ---- melee (slot 3; F swings it any time). Right click / ◎ uses its ability ----
  { id:'karambit', n:'Knife', slot:'mel', cat:'melee', fire:'melee', cost:0, body:55, head:55, cycle:.45, mag:0, move:1.2, zoom:[62], melee:{ range:2.5, back:100 }, snd:'knife', col:0x22222a, acc:0xff2bd6, len:.25, desc:'Run faster with it out. Backstabs KO instantly.' },
  { id:'fists', n:'Fists', slot:'mel', cat:'melee', fire:'melee', cost:0, body:34, head:34, cycle:.28, mag:0, move:1.15, zoom:[62], melee:{ range:2.2 }, snd:'punch', acc:0xffd447, len:.2, desc:'Quick punches. While held you can double jump!' },
  { id:'katana', n:'Katana', slot:'mel', cat:'melee', fire:'melee', cost:900, body:60, head:60, cycle:.5, mag:0, move:1.1, zoom:[62], melee:{ range:2.9, ability:'block' }, snd:'knife', acc:0xe6e9ef, len:.5, desc:'Right click / ◎ to block: shots from the front bounce back.' },
  { id:'scythe', n:'Scythe', slot:'mel', cat:'melee', fire:'melee', cost:1100, body:55, head:55, cycle:.6, mag:0, move:1.1, zoom:[62], melee:{ range:3.2, ability:'dash' }, snd:'knife', acc:0xb388ff, len:.6, desc:'Right click / ◎ to dash wherever you look, even upward.' },
  { id:'axe', n:'Battle Axe', slot:'mel', cat:'melee', fire:'melee', cost:1000, body:70, head:70, cycle:.85, mag:0, move:1.05, zoom:[62], melee:{ range:2.8, ability:'spin', kb:5 }, snd:'whoosh', acc:0xd94f3d, len:.6, desc:'Heavy chops. Right click / ◎ for a 360° spin attack.' },
  { id:'chainsaw', n:'Chainsaw', slot:'mel', cat:'melee', fire:'melee', auto:true, cost:1300, body:14, head:14, cycle:.1, mag:0, move:1.15, zoom:[62], melee:{ range:2.4, arc:.5 }, snd:'saw', acc:0xffc83d, len:.55, desc:'Hold to rev and shred. You move faster with it.' },
  { id:'spear', n:'Spear', slot:'mel', cat:'melee', fire:'melee', cost:700, body:50, head:50, cycle:.55, mag:0, move:1.1, zoom:[62], melee:{ range:4.2, arc:.8 }, snd:'whoosh', acc:0xc9a26b, len:.9, desc:'Pokes from far outside normal melee range.' },
  { id:'maul', n:'Maul', slot:'mel', cat:'melee', fire:'melee', cost:1200, body:85, head:85, cycle:1.1, mag:0, move:.98, zoom:[62], melee:{ range:2.8, kb:15 }, snd:'thump', acc:0x8a939d, len:.6, desc:'Slow, crushing swings that launch players away.' },
  { id:'trowel', n:'Trowel', slot:'mel', cat:'melee', fire:'melee', cost:800, body:30, head:30, cycle:.4, mag:0, move:1.1, zoom:[62], melee:{ range:2.2, ability:'wall' }, snd:'knife', acc:0xd96a3d, len:.3, desc:'Right click / ◎ to build a brick wall for instant cover.' },
  // ---- gadgets (G key or the 💣 button). n = charges, rech = seconds to get one back ----
  { id:'frag', n:'Grenade', slot:'util', cat:'util', util:{ n:2, rech:14, kind:'throw' }, proj:{ speed:21, grav:18, kind:'frag', bounce:.45, fuse:1.6, splash:{ r:5, dmg:100, kb:10, self:.5 } }, cost:0, acc:0x4f7a3a, desc:'Bounces off walls, then explodes.' },
  { id:'molotov', n:'Molotov', slot:'util', cat:'util', util:{ n:1, rech:16, kind:'throw' }, proj:{ speed:20, grav:18, kind:'molotov', area:'fire' }, cost:700, acc:0xff8a1a, desc:'Leaves a pool of fire on the floor.' },
  { id:'smoke', n:'Smoke Grenade', slot:'util', cat:'util', util:{ n:2, rech:14, kind:'throw' }, proj:{ speed:20, grav:18, kind:'can', bounce:.3, fuse:1, area:'smoke' }, cost:400, acc:0xc9ced6, desc:'A thick cloud nobody can see through. Puts out fires.' },
  { id:'flash', n:'Flashbang', slot:'util', cat:'util', util:{ n:2, rech:15, kind:'throw' }, proj:{ speed:22, grav:18, kind:'can', bounce:.35, fuse:1.1, area:'flash' }, cost:600, acc:0xffffff, desc:'A blinding flash for anyone looking at it.' },
  { id:'jpad', n:'Jump Pad', slot:'util', cat:'util', util:{ n:2, rech:12, kind:'pad' }, cost:0, acc:0x2fd3b0, desc:'Drop a spring pad that launches anyone high into the air.' },
  { id:'medkit', n:'Medkit', slot:'util', cat:'util', util:{ n:1, rech:20, kind:'heal' }, cost:0, acc:0xff5d73, desc:'Heals 60 health in a moment.' },
  { id:'horn', n:'War Horn', slot:'util', cat:'util', util:{ n:1, rech:22, kind:'horn' }, cost:500, acc:0xd9a441, desc:'You and nearby teammates run much faster for a while.' },
  { id:'warp', n:'Warpstone', slot:'util', cat:'util', util:{ n:1, rech:12, kind:'throw' }, proj:{ speed:26, grav:16, kind:'warp', warp:true }, cost:900, acc:0xb388ff, desc:'Throw it and teleport to wherever it lands.' },
  { id:'grapple', n:'Grappler', slot:'util', cat:'util', util:{ n:2, rech:8, kind:'grapple' }, cost:1000, acc:0x8a939d, desc:'Hook onto walls and high ground and zip over.' },
  { id:'freeze', n:'Freeze Ray', slot:'util', cat:'util', util:{ n:1, rech:16, kind:'freeze' }, cost:1100, acc:0x9fe6ff, desc:'Freezes an enemy solid for a moment.' },
];
for (const w of WDEF) {
  if (w.slot === 'util') Object.assign(w, { fire:'util', body:0, head:0, cycle:.5, mag:0, move:1, zoom:[62], snd:'whoosh', len:.3 });
  if (w.fire === 'melee') w.melee = Object.assign({ arc:.55 }, w.melee);
  w.col = w.col || 0x2f343c; w.zoom = w.zoom || [60];
}
// admin-only guns: never in anyone else's Armory, loot, bots or game modes (cat 'admin'); `look` borrows a gun's shape
WDEF.push(
  { id:'a_rail', n:'⚡ Overseer Rail', admin:true, look:'cannon', slot:'pri', cat:'admin', fire:'scope', cost:0, body:300, head:500, cycle:.28, mag:20, reload:.8, move:1.05, zoom:[30, 12], scopeT:.08, hip:.02, snd:'cannon', col:0x111111, acc:0xffd23f, len:1.3, pen:6, kick:.03, desc:'Admin only. One-shots anything, shoots through walls, fast scope.' },
  { id:'a_storm', n:'🌪 Storm Minigun', admin:true, look:'minigun', slot:'pri', cat:'admin', fire:'auto', cost:0, body:45, head:90, cycle:.035, mag:400, reload:.6, move:1.05, zoom:[62], hip:.012, ads:.006, snd:'mini', acc:0xff3bd4, len:1.0, desc:'Admin only. No spin-up, no slow-down, 400 rounds.' },
  { id:'a_nova', n:'💥 Nova Launcher', admin:true, look:'rpg', slot:'pri', cat:'admin', fire:'semi', cost:0, body:0, head:0, cycle:.25, mag:8, reload:.8, move:1.05, zoom:[58], hip:.005, ads:.002, proj:{ speed:60, grav:0, kind:'rocket', splash:{ r:7, dmg:200, kb:18, self:0 } }, snd:'rocket', acc:0x7a5cff, len:1.1, kick:.05, desc:'Admin only. Huge fast rockets, 8 per clip, no self-damage.' },
  { id:'a_hand', n:'👑 Judge Pistol', admin:true, look:'revolver', slot:'sec', cat:'admin', fire:'semi', cost:0, body:150, head:250, cycle:.12, mag:12, reload:.5, move:1.1, zoom:[56], hip:.01, ads:.004, snd:'revolver', acc:0xffd23f, len:.5, pistol:true, desc:'Admin only. A pistol that hits like a sniper.' },
  { id:'a_blade', n:'🗡 Void Blade', admin:true, look:'katana', slot:'mel', cat:'admin', fire:'melee', cost:0, body:999, head:999, cycle:.3, mag:0, move:1.25, zoom:[62], melee:{ range:4.2, ability:'block' }, snd:'knife', acc:0x9b5cff, len:.5, desc:'Admin only. Long reach, one hit, fast swing.' });
const WBY = {}; for (const w of WDEF) WBY[w.id] = w;
// guns shoot straighter (hitting should feel good): about 40% less spread, shotguns keep most of their spread
for (const w of WDEF) { const k = w.pellets ? .85 : .6; if (w.hip) w.hip *= k; if (w.ads) w.ads *= k; }
const isScopeGun = w => w.fire === 'scope';
const CAMOS = [
  { id:'none', n:'Factory' },
  { id:'carbon', n:'Carbon Fiber', need:{ kills:25 }, hint:'25 KOs' },
  { id:'gold', n:'Gold', need:{ hs:100 }, hint:'100 headshots' },
  { id:'neon', n:'Neon Wireframe', need:{ air:50 }, hint:'50 mid-air KOs' },
];

/* ---------- meshes ---------- */
const carbonTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#1c1c22' : '#2b2b33'; g.fillRect(x * 8, y * 8, 8, 8); } const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return t; })();
const CMC = {};
const cmat = (c, m, r) => CMC[c + '_' + m + '_' + r] || (CMC[c + '_' + m + '_' + r] = new (SET.q >= 1 ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial)(SET.q >= 1 ? { color:c, metalness:m || 0, roughness:r == null ? .5 : r } : { color:c }));
const cglow = c => CMC['g' + c] || (CMC['g' + c] = new THREE.MeshBasicMaterial({ color:c }));
function camoTint(camo, c) { return camo === 'gold' ? 0xf0c040 : camo === 'carbon' ? 0x2b2b33 : c; }
// chunky stylised models for weapons that are not in the gun pack: built in metres, barrel along -z
function customMesh(w, camo) {
  const g = new THREE.Group(), A = cmat(camoTint(camo, w.acc), .15, .45), D = cmat(0x2f343c, .35, .5), L = cmat(0xa3abb5, .6, .3), W = cmat(0x8a5632, 0, .6);
  const box = (sx, sy, sz, m, x, y, z, rx) => { const o = new THREE.Mesh(chamferBox(sx, sy, sz, Math.min(sx, sy, sz) * .18), m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; g.add(o); return o; };
  const cyl = (r0, r1, h, m, x, y, z, ax, seg) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg || 12), m); o.position.set(x, y, z); if (ax === 'z') o.rotation.x = Math.PI / 2; if (ax === 'x') o.rotation.z = Math.PI / 2; g.add(o); return o; };
  let grip = [.0, -.08], fore = [.3, -.05], muz = .6;
  switch (w.look || w.id) {
    case 'rpg': cyl(.075, .075, 1.15, A, 0, .05, -.25, 'z', 14); cyl(.1, .08, .2, D, 0, .05, -.86, 'z'); cyl(.09, .1, .14, D, 0, .05, .36, 'z'); box(.05, .14, .06, D, 0, -.07, .02, -.3); box(.05, .12, .06, D, 0, -.06, -.3); box(.03, .06, .14, L, -.09, .12, -.15); const tip = cyl(.0, .06, .18, cmat(0x6bcf3a, .1, .5), 0, .05, -1.0, 'z'); tip.rotation.x = -Math.PI / 2; grip = [0, -.1]; fore = [.32, -.08]; muz = 1.05; break;
    case 'glauncher': cyl(.07, .07, .5, D, 0, .04, -.3, 'z', 12); cyl(.1, .1, .22, A, 0, .02, -.05, 'z', 8); box(.07, .1, .32, A, 0, .02, .22); box(.05, .14, .06, D, 0, -.08, .08, -.3); box(.05, .1, .05, D, 0, -.05, -.32); grip = [-.08, -.12]; fore = [.32, -.06]; muz = .56; break;
    case 'minigun': for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; cyl(.022, .022, .8, L, Math.cos(a) * .055, .02 + Math.sin(a) * .055, -.45, 'z', 6); } cyl(.1, .1, .08, D, 0, .02, -.75, 'z'); cyl(.1, .1, .08, D, 0, .02, -.2, 'z'); box(.2, .2, .36, A, 0, .0, .1); box(.05, .14, .06, D, 0, -.15, .1, -.2); box(.04, .04, .3, D, 0, .14, .02); grip = [-.1, -.17]; fore = [.1, .14]; muz = .86; g.userData.spin = g.children.slice(0, 6); break;
    case 'flamer': box(.08, .1, .55, A, 0, 0, -.12); cyl(.035, .045, .42, D, 0, .02, -.58, 'z'); cyl(.06, .06, .05, L, 0, .02, -.8, 'z'); cyl(.06, .06, .28, cmat(0xd94f3d, .2, .4), 0, -.12, .02, 'z'); box(.05, .14, .06, D, 0, -.1, .14, -.3); grip = [-.14, -.12]; fore = [.35, -.06]; muz = .84; break;
    case 'longbow': { const B = cmat(camoTint(camo, 0x8a5632), 0, .55); for (const s of [-1, 1]) { const o = box(.035, .55, .05, B, 0, s * .27, -.04); o.rotation.x = s * .35; } box(.04, .14, .05, cmat(0x3a2a1e, 0, .7), 0, 0, 0); const str = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, 1.02, 4), cglow(0xe8e2d4)); str.position.set(0, 0, .1); g.add(str); g.userData.string = str; grip = [0, 0]; fore = null; muz = .1; break; }
    case 'daggers': box(.02, .03, .22, L, 0, 0, -.14); box(.03, .04, .1, cmat(0x22262c, .2, .6), 0, 0, .03); box(.07, .02, .02, A, 0, 0, -.02); grip = [0, 0]; fore = null; muz = .25; break;
    case 'sling': { const B = cmat(0x8a5632, 0, .6); box(.035, .16, .035, B, 0, -.05, 0); for (const s of [-1, 1]) { const o = box(.03, .13, .03, B, s * .05, .08, 0); o.rotation.z = -s * .4; } const band = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .14, 4), cmat(0xd94f3d, 0, .5)); band.rotation.z = Math.PI / 2; band.position.set(0, .14, .02); g.add(band); grip = [0, -.06]; fore = null; muz = .1; break; }
    case 'katana': box(.03, .03, .78, L, 0, 0, -.5); box(.09, .025, .05, A, 0, 0, -.1); box(.035, .035, .24, cmat(0x22262c, 0, .7), 0, 0, .04); grip = [0, 0]; fore = [-.12, 0]; muz = .9; break;
    case 'scythe': cyl(.02, .02, 1.3, cmat(0x3a2a1e, 0, .6), 0, 0, -.35, 'z', 8); { const bl = box(.02, .1, .55, cmat(camoTint(camo, 0xb388ff), .4, .3), 0, .25, -1.0); bl.rotation.x = -.9; } grip = [0, 0]; fore = [.35, 0]; muz = 1.0; break;
    case 'axe': cyl(.025, .025, .9, cmat(0x5a3d24, 0, .6), 0, 0, -.2, 'z', 8); box(.04, .34, .26, A, 0, .02, -.62); box(.05, .1, .1, L, 0, .02, -.62); grip = [0, 0]; fore = [.25, 0]; muz = .7; break;
    case 'chainsaw': box(.12, .16, .3, A, 0, 0, .05); box(.03, .1, .55, L, 0, -.01, -.38); box(.05, .05, .2, D, 0, .12, .05); box(.04, .12, .05, D, 0, -.1, .16, -.3); grip = [-.12, -.12]; fore = [.06, .12]; muz = .65; g.userData.saw = true; break;
    case 'spear': cyl(.018, .018, 1.7, cmat(0x8a5632, 0, .6), 0, 0, -.45, 'z', 8); { const h = cyl(0, .05, .24, L, 0, 0, -1.41, 'z', 4); h.rotation.x = -Math.PI / 2; } box(.06, .02, .04, A, 0, 0, -1.25); grip = [0, 0]; fore = [.4, 0]; muz = 1.5; break;
    case 'maul': cyl(.025, .025, .95, cmat(0x5a3d24, 0, .6), 0, 0, -.25, 'z', 8); box(.22, .22, .38, cmat(camoTint(camo, 0x8a939d), .5, .35), 0, 0, -.72, 0); box(.24, .06, .4, A, 0, 0, -.72); grip = [0, 0]; fore = [.25, 0]; muz = .8; break;
    case 'trowel': box(.02, .13, .17, L, 0, .02, -.2); box(.03, .03, .1, D, 0, 0, -.07); box(.035, .035, .12, A, 0, 0, .04); grip = [0, 0]; fore = null; muz = .3; break;
    case 'fists': grip = [0, 0]; fore = null; muz = .1; break;
    default: if (w.slot !== 'util') { box(.07, .1, .5, A, 0, 0, -.12); cyl(.02, .02, .35, D, 0, .01, -.5, 'z'); box(.05, .13, .06, D, 0, -.1, .05, -.3); box(.06, .1, .2, D, 0, -.01, .2); grip = [-.05, -.12]; fore = [.25, -.05]; muz = .67; break; }
    {  // gadgets in the hand
      if (w.id === 'medkit') { box(.2, .14, .14, cmat(0xffffff, 0, .5), 0, 0, -.05); box(.12, .03, .145, cmat(0xff3b5c, 0, .5), 0, 0, -.05); box(.03, .12, .145, cmat(0xff3b5c, 0, .5), 0, 0, -.05); }
      else if (w.id === 'jpad') { cyl(.13, .14, .05, D, 0, 0, -.05, null, 16); cyl(.1, .1, .02, A, 0, .035, -.05, null, 16); }
      else if (w.id === 'horn') { const h = cyl(.012, .09, .32, cmat(0xd9a441, .7, .3), 0, 0, -.12, 'z', 12); h.rotation.x = -Math.PI / 2; }
      else if (w.id === 'grapple' || w.id === 'freeze') { box(.1, .1, .22, A, 0, 0, -.05); cyl(.03, .03, .14, D, 0, .02, -.22, 'z'); }
      else projMesh(w.proj ? w.proj.kind : 'frag', g);
      grip = [0, -.06]; fore = null; muz = .2;
    }
  }
  // melee weapons are held raised so you can see the blade
  if (w.fire === 'melee' && w.id !== 'fists' && w.id !== 'chainsaw') { const r = new THREE.Group(); while (g.children.length) r.add(g.children[0]); r.rotation.x = w.id === 'spear' ? .25 : .95; g.add(r); fore = null; }
  g.userData.muz = muz; g.userData.grip = grip; g.userData.fore = fore; g.userData.s = 1; g.userData.custom = true;
  return g;
}
function gunMesh(w, camo, third) {
  const g = customMesh(w, camo);
  if (!third && typeof fpArms === 'function') fpArms(g, { s:1, grip:g.userData.grip, fore:g.userData.fore, knife:!g.userData.fore || w.fire === 'melee' || w.fire === 'util' });
  if (!third) g.traverse(o => { if (o.isMesh) o.renderOrder = 10; });
  return g;
}

/* ---------- weapon state ---------- */
const WEAP = {
  slots:['scout', 'revolver', 'karambit'], slot:0, ammo:{}, cd:0, reloadT:0, holdT:0, holding:false, scope:0, zoomLvl:0, burstQ:0, burstT:0, vm:null, vmW:null, swapT:0, recoil:0, meleeT:0,
  util:'frag', utilN:2, utilT:0, spin:0, charge:0, heatT:0, abilT:0, block:0, aimWas:false, flameNet:0,
  cur() { return WBY[this.slots[this.slot]] || WBY.scout; },
  scoped() { return this.scope > .5 && isScopeGun(this.cur()); },
  scopeK() { return this.scope; },
};
const VM = new THREE.Group(); vmScene.add(VM); vmScene.add(vmCam);
const FLASH = new THREE.Sprite(new THREE.SpriteMaterial({ map:(() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(.3, 'rgba(255,190,80,.8)'); gr.addColorStop(1, 'rgba(255,120,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })(), transparent:true, blending:THREE.AdditiveBlending, depthWrite:false }));
FLASH.scale.setScalar(.25); FLASH.visible = false; vmScene.add(FLASH); FLASH.material.blending = THREE.AdditiveBlending; FLASH.material.depthWrite = false; FLASH.material.depthTest = false;
// a star-shaped flash on top of the round glow, and a short light that lights the gun and hands
const FLASH2 = new THREE.Sprite(new THREE.SpriteMaterial({ map:(() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.translate(64, 64);
  for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); const gr = g.createLinearGradient(0, 0, 60, 0); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(.5, 'rgba(255,190,80,.7)'); gr.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -7); g.lineTo(62, 0); g.lineTo(0, 7); g.fill(); }
  return new THREE.CanvasTexture(cv); })(), transparent:true, depthWrite:false, depthTest:false, blending:THREE.AdditiveBlending }));
FLASH2.visible = false; vmScene.add(FLASH2); FLASH.renderOrder = FLASH2.renderOrder = 20;
const VMLIGHT = new THREE.PointLight(0xffb85c, 0, 1.6, 2); vmScene.add(VMLIGHT);
const vmSmall = w => w.pistol || w.fire === 'melee' || w.fire === 'util';
function equipVM() {
  const w = WEAP.cur(); if (WEAP.vm) { VM.remove(WEAP.vm); disposeTree(WEAP.vm); }
  WEAP.vm = gunMesh(w, PROG.camoFor(w.id)); WEAP.vm.scale.setScalar((vmSmall(w) ? .6 : .42) * (typeof BLCFG !== 'undefined' && BLCFG[w.id] && ASSETS.blasters ? (vmSmall(w) ? .7 : .62) : 1)); WEAP.vmW = w.id; VM.add(WEAP.vm);   // the chunky blasters sit a little smaller
  WEAP.swapT = .2; WEAP.scope = 0; WEAP.holding = false; WEAP.spin = 0; WEAP.charge = 0; WEAP.burstQ = 0;
  if (WEAP.ammo[w.id] == null) WEAP.ammo[w.id] = w.mag;
  HUD.weapon();
}
function resetWeapons(oitc) {
  WEAP.ammo = {}; WEAP.cd = 0; WEAP.reloadT = 0; WEAP.burstQ = 0; WEAP.slot = 0; WEAP.holding = false; WEAP.scope = 0; WEAP.spin = 0; WEAP.charge = 0; WEAP.block = 0;
  const L = PROG.loadout(), R = G.rules;
  let pri = L.primary, sec = L.secondary, mel = L.melee || 'karambit';
  if (R.only) pri = R.only;
  if (R.gungame) { WEAP.slots = [ggWeapon(M.score('me').k)]; }
  else if (oitc) WEAP.slots = [pri, 'karambit'];
  else WEAP.slots = [pri, sec, mel];
  WEAP.util = oitc || R.gungame ? null : (L.util || 'frag'); WEAP.utilN = WEAP.util ? WBY[WEAP.util].util.n : 0; WEAP.utilT = 0;
  for (const id of WEAP.slots) WEAP.ammo[id] = WBY[id].mag;
  if (oitc) WEAP.ammo[pri] = 1;
  equipVM(); HUD.util && HUD.util();
}
function setSlot(i) { if (i === WEAP.slot || i >= WEAP.slots.length) return; WEAP.lastSlot = WEAP.slot; WEAP.slot = i; WEAP.reloadT = 0; WEAP.bufT = 0; equipVM(); }

/* ---------- shooting (shared by you and the bots) ---------- */
const _dir = new V3(), _q = new THREE.Quaternion(), _eul = new THREE.Euler(0, 0, 0, 'YXZ');
function aimDir(spread) {
  _eul.set(ME.pitch + CAMK.kick, ME.yaw + CAMK.yawKick, 0); _dir.set(0, 0, -1).applyEuler(_eul);
  if (spread > 0) spreadDir(_dir, spread);
  return _dir.clone();
}
function spreadDir(d, spread) {
  const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
  const right = new V3(-d.z, 0, d.x).normalize(); if (right.lengthSq() < .01) right.set(1, 0, 0);
  const up = new V3().crossVectors(right, d).normalize();
  return d.addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
}
// where the barrel tip is in the world (from the gun model's real muzzle, so tracers leave the barrel)
function muzzleWorld() { const w = WEAP.cur(); if (WEAP.vm && _mz.lengthSq() > 0) return _mz.clone().multiplyScalar(1.15).applyQuaternion(camera.quaternion).add(camera.position); _eul.set(ME.pitch, ME.yaw, 0); return camera.position.clone().add(new V3(.14, -.12, -.5 - (w.len || .5) * .4).applyEuler(_eul)); }
// generic hitscan: returns { ent, head, d, point, walls }
function hitscan(org, dir, maxD, shooterId, pen) {
  const wallHits = rayWorld(org, dir, maxD, true);
  let wallsPassed = 0, limit = maxD;
  for (const h of wallHits) { if (pen && wallsPassed < pen && h.s.pen && !h.inside && !h.s.floor) { wallsPassed++; continue; } limit = h.d; break; }
  let best = null;
  for (const e of M.ents.values()) {
    if (!e.alive || e.id === shooterId || (G.rules.teams && shooterId && M.sameTeam(e.id, shooterId))) continue;
    const ey = e.pos.y + e.eyeH, hc = new V3(e.pos.x, ey, e.pos.z);
    const big = !isBotId(shooterId);   // players get forgiving hitboxes: near misses still count
    const th = raySphere(org, dir, hc, big ? .31 : .23, limit);
    const tb = rayCyl(org, dir, e.pos.x, e.pos.z, big ? .47 : .34, e.pos.y, ey - (big ? .1 : .16), limit);
    let t = -1, head = false;
    if (th >= 0 && (tb < 0 || th <= tb + .05)) { t = th; head = true; } else if (tb >= 0) t = tb;
    if (t >= 0 && (!best || t < best.d)) best = { ent:e, head, d:t };
  }
  const walls = best ? wallHits.filter(h => h.d < best.d && h.s.pen && !h.s.floor).length : wallsPassed;
  if (best) { best.point = org.clone().addScaledVector(dir, best.d); best.walls = walls; return best; }
  const end = limit < maxD ? limit : maxD;
  const wh = wallHits.find(h => h.d >= limit - 1e-4);
  return { ent:null, d:end, point:org.clone().addScaledVector(dir, end), wall:limit < maxD, walls:wallsPassed, n:wh && wh.n };
}
const falloff = (w, d) => !w.fall ? 1 : d <= w.fall[0] ? 1 : d >= w.fall[1] ? w.fall[2] : lerp(1, w.fall[2], (d - w.fall[0]) / (w.fall[1] - w.fall[0]));
function dmgBoost(id) { const e = id === 'me' ? ME : M.ents.get(id); return e && e.boostT > 0 ? 1.5 : 1; }
// fires one trigger pull of weapon w from org along dir (spread already applied for single shots)
function fireShot(owner, w, org, dir, mz, spread, power) {
  if (owner !== 'me' && typeof radarPing === 'function' && Math.hypot(org.x - ME.pos.x, org.z - ME.pos.z) < 180) radarPing(org.x, org.z);
  if (owner !== 'me' && !w.silent) { const fe = M.ents.get(owner); if (fe) fe.firedAt = performance.now(); }
  const air = owner === 'me' ? !ME.onGround : !(M.ents.get(owner) || {}).onGround;
  if (w.proj) {
    const sp = w.proj.speed * (power == null ? 1 : lerp(.35, 1, power));
    spawnProj(owner, w, org.clone().addScaledVector(dir, .6), dir.clone().multiplyScalar(sp), power);
    M.netFx({ k:'shot', w:w.id, o:[org.x, org.y, org.z], d:[dir.x, dir.y, dir.z], p:power == null ? undefined : r2(power), by:owner === 'me' ? undefined : owner });
    return;
  }
  const n = w.pellets || 1, acc = new Map();
  for (let i = 0; i < n; i++) {
    const d = n > 1 ? spreadDir(dir.clone(), spread) : dir;
    const h = hitscan(org, d, 300, owner, w.pen || 0);
    if (n === 1 || i % 2 === 0) tracer(mz, h.point, w.beam || (w.rail ? 0x7cf7ff : w.chain ? 0x8fb4ff : 0xfff2a8), w.beam ? .12 : w.rail ? .5 : n > 1 ? .1 : .2);
    // online: one tracer per pull carries the sound; fast guns send every other shot, shotguns three pellets
    if ((n === 1 && (w.cycle >= .08 || (NET.trN = (NET.trN || 0) + 1) % 2)) || (n > 1 && i % 3 === 0))
      M.netFx({ k:'tr', w:w.id, s:i === 0 ? 1 : undefined, a:[r2(mz.x), r2(mz.y), r2(mz.z)], b:[r2(h.point.x), r2(h.point.y), r2(h.point.z)], by:owner === 'me' ? undefined : owner });
    if (h.ent) {
      let dmg = (h.head ? w.head : w.body) * falloff(w, h.d) * dmgBoost(owner); if (h.walls) dmg *= Math.pow(.72, h.walls);
      const a = acc.get(h.ent) || { dmg:0, head:false, d:h.d, walls:h.walls, p:h.point }; a.dmg += dmg; a.head = a.head || h.head; acc.set(h.ent, a);
    } else { if (h.d < 299 && (n === 1 || i % 2 === 0)) bulletHole(h.point, h.n); if (n === 1 || i % 3 === 0) { burst(h.point, 0xfff2a8, n > 1 ? 3 : 7, 4.5, .3, .6); burst(h.point, 0x8a8f99, n > 1 ? 1 : 3, 1.5, .5, 1.2); } }
  }
  for (const [e, a] of acc) {
    M.damage(owner, e.id, Math.round(a.dmg), { head:a.head, dist:a.d, w:w.id, air, walls:a.walls });
    burst(a.p, a.head ? 0xffd23f : 0x00e5ff, a.head ? 10 : 6, 5, .35);
    if (w.chain) chainLightning(e, w, owner);
  }
}
function chainLightning(from, w, owner) {
  let src = from, hit = [from.id];
  for (let i = 0; i < w.chain.n; i++) {
    let next = null, nd = w.chain.r;
    for (const e of M.ents.values()) { if (!e.alive || hit.includes(e.id) || e.id === owner || (G.rules.teams && M.sameTeam(e.id, owner))) continue; const d = e.pos.distanceTo(src.pos); if (d < nd) { nd = d; next = e; } }
    if (!next) break;
    const a = src.pos.clone().setY(src.pos.y + 1.1), b = next.pos.clone().setY(next.pos.y + 1.1);
    zap(a, b); M.netFx({ k:'zap', a:[a.x, a.y, a.z], b:[b.x, b.y, b.z] });
    M.damage(owner, next.id, w.chain.dmg, { head:false, dist:0, w:w.id, chain:true });
    hit.push(next.id); src = next;
  }
}
function zap(a, b, col) {
  const pts = [a.clone()]; const n = 8;
  for (let i = 1; i < n; i++) { const p = a.clone().lerp(b, i / n); p.x += rnd(-.35, .35); p.y += rnd(-.35, .35); p.z += rnd(-.35, .35); pts.push(p); }
  pts.push(b.clone());
  for (let i = 0; i < pts.length - 1; i++) tracer(pts[i], pts[i + 1], col || 0x8fb4ff, .3);
}
// flamethrower: a cone of fire in front of the shooter
function flameCone(owner, w, org, dir) {
  for (const e of M.ents.values()) {
    if (!e.alive || e.id === owner || (G.rules.teams && M.sameTeam(e.id, owner))) continue;
    const c = e.pos.clone().setY(e.pos.y + 1), to = c.clone().sub(org), d = to.length();
    if (d > w.flame.range || to.divideScalar(d).dot(dir) < .9 - (1.5 / Math.max(d, 1.5)) * .12) continue;
    if (!lineOfSight(org, c)) continue;
    M.damage(owner, e.id, Math.round(w.body * dmgBoost(owner)), { head:false, dist:d, w:w.id, fx:{ burn:w.flame.burn } });
  }
  flameFx(org, dir);
}

/* ---------- projectiles ---------- */
const PROJ = [];
const PGEO = {};
function projMesh(kind, parent) {
  const m = (g, mat) => { const o = new THREE.Mesh(g, mat); (parent || scene).add(o); return o; };
  let o;
  if (kind === 'rocket') { o = m(PGEO.rk || (PGEO.rk = new THREE.CylinderGeometry(.06, .06, .5, 8).rotateX(Math.PI / 2)), cmat(0x6bcf3a, .1, .5)); }
  else if (kind === 'grenade' || kind === 'frag') o = m(PGEO.gr || (PGEO.gr = new THREE.SphereGeometry(.09, 10, 8)), cmat(0x4f7a3a, .2, .5));
  else if (kind === 'paint') o = m(PGEO.pt || (PGEO.pt = new THREE.SphereGeometry(.05, 8, 6)), cglow(pick([0xff5dc8, 0x4ade80, 0x4ea1ff, 0xffc83d, 0xff8a3d])));
  else if (kind === 'ice') o = m(PGEO.ic || (PGEO.ic = new THREE.OctahedronGeometry(.1)), cglow(0x9fe6ff));
  else if (kind === 'flare') o = m(PGEO.fl || (PGEO.fl = new THREE.SphereGeometry(.07, 8, 6)), cglow(0xff8a1a));
  else if (kind === 'orb') o = m(PGEO.ob || (PGEO.ob = new THREE.SphereGeometry(.1, 10, 8)), cglow(0x41e6ff));
  else if (kind === 'pellet') o = m(PGEO.pl || (PGEO.pl = new THREE.SphereGeometry(.045, 6, 5)), cmat(0x8a939d, .4, .4));
  else if (kind === 'dagger') o = m(PGEO.dg || (PGEO.dg = new THREE.BoxGeometry(.03, .03, .3)), cmat(0xd8dde6, .7, .3));
  else if (kind === 'arrow') o = m(PGEO.ar || (PGEO.ar = new THREE.CylinderGeometry(.012, .012, .7, 5).rotateX(Math.PI / 2)), cmat(0x8a5632, 0, .6));
  else if (kind === 'molotov') o = m(PGEO.mo || (PGEO.mo = new THREE.CylinderGeometry(.05, .06, .2, 8)), cmat(0x6b8f3a, .1, .2));
  else if (kind === 'can') o = m(PGEO.cn || (PGEO.cn = new THREE.CylinderGeometry(.06, .06, .16, 10)), cmat(0xc9ced6, .5, .4));
  else if (kind === 'warp') o = m(PGEO.wp || (PGEO.wp = new THREE.IcosahedronGeometry(.1)), cglow(0xb388ff));
  else o = m(PGEO.bt || (PGEO.bt = new THREE.CylinderGeometry(.015, .015, .55, 6).rotateX(Math.PI / 2)), cmat(0xe0a020, .3, .4));
  return o;
}
function spawnProj(owner, w, pos, vel, power) {
  // if the muzzle is poking through a wall, start the projectile on the near side of it
  const L = vel.length(); if (L > 0) { const dn = vel.clone().divideScalar(L), back = pos.clone().addScaledVector(dn, -.6), wh = rayWorld(back, dn, .6); if (wh) pos.copy(back).addScaledVector(dn, Math.max(0, wh.d - .08)); }
  const p = { pos, vel, w, owner, t:0, power:power == null ? 1 : power, bounces:0, mesh:projMesh(w.proj.kind) };
  p.mesh.position.copy(pos); PROJ.push(p); return p;
}
function projTick(dt) {
  for (let i = PROJ.length - 1; i >= 0; i--) {
    const p = PROJ[i], P = p.w.proj; p.t += dt;
    const g = (P.grav || 0) * (G.rules.gravity || 1);
    const step = p.vel.clone().multiplyScalar(dt); step.y -= .5 * g * dt * dt;
    const L = step.length(); if (L < 1e-6) { p.t += 0; }
    const d = step.clone().divideScalar(L || 1);
    const h = hitscan(p.pos, d, L, p.owner, 0);
    const mine = M.owns(p.owner);
    let done = false;
    if (h.ent) {
      if (P.splash || P.area || P.warp) { p.pos.copy(h.point); done = projEnd(p, null); }
      else {
        const pw = P.kind === 'arrow' ? lerp(.4, 1, p.power) : 1;
        if (mine) M.damage(p.owner, h.ent.id, Math.round((h.head ? p.w.head : p.w.body) * pw * dmgBoost(p.owner)), { head:h.head, dist:p.t * P.speed, w:p.w.id, air:p.owner === 'me' && !ME.onGround, fx:P.fx });
        burst(h.point, P.kind === 'paint' ? p.mesh.material.color.getHex() : 0xffd23f, 8, 4, .3); done = true;
      }
    } else if (h.d < L - 1e-4) {
      const n = h.n || new V3(0, 1, 0);
      if (P.bounce && (!P.bounces || p.bounces < P.bounces) && !(P.impact && false)) {
        p.pos.copy(h.point).addScaledVector(n, .05); const vn = p.vel.dot(n); p.vel.addScaledVector(n, -2 * vn).multiplyScalar(P.bounce); p.bounces++;
        if (P.kind === 'pellet') sfxAt('click', p.pos, .4); else sfxAt('land', p.pos, .3);
        if (p.vel.length() < 1.2 && n.y > .5) { p.vel.set(0, 0, 0); p.rest = true; }
        if (P.bounces && p.bounces >= P.bounces) done = true;
      } else if (P.splash || P.area || P.warp) { p.pos.copy(h.point).addScaledVector(n, .1); done = projEnd(p, n); }
      else {
        if (P.kind === 'paint') splat(h.point, n, p.mesh.material.color.getHex());
        else if (P.kind === 'bolt' || P.kind === 'arrow' || P.kind === 'dagger') { p.mesh.position.copy(h.point); const mm = p.mesh; setTimeout(() => mm.removeFromParent(), 4000); p.mesh = null; }
        burst(h.point, 0xffd23f, 4, 2, .25, .6); done = true;
      }
    }
    if (!done) {
      if (!p.rest) { p.pos.add(step); p.vel.y -= g * dt; }
      if (p.mesh) { p.mesh.position.copy(p.pos); if (p.vel.lengthSq() > .01) p.mesh.quaternion.setFromUnitVectors(new V3(0, 0, -1), p.vel.clone().normalize()); }
      if (P.kind === 'rocket' && Math.random() < .7) burst(p.pos, 0xd8dde6, 1, .6, .5, 1.4);
      if (P.kind === 'flare' && Math.random() < .5) burst(p.pos, 0xff8a1a, 1, .5, .3, .7);
      if (P.fuse && p.t >= P.fuse) done = projEnd(p, new V3(0, 1, 0));
      if (p.t > 8 || p.pos.y < WORLD.killY - 5 || Math.abs(p.pos.x) > WORLD.hx + 4 || Math.abs(p.pos.z) > WORLD.hz + 4) done = true;   // never leaves the arena
    }
    if (done) { if (p.mesh) p.mesh.removeFromParent(); PROJ.splice(i, 1); }
  }
}
// a projectile goes off: explosion, a gadget effect or a warp
function projEnd(p, n) {
  const P = p.w.proj, mine = M.owns(p.owner);
  if (P.splash) explode(p.pos, p.owner, p.w, mine);
  if (P.area) areaFx(P.area, p.pos, p.owner, p.w);
  if (P.warp && p.owner === 'me' && ME.alive) { const y = floorAt(p.pos.x, p.pos.z, p.pos.y + 1, .3); ME.pos.set(p.pos.x, Math.max(y, p.pos.y - 1.2), p.pos.z); pushOut(ME.pos, 1.8, .36, .55); ME.vel.set(0, 0, 0); burst(ME.pos.clone().setY(ME.pos.y + 1), 0xb388ff, 18, 4, .6, 1); sfx('pad', .6); }
  else if (P.warp) burst(p.pos, 0xb388ff, 18, 4, .6, 1);
  return true;
}
function explode(pos, owner, w, mine) {
  const S = w.proj.splash;
  burst(pos, 0xffb020, 18, 8, .5, 1.6); burst(pos, 0xff5d3a, 10, 6, .4, 1.2); burst(pos, 0x55595f, 8, 3, 1, 2);
  boomFlash(pos, S.r); sfxAt('boom', pos, 1);
  const dd = camera.position.distanceTo(pos); if (dd < S.r * 3) CAMK.shake = Math.max(CAMK.shake || 0, (1 - dd / (S.r * 3)) * .6);
  if (!mine) return;
  for (const e of M.ents.values()) {
    if (!e.alive) continue;
    const c = e.pos.clone().setY(e.pos.y + .9), d = c.distanceTo(pos); if (d > S.r) continue;
    if (!lineOfSight(pos.clone().setY(pos.y + .2), c) && !lineOfSight(pos.clone().setY(pos.y + 1), c)) continue;
    const k = 1 - d / S.r * .65, push = c.clone().sub(pos).setY(0).normalize().multiplyScalar(S.kb * k); push.y = S.kb * .7 * k + 2;
    const self = e.id === owner;
    if (self) { e.vel.add(push); if (e === ME) ME.onGround = false; }
    if (G.rules.teams && !self && M.sameTeam(e.id, owner)) continue;
    const dmg = Math.round(S.dmg * k * (self ? S.self : 1) * dmgBoost(owner));
    M.damage(owner, e.id, dmg, { head:false, dist:pos.distanceTo(e.pos), w:w.id, splash:true, fx:self ? undefined : { kb:[r2(push.x), r2(push.y), r2(push.z)] } });
  }
}

/* ---------- melee ---------- */
function meleeSwing(w, quick) {
  const M_ = w.melee || { range:2.2, arc:.55 };
  WEAP.cd = quick ? .5 : w.cycle; WEAP.meleeT = .3; sfx(w.snd || 'knife', .7);
  const org = camera.position.clone(), dir = aimDir(0);
  let best = null, bd = M_.range;
  for (const e of M.ents.values()) {
    if (!e.alive || e.id === 'me' || (G.rules.teams && M.sameTeam(e.id, 'me'))) continue;
    const c = e.pos.clone().setY(e.pos.y + 1), to = c.clone().sub(org), d = to.length();
    if (d < bd + .4 && to.normalize().dot(dir) > M_.arc && (lineOfSight(org, c) || lineOfSight(org, c.clone().setY(e.pos.y + e.eyeH)))) { bd = d; best = e; }
  }
  if (best) {
    const back = new V3(Math.sin(best.yaw), 0, Math.cos(best.yaw)).dot(new V3(Math.sin(ME.yaw), 0, Math.cos(ME.yaw))) > .4;
    const dmg = M_.back && back ? M_.back : w.body;
    const kb = M_.kb ? dir.clone().setY(0).normalize().multiplyScalar(M_.kb).setY(M_.kb * .6) : null;
    M.damage('me', best.id, Math.round(dmg * dmgBoost('me')), { head:false, dist:bd, w:w.id, melee:true, fx:kb ? { kb:[r2(kb.x), r2(kb.y), r2(kb.z)] } : undefined });
    burst(best.pos.clone().setY(best.pos.y + 1.1), w.acc || 0xff2bd6, 8, 4, .3);
  }
  M.netFx({ k:'shot', w:w.id, o:[r2(ME.pos.x), r2(ME.pos.y + 1), r2(ME.pos.z)] });
  if (!w.auto) { const f = new V3(-Math.sin(ME.yaw), 0, -Math.cos(ME.yaw)); ME.vel.addScaledVector(f, ME.onGround ? 2.5 : 1); }
}
function meleeAbility(w) {
  const ab = w.melee && w.melee.ability; if (!ab || WEAP.abilT > 0 || !ME.alive) return;
  if (ab === 'block') { WEAP.block = .9; WEAP.abilT = 2.4; sfx('click', .6); }
  else if (ab === 'dash') { const d = aimDir(0); ME.vel.copy(d.multiplyScalar(19)); ME.vel.y = Math.max(ME.vel.y, 3); ME.onGround = false; WEAP.abilT = 2.6; sfx('slide', .8); burst(ME.pos.clone().setY(ME.pos.y + 1), w.acc, 10, 3, .4); }
  else if (ab === 'spin') {
    WEAP.abilT = 4.5; WEAP.meleeT = .6; sfx('whoosh', 1);
    for (const e of M.ents.values()) { if (!e.alive || e === ME || (G.rules.teams && M.sameTeam(e.id, 'me'))) continue; if (e.pos.distanceTo(ME.pos) < 3.4) M.damage('me', e.id, 55, { head:false, dist:2, w:w.id, melee:true }); }
    burst(ME.pos.clone().setY(ME.pos.y + 1), w.acc, 16, 6, .35);
  }
  else if (ab === 'wall') {
    const f = new V3(-Math.sin(ME.yaw), 0, -Math.cos(ME.yaw)), c = ME.pos.clone().addScaledVector(f, 2.4);
    const y = floorAt(c.x, c.z, ME.pos.y + 1, .5); buildWall(c.x, y, c.z, ME.yaw, 'me'); M.netFx({ k:'wall', p:[r2(c.x), r2(y), r2(c.z)], y:r2(ME.yaw) }); WEAP.abilT = 6;
  }
}

/* ---------- reload, ammo, the per-frame weapon logic ---------- */
function startReload() {
  const w = WEAP.cur(); if (w.fire === 'melee' || w.energy || G.rules.oitc || WEAP.reloadT > 0 || WEAP.ammo[w.id] >= w.mag) return;
  WEAP.reloadT = w.reload; WEAP.scope = 0; WEAP.holding = false; WEAP.spin = 0; sfx('click', .5); HUD.ammo();
}
function useAmmo(w) { if (!G.rules.infinite || G.rules.oitc) WEAP.ammo[w.id]--; if (w.energy) WEAP.heatT = .55; }
function playerShot(w, spread, power) {
  if (WEAP.ammo[w.id] <= 0) return false;
  useAmmo(w);
  const org = camera.position.clone(), mz = muzzleWorld(), dir = aimAssistDir(org, aimDir(0), w);
  if (!w.pellets && spread > 0) spreadDir(dir, spread * (AIMA.locked ? .5 : 1));
  sfx(w.snd, w.silent ? .35 : 1);
  const kick = w.kick || (w.bolt ? .055 : w.id === 'cannon' ? .1 : w.fire === 'auto' || w.fire === 'spin' ? .009 : w.pellets ? .05 : .03);
  CAMK.kick += kick * (WEAP.scope > .5 ? .7 : 1); CAMK.yawKick += rnd(-.4, .4) * kick; CAMK.punch = Math.min(1, CAMK.punch + kick * 9);
  WEAP.recoil = w.fire === 'spin' ? .35 : 1; vmKick(w);
  if (!w.silent && !w.proj) { WEAP.flashT = .045; const fs = w.pellets ? 1.5 : w.id === 'cannon' || w.bolt ? 1.4 : w.fire === 'auto' ? .85 : 1;
    FLASH.material.rotation = Math.random() * 6; FLASH.scale.setScalar(rnd(.17, .23) * fs); FLASH2.material.rotation = Math.random() * 6; FLASH2.scale.setScalar(rnd(.2, .3) * fs); VMLIGHT.intensity = 3.2 * fs; }
  fireShot('me', w, w.proj ? org : org, dir, mz, spread, power);
  HUD.ammo(); return true;
}
function fireWeapon(scopedShot) {
  const w = WEAP.cur();
  if (WEAP.cd > 0 || WEAP.reloadT > 0 || WEAP.swapT > 0 || !ME.alive || ME.frozeT > 0) return false;
  if (w.fire === 'melee') { meleeSwing(w); return true; }
  if (WEAP.ammo[w.id] <= 0) { sfx('click', .5); if (!G.rules.oitc) startReload(); else if (WEAP.slot === 0 && WEAP.slots.length > 1) setSlot(1); return false; }
  let spread;
  if (w.fire === 'scope') spread = scopedShot ? lerp(w.hip * .55, 0, clamp((WEAP.scope - .5) / .5, 0, 1)) : w.hip;
  else spread = lerp(w.hip, w.ads == null ? w.hip : w.ads, WEAP.scope);
  if (!ME.onGround) spread += .006;
  if (w.burst) { WEAP.burstQ = w.burst; WEAP.burstT = 0; WEAP.burstSpread = spread; }
  else playerShot(w, spread);
  WEAP.cd = w.cycle;
  if (w.bolt) { WEAP.scope = 0; WEAP.holding = false; setTimeout(() => { if (WEAP.cur() === w) sfx('bolt', .5); }, 260); }
  return true;
}
function useUtil() {
  const id = WEAP.util, w = WBY[id]; if (!w || WEAP.utilN <= 0 || !ME.alive || ME.frozeT > 0) return;
  const U_ = w.util; let ok = true;
  if (U_.kind === 'throw') {
    const d = aimDir(0); d.y += .12; d.normalize();
    const org = camera.position.clone();
    spawnProj('me', w, org.clone().addScaledVector(d, .5), d.clone().multiplyScalar(w.proj.speed).add(ME.vel.clone().multiplyScalar(.4)));
    M.netFx({ k:'shot', w:id, o:[org.x, org.y, org.z], d:[d.x, d.y, d.z] }); sfx('whoosh', .7);
  } else if (U_.kind === 'pad') {
    const f = new V3(-Math.sin(ME.yaw), 0, -Math.cos(ME.yaw)), c = ME.pos.clone().addScaledVector(f, 1.8), y = floorAt(c.x, c.z, ME.pos.y + 1, .3);
    if (y < WORLD.killY + 1) ok = false; else { dropPad(c.x, y, c.z); M.netFx({ k:'jpad', p:[r2(c.x), r2(y), r2(c.z)] }); sfx('pad', .5); }
  } else if (U_.kind === 'heal') { if (ME.hp >= 100) ok = false; else { ME.healT = 1; sfx('heal', .8); } }
  else if (U_.kind === 'horn') { ME.hasteT = 7; sfx('horn', 1); M.netFx({ k:'horn', o:[r2(ME.pos.x), r2(ME.pos.y), r2(ME.pos.z)] }); for (const e of M.ents.values()) if (e.bot && M.owns(e.id) && G.rules.teams && e.team === ME.team && e.pos.distanceTo(ME.pos) < 15) e.hasteT = 7; }
  else if (U_.kind === 'grapple') {
    const org = camera.position.clone(), d = aimDir(0), h = rayWorld(org, d, 45);
    if (!h) ok = false; else { const p = org.clone().addScaledVector(d, h.d); ME.grapple = { p, t:1.1 }; ME.onGround = false; tracer(muzzleWorld(), p, 0xd8dde6, 1.1); M.netFx({ k:'tr', w:id, a:[org.x, org.y - .2, org.z], b:[p.x, p.y, p.z] }); sfx('pad', .5); }
  } else if (U_.kind === 'freeze') {
    const org = camera.position.clone(), d = aimDir(0), h = hitscan(org, d, 35, 'me', 0);
    zap(muzzleWorld(), h.point, 0x9fe6ff); M.netFx({ k:'zap', a:[org.x, org.y - .2, org.z], b:[h.point.x, h.point.y, h.point.z], c:0x9fe6ff }); sfx('ice', .8);
    if (h.ent) M.damage('me', h.ent.id, 10, { head:false, dist:h.d, w:id, fx:{ freeze:1.8 } });
  }
  if (ok) { WEAP.utilN--; if (WEAP.utilT <= 0) WEAP.utilT = U_.rech; HUD.util(); } else sfx('click', .4);
}
function weaponTick(dt) {
  const w = WEAP.cur();
  WEAP.cd = Math.max(0, WEAP.cd - dt); WEAP.swapT = Math.max(0, WEAP.swapT - dt); WEAP.meleeT = Math.max(0, WEAP.meleeT - dt); WEAP.abilT = Math.max(0, WEAP.abilT - dt); WEAP.block = Math.max(0, WEAP.block - dt);
  if (WEAP.reloadT > 0) { WEAP.reloadT -= dt; if (WEAP.reloadT <= 0) { WEAP.reloadT = 0; WEAP.ammo[w.id] = typeof ammoFill === 'function' ? ammoFill(w) : w.mag; HUD.ammo(); } }
  // energy weapons recharge on their own (and overheat when emptied)
  for (const id of WEAP.slots) { const x = WBY[id]; if (!x.energy) continue; if (id !== w.id || WEAP.heatT <= 0) { const was = WEAP.ammo[id]; WEAP.ammo[id] = Math.min(x.mag, (WEAP.ammo[id] || 0) + x.energy * dt); if (id === w.id && (was | 0) !== (WEAP.ammo[id] | 0)) HUD.ammo(); } }
  WEAP.heatT -= dt; if (w.energy && WEAP.ammo[w.id] < 1 && WEAP.reloadT <= 0 && WEAP.heatT > 0) { WEAP.reloadT = w.reload; WEAP.heatT = 0; sfx('click', .6); HUD.ammo(); }
  // gadgets recharge one at a time
  if (WEAP.util && WEAP.utilN < WBY[WEAP.util].util.n) { WEAP.utilT -= dt; if (WEAP.utilT <= 0) { WEAP.utilN++; WEAP.utilT = WEAP.utilN < WBY[WEAP.util].util.n ? WBY[WEAP.util].util.rech : 0; HUD.util(); } }
  if (IN.swapPress) { const k = IN.swapPress; IN.swapPress = false; const n = WEAP.slots.length; const to = /^Digit\d$/.test(k) ? +k[5] - 1 : k === 'KeyQ' && n <= 3 ? (WEAP.slot === 0 ? (WEAP.lastSlot != null && WEAP.lastSlot !== 0 ? WEAP.lastSlot : 1) : 0) : (WEAP.slot + 1) % n; if (to < n && to !== WEAP.slot) { WEAP.lastSlot = WEAP.slot; setSlot(to); } }
  if (IN.reloadPress) { IN.reloadPress = false; startReload(); }
  if (IN.zoomPress) { IN.zoomPress = false; WEAP.zoomLvl = (WEAP.zoomLvl + 1) % Math.max(1, w.zoom.length); }
  if (IN.utilPress) { IN.utilPress = false; if (G.state === 'play') useUtil(); }
  if (IN.meleePress) { IN.meleePress = false; if (WEAP.cd <= 0 && ME.alive && G.state === 'play') { const mw = WBY[WEAP.slots[2]] || WBY.karambit; meleeSwing(mw.fire === 'melee' ? mw : WBY.karambit, w.fire !== 'melee'); } }
  if (!ME.alive || G.state !== 'play') { IN.firePress = IN.fireRelease = false; WEAP.holding = false; WEAP.spin = 0; WEAP.charge = 0; WEAP.scope = Math.max(0, WEAP.scope - dt * 8); return; }
  const aimEdge = IN.aim && !WEAP.aimWas; WEAP.aimWas = IN.aim;
  if (w.fire === 'melee' && aimEdge) meleeAbility(w);
  const F = w.fire;
  if (F === 'scope') {
    // hold to scope, release to fire; aim button scopes without firing (then a press fires at once)
    if (IN.firePress) { IN.firePress = false; if (IN.aim && WEAP.scope > .5) { fireWeapon(true); WEAP.holding = false; } else { WEAP.holding = true; WEAP.holdT = 0; } }
    if (WEAP.holding) WEAP.holdT += dt;
    if (IN.fireRelease) { IN.fireRelease = false; if (WEAP.holding) { WEAP.holding = false; fireWeapon(WEAP.holdT >= .11); } }
  } else if (F === 'semi' || F === 'melee') {
    if (IN.firePress) { IN.firePress = false; if (!fireWeapon(false)) WEAP.bufT = .16; }
    else if (WEAP.bufT > 0) { WEAP.bufT -= dt; if (fireWeapon(false)) WEAP.bufT = 0; }
    if (w.auto && IN.fire) fireWeapon(false);
    IN.fireRelease = false;
  } else if (F === 'auto') {
    IN.firePress = false; IN.fireRelease = false;
    if (IN.fire) fireWeapon(false);
  } else if (F === 'spin') {
    IN.firePress = false; IN.fireRelease = false;
    const want = (IN.fire || IN.aim) && WEAP.reloadT <= 0;
    WEAP.spin = clamp(WEAP.spin + (want ? dt / w.spinT : -dt / w.spinT * .7), 0, 1);
    if (want && Math.random() < dt * 8) sfx('spin', .25);
    if (IN.fire && WEAP.spin >= 1) fireWeapon(false);
    if (WEAP.vm && WEAP.vm.userData.spin) for (const b of WEAP.vm.userData.spin) b.parent && (b.parent.rotation.z += 0);
  } else if (F === 'flame') {
    IN.firePress = false; IN.fireRelease = false;
    if (IN.fire && WEAP.cd <= 0 && WEAP.reloadT <= 0 && WEAP.swapT <= 0 && ME.frozeT <= 0) {
      if (WEAP.ammo[w.id] <= 0) startReload();
      else {
        useAmmo(w); WEAP.cd = w.cycle; HUD.ammo();
        const org = camera.position.clone(), d = aimDir(0);
        flameCone('me', w, org, d);
        WEAP.flameNet -= w.cycle; if (WEAP.flameNet <= 0) { WEAP.flameNet = .12; M.netFx({ k:'flame', o:[r2(org.x), r2(org.y - .2), r2(org.z)], d:[r2(d.x), r2(d.y), r2(d.z)] }); }
        if (Math.random() < .3) sfx('flame', .35);
      }
    }
  } else if (F === 'charge') {
    if (IN.firePress) { IN.firePress = false; if (WEAP.cd <= 0 && WEAP.reloadT <= 0 && WEAP.swapT <= 0) { WEAP.holding = true; WEAP.charge = 0; } }
    if (WEAP.holding) WEAP.charge = Math.min(1, WEAP.charge + dt / w.charge);
    if (IN.fireRelease) { IN.fireRelease = false; if (WEAP.holding) { WEAP.holding = false; if (WEAP.cd <= 0 && WEAP.ammo[w.id] > 0 && ME.alive) { playerShot(w, w.hip * (1 - WEAP.charge), WEAP.charge); WEAP.cd = w.cycle; WEAP.reloadT = w.reload; } WEAP.charge = 0; } }
  }
  // burst queue
  if (WEAP.burstQ > 0) { WEAP.burstT -= dt; if (WEAP.burstT <= 0) { playerShot(w, WEAP.burstSpread || 0); WEAP.burstQ--; WEAP.burstT = w.gap || .06; } }
  // scope / aim-down-sights
  let wantScope;
  if (F === 'scope') wantScope = WEAP.cd <= (w.bolt ? .05 : w.cycle) && WEAP.reloadT <= 0 && WEAP.swapT <= 0 && ((WEAP.holding && WEAP.holdT > .07) || IN.aim);
  else wantScope = F !== 'melee' && F !== 'util' && F !== 'flame' && WEAP.reloadT <= 0 && WEAP.swapT <= 0 && (IN.aim || (F === 'charge' && WEAP.holding));
  const rate = 1 / Math.max(.05, w.scopeT || .12);
  WEAP.scope = clamp(WEAP.scope + (wantScope ? dt * rate : -dt * 9), 0, 1);
  // viewmodel motion: springs for recoil/landing/swaps, look sway, figure-eight run bob, strafe tilt
  const vm = WEAP.vm; if (!vm) { HUD.scope(WEAP.scope, w); return; }
  WEAP.recoil = Math.max(0, WEAP.recoil - dt * 6);
  vmMotion(vm, w, F, dt);
  HUD.scope(WEAP.scope, w);
}

/* ---------- viewmodel feel ---------- */
const VMS = { p:new V3(), pv:new V3(), r:new V3(), rv:new V3(), sw:new V3(), ly:null, lp:0, wasG:true, t:0 };
// one shot's punch on the gun model (springs bring it back)
function vmKick(w) {
  const k = w.vmKick || (w.fire === 'auto' || w.fire === 'spin' ? .55 : w.pellets ? 1.7 : w.bolt || w.id === 'cannon' ? 2.1 : w.proj ? 1.5 : 1.1);
  VMS.pv.z += 2.4 * k; VMS.pv.y += .45 * k; VMS.pv.x += rnd(-.15, .15) * k;
  VMS.rv.x += 13 * k; VMS.rv.y += rnd(-2.5, 2.5) * k; VMS.rv.z += rnd(-4, 4) * k;
}
function vmImpulse(py, rx) { VMS.pv.y += py; VMS.rv.x += rx; }
function vmSpring(x, v, dt, K, D) { v.addScaledVector(x, -K * dt).multiplyScalar(Math.max(0, 1 - D * dt)); x.addScaledVector(v, dt); }
const _mz = new V3();
function vmMotion(vm, w, F, dt) {
  dt = Math.min(dt, 1 / 30); VMS.t += dt;
  // springs (stiff and slightly bouncy: snappy, not floaty)
  vmSpring(VMS.p, VMS.pv, dt, 260, 17); vmSpring(VMS.r, VMS.rv, dt, 300, 18);
  // landing / jumping punches
  if (ME.onGround && !VMS.wasG) vmImpulse(-Math.min(1.4, .25 + VMS.fallV * .04), -6);
  if (!ME.onGround && VMS.wasG && ME.vel.y > 2) vmImpulse(.5, 3);
  VMS.wasG = ME.onGround; VMS.fallV = ME.onGround ? 0 : Math.max(VMS.fallV || 0, -ME.vel.y);
  // look sway: the gun lags behind fast turns
  if (VMS.ly == null) { VMS.ly = ME.yaw; VMS.lp = ME.pitch; }
  let dy = ME.yaw - VMS.ly; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const dp = ME.pitch - VMS.lp; VMS.ly = ME.yaw; VMS.lp = ME.pitch;
  const ads = F !== 'scope' ? WEAP.scope : 0, swayK = 1 - ads * .75;
  VMS.sw.x = lerp(VMS.sw.x, clamp(-dp / dt * .012, -.07, .07) * swayK, Math.min(1, dt * 12));
  VMS.sw.y = lerp(VMS.sw.y, clamp(dy / dt * .014, -.09, .09) * swayK, Math.min(1, dt * 12));
  // movement
  const hs = Math.hypot(ME.vel.x, ME.vel.z), run = ME.onGround && ME.slide <= 0 ? Math.min(1, hs / 7) : 0, bk = (1 - ads * .8) * run;
  const bobX = Math.sin(ME.bob) * .016 * bk, bobY = -Math.abs(Math.cos(ME.bob)) * .018 * bk;
  const side = ME.vel.x * Math.cos(ME.yaw) - ME.vel.z * Math.sin(ME.yaw);
  const air = ME.onGround ? 0 : clamp(-ME.vel.y * .004, -.035, .035);
  const swap = WEAP.swapT / .2, rel = WEAP.reloadT > 0 && !w.energy ? Math.sin(Math.min(1, (w.reload - WEAP.reloadT) / w.reload) * Math.PI) : 0;
  const mel = WEAP.meleeT > 0 ? Math.sin((1 - WEAP.meleeT / .3) * Math.PI) : 0;
  const breathe = Math.sin(VMS.t * 1.6) * .003 * (1 - ads), small = vmSmall(w);
  const shake = F === 'spin' && IN.fire && WEAP.spin >= 1 ? rnd(-.004, .004) : 0;
  const sl = ME.slide > 0 ? 1 : 0, knife = w.fire === 'melee';
  // base pose: big and clear in the lower right (centred when aiming)
  const bl = typeof BLCFG !== 'undefined' && BLCFG[w.id] && ASSETS.blasters;   // blasters: held a bit higher and closer so they sit clear of the HUD
  const bx = knife ? .13 : bl ? (small ? .085 : .09) : small ? .13 : .12, by = knife ? -.1 : bl ? (small ? -.075 : -.085) : small ? -.12 : -.115, bz = knife ? -.26 : bl ? (small ? -.2 : -.2) : small ? -.27 : -.25;
  const kr = knife && !(w.melee && w.melee.big) ? 1 : 0;   // short blades are held angled forward so you can see them
  vm.position.set(
    lerp(bx, 0, ads) + bobX - mel * .1 + shake + VMS.p.x * .02 - sl * .03 + VMS.sw.y * .25,
    lerp(by, -.085, ads) + bobY + air - swap * .25 - rel * .1 + breathe - sl * .035 + shake - VMS.p.y * .012 - VMS.sw.x * .2,
    bz + VMS.p.z * .022 - WEAP.charge * .05);
  vm.rotation.set(
    VMS.r.x * .012 + kr * .3 - rel * .55 - swap * .7 + mel * .25 + (WEAP.block > 0 ? .9 : 0) + VMS.sw.x + Math.abs(Math.cos(ME.bob)) * .015 * bk,
    .04 + mel * .9 + (WEAP.block > 0 ? -.9 : 0) - ads * .04 + VMS.r.y * .01 + VMS.sw.y - kr * .35,
    VMS.r.z * .01 + kr * .2 + sl * .28 + rel * .35 - side * .006 * (1 - ads) + Math.sin(ME.bob) * .025 * bk);
  vm.visible = F === 'scope' ? WEAP.scope < .6 : true;
  if (vm.userData.spin) for (const b of vm.userData.spin) { const a = Math.atan2(b.position.y - .02, b.position.x) + WEAP.spin * dt * 40; const r = .055; b.position.x = Math.cos(a) * r; b.position.y = .02 + Math.sin(a) * r; }
  if (vm.userData.string) vm.userData.string.position.z = .1 + WEAP.charge * .22;
  // muzzle flash sits at the end of the barrel and follows the gun
  vm.updateMatrix(); _mz.set(0, 0, -(vm.userData.muz || .9) * 1.02).applyMatrix4(vm.matrix);
  FLASH.position.copy(_mz); FLASH2.position.copy(_mz); VMLIGHT.position.copy(_mz);
  FLASH.visible = FLASH2.visible = WEAP.flashT > 0; WEAP.flashT = Math.max(0, (WEAP.flashT || 0) - dt);
  VMLIGHT.intensity = Math.max(0, VMLIGHT.intensity - dt * 40);
}

/* ---------- aim assist (on by default; strongest on touch screens and controllers) ---------- */
const AIMA = { tgt:null, ang:0, locked:false, prevA:null };
const isBotId = id => { const e = id && M.ents.get(id); return !!(e && e.bot); };
function aimStrength() { if (SET.aimAssist === false) return 0; return MOBILE || IN.usedPad ? 1 : .55; }
// the enemy closest to the crosshair inside a small cone that you can actually see
function aimTarget(org, dir, coneDeg) {
  let best = null, bestA = coneDeg * Math.PI / 180;
  for (const e of M.ents.values()) {
    if (e === ME || !e.alive || (G.rules.teams && M.sameTeam(e.id, 'me'))) continue;
    for (const hy of [1.05, e.eyeH]) {
      const p = new V3(e.pos.x, e.pos.y + hy, e.pos.z), v = p.clone().sub(org), dist = v.length(); if (dist > 90) break;
      const a = v.normalize().angleTo(dir), cone = bestA * Math.min(1.6, Math.max(.6, 12 / Math.max(dist, 4)));   // a bit wider up close
      if (a < cone && a < bestA * 1.6 && lineOfSight(org, p)) { if (!best || a < best.a) best = { e, p, a, dist }; }
    }
  }
  return best;
}
function aimAssistDir(org, dir, w) {
  const k = aimStrength(); AIMA.locked = false; if (!k || w.fire === 'melee') return dir;
  const t = aimTarget(org, dir, (w.fire === 'scope' && WEAP.scope > .5 ? 2.2 : 4.5) * (k > .8 ? 1.25 : .8)); if (!t) return dir;
  AIMA.locked = true;
  const to = t.p.clone().sub(org).normalize(), pull = Math.min(1, .75 * k + .2);
  return dir.clone().lerp(to, pull).normalize();
}
// look help: the view slows down over an enemy and gently follows them as they strafe
function aimAssistLook(dt) {
  const k = aimStrength(); if (!k || !ME.alive || G.state !== 'play') { AIMA.tgt = null; return 1; }
  const org = camera.position, dir = aimDir(0), t = aimTarget(org, dir, 5.5);
  if (!t) { AIMA.tgt = null; AIMA.prevA = null; return 1; }
  const ang = Math.atan2(-(t.p.x - org.x), -(t.p.z - org.z));
  if (AIMA.tgt === t.e && AIMA.prevA != null) { let d = ang - AIMA.prevA; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < .2) ME.yaw += d * .45 * k; }
  AIMA.tgt = t.e; AIMA.prevA = ang;
  return 1 - .45 * k * (1 - t.a / (5.5 * Math.PI / 180));
}
