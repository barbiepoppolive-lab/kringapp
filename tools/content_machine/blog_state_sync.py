#!/usr/bin/env python3
"""22 Dec 2026 (seo-w1): after a NON-blog deploy to production, make the daily blog's records match the new live site,
so `blog.py publish` does not STOP with "the site was deployed by something else" (that is what held the blog 18-21 Dec).

  python tools/content_machine/blog_state_sync.py <deployed tree> <production deployment id>          # dry run: counts only
  python tools/content_machine/blog_state_sync.py <deployed tree> <production deployment id> --go     # write live_state + mirror

What --go does: checks <id> is the live production deployment (Cloudflare API), hashes every file of the tree the way Pages does,
backs up _deploy/blog/live_state.json + mirror_hashes.json, writes the new manifest and id, copies the changed files into the
blog's mirror (_live/site_live) and updates its index. Then run `python tools/content_machine/blog.py mirror` to confirm 0 missing.
"""
import json, os, shutil, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
sys.argv, _args = sys.argv[:1], sys.argv[1:]
import blog as B   # noqa: E402

SKIP_DIRS = {"functions", ".wrangler", "node_modules", ".git"}
SKIP_FILES = {"_headers", "_redirects", "_routes.json", "_worker.js", ".DS_Store"}


def manifest(tree):
    man = {}
    for dp, dn, fn in os.walk(tree):
        rel_dir = os.path.relpath(dp, tree)
        if rel_dir.split(os.sep)[0] in SKIP_DIRS:
            dn[:] = []; continue
        for f in fn:
            if f in SKIP_FILES or f.endswith((".sw1tmp", ".tmp")):
                continue
            full = os.path.join(dp, f)
            rel = "/" + os.path.relpath(full, tree).replace(os.sep, "/")
            man[rel] = B.pages_hash(full, rel)
    return man


def main(a):
    if len(a) < 2:
        sys.exit(__doc__)
    tree, dep, go = a[0], a[1], "--go" in a
    env = B.cf()
    live = B.cf_api("GET", "", env)["result"]["canonical_deployment"]["id"]
    if not live.startswith(dep):
        sys.exit(f"STOP: production is {live[:8]}, not {dep[:8]}")
    man = manifest(tree)
    st = B.jload(B.STATE, {}) or {}
    old = st.get("manifest", {})
    changed = [k for k, v in man.items() if old.get(k) != v]
    gone = [k for k in old if k not in man]
    print(f"tree {len(man)} files · changed/new vs live_state {len(changed)} · not in tree {len(gone)} · live {live[:8]}")
    if not go:
        print("dry run: nothing written"); return
    stamp = time.strftime("%Y%m%d_%H%M%S")
    for f in (B.STATE, B.MIRROR_IDX):
        if os.path.exists(f):
            shutil.copyfile(f, f.replace(".json", f"_before_sync_{stamp}.json"))
    idx = B.jload(B.MIRROR_IDX, {}) or {}
    n = 0
    for k in changed:
        dst = B.MIRROR + k.replace("/", os.sep)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(os.path.join(tree, k.lstrip("/")), dst)
        idx[k] = man[k]; n += 1
    for k in gone:
        idx.pop(k, None)
    B.jsave(B.MIRROR_IDX, idx)
    B.jsave(B.STATE, dict(deployment_id=live, updated=B.bkk_now().isoformat(timespec="seconds"),
                          note=f"synced after a site deploy from {tree} (blog_state_sync.py)", manifest=man))
    print(f"live_state.json -> {live[:8]} · {n} files copied into the mirror · backups *_before_sync_{stamp}.json. Next: blog.py mirror")


if __name__ == "__main__":
    main(_args)
