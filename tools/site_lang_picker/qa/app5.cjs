// App QA 5: a link from a translated home page (/app/?join=1&ref=home-en&lang=ja) opens the app in that language on an English phone; a later choice in the app wins and survives a reload.
const { launch, ctx, watch, BASE } = require('./lib.cjs');
(async () => { const b = await launch(); const c = await ctx(b, 390, 844, { locale: 'en-US' }); const p = await c.newPage(); const errs = []; watch(p, errs); const r = { issues: [] };
  try {
    await p.goto(BASE + '/ja/', { waitUntil: 'load' }); await p.waitForTimeout(1200);
    r.href = await p.evaluate(() => document.querySelector('a[data-open]').href.replace(location.origin, ''));
    await p.goto(BASE + r.href, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#tourLangBtn', { timeout: 40000 }); await p.waitForTimeout(3000);
    r.btn = (await p.textContent('#tourLangBtn')).trim(); if (r.btn !== '日本語') r.issues.push('app did not open in Japanese: ' + r.btn);
    await p.click('#tourLangBtn'); await p.click('#tourLangList [data-pick-lang="ko"]'); await p.waitForTimeout(1000);
    r.url = p.url().replace(BASE, ''); if (/lang=/.test(r.url)) r.issues.push('?lang= still in the address: ' + r.url);
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(6000);
    r.after = await p.evaluate(() => localStorage.getItem('kr8_lang') + ' html=' + document.documentElement.lang); if (!r.after.startsWith('ko ')) r.issues.push('choice lost on reload: ' + r.after);
    // and the website follows the same saved choice: / sends this visitor to /ko/ (not under the test browser, which never redirects; shown by the script's own rule)
  } catch (e) { r.issues.push('ERR ' + String(e).slice(0, 200)); }
  r.errs = errs; console.log(JSON.stringify(r)); await b.close(); })();
