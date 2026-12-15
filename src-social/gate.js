/* ================= Sign-in gate (shared by Kickoff Rivals and Skywarden) =================
   You sign in before playing, with the same account in both games, so progress always follows the account.
   If the account server can't be reached (no internet, or the server is waking up), you can still play
   offline; progress is kept on the device and goes to your account the next time you sign in.
   Admin accounts are recognised by the server (admins table) and get window.KR_ADMIN = true. */
(() => {
  const A = window.SOC_ADAPTER, SOC = window.SOC;
  if (!A || !SOC) return;
  // admin room passes (see adminpass.sql): an admin's game asks the server for a one-use pass for one room code,
  // and the host's game asks the server whether a pass it was given is real. Only the server decides who is admin.
  const cli = async () => SOC.sb || await A.getClient();
  window.krAdminTicket = async room => { if (!window.KR_ADMIN || !room) return null; try { const { data, error } = await (await cli()).rpc('soc_admin_ticket', { p_room:String(room).toUpperCase().slice(0, 32) }); return error ? null : data; } catch (e) { return null; } };
  window.krCheckTicket = async (tk, room) => { if (!tk || !room) return false; try { const { data, error } = await (await cli()).rpc('soc_check_ticket', { p_tk:String(tk).slice(0, 80), p_room:String(room).toUpperCase().slice(0, 32) }); return !error && data === true; } catch (e) { return false; } };
  const host = location.hostname;
  const allowed = /^https?:$/.test(location.protocol) && !/claude\.ai|claudeusercontent/.test(host);
  const dev = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host);           // local testing stays open
  if (!allowed || dev) return;
  const NAMES = { kickoff:'Kickoff Rivals', skywarden:'Skywarden', deadeye:'Deadeye Protocol', gts:'GTS' };
  const GAME = NAMES[A.game] || 'Kickoff Rivals';
  const OTHERS = Object.keys(NAMES).filter(k => k !== A.game).map(k => NAMES[k]).join(' and ');

  const css = document.createElement('style');
  css.textContent = `
  #krGate{position:fixed;inset:0;z-index:8990;display:grid;place-items:center;padding:16px;background:radial-gradient(circle at 50% 30%,#13284d,#050a14 70%);color:#eaf2ff;font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif}
  #krGate[hidden]{display:none}
  #krGate .gc{width:min(440px,94vw);text-align:center;background:rgba(12,22,40,.9);border:1px solid #233457;border-radius:20px;padding:26px 22px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
  #krGate h1{margin:0 0 4px;font:900 italic 30px system-ui,sans-serif;letter-spacing:.02em} #krGate h1 em{color:#ffd23f;font-style:inherit}
  #krGate p{margin:8px 0;color:#a9b8d6} #krGate .why{font-size:13px}
  #krGate button{font:inherit;cursor:pointer;border-radius:12px;border:1px solid #2c4170;background:#15233f;color:#eaf2ff;padding:11px 16px;width:100%;margin-top:10px}
  #krGate button.pri{background:#2f7cff;border-color:#2f7cff;font-weight:800;font-size:17px}
  #krGate .off{display:none} #krGate.offline .off{display:block}
  #krGate .st{min-height:1.4em;font-size:13px;color:#ffd27a}
  #krGate.wait button,#krGate.wait .why,#krGate.wait .off{visibility:hidden}`;
  document.head.appendChild(css);
  const g = document.createElement('div'); g.id = 'krGate'; g.className = 'wait';
  g.innerHTML = `<div class="gc"><h1>${A.game === 'kickoff' ? 'KICKOFF <em>RIVALS</em>' : A.game === 'deadeye' ? 'DEADEYE <em>PROTOCOL</em>' : 'SKY<em>WARDEN</em>'}</h1>
    <p><b>Sign in to play.</b> One free account works in ${GAME}, ${OTHERS}, and your progress is saved to it.</p>
    <button type="button" class="pri" data-g="in">Sign in or create an account</button>
    <p class="why">Username and passcode. No email needed.</p>
    <p class="st" id="krGateSt"></p>
    <div class="off"><p>We can't reach the account server right now.</p><button type="button" data-g="off">Play offline for now</button><button type="button" data-g="retry">Try again</button></div></div>`;
  document.body.appendChild(g);
  const st = t => { const e = document.getElementById('krGateSt'); if (e) e.textContent = t || ''; };
  let offline = sessionStorage.getItem('kr_gate_off') === '1', admChecked = null;

  const signedIn = () => !!SOC.user && (A.ownsProfile || !!SOC.username());
  function update() {
    if (!navigator.onLine && !offline) offline = true;   // no internet at all: go straight to offline play
    const need = !offline && !signedIn();
    g.hidden = !need;
    if (need && SOC.user && !SOC.username() && !A.ownsProfile && !SOC.open) SOC.openPanel('name');
    if (SOC.user && admChecked !== SOC.user.id) checkAdmin();
    if (!SOC.user && window.KR_ADMIN) { window.KR_ADMIN = false; admChecked = null; dispatchEvent(new CustomEvent('kr-admin', { detail:false })); }
  }
  let admTries = 0;
  async function checkAdmin() {
    const u = SOC.user; admChecked = u.id;
    try {
      const c = SOC.sb || await A.getClient(); const { data, error } = await c.rpc('soc_is_admin');
      if (error) throw error;   // e.g. sign-in token still refreshing: don't decide "not admin" from a failed call
      const on = data === true;
      if (on !== !!window.KR_ADMIN) { window.KR_ADMIN = on; dispatchEvent(new CustomEvent('kr-admin', { detail:on })); }
      if (!on) { admTries = (admTries || 0) + 1; if (admTries < 6) setTimeout(() => { if (admChecked === u.id) admChecked = null; }, 15000); }   // check again a few times
    } catch (e) { setTimeout(() => { admChecked = null; }, 4000); }
  }
  // is the account server reachable? (it may be asleep or the device offline)
  async function reachable() {
    if (navigator.onLine === false) return false;
    try {
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch('https://drfazxushjlsmumphpkb.supabase.co/auth/v1/health', { headers:{ apikey:'sb_publishable_pX_ztQJ49PakWIihig4m1g_exzN71Ie' }, signal:ctl.signal });
      clearTimeout(to); return r.ok;
    } catch (e) { return false; }
  }
  async function probe() {
    const ok = await reachable();
    g.classList.toggle('offline', !ok);
    if (ok && !g.classList.contains('wait')) st('');
  }
  g.addEventListener('click', async e => {
    const b = e.target.closest('[data-g]'); if (!b) return;
    if (b.dataset.g === 'in') SOC.openPanel('signin');
    else if (b.dataset.g === 'off') { offline = true; sessionStorage.setItem('kr_gate_off', '1'); update(); SOC.toast('Playing offline. Progress stays on this device and goes to your account when you sign in.', null, 6000); }
    else if (b.dataset.g === 'retry') probe();
  });
  for (const ev of ['keydown', 'keyup', 'pointerdown']) g.addEventListener(ev, e => e.stopPropagation());
  setInterval(update, 500);
  update(); setTimeout(probe, 600);
  // don't flash the sign-in buttons at people who are already signed in: wait for the saved session first
  st('Checking your account…');
  const t0 = Date.now(), ready = setInterval(() => { if ((SOC.sb && Date.now() - t0 > 1200) || Date.now() - t0 > 6000) { clearInterval(ready); g.classList.remove('wait'); if (!g.classList.contains('offline')) st(''); } }, 200);
  // once you're back online and signed in, the offline pass ends
  setInterval(() => { if (offline && SOC.user) { offline = false; sessionStorage.removeItem('kr_gate_off'); } }, 3000);
  window.KR_GATE = { update, probe, isOpen:() => !g.hidden };
  // Skywarden: don't spend the GPU drawing the 3D world hidden behind the sign-in screen
  if (A.game === 'skywarden') try {
    const R = window.__SW_RENDERER;
    if (R && R.render && !R.__gated) {
      const r0 = R.render; R.__gated = true;
      R.render = function (sc, cam) { if (!g.hidden) return; return r0.call(this, sc, cam); };
    }
  } catch (e) {}
})();

/* ================= Admin commands, bans and anti-cheat (all games) =================
   Every minute the game asks the server (soc_my_status) whether this account is banned and whether the admin
   sent anything: gifts, set values, unlock-everything, boosts, messages or a kick. Only the admin can create those
   (checked on the server). Saved progress is also signed when the game writes it, so a save edited by hand
   gets flagged on the admin dashboard. */
(() => {
  const A = window.SOC_ADAPTER, SOC = window.SOC; if (!A || !SOC) return;
  const GAME = A.game, cli = async () => SOC.sb || await A.getClient();
  const ls = localStorage, J = (k, d) => { try { return JSON.parse(ls.getItem(k)) || d; } catch (e) { return d; } };
  const toast = (t, ms) => { try { SOC.toast(t, null, ms || 6000); } catch (e) {} };
  const css = document.createElement('style');
  css.textContent = `#krBan{position:fixed;inset:0;z-index:100001;display:grid;place-items:center;background:radial-gradient(circle at 50% 30%,#3a0d16,#0b0306 70%);color:#ffe9ec;font:16px/1.5 system-ui,sans-serif;text-align:center;padding:20px}
  #krBan .b{max-width:440px;background:rgba(40,8,14,.9);border:1px solid #7a2232;border-radius:18px;padding:26px}
  #krBan h1{margin:0 0 6px;font:900 28px system-ui} #krBan p{margin:6px 0;color:#f3b9c2}
  #krMsg{position:fixed;left:50%;top:22%;z-index:100003;transform:translateX(-50%);z-index:100000;background:linear-gradient(135deg,#2f7cff,#8a3dff);color:#fff;font:700 18px/1.4 system-ui,sans-serif;padding:16px 22px;border-radius:16px;box-shadow:0 10px 40px rgba(0,0,0,.5);max-width:90vw;text-align:center}
  #krMsg small{display:block;font-weight:600;opacity:.8;font-size:12px;letter-spacing:.1em}
  #krBoost{position:fixed;right:10px;top:60px;z-index:9000;background:rgba(255,200,40,.92);color:#2a1a00;font:800 13px system-ui,sans-serif;padding:6px 10px;border-radius:10px;pointer-events:none}`;
  document.head.appendChild(css);

  /* ---------- the game's wallet: what gifts, "set" and boosts can change ---------- */
  const has = n => { try { return eval('typeof ' + n) !== 'undefined'; } catch (e) { return false; } };
  const W = {
    deadeye:() => has('PROG') && has('SHOP') && {
      cur:{ dbucks:{ n:'D-Bucks', get:() => SHOP.d().dbucks, set:v => { SHOP.d().dbucks = v; } }, credits:{ n:'credits', get:() => PROG.data.credits, set:v => { PROG.data.credits = v; } } },
      save:() => { PROG.save(); try { if (window.UI && UI.refresh) UI.refresh(); } catch (e) {} },
      unlock:() => { const D = SHOP.d(); for (const w of WDEF) if (!D.owned.includes(w.id)) D.owned.push(w.id); for (const k in COS) for (const it of COS[k]) { const id = k + ':' + it.id; if (!D.cos.owned.includes(id)) D.cos.owned.push(id); } } },
    gts:() => has('MONEY') && {
      cur:{ money:{ n:'money', get:() => MONEY.bank, set:v => { MONEY.bank = v; } } },
      save:() => { saveMoney(); if (has('saveInv')) saveInv(); },
      unlock:() => { for (const id in GUNS) giveGun(id); if (has('heroGun')) try { heroGun(); } catch (e) {} } },
    kickoff:() => has('PROFILE') && {
      cur:{ coins:{ n:'coins', get:() => PROFILE.coins, set:v => { PROFILE.coins = v; } }, xp:{ n:'XP', get:() => PROFILE.xp || 0, set:v => { PROFILE.xp = v; } } },
      save:() => saveProfile() },
    skywarden:() => window.__SW && window.__SW.CR && {
      cur:{ credits:{ n:'credits', get:() => __SW.CR.bal, set:v => { __SW.CR.bal = v; } } },
      save:() => { try { ls.setItem('sw_credits', JSON.stringify({ bal:__SW.CR.bal, bought:__SW.CR.bought })); } catch (e) {} } },
  };
  const wallet = () => { try { return W[GAME] && W[GAME](); } catch (e) { return null; } };
  window.KR_WALLET = wallet;

  /* ---------- boosts: while one is on, everything you earn in that currency counts double (or triple) ---------- */
  const BOOST = { list:[] };
  const boostNow = () => { const now = Date.now(); BOOST.list = BOOST.list.filter(b => b.until > now); return BOOST.list; };
  let last = {};
  setInterval(() => {
    const w = wallet(), bs = boostNow(), tag = document.getElementById('krBoost');
    if (!w) return;
    let changed = false;
    for (const k in w.cur) {
      const c = w.cur[k], v = +c.get() || 0, b = bs.filter(x => x.cur === k || x.cur === 'all').reduce((m, x) => Math.max(m, x.x), 1);
      if (last[k] != null && v > last[k] && b > 1) { const extra = Math.round((v - last[k]) * (b - 1)); c.set(v + extra); changed = true; }
      last[k] = +c.get() || 0;
    }
    if (changed) w.save();
    if (bs.length) {
      let el = tag; if (!el) { el = document.createElement('div'); el.id = 'krBoost'; document.body.appendChild(el); }
      const b = bs[0], m = Math.ceil((b.until - Date.now()) / 60000);
      el.textContent = `⚡ ${b.x}× ${b.cur === 'all' ? 'rewards' : (w.cur[b.cur] || {}).n || b.cur} · ${m} min`;
    } else if (tag) tag.remove();
  }, 1000);

  /* ---------- running commands from the admin ---------- */
  // admin messages wait until the game is on screen (not behind the sign-in box or in a hidden tab), then stay until tapped
  const SAYQ = [];
  const say = (t, from) => { SAYQ.push([t, from]); showSay(); };
  function showSay() {
    if (document.getElementById('krMsg') || !SAYQ.length) return;
    const gate = document.getElementById('krGate');
    if (document.hidden || (gate && !gate.hidden)) return setTimeout(showSay, 1500);
    const [t, from] = SAYQ.shift(), d = document.createElement('div'); d.id = 'krMsg';
    d.innerHTML = `<small>${from || '🛡 MESSAGE FROM THE ADMIN'}</small>`; d.appendChild(document.createTextNode(t));
    const b = document.createElement('button'); b.textContent = 'OK'; b.style.cssText = 'display:block;margin:10px auto 0;font:800 16px system-ui;padding:8px 26px;border-radius:10px;border:0;background:#fff;color:#2f3cff;cursor:pointer';
    const close = e => { if (e) { e.stopPropagation(); e.preventDefault(); } d.remove(); setTimeout(showSay, 300); };
    b.addEventListener('pointerdown', close); b.addEventListener('click', close); d.appendChild(b);
    for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click']) d.addEventListener(ev, e => e.stopPropagation());
    d.style.pointerEvents = 'auto'; document.body.appendChild(d);
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
  }
  document.addEventListener('visibilitychange', showSay);
  function run(c) {
    const d = c.data || {}, w = wallet();
    if (c.kind === 'watch') { window.KR_WATCH = { id:c.id, until:new Date(c.expires).getTime() }; return false; }   // stays on until it ends (never 'done')
    if (c.kind === 'msg') { say(String(d.text || '').slice(0, 200)); return true; }
    if (c.kind === 'kick') { if (d.why === 'ban') return true; say('An admin removed you from the game.' + (d.text ? ' ' + d.text : '')); setTimeout(() => location.reload(), 3500); return true; }
    if (c.kind === 'boost') { if (!BOOST.list.some(b => b.id === c.id)) { BOOST.list.push({ id:c.id, cur:d.cur || 'all', x:Math.max(1, Math.min(10, +d.x || 2)), until:new Date(c.expires).getTime() }); say(`⚡ ${d.x || 2}× ${d.cur === 'all' || !d.cur ? 'rewards' : d.cur} boost is on!`, '🎉 ADMIN EVENT'); } return false; }
    if (!w) return null;   // the game hasn't finished loading: try again next time
    if (c.kind === 'gift' || c.kind === 'set') {
      const key = d.cur === 'main' ? Object.keys(w.cur)[0] : d.cur, cur = w.cur[key]; if (!cur) return true;   // 'main' = this game's own money; anything else may belong to another game
      const n = Math.max(0, Math.round(+d.n || 0));
      cur.set(c.kind === 'gift' ? (+cur.get() || 0) + n : n); last[key] = +cur.get(); w.save(); W0.giftT = 1;
      say(c.kind === 'gift' ? `🎁 You got ${n.toLocaleString()} ${cur.n}!` : `Your ${cur.n} were set to ${n.toLocaleString()}.`);
      return true;
    }
    if (c.kind === 'unlock') { if (!w.unlock) return true; w.unlock(); w.save(); say('🔓 Everything is unlocked!'); return true; }
    return true;
  }
  function banScreen(b) {
    let el = document.getElementById('krBan');
    if (!b) { if (el) { el.remove(); location.reload(); } return; }
    if (el) return;
    el = document.createElement('div'); el.id = 'krBan';
    const until = b.until ? 'until ' + new Date(b.until).toLocaleString() : 'for good';
    el.innerHTML = `<div class="b"><h1>🚫 You're banned</h1><p>This account can't play ${until}.</p>${b.reason ? '<p><b>Reason:</b> </p>' : ''}<p style="font-size:13px;opacity:.7">If you think this is a mistake, talk to the game's owner.</p></div>`;
    if (b.reason) el.querySelectorAll('p')[1].appendChild(document.createTextNode(b.reason));
    for (const ev of ['keydown', 'keyup', 'pointerdown', 'touchstart', 'click']) el.addEventListener(ev, e => { e.stopPropagation(); e.preventDefault(); }, true);
    document.body.appendChild(el);
    try { for (const a of document.querySelectorAll('audio')) a.pause(); } catch (e) {}
  }
  /* ---------- watched by an admin: report what this account does (money in this game, plus game extras) ---------- */
  const W0 = { t:Date.now(), vals:null, lastRep:0 };
  const report = (kind, detail) => cli().then(c => c.rpc('soc_flag', { p_game:GAME, p_kind:kind, p_detail:String(detail).slice(0, 290) })).catch(() => {});
  window.KR_REPORT = report;
  setInterval(() => {
    const Wt = window.KR_WATCH; if (!Wt || Wt.until < Date.now() || !SOC.user) return;
    const w = wallet(); const vals = {}; if (w) for (const k in w.cur) vals[k] = +w.cur[k].get() || 0;
    const now = Date.now(), gifted = BOOST.list.length > 0;
    // a big jump in money between checks that no admin gift or boost explains
    if (W0.vals) for (const k in vals) { const d = vals[k] - (W0.vals[k] || 0); if (!gifted && d > 50000 && !W0.giftT) report('👁 money jump', `${w.cur[k].n} +${d.toLocaleString()} in ${Math.round((now - W0.t) / 1000)} s (now ${vals[k].toLocaleString()})`); }
    W0.giftT = 0; W0.vals = vals; W0.t = now;
    if (now - W0.lastRep > 180000) { W0.lastRep = now;
      const extra = typeof window.KR_WATCH_EXTRA === 'function' ? window.KR_WATCH_EXTRA() : '';
      report('👁 watch report', `${GAME}: ` + Object.entries(vals).map(([k, v]) => `${w.cur[k].n} ${v.toLocaleString()}`).join(', ') + (extra ? ' · ' + extra : '')); }
  }, 10000);
  /* live feed for the admin: about once a second, what this watched player is doing (game state only), on a
     realtime channel named after the watch, so only the admin page that started it listens */
  const LIVE = { ch:null, id:null, t:0 };
  setInterval(async () => {
    const Wt = window.KR_WATCH, on = Wt && Wt.until > Date.now() && SOC.user;
    if (!on) { if (LIVE.ch) { try { LIVE.ch.unsubscribe(); } catch (e) {} LIVE.ch = null; } return; }
    try {
      if (!LIVE.ch || LIVE.id !== Wt.id) { const c = await cli(); LIVE.id = Wt.id; LIVE.ok = false; LIVE.ch = c.channel('krw-' + Wt.id, { config:{ broadcast:{ self:false } } }); LIVE.ch.on('broadcast', { event:'view' }, () => { LIVE.viewT = Date.now(); }); LIVE.ch.subscribe(st => { LIVE.ok = st === 'SUBSCRIBED'; }); }
      if (!LIVE.ok) return;
      let p = { game:GAME, t:Date.now(), hidden:document.hidden };
      if (typeof window.KR_LIVE === 'function') try { Object.assign(p, window.KR_LIVE()); } catch (e) {}
      const w = wallet(); if (w) { p.money = {}; for (const k in w.cur) p.money[w.cur[k].n] = +w.cur[k].get() || 0; }
      LIVE.ch.send({ type:'broadcast', event:'s', payload:p });
    } catch (e) {}
  }, 1000);
  // an admin has their view open: send what this player's camera sees about 10 times a second, and tell the player
  setInterval(() => {
    const viewing = LIVE.ch && LIVE.ok && LIVE.viewT && Date.now() - LIVE.viewT < 6000 && window.KR_WATCH && window.KR_WATCH.until > Date.now();
    let tag = document.getElementById('krViewed');
    if (!viewing) { if (tag) tag.remove(); return; }
    if (!tag) { tag = document.createElement('div'); tag.id = 'krViewed'; tag.textContent = '👁 An admin is watching your game'; tag.style.cssText = 'position:fixed;left:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:9001;background:rgba(10,14,24,.7);color:#ffd23f;font:700 12px system-ui,sans-serif;padding:5px 9px;border-radius:8px;pointer-events:none'; document.body.appendChild(tag); }
    if (typeof window.KR_VIEW === 'function') try { const v = window.KR_VIEW(); if (v) LIVE.ch.send({ type:'broadcast', event:'v', payload:v }); } catch (e) {}
  }, 100);
  /* the player's real screen for the admin, from any game: a small picture of the game canvas about 3 times a second,
     only while an admin has it open (the player sees "👁 An admin is watching your game") */
  const SHOT = { want:false, got:false, cv:null, g:null, last:0, hooked:null };
  function shotHook() {
    let R = null; try { R = typeof renderer !== 'undefined' ? renderer : null; } catch (e) {}
    if (!R || !R.render || SHOT.hooked === R) return;
    const o = R.render; SHOT.hooked = R;
    R.render = function (sc, cam) { o.call(this, sc, cam); try { if (SHOT.want && this.getRenderTarget() === null) { SHOT.g.drawImage(this.domElement, 0, 0, SHOT.cv.width, SHOT.cv.height); SHOT.got = true; } } catch (e) {} };
  }
  function shotSize() {
    let src = null; try { src = typeof renderer !== 'undefined' && renderer.domElement; } catch (e) {}
    if (!src) { let best = 0; document.querySelectorAll('canvas').forEach(c => { const a = c.width * c.height; if (a > best && c.offsetParent !== null) { best = a; src = c; } }); }
    if (!src) return null;
    if (!SHOT.cv) { SHOT.cv = document.createElement('canvas'); SHOT.g = SHOT.cv.getContext('2d'); }
    const w = 288, h = Math.max(96, Math.round(w * (src.height || 9) / (src.width || 16)));   // small pictures, many per second = smooth
    if (SHOT.cv.width !== w || SHOT.cv.height !== h) { SHOT.cv.width = w; SHOT.cv.height = h; }
    return src;
  }
  setInterval(() => {
    const viewing = LIVE.ch && LIVE.ok && LIVE.viewT && Date.now() - LIVE.viewT < 6000;
    if (!viewing) { SHOT.want = false; return; }
    shotHook(); const src = shotSize(); if (!src) return;
    if (SHOT.got && !SHOT.enc) { SHOT.got = false; SHOT.want = false; SHOT.last = Date.now(); SHOT.enc = true;   // encode off the main path (toBlob is async), one picture at a time
      const done = d => { SHOT.enc = false; if (d && LIVE.ch) try { LIVE.ch.send({ type:'broadcast', event:'img', payload:{ d, g:GAME } }); } catch (e) {} };
      try { SHOT.cv.toBlob(bl => { if (!bl) return done(null); const fr = new FileReader(); fr.onload = () => done(fr.result); fr.onerror = () => done(null); fr.readAsDataURL(bl); }, 'image/jpeg', .35); } catch (e) { done(null); }
      return; }
    if (SHOT.enc || Date.now() - SHOT.last < 90) return;   // up to about 10 pictures a second
    if (SHOT.hooked) { SHOT.want = true; if (Date.now() - SHOT.last > 2000) { try { SHOT.g.drawImage(src, 0, 0, SHOT.cv.width, SHOT.cv.height); SHOT.got = true; } catch (e) {} } }   // the game isn't drawing (menu, paused): take the page's canvas as it is
    else { try { SHOT.g.drawImage(src, 0, 0, SHOT.cv.width, SHOT.cv.height); SHOT.got = true; } catch (e) {} }
  }, 30);
  // a nudge from the admin: check for commands right now instead of waiting up to 45 seconds
  let nudge = null;
  setInterval(async () => { const u = SOC.user && SOC.user.id; if (!u || (nudge && nudge.u === u)) return; try { const c = await cli(); if (nudge) try { nudge.ch.unsubscribe(); } catch (e) {} const ch = c.channel('kru-' + u); ch.on('broadcast', { event:'poll' }, () => poll()); ch.subscribe(); nudge = { u, ch }; } catch (e) {} }, 2000);

  window.KR_CLI = cli;

  let busy = false;
  async function poll() {
    if (busy) return new Promise(r => setTimeout(() => r(poll()), 800));
    if (!SOC.user || navigator.onLine === false) return; busy = true;
    try {
      const c = await cli(); const { data, error } = await c.rpc('soc_my_status', { p_game:GAME });
      if (error || !data) return;
      banScreen(data.ban);
      for (const cmd of data.cmds || []) { const r = run(cmd); if (r === true) c.rpc('soc_cmd_done', { p_id:cmd.id }).then(() => {}, () => {}); }
    } catch (e) {} finally { busy = false; }
  }
  let uid = null;
  setInterval(() => { const u = SOC.user && SOC.user.id; if (u && u !== uid) { uid = u; poll(); } }, 1000);
  setInterval(poll, 45000);
  window.KR_POLL = poll;
  // tell the server which room you're in, so the admin can come and spectate
  let roomSent = null, roomT = 0;
  setInterval(async () => {
    if (!SOC.user || navigator.onLine === false) return;
    let r = ''; try { r = ((A.specRoom || A.myRoom) && (A.specRoom || A.myRoom)()) || ''; } catch (e) {}
    if (r === roomSent && Date.now() - roomT < 60000) return; roomSent = r; roomT = Date.now();
    try { await (await cli()).rpc('soc_set_room', { p_room:r }); } catch (e) {}
  }, 5000);

  /* ---------- anti-cheat: was a save changed outside the game? ---------- */
  const KEYS = { deadeye:['dp_prog'], gts:['gts_money', 'gts_inv', 'gts_story', 'gts_jobs'], kickoff:['kr_profile', 'kr_career', 'kr_rts', 'kr_mc', 'kr_pc'], skywarden:['sw_credits'] }[GAME] || [];
  const SALT = 'kr·sig·7f3a';
  const sig = s => { let h = 2166136261; s = SALT + s; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const SIGS = J('kr_sig', {}), bad = [];
  for (const k of KEYS) { const v = ls.getItem(k); if (v == null) continue; if (SIGS[k] && SIGS[k] !== sig(v)) bad.push(k); }
  const setItem0 = Storage.prototype.setItem;
  const resign = (k, v) => { if (!KEYS.includes(k)) return; SIGS[k] = sig(String(v)); try { setItem0.call(ls, 'kr_sig', JSON.stringify(SIGS)); } catch (e) {} };
  Storage.prototype.setItem = function (k, v) { const r = setItem0.apply(this, arguments); if (this === ls) resign(k, v); return r; };
  for (const k of KEYS) { const v = ls.getItem(k); if (v != null) resign(k, v); }   // sign what's there now (first time, or after a flag)
  if (bad.length) {
    const report = async () => { if (!SOC.user) return setTimeout(report, 5000); try { await (await cli()).rpc('soc_flag', { p_game:GAME, p_kind:'edited save', p_detail:'changed outside the game: ' + bad.join(', ') }); } catch (e) {} };
    setTimeout(report, 3000);
  }
})();
