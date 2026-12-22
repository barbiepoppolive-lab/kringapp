// which request answers 429 (Too Many Requests)? usage: BASE=... node probe429.cjs
const { launch, ctx, BASE } = require('./lib.cjs');
(async () => { const b = await launch(); const c = await ctx(b, 390, 844, {}); const p = await c.newPage(); const hits = [];
  p.on('response', (r) => { if (r.status() === 429) hits.push(r.url().slice(0, 140)); });
  await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(12000);
  console.log(BASE, JSON.stringify(hits)); await b.close(); })();
