"""07:30 IST (09:00 Bangkok) watchdog. Prints one line "voice OK" / "voice FAIL" (Step 13 self-test: one fresh, uncached
Thai line each from edge-tts Premwadee = Kaew/narrator and Niwat = Mango, with retry + backoff), then:
- if today's pieces do not exist: ONE plain-English alert through tools/notify.py naming the step that failed
  (from night_status.json), one per day (marker watchdog_sent.txt);
- if the voice self-test failed, or a piece is held as "no voice: needs remake": ONE alert saying so (marker voice_alert_sent.txt).
Report: work/content_machine/<day>/watchdog_report.json. Nothing else is sent or changed.
  python tools/content_machine/watchdog.py [day]"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as C

day = sys.argv[1] if len(sys.argv) > 1 else C.bkk_today()
d = os.path.join(C.WORK, day)
os.makedirs(d, exist_ok=True)

# 1) voice self-test (never from the cache)
try:
    import engine as E
    voice, vdet = E.voice_selftest()
except Exception as ex:
    voice, vdet = "FAIL", {"error": f"{type(ex).__name__}: {ex}"[:160]}
print(f"voice {voice}")

# 2) pieces held without voice
novoice = []
for n in range(1, 7):
    mp = os.path.join(d, f"s{n}", "meta.json")
    if os.path.exists(mp):
        try:
            m = json.load(open(mp, encoding="utf-8"))
        except Exception:
            continue
        if str(m.get("voice_status", "")).startswith("no voice"):
            novoice.append(f"S{n} {m.get('title_en', '')}")


def notify(title, msg):
    subprocess.run([sys.executable, os.path.join(C.ROOT, "tools", "notify.py"), title, msg, "--urgent"], cwd=C.ROOT)


# 3) missing pieces (as before)
marker = os.path.join(d, "watchdog_sent.txt")
dj = os.path.join(d, "day.json")
ready = 0
if os.path.exists(dj):
    try:
        ready = json.load(open(dj, encoding="utf-8")).get("ready", 0)
    except Exception:
        ready = 0
missing_msg = None
if ready == 0:
    why = "the nightly run did not start at all (no status file): check that the Orca 'Night maker' automation is enabled and the laptop was on at 20:30"
    sf = os.path.join(d, "night_status.json")
    if os.path.exists(sf):
        steps = json.load(open(sf, encoding="utf-8")).get("steps", [])
        bad = [s for s in steps if not s["ok"]]
        if bad:
            why = f"the step '{bad[0]['step']}' failed ({bad[0]['detail'][-120:].strip()})"
        elif steps:
            why = f"the run stopped after '{steps[-1]['step']}' (laptop asleep or closed?)"
    missing_msg = f"No Kring content pieces for {day} at 9:00. Reason: {why}. Nothing was posted. Fix: run night.cmd all {day} on the laptop."
    if not os.path.exists(marker):
        open(marker, "w", encoding="utf-8").write(missing_msg)
        notify("Kring content missing", missing_msg + f" Voice self-test: {voice}.")
        print(missing_msg)

# 4) voice alert (one per day)
vmarker = os.path.join(d, "voice_alert_sent.txt")
voice_msg = None
if voice == "FAIL" or novoice:
    parts = []
    if voice == "FAIL":
        parts.append("Voice self-test FAILED on the laptop: edge-tts could not make the Thai voices (Kaew/narrator Premwadee, Mango Niwat) after retries. "
                     "Pieces made while it fails are held as 'no voice: needs remake', never posted silent.")
    if novoice:
        parts.append("Held without voice (needs remake): " + ", ".join(novoice) + ".")
    voice_msg = " ".join(parts)
    if not os.path.exists(vmarker):
        open(vmarker, "w", encoding="utf-8").write(voice_msg)
        notify("Kring voice " + ("FAIL" if voice == "FAIL" else "missing on pieces"), voice_msg)
    print(voice_msg)

# 22 Dec (seo-w1): daily blog missed-day alert, once a day (blog.py watch; ntfy only, never email)
_bm = os.path.join(d, "blog_watch_sent.txt")
if not os.path.exists(_bm):
    try:
        _r = subprocess.run([sys.executable, os.path.join(HERE, "blog.py"), "watch", "--urgent"], cwd=C.ROOT, timeout=120)
        if _r.returncode == 3:
            open(_bm, "w").write("sent\n")
    except Exception as _ex:
        print(f"blog watch failed: {_ex}")
json.dump(dict(day=day, voice=voice, voice_detail=vdet, pieces_ready=ready, no_voice_pieces=novoice, missing=missing_msg, voice_alert=voice_msg),
          open(os.path.join(d, "watchdog_report.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
if ready > 0 and voice == "OK" and not novoice:
    print(f"{day}: {ready} pieces ready, voice OK, no alert")
sys.exit(1)
