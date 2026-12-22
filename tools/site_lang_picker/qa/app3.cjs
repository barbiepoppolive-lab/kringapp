// App QA 3: a guest who lands on the join card first (a shared Reel link with a source code) and on the sign-in sheet: the language line on both.
// Also counts the Feed slides a guest gets. usage: [BASE=...] LANG_=en SIZE=390x844 REEL=<id> node app3.cjs
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const fs = require('fs');
const OUTD = process.env.SHOTS || '/dev/shm/shots'; fs.mkdirSync(OUTD, { recursive: true });
const LOC = { en: 'en-US', th: 'th-TH', zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
const NAME = { en: 'English', th: 'ไทย', zh: '中文', hi: 'हिन्दी', ja: '日本語', ko: '한국어' };
const l = process.env.LANG_ || 'en', [w, h] = (process.env.SIZE || '390x844').split('x').map(Number), tag = process.env.TAG || 'app3', reel = process.env.REEL || 'ynxtw4f';
(async () => {
  const b = await launch(); const r = { base: BASE, l, w, h, issues: [] };
  const c = await ctx(b, w, h, { locale: LOC[l] }); const p = await c.newPage(); const errs = []; watch(p, errs);
  try {
    await p.goto(`${BASE}/app/?reel=${reel}&ref=home-en`, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('#joinPrompt', { timeout: 45000 }); await p.waitForTimeout(1200);
    r.tour = !!(await p.$('#tourStage'));
    const box = () => p.evaluate(() => { const R = (e) => { if (!e) return null; const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]; }; return { card: R(document.getElementById('joinPrompt')), btn: R(document.getElementById('jpLangBtn')), line: R(document.getElementById('jpLine')), goog: R(document.getElementById('jpGoogle')), x: R(document.querySelector('.jp-x')), more: R(document.getElementById('jpMore2')), vh: innerHeight, vw: innerWidth }; });
    r.card = await box();
    r.btn = ((await p.textContent('#jpLangBtn').catch(() => '')) || '').trim(); if (r.btn !== NAME[l]) r.issues.push('join card button shows "' + r.btn + '"');
    await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_jp1.png` });
    await p.click('#jpLangBtn'); await p.waitForSelector('#jpLangList'); await p.waitForTimeout(400);
    r.open = await p.evaluate(() => { const os = [...document.querySelectorAll('#jpLangList .lgp-o')]; const j = document.getElementById('joinPrompt').getBoundingClientRect(); return { n: os.length, top: Math.round(j.top), bottom: Math.round(j.bottom), vh: innerHeight, clipped: os.filter((o) => o.scrollWidth > o.clientWidth + 1).map((o) => o.textContent), out: os.filter((o) => { const q = o.getBoundingClientRect(); return q.left < j.left || q.right > j.right || q.bottom > j.bottom; }).map((o) => o.textContent) }; });
    if (r.open.n !== 6 || r.open.top < 0 || r.open.bottom > r.open.vh || r.open.clipped.length || r.open.out.length) r.issues.push('join card list ' + JSON.stringify(r.open));
    await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_jp2.png` });
    const to = l === 'hi' ? 'ja' : 'hi';
    await p.click(`#jpLangList [data-pick-lang="${to}"]`); await p.waitForTimeout(1200);
    r.after = await p.evaluate(() => ({ saved: localStorage.getItem('kr8_lang'), h: (document.getElementById('jpH') || {}).textContent, btn: ((document.getElementById('jpLangBtn') || {}).textContent || '').trim(), listOpen: !!document.getElementById('jpLangList') }));
    if (r.after.saved !== to || r.after.btn !== NAME[to] || r.after.listOpen) r.issues.push('join card choice ' + JSON.stringify(r.after));
    await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_jp3.png` });
    // the sign-in sheet ("Other ways to join")
    const more = await p.$('#jpMore2') || await p.$('#jpMore');
    if (more) { await more.click(); await p.waitForSelector('#sh-signin', { timeout: 8000 }); await p.waitForTimeout(900);
      r.si = await p.evaluate(() => { const s = document.getElementById('sh-signin'), b2 = document.getElementById('siLangBtn'); const R = (e) => { const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]; }; return { sheet: R(s), btn: b2 ? R(b2) : null, txt: b2 ? b2.textContent.trim() : null, vh: innerHeight, scroll: s.scrollHeight > s.clientHeight + 1 }; });
      await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_si1.png` });
      if (!r.si.btn) r.issues.push('no language line on the sign-in sheet');
      else { await p.evaluate(() => document.getElementById('siLangBtn').scrollIntoView({ block: 'nearest' })); await p.click('#siLangBtn'); await p.waitForSelector('#siLangList'); await p.waitForTimeout(400); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_si2.png` });
        await p.click('#siLangList [data-pick-lang="ko"]'); await p.waitForTimeout(1000);
        r.siAfter = await p.evaluate(() => ({ saved: localStorage.getItem('kr8_lang'), h: (document.querySelector('#sh-signin h3') || {}).textContent, btn: ((document.getElementById('siLangBtn') || {}).textContent || '').trim() }));
        if (r.siAfter.saved !== 'ko') r.issues.push('sign-in sheet choice ' + JSON.stringify(r.siAfter));
        await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_si3.png` }); }
    } else r.note = 'no "other ways" link on this card';
    r.url = p.url().replace(BASE, '');
  } catch (e) { r.issues.push('ERR ' + String(e).slice(0, 300)); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_ERR.png` }).catch(() => {}); }
  r.errs = errs; await c.close();
  // Feed slides for a brand-new guest (tour skipped, Feed tab)
  { const c2 = await ctx(b, w, h, { locale: LOC[l] }); const p2 = await c2.newPage(); const e2 = []; watch(p2, e2);
    try { await p2.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' }); await p2.waitForSelector('#tourSkip', { timeout: 40000 }); await p2.waitForTimeout(2500); await p2.click('#tourSkip'); await p2.waitForTimeout(1500);
      await p2.click('.dock [data-tab="feed"]').catch(() => {}); await p2.waitForTimeout(7000);
      r.feed = await p2.evaluate(() => { const scr = document.querySelector('.v8-screen.active') || document.body; const cls = {}; scr.querySelectorAll('*').forEach((e) => { const k = typeof e.className === 'string' ? e.className.split(/\s+/)[0] : ''; if (k) cls[k] = (cls[k] || 0) + 1; }); return { videos: document.querySelectorAll('video.reel-video').length, repeated: Object.entries(cls).filter(([k, n]) => n >= 40 && n <= 120).sort((a, b) => b[1] - a[1]).slice(0, 14) }; });
      await p2.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_feed.png` });
    } catch (e) { r.issues.push('FEED ' + String(e).slice(0, 200)); }
    r.errsFeed = e2; await c2.close(); }
  console.log(JSON.stringify(r)); await b.close();
})();
