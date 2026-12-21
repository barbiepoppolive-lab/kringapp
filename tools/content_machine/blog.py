"""Daily Ask BKK blog post (step of the nightly content run). Wiring: night.py + ORCA_AUTOMATIONS.md (Night maker).

  python tools/content_machine/blog.py pack     <day>          # after Ask BKK closes (Night planner): pack.json + writer_prompt.md (or a roundup day)
  (Claude, Night maker)                                         # writes blog/post_th.json + post_en.json + facts.json from writer_prompt.md
  python tools/content_machine/blog.py gate     <day>          # quality gate -> gate.json (score >= 8, facts <= 30 days, Thai pass, locked rules)
  python tools/content_machine/blog.py render   <day>          # site files + phone screenshots -> blog/site/ + blog/preview/
  python tools/content_machine/blog.py queue    <day> [--go]   # 08:00 IST preview: admin -> Content row (slot 12, no social platforms)
  python tools/content_machine/blog.py publish  <day> [--go]   # ONLY after the founder's approve tap in admin; dry run without --go
  python tools/content_machine/blog.py publish-approved [--go] # what night.py runs: publishes every approved, unpublished blog row
  python tools/content_machine/blog.py undo     <day>          # roll the site back to the deployment before that post
  python tools/content_machine/blog.py roundup  <day>          # Sunday: one post from the week's roundup days
  python tools/content_machine/blog.py mirror   [--seed]       # sync the laptop copy of the live site with _deploy/blog/live_state.json
  python tools/content_machine/blog.py watch                   # missed-day alert by ntfy (night.py, after publish-approved)

<day> = the content day (night.py's day = tomorrow in Bangkok). The question used is the Ask BKK that closed at 20:00 the
evening before <day>. Nothing goes live before BLOG_START, and nothing goes live without the founder's approve tap.
Member data stays on this laptop: Gemini gets the English article with every member quote and name removed.
"""
import base64, datetime, hashlib, html, json, os, re, shutil, subprocess, sys, time, urllib.request, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as C   # noqa: E402

BLOG_START = "2026-12-17"          # founder 16 Dec: daily from 17 Dec (was 2027-01-08)
TOPIC_START = "2027-01-08"         # from here the blog-topic Ask BKK questions (8-17 Jan) take priority on their days
ROOT = C.ROOT
REF = os.path.join(HERE, "blog_ref")
MIRROR = os.path.join(ROOT, "_live", "site_live")                  # exact copy of the live site (wrangler deploys this folder)
DEPLOY = os.path.join(ROOT, "_deploy", "blog")
STATE = os.path.join(DEPLOY, "live_state.json")
MIRROR_IDX = os.path.join(DEPLOY, "mirror_hashes.json")                # verified-file index of MIRROR (never inside MIRROR)                     # {"deployment_id", "manifest": {"/path": blake3-32}}
LEDGER = os.path.join(DEPLOY, "blog_ledger.json")
INDEXNOW_KEY = "b665cb68ee249ca811f757963d04d5b6"                   # 22 Dec (seo-w1): the abeca4cb key file was empty (0 bytes), so pings failed the key check; /b665cb68ee249ca811f757963d04d5b6.txt holds its key
QUEUE_SLOT = 12                                                   # roundup posts use slot 11
SUB = ["blog"]                                                    # "blog_roundup" for the Sunday roundup (--roundup)
MIN_USABLE, MIN_MEMBERS, MIN_IDEAS = 8, 5, 4
WORDS = (900, 1400)
FACT_DAYS = 30
PASS = 8
WRANGLER = "wrangler@3.114.0"
AREA_TH = {"bangkok": "กรุงเทพฯ", "siam": "สยาม", "old town": "เมืองเก่า", "ari": "อารีย์", "ratchada": "รัชดา", "ekkamai": "เอกมัย",
           "sukhumvit": "สุขุมวิท", "silom": "สีลม", "sathorn": "สาทร", "thonglor": "ทองหล่อ", "bang rak": "บางรัก", "riverside": "ริมน้ำ",
           "chatuchak": "จตุจักร", "huai khwang": "ห้วยขวาง", "lat phrao": "ลาดพร้าว", "bang na": "บางนา", "on nut": "อ่อนนุช",
           "phaya thai": "พญาไท", "victory monument": "อนุสาวรีย์ฯ", "thonburi": "ธนบุรี", "yaowarat": "เยาวราช", "asok": "อโศก",
           "phrom phong": "พร้อมพงษ์", "rama 9": "พระราม 9", "bang sue": "บางซื่อ", "don mueang": "ดอนเมือง", "nonthaburi": "นนทบุรี"}
TH_INIT_EN = dict(zip("กขคฆงจฉชซฌญฎฏฐฑฒณดตถทธนบปผฝพฟภมยรลวศษสหฬอฮ",
                      ["K", "K", "K", "K", "N", "J", "C", "C", "S", "C", "Y", "D", "T", "T", "T", "T", "N", "D", "T", "T", "T", "T", "N",
                       "B", "P", "P", "F", "P", "F", "P", "M", "Y", "R", "L", "W", "S", "S", "S", "H", "L", "O", "H"]))
DATING = re.compile(r"เดท|หาคู่|หาแฟน|คนโสด|จีบ|dating|\bdate\b|romance|romantic|hook ?up", re.I)
E = html.escape
LAZY = ' loading="lazy"'


# ── 22 Dec (seo-w1): public Ask page address, same rules as functions/_lib/askpage.js askPath2 (old link /ask/<full id> was a 404) ──
_TH_L = re.compile(r"[\u0E01-\u0E3A\u0E40-\u0E5B]")


def _is_th(s):
    t = str(s or "")
    return len(_TH_L.findall(t)) > len(re.findall(r"[A-Za-z]", t))


def _slug_en(s):
    import unicodedata
    t = unicodedata.normalize("NFKD", str(s or ""))
    t = re.sub(r"[\u0300-\u036f]", "", t).lower()
    t = re.sub(r"['\u2019]", "", t)
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    out, full = "", False
    for w in t.split("-"):
        if full or len(out) + len(w) + 1 > 70:
            full = True; continue
        out = f"{out}-{w}" if out else w
    return out or "question"


def _slug_th(s):
    t = re.sub(r"[^\u0E01-\u0E5B0-9A-Za-z]+", "-", str(s or "")).strip("-").lower()
    if len(t) <= 32:
        return t or "คำถาม"
    c = t[:32]; k = c.rfind("-")
    return (c[:k] if k >= 14 else c).rstrip("-") or "คำถาม"


def ask_url(qid, q_text, tr=None, lang="en"):
    """https://kringapp.com/ask/<words>-<id8> (lang en) or /ask/th/<words>-<id8> (lang th). tr = {"en": ..., "th": ...} translations.
    If the words ever differ from the live page, the site 301s to the right address (the 8-character id finds the question)."""
    q = str(q_text or "").strip(); tr = tr or {}
    t = q if _is_th(q) == (lang == "th") else (str(tr.get(lang) or "").strip() or q)
    id8 = str(qid or "").lower()[:8]
    w = (_slug_th(t) if _is_th(t) else _slug_en(t)) if lang == "th" else ("question" if _is_th(t) else _slug_en(t))
    path = (f"/ask/th/{w}-{id8}" if lang == "th" else f"/ask/{w}-{id8}")
    return "https://kringapp.com" + "/".join(urllib.parse.quote(p, safe="-_.!~*'()") for p in path.split("/"))


def _q_url(question, lang):
    """the source-question link for a post in <lang>; roundups keep their /ask/ hub link"""
    u = str(question.get("url") or "")
    if not question.get("id") or u.rstrip("/").endswith("/ask"):
        return u or "https://kringapp.com/ask/"
    th, en = question.get("th") or "", question.get("en") or ""
    return ask_url(question["id"], th, {"en": en, "th": th}, lang)


def watch(day=None, urgent=False):
    """22 Dec (seo-w1): missed-day alert (ntfy, the existing alert route; never email). Run once a day after publish-approved.
    Alerts when no blog post went live yesterday or today (Bangkok), with the reason found in today's pack/gate."""
    today = bkk_now().date()
    if today.isoformat() < BLOG_START:
        print("watch: before BLOG_START"); return True
    led = jload(LEDGER, {}) or {}
    lives = sorted((str(v.get("at") or "")[:10]) for v in led.values() if v.get("at"))
    last = lives[-1] if lives else None
    gap = (today - datetime.date.fromisoformat(last)).days if last else 99
    if gap <= 1:
        print(f"watch: ok, last post live {last}"); return True
    why = []
    for dd in sorted({today.isoformat(), (today + datetime.timedelta(days=1)).isoformat()}):
        base = os.path.join(C.WORK, dd, "blog")
        pk = jload(os.path.join(base, "pack.json"), None)
        if pk is None:
            why.append(f"{dd}: no pack (night run did not reach the blog step)"); continue
        if pk.get("mode") != "post":
            why.append(f"{dd}: no question passed the picker ({pk.get('why') or pk.get('mode')})"); continue
        if not os.path.exists(os.path.join(base, "post_th.json")):
            why.append(f"{dd}: question packed, article not written yet"); continue
        g = jload(os.path.join(base, "gate.json"), {}) or {}
        why.append(f"{dd}: " + ("waiting for your approve tap in admin -> Content" if g.get("ok") else "article failed the quality gate"))
    st = jload(STATE, {}) or {}
    msg = (f"Kring blog missed {gap - 1} day(s): last post went live {last or 'never'}. " + " · ".join(why) +
           f" · mirror deployment {str(st.get('deployment_id', ''))[:8]}")
    print("watch: " + msg)
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "notify.py"), "Kring blog missed a day", msg] + (["--urgent"] if urgent else []), check=False)
    return False


def bkk_now():
    return datetime.datetime.now(C.BKK)


def bdir(day, *p):
    d = os.path.join(C.WORK, day, SUB[0], *p)
    os.makedirs(d if not os.path.splitext(d)[1] else os.path.dirname(d), exist_ok=True)
    return d


def jload(p, default=None):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:
        return default


def jsave(p, obj):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    tmp = p + ".tmp"
    json.dump(obj, open(tmp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    os.replace(tmp, p)


def thai_date(d):
    m = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."]
    d = datetime.date.fromisoformat(d)
    return f"{d.day} {m[d.month - 1]} {d.year + 543}"


def en_date(d):
    d = datetime.date.fromisoformat(d)
    return f"{d.day} {d.strftime('%b')} {d.year}"


# ───────────────────────────────────────────── pack ─────────────────────────────────────────────

def usable(body):
    t = re.sub(r"\s+", " ", body or "").strip()
    core = re.sub(r"(5{3,}|ฮ่า+|555+|lol|haha+|[\U0001F000-\U0001FAFF☀-➿️!?.~]+)", "", t, flags=re.I).strip()
    if len(t) < 15 or len(core) < 10:                                  # plan bar: 15+ characters
        return False, "short"
    if re.search(r"เซเว่น|7-?eleven|ไม่รู้|ไม่บอก|ความลับ", t, re.I) and len(core) < 30:
        return False, "joke"
    if re.search(r"https?://|www\.|line\s*id|@\w{3,}|\d{3}[-\s]?\d{3}[-\s]?\d{3,4}|ไลน์\s*:", t, re.I):
        return False, "contact / link"
    if len(set(core.split())) == 1 and len(core) < 20:
        return False, "one word"
    return True, ""


def initial(first_name):
    s = re.sub(r"^[^A-Za-z\u0e01-\u0e2e]+", "", (first_name or "").strip())
    if not s:
        return "K", "K"
    ch = s[0]
    if "฀" <= ch <= "๿":
        return ch, TH_INIT_EN.get(ch, "K")
    return ch.upper(), ch.upper()


def cites(first_name, area):
    th_i, en_i = initial(first_name)
    a = (area or "").strip()
    a_th = "" if a.lower() in ("", "bangkok") else AREA_TH.get(a.lower(), a)
    a_en = "" if a.lower() in ("", "bangkok") else a
    return (f"— {th_i}." + (f", {a_th}" if a_th else "")), (f"— {en_i}." + (f", {a_en}" if a_en else ""))


def places_index():
    rows = C.sql("select coalesce(name_th,'') th, coalesce(name_en,'') en from public.kr8_places where not coalesce(outside_bkk,false)")
    generic = re.compile(r"^(bangkok|krung ?thep|thailand|กรุง|กรุงเทพ.*|ประเทศไทย|ไทย)$", re.I)
    return [r for r in rows if (len(r["th"]) >= 4 or len(r["en"]) >= 4) and not generic.match(r["th"].strip()) and not generic.match(r["en"].strip())]


def place_hits(text, places):
    t = (text or "").lower()
    out = []
    for p in places:
        for n in (p["th"], p["en"]):
            n2 = re.sub(r"\s*\(.*?\)", "", n).strip()
            if len(n2) >= 4 and n2.lower() in t:
                out.append(p["en"] or p["th"])
                break
    return out


def _blogged_qids(day):
    """question ids already blogged (ledger) or already prepared/queued for another day (so a held preview is not reused)."""
    ids = {v.get("question_id") for v in (jload(LEDGER, {}) or {}).values()}
    try:
        for x in os.listdir(C.WORK):
            if re.fullmatch(r"\d{4}-\d{2}-\d{2}", x) and x != day and x >= BLOG_START:   # earlier dry-run folders do not count
                pk = jload(os.path.join(C.WORK, x, "blog", "pack.json"), {}) or {}
                if pk.get("mode") == "post" and (pk.get("question") or {}).get("id"):
                    ids.add(pk["question"]["id"])
    except OSError:
        pass
    return ids


def pick_question(day):
    ask_day = C.prev_day(day)
    done = _blogged_qids(day)
    if day >= TOPIC_START:                                  # blog-topic questions: the day's own question first
        rows = [r for r in C.ask_of_day(ask_day) if r["id"] not in done]
        exact = C.sql(f"select p.id::text from public.kr8_posts p where p.kind='ask' and not p.hidden "
                      f"and (p.created_at at time zone 'Asia/Bangkok')::date = {C.q(ask_day)}::date")
        ids = {r["id"] for r in exact}
        rows = [r for r in rows if r["id"] in ids] or rows
        if rows:
            return ask_day, rows[0]
    # backlog (from 17 Dec): best already-answered past question with no blog post yet = most distinct people answering
    cand = C.sql("select p.id::text, p.body as q, (p.created_at at time zone 'Asia/Bangkok')::date::text as d, "
                 "(select t.text from public.kr8_ask_tr t where t.ref::text=p.id::text and t.target='en' order by t.created_at desc limit 1) as q_en, "
                 "(select count(distinct a.author) from public.kr8_ask_answers a where a.post_id=p.id and not a.hidden and a.parent_id is null) as n "
                 f"from public.kr8_posts p where p.kind='ask' and not p.hidden and (p.created_at at time zone 'Asia/Bangkok')::date < {C.q(ask_day)}::date "
                 "order by n desc, p.created_at desc limit 40")
    pidx = places_index()
    for r in cand:
        if r["id"] in done or DATING.search(r["q"] + " " + (r.get("q_en") or "")):
            continue
        good = [a for a in C.ask_answers(r["id"]) if usable(a["body"])[0]]
        named = {p for a in good for p in place_hits(a["body"] + " " + (a.get("en") or ""), pidx)}
        if len(good) >= MIN_USABLE and len({a["author"] for a in good}) >= MIN_MEMBERS and len(named) >= MIN_IDEAS \
                and len(member_photos(sorted(named), set()) + library_photos(sorted(named))) >= 6:     # needs 6+ pictures for the gate
            return r["d"], r
    return ask_day, None


def member_photos(places, used_ids, limit=8):
    """Member Reel stills of the places named in the answers: every exclusion of common.EXCL + web_reels on + re-check now."""
    out = []
    try:
        web = {r["user_id"] for r in C.sql("select user_id::text from public.kr8_members where coalesce(web_reels,false)")}
    except Exception:
        web = set()
    per = {}
    for c in C.clips(days=180):
        if len(out) >= limit:
            break
        if c["author"] not in web or c["id"] in used_ids or per.get(c["author"], 0) >= 2:
            continue
        blob = " ".join([c.get("place") or "", c.get("place_th") or "", c.get("caption") or ""]).lower()
        hit = next((p for p in places if p and p.lower() in blob), None)
        if not hit or not C.post_ok(c["id"]) or not C.member_ok(c["author"])[0]:
            continue
        f = C.fetch_poster(c)
        if not f:
            continue
        th_i, en_i = initial(c["first_name"])
        per[c["author"]] = per.get(c["author"], 0) + 1
        out.append(dict(id="m-" + c["id"][:8], kind="member", src=f, place=hit, post=c["id"],
                        credit_th=f"ภาพจากรีลของสมาชิกกริ๊ง! {th_i}.", credit_en=f"From a Kring Reel by {en_i}.", self_in_frame=c.get("self_in_frame")))
    return out


def library_photos(places):
    lib = C.PLACES
    credits = ""
    for f in os.listdir(lib) if os.path.isdir(lib) else []:
        if f.startswith("CREDITS"):
            credits += open(os.path.join(lib, f), encoding="utf-8", errors="replace").read()
    out = []
    for p in places:
        slug = re.sub(r"[^a-z0-9]+", "-", (p or "").lower()).strip("-")
        for cand in (slug + ".jpg", slug + ".webp", "tot-" + slug + ".jpg"):
            fp = os.path.join(lib, cand)
            if os.path.exists(fp):
                line = next((l for l in credits.splitlines() if l.startswith(cand + ":")), "")
                cr = line.split(":", 1)[1].strip() if line else ""
                out.append(dict(id="p-" + slug, kind="place", src=fp, place=p, credit_th="ภาพ: " + (cr or "คลังภาพกริ๊ง!"),
                                credit_en="Photo: " + (cr or "Kring library")))
                break
    return out


def past_posts():
    live = jload(os.path.join(REF, "posts.json"), []) or []
    led = jload(LEDGER, {}) or {}
    return live + [dict(slug=v["slug"], th=v.get("title_th", ""), en=v.get("title_en", "")) for v in led.values() if v.get("slug")]


def pack(day, force=False):
    if day < BLOG_START and not force:
        print(f"blog pack: {day} is before {BLOG_START}: skipped (use --force for a dry run)")
        return None
    d = bdir(day)
    ask_day, q = pick_question(day)
    if not q:
        out = dict(day=day, ask_day=ask_day, mode="roundup", why="no Ask BKK question that day")
        jsave(os.path.join(d, "pack.json"), out); print("blog pack: no question -> roundup"); return out
    places = places_index()
    ans = C.ask_answers(q["id"])
    extra = {r["id"]: r for r in C.sql(
        "select a.id::text, m.area, (select count(*) from public.kr8_ask_answers r where r.parent_id=a.id and not r.hidden) replies "
        f"from public.kr8_ask_answers a join public.kr8_members m on m.user_id=a.author where a.post_id={C.q(q['id'])}::uuid")}
    good, bad, private = [], [], {}
    for a in ans:
        ok, why = usable(a["body"])
        if not ok:
            bad.append(why); continue
        cth, cen = cites(a["first_name"], (extra.get(a["id"]) or {}).get("area"))
        good.append(dict(id=a["id"][:8], th=a["body"].strip(), en=(a.get("en") or "").strip(), cite_th=cth, cite_en=cen,
                         backed=a.get("score") or 0, replies=(extra.get(a["id"]) or {}).get("replies", 0),
                         places=place_hits(a["body"] + " " + (a.get("en") or ""), places)))
        private[a["id"][:8]] = dict(first_name=a["first_name"], author=a["author"])
    members = len({private[g["id"]]["author"] for g in good})
    named = sorted({p for g in good for p in g["places"]})
    ideas = len(named) if len(named) >= MIN_IDEAS else len({re.sub(r"\W+", "", g["th"])[:12] for g in good})
    mode = "post" if (len(good) >= MIN_USABLE and members >= MIN_MEMBERS and ideas >= MIN_IDEAS) else "roundup"
    photos = member_photos(named, set()) + library_photos(named)
    imgdir = bdir(day, "img")
    for p in photos:
        dst = os.path.join(imgdir, p["id"] + os.path.splitext(p["src"])[1].lower())
        shutil.copyfile(p["src"], dst)
        p["file"] = os.path.relpath(dst, d).replace("\\", "/")
        p.pop("src", None)
    vote = C.vote_of_day(ask_day)
    vote_words = None
    if vote and (vote["a_n"] or vote["b_n"]):
        w = "a" if vote["a_n"] >= vote["b_n"] else "b"
        ph = C.most_phrase(max(vote["a_n"], vote["b_n"]), vote["a_n"] + vote["b_n"])
        vote_words = dict(q_th=vote["q_th"], q_en=vote["q_en"], winner_th=vote[w + "_th"], winner_en=vote[w + "_en"],
                          how_th=(ph or ("สูสี", "close"))[0], how_en=(ph or ("สูสี", "close"))[1])
    nxt = C.ask_of_day(day)
    posts = past_posts()
    sib = [p for p in posts if any(n.lower() in (p.get("th", "") + p.get("en", "") + p.get("slug", "")).lower() for n in named)][:2] or posts[:2]
    out = dict(day=day, ask_day=ask_day, mode=mode, start=BLOG_START,
               question=dict(id=q["id"], th=q["q"], en=q.get("q_en") or "", url=ask_url(q["id"], q["q"], {"en": q.get("q_en") or ""}, "th"),
                               url_en=ask_url(q["id"], q["q"], {"en": q.get("q_en") or ""}, "en")),
               counts_for_gate_only=dict(usable=len(good), members=members, ideas=ideas, unusable=len(bad)),
               answers=good, places=named, photos=photos, vote=vote_words,
               next_question=dict(th=nxt[0]["q"], en=nxt[0].get("q_en") or "") if nxt else None,
               siblings=sib, past_slugs=[p["slug"] for p in posts],
               why=("" if mode == "post" else f"usable {len(good)} (need {MIN_USABLE}), members {members} (need {MIN_MEMBERS}), ideas {ideas} (need {MIN_IDEAS})"))
    jsave(os.path.join(d, "pack.json"), out)
    jsave(os.path.join(d, "pack_private.json"), private)      # names stay local: used only by the gate's name check
    if mode == "post":
        open(os.path.join(d, "writer_prompt.md"), "w", encoding="utf-8").write(writer_prompt(day, out))
    print(f"blog pack {day}: question of {ask_day} · {len(good)} usable from {members} people · {ideas} places/ideas · "
          f"{len(photos)} photos -> {mode}{' (' + out['why'] + ')' if out['why'] else ''}")
    return out


PROMPT = """# Kring daily blog post · {day} · writer brief (Claude)

Read blog/pack.json in this folder (work/content_machine/{day}/blog/). Write THREE files next to it:
post_th.json, post_en.json, facts.json. Then run: python tools/content_machine/blog.py gate {day} and fix until it says PASS
(one rewrite at most; if the stranger score stays under 8 leave it, the post is held).

## What the post is
A genuinely useful Bangkok article built on one Ask BKK question: "{q_th}" ({q_en}).
About 20% comes from Kring: member answers quoted word for word, member Reel stills, the This or That split as words.
About 80% is your own useful layer: routes, how-to, prices, hours, stations and exits, safety, etiquette, local insight.
Thai version first (900-1,400 words, natural Bangkok Thai). The English version is rewritten for travellers, not translated line by line
(700-1,200 words). 6-10 pictures: member stills first (ids starting m-), then the place library (p-), then at most 3 labelled
AI illustrations (route map, budget card, mood) that are never a photoreal real place or person.

## Template (blog_research.md §5)
1 H1 = the question as people search it + year (2570 for TH from 1 Jan 2027, 2027 for EN) + a people hook. No member counts.
2 lead (1-2 lines). 3 hook: relatable moment + open loop that a later section pays off.
4 ans: "in short" box, exactly 3 bullets (most repeated answers in words, the money/time saver, the one surprise).
5 sections: 5-8, each = H2 starting with the place/idea, one picture (img id from pack.photos, or omit), 1-2 member quotes
  copied EXACTLY from pack.answers[].th (TH) or .en (EN; you may write your own faithful translation and add "(translated from Thai)")
  signed with that answer's cite_th / cite_en unchanged (initials only, e.g. "— อ., สาทร"), then 2-3 short paragraphs of your own
  (why it works, best time, cost, how to get there), then an info strip (3-4 chips: 📍 · 🚇 station + exit · 🕗 hours · 💸 price).
6 card_after = 2 (the app card sits after section 3). 7 sur: "what surprised us" pays off the hook.
8 tips: 3-5 bullets (safety, etiquette, money). 9 faq: 3-4 questions people actually search. 10 cta: tomorrow's Ask BKK
  question ({next_q}) + "answer in Kring, earn Rings, the best answers go in the next article"; cta_small = the true bonus line only:
  {prize}
Optional: route (list of [time, place, how]) for a day-plan topic; bud (list of [item, amount]) + bud_tot + bud_note for money topics.

## Locked rules (the gate checks every one)
- Never ลุ้น, never ปลดล็อก/unlock, never "weekly"/รายสัปดาห์/ต่อสัปดาห์, no member counts anywhere (no "12 คน", "31 people",
  "members"): counts become words ("หลายคน", "คำตอบที่ซ้ำกันมากที่สุด", "most people"). In English avoid the word "member(s)":
  say "people on Kring", "Bangkok locals on Kring".
- Friendship, never dating (no เดท/หาคู่/จีบ/dating). No temple guiding, no "local guide", no one-to-one meet-a-local pitch.
- Prize amounts only the bonus line above. Every other ฿ amount, time, station, exit, fare or opening hour must be in facts.json.
- TH page Thai only (place and brand names may stay in English); EN page English only.
- Member words are never rewritten. Initials only, never first names. No contact details. No food-heavy angle: Kring is about people.
- Use the two sibling posts in pack.siblings as internal links (rel) and link the raw question page (pack.question.url).

## facts.json
{{"places": ["Talat Noi", ...], "facts": [{{"claim": "orange-flag boat fare", "value": "฿18", "source": "https://...",
  "quote": "short text copied from that page that shows the value", "checked": "YYYY-MM-DD"}}, ...]}}
Fetch every source now (checked = today). Use official or major sources. A fact you cannot source: leave it out of the post.

## post_th.json / post_en.json schema
{{"lang": "th"|"en", "slug": "plain-latin-words-max-6", "title_tag": "...", "desc": "<=155 chars", "h1": "...", "lead": "...",
 "hook": "...(may use <strong>)", "ans_t": "สรุปสั้น ๆ"|"IN SHORT", "ans": [3 strings],
 "hero": {{"img": "<photo id>", "alt": "...", "cap": "<credit from pack>"}},
 "route": [[time, place, how], ...] | null, "route_label": "...", "route_note": "...",
 "sections": [{{"tl": "label · 1", "h2": "...", "img": "<photo id>"|null, "alt": "...", "cap": "<credit>",
   "quotes": [["exact words", "<cite>"]], "body": ["para", ...], "info": ["📍 ...", ...]}}],
 "illustrations": [{{"id": "ai-route", "prompt": "flat vector map style ...", "alt": "...", "cap": "ภาพประกอบ AI"|"AI illustration"}}] (0-3),
 "card_after": 2, "kh_line": "...", "kh_btn": "เปิดกริ๊ง! ฟรี"|"Open Kring · free",
 "sur_h2": "...", "sur": "...", "bud_h2": "...", "bud_cols": [..2], "bud": [[item, amount]], "bud_tot": "<the total row's item>", "bud_note": "...",
 "tips_h2": "...", "tips": [...], "faq_h2": "...", "faq": [[q, a]], "cta_h2": "...", "cta_p": "...", "cta_btn": "...", "cta_small": "...",
 "rel": [[href, title], [href, title]], "about": "how this was made (answers from Kring's Ask BKK on <date>, initials only, facts checked
 against the sources, AI helped edit and translate, nobody paid to be in it, ask us to remove your answer in Kring > Me > Help)",
 "bar_t": "...", "bar_go": "...", "read_min": 6}}
The TH and EN files use the same slug. Past slugs (never reuse): {past}
"""


def writer_prompt(day, p):
    past = ", ".join(p["past_slugs"][-40:])
    return PROMPT.format(day=day, q_th=p["question"]["th"], q_en=p["question"]["en"],
                         next_q=(p.get("next_question") or {}).get("th") or "today's question in the app",
                         prize="TH: " + "โบนัสทุกวัน ฿400 แบ่ง 14 อันดับ · อันดับ 1 รับ ฿150 · ปิดรอบ 20:00 น." +
                               " / EN: Daily bonus: ฿400 shared by 14 places · #1 gets ฿150 · closes 8 pm", past=past)


# ───────────────────────────────────────────── gate ─────────────────────────────────────────────

def est_nums(post):
    """Numbers of the labelled budget-estimate table (bud + bud_note say 'about'): allowed again elsewhere in the same post."""
    return set(n for r in post.get("bud") or [] for n in nums_of(r[1]))


def article(post):
    """The article itself (what the 900-1,400 word target counts): hook, in-short box, sections, surprise, tips, FAQ."""
    out = [post.get("hook") or "", post.get("sur") or ""] + (post.get("ans") or []) + (post.get("tips") or [])
    out += [" ".join(f) for f in post.get("faq") or []]
    for s in post.get("sections") or []:
        out += [s.get("h2", "")] + (s.get("body") or []) + [q[0] for q in s.get("quotes") or []]
    return "\n".join(re.sub(r"<[^>]+>", "", x) for x in out)


def visible(post, quotes=True, route=True):
    """All reader-visible text of one post (html tags stripped). quotes=False drops member quotes; route=False drops the
    example timeline (its times are a suggested plan, labelled as such, not facts)."""
    out = []
    for k in ("title_tag", "desc", "h1", "lead", "hook", "ans_t", "route_label", "route_note", "kh_line", "kh_btn", "sur_h2", "sur", "bud_h2",
              "bud_note", "tips_h2", "faq_h2", "cta_h2", "cta_p", "cta_btn", "cta_small", "about", "bar_t", "bar_go"):
        out.append(post.get(k) or "")
    out += post.get("ans") or []
    out += [" ".join(r[1:] if not route else r) for r in post.get("route") or []]
    out += [" ".join(r) for r in post.get("bud") or []] + list(post.get("bud_cols") or [])
    out += post.get("tips") or []
    out += [" ".join(f) for f in post.get("faq") or []]
    h = post.get("hero") or {}
    out += [h.get("alt", ""), h.get("cap", "")]
    for s in post.get("sections") or []:
        out += [s.get("tl", ""), s.get("h2", ""), s.get("alt", ""), s.get("cap", "")] + (s.get("body") or []) + (s.get("info") or [])
        if quotes:
            out += [q[0] for q in s.get("quotes") or []]
        out += [q[1] for q in s.get("quotes") or []]
    for il in post.get("illustrations") or []:
        out += [il.get("alt", ""), il.get("cap", "")]
    return "\n".join(re.sub(r"<[^>]+>", "", x or "") for x in out)


def words(text, lang):
    if lang == "en":
        return len(re.findall(r"[A-Za-z0-9'’-]+", text))
    try:
        from pythainlp import word_tokenize
        return len([w for w in word_tokenize(text, keep_whitespace=False) if re.search(r"\w", w)])
    except Exception:
        th = len(re.findall(r"[฀-๿]", text))
        return int(th / 4.3) + len(re.findall(r"[A-Za-z0-9]+", text))


NUM_RX = re.compile(r"฿\s*[\d,.]+(?:\s*[–-]\s*[\d,.]+)?|[\d,.]+(?:\s*[–-]\s*[\d,.]+)?\s*(?:บาท|baht|THB)|\b\d{1,2}[:.]\d{2}\b(?:\s*[–-]\s*\d{1,2}[:.]\d{2})?|"
                    r"(?:exit|ทางออก)\s*\d+|\b[NCSWE]\d{1,2}\b", re.I)


def nums_of(text):
    return re.findall(r"\d+(?:[.,]\d+)?", text)


def fetch_text(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; KringBot/1.0; +https://kringapp.com)"})
    raw = urllib.request.urlopen(req, timeout=30).read().decode("utf-8", "replace")
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", raw, flags=re.S))))


def fact_check(day, posts, facts, add, refetch=True):
    F = facts.get("facts") or []
    today = datetime.date.fromisoformat(day)
    for f in F:
        try:
            age = (today - datetime.date.fromisoformat(f.get("checked", "1900-01-01"))).days
        except Exception:
            age = 999
        if age > FACT_DAYS and refetch and f.get("source"):
            try:
                txt = fetch_text(f["source"])
                key = f.get("quote") or f.get("value") or ""
                ok = all(n in txt for n in nums_of(key)) and (not f.get("quote") or f["quote"][:40] in txt or all(n in txt for n in nums_of(f["quote"])))
                if ok:
                    f["checked"], age = bkk_now().date().isoformat(), 0
                f["refetch"] = "confirmed" if ok else "NOT FOUND on page"
            except Exception as e:
                f["refetch"] = f"fetch failed: {str(e)[:60]}"
        f["age_days"] = age
    stale = [f["claim"] for f in F if f.get("age_days", 999) > FACT_DAYS or str(f.get("refetch", "")).startswith(("NOT", "fetch"))]
    add("facts: every source checked within 30 days (older ones re-fetched)", not stale, "; ".join(stale)[:200])
    nosrc = [f.get("claim", "?") for f in F if not str(f.get("source", "")).startswith("http")]
    add("facts: every fact has a source URL", not nosrc, "; ".join(nosrc)[:200])
    backed = set()
    for f in F:
        backed |= set(nums_of(f.get("value", ""))) | set(nums_of(f.get("claim", "")))
    allowed = backed | {"400", "150", "14", "20", "8", "2569", "2570", "2026", "2027"}
    for lang, post in posts.items():
        q = post.get("_question", "")
        allowed_l = allowed | set(nums_of(q)) | est_nums(post)
        text = visible(post, quotes=False, route=False)
        text = re.sub(r"\b(19|20)\d{2}\b|\b25[67]\d\b", " ", text)                       # years
        loose = []
        for m in NUM_RX.finditer(text):
            n = [x for x in nums_of(m.group(0)) if x not in allowed_l]
            if n:
                loose.append(m.group(0).strip())
        add(f"facts ({lang}): every price, time, fare, exit and pier code is in facts.json", not loose, ", ".join(sorted(set(loose)))[:220])
    return F


def judge_rules(posts, pack_, facts, add):
    import judge as J
    places = facts.get("places") or []
    for lang, post in posts.items():
        blob = visible(post, quotes=False)
        unit = " บาท" if lang == "th" else " baht"
        okn = set(nums_of(pack_["question"]["th"])) | est_nums(post)
        for f in facts.get("facts") or []:                      # fact-backed prices and table estimates are not prize amounts
            okn |= set(nums_of(f.get("value", ""))) | set(nums_of(f.get("claim", "")))
        for n in sorted(okn, key=len, reverse=True):
            blob = re.sub(r"฿\s*" + re.escape(n) + r"(?!\d|,\d)", n + unit, blob)
        if lang == "en":                                          # ฿ is a Thai-block character: count it as English money
            blob = re.sub(r"฿\s*(\d[\d,]*\d|\d)", lambda m: ("฿" if m.group(1).replace(",", "") not in ("400", "150") else "THB ") + m.group(1), blob)
        blob = re.sub(r"(?i)week(end|day)s?", "", blob)        # 'weekend' is not 'weekly prize' wording
        names = places + [a["cite_en"] for a in pack_["answers"]] + [ph.get("credit_th", "") for ph in pack_.get("photos", [])] + ["Ask BKK", "Rings", "Reel", "Reels", "Kring", "LINE", "Google",
                                                                   "Bangkok", "AI", "TCDC", "IG", "Instagram", "TikTok", "BTS", "MRT", "ARL", "SRT", "Grab", "Bolt", "Airport Rail Link"]
        J.text_rules([blob], names, add, f"{lang} page", lang)
        quotes_txt = " ".join(q[0] for s in post.get("sections") or [] for q in s.get("quotes") or [])
        for rx, label in J.BANNED:
            if label.startswith(("member count", "word")):
                m = re.search(rx, quotes_txt, re.I)
                add(f"{lang} quotes: no {label}", not m, m.group(0) if m else "")
        m = DATING.search(visible(post))
        add(f"{lang}: friendship wording, never dating", not m, m.group(0) if m else "")


def quote_checks(posts, pack_, private, add):
    by_th = [a["th"] for a in pack_["answers"]]
    by_en = [a["en"] for a in pack_["answers"]]
    cites_ok = {a["cite_th"] for a in pack_["answers"]} | {a["cite_en"] for a in pack_["answers"]}
    names = [v["first_name"] for v in private.values() if v.get("first_name") and len(v["first_name"]) >= 2]
    for lang, post in posts.items():
        bad, badc, qn = [], [], 0
        for s in post.get("sections") or []:
            for q in s.get("quotes") or []:
                qn += 1
                txt = q[0].strip().strip("“”\"")
                pieces = [p.strip() for p in re.split(r"…|\.\.\.", txt) if p.strip()]
                pool = by_th if lang == "th" else by_en + by_th
                if not (lang == "en" and "translated" in q[1].lower()) and not all(any(p in a for a in pool) for p in pieces):
                    bad.append(txt[:30])
                base = re.split(r"\s+·\s+|\s+\(", q[1])[0].strip()
                if base not in cites_ok:
                    badc.append(q[1][:30])
        add(f"{lang}: member quotes copied word for word from the answers", not bad, "; ".join(bad))
        add(f"{lang}: quotes signed with initials only (cite from the pack)", not badc, "; ".join(badc))
        add(f"{lang}: 1+ member quotes used", qn >= 3, f"{qn} quotes")
        hit = [n for n in names if re.search(r"(?<![\w฀-๿])" + re.escape(n) + r"(?![\w฀-๿])", visible(post))]
        add(f"{lang}: no member first names anywhere", not hit, f"{len(hit)} name(s) found")


def share_check(post, lang, add):
    allt = visible(post)
    member = " ".join(q[0] for s in post.get("sections") or [] for q in s.get("quotes") or []) + " " + " ".join(post.get("ans") or [])
    share = len(member) / max(1, len(allt))
    add(f"{lang}: about 20% Kring content, 80% useful article (quotes + in-short box = {share:.0%})", 0.08 <= share <= 0.40, f"{share:.0%}")


def picture_checks(post, pack_, lang, add):
    ids = {p["id"]: p for p in pack_["photos"]}
    ill = {i["id"]: i for i in post.get("illustrations") or []}
    used = ([post.get("hero", {}).get("img")] + [s.get("img") for s in post.get("sections") or []])
    used = [u for u in used if u]
    unknown = [u for u in used if u not in ids and u not in ill]
    add(f"{lang}: every picture is a pack photo or a declared illustration", not unknown, ", ".join(unknown))
    n = len(set(used)) + (1 if post.get("route") else 0)
    add(f"{lang}: 6-10 pictures", 6 <= n <= 10, f"{n}")
    members = [p for p in pack_["photos"] if p["kind"] == "member"]
    first = used[0] if used else None
    add(f"{lang}: member stills first (hero is a member still when one exists)", not members or (first in ids and ids[first]["kind"] == "member"), str(first))
    add(f"{lang}: at most 3 AI illustrations, each captioned as AI", len(ill) <= 3 and all(re.search(r"AI", i.get("cap", "")) for i in ill.values()),
        f"{len(ill)}")
    noalt = [u for u in used if not (post.get("hero", {}).get("alt") if u == post.get("hero", {}).get("img") else
                                     next((s.get("alt") for s in post["sections"] if s.get("img") == u), ill.get(u, {}).get("alt")))]
    add(f"{lang}: alt text on every picture", not noalt, ", ".join(noalt))


STRANGER = """You are {who}. You found this article in Google while searching "{search}". You have never heard of Kring.
Judge only the article below (member quotes were removed for privacy and show as [quote]).
- useful: does it actually answer the search with specific, correct-looking, practical detail?
- read: would you read to the end?
- trust: does it read like real local knowledge, not AI filler or an ad?
- act: would you save it, share it or open the app it mentions?
Give each 1-10 plus an overall score 1-10 (8 = genuinely good). Be strict. Reply JSON: useful, read, trust, act, score, why, fix.

{body}"""
VIEWERS = [("a 24-year-old Thai woman who works in Bangkok (you read the English version but think like a local)", "en"),
           ("a first-time traveller to Bangkok from Europe", "en")]


def stranger_scores(post_en, pack_, add):
    body = []
    for k in ("h1", "lead", "hook"):
        body.append(re.sub(r"<[^>]+>", "", post_en.get(k) or ""))
    body.append("In short: " + " / ".join(re.sub(r"<[^>]+>", "", a) for a in post_en.get("ans") or []))
    for s in post_en.get("sections") or []:
        body.append("## " + s.get("h2", ""))
        body += ["[quote]" for _ in s.get("quotes") or []]
        body += [re.sub(r"<[^>]+>", "", b) for b in s.get("body") or []] + [" · ".join(s.get("info") or [])]
    body += [post_en.get("sur", ""), "Tips: " + " / ".join(post_en.get("tips") or []),
             "FAQ: " + " / ".join(q + " " + a for q, a in post_en.get("faq") or [])]
    text = "\n".join(body)
    for a in pack_["answers"]:                       # belt and braces: no member words or initials leave the laptop
        for t in (a["th"], a["en"]):
            if t and len(t) > 12:
                text = text.replace(t, "[quote]")
        text = text.replace(a["cite_en"], "").replace(a["cite_th"], "")
    res = []
    try:
        import gemini as G
        for who, _ in VIEWERS:
            j = G.ask_json(STRANGER.format(who=who, search=pack_["question"]["en"] or post_en.get("h1"), body=text[:14000]), (),
                           {"type": "object", "properties": {k: {"type": "integer"} for k in ("useful", "read", "trust", "act", "score")} |
                            {"why": {"type": "string"}, "fix": {"type": "string"}}, "required": ["score"]})
            res.append(dict(who=who[:40], score=int(j.get("score") or 0), why=j.get("why", ""), fix=j.get("fix", "")))
    except Exception as e:
        add("stranger score >= 8 from both viewpoints (Gemini free)", False, f"unscored: {str(e)[:120]}")
        return res
    low = min(r["score"] for r in res) if res else 0
    add("stranger score >= 8 from both viewpoints (Gemini free)", low >= PASS, " | ".join(f"{r['score']}: {r['fix'][:80]}" for r in res))
    return res


def thai_polish(post_th, pack_):
    """Natural-Thai pass (local Typhoon). Member quotes and cites are locked; only Kring's own lines are polished."""
    try:
        import thai_pass as T
    except Exception as e:
        return post_th, f"thai_pass unavailable: {e}"
    locked = [a["th"] for a in pack_["answers"]]
    names = (jload(os.path.join(bdir(pack_["day"]), "facts.json"), {}) or {}).get("places", [])
    out = json.loads(json.dumps(post_th))
    n = 0
    for k in ("lead", "hook", "sur", "cta_p", "about"):
        if out.get(k) and "<" not in out[k]:
            new = T.polish(out[k], "blog", names, locked); n += new != out[k]; out[k] = new
    for s in out.get("sections") or []:
        s["body"] = [T.polish(b, "blog", names, locked) if "<" not in b else b for b in s.get("body") or []]
    out["tips"] = [T.polish(t, "blog", names, locked) for t in out.get("tips") or []]
    down = getattr(T, "_DOWN", [False])[0]
    return out, ("Typhoon not running: Thai left as written" if down else f"Typhoon pass ran ({len(T.LOG)} lines looked at)")


def gate(day, refetch=True, score=True):
    d = bdir(day)
    pk = jload(os.path.join(d, "pack.json"))
    if not pk or pk.get("mode") not in ("post", "roundup-post"):
        print("blog gate: no post today (roundup day or no pack)"); return False
    posts = {l: jload(os.path.join(d, f"post_{l}.json")) for l in ("th", "en")}
    facts = jload(os.path.join(d, "facts.json"), {}) or {}
    R = []

    def add(name, ok, detail=""):
        R.append(dict(check=name, ok=bool(ok), detail=str(detail)))
    add("writer files present (post_th.json, post_en.json, facts.json)", all(posts.values()) and bool(facts), "")
    cnt = pk.get("counts_for_gate_only") or {}
    if pk.get("mode") == "post":
        add("enough answers (8+ usable, 5+ people, 4+ places or ideas)", cnt.get("usable", 0) >= MIN_USABLE and cnt.get("members", 0) >= MIN_MEMBERS
            and cnt.get("ideas", 0) >= MIN_IDEAS, str(cnt))
    if not all(posts.values()):
        jsave(os.path.join(d, "gate.json"), dict(day=day, ok=False, checks=R)); print("blog gate: FAIL (writer files missing)"); return False
    private = jload(os.path.join(d, "pack_private.json"), {}) or {}
    for l, p in posts.items():
        p["_question"] = pk["question"]["th"] + " " + pk["question"]["en"]
        add(f"{l}: lang + same slug, slug unused", p.get("lang") == l and p.get("slug") == posts["th"].get("slug") and
            p.get("slug") not in pk.get("past_slugs", []) and re.fullmatch(r"[a-z0-9-]{6,70}", p.get("slug") or ""), p.get("slug"))
        n = words(article(p), l)
        lo, hi = WORDS if l == "th" else (700, 1400)
        add(f"{l}: length {lo}-{hi} words", lo <= n <= hi, f"{n} words")
        add(f"{l}: 5-8 sections, 3 in-short bullets, 3+ FAQ", 5 <= len(p.get("sections") or []) <= 8 and len(p.get("ans") or []) == 3 and
            len(p.get("faq") or []) >= 3, f"{len(p.get('sections') or [])} sections")
        add(f"{l}: links two sibling posts + the question page", len(p.get("rel") or []) >= 2, "")
        share_check(p, l, add)
        picture_checks(p, pk, l, add)
    if posts["th"].get("slug") and posts["th"]["slug"] in pk.get("past_slugs", []):
        pass
    polished, note = thai_polish(posts["th"], pk)
    add("Thai naturalness pass (Typhoon, quotes locked)", True, note)
    posts["th"] = polished
    facts["facts"] = fact_check(day, posts, facts, add, refetch)
    judge_rules(posts, pk, facts, add)
    quote_checks(posts, pk, private, add)
    scores = stranger_scores(posts["en"], pk, add) if score else []
    if not score:
        add("stranger score >= 8 from both viewpoints (Gemini free)", False, "not run (--no-score)")
    ok = all(r["ok"] for r in R)
    for l, p in posts.items():
        p.pop("_question", None)
    jsave(os.path.join(d, "post_th_final.json"), posts["th"])
    jsave(os.path.join(d, "post_en_final.json"), posts["en"])
    jsave(os.path.join(d, "facts.json"), facts)
    jsave(os.path.join(d, "gate.json"), dict(day=day, ok=ok, scores=scores, checks=R, at=bkk_now().isoformat(timespec="seconds")))
    print(f"blog gate {day}: {'PASS' if ok else 'HOLD'} · {sum(r['ok'] for r in R)}/{len(R)} checks")
    for r in R:
        if not r["ok"]:
            print(f"  x {r['check']}: {r['detail'][:160]}")
    return ok


# ───────────────────────────────────────────── render ─────────────────────────────────────────────

def to_webp(src, dst, max_w=1080):
    from PIL import Image, ImageOps
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    if im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    im.save(dst, "WEBP", quality=80, method=6)
    return im.size


def og_image(src, dst):
    from PIL import Image, ImageOps
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    W, H = 1200, 630
    s = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x, y = (im.width - W) // 2, max(0, (im.height - H) // 3)
    im.crop((x, y, x + W, y + H)).save(dst, "JPEG", quality=84)


def illustrations(day, post):
    """FLUX (free Cloudflare quota, max 3) for declared illustrations; a plain SVG card when the quota is used up."""
    d = bdir(day, "img")
    out = {}
    for il in (post.get("illustrations") or [])[:3]:
        f = os.path.join(d, il["id"] + ".jpg")
        if not os.path.exists(f):
            try:
                import cf_image
                cf_image.make(il["prompt"] + ". Flat illustration, not a photo, no real people, no text.", f)
            except BaseException as e:
                print(f"  illustration {il['id']}: FLUX unavailable ({str(e)[:60]}), SVG card used")
                f = None
        out[il["id"]] = f
    return out


def route_svg(stops, label):
    h = 56 * len(stops) + 20
    o = [f'<svg viewBox="0 0 340 {h}" role="img" aria-label="{E(label)}">',
         f'<line x1="34" y1="26" x2="34" y2="{h - 30}" stroke="url(#g)" stroke-width="4" stroke-linecap="round"/>',
         f'<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="{h}"><stop offset="0" stop-color="#5B8CFF"/><stop offset="1" stop-color="#FF4FD8"/></linearGradient></defs>']
    for i, (t, name, how) in enumerate(stops):
        y = 26 + i * 56
        o.append(f'<circle cx="34" cy="{y}" r="9" fill="#07060c" stroke="#fff" stroke-width="3"/>')
        o.append(f'<text x="56" y="{y - 4}" fill="#ff8be6" font-size="11.5" font-weight="700" font-family="Plus Jakarta Sans,Noto Sans Thai,sans-serif">{E(t)}</text>')
        o.append(f'<text x="56" y="{y + 13}" fill="#fff" font-size="15" font-weight="700" font-family="Plus Jakarta Sans,Noto Sans Thai,sans-serif">{E(name)}</text>')
        if how:
            o.append(f'<text x="56" y="{y + 30}" fill="rgba(255,255,255,.62)" font-size="12" font-family="Plus Jakarta Sans,Noto Sans Thai,sans-serif">{E(how)}</text>')
    return "".join(o) + "</svg>"


def svg_card(title):
    return (f'<div class="route"><svg viewBox="0 0 340 120" role="img" aria-label="{E(title)}"><rect width="340" height="120" rx="16" fill="#0f0d1c"/>'
            f'<text x="20" y="66" fill="#fff" font-size="17" font-weight="700" font-family="Plus Jakarta Sans,Noto Sans Thai,sans-serif">{E(title[:40])}</text></svg></div>')


EXTRA_CSS = """<style>
.ans{margin:18px 0 6px;padding:16px 18px;border-radius:18px;background:rgba(91,140,255,.10);border:1px solid rgba(91,140,255,.35)}
.ans b.t{display:block;font:800 13px/1.4 Unbounded,"Noto Sans Thai",sans-serif;letter-spacing:.06em;color:#9fb6ff;margin-bottom:6px}
.ans ul{margin-top:4px}
figure{margin:14px -20px 6px}figure img{display:block;width:100%;height:auto;max-height:480px;object-fit:cover}
figcaption{padding:8px 20px 0;font-size:12.5px;color:rgba(255,255,255,.6)}
@media(min-width:800px){figure{margin:14px 0 6px}figure img{border-radius:18px}figcaption{padding:8px 2px 0}}
.q{margin:14px 0;padding:14px 16px 12px;border-left:3px solid #ff4fd8;background:rgba(255,79,216,.07);border-radius:0 14px 14px 0}
.q p{color:#fff;font-size:16.5px}.q cite{display:block;margin-top:6px;font-style:normal;font-size:13px;color:rgba(255,255,255,.62)}
.info{margin-top:12px;display:flex;flex-wrap:wrap;gap:6px}.info span{font-size:13px;padding:6px 10px;border-radius:99px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:rgba(255,255,255,.85)}
.tl{font:800 12px/1 Unbounded,"Noto Sans Thai",sans-serif;letter-spacing:.08em;color:#ff8be6;display:block;margin-bottom:8px}
.route{margin:14px 0 4px;border-radius:18px;background:#0f0d1c;border:1px solid rgba(255,255,255,.1);padding:10px 6px 4px}
.route svg{display:block;width:100%;height:auto}.route p{font-size:12.5px;color:rgba(255,255,255,.6);padding:4px 12px 8px}
td.n{white-space:nowrap;text-align:right}tr.tot td{font-weight:700;color:#fff}
.sur{font-size:17px}
</style>"""
UI = {"th": dict(home="/", blog="/blog/", bc_home="หน้าแรก", bc_blog="บล็อก", other_label="EN", by="โดยทีมกริ๊ง!", from_="จากคำตอบ Ask BKK",
                 read="อ่าน {n} นาที", fresh="✓ ตรวจราคา เวลา และการเดินทางในบทความนี้เมื่อ {d}", rel_h2="อ่านต่อ", src_h2="แหล่งข้อมูล",
                 src_note="เวลาเปิดและราคาอาจเปลี่ยน ตรวจสอบกับช่องทางทางการก่อนไปทุกครั้ง", about_h2="บทความนี้ทำอย่างไร",
                 raw="ดูคำถามและคำตอบทั้งหมดใน Ask BKK", other="Read this in English", kh_alt="รีลจากสมาชิกกริ๊ง!", close="ปิด", app="แอปกริ๊ง!",
                 footer='<a href="/">หน้าแรก</a><a href="/blog/">บล็อก</a><a href="/about">เกี่ยวกับเรา</a><a href="/safety">ความปลอดภัย</a><a href="/terms">ข้อกำหนด</a><a href="/privacy">ความเป็นส่วนตัว</a>'
                        '<a class="kr-play" href="https://play.google.com/store/apps/details?id=com.kringapp.app" rel="noopener" style="display:inline-block;line-height:0;padding:0"><img src="/assets/play/badge-th.png" alt="ดาวน์โหลดที่ Google Play" width="135" height="40" loading="lazy" decoding="async" style="width:135px;height:40px;display:block"></a>'),
      "en": dict(home="/en/", blog="/en/blog/", bc_home="Home", bc_blog="Blog", other_label="ไทย", by="By the Kring team", from_="From Ask BKK answers",
                 read="{n} min read", fresh="✓ Prices, times and directions on this page checked {d}", rel_h2="Read next", src_h2="Sources",
                 src_note="Opening hours and prices can change. Check the official channels before you go.", about_h2="How we made this",
                 raw="See the full question and every answer on Ask BKK", other="อ่านฉบับภาษาไทย", kh_alt="A Kring Reel", close="Close", app="Kring app",
                 footer='<a href="/en/">Home</a><a href="/en/blog/">Blog</a><a href="/about">About</a><a href="/safety">Safety</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a>'
                        '<a class="kr-play" href="https://play.google.com/store/apps/details?id=com.kringapp.app" rel="noopener" style="display:inline-block;line-height:0;padding:0"><img src="/assets/play/badge-en.png" alt="Get it on Google Play" width="134" height="40" loading="lazy" decoding="async" style="width:134px;height:40px;display:block"></a>')}


def kh_card(line, btn, ref, alt):
    imgs = "".join(f'<span><img src="/assets/hook/{t}.webp" alt="{E(alt)}" width="216" height="384" loading="lazy" decoding="async"></span>'
                   for t in ("t-qty5hb6", "t-8rz5y6g", "t-d5pzf8b", "t-qbcwa3t"))
    return (f'<aside class="kh-card" aria-label="Kring app"><a class="kh-in" href="https://kringapp.com/app/?ref=seo_{ref}"><div class="kh-row">{imgs}</div>'
            f'<p class="kh-line">{E(line)}</p><span class="kh-btn"><i class="kh-rk" aria-hidden="true"><i></i><i></i></i>{E(btn)}</span></a></aside>')


def build_html(day, p, other, pk, imgmap, slug, ill_files):
    L = p["lang"]; U = UI[L]
    path = ("" if L == "th" else "en/") + f"blog/{slug}/"
    other_path = ("en/" if L == "th" else "") + f"blog/{slug}/"
    ref = slug if L == "th" else "en-" + slug
    date_s = thai_date(day) if L == "th" else en_date(day)
    css = open(os.path.join(REF, "live_css.html"), encoding="utf-8").read().replace("url(fonts/", "url(/fonts/")
    js = open(os.path.join(REF, "live_js.html"), encoding="utf-8").read()
    srcs = [(f["source"], f.get("title") or f["claim"]) for f in (jload(os.path.join(bdir(day), "facts.json"), {}) or {}).get("facts", [])]
    seen, src = set(), []
    for u, t in srcs:
        if u not in seen:
            seen.add(u); src.append((u, t))
    hero = p.get("hero") or {}
    himg = imgmap.get(hero.get("img"))
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Kring", "item": "https://kringapp.com" + U["home"]},
            {"@type": "ListItem", "position": 2, "name": U["bc_blog"], "item": "https://kringapp.com" + U["blog"]},
            {"@type": "ListItem", "position": 3, "name": p["h1"], "item": f"https://kringapp.com/{path}"}]},
        {"@type": "BlogPosting", "inLanguage": L, "headline": p["h1"][:110], "description": p["desc"], "datePublished": day, "dateModified": day,
         "image": [f"https://kringapp.com/assets/blog/{slug}/og.jpg"] + ([f"https://kringapp.com/assets/blog/{slug}/{himg[0]}"] if himg else []),
         "author": {"@type": "Organization", "name": "Kring", "url": "https://kringapp.com/about"},
         "publisher": {"@type": "Organization", "name": "Kring", "url": "https://kringapp.com/", "logo": {"@type": "ImageObject", "url": "https://kringapp.com/icon-512.png"}},
         "about": {"@type": "Question", "name": pk["question"]["th" if L == "th" else "en"] or pk["question"]["th"], "url": _q_url(pk["question"], L)},
         "mainEntityOfPage": f"https://kringapp.com/{path}"},
        {"@type": "FAQPage", "inLanguage": L, "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": re.sub(r"<[^>]+>", "", a)}}
                                                             for q, a in p.get("faq") or []]}]}
    meta = f'<a href="/about">{U["by"]}</a> · {U["from_"]} · {date_s} · {U["read"].format(n=p.get("read_min") or 6)}'

    def fig(img_id, alt, cap, lazy=True):
        if img_id in imgmap:
            fn, (w, h) = imgmap[img_id]
            return (f'<figure><img src="/assets/blog/{slug}/{fn}" alt="{E(alt)}" width="{w}" height="{h}"'
                    f'{LAZY if lazy else ""} decoding="async"/><figcaption>{cap}</figcaption></figure>')
        if img_id in ill_files and not ill_files[img_id]:
            return svg_card(alt) + f'<p class="note">{cap}</p>'
        return ""
    parts = [f'''<!doctype html>
<html lang="{L}"><head>
<meta charset="utf-8"/><meta content="width=device-width,initial-scale=1,viewport-fit=cover" name="viewport"/>
<title>{E(p["title_tag"])}</title>
<meta content="{E(p["desc"])}" name="description"/>
<link href="https://kringapp.com/{path}" rel="canonical"/>
<link href="https://kringapp.com/blog/{slug}/" hreflang="th" rel="alternate"/>
<link href="https://kringapp.com/en/blog/{slug}/" hreflang="en" rel="alternate"/>
<link href="https://kringapp.com/blog/{slug}/" hreflang="x-default" rel="alternate"/>
<meta content="#07060c" name="theme-color"/><meta content="dark" name="color-scheme"/><meta content="Kring" name="author"/>
<meta content="article" property="og:type"/><meta content="Kring" property="og:site_name"/><meta content="{E(p["title_tag"])}" property="og:title"/><meta content="{E(p["desc"])}" property="og:description"/>
<meta content="https://kringapp.com/assets/blog/{slug}/og.jpg" property="og:image"/><meta content="summary_large_image" name="twitter:card"/>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
{css}
{EXTRA_CSS}
</head><body>
<div class="top"><a class="logo" href="{U["home"]}">กริ๊ง<i>!</i></a><a class="lg" href="/{other_path}" hreflang="{other["lang"]}">{U["other_label"]}</a></div>
<header class="hero">{f'<img alt="{E(hero.get("alt", ""))}" fetchpriority="high" height="{himg[1][1]}" src="/assets/blog/{slug}/{himg[0]}" width="{himg[1][0]}"/>' if himg else ""}<div class="in"><p class="bc"><a href="{U["home"]}">{U["bc_home"]}</a> › <a href="{U["blog"]}">{U["bc_blog"]}</a></p><h1>{E(p["h1"])}</h1><p class="lead">{p["lead"]}</p><p class="meta">{meta}</p></div></header>
<main>
<p class="fresh">{U["fresh"].format(d=date_s)}</p>
<article>
<section style="border-top:0"><p>{p["hook"]}</p>
<div class="ans"><b class="t">{E(p.get("ans_t") or "")}</b><ul>{"".join(f"<li>{x}</li>" for x in p["ans"])}</ul></div>
{f'<div class="route">{route_svg(p["route"], p.get("route_label", ""))}<p>{p.get("route_note", "")}</p></div>' if p.get("route") else ""}
</section>''']
    for i, s in enumerate(p["sections"]):
        tl = f'<span class="tl">{E(s["tl"])}</span>' if s.get("tl") else ""
        q = [f'<section>{tl}<h2>{E(s["h2"])}</h2>']
        if s.get("img"):
            q.append(fig(s["img"], s.get("alt", ""), s.get("cap", "")))
        for qq in s.get("quotes") or []:
            q.append(f'<blockquote class="q"><p>“{E(qq[0])}”</p><cite>{E(qq[1])}</cite></blockquote>')
        q += [f"<p>{b}</p>" for b in s.get("body") or []]
        if s.get("info"):
            q.append('<div class="info">' + "".join(f"<span>{E(x)}</span>" for x in s["info"]) + "</div>")
        if i == p.get("card_after", 2):
            q.append(kh_card(p.get("kh_line", ""), p.get("kh_btn", ""), ref, U["kh_alt"]))
        q.append("</section>")
        parts.append("".join(q))
    if p.get("bud"):
        rows = "".join(f'<tr{" class=tot" if r[0] == p.get("bud_tot") else ""}><td>{E(r[0])}</td><td class="n">{E(r[1])}</td></tr>' for r in p["bud"])
        cols = p.get("bud_cols") or ["", ""]
        parts.append(f'<section><h2>{E(p.get("bud_h2", ""))}</h2><div class="tw"><table><thead><tr><th>{E(cols[0])}</th><th>{E(cols[1])}</th></tr></thead>'
                     f'<tbody>{rows}</tbody></table></div><p class="note">{p.get("bud_note", "")}</p></section>')
    parts.append(f'''<section><h2>{E(p.get("sur_h2", ""))}</h2><p class="sur">{p.get("sur", "")}</p></section>
<section><h2>{E(p.get("tips_h2", ""))}</h2><ul>{"".join(f"<li>{x}</li>" for x in p.get("tips") or [])}</ul></section>
<section><h2>{E(p.get("faq_h2", ""))}</h2>{"".join(f"<details><summary>{E(q)}</summary><p>{a}</p></details>" for q, a in p.get("faq") or [])}</section>
</article>
<div class="kr"><h2>{p.get("cta_h2", "")}</h2><p>{p.get("cta_p", "")}</p><a class="btn" href="https://kringapp.com/app/?ref=seo_{ref}">{E(p.get("cta_btn", ""))}</a><small>{E(p.get("cta_small", ""))}</small></div>
<p class="note"><a href="{_q_url(pk["question"], L)}">{U["raw"]}</a> · <a href="/{other_path}" hreflang="{other["lang"]}">{U["other"]}</a></p>
<section><h2>{U["rel_h2"]}</h2><ul class="rel">{"".join(f'<li><a href="{h}">{E(t)}<small>{U["bc_blog"]}</small></a></li>' for h, t in p.get("rel") or [])}</ul></section>
<section class="src"><h2>{U["src_h2"]}</h2><ol>{"".join(f'<li><a href="{E(h)}" rel="noopener nofollow">{E(t)}</a></li>' for h, t in src)}</ol><p class="note">{U["src_note"]}</p></section>
<aside class="about"><h2 style="font-size:16px">{U["about_h2"]}</h2><p>{p.get("about", "")}</p></aside>
</main>
<footer>{U["footer"]}</footer>
<div class="kh-bar" id="kh-bar" role="complementary" aria-label="{U["app"]}"><span class="kh-av" aria-hidden="true">{"".join(f'<img src="/assets/hook/{a}.webp" alt="" width="96" height="96" loading="lazy" decoding="async">' for a in ("a-8rz5y6g", "a-qbcwa3t", "a-qty5hb6"))}</span><span class="kh-bt">{E(p.get("bar_t", ""))}</span><a class="kh-go" href="https://kringapp.com/app/?ref=seo_{ref}">{E(p.get("bar_go", ""))}</a><button class="kh-x" type="button" aria-label="{U["close"]}">×</button></div>
{js}
</body></html>''')
    return "\n".join(parts)


def render(day, shots=True):
    d = bdir(day)
    pk = jload(os.path.join(d, "pack.json"))
    th = jload(os.path.join(d, "post_th_final.json")) or jload(os.path.join(d, "post_th.json"))
    en = jload(os.path.join(d, "post_en_final.json")) or jload(os.path.join(d, "post_en.json"))
    if not (pk and th and en):
        print("blog render: nothing to render"); return None
    slug = th["slug"]
    site = os.path.join(d, "site")
    shutil.rmtree(site, ignore_errors=True)
    adir = os.path.join(site, "assets", "blog", slug)
    os.makedirs(adir, exist_ok=True)
    ill = {}
    for p in (th, en):
        ill.update(illustrations(day, p))
    imgmap = {}
    used = {x.get("img") for p in (th, en) for x in [p.get("hero") or {}] + (p.get("sections") or [])}
    for ph in pk["photos"]:
        if ph["id"] not in used:
            continue
        src = os.path.join(d, ph["file"])
        place = re.sub(r"[^a-z0-9]+", "-", (ph.get("place") or "").lower()).strip("-")[:30] or "bangkok"
        name = place + ("-kring-reel-" + ph["id"][2:6] if ph["kind"] == "member" else "") + ".webp"
        imgmap[ph["id"]] = (name, to_webp(src, os.path.join(adir, name)))
    for k, f in ill.items():
        if f:
            imgmap[k] = (k + ".webp", to_webp(f, os.path.join(adir, k + ".webp")))
    hero = (th.get("hero") or {}).get("img")
    hsrc = next((os.path.join(d, ph["file"]) for ph in pk["photos"] if ph["id"] == hero), None)
    if hsrc:
        og_image(hsrc, os.path.join(adir, "og.jpg"))
    for p, o in ((th, en), (en, th)):
        sub = "" if p["lang"] == "th" else "en"
        out = os.path.join(site, sub, "blog", slug, "index.html")
        os.makedirs(os.path.dirname(out), exist_ok=True)
        open(out, "w", encoding="utf-8", newline="\n").write(build_html(day, p, o, pk, imgmap, slug, ill))
    print(f"blog render {day}: {slug} · {len(imgmap)} pictures -> {site}")
    if shots:
        screenshots(day, site, slug)
    return site


def screenshots(day, site, slug):
    """390 px phone screenshots for the 08:00 preview (playwright, as s6_record.py uses)."""
    prev = bdir(day, "preview")
    try:
        from playwright.sync_api import sync_playwright
    except Exception:
        print("  preview: playwright not installed here: screenshots skipped (Windows Python has it)"); return []
    import http.server, threading, functools
    tree = os.path.join(bdir(day), "serve")
    shutil.rmtree(tree, ignore_errors=True)
    shutil.copytree(site, tree)
    for extra in ("fonts", os.path.join("assets", "hook")):
        src = os.path.join(MIRROR, extra)
        if os.path.isdir(src):
            shutil.copytree(src, os.path.join(tree, extra), dirs_exist_ok=True)
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=tree)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    out = []
    try:
        with sync_playwright() as pw:
            b = pw.chromium.launch()
            pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
            for lang, sub in (("th", ""), ("en", "en/")):
                pg.goto(f"http://127.0.0.1:{srv.server_port}/{sub}blog/{slug}/", wait_until="networkidle")
                f = os.path.join(prev, f"page_{lang}.png")
                pg.screenshot(path=f, full_page=True)
                out.append(f)
            b.close()
    finally:
        srv.shutdown()
    slices(prev, out)
    return out


def slices(prev, pngs):
    """Cut the full-page screenshots into 1080x1350 slides for the admin Content card (max 10, TH first)."""
    from PIL import Image
    n = 0
    for f in pngs:
        im = Image.open(f).convert("RGB")
        im = im.resize((1080, round(im.height * 1080 / im.width)))
        for y in range(0, im.height, 1350):
            if n >= (6 if "th" in f else 10):
                break
            tile = Image.new("RGB", (1080, 1350), (7, 6, 12))
            tile.paste(im.crop((0, y, 1080, min(im.height, y + 1350))), (0, 0))
            n += 1
            tile.save(os.path.join(prev, f"{n:02d}.jpg"), quality=85)


# ───────────────────────────────────────────── queue (08:00 IST preview) ─────────────────────────────────────────────

def queue(day, go=False):
    """The founder's review uses the existing admin -> Content gate (kr8_content_queue, m420): one row on slot 12, format
    carousel (the slides are the phone screenshots), NO social platforms. His approve tap sets status 'approved', which is
    the only thing blog.py publish accepts. publish_due.py touches nothing here (no platforms)."""
    d = bdir(day)
    g = jload(os.path.join(d, "gate.json"), {}) or {}
    th = jload(os.path.join(d, "post_th_final.json")) or {}
    en = jload(os.path.join(d, "post_en_final.json")) or {}
    prev = os.path.join(d, "preview")
    slides = sorted(f for f in os.listdir(prev) if re.fullmatch(r"\d\d\.jpg", f)) if os.path.isdir(prev) else []
    fails = [c["check"] for c in g.get("checks", []) if not c["ok"]]
    sc = ", ".join(str(s["score"]) for s in g.get("scores", []))
    row = dict(day=day, slot=QUEUE_SLOT, slot_time=f"{C.prev_day(day, -1)}T23:00:00+07:00", format="carousel",
               title_en=("BLOG: " + en.get("h1", ""))[:200], caption_th=(th.get("h1", "") + "\n\n" + th.get("lead", ""))[:2200],
               caption_en=(f"Approve = publish kringapp.com/blog/{th.get('slug')}/ (TH + EN). Gate: {'PASS' if g.get('ok') else 'HOLD'}"
                           f"{' · stranger ' + sc if sc else ''}.\nFacts checked: " +
                           "; ".join(f"{f['claim']} = {f['value']}" for f in (jload(os.path.join(d, 'facts.json'), {}) or {}).get('facts', []))[:1600]),
               stage="Blog", why_en=("Daily Ask BKK blog post. " + ("Open checks: " + "; ".join(fails) if fails else "All gate checks passed."))[:400],
               platforms=[], media=[], cover_path=None)
    print(f"blog queue {day}: slot {QUEUE_SLOT} · {len(slides)} preview slides · gate {'PASS' if g.get('ok') else 'HOLD'}")
    if not go:
        jsave(os.path.join(d, "queue_row_dryrun.json"), row)
        print("  dry run: nothing uploaded (row saved to queue_row_dryrun.json)")
        return row
    if not g.get("ok"):
        print("  gate did not pass: the post is held, not queued"); return None
    if day < BLOG_START:
        print(f"  {day} is before {BLOG_START}: not queued"); return None
    import queue_day as Q
    key = Q.service_key()
    for f in slides:
        Q.call("POST", f"/storage/v1/object/{Q.BUCKET}/{day}/blog/{f}", key, raw=open(os.path.join(prev, f), "rb").read(),
               headers={"x-upsert": "true", "cache-control": "3600"}, ctype="image/jpeg")
    row["media"] = [f"{day}/blog/{f}" for f in slides]
    row["cover_path"] = row["media"][0] if row["media"] else None
    res = Q.call("POST", "/rest/v1/rpc/kr8_content_put", key, body={"p": row, "p_force": False})
    print("  in review" if res and res.get("id") else "  left alone (already decided)")
    return row


def approved(day):
    import queue_day as Q
    key = Q.service_key()
    r = Q.call("GET", f"/rest/v1/kr8_content_queue?select=status,decided_at&day=eq.{day}&slot=eq.{QUEUE_SLOT}", key) or []
    return bool(r) and r[0]["status"] in ("approved", "posted"), (r[0]["status"] if r else "no row")


# ───────────────────────────────────────────── mirror + deploy ─────────────────────────────────────────────

def _blake3():
    try:
        import blake3
        return blake3.blake3
    except ImportError:
        subprocess.run([sys.executable, "-m", "pip", "install", "--user", "-q", "blake3"], check=False)
        import blake3
        return blake3.blake3


def pages_hash(path_or_bytes, rel):
    b = path_or_bytes if isinstance(path_or_bytes, bytes) else open(path_or_bytes, "rb").read()
    return _blake3()(base64.b64encode(b) + os.path.splitext(rel)[1][1:].encode()).hexdigest()[:32]


def _crlf(b):
    return b.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")


def _cf_unobfuscate(b):
    s = b.decode("utf-8", "replace")

    def dec(h):
        k = int(h[:2], 16)
        return "".join(chr(int(h[i:i + 2], 16) ^ k) for i in range(2, len(h), 2))
    s = s.replace('<script data-cfasync="false" src="/cdn-cgi/scripts/5c5dd728/cloudflare-static/email-decode.min.js"></script>', "")
    s = re.sub(r'<a href="/cdn-cgi/l/email-protection" class="__cf_email__" data-cfemail="([0-9a-f]+)">\[email&#160;protected\]</a>', lambda m: dec(m.group(1)), s)
    s = re.sub(r'<span class="__cf_email__" data-cfemail="([0-9a-f]+)">\[email&#160;protected\]</span>', lambda m: dec(m.group(1)), s)
    s = re.sub(r"/cdn-cgi/l/email-protection#([0-9a-f]+)", lambda m: "mailto:" + dec(m.group(1)), s)
    return s.encode("utf-8")


def mirror(seed=False):
    """Make MIRROR match the manifest in STATE exactly (same rebuild as the 15 Dec site deploys: local copy, CRLF variant, or a live
    fetch with Cloudflare's email obfuscation undone, every file checked against its Pages hash). Index of verified files kept in
    MIRROR/.hashes.json so a sync only touches what changed."""
    st = jload(STATE)
    if not st:
        sys.exit(f"no {STATE}")
    man = st["manifest"]
    idx_f = MIRROR_IDX                         # 16 Dec: kept OUTSIDE the deploy folder (it was being published as /.hashes.json)
    idx = jload(idx_f, {}) or {}
    bad = []
    for i, (k, v) in enumerate(man.items()):
        p = MIRROR + k.replace("/", os.sep)
        if idx.get(k) == v and os.path.exists(p):
            continue
        good = None
        for src in (p, os.path.join(ROOT, "_live", "kringapp-site-13dec") + k.replace("/", os.sep)):   # local copies first
            if good is None and os.path.exists(src):
                b = open(src, "rb").read()
                good = next((c for c in (b, _crlf(b)) if pages_hash(c, k) == v), None)
        if good is None:
            try:
                b = urllib.request.urlopen(urllib.request.Request("https://kringapp.com" + k, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()
                good = next((c for c in (b, _crlf(b), _cf_unobfuscate(b), _crlf(_cf_unobfuscate(b))) if pages_hash(c, k) == v), None)
            except Exception:
                good = None
        if good is None:
            bad.append(k); continue
        os.makedirs(os.path.dirname(p), exist_ok=True)
        open(p, "wb").write(good)
        idx[k] = v
        if len(idx) % 25 == 0:                 # 16 Dec: save often so a cut-off run (short shells) keeps its progress
            jsave(idx_f, idx)
    extra = []
    for dpath, _, fs in os.walk(MIRROR):
        for f in fs:
            rel = "/" + os.path.relpath(os.path.join(dpath, f), MIRROR).replace(os.sep, "/")
            if rel not in man and not rel.startswith(("/functions/", "/.hashes")) and rel not in ("/_routes.json", "/_headers", "/_redirects"):
                extra.append(rel)
    for rel in extra:
        os.remove(MIRROR + rel.replace("/", os.sep))
        idx.pop(rel, None)
    jsave(idx_f, idx)
    print(f"mirror: {len(man) - len(bad)}/{len(man)} files match deployment {st['deployment_id'][:8]} · removed {len(extra)} extra · missing {len(bad)}")
    return not bad, bad


def cf():
    env = {}
    for p in [os.environ.get("KRING_SECRETS"), os.path.join(ROOT, "..", "..", "Kring-secrets"), os.path.join(ROOT, "..", "Kring-secrets"),
              "~/Kring-secrets", "~/mnt/Kring-secrets"]:
        f = os.path.join(os.path.expanduser(p or ""), "cloudflare.env")
        if p and os.path.exists(f):
            for line in open(f):
                if "=" in line:
                    k, v = line.strip().split("=", 1); env[k] = v
            break
    return env


def cf_api(method, path, env, body=None):
    req = urllib.request.Request(f"https://api.cloudflare.com/client/v4/accounts/{env['CLOUDFLARE_ACCOUNT_ID']}/pages/projects/kringapp{path}",
                                 method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": f"Bearer {env['CLOUDFLARE_API_TOKEN']}", "Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(req, timeout=60))


def patch_index(html_s, lang, slug, title, desc):
    """Newest-first row in a 'From Ask BKK' section at the top of the blog index."""
    head = "จากคำถาม Ask BKK" if lang == "th" else "From Ask BKK"
    href = ("/blog/" if lang == "th" else "/en/blog/") + slug + "/"
    if href in html_s:
        return html_s
    li = f'<li><a href="{href}"><b>{E(title)}</b><span>{E(desc[:90])}</span></a></li>'
    marker = f'<section id="ask-bkk"><h2>{head}</h2><ul class="cards">'
    if marker in html_s:
        return html_s.replace(marker, marker + li, 1)
    return html_s.replace("<main>\n", "<main>\n" + marker + li + "</ul></section>\n", 1) if "<main>\n" in html_s else \
        html_s.replace("<main>", "<main>" + marker + li + "</ul></section>", 1)


def _golive_date(s, day, live):
    """swap the content day for the go-live day in the post (JSON-LD dates + the visible date line)"""
    s = re.sub(r'("date(?:Published|Modified)":\s*")' + re.escape(day) + '"', lambda m: m.group(1) + live + '"', s)
    return s.replace(f" · {thai_date(day)} · ", f" · {thai_date(live)} · ").replace(f" · {en_date(day)} · ", f" · {en_date(live)} · ")


def patch_sitemap(xml, slug, day):
    if f"/blog/{slug}/" in xml or "</urlset>" not in xml:
        return xml
    alt = (f'    <xhtml:link rel="alternate" hreflang="th" href="https://kringapp.com/blog/{slug}/"/>\n'
           f'    <xhtml:link rel="alternate" hreflang="en" href="https://kringapp.com/en/blog/{slug}/"/>\n'
           f'    <xhtml:link rel="alternate" hreflang="x-default" href="https://kringapp.com/blog/{slug}/"/>\n')
    add = "".join(f"  <url>\n    <loc>https://kringapp.com/{p}blog/{slug}/</loc>\n    <lastmod>{day}</lastmod>\n{alt}  </url>\n" for p in ("", "en/"))
    return xml.replace("</urlset>", add + "</urlset>")


def publish(day, go=False, skip_approval=False):
    d = bdir(day)
    today = bkk_now().date().isoformat()
    th = jload(os.path.join(d, "post_th_final.json")); en = jload(os.path.join(d, "post_en_final.json"))
    g = jload(os.path.join(d, "gate.json"), {}) or {}
    site = os.path.join(d, "site")
    steps = []

    def say(s):
        steps.append(s); print("  " + s)
    print(f"blog publish {day} ({'REAL' if go else 'DRY RUN: nothing deployed'})")
    if go and (day < BLOG_START or today < BLOG_START):
        say(f"STOP: first live post is {BLOG_START}"); return False
    if not (th and en and os.path.isdir(site)):
        say("STOP: not rendered"); return False
    if not g.get("ok"):
        say("STOP: gate did not pass"); return False if go else None
    if go and not skip_approval:
        ok, status = approved(day)
        if not ok:
            say(f"STOP: waiting for the founder's approve tap in admin -> Content (status: {status})"); return False
    elif not go:
        say("approval check skipped in dry run (needs the admin row)")
    slug = th["slug"]
    st = jload(STATE)
    if not st:
        say("STOP: no live_state.json (run blog.py mirror --seed)"); return False
    env = cf()
    if go:
        live = cf_api("GET", "", env)["result"]["canonical_deployment"]["id"]
        if live != st["deployment_id"]:
            say(f"STOP: the site was deployed by something else since the mirror ({live[:8]} vs {st['deployment_id'][:8]}). "
                "Record that deploy's manifest in live_state.json, run blog.py mirror, then publish again.")
            _ntfy(f"Kring blog held: the site changed since the last blog deploy ({day}). Needs a mirror update.")
            return False
        ok, bad = mirror()
        if not ok:
            say(f"STOP: mirror incomplete ({len(bad)} files)"); return False
    base = MIRROR if go else os.path.join(d, "dry_tree")
    changed = {}
    for rel in ("/blog/index.html", "/en/blog/index.html", "/sitemap.xml", "/sitemap-blog.xml"):
        src = MIRROR + rel.replace("/", os.sep)
        if not os.path.exists(src):
            if not go:
                say(f"dry run: {rel} not in the local mirror, patch not previewed"); continue
            say(f"STOP: {rel} missing from mirror"); return False
        b = open(src, "rb").read()
        if go and pages_hash(b, rel) != st["manifest"].get(rel):
            say(f"STOP: {rel} differs from the live manifest (base check)"); return False
        s = b.decode("utf-8")
        nl = "\r\n" if "\r\n" in s else "\n"
        s = s.replace("\r\n", "\n")
        if rel.endswith("index.html"):
            lang = "en" if rel.startswith("/en/") else "th"
            p = en if lang == "en" else th
            s = patch_index(s, lang, slug, p["h1"], re.sub(r"<[^>]+>", "", p["desc"]))
        else:
            s = patch_sitemap(s, slug, today if go else day)
        changed[rel] = s.replace("\n", nl).encode("utf-8")
    for dpath, _, fs in os.walk(site):
        for f in fs:
            full = os.path.join(dpath, f)
            b = open(full, "rb").read()
            if f.endswith((".html", ".md")) and today != day:      # 22 Dec (seo-w1): published date = the real go-live day
                b = _golive_date(b.decode("utf-8"), day, today).encode("utf-8")
            changed["/" + os.path.relpath(full, site).replace(os.sep, "/")] = b
    clash = [k for k in changed if k.startswith(("/blog/" + slug, "/en/blog/" + slug)) and k in st["manifest"]]
    if clash:
        say(f"STOP: slug already live ({clash[0]})"); return False
    say(f"{len(changed)} files: " + ", ".join(sorted(changed))[:300])
    if not go:
        for k, b in changed.items():
            p = base + k.replace("/", os.sep); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, "wb").write(b)
        say(f"dry run: changed files written to {base} · would deploy {MIRROR} with npx {WRANGLER}, then check 200 on "
            f"https://kringapp.com/blog/{slug}/ and /en/blog/{slug}/, IndexNow ping, ledger, ntfy")
        jsave(os.path.join(d, "publish_dryrun.json"), dict(day=day, slug=slug, files=sorted(changed), steps=steps))
        return True
    # real deploy
    prev = st["deployment_id"]
    os.makedirs(DEPLOY, exist_ok=True)
    shutil.copyfile(STATE, os.path.join(DEPLOY, f"live_state_before_{day}.json"))
    open(os.path.join(DEPLOY, f"rollback_{day}.txt"), "w").write(prev + "\n")
    backup = os.path.join(DEPLOY, f"before_{day}")
    for k in changed:
        p = MIRROR + k.replace("/", os.sep)
        if os.path.exists(p):
            os.makedirs(os.path.dirname(backup + k.replace("/", os.sep)), exist_ok=True)
            shutil.copyfile(p, backup + k.replace("/", os.sep))
    for k, b in changed.items():
        p = MIRROR + k.replace("/", os.sep); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, "wb").write(b)
    logf = os.path.join(DEPLOY, f"deploy_{day}.log")
    cmd = f'npx -y {WRANGLER} pages deploy . --project-name kringapp --branch main --commit-dirty=true --commit-message "blog {day}: {slug}"'
    envp = dict(os.environ, CLOUDFLARE_API_TOKEN=env["CLOUDFLARE_API_TOKEN"], CLOUDFLARE_ACCOUNT_ID=env["CLOUDFLARE_ACCOUNT_ID"])
    r = subprocess.run(cmd, cwd=MIRROR, shell=True, capture_output=True, text=True, encoding="utf-8", errors="replace", env=envp, timeout=1500)
    open(logf, "w", encoding="utf-8").write((r.stdout or "") + (r.stderr or ""))

    def restore_files():
        for k in changed:
            p = MIRROR + k.replace("/", os.sep); bk = backup + k.replace("/", os.sep)
            if os.path.exists(bk):
                shutil.copyfile(bk, p)
            elif os.path.exists(p):
                os.remove(p)
    if r.returncode != 0 or "Uploading Functions bundle" not in (r.stdout + r.stderr):
        restore_files()
        if "Deployment complete" in (r.stdout + r.stderr):
            cf_api("POST", f"/deployments/{prev}/rollback", env)
        say(f"FAILED: wrangler (see {logf}); site rolled back to {prev[:8]}")
        _ntfy(f"Kring blog {day}: deploy failed, site unchanged. Log: {logf}")
        return False
    new = cf_api("GET", "", env)["result"]["canonical_deployment"]["id"]
    time.sleep(8)
    bad = []
    for u in (f"https://kringapp.com/blog/{slug}/", f"https://kringapp.com/en/blog/{slug}/", "https://kringapp.com/", "https://kringapp.com/app/"):
        try:
            code = urllib.request.urlopen(urllib.request.Request(u + "?v=" + str(int(time.time())), headers={"User-Agent": "Mozilla/5.0"}), timeout=30).status
        except Exception as e:
            code = getattr(e, "code", 0)
        if code != 200:
            bad.append(f"{u} {code}")
    if bad:
        cf_api("POST", f"/deployments/{prev}/rollback", env)
        restore_files()
        say("FAILED live check (" + "; ".join(bad) + f"): rolled back to {prev[:8]}")
        _ntfy(f"Kring blog {day}: live check failed, rolled back. Nothing changed for readers.")
        return False
    for k, b in changed.items():
        st["manifest"][k] = pages_hash(b, k)
    st["deployment_id"] = new
    st["updated"] = bkk_now().isoformat(timespec="seconds")
    jsave(STATE, st)
    idx = jload(MIRROR_IDX, {}) or {}
    idx.update({k: st["manifest"][k] for k in changed})
    jsave(MIRROR_IDX, idx)
    urls = [f"https://kringapp.com/blog/{slug}/", f"https://kringapp.com/en/blog/{slug}/", "https://kringapp.com/blog/", "https://kringapp.com/en/blog/"]
    try:
        req = urllib.request.Request("https://api.indexnow.org/indexnow", method="POST", headers={"Content-Type": "application/json; charset=utf-8"},
                                     data=json.dumps({"host": "kringapp.com", "key": INDEXNOW_KEY,
                                                      "keyLocation": f"https://kringapp.com/{INDEXNOW_KEY}.txt", "urlList": urls}).encode())
        inx = urllib.request.urlopen(req, timeout=30).status
    except Exception as e:
        inx = f"failed {str(e)[:60]}"
    led = jload(LEDGER, {}) or {}
    pk = jload(os.path.join(d, "pack.json"), {}) or {}
    led[day + ("r" if SUB[0] != "blog" else "")] = dict(slug=slug, title_th=th["h1"], title_en=en["h1"], question_id=(pk.get("question") or {}).get("id"),
                    deployment=new, prev=prev, indexnow=inx, at=bkk_now().isoformat(timespec="seconds"))
    jsave(LEDGER, led)
    open(os.path.join(DEPLOY, f"UNDO_{day}.txt"), "w").write(f"python tools/content_machine/blog.py undo {day}\n(rolls the site back to {prev})\n")
    say(f"LIVE: https://kringapp.com/blog/{slug}/ · deployment {new[:8]} (prev {prev[:8]}) · IndexNow {inx}")
    _ntfy(f"Kring blog live: kringapp.com/blog/{slug}/ (TH + EN). Undo: blog.py undo {day}")
    return True


def undo(day):
    rb = os.path.join(DEPLOY, f"rollback_{day}.txt")
    if not os.path.exists(rb):
        sys.exit("no rollback id for that day")
    prev = open(rb).read().strip()
    env = cf()
    r = cf_api("POST", f"/deployments/{prev}/rollback", env)
    before = os.path.join(DEPLOY, f"live_state_before_{day}.json")
    if r.get("success") and os.path.exists(before):
        st = jload(before)
        st["deployment_id"] = cf_api("GET", "", env)["result"]["canonical_deployment"]["id"]
        jsave(STATE, st)
        backup = os.path.join(DEPLOY, f"before_{day}")
        for dpath, _, fs in os.walk(backup):
            for f in fs:
                full = os.path.join(dpath, f)
                shutil.copyfile(full, MIRROR + os.sep + os.path.relpath(full, backup))
    print("rollback", "OK" if r.get("success") else r.get("errors"), "->", prev[:8])


def publish_approved(go=False):
    """night.py: publish every blog day that has a gate PASS and the founder's approve tap, newest first, not yet live."""
    global QUEUE_SLOT
    led = jload(LEDGER, {}) or {}
    days = sorted((x for x in os.listdir(C.WORK) if re.fullmatch(r"\d{4}-\d{2}-\d{2}", x) and x >= BLOG_START), reverse=True)
    n = 0
    for day in days[:7]:
        for sub, slot, key in (("blog", 12, day), ("blog_roundup", 11, day + "r")):
            if key in led or not (jload(os.path.join(C.WORK, day, sub, "gate.json"), {}) or {}).get("ok"):
                continue
            SUB[0], QUEUE_SLOT = sub, slot
            n += bool(publish(day, go))
    SUB[0], QUEUE_SLOT = "blog", 12
    print(f"publish-approved: {n} published")
    return True


def _ntfy(msg):
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "notify.py"), "Kring blog", msg], check=False)


# ───────────────────────────────────────────── weekly roundup ─────────────────────────────────────────────

def roundup(day, force=False):
    """Sunday night (night.py, content day = Monday): one post from the week's roundup days, best 2-3 answers per question."""
    if day < BLOG_START and not force:
        print("roundup: before start"); return None
    days = [C.prev_day(day, i) for i in range(1, 8)]
    qs = []
    for dd in days:
        pk = jload(os.path.join(C.WORK, dd, "blog", "pack.json"))  # the regular day folders
        if pk and pk.get("mode") == "roundup" and pk.get("answers"):
            qs.append(dict(day=dd, question=pk["question"], answers=sorted(pk["answers"], key=lambda a: -(a["backed"] or 0))[:3]))
    if len(qs) < 2:
        print("roundup: fewer than 2 short days this week, nothing to do"); return None
    d = bdir(day)
    yw = datetime.date.fromisoformat(day).isocalendar()
    photos = []
    for q in qs:
        photos += library_photos(sorted({p for a in q["answers"] for p in a["places"]}))
    imgdir = bdir(day, "img")
    for p in photos:
        dst = os.path.join(imgdir, p["id"] + os.path.splitext(p["src"])[1].lower()); shutil.copyfile(p["src"], dst)
        p["file"] = os.path.relpath(dst, d).replace("\\", "/"); p.pop("src", None)
    out = dict(day=day, mode="roundup-post", slug_hint=f"ask-bkk-week-{yw[0]}-{yw[1]:02d}", questions=qs,
               answers=[a for q in qs for a in q["answers"]], photos=photos, places=sorted({p for q in qs for a in q["answers"] for p in a["places"]}),
               question=dict(id=qs[0]["question"]["id"], th="สัปดาห์นี้คนกรุงเทพตอบว่า…", en="Bangkok answered: the last 7 days on Ask BKK",
                             url="https://kringapp.com/ask/"),
               siblings=past_posts()[:2], past_slugs=[p["slug"] for p in past_posts()], next_question=None)
    jsave(os.path.join(d, "pack.json"), out)
    priv = {}
    for q in qs:
        priv.update(jload(os.path.join(C.WORK, q["day"], "blog", "pack_private.json"), {}) or {})
    jsave(os.path.join(d, "pack_private.json"), priv)
    open(os.path.join(d, "writer_prompt.md"), "w", encoding="utf-8").write(
        writer_prompt(day, out).replace("A genuinely useful Bangkok article built on one Ask BKK question",
                                        f"A roundup: one H2 per question below (best 2-3 answers each), slug {out['slug_hint']}, built on these Ask BKK questions") +
        "\n## Questions this week\n" + "\n".join(f"- {q['day']}: {q['question']['th']} ({q['question']['en']})" for q in qs))
    print(f"roundup {day}: {len(qs)} questions -> {d}")
    return out


if __name__ == "__main__":
    a = sys.argv[1:]
    cmd = a[0] if a else ""
    day = next((x for x in a[1:] if re.fullmatch(r"\d{4}-\d{2}-\d{2}", x)), None)
    go = "--go" in a
    if "--roundup" in a:
        SUB[0], QUEUE_SLOT = "blog_roundup", 11
    if cmd == "pack":
        pack(day, "--force" in a)
        if day and datetime.date.fromisoformat(day).weekday() == 0:      # Monday content day = Sunday night: the roundup too
            SUB[0] = "blog_roundup"
            roundup(day, "--force" in a)
    elif cmd == "gate":
        sys.exit(0 if gate(day, "--no-refetch" not in a, "--no-score" not in a) else 2)
    elif cmd == "render":
        render(day, "--no-shots" not in a)
    elif cmd == "queue":
        queue(day, go)
    elif cmd == "publish":
        publish(day, go)
    elif cmd == "publish-approved":
        publish_approved(go)
    elif cmd == "undo":
        undo(day)
    elif cmd == "roundup":
        roundup(day, "--force" in a)
    elif cmd == "watch":
        sys.exit(0 if watch(day, "--urgent" in a) else 3)
    elif cmd == "mirror":
        ok, bad = mirror("--seed" in a)
        print("missing:", bad[:20]) if bad else None
    else:
        print(__doc__)
