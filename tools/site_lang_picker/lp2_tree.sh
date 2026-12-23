#!/bin/bash
# Go-live tree for the guest-Feed globe (23 Dec 2026): the CURRENT live tree + the new /app/ build of branch lang-picker,
# with every file the live app serves right now kept (phones with the app open keep working).   Result: /tmp/lp2_site
# Safe to run again: finished steps are skipped (a call is limited to ~170 s). Nothing is deployed here.
set -e
BR=${BR:-lang-picker}; T=/tmp/lp2_site; G=/tmp/lp/tools/site_lang_picker/lp_grab.py
LIVE=$(curl -s -m 30 -A KringAudit https://kringapp.com/app/ | grep -o 'main-[A-Za-z0-9_-]*\.js' | head -1)
[ -n "$LIVE" ] || { echo "cannot read the live app's entry file"; exit 1; }
# 1. the branch, and the new app build (rebuilt only when the app's source changed)
cd $HOME/perf21 && git worktree prune && timeout 100 git fetch -q origin +$BR:refs/remotes/origin/$BR
if [ ! -d /tmp/lp/src ]; then git worktree add -f -q --detach /tmp/lp origin/$BR; ln -sfn $HOME/gt/src/node_modules /tmp/lp/node_modules; else git -C /tmp/lp checkout -q --detach origin/$BR; fi
cp $G $HOME/lp_grab.py; cp /tmp/lp/tools/site_lang_picker/lp2_tree.sh $HOME/lp2_tree.sh.new 2>/dev/null && mv $HOME/lp2_tree.sh.new $HOME/lp2_tree.sh
KEY=$(git -C /tmp/lp rev-parse HEAD:src)
if [ ! -f /tmp/lp2_dist/index.html ] || [ "$(cat /tmp/lp2_dist/.srckey 2>/dev/null)" != "$KEY" ]; then
  rm -rf /tmp/lp2_dist; cd /tmp/lp && timeout 150 npx vite build --base /app/ --outDir /tmp/lp2_dist --emptyOutDir > /tmp/lp2_build.log 2>&1
  echo "$KEY" > /tmp/lp2_dist/.srckey
fi
# 2. the base: the live tree. /tmp/lp_site is the live tree while its app entry is the live one; if /tmp was wiped, rebuild it and fetch the live app files below
if [ "$(grep -o 'main-[A-Za-z0-9_-]*\.js' /tmp/lp_site/app/index.html 2>/dev/null | head -1)" != "$LIVE" ]; then
  echo "note: /tmp/lp_site is not the live tree any more; rebuilding it with ~/lp_tree.sh (the live app files are fetched in step 4)"
  bash $HOME/lp_tree.sh > /dev/null
fi
# 3. hard-link copy + the new app laid over it (new chunks added; entry pages and version.json replaced; nothing in the base is changed)
rm -rf $T && cp -al /tmp/lp_site $T
bash $HOME/tq_overlay.sh /tmp/lp2_dist $T > /dev/null
# 4. every file the live app serves must be inside (fetched if the base lacked it), then proven
python3 $HOME/lp_grab.py $T
python3 $HOME/lp_grab.py $T --check
echo "tree: $T · new entry: $(grep -o 'main-[A-Za-z0-9_-]*\.js' $T/app/index.html | head -1) · live entry kept: $( [ -f $T/app/assets/$LIVE ] && echo $LIVE || echo MISSING )"
