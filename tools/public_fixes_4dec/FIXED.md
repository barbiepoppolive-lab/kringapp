# Public fixes, 4 Dec 2026 (visual audit of the logged-out pages and sign-up)

Branch `public-fixes-4dec`, pushed, NOT merged, NOT deployed. It is rebased on the latest origin/release2-4dec (66f8555: Helper A's
"no public counts" fix and the This or That "Kring twin" commits) with no conflicts. Two commits: the audit fixes, then the founder's 22:25 website addition (section at the end).

Count: 27 fixed, 3 partly fixed, 4 not fixed (2 belong to Helper A, 1 is intended, 1 needs a new photo).

Tests: `npx tsc --noEmit` clean. Vitest before: 12 failed, 2,243 passed. After the rebase: 10 failed, 2,255 passed. All 10 are
old failures (Helper A's commit fixed 2 of the old 12); none is new. 8 new tests in `src/v8/publicFixes4dec.test.tsx`. The fixture suites named in CLAUDE.md (`packages/validator/...`)
do not exist in this repo, so there was nothing to run for them.

Screens: Playwright, 390x844 and 360x740 at 2x, EN and TH, desktop 1280x800, Slow 3G (2 s latency, 50 kB/s, gzip) and offline to
online. Supabase was intercepted: only public read calls went through; sign-in, verify, logs, link_visits and every write
were answered by the test. No account, email or database write. Sign-up steps were shot in the repo's own funnel harness
(real components, real CSS).

| # | Sev | Status | What changed |
|---|---|---|---|
| 1 | high | fixed | New `src/v8/imgRetry.ts` (+ `imgRetry.css`), started in `src/v6/main.tsx`. Failed landing, This or That, faces and say-hi photos are hidden (no broken icon) over a soft Bangkok-dusk gradient. They retry after 1.5 s, 3 s, 6 s and so on (8 tries), and again at once on `online`, when the tab comes back, and on the offline banner's Retry. The hero has a 480-byte blurred skyline under the photo, so it is never black. Checked: 0 broken photos after offline to online (EN and TH). |
| 2 | high | fixed | A plain-HTML landing (`#kr-shell` in `index.html`) for signed-out first-time visitors: headline, subtitle, ฿1,600 line, Join, Google, Email and Explore, in one language. The app's CSS now loads after it (`kringCssLate` in `vite.config.ts`). Measured on Slow 3G: shown at 2.2 s (before: rings spinner, then a bare feed at 25 s). A tap before the app is ready is kept and done by the app; checked that Email opened the email sign-in. The app's landing replaces it when ready (`landingShell.ts`). The host landing no longer waits for a Reel-link signing call. |
| 3 | high | Helper A (now in this branch) | "+N joined" was Helper A's; their commit 3dbdde1 is under mine after the rebase. My after-shots were taken before that, so they still show "+N joined". |
| 4 | high | fixed | `hostLanding.ts`: the host photo's brightness is measured where the circle crops it. Too dark (member 783's photo, average brightness 19 to 24 out of 255) means the next eligible host is used, up to 4 tries; if all are dark, a letter shows instead of a photo. |
| 5 | high | fixed | Desktop (600 px and wider): the landing is a 440 px column over the full-bleed blurred skyline (`inviteWelcome.css`); the Explore sheet stays in the column. The plain-HTML landing does the same. |
| 6 | high | fixed | "You're in" (`JoinedMoment`) is now a final card over the dimmed city: rings, "You're in!", the hello line, the prize line, then "Next: find your Bangkok twin" with **Play today's This or That** (opens Ask, where today's card is) and **Watch Reels**. One language at a time. |
| 7 | high | fixed (as asked) | No raw "#—": with no number, the card's corner number and the "You're a Bangkok local #" line are hidden; the share card image too. The number stays on the card when there is one (locked "level + ID"). See "Where #N shows" below. |
| 8 | med | fixed | The wrong-code message sits right under the code box, in soft red. New wording: "That code is wrong or has expired. Check the newest email, or tap Resend." (TH: "รหัสไม่ถูกต้องหรือหมดอายุแล้ว ดูอีเมลฉบับล่าสุด หรือกด “ส่งใหม่”" = "Code is wrong or expired. Check the newest email, or tap 'Resend'"; zh, ja, ko and hi updated too). The spam tip and "New code sent" sit under the help line. |
| 9 | med | fixed | "Resend" and "Use a different email" are underlined links like the others. While Resend waits its 60 s it is a dotted, faded link (the founder's no-countdown rule is kept). |
| 10 | med | fixed | "Please choose Female, Male or Kathoey." now replaces the note under the "I am" buttons (in red), and the buttons scroll into view. Nothing shows at the bottom any more. |
| 11 | med | fixed | The greyed "Add your photo first" button can be tapped now (`aria-disabled`): the photo spot gives a small shake (an outline when reduced motion is on), scrolls into view, and "Add a photo where your face is clearly visible." shows under the card. |
| 12 | med | fixed | One number everywhere: 10 seconds. That is the true length of the server check: 3 photos with 3-2-1 countdowns and turn pauses take about 9 s, plus 1 to 2 s for the answer. Every "5-second" and "20-second" face-check line was changed in EN, TH, zh, ja, ko and hi (about 140 lines, two duplicate keys removed). Camera "at least 5 seconds" and the old admin lines were left alone. |
| 13 | med | fixed | Face check intro: the join steps sit at the top beside the ✕, like every other step, and the big gap is gone. The waiting "Agree and start" is readable grey on grey (no longer faint purple). |
| 14 | med | partly (report) | I checked the logic: there is ONE selfie. "Take selfie & say hi" saves the consent, so the face check opens straight on the camera, and the intro with the second tick never shows in this flow. The audit's S4 and S5 shots came from different paths. The waiting "Take selfie & say hi" button contrast is fixed. The timing copy now matches (10 s). |
| 15 | med | fixed (site file) | Privacy TH title: `นโยบาย<wbr>ความเป็นส่วนตัว`, breaking between words only, a little smaller on phones. The page's consent quote now says "ของกริ๊ง!" (matches bug 32). |
| 16 | med | fixed | Offline banner "ลองใหม่" ("Try again") never wraps (no-wrap, 32 px tall), and its Retry also reloads failed photos. |
| 17 | med | fixed (site file) | /rules/ hero: a soft dark scrim behind the text, a darker pill and a shadowed, lighter warning line. Readable at 360 TH. |
| 18 | med | fixed | Reel captions in EN mode no longer flash the Thai original. A quiet one-line placeholder shows while the translation loads (up to 9 s, then the original, as in Ask). |
| 19 | med | partly | Tiles now crop to the face (top of the photo, not the middle, so no hands or bodies), and too-dark tiles are dropped. A back view or a building used as a profile photo would still pass. The full fix is server side: `kr8_meet_faces` should also require `photo_check = 'ok'`. I did not write or apply that migration (no DB changes without the founder). |
| 20 | med | not fixed (content) | The "$Jasmines$" Reel has TikTok's own UI baked into the video. It needs a content decision: hide or demote that Reel in admin, and drop it from the home reels row. No code change. |
| 21 | med | fixed | Subtitle: more ink behind it, a stronger shadow, near-white text. The Thai title is smaller at 360 or less, so the CTA rises. |
| 22 | low | fixed | The faces row keeps its place with placeholder tiles while it loads, then fades in (no jump). The pill's "+N" jump goes away with Helper A's fix. |
| 23 | low | not fixed (intended) | No "Visiting Bangkok? Likes count ×2" in Thai is on purpose: the code says "not in Thai mode" (onboarding v2 decision). Ask the founder if he wants it. |
| 24 | low | fixed | Invisible 44 px tap pads around the Reels / รีล ("Reels") tabs, the location chip, the caption "more" and the rail "More". The look is unchanged. |
| 25 | low | fixed (site file) | Home EN and TH: footer links are 44 px tall; the "ไทย" / "EN" switch is 44x44. |
| 26 | low | fixed (site file) | The sticky "Open Kring · free" sits on a soft fade, so text no longer shows cut in half behind it. |
| 27 | low | fixed (site file) | TH home: "กด Say hi จากรีล" became "กด ทักทาย จากรีล" ("Tap Say hi from a Reel", using the app's Thai label). |
| 28 | low | fixed (site file) | `app_ask_live_en.jpg` and `app_ask_live_th.jpg` retouched: "^ 0 · 7 answers" and the answer's "^ 1" removed. The HTML points to them with `?v=4dec`. |
| 29 | low | not fixed | The blurred rectangle is baked into the AI photo `cafe2.jpg`. My retouches looked worse, so the photo needs replacing. The same photo also carries an AI-generator sparkle mark in the bottom-right corner, which I left as it is. |
| 30 | low | fixed | "✨" stays with "shine" (no-break space, EN and TH). The card's level line keeps "LV1 Newcomer" and "→ Explorer" together and wraps evenly. |
| 31 | low | fixed | The empty-email message sits in a slot that is always there under the email box (with a red outline), so the sheet no longer jumps. |
| 32 | low | fixed | TH consent: "ฉันยอมรับกติกาและนโยบายของกริ๊ง!" ("I agree to Kring's rules and policies", brand written as กริ๊ง!). |
| 33 | low | fixed (site file) | 404 in one language (from ?lang, the saved app language, or the phone). EN: "Page not found" + "Open Kring" + "Home". TH: "ไม่พบหน้านี้" ("Page not found") + "เปิดกริ๊ง!" ("Open Kring") + "หน้าแรก" ("Home"). |
| 34 | low | partly | The 429 is **not Supabase**: it is Open-Meteo (the weather), from `api.open-meteo.com`. The weather is now asked 6 s after start, kept for 30 min, and not asked again for 15 min after a refusal. A brand-new visitor whose network address Open-Meteo is already limiting can still get one 429 (it is their limit, by address). |

## Where "#N" (the member number) still shows, for the founder's call
- The Kring card itself, top-right corner (`NeonCard` `.kx-id`, `src/v8/V5KxCard.tsx`): on the card step, the "Card minted!" screen and the Me card. Locked "level + ID"; only hidden when there is no number.
- "Card minted!" line: "You're a Bangkok local **#00822**" (`.kx-mt-st`).
- Edit card screen chips: "⚡ LV · #00822" (`.kx-cover-chips`).
- The shareable card image (`src/v8/V5ShareCard.tsx`, `.sc-no` and the drawn PNG): **this is the public one**. Anyone who sees a shared card sees the join number.
- Me header sub-line "Area · #822" when no "since" date (`src/v8/MeV2.tsx` line 67).
- Profile builder finish screen (`src/v8/V5Build.tsx` line 257).
- Invite codes contain the number (`k00114`, `host-822` in `?ref=`), visible in every shared link.

## Site files (not in the app build)
The home page, privacy, rules and 404 live in the live site tree (`~/ksite_r2` on the laptop VM, hard-linked to `~/ksite_gt`), not
in this repo, so nothing there was touched. The fixed copies are in the branch at `tools/public_fixes_4dec/site/` and on the laptop at
`bus/drop/public_fixes_4dec/site_after/` (originals in `site_before/`): `index.html`, `en/index.html`, `privacy.html`,
`rules/index.html`, `404.html`, `assets/home/app_ask_live_en.jpg`, `assets/home/app_ask_live_th.jpg`. To deploy later, copy them into
a fresh site tree with `cp` (new files, never edit the hard-linked tree in place).

## Files (app)
New: `src/v8/imgRetry.ts`, `src/v8/imgRetry.css`, `src/v8/landingShell.ts`, `src/v8/publicFixes4dec.test.tsx`.
Changed: `index.html`, `vite.config.ts`, `src/v6/main.tsx`, `src/v8/KringAppV8.tsx`, `V5InviteWelcome.tsx`, `inviteWelcome.css`,
`hostLanding.ts`, `onbFun.tsx/.css`, `onbV2.tsx/.css`, `V5Sheets.tsx`, `V5KxCard.tsx`, `V5Gender.tsx`, `V5ShareCard.tsx`,
`V5Verify.tsx`, `V5VerifyAws.tsx`, `verify.css`, `V5Go.tsx`, `rv4.css`, `v8Data.ts`, string files (face-check number), `funnelHarness.tsx`
(harness only), plus 4 test files updated for the new copy and the tappable waiting button.

### For Helper B (This or That rebuild): exact lines I touched near your area
- `src/v8/V5InviteWelcome.tsx`: one import line (`landingShell`); one new `useEffect` after `const look = …` (shell hand-over);
  the `.iw4-sky` span (now `data-bg-src` + a layered background); the `.iw4-rr` tiles and the `.iw4-pkr` tiles (layered
  background); a `meetLoading` prop on `InviteWelcome` and one `p.meetLoading ? …` branch after the faces strip. **The `.iw4-tot`
  section, the `.iw4-side` buttons, `onTotPick`, `tot2.tsx` and `TwinJoinSheet` were not touched.**
- The photo retry is global (`imgRetry.ts`, scope `#inviteWelcome, #twinJoin, #totLand, #totTease, #totCard, #firstHello, .iw4,
  .t2, .toth, [data-img-retry]`), so your new t2-* photos get retry and the dusk placeholder with no markup change. `imgRetry.css`
  gives `.t2-side` and `.t2-thumb` the dusk gradient as a background.
- `src/v8/KringAppV8.tsx`: the `ivMeet` state (now `null` while loading), a new `ivNone` state + the shell hand-over effect
  right after `useEffect(() => { if (signedIn) setIvMode(null); }, [signedIn]);`, three `setIvNone(true)` lines in the
  invite-landing effect, the `InviteWelcome` props line (`meet={ivMeet || []} meetLoading=…`), and the `JoinedMoment` call.

## Founder addition (4 Dec 22:25): the website matches today's app

Done in the same branch, still not deployed. Website copies are in `tools/public_fixes_4dec/site/` and on the laptop in
`bus/drop/public_fixes_4dec/site_after/` (originals in `site_before/`).
Checked at 390, 360 and 1280, EN and TH: home, partners, locals, delete-account, rules, privacy, about, 404. Boards:
`before_after_11.jpg` to `before_after_14.jpg`.

1. **No small public numbers.**
   - Locals sample Connectors board: "Mint · 6 active friends" and the rest are now names only (EN and TH).
   - Ask BKK mock image: the "0 · 7 answers" counts are removed (bug 28).
   - App share card image: no "#00822" any more (`V5ShareCard.tsx`, the drawn image and the file name `kring-card.png`). The in-app card keeps level + ID.
   - "+N joined" and "N votes today": Helper A's commit (now in this branch).
   - Searched the whole live site tree, the Markdown twins and the OG function: no member counts. The OG share image (`/assets/home/og.jpg`, "Bangkok is better with friends") and `functions/_lib/profilelink.js` carry no numbers.
   - The rules / locals texts "joined via your link" explain how Rings work; they are not counts, so they stay.
2. **"Bangkok twin" → "Kring twin" (TH แฝดกริ๊ง).**
   - The app's plain-HTML landing and the /app/ OG and Twitter tags. Helper B's branch changes the React landing to the same words.
   - Home TH and EN: page title, OG and Twitter tags, the sub-line, and the Markdown twins.
   - Rules (HTML and .md): "vote twin" → "Kring twin".
   - The website had no "Bangkok twin" before.
3. **Deals tab → Treasure (TH สมบัติ).** No website text names the tab. The only place was the bottom tab bar in the Ask BKK phone mock on
   the home page: `app_ask_live_en.jpg` now says "Treasure", `app_ask_live_th.jpg` "สมบัติ" ("Treasure"). The icon is unchanged:
   Helper C owns the real tab. Generic "deals" in partner copy was left alone.
4. **Old copy.** Searched for "Got a plan? Find someone to go with" / "มีแผนไหม? หาคนไปด้วยกัน", "launching 1 Dec", "meet locals" and
   "Do Thailand with a local": none is on the live site any more. The new voice was added where the visitor first looks: home sub-line
   (Kring twin) and the home fine print (win up to ฿1,600 every week). The opening ring animation and the café / venue side are untouched.
5. **Website audit bugs:** 15, 17, 25, 26, 27, 28, 33 above. Partners, locals and delete-account were already clean in the audit;
   I re-checked them at 1280 and saw nothing to change.

### Every changed string on the website and in the app's meta tags
| File | Before | After | Why |
|---|---|---|---|
| index.html | `<p class="sub">คนไทยและต่างชาติ ที่ชอบที่เดียวกับคุณ</p>` (= "Thai and foreign, people who love the same places as you") | `<p class="sub">เลือกอันนี้หรืออันนั้น แล้วเจอแฝดกริ๊งของคุณ</p>` (= "Pick this or that, then find your Kring twin") | Kring twin, current voice |
| index.html | `<p class="fine">ฟรี · 18+ · เข้าด้วย LINE หรืออีเมล</p>` (= "Free · 18+ · sign in with LINE or email") | `<p class="fine">ฟรี · 18+ · ลุ้นรางวัลสูงสุด ฿1,600 ทุกสัปดาห์</p>` (= "Free · 18+ · win up to ฿1,600 every week") | prize line (win up to ฿1,600) in hero and end section (×2) |
| index.html | `<title>กริ๊ง! (Kring) · หาเพื่อนใหม่ผ่านรีลสั้น แอปฟรีในไทย` (= "Kring · make new friends through short Reels, free app in Thailand") | `<title>กริ๊ง! (Kring) · หาเพื่อนใหม่ เจอแฝดกริ๊งของคุณ แอปฟรีในไทย` (= "Kring · make new friends, find your Kring twin, free app in Thailand") | page title |
| index.html | `content="กริ๊ง! · หาเพื่อนใหม่ผ่านรีลสั้น"` (= "Kring · make new friends through short Reels") | `content="กริ๊ง! · หาแฝดกริ๊งของคุณ ได้เพื่อนใหม่"` (= "Kring · find your Kring twin, make new friends") | OG + Twitter title (×2) |
| index.html | `content="ดูรีลจากคนจริง ทักทาย ได้เพื่อนใหม่ ฟรี · 18+"` (= "Watch Reels from real people, say hi, make new friends. Free · 18+") | `content="เลือกอันนี้หรืออันนั้น เจอแฝดกริ๊ง ทักทาย ได้เพื่อนใหม่ ลุ้นสูงสุด ฿1,600 ทุกสัปดาห์ · ฟรี · 18+"` (= "Pick this or that, meet your Kring twin, say hi, make new friends. Win up to ฿1,600 every week · free · 18+") | OG + Twitter description (×2) |
| en/index.html | `<p class="sub">Thai and foreign. People who love the same places as you.</p>` | `<p class="sub">Pick this or that and find your Kring twin: people who love the same places as you.</p>` | Kring twin, current voice |
| en/index.html | `<p class="fine">Free · 18+ · Sign in with LINE or email</p>` | `<p class="fine">Free · 18+ · Win up to ฿1,600 every week</p>` | prize line in hero and end section (×2) |
| en/index.html | `<title>Kring · Make new friends through Reels in Thailand` | `<title>Kring · Make new friends in Thailand, find your Kring twin` | page title |
| en/index.html | `content="Kring · Make new friends through Reels"` | `content="Kring · Find your Kring twin, make new friends"` | OG + Twitter title (×2) |
| en/index.html | `content="Watch Reels from real people. Say hi. Make new friends. Free · 18+."` | `content="Pick this or that, meet your Kring twin, say hi, make new friends. Win up to ฿1,600 every week. Free · 18+."` | OG + Twitter description (×2) |
| en/index.md | `Thai and foreign members who love the same places as you. Watch Reels` | `Pick this or that and find your Kring twin: Thai and foreign members who love the same places as you. Watch Reels` | Kring twin (Markdown twin of the home page) |
| en/index.md | `Free · 18+ · sign in with LINE or email.` | `Free · 18+ · win up to ฿1,600 every week.` | prize line |
| index.md | `คนไทยและต่างชาติที่ชอบที่เดียวกับคุณ ดูรีลจากสมาชิกจริงทั่วไทย แล้วกด Say hi ได้ในแตะเดียว` (= "Thai and foreign members who love the same places as you… tap Say hi") | `เลือกอันนี้หรืออันนั้น เจอแฝดกริ๊งของคุณ คนไทยและต่างชาติที่ชอบที่เดียวกับคุณ ดูรีลจากสมาชิกจริงทั่วไทย แล้วกด ทักทาย ได้ในแตะเดียว` (= "Pick this or that, find your Kring twin… tap ทักทาย (Say hi)") | Kring twin + Thai "ทักทาย" (Markdown twin) |
| rules/index.html | `say hi to a vote twin` | `say hi to your Kring twin` | vote twin -> Kring twin |
| rules.md | `say hi to a vote twin` | `say hi to your Kring twin` | vote twin -> Kring twin |
| rules/index.html | `ทักแฝดโหวต` (= "say hi to your vote twin") | `ทักแฝดกริ๊ง` (= "say hi to your Kring twin") | vote twin -> Kring twin (TH) |
| rules/index.html | `>โหวตแล้วทักแฝด ›<` (= "Vote, then say hi to your twin ›") | `>โหวตแล้วทักแฝดกริ๊ง ›<` (= "Vote, then say hi to your Kring twin ›") | vote twin -> Kring twin (TH link) |
| locals/index.html | `Mint · 6 active friends</span><span data-l="th">มิ้นท์ · เพื่อนที่ใช้งานจริง 6 คน` (sample name + "N active friends" in Thai → name only) | `Mint</span><span data-l="th">มิ้นท์` (sample name + "N active friends" in Thai → name only) | sample board: no "N active friends" numbers |
| locals/index.html | `Ploy · 5 active friends</span><span data-l="th">พลอย · เพื่อนที่ใช้งานจริง 5 คน` (sample name + "N active friends" in Thai → name only) | `Ploy</span><span data-l="th">พลอย` (sample name + "N active friends" in Thai → name only) | sample board: no "N active friends" numbers |
| locals/index.html | `Aom · 4 active friends</span><span data-l="th">อ้อม · เพื่อนที่ใช้งานจริง 4 คน` (sample name + "N active friends" in Thai → name only) | `Aom</span><span data-l="th">อ้อม` (sample name + "N active friends" in Thai → name only) | sample board: no "N active friends" numbers |
| locals/index.html | `Marcus · 3 active friends</span><span data-l="th">มาร์คัส · เพื่อนที่ใช้งานจริง 3 คน` (sample name + "N active friends" in Thai → name only) | `Marcus</span><span data-l="th">มาร์คัส` (sample name + "N active friends" in Thai → name only) | sample board: no "N active friends" numbers |
| app: index.html | `h: 'หาแฝดกรุงเทพฯ ของคุณ'` (= "Find your Bangkok twin") | `h: 'หาแฝดกริ๊งของคุณ'` (= "Find your Kring twin") | plain landing shell headline (matches Helper B) |
| app: index.html | `h: 'Find your Bangkok twin'` | `h: 'Find your Kring twin'` | plain landing shell headline (matches Helper B) |
| app: index.html | `<meta property="og:title" content="Kring · กริ๊ง! Share your Bangkok" />` | `<meta property="og:title" content="Kring · กริ๊ง! Find your Kring twin" />` | /app/ OG title |
| app: index.html | `<meta name="twitter:title" content="Kring · กริ๊ง! Share your Bangkok" />` | `<meta name="twitter:title" content="Kring · กริ๊ง! Find your Kring twin" />` | /app/ Twitter title |
| app: index.html | `<meta property="og:description" content="ทำการ์ด โพสต์รีล ได้เพื่อนใหม่ในกรุงเทพฯ · Make a card. Post a Reel. Make new friends in Bangkok." />` | `<meta property="og:description" content="เลือกอันนี้หรืออันนั้น เจอแฝดกริ๊ง ได้เพื่อนใหม่ ลุ้นสูงสุด ฿1,600 ทุกสัปดาห์ · Pick this or that, find your Kring twin` (= "Pick this or that, find your Kring twin… tap ทักทาย (Say hi)") | /app/ OG description |
| app: index.html | `<meta name="twitter:description" content="Make a card. Post a Reel. Make new friends in Bangkok." />` | `<meta name="twitter:description" content="Pick this or that, find your Kring twin, make new friends in Bangkok. Win up to ฿1,600 every week." />` | /app/ Twitter description |
| app: src/v8/V5ShareCard.tsx | `          {cardNo(p.no) !== '#—' ? <span className="sc-no" data-sc="no">{cardNo(p.no)}</span> : null}` | `          {/* 4 Dec (founder, 22:25): the shared card image is public: no member number on it (the in-app card keeps level + ID) */}` | share card: no #N |
| app: src/v8/V5ShareCard.tsx | `    if (cardNo(p.no) !== '#—') g.fillText(cardNo(p.no), W - 80, 122);   // 4 Dec (audit bug 7): never a raw "#—"` | `    // 4 Dec (founder, 22:25): no member number on the public share image` | share card image: no #N |
| app: src/v8/V5ShareCard.tsx | ``kring-card-${cardNo(p.no).replace('#', '')}.png`` | `'kring-card.png'` | share file name without the number || index.html (home TH) | `กด Say hi จากรีลหรือคำตอบที่ชอบ` (= "Tap Say hi from a Reel or an answer you like") | `กด ทักทาย จากรีลหรือคำตอบที่ชอบ` (same meaning, Thai "Say hi") | bug 27, one language |
| privacy.html | `<h1>นโยบายความเป็นส่วนตัว</h1>` (= "Privacy policy") | `<h1 class="th-title">นโยบาย<wbr>ความเป็นส่วนตัว</h1>` | bug 15, break between words |
| privacy.html | `“ฉันยอมรับกติกาและนโยบายของ Kring”` (= "I agree to Kring's rules and policies") | `“ฉันยอมรับกติกาและนโยบายของกริ๊ง!”` (same, brand in Thai) | matches the app (bug 32) |
| 404.html | `ไม่พบหน้านี้` + `Page not found` + `หน้าแรก · Home (TH)` / `Home (EN)` / `Kring app` | EN: `Page not found` · `This page moved or never existed.` · `Open Kring` · `Home`. TH: `ไม่พบหน้านี้` ("Page not found") · `หน้านี้ย้ายไปแล้ว หรือไม่มีอยู่จริง` ("This page moved or never existed") · `เปิดกริ๊ง!` ("Open Kring") · `หน้าแรก` ("Home") | bug 33, one language |
| assets/home/app_ask_live_en.jpg | `^ 0  7 answers`, `M.n · ^ 1`, tab `Deals` | counts removed, tab `Treasure` | numbers + tab rename |
| assets/home/app_ask_live_th.jpg | `^ 0  7 คำตอบ` ("7 answers"), `M.n · ^ 1`, tab `ดีล` ("Deals") | counts removed, tab `สมบัติ` ("Treasure") | numbers + tab rename |
| app src/v8/V5ShareCard.tsx | `#00822` on the shared card image | (nothing) | no member number on a public image |
