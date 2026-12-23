// App QA 8 (23 Dec): the globe pill on a returning guest's Feed (tour already seen, no share link), and over the landing panel.
// usage: [BASE=...] LANGS=en,th,.. SIZES=360x640,390x844,412x915 [PANEL=1] node app8.cjs
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const fs = require('fs'); const OUTD = process.env.SHOTS || '/dev/shm/shots'; fs.mkdirSync(OUTD, { recursive: true });
const LOC = { en: 'en-US', th: 'th-TH', zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
const NAME = { en: 'English', th: 'ไทย', zh: '中文', hi: 'हिन्दी', ja: '日本語', ko: '한국어' };
const sizes = (process.env.SIZES || '360x640,390x844,412x915').split(',').map((s) => s.split('x').map(Number));
const langs = (process.env.LANGS || 'en,th,zh,hi,ja,ko').split(','), PANEL = !!process.env.PANEL, tag = process.env.TAG || (PANEL ? 'app8p' : 'app8');
(async () => {
  const b = await launch();
  for (const [w, h] of sizes) for (const l of langs) {
    const c = await ctx(b, w, h, { locale: LOC[l] });
    // a returning guest: the tour was seen; PANEL = the landing panel has not been seen yet (it opens over the Feed)
    await c.addInitScript((panel) => { try { localStorage.setItem('kr8_tour_seen:traveller', '1'); localStorage.setItem('kr8_tour_seen:thai', '1'); if (!panel) localStorage.setItem('kr8_iw_seen:host', '1'); } catch (e) { /* private */ } }, PANEL);
    const p = await c.newPage(); const errs = []; watch(p, errs); const r = { w, h, l, issues: [] };
    try {
      await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' });
      await p.waitForSelector('#guestLangBtn', { timeout: 40000 }); await p.waitForTimeout(PANEL ? 5000 : 4500);
      r.state = await p.evaluate(() => ['visitorLanding', 'joinPrompt', 'tourStage', 'sh-signin'].filter((i) => document.getElementById(i)).join(','));
      if (PANEL && !/visitorLanding/.test(r.state)) r.note = 'landing panel did not open this time (no host of the week?)';
      r.btn = (await p.textContent('#guestLangBtn')).trim(); if (r.btn !== NAME[l]) r.issues.push('pill shows ' + r.btn);
      r.over = await p.evaluate(() => { const R = (e) => e.getBoundingClientRect(), bt = R(document.getElementById('feedLangBtn')), hit = [];
        document.querySelectorAll('.v8-app-root button, .v8-app-root a, .v8-app-root b, .v8-app-root p, .v8-app-root h2, .v8-app-root span, .v8-app-root small, .v8-app-root svg, .v8-app-root img:not(.vl-poster)').forEach((e) => {
          if (e.closest('#guestLang')) return; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return;
          const q = R(e); if (q.width < 3 || q.height < 3 || q.width > innerWidth * 0.9 && q.height > innerHeight * 0.4) return;
          if (e.tagName === 'IMG' && q.height > 200) return;   // the Reel's own picture
          let a = e.parentElement; while (a) { const s2 = getComputedStyle(a); if (s2.visibility === 'hidden' || s2.display === 'none' || +s2.opacity < 0.05) return; a = a.parentElement; }
          if (!(q.right <= bt.left || q.left >= bt.right || q.bottom <= bt.top || q.top >= bt.bottom)) hit.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className && e.className.baseVal === undefined ? e.className : '').split(' ')[0]) + ' ' + Math.round(q.left) + ',' + Math.round(q.top) + ' ' + Math.round(q.width) + 'x' + Math.round(q.height) + ' ' + (e.textContent || '').trim().slice(0, 12)); });
        return { btn: [Math.round(bt.left), Math.round(bt.top), Math.round(bt.right), Math.round(bt.bottom)], vw: innerWidth, hit: [...new Set(hit)].slice(0, 8) }; });
      if (r.over.hit.length) r.issues.push('pill overlaps ' + r.over.hit.join(' ; '));
      if (r.over.btn[0] < 0 || r.over.btn[2] > w) r.issues.push('pill outside the screen');
      r.slides = await p.evaluate(() => document.querySelectorAll('.v8-screen.active .slide, #s-feed .slide').length);
      await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_1closed.png` });
      await p.click('#guestLangBtn'); await p.waitForSelector('#guestLangList'); await p.waitForTimeout(400);
      r.list = await p.evaluate(() => { const os = [...document.querySelectorAll('#guestLangList .lgp-o')]; const bad = []; os.forEach((o) => { const q = o.getBoundingClientRect(); if (q.left < 0 || q.right > innerWidth || q.bottom > innerHeight || o.scrollWidth > o.clientWidth + 1) bad.push(o.textContent); const top = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); if (top !== o) bad.push('covered ' + o.textContent); }); return { n: os.length, on: (document.querySelector('#guestLangList .lgp-o.on') || {}).textContent, bad }; });
      if (r.list.n !== 6 || r.list.on !== NAME[l] || r.list.bad.length) r.issues.push('list ' + JSON.stringify(r.list));
      await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_2open.png` });
      await p.mouse.click(w * 0.3, h * 0.45); await p.waitForTimeout(400);
      if (await p.$('#guestLangList')) r.issues.push('list did not close on a tap outside');
      const to = langs.length > 1 ? langs[(langs.indexOf(l) + 1) % langs.length] : (l === 'ja' ? 'ko' : 'ja');
      const dock = () => p.evaluate(() => [...document.querySelectorAll('.dock [data-tab]')].map((e) => e.textContent.trim()).join('|'));
      const before = await dock();
      await p.click('#guestLangBtn'); await p.waitForSelector('#guestLangList'); await p.click(`#guestLangList [data-pick-lang="${to}"]`); await p.waitForTimeout(1200);
      r.to = to; const b2 = (await p.textContent('#guestLangBtn')).trim(); if (b2 !== NAME[to]) r.issues.push('did not switch: ' + b2);
      r.dock = before + ' -> ' + (await dock()); if (before === (await dock())) r.issues.push('app words did not change');
      if ((await p.evaluate(() => localStorage.getItem('kr8_lang'))) !== to) r.issues.push('not saved');
      await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForSelector('#guestLangBtn', { timeout: 40000 }); await p.waitForTimeout(2500);
      r.afterReload = (await p.textContent('#guestLangBtn')).trim() + ' ' + (await p.evaluate(() => localStorage.getItem('kr8_lang') + ' html=' + document.documentElement.lang));
      if (!r.afterReload.startsWith(NAME[to] + ' ' + to + ' ')) r.issues.push('lost on reload: ' + r.afterReload);
      // other tabs: no pill (it belongs to the Feed)
      await p.click('.dock [data-tab="people"]'); await p.waitForTimeout(900); r.onPeople = !!(await p.$('#guestLang'));
      if (r.onPeople) r.issues.push('pill shows on the People tab');
    } catch (e) { r.issues.push('ERR ' + String(e).slice(0, 300)); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_ERR.png` }).catch(() => {}); }
    r.errs = errs.filter((e) => !/429/.test(e)); console.log(JSON.stringify(r)); await c.close();
  }
  await b.close();
})();
