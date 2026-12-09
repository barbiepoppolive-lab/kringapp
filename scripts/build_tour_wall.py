#!/usr/bin/env python3
"""
Build-time sprite for the tour's People step (read-only): reads ALL pages of the public rpc kr8_people_peek (the same anonymous call a signed-out visitor's People tab makes, with the
app's own publishable key from .env.production.local or the VITE_SUPABASE_* environment), skips the Kring Team account, test-looking names and anyone without a photo, centre-crops every
photo to a 72x72 tile and writes ONE sprite (public/media/parrots/wall.webp) plus a tiny JSON (public/media/parrots/wall.json: tile size, columns, count, how many lead tiles).
9 Dec: ONLY women (gender recorded as female), best photos (sharpness x size) first. No names, ids or numbers are
written anywhere. Nothing is written to the database. Run: python3 scripts/build_tour_wall.py   (needs Pillow)
"""
import base64, io, json, math, os, re, sys, urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'media', 'parrots')
TILE = 144
TEAM_OR_TEST = re.compile(r'kring\s*team|^\s*(test|demo|qa|admin)\b|\btest\s*\d*\s*$', re.I)

def env():
    e = {k: v for k, v in os.environ.items() if k.startswith('VITE_SUPABASE')}
    p = os.path.join(ROOT, '.env.production.local')
    if os.path.exists(p):
        for ln in open(p, encoding='utf8'):
            if '=' in ln and not ln.startswith('#'):
                k, v = ln.strip().split('=', 1); e.setdefault(k, v)
    return e['VITE_SUPABASE_URL'].rstrip('/'), e['VITE_SUPABASE_ANON_KEY']

URL, KEY = env()
def rpc(fn, args):
    r = urllib.request.Request(f'{URL}/rest/v1/rpc/{fn}', data=json.dumps(args).encode(), method='POST',
                               headers={'apikey': KEY, 'Authorization': f'Bearer {KEY}', 'Content-Type': 'application/json'})
    with urllib.request.urlopen(r, timeout=60) as f: return json.load(f)

def load(photo):
    if not photo: return None
    try:
        if photo.startswith('data:'): raw = base64.b64decode(photo.split(',', 1)[1])
        else: raw = urllib.request.urlopen(photo, timeout=30).read()
        return Image.open(io.BytesIO(raw)).convert('RGB')
    except Exception: return None

def tile(im):
    w, h = im.size; s = min(w, h)
    x = (w - s) // 2; y = int((h - s) * 0.2)   # centre-crop, a little toward the top where faces are
    return im.crop((x, y, x + s, y + s)).resize((TILE, TILE), Image.LANCZOS)

def photo_score(im):
    # best photos first: sharp (edge energy) and big source image
    from PIL import ImageFilter, ImageStat
    g = im.convert('L'); w, h = g.size; s = min(w, h)
    c = g.crop(((w - s) // 2, 0, (w - s) // 2 + s, s)).resize((96, 96))
    e = ImageStat.Stat(c.filter(ImageFilter.FIND_EDGES)).var[0]
    return min(e, 900) * min(1.0, s / 400.0)

rows, off = [], 0
while True:
    page = rpc('kr8_people_peek', {'p_who': None, 'p_lang': None, 'p_int': None, 'p_new': False, 'p_q': None, 'p_q_ints': None, 'p_limit': 60, 'p_offset': off, 'p_have': []})
    rows += page; off += 60
    if len(page) < 60 or off > 600: break
seen, people = set(), []
for r in rows:
    if r.get('user_id') in seen: continue
    seen.add(r.get('user_id'))
    if r.get('verified') is not True or TEAM_OR_TEST.search(r.get('first_name') or ''): continue
    im = load(r.get('photo'))
    if im is None: continue
    people.append((r.get('gender'), tile(im), photo_score(im)))
def sig(t): return list(t.convert('L').resize((16, 16), Image.BILINEAR).getdata())
def same(a, b): return sum(abs(x - y) for x, y in zip(a, b)) / 256 < 7
# 9 Dec (founder): the tour shows ONLY women (face-verified), best photos first. No men, no pinned members.
women = [t for g, t, sc in sorted(people, key=lambda x: -x[2]) if g == 'female']
out, osig = [], []
def uniq(ts):
    r = []
    for t in ts:
        sg = sig(t)
        if any(same(sg, o) for o in osig): continue
        osig.append(sg); r.append(t)
    return r
women = uniq(women)
tiles = women
pins = []
lead = min(10, len(tiles))
cols = 14; rws = math.ceil(len(tiles) / cols)
sheet = Image.new('RGB', (cols * TILE, rws * TILE), (10, 10, 20))
for i, t in enumerate(tiles): sheet.paste(t, ((i % cols) * TILE, (i // cols) * TILE))
os.makedirs(OUT, exist_ok=True)
q = 74
while True:
    sheet.save(os.path.join(OUT, 'wall.webp'), 'WEBP', quality=q, method=6)
    if os.path.getsize(os.path.join(OUT, 'wall.webp')) <= 250_000 or q <= 40: break
    q -= 6
json.dump({'tile': TILE, 'cols': cols, 'n': len(tiles), 'lead': lead}, open(os.path.join(OUT, 'wall.json'), 'w'))
print('faces', len(tiles), 'women', len(women), 'pins', len(pins), 'sprite bytes', os.path.getsize(os.path.join(OUT, 'wall.webp')), 'quality', q, 'rows fetched', len(rows))
