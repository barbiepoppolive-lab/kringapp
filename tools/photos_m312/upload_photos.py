#!/usr/bin/env python3
"""
m312 one-off photo move (5 Dec 2026): member card photos (kr8_members.photo) and photo posts (kr8_posts.photo) that are stored
as data: URLs are copied to the public Storage bucket kr8-avatars, and the links are recorded in kr8_photo_store.

NOTHING is deleted or changed in kr8_members / kr8_posts: the data: URLs stay exactly where they are (and a copy is in
kr8_photo_bak_m312). The RPCs (after m312) send the link when kr8_photo_store has one for the CURRENT photo (md5 match), else the
old data: URL. Re-running is safe: only photos without a stored link are done.

Per photo, 3 files (random 32-hex name, never the member id):
  m/<tok>.jpg     the original bytes, unchanged ("full": profile)
  m/<tok>_c.webp  same size as the original (max 480 px long side), WebP q80 ("card": People cards)
  m/<tok>_t.webp  160 px short side, WebP q78 ("thumb": Feed avatars, inbox, boards)
Posts use p/<tok>... the same way.

Keys: the Supabase Management token is read from $KRING_SECRETS/supabase_mgmt.env (default ~/mnt/Kring-secrets); the service
role key is fetched with it at run time and kept in memory only. Neither is ever printed or written.

Run on the laptop:
  cd $HOME/mnt/explore && export KRING_SECRETS=$HOME/mnt/Kring-secrets && python3 bus/drop/photos_storage_5dec/upload_photos.py --dry --limit 12
  cd $HOME/mnt/explore && export KRING_SECRETS=$HOME/mnt/Kring-secrets && python3 bus/drop/photos_storage_5dec/upload_photos.py GO
Options: --kind member|post|all (default all)  --limit N  --dry (make the files locally, upload nothing)  --out DIR
"""
import base64, hashlib, io, json, os, re, secrets, sys, time, urllib.error, urllib.request

REF = 'pedxoxpammnyfnizljyj'
SUPA = f'https://{REF}.supabase.co'
BUCKET = 'kr8-avatars'
PUB = f'{SUPA}/storage/v1/object/public/{BUCKET}/'
UA = 'kring-photo-move/1.0'

args = sys.argv[1:]
DRY = '--dry' in args
GO = 'GO' in args
def opt(name, default=None):
    if name in args:
        i = args.index(name)
        return args[i + 1] if i + 1 < len(args) else default
    return default
KIND = opt('--kind', 'all')
LIMIT = int(opt('--limit', '0') or 0)
OUT = opt('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'run_' + time.strftime('%Y%m%d_%H%M%S')))
if not DRY and not GO:
    sys.exit('Refusing: add GO to upload for real, or --dry to only make the files here.')
if KIND not in ('member', 'post', 'all'):
    sys.exit('--kind must be member, post or all')

try:
    from PIL import Image, ImageOps
except Exception:
    sys.exit('Pillow is missing: pip3 install pillow')

def log(*a):
    print(time.strftime('%H:%M:%S'), *a, flush=True)

# ---------- secrets (never printed) ----------
SEC = os.environ.get('KRING_SECRETS', os.path.expanduser('~/mnt/Kring-secrets'))
MGMT = None
try:
    for line in open(os.path.join(SEC, 'supabase_mgmt.env'), encoding='utf-8'):
        m = re.match(r'\s*(?:export\s+)?SUPABASE_MGMT_TOKEN\s*=\s*["\']?([^"\'\s]+)', line)
        if m: MGMT = m.group(1)
except OSError:
    pass
if not MGMT:
    sys.exit('No SUPABASE_MGMT_TOKEN in $KRING_SECRETS/supabase_mgmt.env')

def http(method, url, body=None, headers=None, timeout=60, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=body, method=method, headers={'User-Agent': UA, **(headers or {})})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            data = e.read()
            if e.code < 500 and e.code != 429:
                return e.code, data
            last = f'HTTP {e.code}'
        except Exception as e:   # slow laptop network: retry
            last = type(e).__name__
        time.sleep(2 + 3 * i)
    raise RuntimeError(f'{method} {url.split("?")[0]} failed after {tries} tries ({last})')

def sql(q, timeout=120):
    code, data = http('POST', f'https://api.supabase.com/v1/projects/{REF}/database/query', json.dumps({'query': q}).encode(),
                      {'Authorization': 'Bearer ' + MGMT, 'Content-Type': 'application/json'}, timeout=timeout)
    if code >= 300:
        raise RuntimeError(f'SQL failed HTTP {code}: {data[:300].decode("utf-8", "replace")}')
    return json.loads(data or b'[]')

def service_key_file():
    # fallback: the service key in ~/mnt/explore/.env.local (the file mint.py reads); never printed
    for p in (os.path.expanduser('~/mnt/explore/.env.local'),):
        try:
            for line in open(p, encoding='utf-8'):
                m = re.match(r'\s*(?:export\s+)?(SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY)\s*=\s*["\']?([^"\'\s]+)', line)
                if m: return m.group(2)
        except OSError:
            pass
    return None

def service_key():
    try:
        code, data = http('GET', f'https://api.supabase.com/v1/projects/{REF}/api-keys?reveal=true', None, {'Authorization': 'Bearer ' + MGMT})
    except Exception:
        code, data = 0, b''
    if code != 200:
        k = service_key_file()
        if k: return k
        raise RuntimeError(f'could not read the project keys (HTTP {code})')
    for k in json.loads(data):
        if k.get('name') == 'service_role' and k.get('api_key'):
            return k['api_key']
    for k in json.loads(data):   # new-style secret key
        if k.get('type') == 'secret' and k.get('api_key'):
            return k['api_key']
    k = service_key_file()
    if k: return k
    raise RuntimeError('no service_role key in the project keys')

def lit(s):
    return "'" + str(s).replace("'", "''") + "'"

# ---------- images ----------
def make_files(data_url):
    m = re.match(r'^data:(image/(?:jpeg|jpg|png|webp));base64,(.+)$', data_url, re.S)
    if not m:
        raise ValueError('not a base64 image data URL')
    mime = 'image/jpeg' if m.group(1) == 'image/jpg' else m.group(1)
    raw = base64.b64decode(m.group(2))
    im = Image.open(io.BytesIO(raw))
    im.load()
    im = ImageOps.exif_transpose(im)
    if im.mode not in ('RGB', 'RGBA'):
        im = im.convert('RGBA' if 'A' in im.getbands() else 'RGB')
    w, h = im.size
    # card: same size as the original, at most 480 px on the long side
    k = min(1.0, 480 / max(w, h))
    card_im = im if k >= 1 else im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
    b = io.BytesIO(); card_im.save(b, 'WEBP', quality=80, method=6); card = b.getvalue()
    # thumb: 160 px on the short side (avatars are round crops), never upscaled
    k = min(1.0, 160 / min(w, h))
    th_im = im if k >= 1 else im.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
    b = io.BytesIO(); th_im.save(b, 'WEBP', quality=78, method=6); thumb = b.getvalue()
    ext = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'}[mime]
    return {'mime': mime, 'ext': ext, 'full': raw, 'card': card, 'thumb': thumb, 'w': w, 'h': h,
            'card_wh': card_im.size, 'thumb_wh': th_im.size}

# ---------- main ----------
os.makedirs(OUT, exist_ok=True)
SR = None if DRY else service_key()
SRC = {'member': ('kr8_members', 'user_id', 'm'), 'post': ('kr8_posts', 'id', 'p')}
kinds = ['member', 'post'] if KIND == 'all' else [KIND]

if not DRY:
    have = sql("select (select count(*) from storage.buckets where id = 'kr8-avatars') b, to_regclass('public.kr8_photo_store') is not null t")
    if not have or not have[0].get('b') or not have[0].get('t'):
        sys.exit('m312 is not applied (no kr8-avatars bucket / kr8_photo_store). Apply m312 first. Nothing was uploaded.')

report = {'started': time.strftime('%Y-%m-%d %H:%M:%S'), 'dry': DRY, 'kinds': kinds, 'done': [], 'failed': [], 'skipped': 0}
tot_src = tot_full = tot_card = tot_thumb = 0
for kind in kinds:
    table, idcol, pre = SRC[kind]
    store_clause = ("and not exists (select 1 from public.kr8_photo_store s where s.kind = '%s' and s.ref_id = t.%s and s.src_md5 = md5(t.photo))" % (kind, idcol)) if not DRY else ''
    ids = sql(f"select t.{idcol}::text id, md5(t.photo) md5, length(t.photo) len from public.{table} t "
              f"where t.photo like 'data:image/%' {store_clause} order by t.{idcol}")
    if LIMIT: ids = ids[:LIMIT]
    log(f'{kind}: {len(ids)} photos to do')
    for i in range(0, len(ids), 8):   # 8 photos per read (each 30-400 KB of text)
        chunk = ids[i:i + 8]
        rows = sql(f"select t.{idcol}::text id, md5(t.photo) md5, t.photo from public.{table} t where t.{idcol} in ("
                   + ','.join(lit(r['id']) + '::uuid' for r in chunk) + ")", timeout=170)
        by = {r['id']: r for r in rows}
        values = []
        for r0 in chunk:
            r = by.get(r0['id'])
            if not r or r['md5'] != r0['md5']:
                report['skipped'] += 1   # changed or gone since the list was read: the next run (or the robot) does it
                continue
            try:
                f = make_files(r['photo'])
                tok = secrets.token_hex(16)
                names = {'full': f'{pre}/{tok}.{f["ext"]}', 'card': f'{pre}/{tok}_c.webp', 'thumb': f'{pre}/{tok}_t.webp'}
                types = {'full': f['mime'], 'card': 'image/webp', 'thumb': 'image/webp'}
                if DRY:
                    for k, n in names.items():
                        p = os.path.join(OUT, n.replace('/', '_'))
                        open(p, 'wb').write(f[k])
                else:
                    for k, n in names.items():
                        code, data = http('POST', f'{SUPA}/storage/v1/object/{BUCKET}/{n}', f[k],
                                          {'Authorization': 'Bearer ' + SR, 'apikey': SR, 'Content-Type': types[k],
                                           'cache-control': 'max-age=31536000', 'x-upsert': 'false'}, timeout=90)
                        if code >= 300:
                            raise RuntimeError(f'upload {k} HTTP {code}: {data[:160].decode("utf-8", "replace")}')
                    for k, n in names.items():   # every file must be readable from the public link before it is recorded
                        code, data = http('GET', PUB + n, None, {}, timeout=60)
                        if code != 200 or len(data) != len(f[k]):
                            raise RuntimeError(f'public read {k} HTTP {code} ({len(data)} of {len(f[k])} bytes)')
                    values.append('(%s, %s::uuid, %s, %s, %s, %s, %d, %d, %d, %d, %d)' % (
                        lit(kind), lit(r['id']), lit(r['md5']), lit(PUB + names['full']), lit(PUB + names['card']), lit(PUB + names['thumb']),
                        f['w'], f['h'], len(f['full']), len(f['card']), len(f['thumb'])))
                tot_src += len(r['photo']); tot_full += len(f['full']); tot_card += len(f['card']); tot_thumb += len(f['thumb'])
                report['done'].append({'kind': kind, 'id': r['id'], 'w': f['w'], 'h': f['h'], 'card': f['card_wh'], 'thumb': f['thumb_wh'],
                                       'src_chars': len(r['photo']), 'full': len(f['full']), 'card_b': len(f['card']), 'thumb_b': len(f['thumb']),
                                       'thumb_url': None if DRY else PUB + names['thumb']})
            except Exception as e:
                report['failed'].append({'kind': kind, 'id': r['id'], 'error': str(e)[:200]})
                log(f'  {kind} {r["id"][:8]}… FAILED: {str(e)[:160]}')
        if values:
            sql('insert into public.kr8_photo_store (kind, ref_id, src_md5, full_url, card_url, thumb_url, w, h, full_bytes, card_bytes, thumb_bytes) values '
                + ','.join(values) + ' on conflict (kind, ref_id, src_md5) do nothing')
        log(f'  {kind}: {min(i + 8, len(ids))}/{len(ids)} (failed so far {len(report["failed"])})')

report['finished'] = time.strftime('%Y-%m-%d %H:%M:%S')
report['totals'] = {'photos': len(report['done']), 'failed': len(report['failed']), 'skipped': report['skipped'],
                    'data_url_chars': tot_src, 'full_bytes': tot_full, 'card_bytes': tot_card, 'thumb_bytes': tot_thumb}
json.dump(report, open(os.path.join(OUT, 'report.json'), 'w'), indent=1)
log('totals', json.dumps(report['totals']))
if not DRY:
    left = sql("select (select count(*) from public.kr8_members m where m.photo like 'data:image/%' and not exists (select 1 from public.kr8_photo_store s "
               "where s.kind = 'member' and s.ref_id = m.user_id and s.src_md5 = md5(m.photo))) members_left, "
               "(select count(*) from public.kr8_posts p where p.photo like 'data:image/%' and not exists (select 1 from public.kr8_photo_store s "
               "where s.kind = 'post' and s.ref_id = p.id and s.src_md5 = md5(p.photo))) posts_left, (select count(*) from public.kr8_photo_store) stored")
    log('left to do', json.dumps(left))
    if report['done']:
        open(os.path.join(OUT, 'sample_thumb_path.txt'), 'w').write(report['done'][0]['thumb_url'][len(PUB):] + '\n')
log('report:', os.path.join(OUT, 'report.json'))
sys.exit(1 if report['failed'] else 0)
