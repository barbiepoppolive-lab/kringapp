#!/bin/bash
# Go-live tree for "one language control everywhere" (23 Dec 2026, round 5):
#   the CURRENT live tree (/tmp/lp2_site, production d9726816)  +  the new /app/ build of branch lang-picker
#   +  the changed site files (six home pages, parrot.js, parrot.css),  with every file the live app serves right now kept.
# Result: /tmp/lp3_site.  Safe to run again (finished steps are skipped; a call is limited to ~170 s).  Nothing is deployed here.
set -e
BR=${BR:-lang-picker}; T=/tmp/lp3_site; B=/tmp/lp2_site
LIVE=$(curl -s -m 30 -A KringAudit https://kringapp.com/app/ | grep -o 'main-[A-Za-z0-9_-]*\.js' | head -1)
[ -n "$LIVE" ] || { echo "cannot read the live app's entry file"; exit 1; }
# 1. the branch, and the new app build (rebuilt only when the app's source changed)
cd $HOME/perf21 && git worktree prune && timeout 100 git fetch -q origin +$BR:refs/remotes/origin/$BR
if [ ! -d /tmp/lp/src ]; then git worktree add -f -q --detach /tmp/lp origin/$BR; ln -sfn $HOME/gt/src/node_modules /tmp/lp/node_modules; else git -C /tmp/lp checkout -q --detach origin/$BR; fi
cp /tmp/lp/tools/site_lang_picker/lp_grab.py $HOME/lp_grab.py; cp /tmp/lp/tools/site_lang_picker/lp3_tree.sh $HOME/lp3_tree.sh.new && mv $HOME/lp3_tree.sh.new $HOME/lp3_tree.sh
KEY=$(git -C /tmp/lp rev-parse HEAD:src)$(git -C /tmp/lp rev-parse HEAD:index.html)
if [ ! -f /tmp/lp3_dist/index.html ] || [ "$(cat /tmp/lp3_dist/.srckey 2>/dev/null)" != "$KEY" ]; then
  rm -rf /tmp/lp3_dist; cd /tmp/lp && timeout 150 npx vite build --base /app/ --outDir /tmp/lp3_dist --emptyOutDir > /tmp/lp3_build.log 2>&1
  echo "$KEY" > /tmp/lp3_dist/.srckey
fi
# 2. the base = the live tree. /tmp/lp2_site is the live tree while its app entry is the live one; if /tmp was wiped, rebuild a base and fetch the live app files in step 4
if [ "$(grep -o 'main-[A-Za-z0-9_-]*\.js' $B/app/index.html 2>/dev/null | head -1)" != "$LIVE" ]; then
  echo "note: $B is not the live tree any more; rebuilding a base with ~/lp_tree.sh (the live app files are fetched in step 4)"
  bash $HOME/lp_tree.sh > /dev/null; B=/tmp/lp_site
fi
# 3. hard-link copy; the new app laid over it (new chunks added, entry pages + version.json replaced); the changed site files written new
rm -rf $T && cp -al $B $T
bash $HOME/tq_overlay.sh /tmp/lp3_dist $T > /dev/null
O=/tmp/lp/tools/site_lang_picker/out
for f in index.html en/index.html zh/index.html hi/index.html ja/index.html ko/index.html assets/parrot/parrot.js assets/parrot/parrot.css; do cmp -s $O/$f $T/$f || { rm -f $T/$f; cp $O/$f $T/$f; echo "site file updated: $f"; }; done
# 4. every file the live app serves must be inside (fetched if the base lacked it), then proven
python3 $HOME/lp_grab.py $T
python3 $HOME/lp_grab.py $T --check
echo "tree: $T · new entry: $(grep -o 'main-[A-Za-z0-9_-]*\.js' $T/app/index.html | head -1) · live entry kept: $( [ -f $T/app/assets/$LIVE ] && echo $LIVE || echo MISSING ) · removed vs live tree: $(diff <(cd $B && find . -type f | sort) <(cd $T && find . -type f | sort) | grep -c '^<')"
