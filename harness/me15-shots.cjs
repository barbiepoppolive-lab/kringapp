/** 15 Dec Me preview shots (dev only): level ring + ladder, and the "less clutter" variants. node harness/me15-shots.cjs <base> <outdir> */
const path = require('path');
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:5623';
const out = process.argv[3] || '.';
const day = '2026-12-15';
const PH = ['lumphini-park', 'charoen-krung', 'siam-square', 'phra-athit-road', 'lhong-1919', 'ekkamai', 'one-bangkok', 'chatuchak-park', 'bacc'];
const race = (seat, rings) => ({ on: true, v: 2, day, final: false, closes_at: `${day}T13:00:00Z`, racing: 20, seats: 14, full_seats: 5, prizes: [150, 80, 50, 28, 22, 16, 13, 11, 9, 7, 5, 4, 3, 2], friend_rings: 25,
  rows: [], me: { seat, rank: seat, rings, thb: 0, half: false, full: false, me: true }, best: { rings: 10, today: [], yesterday: null } });
const B = (st) => ({
  kr8_rings_rules: { daily_rules_v2: 1, revamp_7dec: 1, daily2_close_hour: 20 }, kr8_rv_rules: {},
  kr8_my_level: { lifetime: st.life, level: 0, banned: false },
  kr8_race_v2: race(st.seat, st.today),
  kr8_daily_set: { on: true, day, flip: true, vote: false, hearts: 1, hearts_goal: 3, paid: false, streak: { days: 2, today_counts: true, next_at: 3, next_rings: 5 }, posted_today: false },
  kr8_saved_balance: { balance_thb: st.wallet, cashout_min_thb: 300, can_cash_out: false, history: [] },
  kr8_member_photos: Array.from({ length: st.photos }, (_, i) => ({ id: 'ph' + i, photo: `/media/places/${PH[i % PH.length]}.jpg`, body: '', at: '2026-12-1' + i + 'T10:00:00Z', likes: 3, feed: true, reason: null, place: null })),
});
const STATES = {
  active: { who: 'active', life: 2640, seat: 6, today: 14, wallet: 90, seen: 3, photos: 6 },
  new: { who: 'new', life: 12, seat: 11, today: 2, wallet: 0, seen: 0, photos: 0 },
  lv1: { who: 'lv1', life: 230, seat: 9, today: 6, wallet: 0, seen: 0, photos: 2 },
};
const SHOTS = [
  { n: 'now_active', st: 'active', lay: '' },
  { n: 'v1_default', st: 'active', lay: 'v1' },
  { n: 'v1_closed', st: 'active', lay: 'v1', closed: true },
  { n: 'v1_wallet', st: 'active', lay: 'v1', closed: true, tap: '#meDr_wallet' },
  { n: 'v2_closed', st: 'active', lay: 'v2' },
  { n: 'v2_today', st: 'active', lay: 'v2', tap: '#meIc_today' },
  { n: 'now_new', st: 'new', lay: '' },
  { n: 'ladder_new', st: 'new', lay: '', tap: '#meLevel' },
  { n: 'ladder_active', st: 'active', lay: '', tap: '#meLevel' },
  { n: 'lv1_celebrate', st: 'lv1', lay: '' },
  { n: 'now_lv1', st: 'lv1', lay: '', close: true },
];
(async () => {
  const browser = await chromium.launch();
  for (const s of SHOTS) {
    const st = STATES[s.st];
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1 playwright-qa' });
    await ctx.addInitScript(([seen, closed, uid]) => { try { if (seen) localStorage.setItem('kr8_lvl10_max', String(seen)); if (closed) localStorage.setItem('kr8_me15_open:' + uid, '{}'); } catch {} }, [st.seen, !!s.closed, 'qa-' + st.who]);
    await ctx.route('**/rest/v1/rpc/**', (route) => { const fn = route.request().url().split('/rpc/')[1].split('?')[0]; const b = B(st)[fn];
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b === undefined ? null : b) }); });
    const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('PAGEERR', s.n, e.message.slice(0, 160)));
    await page.goto(`${base}/harness/me15.html?lay=${s.lay}&who=${st.who}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2200);
    if (s.close) { const c = page.locator('#lvUp .no'); if (await c.count()) { await c.click(); await page.waitForTimeout(400); } }
    const m = await page.evaluate(() => { const me = document.querySelector('#meV2'), g = document.querySelector('#meGrid'); const top = me ? me.getBoundingClientRect().top : 0;
      const r = (q) => { const e = document.querySelector(q); return e ? Math.round(e.getBoundingClientRect().height) : null; };
      return { aboveGrid: g ? Math.round(g.getBoundingClientRect().top - top) : null, page: me ? Math.round(me.scrollHeight) : null, pill: document.querySelector('#meLevel')?.textContent,
        celebrate: !!document.querySelector('#lvUp'), small: [...document.querySelectorAll('.m15-dh, .m15-icons button, #mePostBig')].map((b) => Math.round(b.getBoundingClientRect().height)).filter((h) => h < 44).length,
        expanded: [...document.querySelectorAll('[aria-expanded]')].map((b) => b.id + '=' + b.getAttribute('aria-expanded')).join(' ') }; });
    if (s.tap) { await page.locator(s.tap).click(); await page.waitForTimeout(600); }
    const after = s.tap ? await page.evaluate(() => { const me = document.querySelector('#meV2'), g = document.querySelector('#meGrid'); return g && me ? Math.round(g.getBoundingClientRect().top - me.getBoundingClientRect().top) : null; }) : null;
    console.log(s.n, JSON.stringify({ ...m, afterTap: after }));
    await page.screenshot({ path: path.join(out, `${s.n}.png`) });
    if (!s.tap && s.st === 'active') await page.screenshot({ path: path.join(out, `${s.n}_full.png`), fullPage: true });
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
