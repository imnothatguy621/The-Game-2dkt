# Writes offline.json: every file each game needs, so the service worker can save a whole game for offline play.
import os, json
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def walk(d):
    out = []
    for root, _, fs in os.walk(os.path.join(R, d)):
        for f in fs:
            if f.startswith('.') or f.endswith(('.txt', '.md')): continue
            out.append('/' + os.path.relpath(os.path.join(root, f), R).replace(os.sep, '/'))
    return sorted(out)
dd = walk('models/deadeye')
gts_only = lambda p: p.startswith('/models/deadeye/people/') or p.startswith('/models/deadeye/qchars/') or p == '/models/deadeye/gts.glb'   # (qchars download when worn, not for offline)
gts_uses = ('/models/deadeye/gts.glb', '/models/deadeye/cars.glb', '/models/deadeye/props.glb', '/models/deadeye/guns.glb')
data = {
  'pages': ['/', '/games', '/deadeye', '/gts', '/skywarden'],
  'common': ['/manifest.webmanifest', '/icon-192.png', '/icon-512.png', 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js'],
  'deadeye': [p for p in dd if not gts_only(p)],
  'gts': [p for p in dd if p in gts_uses or p.startswith('/models/deadeye/tex/') or (p.startswith('/models/deadeye/people/h-'))],
  'kickoff': [], 'skywarden': [], 'games': [],
}
json.dump(data, open(os.path.join(R, 'offline.json'), 'w'), indent=0)
print('offline.json', {k: len(v) for k, v in data.items()})
