#!/usr/bin/env python3
"""
Build-time sprite for the tour's People step (read-only): reads ALL pages of the public rpc kr8_people_peek (the same anonymous call a signed-out visitor's People tab makes, with the
app's own publishable key from .env.production.local or the VITE_SUPABASE_* environment), skips the Kring Team account, test-looking names and anyone without a photo, centre-crops every
photo to a 72x72 tile and writes ONE sprite (public/media/parrots/wall.webp) plus a tiny JSON (public/media/parrots/wall.json: tile size, columns, count, how many lead tiles).
Order: the recorded women first, then Nut (member #19) and Otop (member #16) via kr8_ref_card (codes k00019 / k00016), then everyone else in the list's order. No names, ids or numbers are
written anywhere. Nothing is written to the database. Run: python3 scripts/build_tour_wall.py   (needs Pillow)
"""
import base64, io, json, math, os, re, sys, urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'media', 'parrots')
TILE = 72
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
    people.append((r.get('gender'), tile(im)))
def sig(t): return list(t.convert('L').resize((16, 16), Image.BILINEAR).getdata())
def same(a, b): return sum(abs(x - y) for x, y in zip(a, b)) / 256 < 7
women = [t for g, t in people if g == 'female']
pins = []
for code in ('k00019', 'k00016'):
    try:
        c = rpc('kr8_ref_card', {'p_code': code}); im = load(c and c.get('photo'))
        if im is not None: pins.append(tile(im))
    except Exception as e: print('pin', code, 'failed', e, file=sys.stderr)
rest = [t for g, t in people if g != 'female']
# nobody twice: a pinned member already in the list (same photo) is taken out of the list; identical photos collapse to one
pin_sigs = [sig(t) for t in pins]
def not_pin(t): return not any(same(sig(t), ps) for ps in pin_sigs)
women, rest = [t for t in women if not_pin(t)], [t for t in rest if not_pin(t)]
out, osig = [], []
def uniq(ts):
    r = []
    for t in ts:
        sg = sig(t)
        if any(same(sg, o) for o in osig): continue
        osig.append(sg); r.append(t)
    return r
lead_w = uniq(women[:8]); pins = uniq(pins); more_w = uniq(women[8:]); rest = uniq(rest)
tiles = lead_w + pins + more_w + rest
lead = len(lead_w) + len(pins)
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
