/** 15 Dec level variants (dev only): Me header screenshots for Now/A/B/C/D x new (12 lifetime Rings) / active (2,640) against a running vite (arg 1 base, arg 2 out dir). */
const path = require('path');
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:5622';
const out = process.argv[3] || '.';
const day = '2026-12-15';
const race = (seat, rings) => ({ on: true, v: 2, day, final: false, closes_at: `${day}T13:00:00Z`, racing: 20, seats: 14, full_seats: 5, prizes: [150, 80, 50, 28, 22, 16, 13, 11, 9, 7, 5, 4, 3, 2], friend_rings: 25,
  rows: [], me: { seat, rank: seat, rings, thb: 0, half: false, full: false, me: true }, best: { rings: 10, today: [], yesterday: null } });
const B = (st) => ({
  kr8_rings_rules: { daily_rules_v2: 1, revamp_7dec: 1, daily2_close_hour: 20 }, kr8_rv_rules: {},
  kr8_my_level: { lifetime: st.life, level: Math.floor(st.life / 1000), banned: false },
  kr8_race_v2: race(st.seat, st.today),
  kr8_daily_set: { on: true, day, flip: true, vote: true, hearts: 1, hearts_goal: 3, paid: false, streak: { days: 2, today_counts: true, next_at: 3, next_rings: 5 }, posted_today: false },
  kr8_saved_balance: { balance_thb: st.wallet, cashout_min_thb: 300, can_cash_out: false, history: [] },
  kr8_member_photos: [],
});
const STATES = { new: { who: 'new', life: 12, seat: 11, today: 2, wallet: 0, seen: 0 }, active: { who: 'active', life: 2640, seat: 6, today: 14, wallet: 45, seen: 2 } };
(async () => {
  const browser = await chromium.launch();
  const res = {};
  for (const v of ['now', 'A', 'B', 'C', 'D']) for (const k of Object.keys(STATES)) {
    const st = STATES[k];
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1 playwright-qa' });
    await ctx.addInitScript((s) => { try { if (s) localStorage.setItem('kr8_lvl10_max', String(s)); } catch {} }, st.seen);
    await ctx.route('**/rest/v1/rpc/**', (route) => { const fn = route.request().url().split('/rpc/')[1].split('?')[0]; const b = B(st)[fn];
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b === undefined ? null : b) }); });
    const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('PAGEERR', v, k, e.message.slice(0, 160)));
    await page.goto(`${base}/harness/levels15.html?v=${v === 'now' ? '' : v}&who=${st.who}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(2200);
    const m = await page.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height)]; };
      return { id: r('.m7-id'), rank: r('#meRankCard'), pill: r('#meLevel'), txt: document.querySelector('#meLevel')?.textContent }; });
    res[`${v}_${k}`] = m; console.log(v, k, JSON.stringify(m));
    await page.screenshot({ path: path.join(out, `${v}_${k}.png`) });
    if (v !== 'now' && k === 'active') { await page.locator('#meLevel').click(); await page.waitForTimeout(500); await page.screenshot({ path: path.join(out, `${v}_${k}_tap.png`) }); }
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
