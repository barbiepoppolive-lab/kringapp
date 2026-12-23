// What does a returning guest see (tour already seen, no share link)? usage: [BASE=...] node probe_guest.cjs
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const fs = require('fs'); const OUTD = process.env.SHOTS || '/dev/shm/shots'; fs.mkdirSync(OUTD, { recursive: true });
(async () => { const b = await launch(); const c = await ctx(b, 390, 844, {}); const p = await c.newPage(); const errs = []; watch(p, errs);
  await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#tourSkip', { timeout: 40000 }); await p.waitForTimeout(2500); await p.click('#tourSkip'); await p.waitForTimeout(3000);
  const snap = async (tag) => { await p.screenshot({ path: `${OUTD}/guest_${tag}.png` }); return p.evaluate(() => ({ ls: Object.keys(localStorage).filter((k) => /tour|iw_seen|jp|kr8_lang|vis/i.test(k)).map((k) => k + '=' + String(localStorage.getItem(k)).slice(0, 12)), ids: ['visitorLanding', 'finishBar', 'joinPrompt', 'tourStage', 'sh-signin', 'vmeRoot', 'kr-shell', 'ks'].filter((i) => document.getElementById(i)), tab: (document.querySelector('.dock [data-tab].on, .dock [data-tab][aria-current], .dock .on') || {}).textContent, guestBits: [...document.querySelectorAll('.v8-screen.active [id]')].map((e) => e.id).filter((x) => /join|guest|lang|visitor|vl|iw/i.test(x)).slice(0, 20) })); };
  console.log('after skip', JSON.stringify(await snap('1afterskip')));
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(9000);
  console.log('reload 1', JSON.stringify(await snap('2reload')));
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(9000);
  console.log('reload 2', JSON.stringify(await snap('3reload2')));
  console.log('errs', errs.filter((e) => !/429/.test(e)).slice(0, 5)); await b.close(); })();
