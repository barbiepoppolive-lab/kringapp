#!/bin/bash
# SEO week 1 GO-LIVE (22 Dec 2026). Run ONLY after the founder's yes:  bash work/_audit21dec/seo_w1/go_live_seo_w1.sh
# Deploys ~/seo_w1_site (= production 4aa87b89 + the 8 SEO fixes) to main, then puts the new blog/IndexNow tools in place,
# re-syncs the daily blog's live record + mirror, and pings IndexNow for the changed pages.
# ROLLBACK: see ROLLBACK_seo_w1.txt next to this file.
set -euo pipefail
E=$HOME/mnt/explore; S=$E/work/_audit21dec/seo_w1; T=$HOME/seo_w1_site; BASE=4aa87b89
export KRING_SECRETS=$HOME/mnt/Kring-secrets TMPDIR=/tmp
cd $E
[ -f bus/drop/DEPLOY_LOCK ] && grep -q '^HELD' bus/drop/DEPLOY_LOCK && ! grep -q 'seo-w1' bus/drop/DEPLOY_LOCK && { echo "STOP: deploy lock held by someone else"; cat bus/drop/DEPLOY_LOCK; exit 1; }
echo "HELD seo-w1 GO-LIVE $(date -u +%FT%TZ)" > bus/drop/DEPLOY_LOCK
LIVE=$(python3 -c "import sys,os;sys.path.insert(0,'$E/tools/content_machine');sys.argv=['x'];import blog as B;print(B.cf_api('GET','',B.cf())['result']['canonical_deployment']['id'])")
[[ $LIVE == $BASE* ]] || { echo "STOP: production is ${LIVE:0:8}, not $BASE. Something was deployed after the test build (e.g. a blog post): copy its files into $T first."; exit 1; }
echo "1/5 deploy to production"; bash $HOME/tq_deploy.sh $T main
NEW=$(python3 -c "import sys,os;sys.path.insert(0,'$E/tools/content_machine');sys.argv=['x'];import blog as B;print(B.cf_api('GET','',B.cf())['result']['canonical_deployment']['id'])")
echo "   production now ${NEW:0:8} (was ${LIVE:0:8})"; echo "${LIVE}" > $S/rollback_deployment_id.txt
echo "2/5 quick checks"; for p in / /en/ /locals/ /terms /ask/ /blog/ /en/blog/friend-apps-bangkok/ /app/ /llms.txt /abeca4cb255833214cbf4cc3a093824a.txt; do curl -s -o /dev/null -w "%{http_code} $p\n" "https://kringapp.com$p"; done
echo "3/5 tools in place (backups *.bak_seow1)"
for f in tools/content_machine/blog.py tools/content_machine/watchdog.py; do cp $E/$f $E/$f.bak_seow1; cp $S/src/$f $E/$f; done
cp $S/src/tools/content_machine/blog_state_sync.py $E/tools/content_machine/; cp $S/src/tools/indexnow_ping.py $E/tools/
echo "4/5 blog record + mirror -> new production"
python3 tools/content_machine/blog_state_sync.py $T ${NEW:0:8} --go
timeout 170 python3 tools/content_machine/blog.py mirror || echo "mirror not finished here: night.py runs it again on Windows"
echo "5/5 IndexNow (changed pages), then remember every current address"
python3 tools/indexnow_ping.py --go https://kringapp.com/ https://kringapp.com/en/ https://kringapp.com/locals/ https://kringapp.com/terms https://kringapp.com/about \
  https://kringapp.com/blog/sunset-spots-bangkok/ https://kringapp.com/en/blog/sunset-spots-bangkok/ https://kringapp.com/blog/silom-lumphini/ https://kringapp.com/en/blog/silom-lumphini/ \
  https://kringapp.com/en/blog/board-game-cafes-bangkok/ https://kringapp.com/blog/free-things-bangkok/ https://kringapp.com/blog/thonglor-ekkamai/ https://kringapp.com/en/blog/talat-noi-charoen-krung/ \
  https://kringapp.com/blog/friend-apps-bangkok/ https://kringapp.com/en/blog/friend-apps-bangkok/ https://kringapp.com/blog/bangkok-500-baht-day-river/ https://kringapp.com/en/blog/bangkok-500-baht-day-river/ \
  https://kringapp.com/ask/ https://kringapp.com/ask/th/ https://kringapp.com/llms.txt
python3 tools/indexnow_ping.py --seed
echo "RELEASED seo-w1 prod ${NEW:0:8} $(date -u +%FT%TZ)" > bus/drop/DEPLOY_LOCK
echo "DONE: live ${NEW:0:8}. Rollback: see $S/ROLLBACK_seo_w1.txt"
