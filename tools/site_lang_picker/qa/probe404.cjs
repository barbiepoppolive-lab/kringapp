// which requests fail (4xx/5xx) on the guest Me tab and its prize peek? usage: BASE=... node probe404.cjs
const { launch, ctx, BASE } = require('./lib.cjs');
(async () => { const b = await launch(); const c = await ctx(b, 390, 844, {}); const p = await c.newPage(); const hits = [];
  p.on('response', (r) => { if (r.status() >= 400) hits.push(r.status() + ' ' + r.url().slice(0, 150)); });
  await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#tourSkip', { timeout: 40000 }); await p.waitForTimeout(2500); await p.click('#tourSkip'); await p.waitForTimeout(2000);
  await p.click('.dock [data-tab="me"]'); await p.waitForSelector('#meOrb'); await p.waitForTimeout(2500); await p.click('#meOrb'); await p.waitForTimeout(3000);
  console.log(BASE, JSON.stringify(hits)); await b.close(); })();
