#!/usr/bin/env python3
"""IndexNow ping for NEW public pages (22 Dec 2026, seo-w1). Bing, Yandex, Naver and Seznam read IndexNow; Google does not.

It reads the live sitemaps (Ask BKK, blog, /go/ events, main), compares them with the list of addresses it has already
pinged, and sends only the new ones. Nothing in the database is read or changed.

  python tools/indexnow_ping.py --seed        # first run: remember every current address, ping nothing
  python tools/indexnow_ping.py               # dry run: list the new addresses it would ping
  python tools/indexnow_ping.py --go          # ping the new addresses (max 10,000 per call) and remember them
  python tools/indexnow_ping.py --go URL ...  # ping these exact addresses

Key: b665cb68ee249ca811f757963d04d5b6 (key file https://kringapp.com/b665cb68ee249ca811f757963d04d5b6.txt holds the key).
Wire after production is live: night.py after "blog: publish approved posts", or the daily watchdog.
"""
import json, os, re, sys, urllib.request

HOST = "kringapp.com"
KEY = "b665cb68ee249ca811f757963d04d5b6"
SITEMAPS = ["https://kringapp.com/sitemap-ask.xml", "https://kringapp.com/sitemap-blog.xml", "https://kringapp.com/sitemap-go.xml",
            "https://kringapp.com/sitemap.xml"]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = os.path.join(ROOT, "_deploy", "indexnow_seen.json")
UA = {"User-Agent": "KringIndexNow/1.0"}


def get(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read().decode("utf-8", "replace")


def live_urls():
    out = []
    for sm in SITEMAPS:
        try:
            out += re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", get(sm))
        except Exception as e:
            print(f"skip {sm}: {e}")
    return sorted({u.replace("&amp;", "&") for u in out if u.startswith(f"https://{HOST}/")})


def ping(urls):
    body = {"host": HOST, "key": KEY, "keyLocation": f"https://{HOST}/{KEY}.txt", "urlList": urls[:10000]}
    req = urllib.request.Request("https://api.indexnow.org/indexnow", method="POST", data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json; charset=utf-8", **UA})
    return urllib.request.urlopen(req, timeout=60).status


def main(a):
    go, seed = "--go" in a, "--seed" in a
    given = [x for x in a if x.startswith("http")]
    if given:
        print(f"{'pinging' if go else 'would ping'} {len(given)} given addresses")
        if go:
            print("IndexNow", ping(given))
        return
    key_ok = get(f"https://{HOST}/{KEY}.txt").strip() == KEY
    if not key_ok:
        sys.exit(f"STOP: https://{HOST}/{KEY}.txt does not hold the key")
    seen = set(json.load(open(STATE)) if os.path.exists(STATE) else [])
    now = live_urls()
    new = [u for u in now if u not in seen]
    if seed or not seen:
        if not seen and not seed:
            print("no state yet: run --seed first"); return
        json.dump(now, open(STATE, "w"), indent=0); print(f"seeded {len(now)} addresses, nothing pinged"); return
    print(f"{len(new)} new of {len(now)}")
    for u in new[:30]:
        print("  " + u)
    if go and new:
        st = ping(new)
        print("IndexNow", st)
        if st in (200, 202):
            json.dump(sorted(seen | set(new)), open(STATE, "w"), indent=0)


if __name__ == "__main__":
    main(sys.argv[1:])
