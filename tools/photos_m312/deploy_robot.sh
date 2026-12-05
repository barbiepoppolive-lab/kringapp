#!/bin/bash
# Deploys the edge function kr8-photo-store (stores NEW member photos in kr8-avatars every 10 min; cron kr8_photo_store from m312).
# Run after m312 is applied. Uses the Management token in Kring-secrets (never printed). verify_jwt = false (robot key checked inside).
# Run: bash ~/mnt/explore/bus/drop/photos_storage_5dec/deploy_robot.sh GO
set -u
[ "${1:-}" = "GO" ] || { echo "Refusing: run as  bash deploy_robot.sh GO"; exit 1; }
D=$HOME/mnt/explore/bus/drop/photos_storage_5dec; REF=pedxoxpammnyfnizljyj
TOK=$(sed -n 's/^[[:space:]]*\(export[[:space:]]\+\)\?SUPABASE_MGMT_TOKEN[[:space:]]*=[[:space:]]*["'"'"']\?\([^"'"'"'[:space:]]*\).*/\2/p' $HOME/mnt/Kring-secrets/supabase_mgmt.env | head -1)
[ -n "$TOK" ] || { echo "no SUPABASE_MGMT_TOKEN"; exit 1; }
[ -s $D/kr8-photo-store/index.ts ] || { echo "kr8-photo-store/index.ts missing"; exit 1; }
R=$(curl -s -m 90 --retry 3 -X POST "https://api.supabase.com/v1/projects/$REF/functions/deploy?slug=kr8-photo-store" -H "Authorization: Bearer $TOK" \
  -F 'metadata={"entrypoint_path":"index.ts","name":"kr8-photo-store","verify_jwt":false};type=application/json' \
  -F "file=@$D/kr8-photo-store/index.ts;filename=index.ts;type=application/typescript" -w ' HTTP%{http_code}')
echo "$R" | tail -c 300; echo
sleep 5
c=$(curl -s -m 40 --retry 3 -o /dev/null -w '%{http_code}' -X POST "https://$REF.supabase.co/functions/v1/kr8-photo-store" -H 'Content-Type: application/json' -d '{}')
echo "kr8-photo-store without the robot key -> $c (403 = deployed and locked)"
[ "$c" = 403 ] || { echo "NOT OK: deploy it from the Claude session instead (Supabase deploy_edge_function, name kr8-photo-store, file index.ts, verify_jwt false)"; exit 1; }
echo "- $(date -u '+%Y-%m-%d %H:%MZ') kr8-photo-store edge function deployed (m312 robot: new photos to kr8-avatars every 10 min)" >> $HOME/mnt/explore/bus/drop/CTO_WATCH_LOG.md
