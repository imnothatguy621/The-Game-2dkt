/* ================= Item Shop and Locker: outfits, pickaxes and gliders bought with D-Bucks =================
   D-Bucks are only earned by playing (matches, wins, KOs, challenges). There is no way to buy them with money. */
const COS = {
  outfit:[
    { id:'a', n:'Rookie', r:0, p:600 }, { id:'b', n:'Trail Runner', r:0, p:600 }, { id:'c', n:'Skater', r:1, p:800 }, { id:'d', n:'Night Owl', r:1, p:800 },
    { id:'e', n:'Sunny', r:0, p:600 }, { id:'f', n:'Ace', r:2, p:1200 }, { id:'g', n:'Captain', r:2, p:1200 }, { id:'h', n:'Mechanic', r:1, p:800 },
    { id:'i', n:'Scout Leader', r:1, p:800 }, { id:'j', n:'Medic', r:1, p:800 }, { id:'k', n:'Blaze', r:3, p:1500 }, { id:'m', n:'Frostbite', r:3, p:1500 },
    { id:'n', n:'Wildcard', r:2, p:1200 }, { id:'p', n:'Agent Zero', r:4, p:2000 }, { id:'q', n:'Royal', r:4, p:2000 }, { id:'r', n:'Commander', r:3, p:1500 } ],
  pick:[
    { id:'k-tool-pickaxe', n:'Default Pickaxe', r:0, p:0 }, { id:'k-tool-pickaxe-upgraded', n:'Steel Striker', r:2, p:800 }, { id:'k-tool-axe', n:'Lumberjack', r:1, p:500 },
    { id:'k-tool-axe-upgraded', n:'Timber Titan', r:3, p:1200 }, { id:'k-tool-hammer', n:'Builder Buddy', r:1, p:500 }, { id:'k-tool-hammer-upgraded', n:'Thunder Mallet', r:3, p:1200 },
    { id:'k-tool-shovel', n:'Dig Deep', r:0, p:400 }, { id:'k-tool-shovel-upgraded', n:'Treasure Hunter', r:2, p:800 }, { id:'k-tool-hoe-upgraded', n:'Harvest Moon', r:2, p:800 } ],
  glider:[
    { id:'orange', n:'Classic', r:0, p:0, c:'#ff8a3d' }, { id:'ocean', n:'Ocean Breeze', r:1, p:500, c:'#2f8fff' }, { id:'lime', n:'Lime Kite', r:1, p:500, c:'#7ad13a' },
    { id:'candy', n:'Candy Cloud', r:2, p:800, c:'#ff6fb3' }, { id:'midnight', n:'Midnight', r:2, p:800, c:'#4b3fbf' }, { id:'gold', n:'Golden Wings', r:4, p:1800, c:'#ffc83d' },
    { id:'rainbow', n:'Rainbow Rider', r:4, p:2000, c:'linear-gradient(90deg,#ff4d4d,#ffb84d,#ffe84d,#5ee06a,#4da6ff,#a66bff)' } ],
};
const COS_RAR = [{ n:'Common', c:'#9aa5b1' }, { n:'Uncommon', c:'#4ade80' }, { n:'Rare', c:'#4ea1ff' }, { n:'Epic', c:'#b06bff' }, { n:'Legendary', c:'#ffb020' }, { n:'Limited Edition', c:'#ff4dd2' }];
// limited edition outfits: two at a time, each pair for one week only
const LTD = ['x-galaxy', 'x-lava', 'x-holo', 'x-gold', 'x-frost', 'x-neon', 'x-shadow', 'x-circuit'], LTD_PRICE = { 'x-galaxy':2800, 'x-lava':3000, 'x-holo':2500, 'x-gold':3500, 'x-frost':2800, 'x-neon':2500, 'x-shadow':3200, 'x-circuit':2800 };
const COS_KIND = { outfit:'Outfit', pick:'Pickaxe', glider:'Glider' };
const GLIDER_HEX = { orange:0xff8a3d, ocean:0x2f8fff, lime:0x7ad13a, candy:0xff6fb3, midnight:0x4b3fbf, gold:0xffc83d, rainbow:0xff4d4d };

/* ---------- your wallet and things you own (saved with the rest of your progress) ---------- */
const SHOP = {
  d() { const D = PROG.data; if (D.dbucks == null) D.dbucks = 1000; if (!D.cos) D.cos = { owned:[], outfit:'', pick:'k-tool-pickaxe', glider:'orange' }; return D; },
  bucks() { return SHOP.d().dbucks; },
  owns(kind, id) { if (!COS[kind]) return false; const it = COS[kind].find(x => x.id === id); if (it && it.admin) return typeof MOD !== 'undefined' && MOD.admin(); return !!it && (it.p === 0 || SHOP.d().cos.owned.includes(kind + ':' + id) || (window.MOD && MOD.on('unlock'))); },
  buy(kind, id) {
    const D = SHOP.d(), it = (COS[kind] || []).find(x => x.id === id); if (!it || SHOP.owns(kind, id)) return false;
    if (D.dbucks < it.p) { UI.toast(`You need ${it.p - D.dbucks} more D-Bucks. Play matches to earn them!`); return false; }
    D.dbucks -= it.p; D.cos.owned.push(kind + ':' + id); PROG.save(); sfx('power', .8); UI.toast(`${it.n} is yours! Find it in your Locker.`); return true;
  },
  equip(kind, id) { if (!SHOP.owns(kind, id)) return; SHOP.d().cos[kind] = id; PROG.save(); SHOP.apply(); sfx('click', .7); },
  get(kind) { const v = SHOP.d().cos[kind]; return v && SHOP.owns(kind, v) ? v : kind === 'pick' ? 'k-tool-pickaxe' : kind === 'glider' ? 'orange' : ''; },
  apply() { SKIN_OF[PROG.name()] = SHOP.get('outfit') || undefined; },
  earn(n, why) { if (n <= 0) return; SHOP.d().dbucks += n; PROG.save(); if (window.HUD && HUD.big && G.state !== 'menu') UI.toast(`🪙 +${n} D-Bucks · ${why}`); },
  // today's shop: two featured items and six daily ones, the same for everyone on the same day
  ltdNow() { const wk = Math.floor((Date.now() / 864e5 + 3) / 7), i = (wk * 2) % LTD.length; return { ids:[LTD[i], LTD[(i + 1) % LTD.length]], left:(7 - ((Date.now() / 864e5 + 3) % 7)) * 864e5 }; },
  today() {
    const day = Math.floor(Date.now() / 864e5); let s = day * 9301 + 49297; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const all = []; for (const k of Object.keys(COS)) for (const it of COS[k]) if (it.p > 0 && !it.ltd) all.push([k, it]);
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    const feat = all.filter(([, it]) => it.r >= 3).slice(0, 2), rest = all.filter(x => !feat.includes(x)).slice(0, 6);
    return { feat, daily:rest, left:864e5 - (Date.now() % 864e5) };
  },
};
// other players' outfits by name (filled in by online play); your own comes from the Locker
const SKIN_OF = {};
{
  const _sf = skinFor;
  skinFor = function (name, col) { if (G.rules && G.rules.infect && col === TEAM_COLS[1]) return _sf(name, col); const k = SKIN_OF[name]; return k && (SKINS.includes(k) || (typeof XSKINS !== 'undefined' && XSKINS[k])) ? k : _sf(name, col); };
  SHOP.apply();
}

/* ---------- little pictures of each item ---------- */
const COSPIC = { cache:{}, r:null };
function cosPic(kind, id) {
  const key = kind + id; if (COSPIC.cache[key]) return COSPIC.cache[key];
  if (kind === 'glider') { const it = COS.glider.find(x => x.id === id); return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="${id === 'rainbow' ? '#ff4d4d' : it.c}"/><stop offset="1" stop-color="${id === 'rainbow' ? '#a66bff' : it.c}"/></linearGradient></defs><path d="M10 40 Q60 0 110 40 L60 30 Z" fill="url(#g)" stroke="#fff" stroke-width="3"/><path d="M60 30 L60 78 M30 38 L56 74 M90 38 L64 74" stroke="#ddd" stroke-width="2"/><rect x="52" y="74" width="16" height="12" rx="3" fill="#333"/></svg>`)}`; }
  try {
    if (!COSPIC.r) { COSPIC.r = new THREE.WebGLRenderer({ antialias:true, alpha:true, preserveDrawingBuffer:true }); COSPIC.r.setSize(160, 160); COSPIC.r.outputEncoding = THREE.sRGBEncoding; }
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.1)); const dl = new THREE.DirectionalLight(0xffffff, .8); dl.position.set(1, 2, 3); sc.add(dl);
    let o, cam;
    if (kind === 'outfit') {
      // wait for the outfit's picture to download, then draw it
      const sm = skinMat(typeof XSKINS !== 'undefined' && XSKINS[id] ? XSKINS[id].base : id); if (!sm.map || !sm.map.image || !sm.map.image.complete) { clearTimeout(COSPIC.t); COSPIC.t = setTimeout(() => { if (UI.cur === 'shop' || UI.cur === 'locker') UI.refresh(); }, 500); return ''; }
      const nm = '__pic_' + id; SKIN_OF[nm] = id; const av = buildOperator(0xffffff, nm, 'scout', 'none'); o = av.root || av; if (av.tag) av.tag.visible = false; o.traverse(m => { if (m.isSprite) m.visible = false; });
      o.rotation.y = Math.PI + .5; sc.add(o); cam = new THREE.PerspectiveCamera(30, 1, .1, 50); cam.position.set(0, 1.1, 4.2); cam.lookAt(0, .95, 0);
    } else {
      o = kClone(id, 1, true); if (!o) return ''; o.rotation.z = -.6; o.rotation.y = .5; sc.add(o); cam = new THREE.PerspectiveCamera(30, 1, .1, 50); cam.position.set(0, .5, 2.6); cam.lookAt(0, .45, 0);
    }
    COSPIC.r.render(sc, cam); return COSPIC.cache[key] = COSPIC.r.domElement.toDataURL('image/png');
  } catch (e) { return ''; }
}

/* ---------- screens ---------- */
Object.assign(UI, {
  s_shop() {
    const T = SHOP.today(), h = Math.floor(T.left / 36e5), m = Math.floor(T.left / 6e4) % 60;
    const card = ([kind, it], big) => { const own = SHOP.owns(kind, it.id), R = COS_RAR[it.r];
      return `<div class="shopc ${big ? 'big' : ''} ${it.ltd ? 'ltdc' : ''}" style="--rc:${R.c}">${it.ltd ? '<em class="ltdtag">LIMITED</em>' : ''}<div class="pic">${(u => u ? `<img src="${u}" alt="">` : `<span style="font-size:44px">${kind === 'outfit' ? '👕' : '⛏'}</span>`)(cosPic(kind, it.id))}</div>
        <b>${esc(it.n)}</b><small>${R.n} ${COS_KIND[kind]}</small>${it.d ? `<i class="desc">${esc(it.d)}</i>` : ''}
        ${own ? `<button class="own" data-a="equip" data-v="${kind}:${it.id}">${SHOP.get(kind) === it.id ? '✔ Equipped' : 'Equip'}</button>` : `<button class="buy" data-a="buyCos" data-v="${kind}:${it.id}">🪙 ${it.p.toLocaleString()}</button>`}</div>`; };
    return `${this.top('🛒 Item Shop')}<div class="shopw">
      <div class="shoph"><div class="bucks">🪙 <b>${SHOP.bucks().toLocaleString()}</b> D-Bucks</div><small>New items in ${h}h ${m}m · D-Bucks are earned by playing, never bought</small><button data-a="go" data-v="locker">🎒 Locker</button></div>
      ${(() => { const L = SHOP.ltdNow(), d = Math.floor(L.left / 864e5), hh = Math.floor(L.left / 36e5) % 24; return `<div class="ltdh"><h3>🔥 LIMITED EDITION</h3><span>leaves the shop in ${d}d ${hh}h · rarely comes back</span></div><div class="shopg feat ltd">${L.ids.map(id => card(['outfit', COS.outfit.find(x => x.id === id)], true)).join('')}</div>`; })()}
      <h3>⭐ Featured</h3><div class="shopg feat">${T.feat.map(x => card(x, true)).join('')}</div>
      <h3>📅 Daily</h3><div class="shopg">${T.daily.map(x => card(x)).join('')}</div>
      <p class="shopn">How to earn D-Bucks: Battle Royale win +300, top 10 +100, any match +30, every KO +10, daily challenges +50.</p></div>`;
  },
  s_locker(tab) {
    tab = tab || UI.lockTab || 'outfit'; if (!COS[tab]) tab = 'outfit'; UI.lockTab = tab;
    const list = COS[tab].filter(it => SHOP.owns(tab, it.id)), cur = SHOP.get(tab);
    const rows = (tab === 'outfit' ? [{ id:'', n:'Random (default)', r:0, p:0 }] : []).concat(list).map(it => { const R = COS_RAR[it.r];
      return `<div class="shopc ${cur === it.id ? 'cur' : ''} ${it.ltd ? 'ltdc' : ''}" style="--rc:${R.c}">${it.ltd ? '<em class="ltdtag">LIMITED</em>' : ''}<div class="pic">${it.id || tab !== 'outfit' ? ((u => u ? `<img src="${u}" alt="">` : '<span style="font-size:44px">👕</span>')(cosPic(tab, it.id))) : '<span style="font-size:44px">🎲</span>'}</div><b>${esc(it.n)}</b><small>${R.n}</small>
        <button class="own" data-a="equip" data-v="${tab}:${it.id}">${cur === it.id ? '✔ Equipped' : 'Equip'}</button></div>`; }).join('');
    return `${this.top('🎒 Locker')}<div class="shopw">
      <div class="tabs">${Object.keys(COS).map(k => `<button class="${k === tab ? 'on' : ''}" data-a="lockTab" data-v="${k}">${COS_KIND[k]}s</button>`).join('')}<button data-a="go" data-v="shop">🛒 Item Shop</button></div>
      <div class="shopg">${rows}</div>${list.length <= 1 && tab !== 'outfit' ? '<p class="shopn">Buy more in the Item Shop.</p>' : ''}</div>`;
  },
});
{
  const _act = UI.act;
  UI.act = function (a, v, b) {
    if (a === 'buyCos') { const [k, id] = v.split(':'); if (SHOP.buy(k, id)) SHOP.equip(k, id); return this.show('shop'); }
    if (a === 'equip' && String(v).includes(':')) { const [k, id] = v.split(':'); SHOP.equip(k, id); return this.refresh(); }   // Locker items are 'kind:id'; plain ids are Armory weapons
    if (a === 'lockTab') return this.show('locker', v);
    return _act.call(this, a, v, b);
  };
  // the home screen gets Item Shop and Locker buttons and shows your D-Bucks
  const _menu = UI.s_menu;
  UI.s_menu = function () {
    let h = _menu.call(this);
    h = h.replace('<div class="grid2">', `<div class="shoprow"><button class="big shopbtn" data-a="go" data-v="shop">🛒 ITEM SHOP<small>🪙 ${SHOP.bucks().toLocaleString()} D-Bucks · new items every day</small></button><button class="big lockbtn" data-a="go" data-v="locker">🎒 LOCKER<small>Outfits · pickaxes · gliders</small></button></div><div class="grid2">`);
    return h;
  };
  // earning D-Bucks at the end of every match
  const _end = PROG.endMatch;
  PROG.endMatch = function (S) {
    const r = _end.apply(this, arguments);
    try {
      let n = 0, why = 'match played';
      if (G.rules.br) { const pl = (M.myStats && M.myStats.brPlace) || 99; n = pl === 1 ? 300 : pl <= 10 ? 100 : 30; why = pl === 1 ? 'Victory Royale!' : pl <= 10 ? 'top 10 finish' : 'match played'; }
      else { n = S && S.win ? 80 : 30; why = S && S.win ? 'match won' : 'match played'; }
      n += 10 * ((S && S.kills) || 0); SHOP.earn(n, why + (S && S.kills ? ` + ${S.kills} KOs` : ''));
    } catch (e) {}
    return r;
  };
  // daily challenges pay a little extra
  const _chal = PROG.chal;
  if (_chal) PROG.chal = function () { const before = PROG.daily().filter(c => c.done).length; const r = _chal.apply(this, arguments); const after = PROG.daily().filter(c => c.done).length; if (after > before) SHOP.earn(50 * (after - before), 'daily challenge'); return r; };
}
