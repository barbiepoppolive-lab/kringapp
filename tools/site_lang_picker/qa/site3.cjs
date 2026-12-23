// Site QA 3 (23 Dec): ONE language choice for site and app.
// (a) no saved choice: every link into the app on each home page carries that page's language; (b) a saved choice wins over the page's;
// (c) from /en/ on a Thai-language phone the app opens in English; (d) the loading line and the plain landing follow ?lang= in all six.
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const PATHS = { th: '/', en: '/en/', zh: '/zh/', hi: '/hi/', ja: '/ja/', ko: '/ko/' };
const LOAD = { th: 'กำลังโหลด…', en: 'Loading…', zh: '加载中…', hi: 'लोड हो रहा है…', ja: '読み込み中…', ko: '불러오는 중…' };
const LAND = { th: 'เจอเพื่อนใหม่ในกรุงเทพฯ รับรางวัลทุกวันค่ะ', en: 'Make friends in Bangkok. Win prizes every day.', zh: '在曼谷交朋友，每天赢奖品。', hi: 'बैंकॉक में दोस्त बनाएँ। हर दिन इनाम जीतें।', ja: 'バンコクで友だちを作って、毎日賞品をゲット。', ko: '방콕에서 친구를 만들고 매일 상을 받아요.' };
const links = (p) => p.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => { try { return new URL(a.href); } catch (e) { return null; } }).filter((u) => u && u.origin === location.origin && u.pathname.indexOf('/app/') === 0 && !/\.[a-z0-9]+$/i.test(u.pathname)).map((u) => u.searchParams.get('lang') + (u.searchParams.get('ref') ? '+ref' : '') + (u.searchParams.get('join') ? '+join' : '')));
(async () => {
  const b = await launch(); const out = { issues: [], a: {}, b: {}, d: {} };
  for (const l of Object.keys(PATHS)) {   // (a)
    const c = await ctx(b, 390, 844, {}); const p = await c.newPage(); const errs = []; watch(p, errs);
    await p.goto(BASE + PATHS[l], { waitUntil: 'load' }); await p.waitForTimeout(1200);
    const ls = await links(p); out.a[l] = ls.length + ' links: ' + [...new Set(ls)].join(' ');
    if (!ls.length || ls.some((x) => x.split('+')[0] !== l)) out.issues.push(l + ': links ' + [...new Set(ls)].join(' '));
    if (ls.filter((x) => /join/.test(x)).some((x) => !/ref/.test(x))) out.issues.push(l + ': a join link lost its ref');
    const e2 = errs.filter((e) => !/429/.test(e)); if (e2.length) out.issues.push(l + ' errors ' + e2.slice(0, 2).join(' | '));
    await c.close();
  }
  for (const l of ['en', 'zh', 'ko']) {   // (b) the visitor chose Japanese earlier (in the app or on the site)
    const c = await ctx(b, 390, 844, {}); await c.addInitScript(() => { try { localStorage.setItem('kr8_lang', 'ja'); } catch (e) {} });
    const p = await c.newPage(); await p.goto(BASE + PATHS[l], { waitUntil: 'load' }); await p.waitForTimeout(1200);
    const ls = await links(p); out.b[l] = p.url().replace(BASE, '') + ' ' + [...new Set(ls)].join(' ');
    if (ls.some((x) => x.split('+')[0] !== 'ja')) out.issues.push('saved ja on ' + l + ': ' + [...new Set(ls)].join(' '));
    await c.close();
  }
  { // (c) /en/ on a Thai phone, nothing saved -> the app opens in English
    const c = await ctx(b, 390, 844, { locale: 'th-TH' }); const p = await c.newPage();
    await p.goto(BASE + '/en/', { waitUntil: 'load' }); await p.waitForTimeout(1000);
    const href = await p.evaluate(() => document.querySelector('a[data-open]').href); out.c = href.replace(BASE, '');
    await p.goto(href, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#tourLangBtn', { timeout: 40000 }); await p.waitForTimeout(2500);
    const n = (await p.textContent('#tourLangBtn')).trim(); out.c += ' -> app shows ' + n + ', saved ' + (await p.evaluate(() => localStorage.getItem('kr8_lang')));
    if (n !== 'English') out.issues.push('from /en/ on a Thai phone the app opened in ' + n);
    await c.close();
  }
  for (const l of Object.keys(PATHS)) {   // (d) the app's script is held back, so the loading screen and the plain landing stay up
    const c = await ctx(b, 390, 844, { locale: 'en-US' }); const p = await c.newPage();
    await p.route(/\/app\/assets\/main-[^/]+\.js/, (r) => new Promise((res) => setTimeout(() => res(r.abort()), 9000)));
    await p.goto(BASE + '/app/?lang=' + l, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
    const d = await p.evaluate(() => ({ load: (document.getElementById('kb-ld') || {}).textContent || null, h: (document.getElementById('ksH') || {}).textContent || null, shellLang: (document.getElementById('kr-shell') || { getAttribute() { return null; } }).getAttribute('lang'), shellShown: !!(document.getElementById('kr-shell') && !document.getElementById('kr-shell').hidden), peek: (document.getElementById('ksPeek') || {}).textContent, fine: (document.getElementById('ksFine') || {}).textContent }));
    out.d[l] = JSON.stringify(d).slice(0, 330);
    if (d.load !== null && d.load !== LOAD[l]) out.issues.push(l + ': loading line "' + d.load + '"');
    if (d.h !== LAND[l]) out.issues.push(l + ': plain landing headline "' + d.h + '"');
    if (l === 'ja') await p.screenshot({ path: (process.env.SHOTS || '/dev/shm/shots') + '/site3_shell_ja.png' });
    await c.close();
  }
  console.log(JSON.stringify(out, null, 1)); await b.close();
})();
