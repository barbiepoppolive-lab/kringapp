# Reads the M312_DRY_RESULT text (dry run or after-check) returned by sqlrun.py and prints the table.
import json, sys
t = open(sys.argv[1], encoding='utf-8').read()
try: t = json.loads(t).get('message', t)
except Exception: pass
i = t.find('M312_DRY_RESULT ')
if i < 0: print(t[:3000]); sys.exit(1)
s = t[i + 16:]; depth = 0
for j, c in enumerate(s):
    depth += (c == '{') - (c == '}')
    if depth == 0: s = s[:j + 1]; break
d = json.loads(s)
json.dump(d, open(sys.argv[2] if len(sys.argv) > 2 else 'dry_result.json', 'w'), indent=1)
for k in ('data_members', 'data_posts', 'stored_members', 'stored_posts', 'switch', 'rerender_mismatch', 'backup_rows', 'cron', 'robot_todo_now',
          'robot_todo_after_new_photo', 'fah_profile_photo_after_change'):
    if k in d: print(k, '=', d.get(k))
B, O, A = d['before'], d['switch_off'], d['after']
for k in sorted(A):
    b, o, a = B.get(k, {}), O.get(k, {}), A[k]
    if 'error' in b or 'error' in o or 'error' in a: print(k, 'ERR', b.get('error'), o.get('error'), a.get('error')); continue
    if b.get('md5') == a.get('md5'): print(f"{k:34s} {a['bytes']:>8} bytes  data:{a['data']:<3} {a['ms']}ms"); continue
    print(f"{k:34s} before {b['bytes']:>8} d{b['data']:<3} | off same={b['md5'] == o['md5']} | after {a['bytes']:>7} d{a['data']:<3} {a['ms']}ms (before {b['ms']}ms)")
