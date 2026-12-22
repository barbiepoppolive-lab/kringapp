// App QA 2: (a) a guest who skips the tour still gets the whole Feed (slide count), (b) the join card at the tour's last step and its language line.
// usage: [BASE=...] LANG_=ja SIZE=390x844 node app2.cjs
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const fs = require('fs');
const OUTD = process.env.SHOTS || '/dev/shm/shots'; fs.mkdirSync(OUTD, { recursive: true });
const LOC = { en: 'en-US', th: 'th-TH', zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
const l = process.env.LANG_ || 'en', [w, h] = (process.env.SIZE || '390x844').split('x').map(Number), tag = process.env.TAG || 'app2';
(async () => {
  const b = await launch(); const r = { base: BASE, l, w, h, issues: [] };
  // (a) feed
  { const c = await ctx(b, w, h, { locale: LOC[l] }); const p = await c.newPage(); const errs = []; watch(p, errs);
    await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('#tourSkip', { timeout: 40000 }); await p.waitForTimeout(2500);
    await p.click('#tourSkip'); await p.waitForTimeout(6000);
    r.tourGone = !(await p.$('#tourStage')); r.langBtnGone = !(await p.$('#tourLang'));
    r.feed = await p.evaluate(() => { const n = (s) => document.querySelectorAll(s).length; const cls = {}; document.querySelectorAll('.v8-screen.active *').forEach((e) => { String(e.className && e.className.baseVal === undefined ? e.className : '').split(/\s+/).forEach((k) => { if (/slide|reel/i.test(k)) cls[k] = (cls[k] || 0) + 1; }); }); return { videos: n('video.reel-video'), top: Object.entries(cls).sort((a, b) => b[1] - a[1]).slice(0, 8) }; });
    await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_feed.png` }); r.errsFeed = errs; await c.close(); }
  // (b) the join card at the last tour step
  { const c = await ctx(b, w, h, { locale: LOC[l] }); const p = await c.newPage(); const errs = []; watch(p, errs);
    await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('#tourNext', { timeout: 40000 }); await p.waitForTimeout(3000);
    r.steps = [];
    for (let i = 0; i < 16; i++) {
      if (await p.$('#joinPrompt')) break;
      r.steps.push((await p.textContent('#tourCtr').catch(() => '?')).trim() + (await p.$('#tourLang') ? ' +lang' : ''));
      const nx = await p.$('#tourNext'); if (nx) await nx.click({ force: true }).catch(() => {}); else await p.mouse.click(w / 2, h * 0.5);
      await p.waitForTimeout(2600);
      const side = await p.$('.t2-side'); if (side && !(await p.$('.tr-voted')) && (await p.textContent('#tourCtr').catch(() => '')).trim().startsWith('3')) { await p.mouse.click(w * 0.3, h * 0.45); await p.waitForTimeout(2600); }
    }
    r.join = !!(await p.$('#joinPrompt'));
    if (r.join) {
      await p.waitForTimeout(2500); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_join1.png` });
      r.jp = await p.evaluate(() => { const R = (e) => { const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]; }; const j = document.getElementById('joinPrompt'), bt = document.getElementById('jpLangBtn'); return { card: R(j), btn: bt ? R(bt) : null, txt: bt ? bt.textContent.trim() : null, vh: innerHeight }; });
      if (!r.jp.btn) r.issues.push('no language line on the join card');
      else {
        await p.click('#jpLangBtn', { force: true }); await p.waitForTimeout(500);
        r.jpOpen = await p.evaluate(() => { const os = [...document.querySelectorAll('#jpLangList .lgp-o')]; const j = document.getElementById('joinPrompt').getBoundingClientRect(); return { n: os.length, top: Math.round(j.top), bottom: Math.round(j.bottom), clipped: os.filter((o) => o.scrollWidth > o.clientWidth + 1).map((o) => o.textContent) }; });
        await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_join2.png` });
        if (r.jpOpen.n !== 6 || r.jpOpen.top < 0 || r.jpOpen.clipped.length) r.issues.push('join card list ' + JSON.stringify(r.jpOpen));
        const to = l === 'ko' ? 'ja' : 'ko';
        await p.click(`#jpLangList [data-pick-lang="${to}"]`, { force: true }).catch((e) => r.issues.push('pick failed ' + String(e).slice(0, 120))); await p.waitForTimeout(1200);
        r.jpAfter = await p.evaluate(() => ({ saved: localStorage.getItem('kr8_lang'), h: (document.getElementById('jpH') || {}).textContent, btn: (document.getElementById('jpLangBtn') || {}).textContent }));
        if (r.jpAfter.saved !== to) r.issues.push('join card choice not saved');
        await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_join3.png` });
      }
    } else r.issues.push('join card not reached: ' + r.steps.join(' > '));
    r.errsJoin = errs; await c.close(); }
  console.log(JSON.stringify(r)); await b.close();
})();
