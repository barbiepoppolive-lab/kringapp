#!/bin/bash
# Build the lang-picker site tree on the laptop VM (22 Dec 2026):
#   the live tree (/tmp/i18n_site = production bf28a189: ~/seo_w1_site + the 6-language app)  +  the new /app/ build (language button)
#   +  the six-language home pages (tools/site_lang_picker/out).  Prints the tree path: /tmp/lp_site
# Every step is skipped when its result is already there, so if a call is cut short (170 s limit) just run it again.
# Nothing in ~/seo_w1_site or /tmp/i18n_site is changed: the tree is a hard-link copy and every changed file is removed first, then written new.
set -e
BR=${BR:-lang-picker}
if [ ! -d /tmp/lp/src ]; then
  cd $HOME/perf21 && git worktree prune && timeout 120 git fetch -q origin +$BR:refs/remotes/origin/$BR && git worktree add -f -q --detach /tmp/lp origin/$BR
  ln -sfn $HOME/gt/src/node_modules /tmp/lp/node_modules
fi
if [ ! -f /tmp/lp_dist/index.html ]; then cd /tmp/lp && timeout 165 npx vite build --base /app/ --outDir /tmp/lp_dist --emptyOutDir > /tmp/lp_build.log 2>&1; fi
[ -f /tmp/i18n_site/app/index.html ] || bash $HOME/i18n_tools/i18n_tree.sh > /dev/null
O=/tmp/lp/tools/site_lang_picker/out; T=/tmp/lp_site
rm -rf $T && cp -al /tmp/i18n_site $T
bash $HOME/tq_overlay.sh /tmp/lp_dist $T > /dev/null
for f in index.html en/index.html assets/parrot/parrot.js assets/parrot/parrot.css sitemap.xml; do rm -f $T/$f; cp $O/$f $T/$f; done
for l in zh hi ja ko; do mkdir -p $T/$l; rm -f $T/$l/index.html; cp $O/$l/index.html $T/$l/index.html; done
# _headers: /zh/ /hi/ /ja/ /ko/ get the same rules as /en/ (added once, just before the /assets/* rule)
python3 - "$T/_headers" "$O/headers_add.txt" <<'PY'
import sys, os
p, add = sys.argv[1], open(sys.argv[2], encoding='utf8').read()
s = open(p, encoding='utf8').read()
if '\n/zh/\n' not in s:
    mark = '\n/assets/*\n'
    assert s.count(mark) == 1, 'the /assets/* rule was not found once in _headers'
    s = s.replace(mark, '\n' + add + mark[1:])
    os.remove(p)
    open(p, 'w', encoding='utf8', newline='').write(s)
PY
echo $T
