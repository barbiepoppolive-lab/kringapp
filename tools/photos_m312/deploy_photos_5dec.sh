#!/bin/bash
# photos-storage-5dec -> LIVE kringapp.com (run AFTER m312 is applied and upload_photos.py GO has finished; Monday 7 Dec morning BKK,
# after the weekly board closed). App: People photos are lazy <img>, stored photo links go through the edge cache, fallbacks.
# Site function: /media/pub/ also serves kr8-avatars (member photos, cached a year). Front end only; the database is m312.
# Base: the live build release-5dec-am (79bdf5b, main-ClQ1fMPx.js / admin-BMeT-rSI.js), Cloudflare deployment in
# bus/drop/release_5dec_am/my_deployment.txt, tree ~/ksite_r5am. Refuses if live has moved. Auto-rollback on any failed check.
# Never deletes inside ~/mnt (only moves). Slow network: every curl has -m 40 --retry 3.
# Run: bash ~/mnt/explore/bus/drop/photos_storage_5dec/deploy_photos_5dec.sh GO      Undo: bash .../undo_photos_5dec.sh GO
set -u
[ "${1:-}" = "GO" ] || { echo "Refusing: run as  bash deploy_photos_5dec.sh GO"; exit 1; }
D=$HOME/mnt/explore/bus/drop/photos_storage_5dec; SRC=$HOME/ksite_r5am; SITE=$HOME/ksite_photos; U=$HOME/kphotos_unpack
BASE_MAIN=main-ClQ1fMPx.js; BASE_ADM=admin-BMeT-rSI.js; EXPECT=main-BiEzFMGS.js; EXPECT_ADM=admin-BujdhMmd.js
MEDIA_LIVE_MD5=b38f6c872672dd39e1256f7a42423ddc
C="curl -s -m 40 --retry 3 --retry-delay 3"
[ -f $D/photos_app.tgz ] && [ -f $D/media_path_new.js ] || { echo "photos_app.tgz / media_path_new.js missing (nothing changed)"; exit 1; }
BASE_LIVE=$(cat $HOME/mnt/explore/bus/drop/release_5dec_am/my_deployment.txt 2>/dev/null | tr -d '[:space:]')
[ -n "$BASE_LIVE" ] || { echo "no base deployment id in release_5dec_am/my_deployment.txt (nothing changed)"; exit 1; }
grep -q "$BASE_MAIN" $SRC/app/index.html || { echo "~/ksite_r5am is not the release-5dec-am tree (nothing changed)"; exit 1; }
[ "$(md5sum "$SRC/functions/media/[[path]].js" | cut -c1-32)" = "$MEDIA_LIVE_MD5" ] || { echo "functions/media changed since 5 Dec (nothing changed)"; exit 1; }
LM=$($C "https://kringapp.com/app/?nc=$RANDOM" | grep -o 'main-[A-Za-z0-9_-]*\.js' | head -1)
[ "$LM" = "$BASE_MAIN" ] || { echo "Live app is $LM, not $BASE_MAIN: someone deployed since (nothing changed)"; exit 1; }
set -a; . $HOME/mnt/Kring-secrets/cloudflare.env; set +a
cfq() { $C -X "$1" "https://api.cloudflare.com/client/v4$2" -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json"; }
PREV=$(cfq GET "/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects/kringapp" | python3 -c "import json,sys; print(json.load(sys.stdin)['result']['canonical_deployment']['id'])")
[ "$PREV" = "$BASE_LIVE" ] || { echo "Live deployment is $PREV, not $BASE_LIVE: someone deployed since (nothing changed)"; exit 1; }
echo "$PREV" > $D/prev_deployment.txt
# the site copy is built outside ~/mnt (hard links, then replaced files; old hashed assets stay for phones mid-session)
rm -rf $SITE.tmp $U && cp -al $SRC $SITE.tmp && mkdir -p $U && tar xzf $D/photos_app.tgz -C $U || { echo "copy/unpack failed (nothing changed)"; exit 1; }
( cd $U && find . -type f ) | while read -r f; do rm -f "$SITE.tmp/app/$f"; mkdir -p "$(dirname "$SITE.tmp/app/$f")"; cp "$U/$f" "$SITE.tmp/app/$f"; done
rm -f "$SITE.tmp/functions/media/[[path]].js" && cp $D/media_path_new.js "$SITE.tmp/functions/media/[[path]].js"
rm -rf $SITE && mv $SITE.tmp $SITE
[ "$(grep -o 'main-[A-Za-z0-9_-]*\.js' $SITE/app/index.html | head -1)" = "$EXPECT" ] && [ -s $SITE/app/assets/$EXPECT ] || { echo "unexpected build in the site copy (nothing changed)"; exit 1; }
grep -lq "kr8-avatars" $SITE/app/assets/v5Live-*.js 2>/dev/null || grep -rlq "kr8-avatars" $SITE/app/assets/ || { echo "photo-link code not in the bundle (nothing changed)"; exit 1; }
grep -q "kr8-avatars" "$SITE/functions/media/[[path]].js" || { echo "media function not patched (nothing changed)"; exit 1; }
cd $SITE && timeout 170 $HOME/wr/node_modules/.bin/wrangler pages deploy . --project-name kringapp --branch main --commit-dirty=true > $D/wrangler_live.log 2>&1 || { echo "site deploy failed (live unchanged)"; tail -5 $D/wrangler_live.log; exit 1; }
MINE=$(cfq GET "/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects/kringapp" | python3 -c "import json,sys; print(json.load(sys.stdin)['result']['canonical_deployment']['id'])")
echo "$MINE" > $D/my_deployment.txt
rollback() { cfq POST "/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects/kringapp/deployments/$PREV/rollback" >/dev/null; echo "CHECK FAILED ($1) -> site rolled back to $PREV"; exit 1; }
B=""; for i in 1 2 3 4 5 6 7 8; do B=$($C "https://kringapp.com/app/?nc=$RANDOM" | grep -o 'main-[A-Za-z0-9_-]*\.js' | head -1); [ "$B" = "$EXPECT" ] && break; sleep 5; done
[ "$B" = "$EXPECT" ] || rollback "main bundle $B"
A=""; for i in 1 2 3 4; do A=$($C -L "https://kringapp.com/app/admin?nc=$RANDOM" | grep -o 'admin-[A-Za-z0-9_-]*\.js' | head -1); [ "$A" = "$EXPECT_ADM" ] && break; sleep 5; done
[ "$A" = "$EXPECT_ADM" ] || rollback "admin bundle $A"
for u in /app/ "/app/?tab=people" "/app/?tab=feed" "/app/?tab=treasure" "/app/?ref=k00076" /app/admin / /privacy.html "/app/assets/$EXPECT" /app/treasure/catalog.json; do
  c=$($C -L -o /dev/null -w '%{http_code}' "https://kringapp.com$u"); echo "$u $c"; [ "$c" = 200 ] || rollback "$u $c"; done
# the photo route: a real stored thumb from the upload run (200 + image), else the route answers 404 for a missing file (not 500)
S=$(ls -t $D/run_*/sample_thumb_path.txt 2>/dev/null | head -1)
if [ -n "$S" ]; then P=$(head -1 "$S" | tr -d '[:space:]')
  r=$($C -o /dev/null -w '%{http_code} %{content_type}' "https://kringapp.com/media/pub/kr8-avatars/$P"); echo "photo $P -> $r"
  case "$r" in "200 image/"*) ;; *) rollback "stored photo through the edge: $r";; esac
else r=$($C -o /dev/null -w '%{http_code}' "https://kringapp.com/media/pub/kr8-avatars/m/00000000000000000000000000000000_t.webp"); echo "photo route (no upload yet) -> $r"
  [ "$r" = 404 ] || rollback "photo route answered $r"; fi
v=$($C -o /dev/null -w '%{http_code}' "https://kringapp.com/media/pub/kr8-venue-photos/nothing-here.jpg"); [ "$v" = 404 ] || rollback "venue photo route answered $v"
echo "- $(date -u '+%Y-%m-%d %H:%MZ') photos-storage-5dec LIVE (8d074f1+): People photos lazy <img>, member photo links via /media/pub/kr8-avatars edge cache (m312 links) ($EXPECT / $EXPECT_ADM; Cloudflare $MINE, prev $PREV). Undo: bash bus/drop/photos_storage_5dec/undo_photos_5dec.sh GO" >> $HOME/mnt/explore/bus/drop/CTO_WATCH_LOG.md
echo "LIVE OK $MINE (prev $PREV). Open https://kringapp.com/app/?tab=people and ?tab=feed on a phone; check cards and the Feed load."
