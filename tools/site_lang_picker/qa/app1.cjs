// App QA: the language button on a guest's first screen. usage: [BASE=https://<preview>] LANGS=en,ja SIZES=390x844 [Q='?ref=CODE'] [TAG=app] node app1.cjs
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const fs = require('fs');
const OUTD = process.env.SHOTS || '/dev/shm/shots'; fs.mkdirSync(OUTD, { recursive: true });
const LOC = { en: 'en-US', th: 'th-TH', zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
const NAME = { en: 'English', th: 'ไทย', zh: '中文', hi: 'हिन्दी', ja: '日本語', ko: '한국어' };
const sizes = (process.env.SIZES || '360x640,390x844,412x915').split(',').map((s) => s.split('x').map(Number));
const langs = (process.env.LANGS || 'en,th,zh,hi,ja,ko').split(',');
const q = process.env.Q || '', tag = process.env.TAG || 'app';
(async () => {
  const b = await launch();
  for (const [w, h] of sizes) for (const l of langs) {
    const c = await ctx(b, w, h, { locale: LOC[l] }); const p = await c.newPage(); const errs = []; watch(p, errs);
    const r = { w, h, l, issues: [] };
    try {
      await p.goto(BASE + '/app/' + q, { waitUntil: 'domcontentloaded' });
      await p.waitForSelector('#tourLangBtn', { timeout: 40000 });
      await p.waitForSelector('#tourNext', { timeout: 20000 }).catch(() => {});
      await p.waitForTimeout(4200);
      r.btn = (await p.textContent('#tourLangBtn')).trim(); if (r.btn !== NAME[l]) r.issues.push('button shows ' + r.btn);
      // the closed button against everything else the tour shows on this screen
      r.over = await p.evaluate(() => {
        const R = (e) => e.getBoundingClientRect(), bt = R(document.getElementById('tourLangBtn')), hit = [];
        const stage = document.getElementById('tourStage');
        stage.querySelectorAll('button, p, b, span, img, h1, h2, h3, .tr-wr, .tr-wk, .tr-pill, [class*="s2"]').forEach((e) => {
          if (e.closest('#tourLang') || e.closest('.tr-wall, .tr-fan, .tr-meas, .tr-ghosts, .tr-sr')) return;
          const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return;
          if (e.classList.contains('tr-tap')) return;
          const q = R(e); if (q.width < 2 || q.height < 2 || (q.width >= innerWidth - 2 && q.height >= innerHeight - 2)) return;
          if (!(q.right <= bt.left || q.left >= bt.right || q.bottom <= bt.top || q.top >= bt.bottom)) hit.push((e.id ? '#' + e.id : e.tagName + '.' + String(e.className).split(' ')[0]) + ' ' + Math.round(q.left) + ',' + Math.round(q.top) + ' ' + Math.round(q.width) + 'x' + Math.round(q.height));
        });
        const g = (id) => { const e = document.getElementById(id); if (!e) return null; const q = R(e); return [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]; };
        return { btn: [Math.round(bt.left), Math.round(bt.top), Math.round(bt.right), Math.round(bt.bottom)], ctr: g('tourCtr'), skip: g('tourSkip'), next: g('tourNext'), hit, step: (document.getElementById('tourCtr') || {}).textContent, rows: document.querySelectorAll('.tr-wr').length };
      });
      if (r.over.hit.length) r.issues.push('button overlaps ' + r.over.hit.join(' ; '));
      await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_1closed.png` });
      await p.click('#tourLangBtn'); await p.waitForSelector('#tourLangList'); await p.waitForTimeout(350);
      r.list = await p.evaluate(() => { const R = (e) => e.getBoundingClientRect(); const os = [...document.querySelectorAll('#tourLangList .lgp-o')]; const bad = [];
        const others = ['tourCtr', 'tourSkip', 'tourNext'].map((s) => document.getElementById(s)).filter(Boolean).map(R);
        os.forEach((o) => { const q = R(o); if (q.left < 0 || q.right > innerWidth || q.bottom > innerHeight || o.scrollWidth > o.clientWidth + 1) bad.push('out ' + o.textContent); others.forEach((x) => { if (!(x.right <= q.left || x.left >= q.right || x.bottom <= q.top || x.top >= q.bottom)) bad.push('over ' + o.textContent); }); });
        return { n: os.length, on: (document.querySelector('#tourLangList .lgp-o.on') || {}).textContent, bad, names: os.map((o) => o.textContent).join('|') }; });
      if (r.list.n !== 6 || r.list.on !== NAME[l] || r.list.bad.length) r.issues.push('list ' + JSON.stringify(r.list));
      await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_2open.png` });
      // a tap beside the list closes it and does NOT move the tour on
      await p.mouse.click(w / 2, h * 0.55); await p.waitForTimeout(400);
      if (await p.$('#tourLangList')) r.issues.push('list did not close on a tap outside');
      if ((await p.textContent('#tourCtr')).trim() !== r.over.step.trim()) r.issues.push('outside tap moved the tour');
      // choose the next language: the app switches at once
      const to = langs.length > 1 ? langs[(langs.indexOf(l) + 1) % langs.length] : (l === 'ja' ? 'ko' : 'ja');
      const words = () => p.evaluate(() => (document.getElementById('tourNext') || {}).textContent + '|' + (document.getElementById('tourSkip') || {}).textContent);
      const before = await words();
      await p.click('#tourLangBtn'); await p.waitForSelector('#tourLangList');
      await p.click(`#tourLangList [data-pick-lang="${to}"]`); await p.waitForTimeout(1200);
      r.to = to; const b2 = (await p.textContent('#tourLangBtn')).trim(); if (b2 !== NAME[to]) r.issues.push('did not switch: ' + b2);
      if (await p.$('#tourLangList')) r.issues.push('list still open after a choice');
      r.words = before + ' -> ' + (await words()); if (before === (await words())) r.issues.push('tour words did not change');
      r.saved = await p.evaluate(() => localStorage.getItem('kr8_lang')); if (r.saved !== to) r.issues.push('not saved: ' + r.saved);
      r.url = p.url().replace(BASE, '');
      await p.waitForTimeout(1200); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_3picked_${to}.png` });
      // survives a reload
      await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(6500);
      r.afterReload = await p.evaluate(() => localStorage.getItem('kr8_lang') + ' html=' + document.documentElement.lang);
      if (!r.afterReload.startsWith(to + ' ')) r.issues.push('lost on reload: ' + r.afterReload);
      r.dock = await p.evaluate(() => [...document.querySelectorAll('.dock [data-tab]')].map((e) => e.textContent.trim()).join('|'));
    } catch (e) { r.issues.push('ERR ' + String(e).slice(0, 300)); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_ERR.png` }).catch(() => {}); }
    r.errs = errs; console.log(JSON.stringify(r)); await c.close();
  }
  await b.close();
})();
