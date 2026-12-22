# Language picker: app button + six-language website (22 Dec 2026)

Status: built and tested on a TEST link only. Production is untouched (still deployment bf28a189, app bundle main-CBRQa6I4.js; kringapp.com/zh/ is still "not found").

## Preview links
- Whole build (site + app): https://8644c4ad.kringapp.pages.dev  (this link never changes)
- Same build by name: https://lang-picker.kringapp.pages.dev  (this name is taken over for a minute or two by an automatic upload whenever someone pushes to the branch; if it looks wrong, use the link above)
- New home pages: /zh/  /hi/  /ja/  /ko/   ·  App first screen: /app/

## What changed
A. App (branch lang-picker, files src/v8/LangPick.tsx + langPick.css, small hooks in TourStage, JoinPrompt, V5Sheets, KringAppV8)
- Welcome tour, step 1: a small dark pill at the top left (the mirror of Skip): a globe + the language's own name. Tap = the same six choices as Settings. Choosing one switches the app at once and is saved (same setLang / kr8_lang as Settings). It is on step 1 only (cold visitors and invited friends).
- A guest who lands on the join card first (shared Reel link) or on the sign-in sheet gets one quiet line at the foot (globe + language); the six chips open in place, as in Settings. Inside the tour's last step the line is left out (the tour covers the card there).
- A `?lang=` left in the address by a website link no longer undoes a language chosen in the app on the next reload (the app drops it from the address once a different language is chosen). This also fixes the same case for Settings.
- Nothing existing was moved or restyled.

B. Website (generator in tools/site_lang_picker; nothing in the app build)
- The TH / EN pill is now a picker on all six home pages: globe + the page's language in its own name; six choices drop under it. While the "Join free / Get the app" pill is in the top bar (after scrolling), the picker shrinks to the globe alone, because that pill was placed for the short TH / EN pill.
- New home pages /zh/ /hi/ /ja/ /ko/, made from the English page: same slides, pictures, layout and behaviour, only the words translated. Tab names, Ask BKK, Ring(s) and the parrots' lines that also exist in the app's welcome tour use the app's own wording.
- Each new page: its own lang, title, description, canonical to itself; hreflang among all six + x-default -> /en/ (also updated on / and /en/, and in sitemap.xml). Same security headers as /en/.
- Every join / web-app link on a new page carries the language (/app/?join=1&ref=home-en&lang=ja etc.). Google Play badge, the "App Store coming soon · iPhone? Use the web app" hint and the footer are all there, translated; footer links go to the existing Thai/English pages.
- / and /en/: only the picker (plus the hreflang lines and the new address of parrot.js / parrot.css so no phone keeps yesterday's copy).
- Choosing a language on the site saves the same choice the app reads, so the app opens in it too. A visitor who chose e.g. 日本語 and later opens kringapp.com is sent to /ja/. Phone-language detection is unchanged: Thai phone -> /, any other phone -> /en/.

## Go live (one line, on the laptop shell)
    bash ~/lp_tree.sh && bash ~/tq_deploy.sh /tmp/lp_site main
- The tree is /tmp/lp_site = today's production tree (/tmp/i18n_site) + the new /app/ build (main-BrRpwlfV.js) + the files in tools/site_lang_picker/out. lp_tree.sh rebuilds it from scratch each time; if the laptop's /tmp was wiped it re-fetches the branch and rebuilds the app first (a call is limited to about 170 s, so run the line again if it is cut short; finished steps are skipped).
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
- npx tsc --noEmit: clean. Test suite: 2,987 pass, 8 fail; the same 8 fail on the untouched live commit (d9c3ae7a) in this test machine (one is the known wallet test, the other 7 are old Local / Deals tests), so none comes from this change.

## Could not do
- A real invite link's first step (the inviter's card in the race): not opened, to avoid counting a fake visit on a real member's link. By measurement the button ends 46 px from the top and the race area starts at 56 px, so they do not meet; while the six choices are open they sit over the top of the race for that moment.
- No real phone, BlueStacks or iPhone Safari run; Chrome only. Chinese/Japanese headlines are built to break by phrase in Safari too; the parrots' lines break by phrase in Chrome and normally in Safari.
- The three validator fixture scripts named in CLAUDE.md are not in this repository.
- One console line "429 Too Many Requests" shows up now and then when many test loads run back to back (also with the production app); a single load of live or preview does not show it.

## Wording I am not sure of (no native speaker has read these pages)
1. Chat slide: the parrot's line keeps the app's own wording ("you type in Thai, they read it in English") while the sample chat on each new page shows the Thai message translated into that page's language.
2. The winner pop-up on the Rings slide: the new pages say "Daily race winner". The English and Thai pages still say "Won last week's board · paid as TrueMoney" (old weekly wording inside parrot.js, left alone because / and /en/ were to change in the picker only). Worth fixing in a follow-up.
3. The small "or" badge between the two This or That pictures: Japanese and Korean show "or" (the app's それとも / 아니면 does not fit the round badge); Chinese 还是, Hindi या.
4. Luk thung: 泰国乡村歌 / लूक थुंग / ルークトゥン / 룩퉁.
5. Page description: "chat with built-in translation" (the English one says "in Thai or English").
6. Footer "For venues": 商家合作 / वेन्यू के लिए / 店舗の方へ / 매장 제휴.
7. Hindi reads a little formal in places (e.g. "हर किसी ने फ़ेस चेक पास किया है", "चैट जो खुद अनुवाद करती है").
8. Japanese swipe cue is the short "スワイプ" / Korean "스와이프" / Hindi "ऊपर स्वाइप", so it fits the small button.

## Left as it is, on purpose
- Pictures with words in them (Google Play badge, share picture) stay English. The data block for search engines (JSON-LD) is the English one. No Markdown twin (index.md) for the new pages.
- Ask BKK, blog, rules and legal pages stay Thai / English.
- Optional later: send a Chinese / Hindi / Japanese / Korean phone straight to its own page on first visit (today: English). One line in the page's language script.

## Where things are
- Code and tools: GitHub barbiepoppolive-lab/kringapp, branch lang-picker (from i18n-6lang @ d9c3ae7a).
- tools/site_lang_picker: build.py (generator), tr.py (all words), src/ (the live pages it starts from), out/ (what is laid over the site), lp_tree.sh (tree builder, copy at ~/lp_tree.sh on the laptop), qa/ (browser checks).
- To change a word: edit tr.py, run `python3 tools/site_lang_picker/build.py` (it stops if any English is left on a translated page), commit, then the go-live line.
