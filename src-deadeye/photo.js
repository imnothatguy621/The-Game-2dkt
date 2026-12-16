/* ================= 📸 Photo Skin (200,000 D-Bucks): take or pick a photo and the game builds an outfit from its colours.
   The photo never leaves your device: it's read here, shrunk to a few pixels, and only the 3 colours it picked are kept
   (and shared with other players so they see your outfit). No faces are used or sent anywhere. ================= */
const PHOTO = { price:200000 };
const PH_HEX = '0123456789abcdef', PH_L = 'abcdefghijklmnop';
const phEnc = cols => 'x-p' + cols.map(c => c.toString(16).padStart(6, '0')).join('').split('').map(ch => PH_L[PH_HEX.indexOf(ch)]).join('');
const phDec = id => { const h = id.slice(3).split('').map(ch => PH_HEX[PH_L.indexOf(ch)]).join(''); return [0, 6, 12].map(i => parseInt(h.slice(i, i + 6), 16)); };
// make an outfit exist for this id (yours, or one another player is wearing)
function phEnsure(id) {
  if (typeof id !== 'string' || !/^x-p[a-p]{18}$/.test(id)) return false;
  if (!XSKINS[id]) XSKINS[id] = { n:'📸 Photo Skin', base:'d', fx:10, head:false, acc:['aura'], pal:phDec(id), d:'Made from the colours of your photo' };
  if (!COS.outfit.some(x => x.id === id)) COS.outfit.push({ id, n:'📸 Photo Skin', p:PHOTO.price, r:4, photo:true });
  return true;
}
// other players' photo outfits arrive by name: make them before their character is built
setInterval(() => { for (const k in SKIN_OF) phEnsure(SKIN_OF[k]); }, 500);
{ const D = SHOP.d(); for (const o of D.cos.owned) if (o.startsWith('outfit:x-p')) phEnsure(o.slice(7)); if (D.cos.outfit) phEnsure(D.cos.outfit); SHOP.apply(); }

// the 3 main colours of a picture (on this device only)
function phPalette(img) {
  const cv = document.createElement('canvas'), N = 48; cv.width = cv.height = N; const g = cv.getContext('2d');
  const s = Math.min(img.width, img.height); g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data, bins = new Map();
  for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2], k = (r >> 5) << 6 | (gg >> 5) << 3 | (b >> 5); const e = bins.get(k) || { n:0, r:0, g:0, b:0 }; e.n++; e.r += r; e.g += gg; e.b += b; bins.set(k, e); }
  const list = [...bins.values()].map(e => ({ n:e.n, c:[e.r / e.n, e.g / e.n, e.b / e.n] }));
  // favour colourful bins a little so it isn't all grey
  const sat = c => Math.max(...c) - Math.min(...c); list.sort((a, b) => b.n * (1 + sat(b.c) / 128) - a.n * (1 + sat(a.c) / 128));
  const out = []; for (const e of list) { if (out.every(o => Math.hypot(o[0] - e.c[0], o[1] - e.c[1], o[2] - e.c[2]) > 70)) out.push(e.c); if (out.length === 3) break; }
  while (out.length < 3) out.push(out.length ? out[0].map(v => 255 - v) : [128, 128, 128]);
  return out.map(c => (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2]));
}
function photoOpen() {
  let d = document.getElementById('phBox'); if (d) d.remove();
  d = document.createElement('div'); d.id = 'phBox';
  d.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(6,10,20,.9);display:flex;align-items:center;justify-content:center;font:600 15px system-ui,sans-serif;color:#fff';
  d.innerHTML = `<div style="width:min(420px,92vw);background:#0f1730;border:2px solid #ffd23f;border-radius:18px;padding:18px;text-align:center">
    <h2 style="margin:0 0 6px">📸 Photo Skin</h2>
    <p style="margin:0 0 12px;opacity:.85">Take a photo of anything (your hoodie, your room, a sunset) and get an outfit in its colours. The photo stays on your iPad and is never uploaded.</p>
    <label style="display:inline-block;background:#ffd23f;color:#111;font-weight:800;padding:10px 18px;border-radius:12px;cursor:pointer">Take or choose a photo<input id="phIn" type="file" accept="image/*" capture="environment" style="display:none"></label>
    <div id="phPrev" style="margin:14px 0;min-height:60px"></div>
    <div id="phAct"></div>
    <p style="margin:10px 0 0;font-size:13px;opacity:.7">You have ${SHOP.bucks().toLocaleString()} D-Bucks · costs ${PHOTO.price.toLocaleString()}</p>
    <button id="phX" style="margin-top:10px;background:#26304f;color:#fff;border:0;border-radius:10px;padding:8px 16px;font-weight:700">Close</button></div>`;
  document.body.appendChild(d);
  d.querySelector('#phX').onclick = () => d.remove();
  d.querySelector('#phIn').onchange = ev => {
    const f = ev.target.files && ev.target.files[0]; if (!f) return;
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => { const pal = phPalette(img); URL.revokeObjectURL(url); const id = phEnc(pal);
      d.querySelector('#phPrev').innerHTML = '<div style="display:flex;gap:10px;justify-content:center">' + pal.map(c => `<span style="width:56px;height:56px;border-radius:12px;background:#${c.toString(16).padStart(6, '0')};border:2px solid #fff4"></span>`).join('') + '</div><p style="margin:8px 0 0;font-size:13px;opacity:.8">Your outfit will use these colours</p>';
      const act = d.querySelector('#phAct'), have = SHOP.bucks() >= PHOTO.price;
      act.innerHTML = `<button id="phBuy" ${have ? '' : 'disabled'} style="background:${have ? '#3ddc84' : '#555'};color:#111;border:0;border-radius:12px;padding:11px 20px;font-weight:800;font-size:16px">${have ? 'Buy for ' + PHOTO.price.toLocaleString() + ' 🪙' : 'You need ' + (PHOTO.price - SHOP.bucks()).toLocaleString() + ' more D-Bucks'}</button>`;
      const b = act.querySelector('#phBuy'); if (b) b.onclick = () => {
        const D = SHOP.d(); if (D.dbucks < PHOTO.price) return;
        phEnsure(id); D.dbucks -= PHOTO.price; if (!D.cos.owned.includes('outfit:' + id)) D.cos.owned.push('outfit:' + id); PROG.save();
        SHOP.equip('outfit', id); sfx('power', .8); UI.toast('📸 Your Photo Skin is ready and equipped! Find it in your Locker.'); d.remove(); };
    };
    img.onerror = () => { URL.revokeObjectURL(url); UI.toast('Could not open that picture.'); };
    img.src = url;
  };
}
