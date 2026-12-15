/* Admin screen viewer: works in Admin HQ and inside every game. Needs window.KR_CLI (a Supabase client). */
(function () {
  /* ---------- admin: watch anyone's screen from wherever you are (Admin HQ or inside any game) ---------- */
  async function spyOpen(uid, name, cmdId) {
        const c = await window.KR_CLI(); let box = document.getElementById('krSpy'); if (box) box.__close();
    box = document.createElement('div'); box.id = 'krSpy';
    box.style.cssText = 'position:fixed;right:12px;top:12px;z-index:100003;width:min(460px,92vw);background:#0b1020;border:2px solid #ffd23f;border-radius:14px;box-shadow:0 10px 40px rgba(0,0,0,.6);color:#fff;font:600 13px system-ui,sans-serif;overflow:hidden';
    box.innerHTML = '<div style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:#141b33"><b style="flex:1">📺 ' + String(name || 'Player').replace(/[<>&]/g, '') + '</b><button data-big style="background:#26304f;color:#fff;border:0;border-radius:8px;padding:5px 9px;font-weight:800">⤢</button><button data-x style="background:#ff4d6a;color:#fff;border:0;border-radius:8px;padding:5px 10px;font-weight:800">✕</button></div>'
      + '<div style="position:relative;background:#000;aspect-ratio:16/9"><img data-img style="width:100%;height:100%;object-fit:contain;display:none"><div data-st style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:16px;color:#cfd6ea">Connecting…</div></div>'
      + '<div data-info style="padding:6px 10px;color:#9aa5c4;font-size:12px">They\'ll see "👁 An admin is watching your game"</div>';
    document.body.appendChild(box);
    const img = box.querySelector('[data-img]'), st = box.querySelector('[data-st]'), info = box.querySelector('[data-info]');
    let big = false; box.querySelector('[data-big]').onclick = () => { big = !big; box.style.width = big ? 'min(960px,96vw)' : 'min(460px,92vw)'; };
    const ch = c.channel('krw-' + cmdId, { config:{ broadcast:{ self:false } } });
    let lastImg = 0, lastS = 0;
    ch.on('broadcast', { event:'img' }, m => { const d = m.payload && m.payload.d; if (!d) return; if (img.__busy) { img.__next = d; return; } img.__busy = true; img.onload = img.onerror = () => { img.__busy = false; if (img.__next) { const n = img.__next; img.__next = null; img.__busy = true; img.src = n; } }; img.src = d; img.style.display = 'block'; st.style.display = 'none'; lastImg = Date.now(); });
    ch.on('broadcast', { event:'s' }, m => { lastS = Date.now(); const p = m.payload || {}; info.textContent = '🎮 ' + (p.game || '?') + (p.hidden ? ' · their game is in the background' : '') + (p.money ? ' · ' + Object.entries(p.money).map(([k, v]) => k + ' ' + Math.round(v)).join(' · ') : ''); });
    ch.subscribe();
    const kick = c.channel('kru-' + uid); kick.subscribe(s => { if (s === 'SUBSCRIBED') kick.send({ type:'broadcast', event:'poll', payload:{} }); });
    const t0 = Date.now();
    const iv = setInterval(() => {
      try { ch.send({ type:'broadcast', event:'view', payload:{} }); } catch (e) {}
      if ((Date.now() - t0) % 10000 < 1600) try { kick.send({ type:'broadcast', event:'poll', payload:{} }); } catch (e) {}
      if (Date.now() - lastImg > 9000) { st.style.display = 'flex'; st.style.background = lastImg ? 'rgba(0,0,0,.6)' : '#000';
        st.textContent = lastS && Date.now() - lastS < 9000 ? 'Connected. Waiting for their screen…' : Date.now() - t0 < 12000 ? 'Reaching ' + (name || 'them') + '…' : (name || 'They') + ' isn\'t playing right now. Their screen shows up here as soon as they open any game (keep this open).'; }
    }, 1500);
    box.__close = () => { clearInterval(iv); try { ch.unsubscribe(); kick.unsubscribe(); } catch (e) {} box.remove(); };
    box.querySelector('[data-x]').onclick = () => box.__close();
  }
  async function spyStart(uid, name) {
    const c = await window.KR_CLI();
    // reuse a running watch on them, or start a 2-hour one
    let cmdId = null; try { const { data } = await c.rpc('soc_admin_overview'); const w = data && (data.cmds || []).find(x => x.kind === 'watch' && x.target === uid && new Date(x.expires) > new Date()); if (w) cmdId = w.id; } catch (e) {}
    if (!cmdId) { const { data, error } = await c.rpc('soc_admin_cmd', { p_target:uid, p_game:'all', p_kind:'watch', p_data:{}, p_minutes:120 }); if (error) { alert('Could not start watching: ' + error.message); return; } cmdId = data; }
    spyOpen(uid, name, cmdId);
  }
  window.KR_SPY = spyStart; window.KR_SPY_OPEN = spyOpen;
  // inside a game: a small 👁 button for admins to pick an online player
  setInterval(() => {
    let b = document.getElementById('krSpyB');
    if (!window.KR_ADMIN || /admin\.html|\/admin$/.test(location.pathname)) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('button'); b.id = 'krSpyB'; b.textContent = '👁'; b.title = 'Admin: watch a player\'s screen';
    b.style.cssText = 'position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:100002;background:rgba(10,14,24,.75);color:#ffd23f;border:1px solid #ffd23f;border-radius:10px;font:800 14px system-ui;padding:3px 10px';
    b.onclick = async () => {
      const c = await window.KR_CLI(); let list = []; try { const { data } = await c.rpc('soc_admin_players'); list = data || []; } catch (e) {}
      list.sort((x, y) => (y.online ? 1 : 0) - (x.online ? 1 : 0) || String(x.username || '').localeCompare(String(y.username || '')));
      let pk = document.getElementById('krSpyP'); if (pk) { pk.remove(); return; }
      pk = document.createElement('div'); pk.id = 'krSpyP';
      pk.style.cssText = 'position:fixed;left:50%;top:40px;transform:translateX(-50%);z-index:100003;width:min(360px,92vw);max-height:60vh;overflow:auto;background:#0b1020;border:2px solid #ffd23f;border-radius:12px;padding:8px;color:#fff;font:600 14px system-ui';
      pk.innerHTML = '<input placeholder="Search players" style="width:100%;box-sizing:border-box;padding:8px;border-radius:8px;border:0;margin-bottom:6px;font-size:16px"><div data-l></div>';
      document.body.appendChild(pk);
      const L = pk.querySelector('[data-l]'), inp = pk.querySelector('input');
      const draw = () => { const q = inp.value.toLowerCase(); L.innerHTML = ''; list.filter(p => !q || String(p.username || '').toLowerCase().includes(q)).slice(0, 60).forEach(p => { const r = document.createElement('button'); r.style.cssText = 'display:block;width:100%;text-align:left;background:#141b33;color:#fff;border:0;border-radius:8px;padding:8px;margin:3px 0;font:700 14px system-ui'; r.textContent = (p.online ? '🟢 ' : '⚪ ') + (p.username || p.user_id); r.onclick = () => { pk.remove(); spyStart(p.user_id, p.username); }; L.appendChild(r); }); };
      inp.oninput = draw; draw();
    };
    document.body.appendChild(b);
  }, 1500);

})();
