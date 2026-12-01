/* ================= Kickoff home: a tile that opens Deadeye Protocol (/deadeye) ================= */
(() => {
  if (typeof extraTiles !== 'function' || typeof extraMode !== 'function') return;
  const _tiles = extraTiles, _mode = extraMode;
  extraTiles = function () { return _tiles() + `<button class="tile" type="button" data-m="deadeye" style="background:linear-gradient(135deg,#1d2b3a,#3d5a73)"><i>🎯</i><b>DEADEYE PROTOCOL</b><small>New game · online sniper arena</small></button>`; };
  extraMode = function (m) { if (m === 'deadeye') { location.href = '/deadeye'; return; } return _mode(m); };
  try { if (S.state === 'menu' && $('home') && !$('home').classList.contains('hide')) showHome(); } catch (e) {}
})();
