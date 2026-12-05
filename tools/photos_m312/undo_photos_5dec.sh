#!/bin/bash
# Undo the photos-storage-5dec site deploy: Cloudflare rollback to the deployment that was live before it (prev_deployment.txt).
# The database stays as it is (links keep working for the old app too). Database undo, if wanted:
#   instant: python3 sqlrun.py m312_switch_off.sql out.json     full: python3 sqlrun.py m312_photos_storage_UNDO.sql out.json
set -u
[ "${1:-}" = "GO" ] || { echo "Refusing: run as  bash undo_photos_5dec.sh GO"; exit 1; }
D=$HOME/mnt/explore/bus/drop/photos_storage_5dec; C="curl -s -m 40 --retry 3 --retry-delay 3"
PREV=$(cat $D/prev_deployment.txt 2>/dev/null | tr -d '[:space:]'); [ -n "$PREV" ] || { echo "no prev_deployment.txt: nothing to undo"; exit 1; }
set -a; . $HOME/mnt/Kring-secrets/cloudflare.env; set +a
$C -X POST "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/pages/projects/kringapp/deployments/$PREV/rollback" -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" | python3 -c "import json,sys; d=json.load(sys.stdin); print('rollback', 'OK' if d.get('success') else d.get('errors'))"
B=""; for i in 1 2 3 4 5 6 7 8; do B=$($C "https://kringapp.com/app/?nc=$RANDOM" | grep -o 'main-[A-Za-z0-9_-]*\.js' | head -1); [ "$B" = "main-ClQ1fMPx.js" ] && break; sleep 5; done
echo "live main bundle now: $B (expected main-ClQ1fMPx.js)"
echo "- $(date -u '+%Y-%m-%d %H:%MZ') photos-storage-5dec UNDONE: site rolled back to $PREV ($B)" >> $HOME/mnt/explore/bus/drop/CTO_WATCH_LOG.md
