# Runs one SQL file through the Supabase Management API (token read from Kring-secrets, never printed).
# usage: python3 sqlrun.py in.sql out.json
import json, sys, os, re, urllib.request, urllib.error
sec = os.environ.get('KRING_SECRETS', os.path.expanduser('~/mnt/Kring-secrets'))
tok = None
for line in open(os.path.join(sec, 'supabase_mgmt.env')):
    m = re.match(r'\s*(?:export\s+)?SUPABASE_MGMT_TOKEN\s*=\s*["\']?([^"\'\s]+)', line)
    if m: tok = m.group(1)
if not tok: sys.exit('no SUPABASE_MGMT_TOKEN in secrets')
q = open(sys.argv[1], encoding='utf-8').read()
req = urllib.request.Request('https://api.supabase.com/v1/projects/pedxoxpammnyfnizljyj/database/query',
    data=json.dumps({'query': q}).encode(), headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json', 'User-Agent': 'kring-cto'})
try:
    r = urllib.request.urlopen(req, timeout=170).read().decode(); code = 200
except urllib.error.HTTPError as e:
    r = e.read().decode(); code = e.code
open(sys.argv[2], 'w', encoding='utf-8').write(r)
print('HTTP', code, len(r), 'bytes ->', sys.argv[2])
if code >= 300 and 'M312_DRY_RESULT' not in r: print(r[:600])
