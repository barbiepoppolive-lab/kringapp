// App QA 10 (23 Dec): the language pill on EVERY tour step (was step 1 only). New guest. On each step: the pill is there, touches nothing the
// tour shows (words, hint, Next, Skip, counter, the lit frame), opens six choices; on step 2 a choice switches the tour words at once.
// usage: [BASE=...] LANGS=.. SIZES=.. node app10.cjs
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const fs = require('fs'); const OUTD = process.env.SHOTS || '/dev/shm/shots'; fs.mkdirSync(OUTD, { recursive: true });
const LOC = { en: 'en-US', th: 'th-TH', zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
const NAME = { en: 'English', th: 'ไทย', zh: '中文', hi: 'हिन्दी', ja: '日本語', ko: '한국어' };
const sizes = (process.env.SIZES || '360x640,390x844,412x915').split(',').map((s) => s.split('x').map(Number));
const langs = (process.env.LANGS || 'en,th,zh,hi,ja,ko').split(','), tag = process.env.TAG || 'app10';
const check = (p) => p.evaluate(() => {
  const R = (e) => e.getBoundingClientRect(), root = document.getElementById('tourLang'), bt = R(document.getElementById('tourLangBtn')), hit = [];
  const X = (q) => q.width > 1 && q.height > 1 && !(q.right <= bt.left || q.left >= bt.right || q.bottom <= bt.top || q.top >= bt.bottom);
  const stage = document.getElementById('tourStage');
  stage.querySelectorAll('button, p, b, span, img, h1, h2, h3, .tr-wr, .tr-wk, .tr-pill, rect.tr-frame, [class*="s2"]').forEach((e) => {
    if (root.contains(e) || e.closest('.tr-wall, .tr-fan, .tr-meas, .tr-ghosts, .tr-sr') || e.classList.contains('tr-tap')) return;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return;
    const q = R(e); if (q.width >= innerWidth - 2 && q.height >= innerHeight - 2) return;
    if (X(q)) hit.push((e.id ? '#' + e.id : e.tagName + '.' + String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).split(' ')[0]) + ' ' + Math.round(q.left) + ',' + Math.round(q.top) + ' ' + Math.round(q.width) + 'x' + Math.round(q.height)); });
  return { step: (document.getElementById('tourCtr') || {}).textContent.trim(), name: document.getElementById('tourLangBtn').textContent.trim(), hit: [...new Set(hit)].slice(0, 5), frame: (() => { const f = stage.querySelector('rect.tr-frame'); if (!f) return null; const q = R(f); return [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]; })() };
});
(async () => {
  const b = await launch();
  for (const [w, h] of sizes) for (const l of langs) {
    const c = await ctx(b, w, h, { locale: LOC[l] }); const p = await c.newPage(); const errs = []; watch(p, errs); const r = { w, h, l, issues: [], steps: [] };
    try {
      await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#tourNext', { timeout: 40000 }); await p.waitForTimeout(3500);
      let cur = l, seen = new Set();
      for (let i = 0; i < 18; i++) {
        if (!(await p.$('#tourStage'))) break;
        const st = await check(p).catch(() => null); if (!st) break;
        const key = st.step;
        if (!seen.has(key)) {
          seen.add(key); r.steps.push(key + (st.frame ? ' frame@' + st.frame[1] : ''));
          if (st.name !== NAME[cur]) r.issues.push('step ' + key + ': pill shows ' + st.name);
          if (st.hit.length) r.issues.push('step ' + key + ': pill touches ' + st.hit.join(' ; '));
          if (l === 'en' || l === 'hi') await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_step${key.slice(0, 1)}.png` });
          await p.click('#tourLangBtn'); await p.waitForSelector('#tourLangList', { timeout: 4000 }); await p.waitForTimeout(300);
          const li = await p.evaluate(() => { const os = [...document.querySelectorAll('#tourLangList .lgp-o')]; return { n: os.length, bad: os.filter((o) => { const q = o.getBoundingClientRect(); return q.right > innerWidth || q.bottom > innerHeight || document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2) !== o; }).map((o) => o.textContent) }; });
          if (li.n !== 6 || li.bad.length) r.issues.push('step ' + key + ': list ' + JSON.stringify(li));
          if (key.startsWith('2') && !process.env.NOSWITCH) { const to = langs.length > 1 ? langs[(langs.indexOf(l) + 1) % langs.length] : 'ko'; const before = (await p.textContent('#tourWords').catch(() => '')) + '|' + (await p.textContent('#tourSkip'));
            await p.click(`#tourLangList [data-pick-lang="${to}"]`); await p.waitForTimeout(1200); cur = to;
            const after = (await p.textContent('#tourWords').catch(() => '')) + '|' + (await p.textContent('#tourSkip')); if (before === after) r.issues.push('step 2: tour words did not change'); r.switch = l + ' -> ' + to + ' on step 2';
            if ((await p.textContent('#tourLangBtn')).trim() !== NAME[to]) r.issues.push('step 2: pill did not switch'); }
          else { await p.keyboard.press('Escape'); await p.waitForTimeout(250); if (await p.$('#tourLangList')) r.issues.push('step ' + key + ': list did not close'); }
        }
        if (key.startsWith('4')) break;
        const nx = await p.$('#tourNext'); if (nx) await nx.click({ force: true }).catch(() => {}); else await p.mouse.click(w / 2, h * 0.5);
        await p.waitForTimeout(2600);
        if ((await p.textContent('#tourCtr').catch(() => '')).trim().startsWith('3') && !(await p.$('.tr-voted')) && (await p.$('.t2-side'))) { await p.mouse.click(w * 0.3, h * 0.45); await p.waitForTimeout(2600); }
      }
      if (seen.size < 4) r.issues.push('only saw steps ' + [...seen].join(', '));
      r.joinLine = !!(await p.$('#jpLang'));   // the join card inside the tour has no second language line
      if (r.joinLine) r.issues.push('two language controls on the last step');
      r.guestPillDuringTour = !!(await p.$('#guestLang')); if (r.guestPillDuringTour) r.issues.push('the screen pill shows under the tour');
    } catch (e) { r.issues.push('ERR ' + String(e).slice(0, 260)); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_ERR.png` }).catch(() => {}); }
    r.errs = errs.filter((e) => !/429|kr8_soi_feed|status of 401/.test(e)); console.log(JSON.stringify(r)); await c.close();
  }
  await b.close();
})();
