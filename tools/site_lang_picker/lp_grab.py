#!/usr/bin/env python3
"""Make sure a site tree holds every file the LIVE app is serving right now, so phones with the app already open keep working after a deploy.
    python3 lp_grab.py /tmp/lp2_site           -> downloads what the tree lacks into <tree>/app/assets (new files only), prints the count
    python3 lp_grab.py /tmp/lp2_site --check   -> downloads nothing; exit code 1 if anything live is missing
It reads the live entry pages (index, admin, owner, staff, stand, line-callback), then walks every chunk they name, chunk by chunk.
(Same idea as /tmp/liveapp/grab.py from the 23 Dec release; kept here because the laptop's /tmp gets wiped.)"""
import os, re, subprocess, sys
tree = sys.argv[1].rstrip('/') + '/app/'
check = '--check' in sys.argv
base = 'https://kringapp.com/app/'
tmp = '/tmp/lp_grab_dl'; os.makedirs(tmp, exist_ok=True)
def get(path, out):
    r = subprocess.run(['curl', '-s', '-m', '60', '-A', 'KringAudit', '-o', out, '-w', '%{http_code} %{content_type}', base + path], capture_output=True, text=True)
    return r.stdout
queue, entries = [], {}
for page in ['', 'admin.html', 'owner.html', 'staff.html', 'stand.html', 'line-callback.html']:
    st = get(page, f'{tmp}/_page.html')
    if not st.startswith('200'): continue
    html = open(f'{tmp}/_page.html', encoding='utf8', errors='ignore').read()
    found = re.findall(r'assets/[A-Za-z0-9_.\-]+\.(?:js|css)', html)
    entries[page or 'index.html'] = [f.split('/')[-1] for f in found if re.search(r'/(main|admin|owner|staff|stand|lineCallback|line-callback)[-.]', '/' + f.split('/')[-1])][:1]
    queue += found
pat = re.compile(r'["\'`(/]((?:assets/|\./)?[A-Za-z0-9_.\-]+-[A-Za-z0-9_\-]{8}\.(?:js|css|woff2?|png|jpe?g|webp|svg|json|wasm|mp3|mp4|task|tflite|bin))')
seen, missing, got, n = set(), [], [], 0
while queue:
    name = queue.pop().split('/')[-1]
    if name in seen: continue
    seen.add(name)
    src = tree + 'assets/' + name
    if not os.path.exists(src):
        st = get('assets/' + name, f'{tmp}/{name}')
        if not st.startswith('200') or 'text/html' in st:      # not a real live file (a name that only looked like one)
            try: os.remove(f'{tmp}/{name}')
            except OSError: pass
            continue
        missing.append(name)
        if check: src = f'{tmp}/{name}'
        else:
            with open(f'{tmp}/{name}', 'rb') as a, open(src, 'wb') as b: b.write(a.read())
            got.append(name)
    if name.endswith('.js'):
        n += 1
        try: s = open(src, encoding='utf8', errors='ignore').read()
        except OSError: continue
        queue += pat.findall(s)
live_main = (entries.get('index.html') or ['?'])[0]
print(f'live entry: {live_main} ({"in the tree" if os.path.exists(tree + "assets/" + live_main) else "NOT in the tree"}) · live files walked: {len(seen)} (js {n}) · ' + (f'missing: {len(missing)}' if check else f'fetched into the tree: {len(got)}'))
if missing and check: print('missing:', ' '.join(missing[:20]))
sys.exit(1 if (check and missing) else 0)
