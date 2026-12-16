/** patch13 QA (dev only): proof screenshots for the 15 Dec live-test faults against a running `vite` dev server (arg 1 = base URL, arg 2 = out dir). */
const path = require('path');
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:5611';
const out = process.argv[3] || '.';
const day = '2026-12-15';
const vote = (pick) => ({ kind: 'pair', q_en: 'A tourist asks you the way. Walk them there or point the way?', q_th: 'นักท่องเที่ยวถามทาง พาไปส่ง หรือ ชี้ทาง?',
  a_en: 'Walk them there', a_th: 'พาไปส่ง', a_img: 'tot-river-walk.jpg', b_en: 'Point the way', b_th: 'ชี้ทาง', b_img: 'tot-rooftop-bar.jpg',
  c_en: null, c_th: null, img: null, pick, pct: pick ? { a: 58, b: 42, n: 31 } : null });
const presets = { a: [{ k: 'a1', en: 'I get to practise English', th: 'ได้ฝึกภาษาด้วย' }, { k: 'a2', en: 'Safer for them', th: 'ปลอดภัยกว่า' }, { k: 'a3', en: 'Making a friend', th: 'ได้เพื่อนใหม่' }],
  b: [{ k: 'b1', en: 'I am busy too', th: 'ฉันก็รีบ' }, { k: 'b2', en: 'Maps work fine', th: 'แผนที่ก็ใช้ได้' }, { k: 'b3', en: 'Stranger safety', th: 'ระวังคนแปลกหน้า' }] };
const R = (id, pick, ups, name, en) => ({ id, pick, key: null, own_words: true, ups, mine: false, upvoted: false, name, photo: `/harness/img/${name.toLowerCase()}.jpg`, en, th: en });
// the QA account case: the server drops her own reason (m433 not applied), only other members' reasons come back
const rs = { day, voted: true, my_pick: 'a', presets, reasons: [R('r1', 'a', 4, 'Ploy', 'They remember Bangkok by the people they meet'), R('r2', 'a', 2, 'Yui', 'Two minutes of my time, a whole good day for them')] };
const race2 = { on: true, v: 2, day, final: false, closes_at: `${day}T13:00:00Z`, racing: 1, seats: 14, full_seats: 5, prizes: [150, 80, 50, 28, 22, 16, 13, 11, 9, 7, 5, 4, 3, 2], friend_rings: 25,
  rows: [{ seat: 6, rank: 1, rings: 1, thb: 16, half: false, full: false, me: true, member: { id: 'qa-737', name: 'Mint', photo: '/harness/img/mint.jpg' } }],
  me: { seat: 6, rank: 1, rings: 1, thb: 16, half: false, full: false, me: true }, best: { rings: 10, today: [], yesterday: null } };
const B = {
  kr8_rings_rules: { daily_rules_v2: 1, revamp_7dec: 1, daily2_close_hour: 20 }, kr8_rv_rules: {},
  kr8_race_v2: race2,
  kr8_race_today: { on: true, day, closes_at: `${day}T13:00:00Z`, final: false, rows: [], climber: null, me: { rank: 1, points: 1, next_rank: null, to_next: null, rings: 1, thb: 0, rt: 1 } },
  kr8_tasks_today: { on: true, day, verified: true, max: 11, rings_today: 1, resets_at: `${day}T16:59:59Z`, tasks: [
    { id: 'vote', rings: 1, done: true, claimed: true, vote: vote('a') }, { id: 'watch', rings: 1, done: false, claimed: false }, { id: 'ask', rings: 3, done: false, claimed: false }, { id: 'photo', rings: 2, done: false, claimed: false }] },
  kr8_daily_set: { on: true, day, flip: false, vote: true, hearts: 0, hearts_goal: 3, paid: false, streak: { days: 1, today_counts: true, next_at: 3, next_rings: 5 }, posted_today: false },
  kr8_gate_me: { rings_week: 1, need: 50, left: 49, unlocked: false, pct: 2 },
  kr8_saved_balance: { balance_thb: 0, cashout_min_thb: 300, can_cash_out: false, history: [] },
  kr8_vote_twins: { ok: true, voted: true, day, pick: 'a', choice_en: 'Walk them there', choice_th: 'พาไปส่ง', need_gender: false, can_chat: true, total: 1,
    twins: [{ k: 'tok-953', gender: 'male', area: 'Ari', who: 'local', interests: ['music'], online: false, chat: false, thumb: '/harness/img/nat_blur.jpg' }] },
  kr8_task_reasons_today: rs, kr8_task_reason: rs, kr8_task_reason_up: rs, kr8_task_vote_who: [], kr8_task_streak: { current: 0, best: 0, days: 0, hits: 0, through: null, last: [] },
};
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1 playwright-qa' });
  await ctx.route('**/rest/v1/rpc/**', (route) => {
    const fn = route.request().url().split('/rpc/')[1].split('?')[0];
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(B[fn] === undefined ? null : B[fn]) });
  });
  const go = async (item, wait = 2200) => { const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('PAGEERR', item, e.message.slice(0, 140)));
    await page.goto(`${base}/harness/patch13.html?lang=en&item=${item}`, { waitUntil: 'networkidle' }); await page.waitForTimeout(wait); return page; };
  if (process.argv[4] === 'skipme') {} else
  // 1 Me: the My Kring 2026 row on Me v2 (and the shared rank)
  { const page = await go('me'); const y = page.locator('#meYear'); console.log('meYear', await y.count(), (await y.first().textContent().catch(() => '')));
    console.log('me board', (await page.locator('.m7-hero, #meV2').first().innerText().catch(() => '')).replace(/\n+/g, ' | ').slice(0, 200));
    await page.screenshot({ path: path.join(out, 'f1_me_year.png') });
    await y.first().click(); await page.waitForTimeout(800); await page.screenshot({ path: path.join(out, 'f1_me_year_card.png') }); await page.close(); }
  // 2 + 4 Daily set: Later under Next; header rank #6 (kr8_race_v2 seat), not #1 (raw kr8_race_today)
  { const page = await go('daily', 3000); console.log('daily sum', await page.locator('#taSum').innerText().catch(() => '')); console.log('later', await page.locator('#taLater').innerText().catch(() => 'NONE'));
    await page.screenshot({ path: path.join(out, 'f2_daily_later.png') });
    await page.locator('#taLater').click(); await page.waitForTimeout(300); console.log('closed by Later:', await page.evaluate(() => document.body.dataset.closed || '0')); await page.close(); }
  // 4 Rewards: same #6
  { const page = await go('rewards', 2500); console.log('rewards top', (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 160));
    await page.screenshot({ path: path.join(out, 'f4_rewards_rank.png') }); await page.close(); }
  // 5 twins: Picked the same as you = the one real picker; parrot cards with a neutral line
  { const page = await go('twins', 2500); console.log('same faces', await page.locator('#totNext9 img').count());
    console.log('twins', (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 400));
    await page.screenshot({ path: path.join(out, 'f5_twins.png'), fullPage: true }); await page.close(); }
  // 6 wall: QA account taps a chip -> her own note shows at once, and again after a reload
  { const page = await go('wall', 2500);
    const chip = page.locator('.tos-ask .tor-chips button, .tor-chips button').first(); console.log('chips', await page.locator('.tor-chips button').count());
    await chip.click(); await page.waitForTimeout(1200);
    console.log('own note now', await page.locator('.tos-n.me').count());
    await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(2500);
    console.log('own note after reload', await page.locator('.tos-n.me').count(), await page.locator('.tos-n.me').first().innerText().catch(() => ''));
    await page.screenshot({ path: path.join(out, 'f6_own_reason.png') }); await page.close(); }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
