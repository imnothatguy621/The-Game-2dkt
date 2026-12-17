/* ================= 📸 Photo Skin (200,000 D-Bucks): take or pick a photo and the game builds an outfit from its colours.
   The photo never leaves your device: it's read here, shrunk to a few pixels, and only the 3 colours it picked are kept
   (and shared with other players so they see your outfit). No faces are used or sent anywhere. ================= */
const PHOTO = { price:200000 };
const PH_HEX = '0123456789abcdef', PH_L = 'abcdefghijklmnop';
const phEnc = cols => 'x-p' + cols.map(c => c.toString(16).padStart(6, '0')).join('').split('').map(ch => PH_L[PH_HEX.indexOf(ch)]).join('');
const phDec = id => { const h = id.slice(3).split('').map(ch => PH_HEX[PH_L.indexOf(ch)]).join(''); const out = []; for (let i = 0; i + 6 <= h.length; i += 6) out.push(parseInt(h.slice(i, i + 6), 16)); return out; };
// make an outfit exist for this id (yours, or one another player is wearing)
function phEnsure(id) {
  if (typeof id !== 'string' || !/^x-p([a-p]{18}|[a-p]{36})$/.test(id)) return false;
  if (!XSKINS[id]) { const c = phDec(id), look = c.length >= 6 ? c.slice(3, 6) : null;
    XSKINS[id] = { n:look ? '📸 Look-alike' : '📸 Photo Skin', base:'d', fx:10, head:!!look, acc:['aura'], pal:c.slice(0, 3), look, d:look ? 'Your skin tone, hair and eye colours, outfit from your photo' : 'Made from the colours of your photo' }; }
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
// selfie: find the face on this device (MediaPipe Face Landmarker, runs in the browser) and read skin, hair, eye and top colours
let PH_FL = null;
async function phFace(img) {
  if (!PH_FL) { const V = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
    const fs = await V.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
    PH_FL = await V.FaceLandmarker.createFromOptions(fs, { baseOptions:{ modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task' }, runningMode:'IMAGE', numFaces:1 }); }
  const r = PH_FL.detect(img), L = r.faceLandmarks && r.faceLandmarks[0]; if (!L) return null;
  const cv = document.createElement('canvas'), W = cv.width = Math.min(800, img.width), H = cv.height = Math.round(img.height * W / img.width), g = cv.getContext('2d'); g.drawImage(img, 0, 0, W, H);
  const at = (x, y, rad) => { x = Math.round(x * W); y = Math.round(y * H); rad = Math.max(1, Math.round(rad * W)); let R = 0, G = 0, B = 0, n = 0;
    const d = g.getImageData(Math.max(0, x - rad), Math.max(0, y - rad), rad * 2 + 1, rad * 2 + 1).data; for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; } return n ? [R / n, G / n, B / n] : null; };
  const hex = c => c ? (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2]) : 0x888888;
  const top = L[10], chin = L[152], fh = Math.hypot(chin.x - top.x, chin.y - top.y);
  const skin = [L[50], L[280], L[205], L[425]].map(p => at(p.x, p.y, fh * .03)).reduce((a, c) => a.map((v, i) => v + c[i] / 4), [0, 0, 0]);
  const hair = at(top.x, Math.max(0, top.y - fh * .18), fh * .05);
  const eye = L.length > 473 ? [at(L[468].x, L[468].y, fh * .006), at(L[473].x, L[473].y, fh * .006)].reduce((a, c) => a.map((v, i) => v + c[i] / 2), [0, 0, 0]) : [70, 50, 35];
  const shirt = chin.y + fh * .45 < 1 ? at(chin.x, chin.y + fh * .45, fh * .08) : null;
  return { skin:hex(skin), hair:hex(hair), eye:hex(eye), shirt:shirt ? hex(shirt) : null };
}
function photoOpen() {
  let d = document.getElementById('phBox'); if (d) d.remove();
  d = document.createElement('div'); d.id = 'phBox';
  d.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(6,10,20,.9);display:flex;align-items:center;justify-content:center;font:600 15px system-ui,sans-serif;color:#fff';
  d.innerHTML = `<div style="width:min(420px,92vw);background:#0f1730;border:2px solid #ffd23f;border-radius:18px;padding:18px;text-align:center">
    <h2 style="margin:0 0 6px">📸 Photo Skin</h2>
    <p style="margin:0 0 12px;opacity:.85">Take a selfie and your character gets your skin tone, hair colour, eye colour and your top's colours. Or snap anything else for an outfit in its colours. The photo is read on your iPad and never uploaded: only the colours are kept.</p>
    <label style="display:inline-block;background:#ffd23f;color:#111;font-weight:800;padding:10px 18px;border-radius:12px;cursor:pointer">Take or choose a photo<input id="phIn" type="file" accept="image/*" capture="user" style="display:none"></label>
    <div id="phPrev" style="margin:14px 0;min-height:60px"></div>
    <div id="phAct"></div>
    <p style="margin:10px 0 0;font-size:13px;opacity:.7">You have ${SHOP.bucks().toLocaleString()} D-Bucks · costs ${PHOTO.price.toLocaleString()}</p>
    <button id="phX" style="margin-top:10px;background:#26304f;color:#fff;border:0;border-radius:10px;padding:8px 16px;font-weight:700">Close</button></div>`;
  document.body.appendChild(d);
  d.querySelector('#phX').onclick = () => d.remove();
  d.querySelector('#phIn').onchange = ev => {
    const f = ev.target.files && ev.target.files[0]; if (!f) return;
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = async () => { d.querySelector('#phPrev').innerHTML = '<p>Looking at your photo…</p>';
      let pal = phPalette(img), face = null; try { face = await phFace(img); } catch (e) { console.warn('face', e); }
      URL.revokeObjectURL(url);
      if (face && face.shirt != null) pal = [face.shirt, pal[0] === face.shirt ? pal[1] : pal[0], pal[2]];
      const id = phEnc(face ? pal.concat([face.skin, face.hair, face.eye]) : pal);
      const sw = c => `<span style="width:44px;height:44px;border-radius:10px;background:#${c.toString(16).padStart(6, '0')};border:2px solid #fff4;display:inline-block"></span>`;
      d.querySelector('#phPrev').innerHTML = (face ? `<p style="margin:0 0 6px">✅ Found your face. Skin ${sw(face.skin)} Hair ${sw(face.hair)} Eyes ${sw(face.eye)}</p>` : '<p style="margin:0 0 6px;font-size:13px;opacity:.8">No face found, so just the colours:</p>')
        + '<div style="display:flex;gap:10px;justify-content:center">' + pal.map(sw).join('') + '</div><p style="margin:8px 0 0;font-size:13px;opacity:.8">Outfit colours</p>';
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
