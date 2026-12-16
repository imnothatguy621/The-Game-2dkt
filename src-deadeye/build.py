# Builds deadeye.html (Deadeye Protocol) from these sources plus the shared account code. Safe to run again.
import os
D = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(D)
rd = lambda *f: open(os.path.join(*f)).read()
VENDOR = ['three.min.js', 'CopyShader.js', 'LuminosityHighPassShader.js', 'EffectComposer.js', 'RenderPass.js', 'ShaderPass.js', 'UnrealBloomPass.js', 'GLTFLoader.js', 'SkeletonUtils.js', 'yuka.min.js']
MODS = ['core.js', 'player.js', 'weapons.js', 'actors.js', 'maps.js', 'water.js', 'models.js', 'scifi.js', 'blocky.js', 'prog.js', 'match.js', 'net.js', 'fx.js', 'duel.js', 'infect.js', 'br.js','brmore.js', 'brpoi.js', 'testrange.js', 'ui.js', 'shop.js', 'xskins.js', 'photo.js', 'qchars.js','tp.js','ammo.js','veh.js','brbots.js', 'admin.js', 'acwatch.js', 'boot.js']
vendor = '\n'.join(rd(D, 'vendor', f) for f in VENDOR)
game = '\n'.join(rd(D, f) for f in MODS)
social = rd(R, 'src-social', 'social.js') + '\n' + rd(R, 'src-social', 'gate.js')
for js in (game, social): assert '</script' not in js
s = rd(D, 'shell.html').replace('<!--SCRIPTS-->', '<script>\n' + vendor + '\n</script>\n<script>\n' + game + '\n</script>\n<!--SOCIAL-START-->\n<script>\n' + social + '\n</script>\n<!--SOCIAL-END-->')
open(os.path.join(R, 'deadeye.html'), 'w').write(s)
print('deadeye.html', len(s))
