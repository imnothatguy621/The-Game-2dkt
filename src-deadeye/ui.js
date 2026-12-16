/* ================= menus: home, modes, custom lobbies, Armory, leaderboards, settings, pause, results ================= */
const UI = {
  cur:null, lb:{ metric:'kd', period:'all', scope:'global' }, arm:{ tab:'weapons', sel:'scout' }, custom:{ map:'random', mode:'ffa', gravity:1, infinite:false, only:'', score:25, time:300, bots:true, skill:1 },
  el:() => $('ui'),
  show(name, arg) {
    this.cur = name; const el = this.el();
    if (!name) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false; el.innerHTML = this['s_' + name](arg); el.scrollTop = 0;
    el.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); audioInit(); this.act(b.dataset.a, b.dataset.v, b); }));
    el.querySelectorAll('input,select').forEach(i => i.addEventListener('input', () => this.input(i)));
    if (name === 'lb') this.loadLB();
  },
  refresh() { if (this.cur && this.cur !== 'busy') this.show(this.cur); },
  toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; $('toasts').appendChild(d); setTimeout(() => d.remove(), 4200); },
  busy(t) { const b = $('busy'); b.hidden = !t; b.querySelector('span').textContent = t || ''; },
  top(title, back) { return `<div class="top">${back !== false ? `<button class="back" data-a="go" data-v="${back || 'menu'}">‹ Back</button>` : ''}<h2>${title}</h2><div class="cr">◆ ${PROG.credits().toLocaleString()}</div></div>`; },

  s_menu() {
    const room = new URLSearchParams(location.search).get('room');
    return `<div class="home">
      <div class="logo"><small>ARENA SHOOTER · 40+ WEAPONS</small><h1>DEADEYE<em>PROTOCOL</em></h1></div>
      ${(() => { const R = PROG.rank(); const pct = R.nx ? Math.round((R.rp - R.t.at) / (R.nx.at - R.t.at) * 100) : 100; return `<div class="who">Playing as <b>${esc(PROG.name())}</b> · <span class="cr">◆ ${PROG.credits().toLocaleString()} credits</span></div>
      <div class="rankb" style="--rc:${R.t.c}"><span class="ri">${R.t.i}</span><b>${R.t.n}</b><i><s style="width:${pct}%"></s></i><small>${R.rp} RP${R.nx ? ' · ' + (R.nx.at - R.rp) + ' to ' + R.nx.n : ' · top rank'}</small></div>`; })()}
      ${room ? `<button class="big pink" data-a="join" data-v="${esc(room.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}">Join your friend's lobby ${esc(room.toUpperCase())}</button>` : ''}
      <button class="big pri" data-a="quick" data-v="ffa">▶ QUICK PLAY<small>Free-for-All online · bots fill empty spots</small></button>
      ${(() => { const R = PROG.rank(); return `<div class="rankrow" style="--rc:${R.t.c}"><button class="big rankbtn" data-a="quick" data-v="ranked">${R.t.i} RANKED<small>${R.t.n} · win rank points · bots match your rank</small></button><button class="rankbots" data-a="bots" data-v="ranked">Vs bots only</button></div>`; })()}
      <div class="duelrow brrow"><b>🪂 BATTLE ROYALE</b><button data-a="bots" data-v="br">Build</button><button data-a="bots" data-v="brz">Zero Build</button></div>
      <div class="duelrow"><b>⚔ 1v1 DUEL</b><button data-a="quick" data-v="duel">Online</button><button data-a="duelBot">Vs a bot</button><button data-a="duelFriend">Vs a friend</button></div>
      <div class="grid2">
        <button class="card" data-a="go" data-v="modes"><b>Game modes</b><small>FFA · Infected (new!) · Gun Game · One in the Chamber · King of the Hill</small></button>
        <button class="card" data-a="go" data-v="custom"><b>Custom lobby</b><small>Your rules, share a link with friends</small></button>
        <button class="card" data-a="go" data-v="armory"><b>Armory</b><small>Snipers, rifles, rockets, melee, gadgets</small></button>
        <button class="card" data-a="go" data-v="lb"><b>Leaderboards</b><small>Global and friends</small></button>
        <button class="card" data-a="friends"><b>👥 Friends</b><small>Add friends, see who's online, join their match</small></button>
        <button class="card trc" data-a="testRange"><b>🎯 Test Range</b><small>Try every weapon free, even ones you don't own</small></button>
      </div>
      <div class="daily"><h4>📅 Daily challenges <small>new ones every day</small></h4>${PROG.daily().map(c => `<div class="dc ${c.done ? 'done' : ''}"><span>${c.done ? '✅' : '◻️'} ${esc(c.n)}</span><i><s style="width:${Math.round(c.p / c.goal * 100)}%"></s></i><b>${c.done ? 'Done' : c.p + '/' + c.goal} · ◆${c.r}</b></div>`).join('')}</div>
      <div class="row"><button data-a="go" data-v="maps">🗺 Map: <b>${SET.map === 'random' || !MAPS[SET.map] ? 'Random' : esc(MAPS[SET.map].n)}</b></button><button data-a="botcycle">🤖 Bots: <b>${BOT_SKILL[G.botSkill].n}</b></button><button data-a="go" data-v="settings">⚙ Settings</button><button data-a="go" data-v="help">? How to play</button><button data-a="go" data-v="credits">★ Credits</button><a class="btn" href="/">⚽ Kickoff Rivals</a><a class="btn" href="/skywarden">✈ Skywarden</a></div>
    </div>`;
  },
  s_modes() {
    return this.top('Game modes') + `<div class="modes">${Object.entries(MODES).map(([k, m]) => `<div class="mode m-${k}"><h3>${m.n}</h3><p>${m.s}.</p><p class="d">${k === 'ffa' ? '8 to 12 players. Instant respawns. First to 20 KOs or most KOs when time runs out.' : k === 'duel' ? 'Just you and one opponent on a small map. Every round you both get the same random loadout and one life. Win 5 rounds to win the duel.' : k === 'gg' ? 'Everyone starts with an assault rifle. Each KO swaps you to the next weapon: rockets, minigun, flamethrower, snipers, bows… and finally the katana.' : k === 'oitc' ? 'Everyone gets a revolver with 1 bullet and a knife. Any hit is a KO. Last one standing wins.' : 'Two teams of 4. Stand on the glowing hill to score. The hill moves every minute.'}</p>
      <div class="row">${m.offline ? '' : `<button class="pri" data-a="quick" data-v="${k}">Play online</button>`}<button class="${m.offline ? 'pri' : ''}" data-a="bots" data-v="${k}">${m.offline ? 'Play vs bots' : 'Practice vs bots'}</button></div></div>`).join('')}</div>
      <div class="row center"><label>Bot skill <select data-k="skill">${BOT_SKILL.map((b, i) => `<option value="${i}" ${G.botSkill === i ? 'selected' : ''}>${b.n}</option>`).join('')}</select></label></div>`;
  },
  s_custom() {
    const C = this.custom;
    const opt = (v, t, cur) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${t}</option>`;
    return this.top('Custom lobby') + `<div class="panel">
      <h3>Make a lobby</h3>
      <label>Map <select data-c="map">${opt('random', 'Random', C.map)}${MAP_ORDER.map(k => opt(k, MAPS[k].n, C.map)).join('')}</select></label>
      <label>Mode <select data-c="mode">${Object.entries(MODES).map(([k, m]) => opt(k, m.n, C.mode)).join('')}</select></label>
      <label>Gravity <b>${Math.round(C.gravity * 100)}%</b><input type="range" min="0.3" max="1.6" step="0.1" value="${C.gravity}" data-c="gravity"></label>
      <label>Weapons <select data-c="only">${opt('', 'Any (your loadout)', C.only)}${WDEF.filter(w => (w.slot === 'pri' || w.slot === 'sec') && !w.admin).map(w => opt(w.id, w.n + ' only', C.only)).join('')}</select></label>
      <label class="tog"><input type="checkbox" data-c="infinite" ${C.infinite ? 'checked' : ''}> Infinite ammo</label>
      <label class="tog"><input type="checkbox" data-c="bots" ${C.bots ? 'checked' : ''}> Fill empty spots with bots</label>
      <label>Score to win <select data-c="score">${[10, 15, 25, 40, 60].map(v => opt(v, v + (C.mode === 'koth' ? ' × 4 hill seconds' : ' KOs'), C.score)).join('')}</select></label>
      <label>Time <select data-c="time">${[180, 240, 300, 420].map(v => opt(v, v / 60 + ' minutes', C.time)).join('')}</select></label>
      <div class="row"><button class="pri" data-a="mkLobby">Create lobby</button><button data-a="mkBots">Play offline with these rules</button></div>
    </div>
    <div class="panel"><h3>Join a lobby</h3><p>Type the code your friend sees on their screen.</p>
      <div class="row"><input id="joinCode" maxlength="8" placeholder="CODE" autocomplete="off" style="text-transform:uppercase;max-width:200px"><button class="pri" data-a="joinTyped">Join</button></div></div>`;
  },
  customRules() { const C = this.custom; return { custom:true, gravity:+C.gravity, infinite:!!C.infinite, only:C.only || null, score:C.mode === 'koth' ? +C.score * 4 : +C.score, time:+C.time, bots:!!C.bots, custom:true, map:C.map === 'random' ? null : C.map, ...(C.mode === 'duel' ? { score:999, time:75, rounds:5, size:2 } : {}) }; },
  s_maps() {
    const card = id => id === 'random'
      ? `<div class="mapc${SET.map === id ? ' on' : ''}"><i style="background:conic-gradient(#ff5d73,#ffc83d,#4ade80,#4ea1ff,#b388ff,#ff5d73)"></i><b>🎲 Random</b><small>A different map every match</small><div class="mbtns"><button data-a="pickMap" data-v="random">${SET.map === 'random' ? '★ Your choice' : '☆ Use Random'}</button></div></div>`
      : `<div class="mapc${SET.map === id ? ' on' : ''}"><i style="${mapThumb(id)}"></i><b>${esc(MAPS[id].n)}</b><small>${esc(MAPS[id].desc)}</small><div class="mbtns"><button class="pri" data-a="playMap" data-v="${id}">▶ Play</button><button data-a="pickMap" data-v="${id}">${SET.map === id ? '★ Your map' : '☆ Use online'}</button></div></div>`;
    return this.top('Maps') + `<p class="d" style="text-align:center"><b>▶ Play</b> starts a match on that map right now (with bots). <b>☆ Use online</b> makes it your map for Quick Play lobbies you host.</p><div class="maps">${['random', ...MAP_ORDER].map(card).join('')}</div>`;
  },
  s_armory() {
    const A = this.arm, T = (k, n) => `<button class="${A.tab === k ? 'on' : ''}" data-a="armTab" data-v="${k}">${n}</button>`;
    let body = '';
    if (A.tab === 'weapons') {
      const cats = (MOD.admin() ? [['admin', '👑 Admin arsenal', 'Only you can see these']] : []).concat([['auto', 'Rifles', 'Primary'], ['close', 'Close range', 'Primary'], ['heavy', 'Heavy & explosive', 'Primary'], ['sniper', 'Snipers', 'Primary'], ['side', 'Secondaries', 'Secondary'], ['melee', 'Melee', 'Melee · F'], ['util', 'Gadgets', 'Gadget · G']]);
      const L = PROG.loadout();
      body = `<p class="d">Your loadout: <b>${esc(WBY[L.primary].n)}</b> · <b>${esc(WBY[L.secondary].n)}</b> · <b>${esc(WBY[L.melee].n)}</b> · <b>${esc(WBY[L.util].n)}</b>. Keys 1 2 3 switch, Q swaps, F melee, G gadget.</p>` + cats.map(([c, n, sl]) => `<h3>${n} <span class="slotlbl">${sl}</span></h3><div class="wgrid">${WDEF.filter(w => w.cat === c).map(w => {
        const own = PROG.owns(w.id), eq = L.primary === w.id || L.secondary === w.id || L.melee === w.id || L.util === w.id;
        const bar = (v, m) => `<i style="width:${Math.round(clamp(v / m, 0, 1) * 100)}%"></i>`;
        return `<div class="wc ${eq ? 'eq' : ''}" style="--a:#${new THREE.Color(w.acc).getHexString()}"><b>${w.n}</b><p>${w.desc}</p>
          ${w.slot === 'util' ? `<div class="stat">Charges<span>${bar(w.util.n, 2)}</span></div><div class="stat">Recharge<span>${bar(30 - w.util.rech, 24)}</span></div>` : `<div class="stat">Damage<span>${bar(w.proj && w.proj.splash ? w.proj.splash.dmg : w.body * (w.pellets || 1) * (w.burst || 1), 130)}</span></div><div class="stat">Fire rate<span>${bar(1 / w.cycle, w.fire === 'melee' ? 4 : 11)}</span></div><div class="stat">Mobility<span>${bar(w.move - .7, .5)}</span></div>`}
          <button class="try" data-a="testRange" data-v="${w.id}">🎯 Try</button>${eq ? '<button disabled>Equipped</button>' : own ? `<button class="pri" data-a="equip" data-v="${w.id}">Equip</button>` : `<button class="buy" data-a="buy" data-v="${w.id}" ${PROG.credits() < w.cost ? 'disabled' : ''}>◆ ${w.cost.toLocaleString()}</button>`}</div>`; }).join('')}</div>`).join('');
    } else if (A.tab === 'camos') {
      const w = WBY[A.sel] || WBY.scout, s = PROG.ws(w.id);
      body = `<label>Weapon <select data-k="armSel">${WDEF.filter(x => (x.slot === 'pri' || x.slot === 'sec') && (!x.admin || MOD.admin())).map(x => `<option value="${x.id}" ${x.id === w.id ? 'selected' : ''}>${x.n}${PROG.owns(x.id) ? '' : ' (locked)'}</option>`).join('')}</select></label>
        <p class="d">Mastery camos are earned by playing, never bought. ${w.n}: ${s.k} KOs · ${s.hs} headshots · ${s.air} mid-air KOs.</p>
        <div class="camos">${CAMOS.map(c => { const ok = PROG.camoOk(w.id, c.id), on = PROG.camoFor(w.id) === c.id; const need = c.need ? (c.need.kills ? [s.k, c.need.kills] : c.need.hs ? [s.hs, c.need.hs] : [s.air, c.need.air]) : null;
          return `<button class="camo c-${c.id} ${on ? 'on' : ''}" ${ok ? `data-a="camo" data-v="${c.id}"` : 'disabled'}><i></i><b>${c.n}</b><small>${ok ? (on ? 'Equipped' : 'Tap to equip') : c.hint + ' · ' + Math.min(need[0], need[1]) + '/' + need[1]}</small>${need && !ok ? `<span class="pg"><i style="width:${need[0] / need[1] * 100}%"></i></span>` : ''}</button>`; }).join('')}</div>`;
    } else {
      const R = PROG.reticle();
      body = `<div class="retp"><div class="scopeprev">${PROG.reticleSVG(R.shape, R.color, true)}</div><div>
        <h3>Shape</h3><div class="row">${RET_SHAPES.map(s => `<button class="rs ${R.shape === s ? 'on' : ''}" data-a="ret" data-v="shape:${s}">${PROG.reticleSVG(s, R.color, false)}<small>${s}</small></button>`).join('')}</div>
        <h3>Colour</h3><div class="row">${RET_COLS.map(c => `<button class="sw ${R.color === c ? 'on' : ''}" style="background:${c}" data-a="ret" data-v="color:${c}" aria-label="colour ${c}"></button>`).join('')}</div>
        <h3>Starting zoom</h3><div class="row"><button class="${!R.zoom ? 'on' : ''}" data-a="ret" data-v="zoom:0">Low zoom</button><button class="${R.zoom ? 'on' : ''}" data-a="ret" data-v="zoom:1">High zoom</button></div>
        <p class="d">Switch zoom in a match with the mouse wheel, Z, or the 🔍 button.</p></div></div>`;
    }
    return this.top('Armory') + `<div class="tabs">${T('weapons', 'Weapons')}${T('camos', 'Mastery camos')}${T('reticle', 'Reticle')}</div>` + body;
  },
  s_lb() {
    const L = this.lb, b = (k, v, n) => `<button class="${L[k] === v ? 'on' : ''}" data-a="lb" data-v="${k}:${v}">${n}</button>`;
    return this.top('Leaderboards') + `<div class="tabs">${b('metric', 'kd', 'K/D')}${b('metric', 'kills', 'KOs')}${b('metric', 'longest', 'Longest headshot')}${b('metric', 'streak', 'Best streak')}${b('metric', 'wins', 'Wins')}</div>
      <div class="tabs small">${b('period', 'day', 'Today')}${b('period', 'all', 'All time')}<span style="width:12px"></span>${b('scope', 'global', 'Global')}${b('scope', 'friends', 'Friends')}</div>
      <div id="lbBody" class="panel"><p>Loading…</p></div>
      <p class="d center">Online and practice matches longer than a minute count. K/D needs 10 KOs + outs.</p>`;
  },
  async loadLB() {
    const L = this.lb, r = await PROG.board(L.metric, L.period, L.scope), el = $('lbBody'); if (!el || this.cur !== 'lb') return;
    if (r.err === 'signin') { el.innerHTML = '<p>Sign in (👤 button) to see the leaderboards and get on them.</p>'; return; }
    if (r.err) { el.innerHTML = `<p>Could not load the leaderboard. Try again in a moment.</p>`; return; }
    if (!r.rows.length) { el.innerHTML = `<p>${L.scope === 'friends' ? 'No scores from you or your friends yet.' : 'No scores yet. Be the first!'}</p>`; return; }
    const fmt = v => L.metric === 'kd' ? (+v).toFixed(2) : L.metric === 'longest' ? Math.round(v) + 'm' : Math.round(v);
    el.innerHTML = `<table class="lbt">${r.rows.map(x => `<tr class="${x.me ? 'me' : ''}"><td>${x.rank <= 3 ? ['🥇', '🥈', '🥉'][x.rank - 1] : '#' + x.rank}</td><td>${esc(x.username)}</td><td>${fmt(x.value)}</td></tr>`).join('')}</table>`;
  },
  s_settings() {
    const r = (k, n, a, b, st, f) => `<label>${n} <b>${f ? f(SET[k]) : SET[k]}</b><input type="range" min="${a}" max="${b}" step="${st}" value="${SET[k]}" data-s="${k}"></label>`;
    return this.top('Settings', G.state === 'paused' ? 'pause' : 'menu') + `<div class="panel">
      ${r('sens', 'Mouse sensitivity', .2, 3, .05, v => (+v).toFixed(2))}
      ${r('tsens', 'Touch sensitivity', .2, 3, .05, v => (+v).toFixed(2))}
      ${r('fov', 'Field of view', 70, 110, 1)}
      ${r('vol', 'Volume', 0, 1, .05, v => Math.round(v * 100) + '%')}
      <label>Graphics <select data-s="q"><option value="0" ${SET.q == 0 ? 'selected' : ''}>Fastest</option><option value="1" ${SET.q == 1 ? 'selected' : ''}>Balanced</option><option value="2" ${SET.q == 2 ? 'selected' : ''}>Sharp</option></select></label>
      <label class="chk"><input type="checkbox" data-s="shadows" ${SET.shadows ? 'checked' : ''}> Sun shadows (prettier, slower on tablets)</label>
      <label>Shader effects <select data-s="fx"><option value="auto" ${(SET.fx || 'auto') === 'auto' ? 'selected' : ''}>Auto (by device)</option><option value="on" ${SET.fx === 'on' ? 'selected' : ''}>On</option><option value="off" ${SET.fx === 'off' ? 'selected' : ''}>Off</option></select> <small style="opacity:.7">${POST.on ? 'on now' : 'off now'}${(SET.fx || 'auto') === 'auto' ? ' · your device: ' + (gpuTier() === 'high' ? 'strong' : 'light') : ''}</small></label>
      <label class="chk"><input type="checkbox" data-s="aimAssist" ${SET.aimAssist !== false ? 'checked' : ''}> Aim assist (aim sticks to enemies a little)</label>
      <label>Bot difficulty <select data-k="skill">${BOT_SKILL.map((b, i) => `<option value="${i}" ${G.botSkill === i ? 'selected' : ''}>${b.n}</option>`).join('')}</select></label>
      <label class="tog"><input type="checkbox" data-s="dyn" ${SET.dyn ? 'checked' : ''}> Dynamic resolution (keeps frame rate smooth)</label>
      <label class="tog"><input type="checkbox" data-s="showFps" ${SET.showFps ? 'checked' : ''}> Show frame rate</label>
      <label class="tog"><input type="checkbox" data-s="invert" ${SET.invert ? 'checked' : ''}> Invert look up/down</label>
      ${this._qchg ? '<p class="d">Graphics change applies after a restart. <button data-a="reload">Restart now</button></p>' : ''}
    </div>`;
  },
  s_help() {
    return this.top('How to play') + `<div class="panel help">
      <h3>The one-tap quick-scope</h3><p><b>Hold</b> fire to scope in (slower aim for precision). <b>Let go</b> to shoot. A quick <b>tap</b> without holding fires from the hip, which is much less accurate. Bolt-action rifles pop out of the scope after every shot.</p>
      <h3>Move fast</h3><p><b>Slide</b> while running (great down ramps). <b>Bunny-hop</b> by jumping again the moment you land. Step on the green <b>jump pads</b> to fly up to the towers. You can steer in the air.</p>
      <h3>Weapons</h3><p>Snipers: <b>hold</b> fire to scope, <b>let go</b> to shoot. Every other gun fires when you press (automatics keep firing while held) and <b>right click aims down the sights</b>. The minigun spins up first; the bow fires harder the longer you draw. Melee weapons have a right-click ability (block, dash, spin, build a wall). Your gadget (grenade, jump pad, medkit, grappler…) is on <b>G</b> and recharges by itself.</p>
      <h3>Power-ups</h3><p>Glowing crystals on the map's best spots: ⚔ damage boost, ✚ health, ⛨ overshield, ➤ speed. A 5 KO streak calls in a UAV that shows enemies through walls.</p>
      <h3>Controls</h3><div class="keys"><div><b>Keyboard + mouse</b><br>WASD move · Mouse aim · Left click fire · Right click scope / aim / ability · Space jump (jump right as you land to bunny-hop) · Shift sprint · Ctrl/C slide (sprint first for a boost) · jump at a ledge to climb it · Y inspect · 1 2 3 weapons · Q swap · G gadget · R reload · F melee · Wheel/Z zoom · Tab scores · Esc pause</div>
      <div><b>Tablet</b><br>Left thumb: move stick (anywhere on the left). Right thumb: drag to look. Hold <b>FIRE</b> to scope (drag it to fine-aim) and let go to shoot. ◎ scopes without firing. Also: jump, slide, ⇄ switch weapon, reload, 🗡 melee, 💣 gadget, zoom.</div>
      <div><b>Controller</b><br>Left stick move · Right stick aim · RT fire · LT scope/aim · A jump · B slide · Y switch · X reload · RB melee · LB gadget</div></div>
      <h3>Credits</h3><p>Earn credits for KOs, headshots, long shots, mid-air KOs, wall-bangs and winning. Spend them in the Armory. Camos come from mastery only.</p>
    </div>`;
  },
  s_credits() {
    const L = (t, u) => `<a href="${u}" target="_blank" rel="noopener" style="color:var(--cy)">${t}</a>`;
    return this.top('Credits') + `<div class="panel help">
      <h3>Deadeye Protocol</h3><p>Game design and ideas: the creator of this site. Built with Claude (Anthropic).</p>
      <h3>Guns</h3><p>“Ultimate Gun Pack” by <b>Quaternius</b> · CC0 public domain · ${L('OpenGameArt', 'https://opengameart.org/content/low-poly-guns-pack')}. Repainted in a clean colour-blocked style. The crossbow is built from its scope plus coded parts.</p>
      <h3>Surface textures</h3><p>Concrete, plaster, tiles, planks, grass, sand, snow, metal, brick, cobblestone, stone, marble, carpet, asphalt, rock, dirt, granite and rubber from <b>Poly Haven</b> · CC0 public domain · ${L('polyhaven.com', 'https://polyhaven.com/textures')}. Turned into grey detail + normal maps and tinted per map.</p>
      <h3>Look</h3><p>Players, map and arms are built in code from bevelled blocks: block-avatar style characters, colour-blocked concrete, containers, catwalks and trims. Map style inspired by the low-poly FPS maps collection by Johannes Nienaber on ${L('Sketchfab', 'https://sketchfab.com/Johannesnienaber/collections/fps-maps-df253ccba70b44d0b6eff0978239320b')} (inspiration only, no files used).</p>
      <h3>Tech</h3><p>${L('three.js', 'https://threejs.org')} (MIT) for 3D · ${L('PeerJS', 'https://peerjs.com')} (MIT) for online matches · ${L('Supabase', 'https://supabase.com')} for accounts, friends and leaderboards.</p>
      <h3>Sound</h3><p>All sound effects are made in code with the Web Audio API.</p>
    </div>`;
  },
  s_pause() {
    const lobby = NET.role !== 'off' && !NET.pub && NET.code;
    return `<div class="pause"><h2>Paused${G.online ? ' <small>(the match keeps going)</small>' : ''}</h2>
      ${lobby ? `<div class="panel center"><p>Lobby code</p><div class="code">${esc(NET.code)}</div><button data-a="copy">Copy invite link</button></div>` : ''}
      <button class="big pri" data-a="resume">Resume</button>
      <div class="row"><button data-a="go" data-v="settings">⚙ Settings</button><button data-a="go" data-v="help">? Controls</button>${window.KR_ADMIN ? '<button data-a="mods">🛠 Mods</button>' : ''}<button class="no" data-a="leave">Leave match</button></div></div>`;
  },
  s_results(a) {
    const S = M.myStats, rows = [...M.ents.values()].map(e => [e, M.score(e.id)]).sort((x, y) => G.rules.br ? (x[0].brPlace || 99) - (y[0].brPlace || 99) : G.rules.koth || G.rules.duel ? y[1].s - x[1].s : y[1].k - x[1].k);
    const title = G.rules.br ? (a.iWon ? '#1 VICTORY ROYALE' : '#' + (S.brPlace || '?') + ' PLACE') : a.iWon ? 'VICTORY' : G.rules.teams ? (a.win === ME.team ? 'VICTORY' : 'DEFEAT') : (a.winId ? esc(M.name(a.winId)) + ' WINS' : 'MATCH OVER');
    return `<div class="results"><h1 class="${a.iWon ? 'win' : ''}">${title}</h1>
      ${G.rules.koth ? `<p class="d">Blue ${Math.floor(M.ts[0])} · Red ${Math.floor(M.ts[1])}</p>` : ''}
      <div class="stats"><div><b>${S.kills}</b>KOs</div><div><b>${S.deaths}</b>Outs</div><div><b>${S.hs}</b>Headshots</div><div><b>${Math.round(S.longest)}m</b>Longest headshot</div><div><b>${S.best}</b>Best streak</div></div>
      ${S.brPlace ? `<div class="earn" style="color:${S.brPlace === 1 ? '#ffd23f' : '#fff'}">🪂 #${S.brPlace} of ${S.brN}${S.brPlace === 1 ? ' · LAST ONE STANDING! You win, however many KOs you got' : ''}</div>` : ''}
      <div class="earn">◆ +${S.credits.toLocaleString()} credits</div>
      ${S.rank ? (() => { const R = S.rank, t = R.rank.t, nx = R.rank.nx, span = nx ? nx.at - t.at : 1, from = Math.max(0, Math.min(1, (R.before - t.at) / span)), to = nx ? Math.max(0, Math.min(1, (R.rp - t.at) / span)) : 1;
        return `<div class="rankr ${R.d >= 0 ? 'up' : 'dn'}" style="--rc:${t.c}"><div class="rk">${R.up ? '<b class="rkup">RANK UP!</b> ' : R.down ? '<b class="rkdn">Rank down</b> ' : ''}${t.i} ${t.n} · <b>${R.d >= 0 ? '+' : ''}${R.d} RP</b></div>
        <i class="rkbar"><s style="--a:${(R.up ? 0 : R.down ? 1 : from) * 100}%;--b:${to * 100}%"></s></i><small>${R.rp} RP${nx ? ' · ' + (nx.at - R.rp) + ' to ' + nx.n : ' · top rank!'}</small></div>`; })() : ''}
      <div id="vote" class="vote"></div>
      <table class="lbt">${rows.slice(0, 8).map(([e, s], i) => `<tr class="${e === ME ? 'me' : ''}"><td>${G.rules.br ? '#' + (e.brPlace || i + 1) : i + 1}</td><td>${esc(e.name)}</td><td>${s.k} KOs</td><td>${G.rules.koth ? Math.floor(s.s) + 's on hill' : G.rules.duel ? (s.s || 0) + ' rounds' : s.hs + ' HS'}</td></tr>`).join('')}</table>
      <div class="row center">${G.online ? '' : '<button data-a="voteNow">Start now</button>'}<button data-a="toMenu">Main menu</button></div></div>`;
  },
  results(win, winId, iWon) { $('hud').hidden = true; this.show('results', { win, winId, iWon }); sfx(iWon ? 'ko' : 'click', .8); },
  input(i) {
    if (i.dataset.k === 'skill') { G.botSkill = SET.botSkill = +i.value; saveSet(); return; }
    if (i.dataset.k === 'armSel') { this.arm.sel = i.value; this.show('armory'); return; }
    if (i.dataset.c) { const k = i.dataset.c; this.custom[k] = i.type === 'checkbox' ? i.checked : i.value; if (i.type === 'range') i.previousElementSibling.textContent = Math.round(i.value * 100) + '%'; if (k === 'mode') { this.custom.score = this.custom.mode === 'koth' ? 25 : 25; this.show('custom'); } return; }
    if (i.dataset.s) {
      const k = i.dataset.s; const v = i.type === 'checkbox' ? i.checked : k === 'fx' ? i.value : +i.value;
      if (k === 'q' && v !== SET.q) this._qchg = true;
      if (k === 'shadows') this._qchg = true;
      SET[k] = v; saveSet();
      if (k === 'fx') { POST.auto = true; POST.flips = 0; setupPost(); this.show('settings'); }
      if (k === 'fov') { camera.fov = vfov(SET.fov); camera.updateProjectionMatrix(); }
      if (k === 'vol' && AU.out) AU.out.gain.value = SET.vol;
      if (k === 'dyn' && !v) dynInit();
      if (k === 'showFps' && !v) $('fps').textContent = '';
      if (i.type === 'range') { const b = i.previousElementSibling; b.textContent = k === 'vol' ? Math.round(v * 100) + '%' : k === 'fov' ? v : v.toFixed(2); }
      if (k === 'q' || k === 'shadows') this.show('settings');
    }
  },
  act(a, v, b) {
    if (a === 'go') this.show(v);
    if (a === 'photo') photoOpen();
    if (a === 'friends') { if (window.SOC && SOC.openPanel) SOC.openPanel(SOC.user ? 'friends' : 'signin'); else UI.toast('Friends are still loading, try again in a second.'); }
    else if (a === 'mods') { if (typeof modPanel === 'function') modPanel(true); }
    else if (a === 'quick') { this.show(null); quickPlay(v).then(() => { if (G.state === 'menu') this.show('menu'); }); }
    else if (a === 'bots') startMatch(v, {}, false);
    else if (a === 'join' || a === 'joinTyped') {
      const code = (a === 'join' ? v : ($('joinCode').value || '')).toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length < 4) { this.toast('Type the lobby code first.'); return; }
      this.show(null);
      netJoin(code).then(r => { if (r !== 'ok') { this.show('menu'); this.toast(r === 'full' ? 'That lobby is full.' : 'Could not find lobby ' + code + '. Check the code.'); } else history.replaceState(null, '', location.pathname); });
    }
    else if (a === 'mkLobby') { const code = newCode(); this.show(null); netHost(code, this.custom.mode, this.customRules(), false).then(r => { if (r === 'ok') { this.toast('Lobby ' + code + ' is open. Press pause to copy the invite link.'); HUD.big('LOBBY ' + code, 'Friends join with this code'); } else { this.show('custom'); this.toast('Could not open the lobby. Try again.'); } }); }
    else if (a === 'testRange') startMatch('test', { map:'range', tryW:v || null }, false);
    else if (a === 'duelBot') startMatch('duel', {}, false);
    else if (a === 'duelFriend') { this.custom.mode = 'duel'; this.show('custom'); }
    else if (a === 'mkBots') startMatch(this.custom.mode, this.customRules(), false);
    else if (a === 'armTab') { this.arm.tab = v; this.show('armory'); }
    else if (a === 'buy') { if (PROG.buy(v)) { PROG.equip(v); this.toast(WBY[v].n + ' unlocked and equipped!'); sfx('ko', .6); } this.show('armory'); }
    else if (a === 'equip') { PROG.equip(v); this.show('armory'); }
    else if (a === 'camo') { PROG.setCamo(this.arm.sel, v); this.show('armory'); }
    else if (a === 'ret') { const [k, x] = v.split(':'); PROG.setRet(k, k === 'zoom' ? +x : x); this.show('armory'); }
    else if (a === 'lb') { const [k, x] = v.split(':'); this.lb[k] = x; this.show('lb'); }
    else if (a === 'resume') resumeGame();
    else if (a === 'leave') { if (G.online) leaveMatch(); else { G.state = 'over'; leaveMatch(); } }
    else if (a === 'copy') { const link = location.origin + '/deadeye?room=' + NET.code; (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => this.toast('Invite link copied!'), () => this.toast(link)); }
    else if (a === 'again') { const m = G.mode, r = G.rules, on = G.online, pub = NET.pub; leaveMatch(); if (on && pub) this.act('quick', m); else if (on) this.show('custom'); else startMatch(m, Object.assign({}, r, { map:SET.map === 'random' && !r.custom ? null : r.map }), false); }
    else if (a === 'toMenu') { VOTE.on = false; VOTE.opts = []; leaveMatch(); }
    else if (a === 'vote') voteCast(v);
    else if (a === 'voteNow') { if (VOTE.my == null && VOTE.opts.length) voteCast(VOTE.opts[0]); VOTE.endT = 0; }
    else if (a === 'reload') location.reload();
    else if (a === 'pickMap') { SET.map = v; saveSet(); if (G.state === 'menu' && v !== 'random') loadMap(v); this.show('maps'); }
    else if (a === 'playMap') startMatch('ffa', { map:v }, false);
    else if (a === 'botcycle') { G.botSkill = SET.botSkill = (G.botSkill + 1) % BOT_SKILL.length; saveSet(); this.show(this.cur); }
  },
};
function openPause() { if (G.state !== 'play') return; G.state = 'paused'; IN.fire = false; WEAP.holding = false; IN.aim = false; UI.show('pause'); }
function resumeGame() { UI.show(null); G.state = 'play'; if (!TOUCH) lockPointer(); }
