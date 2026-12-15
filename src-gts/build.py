# Builds gts.html (GTS: an open-world cops & robbers game) from these sources plus the shared account code. Safe to run again.
import os
D = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(D)
rd = lambda *f: open(os.path.join(*f)).read()
VD = os.path.join(R, 'src-deadeye', 'vendor')
VENDOR = ['three.min.js', 'CopyShader.js', 'LuminosityHighPassShader.js', 'EffectComposer.js', 'RenderPass.js', 'ShaderPass.js', 'UnrealBloomPass.js', 'GLTFLoader.js', 'SkeletonUtils.js']
MODS = ['core.js', 'gfx.js', 'world.js', 'region.js', 'humans.js', 'people.js', 'guns.js', 'real.js', 'fight.js', 'cars.js', 'crime.js', 'story.js', 'story2.js', 'qpeople.js', 'jobs.js', 'net.js', 'ui.js', 'boot.js', 'cutscene.js', 'landmarks.js', 'interiors.js']
vendor = '\n'.join(rd(VD, f) for f in VENDOR)
game = '\n'.join(rd(D, f) for f in MODS)
social = rd(R, 'src-social', 'social.js') + '\n' + rd(R, 'src-social', 'gate.js')
for js in (game, social): assert '</script' not in js
s = rd(D, 'shell.html').replace('<!--SCRIPTS-->', '<script>\n' + vendor + '\n</script>\n<script>\n' + game + '\n</script>\n<!--SOCIAL-START-->\n<script>\n' + social + '\n</script>\n<!--SOCIAL-END-->')
open(os.path.join(R, 'gts.html'), 'w').write(s)
print('gts.html', len(s))
