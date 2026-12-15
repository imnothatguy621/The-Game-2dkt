# Puts the shared friends/lobby code into both games. Safe to run again.
import os, re
D = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(D)
rd = lambda f: open(os.path.join(D, f)).read()
def once(s, old, new, label):
    if new in s: return s
    assert s.count(old) == 1, (label, s.count(old))
    return s.replace(old, new)
def inject(s, js, tag='SOCIAL'):
    block = '<!--' + tag + '-START-->\n<script>\n' + js + '\n</script>\n<!--' + tag + '-END-->\n'
    s = re.sub(r'<!--' + tag + r'-START-->.*?<!--' + tag + r'-END-->\n', '', s, flags=re.S)
    i = s.rfind('</body>'); return s[:i] + block + s[i:]

# Kickoff Rivals
p = os.path.join(R, 'index.html'); s = open(p).read()
s = once(s, "auth:{ persistSession:false }, realtime:", "auth:{ persistSession:false, storageKey:'kr-net-anon' }, realtime:", 'netclient')
s = once(s, "async function hostRoom() {\n  netLeave();\n  const code = newCode();", "async function hostRoom(fixed) {\n  netLeave();\n  const code = /^[A-Z0-9]{4}$/.test(fixed || '') ? fixed : newCode();", 'hostroom')
s = once(s, "NET.role = 'host'; clearInterval(NET.wait);", "NET.role = 'host'; clearInterval(NET.wait); NET.peerName = String(p.name || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 16);", 'peername')
s = once(s, "label:'Online 1v1 · Room ' + code };", "label:'Online 1v1 · ' + ((window.SOC && SOC.username()) || 'Host') + ' vs ' + (NET.peerName || 'Guest') };", 'label')
s = once(s, "netSend('join', { team:NET.team, op:ALL[NET.team].admin && ADMIN })", "netSend('join', { team:NET.team, op:ALL[NET.team].admin && ADMIN, name:(window.SOC && SOC.username()) || '' })", 'hello')
s = once(s, "function netLeave() { clearInterval(NET.hb);", "function netLeave() { NET.peerName = ''; clearInterval(NET.hb);", 'leave')
s = once(s, "const boots = '#' + (look ? BOOTS[look.boot] : BOOTS[(Math.random() * 5) | 0])", "const boots = '#' + (look ? BOOTS[look.boot] : BOOTS[(Math.random() * BOOTS.length) | 0])", 'bootsrand')
s = once(s, "hairStyle:look ? (look.style || 0) : (Math.random() * 4) | 0 });", "hairStyle:look ? (look.style || 0) : (Math.random() * 6) | 0, seed:look && look.seed != null ? look.seed : null });", 'hair6')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-body2.js')).read(), 'BODY2')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-gfx2.js')).read(), 'GFX2')
s = once(s, "model.traverse(o => { if (o.isSkinnedMesh) { o.material = mat;", "model.traverse(o => { if (o.isSkinnedMesh) { o.material = (/Joints/.test(o.name) && mat.userData.jointMat) || mat;", 'jointmat')
s = once(s, "  let tz = aimZ == null ? -Math.sign(ball.pos.z || rnd(-1, 1)) * GW * .62 : aimZ * GW * .86;",
  "  const hum = isHuman(t), gkZ = opp(t).players[0].pos.z;\n  let tz = aimZ == null ? -Math.sign(ball.pos.z || rnd(-1, 1)) * GW * .62 : aimZ * GW * .86;\n  // you: pushing the stick up or down picks that corner; otherwise the shot goes to the side the keeper has left open\n  if (hum) tz = aimZ != null && Math.abs(aimZ) > .6 ? Math.sign(aimZ) * GW * .74 : (Math.abs(gkZ) > .25 ? -Math.sign(gkZ) : -Math.sign(ball.pos.z || rnd(-1, 1))) * GW * .74;", 'shootfix1')
s = once(s, "  tz += rnd(-1, 1) * err;\n  const h = .25 + Math.pow(power, 1.6) * 2.95 + rnd(-.25, .25) * (1.4 - acc);",
  "  tz += rnd(-1, 1) * err * (hum ? .5 : 1);\n  const h = hum ? .95 + Math.pow(power, 1.2) * 1.2 + rnd(-.1, .1) : .25 + Math.pow(power, 1.6) * 2.95 + rnd(-.25, .25) * (1.4 - acc);", 'shootfix2')
s = once(s, "return clamp(.42 + d / 55, .45, .8); }", "return clamp(.56 + d / 50, .66, .92); }", 'autopower')
s = once(s, "  const speed = (15 + power * 18) * t.K.shot;", "  const speed = (15 + power * 18) * t.K.shot * (hum ? 1.05 : 1);", 'shootfix3')
s = once(s, "K:teamK(ovr, op, boost), players:[]", "K:(k => { if (ctl !== 'ai' && !op) { k.gk = k.gk * 1.15 + .05; k.tackle += .07; k.shot = 1 + Math.max(0, ovr - 95) * .004; k.acc = Math.min(.99, k.acc + Math.max(0, ovr - 100) * .002); } if (ctl === 'ai' && !op) k.gk = Math.min(k.gk, 1.0); return k; })(teamK(ovr, op, boost)), players:[]", 'humkeeper')
s = once(s, "    if (inside && (S.state === 'goal' ||", "    if (!window.NETPHYS && inside && (S.state === 'goal' ||", 'netphys')
s = once(s, "const PL = 52.5, PW = 34, GW = 3.66, GH = 2.44, BR = 0.17,", "let PL = 52.5, PW = 34, GW = 3.66, GH = 2.44; const BR = 0.17,", 'dims')
s = once(s, "passTo(p, bestPass(p, 'long') || p.team.players[6], 'lob')", "passTo(p, bestPass(p, 'long') || p.team.players[6] || p.team.players[p.team.players.length - 1], 'lob')", 'p6a')
s = once(s, "passTo(p, best || p.team.players[6], 'ground')", "passTo(p, best || p.team.players[6] || p.team.players[p.team.players.length - 1], 'ground')", 'p6b')
s = once(s, "  const taker = kickTeam.players[9];", "  const taker = kickTeam.players[9] || kickTeam.players[kickTeam.players.length - 1];", 'p9')
s = once(s, "setCtrl(t, t === kickTeam && isHuman(t) ? taker : t.players[6]);", "setCtrl(t, t === kickTeam && isHuman(t) ? taker : (t.players[6] || t.players[t.players.length - 1]));", 'p6c')
s = once(s, "  { m:'quick', n:'QUICK MATCH', x:-18, z:14, col:'#ffffff' }, { m:'cup', n:'CHAMPIONS CUP', x:18, z:14, col:'#1f3fa8' },", "  { m:'quick', n:'QUICK MATCH', x:-18, z:14, col:'#ffffff' }, { m:'cup', n:'CHAMPIONS CUP', x:18, z:14, col:'#1f3fa8' },\n  { m:'street', n:'STREET CAGE', x:0, z:22, col:'#f72585' },", 'portal')
s = once(s, "  if (e.code === 'KeyC') S.cam = (S.cam + 1) % 3;", "  /* C: camera styles live in the camera module */", 'keyc')
s = once(s, "const MAX_OVR = 130;", "const MAX_OVR = 999;", 'maxovr')
s = once(s, "const tierOf = o => o < 70 ? 0 : o < 80 ? 1 : o < 90 ? 2 : o < 100 ? 3 : o < 115 ? 4 : 5;", "const tierOf = o => o < 70 ? 0 : o < 80 ? 1 : o < 90 ? 2 : o < 100 ? 3 : o < 115 ? 4 : o < 130 ? 5 : o < 140 ? 6 : o < 200 ? 7 : o < 400 ? 8 : o < 700 ? 9 : o < 999 ? 10 : 11;", 'tiers')
s = once(s, "const divOvr = d => Math.min(128, 58 + d * 4.6);", "const divOvr = d => Math.min(116, 58 + d * 4.2);", 'divovr')
s = once(s, "  { id:'mythic', n:'Mythic Pack', cost:60000, desc:'1 mythic card (105-115)', open:() => { const p = realPick(86, 92); p.ovr = Math.round(rnd(105, 115)); p.hero = true; return [p]; } },", "  { id:'mythic', n:'Mythic Pack', cost:60000, desc:'1 mythic card (105-115)', open:() => { const p = realPick(86, 92); p.ovr = Math.round(rnd(105, 115)); p.hero = true; return [p]; } },\n  { id:'cosmic', n:'Cosmic Pack', cost:150000, desc:'1 cosmic card (130-138) with a PlayStyle+', open:() => { const p = realPick(88, 94); p.ovr = Math.round(rnd(130, 138)); p.hero = true; p.rar = 'cosmic'; return [p]; } },\n  { id:'galactic', n:'Galactic Pack', cost:400000, desc:'1 galactic card (140-150) with 2 PlayStyle+', open:() => { const p = realPick(89, 95); p.ovr = Math.round(rnd(140, 150)); p.hero = true; p.rar = 'galactic'; return [p]; } },", 'packs')
s = once(s, "const human = F && p === t.ctrl, ax = want[0] - p.vel.x,", "const human = F && p === t.ctrl; if (typeof movePhys === 'function') movePhys(p, want, human, dt); else { const ax = want[0] - p.vel.x,", 'movephys1')
s = once(s, "maxA = (human ? 34 : 16) * dt;\n      if (am > maxA) { p.vel.x += ax / am * maxA; p.vel.z += az / am * maxA; } else { p.vel.x = want[0]; p.vel.z = want[1]; }", "maxA = (human ? 34 : 16) * dt;\n      if (am > maxA) { p.vel.x += ax / am * maxA; p.vel.z += az / am * maxA; } else { p.vel.x = want[0]; p.vel.z = want[1]; } }", 'movephys2')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-phys.js')).read(), 'PHYS')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-replay.js')).read(), 'REPLAY')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-celeb.js')).read(), 'CELEB')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-net.js')).read(), 'NETP')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-fans.js')).read(), 'FANS')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-play.js')).read(), 'PLAY')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-mc.js')).read(), 'MCX')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-pc.js')).read(), 'PCX')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-rts.js')).read(), 'RTSX')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-street.js')).read(), 'STREET')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-extras.js')).read(), 'EXTRAS')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-cam.js')).read(), 'CAMX')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-sim.js')).read(), 'SIMX')
s = once(s, "  if (sp > .4 && p.slide <= 0 && S.frozen !== p) { const hum = p === p.team.ctrl && isHuman(p.team);", "  if (p.role === 'GK' && window.gkFace && gkFace(p, dt)) {} else if (sp > .4 && p.slide <= 0 && S.frozen !== p) { const hum = p === p.team.ctrl && isHuman(p.team);", 'gkface')
s = once(s, "g.body.rotation.z = p.diveDir * Math.sin(t * Math.PI / 2) * 1.35;", "g.body.rotation.z = -p.diveDir * Math.sin(t * Math.PI / 2) * 1.35;", 'gkdive2')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-gk.js')).read(), 'GKX')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-real.js')).read(), 'REALX')
s = once(s, "  const pick = arr => arr[(Math.random() * arr.length) | 0];", "  if (!look && name && !isRef && window.lookFor) look = lookFor(name);\n  const pick = arr => arr[(Math.random() * arr.length) | 0];", 'looks1')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-portrait.js')).read(), 'PORTX')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-xi.js')).read(), 'XIX')
s = once(s, "const HEADGEO = new THREE.SphereGeometry(.12, 8, 6);", "const HEADGEO = new THREE.IcosahedronGeometry(.125, 0);", 'crowdheads')
s = once(s, "const spacing = MOBILE ? .78 : .62, per = Math.floor(len / spacing), SECT = 5;", "const spacing = MOBILE ? .78 : .62, per = Math.floor(len / spacing), SECT = 2;", 'crowdsect')
s = once(s, "  if (Math.hypot(ball.vel.x, ball.vel.z) > .1) { ballMesh.rotation.x += ball.vel.z / BR * dt; ballMesh.rotation.z -= ball.vel.x / BR * dt; }", "  if (typeof ballSpinVis === 'function') ballSpinVis(dt);", 'ballspin')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-perf.js')).read(), 'PERFX')
# ratings above 140 keep climbing on cards and in simulations, but in a played match they level off so nobody runs at light speed
s = once(s, "function teamK(ovr, op, cpuBoost) {", "function playOvr(o) { return o <= 140 ? o : 140 + 22 * (1 - Math.exp(-(o - 140) / 220)); }\nfunction teamK(ovr, op, cpuBoost) {", 'effovr')
s = once(s, "    const ovr = given ? Math.round(given.reduce((a, p) => a + p.ovr, 0) / 11) : def.ovr;", "    const ovr = Math.round(playOvr(given ? given.reduce((a, p) => a + p.ovr, 0) / 11 : def.ovr));", 'effovr2')
s = once(s, "teamK(sq[i].ovr, false, boost)", "teamK(playOvr(sq[i].ovr), false, boost)", 'effovr3')
s = once(s, "const valueM = ovr => Math.max(1, Math.round(Math.pow(1.17, ovr - 70) * 4));", "const valueM = ovr => Math.max(1, Math.round(ovr <= 130 ? Math.pow(1.17, ovr - 70) * 4 : Math.pow(1.17, 60) * 4 * Math.pow(ovr / 130, 2)));", 'valuem')
s = once(s, "const trainCost = ovr => Math.round(120 * Math.pow(1.065, ovr - 60) / 10) * 10;", "const trainCost = ovr => Math.round(120 * Math.pow(1.065, Math.min(ovr, 150) - 60) * (1 + Math.max(0, ovr - 150) * .03) / 10) * 10;", 'traincost')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-mgr.js')).read(), 'MGRX')
s = inject(s, rd('kickoff.js') + '\n' + rd('social.js') + '\n' + rd('gate.js'))
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-admin.js')).read(), 'ADMX')
s = inject(s, open(os.path.join(R, 'src-gfx', 'kickoff-deadeye.js')).read(), 'DPX')
open(p, 'w').write(s)

# Skywarden
p = os.path.join(R, 'skywarden.html'); s = open(p).read()
s = once(s, "window.__SW = { SA,", "window.__SWS = { ACCT, PROF, acctInit, openOnline, netHost, netJoin, netLeave, NET, G, resume };\nwindow.__SW = { SA,", 'export')
s = once(s, "function acctSignIn() {\n  if (!ACCT.sb) return;", "function acctSignIn() {\n  if (window.SOC && window.SOC.signIn) { if (G.state === 'play') pause && pause(); window.SOC.signIn(); return; }\n  if (!ACCT.sb) return;", 'signin')
s = inject(s, rd('skywarden.js') + '\n' + rd('social.js') + '\n' + rd('gate.js'))
open(p, 'w').write(s)
print('ok')
exec(open(os.path.join(D, 'offline.py')).read())

# Lite mode guard: must run before anything else on every page
import time as _t, json as _j
STAMP = str(int(_t.time()))
open(os.path.join(R, 'version.json'), 'w').write(_j.dumps({ 'v':STAMP }))
for f in ['index.html', 'skywarden.html', 'deadeye.html', 'gts.html', 'games.html']:
    p = os.path.join(R, f); s = open(p).read()
    s = re.sub(r'<!--LITE-START-->.*?<!--LITE-END-->\n', '', s, flags=re.S)
    i = s.index('<head>') + len('<head>')
    s = s[:i] + '\n<!--LITE-START-->\n<script>\nwindow.KR_BUILD = "' + STAMP + '";\n' + rd('lite.js') + '\n</script>\n<!--LITE-END-->\n' + s[i:]
    open(p, 'w').write(s)

# Admin screen viewer (Admin HQ and every game)
for f in ['index.html', 'skywarden.html', 'deadeye.html', 'gts.html', 'games.html', 'admin.html']:
    p = os.path.join(R, f); s = open(p).read()
    s = re.sub(r'<!--SPY-START-->.*?<!--SPY-END-->\n', '', s, flags=re.S)
    i = s.rindex('</body>')
    s = s[:i] + '<!--SPY-START-->\n<script>\n' + rd('spy.js') + '\n</script>\n<!--SPY-END-->\n' + s[i:]
    open(p, 'w').write(s)
print('spy ok')
