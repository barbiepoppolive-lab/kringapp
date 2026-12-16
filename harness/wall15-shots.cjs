/** 15 Dec QA (dev only): screenshots of the This or That wall v2 against a running `vite` dev server (arg 1 = base URL, arg 2 = out dir). */
const path = require('path');
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:5611';
const out = process.argv[3] || '.';
const P = (f) => `/harness/img/${f}`;
const vote = (pick) => ({ kind: 'pair', q_en: 'Tonight: rooftop bar or river walk?', q_th: 'คืนนี้ รูฟท็อปบาร์ หรือ เดินริมแม่น้ำ?',
  a_en: 'Rooftop bar', a_th: 'รูฟท็อปบาร์', a_img: 'tot-rooftop-bar.jpg', b_en: 'River walk', b_th: 'เดินริมแม่น้ำ', b_img: 'tot-river-walk.jpg',
  c_en: null, c_th: null, img: null, pick, pct: pick ? { a: 58, b: 42, n: 31 } : null });
const presets = {
  a: [{ k: 'a1', en: 'The city lights', th: 'ไฟเมือง' }, { k: 'a2', en: 'Good music, good crowd', th: 'เพลงดี คนดี' }, { k: 'a3', en: 'Dressing up for once', th: 'ได้แต่งตัวบ้าง' }],
  b: [{ k: 'b1', en: 'The breeze', th: 'ลมเย็น' }, { k: 'b2', en: 'Easy to talk', th: 'คุยกันง่าย' }, { k: 'b3', en: 'Free and chill', th: 'ฟรีและชิล' }],
};
const R = (id, pick, ups, name, photo, en, extra = {}) => ({ id, pick, key: null, own_words: true, ups, mine: false, upvoted: false, name, photo: photo ? P(photo) : null, en, th: en, ...extra });
const REASONS = [
  R('r1', 'a', 9, 'Ploy', 'ploy.jpg', 'Sunset at 6, skyline at 7. Best free show in Bangkok'),
  R('r2', 'a', 5, 'Nat', 'nat.jpg', 'You meet people at a bar. On a walk you just meet mosquitoes'),
  R('r3', 'a', 3, 'Yui', 'yui.jpg', 'Live jazz on Friday and nobody checks their phone'),
  R('r4', 'a', 1, 'Ton', 'ton.jpg', 'The view does the talking when the date is awkward'),
  R('r5', 'b', 8, 'Mint', 'mint.jpg', 'River breeze beats aircon. And you can actually hear each other'),
  R('r6', 'b', 4, 'Aom', 'aom.jpg', 'Golden hour on the water, then street music by the pier'),
  R('r7', 'b', 2, 'Lena', 'lena.jpg', 'Slow walks are where the best talks happen'),
  R('r8', 'b', 1, 'Minjun', 'minjun.jpg', 'No dress code, no bill shock, just vibes'),
];
function bodies(pick, myText) {
  const reasons = REASONS.map((r) => ({ ...r }));
  if (pick && myText) reasons.push({ id: 'me', pick, key: null, own_words: true, ups: 2, mine: true, upvoted: false, name: 'Fah', photo: P('mint.jpg') === '' ? null : '/harness/img/ploy.jpg', en: myText, th: myText });
  if (pick) reasons.find((r) => r.id === (pick === 'a' ? 'r2' : 'r6')).upvoted = true;
  const rs = { day: '2026-12-15', voted: !!pick, my_pick: pick, presets, reasons };
  return {
    kr8_tasks_today: { on: true, day: '2026-12-15', verified: true, max: 11, rings_today: 1, tasks: [{ id: 'vote', rings: 1, done: !!pick, claimed: !!pick, vote: vote(pick) }] },
    kr8_task_vote_who: [], kr8_task_reasons_today: rs, kr8_task_reason: rs, kr8_task_reason_up: rs, kr8_task_reason_text: rs,
    kr8_task_streak: { current: 0, best: 0, days: 0, hits: 0, through: null, last: [] },
    kr8_task_vote: { on: true, day: '2026-12-15', verified: true, max: 11, rings_today: 1, tasks: [{ id: 'vote', rings: 1, done: true, claimed: true, vote: vote(pick || 'a') }] },
  };
}
if (process.argv[4] !== 'wallet') (async () => {
  const browser = await chromium.launch();
  const mk = async (state) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1 playwright-qa' });
    const page = await ctx.newPage();
    await page.route('**/rest/v1/rpc/**', (route) => {
      const fn = route.request().url().split('/rpc/')[1].split('?')[0];
      const b = bodies(state.pick, state.my)[fn];
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b === undefined ? null : b) });
    });
    page.on('pageerror', (e) => console.log('PAGEERR', e.message));
    await page.goto(`${base}/harness/wall15.html?lang=en`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    return { page, ctx };
  };
  // (a) before the vote
  { const { page, ctx } = await mk({ pick: null }); await page.screenshot({ path: path.join(out, 'a_before.png') }); await ctx.close(); }
  // (b) tap a side -> the reveal, then my side grows with the Why? prompt (no reason of mine yet)
  { const st = { pick: null }; const { page, ctx } = await mk(st);
    st.pick = 'a';
    await page.locator('.toth-side[data-side="a"]').click();
    await page.waitForTimeout(2600);
    await page.evaluate(() => { const c = document.querySelector('.tos-ask .tor-chips'); if (c) c.scrollLeft = 9999; });
    await page.waitForTimeout(300);
    await page.locator('.tos-ask .tor-chip.own').click();
    await page.waitForTimeout(400);
    await page.locator('.tos-ask .tor-in').fill('Rooftop first, river after. Why choose?');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, 'b_prompt.png') }); await ctx.close(); }
  // (c) side a with my own reason (later visit)
  { const { page, ctx } = await mk({ pick: 'a', my: 'Rooftop first, river after. Why choose?' }); await page.waitForTimeout(1200); await page.screenshot({ path: path.join(out, 'c_wall_a.png') }); await ctx.close(); }
  // (d) side b
  { const { page, ctx } = await mk({ pick: 'b', my: 'The breeze and good company, that is all I need' }); await page.waitForTimeout(1200); await page.screenshot({ path: path.join(out, 'd_wall_b.png') }); await ctx.close(); }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
// (e) the wallet top card under the daily race (separate run: node harness/wall15-shots.cjs <base> <out> wallet)
if (process.argv[4] === 'wallet') (async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone) Safari playwright-qa' });
  const page = await ctx.newPage();
  const day = '2026-12-15';
  const B = {
    kr8_daily_rules_v2: true, kr8_rv_rules: { daily_rules_v2: true }, kr8_rings_rules: { daily2_seats: 14, daily2_full_seats: 5, ...Object.fromEntries([150, 100, 70, 50, 40, 30, 25, 20, 15, 10, 10, 10, 10, 10].map((v, i) => [`daily2_thb_${i + 1}`, v])) },
    kr8_race_today: { on: true, day, closes_at: `${day}T13:00:00Z`, final: false, rows: [], climber: null, me: { rank: 4, points: 46, next_rank: 3, to_next: 6, rings: 46, thb: 50, rt: 46 } },
    kr8_saved_balance: { balance_thb: 120, cashout_min_thb: 300, can_cash_out: false, history: [] },
  };
  await page.route('**/rest/v1/rpc/**', (route) => { const fn = route.request().url().split('/rpc/')[1].split('?')[0]; route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(B[fn] === undefined ? null : B[fn]) }); });
  page.on('pageerror', (e) => console.log('PAGEERR', e.message));
  await page.goto(`${base}/harness/wall15.html?lang=en&item=wallet`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(out, 'e_wallet.png') });
  await browser.close();
})();
