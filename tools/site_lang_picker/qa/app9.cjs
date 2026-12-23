// App QA 9 (23 Dec): ONE language control on every guest screen. Returning guest (tour seen). For each screen: the pill is there with the right
// name, touches nothing, opens six choices on top of everything, steps away when the page is scrolled and comes back; and a choice made on one
// screen switches every other screen at once and survives a reload.
// usage: [BASE=...] LANGS=en,.. SIZES=360x640,390x844,412x915 [SHOTALL=1] node app9.cjs
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const fs = require('fs'); const OUTD = process.env.SHOTS || '/dev/shm/shots'; fs.mkdirSync(OUTD, { recursive: true });
const LOC = { en: 'en-US', th: 'th-TH', zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
const NAME = { en: 'English', th: 'ไทย', zh: '中文', hi: 'हिन्दी', ja: '日本語', ko: '한국어' };
const sizes = (process.env.SIZES || '360x640,390x844,412x915').split(',').map((s) => s.split('x').map(Number));
const langs = (process.env.LANGS || 'en,th,zh,hi,ja,ko').split(','), tag = process.env.TAG || 'app9';
const SCREENS = ['reels', 'ask', 'soi', 'people', 'treasure', 'me'];
async function go(p, s) {
  if (['reels', 'ask', 'soi'].includes(s)) {
    await p.click('.dock [data-tab="feed"]'); await p.waitForTimeout(500);
    if (s === 'soi') await p.click('#atSoi');
    else await p.evaluate((i) => { const soi = document.getElementById('atSoi'); const bs = [...soi.parentElement.querySelectorAll('button')]; bs[i].click(); }, s === 'reels' ? 0 : 1);
  } else await p.click(`.dock [data-tab="${s === 'treasure' ? 'deals' : s}"]`);
  await p.waitForTimeout(s === 'ask' ? 2600 : 2000);
}
const overlap = (p) => p.evaluate(() => {
  const root = document.getElementById('guestLang'), bt = document.getElementById('guestLangBtn').getBoundingClientRect(), hit = [];
  const vis = (e) => { for (let a = e; a && a.nodeType === 1; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return false; } return true; };
  const X = (q) => !(q.right <= bt.left || q.left >= bt.right || q.bottom <= bt.top || q.top >= bt.bottom) && q.width > 1 && q.height > 1;
  const tw = document.createTreeWalker(document.querySelector('.v8-app-root'), NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (!n.textContent.trim() || root.contains(n) || !vis(n.parentElement)) continue; const rg = document.createRange(); rg.selectNodeContents(n); for (const q of rg.getClientRects()) if (X(q)) { hit.push('text "' + n.textContent.trim().slice(0, 18) + '"'); break; } }
  document.querySelectorAll('.v8-app-root button, .v8-app-root a, .v8-app-root input, .v8-app-root svg, .v8-app-root img, .v8-app-root i, .v8-app-root [role="button"]').forEach((e) => { if (root.contains(e) || !vis(e)) return; const q = e.getBoundingClientRect(); if (q.width * q.height > 26000 || q.height > 150) return; if (X(q)) hit.push(e.tagName.toLowerCase() + '.' + String(e.className && e.className.baseVal === undefined ? e.className : e.id || '').split(' ')[0] + ' ' + Math.round(q.left) + ',' + Math.round(q.top) + ' ' + Math.round(q.width) + 'x' + Math.round(q.height)); });
  const cs = getComputedStyle(root); const c = document.elementFromPoint(bt.left + bt.width / 2, bt.top + bt.height / 2);
  return { btn: [Math.round(bt.left), Math.round(bt.top), Math.round(bt.right), Math.round(bt.bottom)], away: root.classList.contains('away'), onTop: !!(c && root.contains(c)), hit: [...new Set(hit)].slice(0, 6), vw: innerWidth };
});
(async () => {
  const b = await launch();
  for (const [w, h] of sizes) for (const l of langs) {
    const c = await ctx(b, w, h, { locale: LOC[l] });
    await c.addInitScript(() => { try { localStorage.setItem('kr8_tour_seen:traveller', '1'); localStorage.setItem('kr8_tour_seen:thai', '1'); localStorage.setItem('kr8_iw_seen:host', '1'); } catch (e) { /* private */ } });
    const p = await c.newPage(); const errs = []; watch(p, errs); const r = { w, h, l, issues: [], at: {} };
    try {
      await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#guestLangBtn', { timeout: 40000 }); await p.waitForTimeout(5000);
      for (const s of SCREENS) {
        await go(p, s);
        if (!(await p.$('#guestLangBtn'))) { r.issues.push(s + ': no pill'); continue; }
        const o = await overlap(p); r.at[s] = o.btn.join(',');
        const name = (await p.textContent('#guestLangBtn')).trim();
        if (o.away) { r.issues.push(s + ': pill is away at the top of the page'); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_${s}_AWAY.png` }); continue; }
        if (name !== NAME[l]) r.issues.push(s + ': pill shows ' + name);
        if (!o.onTop) r.issues.push(s + ': something covers the pill');
        if (o.hit.length) r.issues.push(s + ': pill touches ' + o.hit.join(' ; '));
        if (o.btn[0] < 0 || o.btn[2] > w) r.issues.push(s + ': pill outside the screen');
        if (l === 'en' || process.env.SHOTALL || s === 'people') await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_${s}_1.png` });
        // open: six choices, on top, inside the screen
        await p.click('#guestLangBtn'); await p.waitForSelector('#guestLangList', { timeout: 4000 }); await p.waitForTimeout(350);
        const li = await p.evaluate(() => { const os = [...document.querySelectorAll('#guestLangList .lgp-o')]; const bad = []; os.forEach((o2) => { const q = o2.getBoundingClientRect(); if (q.left < 0 || q.right > innerWidth || q.bottom > innerHeight || o2.scrollWidth > o2.clientWidth + 1) bad.push('out ' + o2.textContent); if (document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2) !== o2) bad.push('covered ' + o2.textContent); }); return { n: os.length, bad }; });
        if (li.n !== 6 || li.bad.length) r.issues.push(s + ': list ' + JSON.stringify(li));
        if (l === 'en') await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_${s}_2open.png` });
        await p.keyboard.press('Escape'); await p.waitForTimeout(250);
        if (await p.$('#guestLangList')) r.issues.push(s + ': list did not close');
        // pages that scroll: the pill steps away, and comes back at the top
        if (s !== 'reels') {
          const sc = await p.evaluate(() => { const els = [...document.querySelectorAll('.v8-app-root *')].filter((e) => e.scrollHeight > e.clientHeight + 60 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.getBoundingClientRect().height > 200); const e = els[0]; if (!e) return 'none'; e.scrollTop = 220; return 'ok'; });
          await p.waitForTimeout(500); const a1 = await p.evaluate(() => document.getElementById('guestLang') ? document.getElementById('guestLang').classList.contains('away') : null);
          await p.evaluate(() => { [...document.querySelectorAll('.v8-app-root *')].filter((e) => e.scrollTop > 0).forEach((e) => { e.scrollTop = 0; }); }); await p.waitForTimeout(700);
          const a2 = await p.evaluate(() => document.getElementById('guestLang') ? document.getElementById('guestLang').classList.contains('away') : null);
          if (sc === 'ok' && (a1 !== true || a2 !== false)) r.issues.push(s + ': scroll away/back ' + a1 + '/' + a2);
        }
      }
      // ONE choice: pick the next language on a rotating screen; every screen switches at once; survives a reload
      const to = langs.length > 1 ? langs[(langs.indexOf(l) + 1) % langs.length] : (l === 'ja' ? 'ko' : 'ja');
      const where = SCREENS[(langs.indexOf(l) + sizes.findIndex((z) => z[0] === w)) % SCREENS.length];
      await go(p, where); await p.click('#guestLangBtn'); await p.click(`#guestLangList [data-pick-lang="${to}"]`); await p.waitForTimeout(1200);
      r.pick = where + ' -> ' + to; const seen = [];
      for (const s of SCREENS) { await go(p, s); const n = await p.$('#guestLangBtn') ? (await p.textContent('#guestLangBtn')).trim() : '?'; seen.push(n); }
      if (seen.some((n) => n !== NAME[to])) r.issues.push('after choosing on ' + where + ': ' + seen.join(','));
      r.dock = await p.evaluate(() => [...document.querySelectorAll('.dock [data-tab]')].map((e) => e.textContent.trim()).join('|'));
      if ((await p.evaluate(() => localStorage.getItem('kr8_lang'))) !== to) r.issues.push('not saved');
      await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForSelector('#guestLangBtn', { timeout: 40000 }); await p.waitForTimeout(2500);
      const after = (await p.textContent('#guestLangBtn')).trim() + ' html=' + (await p.evaluate(() => document.documentElement.lang)); if (after !== NAME[to] + ' html=' + to) r.issues.push('lost on reload: ' + after);
    } catch (e) { r.issues.push('ERR ' + String(e).slice(0, 260)); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_ERR.png` }).catch(() => {}); }
    r.errs = errs.filter((e) => !/429/.test(e)); console.log(JSON.stringify(r)); await c.close();
  }
  await b.close();
})();
