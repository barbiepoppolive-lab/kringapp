# Language picker: app button + six-language website (22 Dec 2026)

Status (23 Dec, evening): rounds 1 to 4 below are LIVE: production d9726816, app 7f9a1b9b, entry file main-CG95kUG2.js (rounds 1 to 3 since about 17:40 IST, round 4 the globe on a guest's Feed after that).
Round 5 (one language button on every guest screen, next section) is on a TEST link only and waits for a go-live word.

## Round 5 (23 Dec): one language button for guests, on every screen. PREVIEW ONLY
- Preview: https://24948fdf.kringapp.pages.dev/app/  (fixed link) · by name: https://lang-picker.kringapp.pages.dev/app/ · source: branch lang-picker @ 3c72d190 (+ this notes commit), entry file main-CXUrzlDS.js.
- Picture: app_guest_pill_everywhere.jpg.

### A. Where the globe pill sits now (signed-out visitors only; members see none of it)
Same pill, same six choices, same saved choice (kr8_lang) everywhere. It is at the top right wherever the top right is free:
1. Feed → Reels: top right, under the chat icon (as in round 4).
2. Feed → Soi: the same spot.
3. Feed → Ask BKK: NOT top right. The chat icon, the small question card and the "This or That" card fill that corner. The pill is a small one on the "This or That" title line, at the right end of that line, inside the card. If that card is not on the screen it is not shown.
4. People, Treasure, Me: in the top row, just left of the icons that already live at the top right (there is no free row under them). On Me the Settings chips are kept as they were.
5. Tour steps 1 to 4: top LEFT, because "Skip" owns the top right. Step 1 shows the globe with the language name (as live); steps 2 to 4 show the globe only, so it stays clear of the dimmed tabs behind the tour.
- On pages that scroll (People, Treasure, Me, Soi, Ask BKK) the pill steps away once the page is scrolled and comes back at the top, so it never rides over content.
- Hidden while a sheet or the join card is up (those have their own language line) and for signed-in members. No other element, colour or layout was changed.
- Files: src/v8/LangPick.tsx, src/v8/langPick.css, one block in KringAppV8.tsx, one line in TourStage.tsx.

### B. One choice everywhere
- Tested on the preview: a language chosen on any one guest screen switches Reels, Ask BKK, Soi, People, Treasure, Me, the tour, the join card and the sign-in sheet at once, and is still there after a reload. All six languages at three phone sizes.
- What a guest still sees in another language after choosing Chinese, Hindi, Japanese or Korean (scan of the guest screens on the preview):
  1. Members' own words, shown in English (or Thai): Reel captions, the Ask BKK questions and answers, Soi posts, names, song names. These exist in Thai and English only.
  2. Place names on Reels and in Treasure (English or Thai spelling).
  3. The title "This or That" (kept in English as a name).
  4. The card shown when the app fails to load ("try again"): Thai / English only.
  5. FIXED in this round (a one-line miss): the small "· translated from Thai" under a Treasure tip was always English; it now follows the chosen language (the words were already in the file).
- Thai guests: nothing in the wrong language was found, apart from members' own English words. English is the base language and was not scanned.

### C. Website to app
- All six home pages (/, /en/, /zh/, /hi/, /ja/, /ko/): every link into /app/ now carries the language. Rule: the language the visitor last chose (on the site or in the app) wins; if they never chose, the page's own language. Invite and join codes on the links are kept. Done in assets/parrot/parrot.js (one place for all six pages).
- NOT changed: blog, Ask BKK pages, rules, locals, partners, legal and the share pages (/r/, /q/, /nai/ and so on). They exist in Thai / English only, and forcing lang=th or lang=en on their links would overwrite a Chinese / Hindi / Japanese / Korean choice. Their links carry no language, so the app opens in the saved choice, and for a first-time visitor in the phone's language.
- The plain loading screen now follows the chosen language (it was Thai / English only): "Loading…", the "Slow connection" line, and the plain join screen a slow phone shows first. File: index.html of the app. The rare "could not load, try again" card is still Thai / English.

### D. App choice → website (not built; what it would take)
- Already works today: the app and the website share the saved choice in the same browser, so kringapp.com/ sends a visitor to the page of the language chosen in the app, and the home pages' app links follow it (C above). An Android app installed from the browser should share this too (not tested on a phone).
- Not covered: (1) a direct link to /en/ or /ja/ stays in its own language whatever was chosen; (2) blog, Ask, rules and legal pages have no Chinese / Hindi / Japanese / Korean version to go to; (3) an iPhone home-screen app keeps its own storage, apart from Safari.
- To close it: make the app's own links out to the website carry ?lang=…, and let the six home pages honour that (about half a day, site script + a few app links). Translating the other site pages is a separate, larger job.

### Checked (Chrome, on the preview 24948fdf unless said)
- Every guest screen (Reels, Ask BKK, Soi, People, Treasure, Me): 6 languages x 360x640, 390x844, 412x915 = 18 runs: right name on the pill, touches no text or button, opens six choices, steps away on scroll and returns, one choice switches all six screens, survives a reload. 0 problems.
- Tour steps 1 to 4: 6 languages x 3 sizes = 18 runs, pill present on every step and clear of the counter, Skip, the lit frame, the words and Next. 0 problems. (An earlier build touched the lit frame of step 3 by 1 px at 390 and 412 wide; fixed, then re-run.)
- Website links: on all six home pages every app link carries the page's language with invite codes kept; a saved Japanese choice wins on /en/, /zh/, /ko/; loading line and plain join screen correct in six languages.
- Member check, signed in as the test member Ploy with every write blocked (13 blocked, nothing tapped but the tabs): no pill on Reels, Ask BKK, Soi, People, Treasure, Me at 360 and 412 wide; Settings row still there.
- Type check clean. Test suite: 2,995 pass, 9 fail. 8 are the same old failures (DealsTab, booking, ShareSheet x2, experiences, KringFix1F2, KringT3W4, items13). The 9th (googleOneTap, a Google sign-in timing test) failed once in the full run on the loaded test machine and passes when run alone; this round does not touch it. New tests: src/v8/langPick.test.tsx (6).
- Seen, not from this change: a signed-out visitor's Soi asks the server for the Soi feed and gets "401 not allowed"; the live app does exactly the same. A "404" line can show on the very first load right after an upload (sound files); the files load on the next try.
- Not done: no real phone or iPhone Safari run (Chrome only). Soi posts were not in the language scan.

### Go live (laptop shell, one line)
    bash ~/lp3_tree.sh && bash ~/tq_deploy.sh /tmp/lp3_site main
- /tmp/lp3_site = the live tree (/tmp/lp2_site, production d9726816) + the new /app/ build (entry main-CXUrzlDS.js) + the changed site files (six home pages and assets/parrot/parrot.js). Every live app file is kept (main-CG95kUG2.js and its chunks, and the older ones): 0 files removed. lp3_tree.sh rebuilds the tree each time and rebuilds the app only when the app's source changed (if the laptop's /tmp was wiped the entry file gets a new name; same code).
- If anything else went live after d9726816, rebuild from that tree first, or this would undo it.
- The check that proves the live files are inside:
      python3 ~/lp_grab.py /tmp/lp3_site --check
  must print "live entry: main-CG95kUG2.js (in the tree) … missing: 0".
- Rollback after this go-live: Cloudflare → Pages → kringapp → deployment d9726816 → "Rollback to this deployment", or  bash ~/tq_deploy.sh /tmp/lp2_site main  (while /tmp/lp2_site is still on the laptop). No database change, nothing to undo there.

### Wording added in this round (no native speaker has read it)
- Loading: 加载中… / लोड हो रहा है… / 読み込み中… / 불러오는 중… ("Loading…"); slow line: 网络较慢，加载中… / धीमा कनेक्शन, लोड हो रहा है… / 接続が遅いです。読み込み中… / 연결이 느려요, 불러오는 중… ("Slow connection, loading…").
- Plain join screen headline: 在曼谷交朋友，每天赢奖品。 / बैंकॉक में दोस्त बनाएँ। हर दिन इनाम जीतें। / バンコクで友だちを作って、毎日賞品をゲット。 / 방콕에서 친구를 만들고 매일 상을 받아요. ("Make friends in Bangkok. Win prizes every day."); prize line "Win up to ฿150 every day · free"; button "Join and say hi · free"; "Look around Kring first"; the terms line; "<name> invited you".

## Round 4 (23 Dec): the globe on a returning guest's Feed. LIVE (production d9726816)
- Preview: https://9412a5df.kringapp.pages.dev/app/  (fixed link) · by name: https://lang-picker.kringapp.pages.dev/app/
- What a guest sees once the tour has been seen and there is no share link is the Feed itself (Reels); there is no separate landing screen. The same globe pill as tour step 1 (globe + the language's own name, six choices, switches at once, saved through the same setLang / kr8_lang) now sits at the top right of a signed-out visitor's Feed, under the chat icon, where nothing else lives. Files: src/v8/LangPick.tsx (kind "feed"), langPick.css, one line in KringAppV8.tsx. Nothing else moved or restyled.
- It also shows over the old "promise" landing panel (VisitorLanding), which opens on that same Feed. That panel is rare now: it only opens when the tour is not shown and the panel has not been seen before.
- It is hidden while the tour, a sheet or the join card is up (the join card and the sign-in sheet have their own language line), on the Ask BKK and Soi parts of the Feed, and for signed-in members.
- Where a guest still has no language control on the screen itself:
  1. Feed → Ask BKK and Feed → Soi (the pill is on Reels only).
  2. People tab and Treasure tab.
  3. Tour steps 2 to 4 (the button is on step 1).
  4. The join card inside the tour's last step (the tour covers the card there).
  5. The plain loading screen a slow phone shows for a few seconds before the app starts (Thai / English only).
  A guest's Me tab already has it: the gear at the top right opens Settings, and the six languages are the first thing in it.
- Checked on the preview (Chrome): the pill on a returning guest's Feed in 6 languages x 360x640, 390x844, 412x915 (shows the right name, touches nothing else on the screen, opens six choices, a tap beside it closes it, a choice switches the app at once, is saved and survives a reload, not shown on the People tab); the same over the landing panel in 6 languages at 360x640; the tour step-1 button again in 6 languages; the join card; the Feed still has 65 slides; no page errors. 0 problems in 36 runs. Type check clean; unit tests: the same 8 old failures, nothing new, plus 4 new tests for the button (src/v8/langPick.test.tsx).
- Go live (laptop shell, one line):
      bash ~/lp2_tree.sh && bash ~/tq_deploy.sh /tmp/lp2_site main
  /tmp/lp2_site = the live tree (/tmp/lp_site, production 4f7f8a75) + the new /app/ build (entry main-CG95kUG2.js); website files are byte-for-byte the live ones; every live app file is kept (0 files removed, 19 added), so phones with the app open keep working. lp2_tree.sh rebuilds the tree each time; it rebuilds the app only when the app's source changed; if the laptop's /tmp was wiped it rebuilds the base with ~/lp_tree.sh and fetches the live app files the rebuild lacks.
- The check that proves the live files are inside:
      python3 ~/lp_grab.py /tmp/lp2_site --check
  It reads the live entry pages, walks every chunk they name and must print "live entry: main-l6TMqlpd.js (in the tree) … missing: 0".
- Rollback after this go-live: Cloudflare → Pages → kringapp → deployment 4f7f8a75 → "Rollback to this deployment", or  bash ~/tq_deploy.sh /tmp/lp_site main  (while /tmp/lp_site is still on the laptop).

(Everything below is the record of rounds 1 to 3 as written on 22 Dec, before they went live.)

## Preview links
- Whole build (site + app): https://259707c0.kringapp.pages.dev  (this link never changes; it has the second and third round of fixes below)
- Same build by name: https://lang-picker.kringapp.pages.dev  (this name is taken over for a minute or two by an automatic upload whenever someone pushes to the branch; if it looks wrong, use the link above)
- New home pages: /zh/  /hi/  /ja/  /ko/   ·  App first screen: /app/

## What changed
A. App (branch lang-picker, files src/v8/LangPick.tsx + langPick.css, small hooks in TourStage, JoinPrompt, V5Sheets, KringAppV8)
- Welcome tour, step 1: a small dark pill at the top left (the mirror of Skip): a globe + the language's own name. Tap = the same six choices as Settings. Choosing one switches the app at once and is saved (same setLang / kr8_lang as Settings). It is on step 1 only (cold visitors and invited friends).
- A guest who lands on the join card first (shared Reel link) or on the sign-in sheet gets one quiet line at the foot (globe + language); the six chips open in place, as in Settings. Inside the tour's last step the line is left out (the tour covers the card there).
- A `?lang=` left in the address by a website link no longer undoes a language chosen in the app on the next reload (the app drops it from the address once a different language is chosen). This also fixes the same case for Settings.
- Nothing existing was moved or restyled.
- Guest "Me" tab, prize peek (tap the orb or "Today's prize race is on"): it used to say "This week's top 3" with ฿1,200 / ฿550 / ฿400. Now, while the daily race is on, it says "Today's race: top 3" with 1st / 2nd / 3rd place and ฿150 / ฿80 / ฿50, in all six languages. See "Second round" below for where it came from.

B. Website (generator in tools/site_lang_picker; nothing in the app build)
- The TH / EN pill is now a picker on all six home pages: globe + the page's language in its own name; six choices drop under it. Once the visitor has scrolled past the first slide the picker is the globe alone (the "Join free / Get the app" pill in the top bar was placed for the short TH / EN pill). A tap on the globe opens the same six choices.
- New home pages /zh/ /hi/ /ja/ /ko/, made from the English page: same slides, pictures, layout and behaviour, only the words translated. Tab names, Ask BKK, Ring(s) and the parrots' lines that also exist in the app's welcome tour use the app's own wording.
- Each new page: its own lang, title, description, canonical to itself; hreflang among all six + x-default -> /en/ (also updated on / and /en/, and in sitemap.xml). Same security headers as /en/.
- Every join / web-app link on a new page carries the language (/app/?join=1&ref=home-en&lang=ja etc.). Google Play badge, the "App Store coming soon · iPhone? Use the web app" hint and the footer are all there, translated; footer links go to the existing Thai/English pages.
- / and /en/: the picker (plus the hreflang lines and the new address of parrot.js / parrot.css so no phone keeps yesterday's copy), and one wording fix: the winner card on the Rings slide now says "Daily race winner" / "ผู้ชนะการแข่งประจำวัน" (English: "Daily race winner") instead of the old "Won last week's board · paid as TrueMoney".
- Choosing a language on the site saves the same choice the app reads, so the app opens in it too. A visitor who chose e.g. 日本語 and later opens kringapp.com is sent to /ja/. Phone-language detection is unchanged: Thai phone -> /, any other phone -> /en/.

## Second round (22 Dec, the four points raised after the first preview)
1. Chat slide on /zh/ /hi/ /ja/ /ko/: the parrot's line now fits that page's reader: "You type in Chinese (Hindi / Japanese / Korean), they read it in Thai." The sample chat above it already shows the same: the Thai friend's messages with the translation into the reader's language, and the reader's own replies in their language. / and /en/ are as they were.
2. Winner card (tap a winner on the Rings slide) on / and /en/: daily wording, as above. No other weekly wording is left in the home pages or in parrot.js.
3. Guest "Me" prize peek in the app. Where the old text came from: the title "This week's top 3" was fixed text in src/v8/VisitorMe.tsx that the daily-race switch never replaced, and the three faces, Rings and prizes were live data from the database function kr8_board_peek, which reads THIS WEEK's weekly board and the weekly prize table (฿1,200 / ฿550 / ฿400). So it was an old code path, not stale data. Now, while the daily race is on, the sheet does not call the weekly board at all: the three seats and their prizes come from kr8_rings_rules (daily2_thb_1..3 = ฿150 / ฿80 / ฿50 today), the same settings the race pays from, so a change of the prize table shows here by itself. Limit: the seats show no faces or names. Today's racers are readable by signed-in members only (kr8_race_v2 is closed to visitors), and no database change was allowed in this task. Showing today's real top three to visitors needs one small read-only database function; say if you want it.
4. Last slide / footer: at the very end of the page the first speech bubble of the last slide ("Joining takes 10 seconds") slid under the language button. The button is now the globe alone there, and the bubble steps aside by the globe's width while the footer is on screen. Checked in all six languages at 360 and 390 wide.

## Third round (22 Dec, last fix)
- The app's own welcome-tour chat line in Chinese / Hindi / Japanese / Korean now matches the website: "You type in <your language>, they read it in Thai." English and Thai are exactly as they were. Changed in src/v8/strings/x.<lang>.ts and in the laptop word list (~/i18n_tools/tr/20_lang_picker.tsv, which overrides the older line when the lists are merged).
- This line belongs to a tour step ("people") that today's 4-step tour does not show, so it cannot be seen on a screen right now; it was confirmed in the word files the app loads on the preview in each of the four languages (new line there, old line gone; English and Thai untouched) and by a new unit test (src/v8/tourChatLine.test.ts).

## Go live (one line, on the laptop shell)
    bash ~/lp_tree.sh && bash ~/tq_deploy.sh /tmp/lp_site main
- The tree is /tmp/lp_site = today's production tree (/tmp/i18n_site) + the new /app/ build (main-BVcchP7n.js) + the files in tools/site_lang_picker/out. lp_tree.sh rebuilds it from scratch each time; if the laptop's /tmp was wiped it re-fetches the branch and rebuilds the app first (a call is limited to about 170 s, so run the line again if it is cut short; finished steps are skipped).
- If production changes before go-live (another deploy), rebuild the base tree first so this does not undo that change.
- After go-live: open /, /en/, /ja/ and /app/ once and check the Feed loads.

## Rollback
- Production now: bf28a189. Either Cloudflare -> Pages -> kringapp -> deployment bf28a189 -> "Rollback to this deployment", or  `bash ~/tq_deploy.sh /tmp/i18n_site main`  (re-uploads today's production tree).
- No database change was made, so there is nothing to undo there.

## Checked (Chrome, phone sizes 360x640, 390x844, 412x915 and desktop 1366x768, on the preview links)
- App button: 6 languages x 3 phone sizes: shows the right name, opens six choices, a tap beside it closes it without moving the tour, a choice switches the tour words at once, is saved, and survives a reload. No overlap with the step counter, Skip, the words, the hint or Next. 0 problems.
- Join card (shared Reel) and sign-in sheet: language line works in en / hi / ja at 3 sizes. The Feed still loads 65 slides for a guest.
- A link from /ja/ opens the app in Japanese on an English phone; choosing Korean in the app then wins and survives a reload.
- Website: all six home pages at 4 sizes, slide by slide: picker (6 choices, right one marked, closes on a tap outside), no text outside the screen or cut off, app links carry lang on the four new pages, no console errors (with the real security headers). 0 problems.
- Second round, on https://7519a44b.kringapp.pages.dev: chat line, winner card and page foot on all six home pages at 360 and 390 wide; the guest prize peek in all six languages at 360 and 390 (title, ฿150 / ฿80 / ฿50, no weekly word or amount, fits the screen); the language button, join card, sign-in sheet and website-to-app link again; all six home pages slide by slide at 390 plus desktop and 360 for three of them. 0 problems. (One "404" console line on the very first load right after the upload; not seen again in 11 further runs or a repeat of the same run.)
- npx tsc --noEmit: clean. Test suite: 2,990 pass (new tests for the daily prize peek and the tour chat line), 8 fail; the same 8 fail on the untouched live commit (d9c3ae7a) in this test machine (one is the known wallet test, the other 7 are old Local / Deals tests), so none comes from this change.

## Could not do
- A real invite link's first step (the inviter's card in the race): not opened, to avoid counting a fake visit on a real member's link. By measurement the button ends 46 px from the top and the race area starts at 56 px, so they do not meet; while the six choices are open they sit over the top of the race for that moment.
- No real phone, BlueStacks or iPhone Safari run; Chrome only. Chinese/Japanese headlines are built to break by phrase in Safari too; the parrots' lines break by phrase in Chrome and normally in Safari.
- The three validator fixture scripts named in CLAUDE.md are not in this repository.
- At the very end of the Japanese and Korean pages on a small phone the Kring logo (top left, an existing element) sits over the second speech bubble for the last few pixels of scroll; the same happens with the live pages' logo. Not changed.
- One console line "429 Too Many Requests" shows up now and then when many test loads run back to back (also with the production app); a single load of live or preview does not show it.

## Wording I am not sure of (no native speaker has read these pages)
1. New Thai lines (Thai, then English): "ผู้ชนะการแข่งประจำวัน" = "Daily race winner" (website winner card); "ท็อป 3 วันนี้" = "Today's top 3" and "ที่ 1 / ที่ 2 / ที่ 3" = "1st / 2nd / 3rd place" (app, guest prize peek).
2. Chat slide line on the new pages: 你用中文打字，对方看到的是泰语。 / आप हिंदी में लिखते हैं, वो थाई में पढ़ते हैं। / あなたが日本語で打つと、相手はタイ語で読める。 / 한국어로 쓰면 상대는 태국어로 읽어요. (all: "You type in <your language>, they read it in Thai.") The app's welcome tour now uses the same line (third round).
3. The small "or" badge between the two This or That pictures: Japanese and Korean show "or" (the app's それとも / 아니면 does not fit the round badge); Chinese 还是, Hindi या.
4. Luk thung: 泰国乡村歌 / लूक थुंग / ルークトゥン / 룩퉁.
5. Page description: "chat with built-in translation" (the English one says "in Thai or English").
6. Footer "For venues": 商家合作 / वेन्यू के लिए / 店舗の方へ / 매장 제휴.
7. Hindi reads a little formal in places (e.g. "हर किसी ने फ़ेस चेक पास किया है", "चैट जो खुद अनुवाद करती है").
8. Short swipe cue: Japanese "スワイプ", Korean "스와이프", Hindi "ऊपर स्वाइप", so it fits the small button.
9. App peek title in the four new languages: 今日比赛：前 3 名 / आज की रेस: टॉप 3 / 今日のレース：トップ3 / 오늘의 레이스: 톱 3 ("Today's race: top 3"). Added to src/v8/strings/x.<lang>.ts and, so a later regeneration keeps it, to the laptop word lists as ~/i18n_tools/tr/20_lang_picker.tsv.

## Left as it is, on purpose
- Pictures with words in them (Google Play badge, share picture) stay English. The data block for search engines (JSON-LD) is the English one. No Markdown twin (index.md) for the new pages.
- Ask BKK, blog, rules and legal pages stay Thai / English.
- Optional later: send a Chinese / Hindi / Japanese / Korean phone straight to its own page on first visit (today: English). One line in the page's language script.

## Where things are
- Code and tools: GitHub barbiepoppolive-lab/kringapp, branch lang-picker (from i18n-6lang @ d9c3ae7a).
- tools/site_lang_picker: build.py (generator), tr.py (all words), src/ (the live pages it starts from), out/ (what is laid over the site), lp_tree.sh (tree builder, copy at ~/lp_tree.sh on the laptop), qa/ (browser checks).
- To change a word: edit tr.py, run `python3 tools/site_lang_picker/build.py` (it stops if any English is left on a translated page), commit, then the go-live line.
