// App QA 4: the sign-in sheet's language line for a guest. usage: [BASE=...] LANG_=en SIZE=390x844 node app4.cjs
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const fs = require('fs');
const OUTD = process.env.SHOTS || '/dev/shm/shots'; fs.mkdirSync(OUTD, { recursive: true });
const LOC = { en: 'en-US', th: 'th-TH', zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
const NAME = { en: 'English', th: 'ไทย', zh: '中文', hi: 'हिन्दी', ja: '日本語', ko: '한국어' };
const l = process.env.LANG_ || 'en', [w, h] = (process.env.SIZE || '390x844').split('x').map(Number), tag = process.env.TAG || 'app4';
(async () => {
  const b = await launch(); const r = { base: BASE, l, w, h, issues: [] };
  const c = await ctx(b, w, h, { locale: LOC[l] }); const p = await c.newPage(); const errs = []; watch(p, errs);
  try {
    await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#tourSkip', { timeout: 40000 }); await p.waitForTimeout(2500); await p.click('#tourSkip'); await p.waitForTimeout(2500);
    await p.click('.dock [data-tab="me"]'); await p.waitForTimeout(2500);
    if (!(await p.$('#sh-signin'))) { r.how = await p.evaluate(() => [...document.querySelectorAll('.v8-screen.active button, .v8-screen.active a')].filter((e) => e.getBoundingClientRect().width > 0).slice(0, 12).map((e) => (e.id || e.className).toString().slice(0, 30) + ':' + e.textContent.trim().slice(0, 24)));
      const j = await p.$('#guestSignInBtn'); if (j) { await j.click(); await p.waitForTimeout(2000); } }
    await p.waitForSelector('#sh-signin', { timeout: 8000 }); await p.waitForTimeout(800);
    const box = () => p.evaluate(() => { const s = document.getElementById('sh-signin'), b2 = document.getElementById('siLangBtn'); const R = (e) => { const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]; }; return { sheet: R(s), btn: b2 ? R(b2) : null, txt: b2 ? b2.textContent.trim() : null, vh: innerHeight, scrolls: s.scrollHeight > s.clientHeight + 1 }; });
    r.si = await box(); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_si1.png` });
    if (!r.si.btn) r.issues.push('no language line on the sign-in sheet'); else {
      if (r.si.txt !== NAME[l]) r.issues.push('sheet button shows ' + r.si.txt);
      await p.evaluate(() => document.getElementById('siLangBtn').scrollIntoView({ block: 'nearest' })); await p.click('#siLangBtn'); await p.waitForSelector('#siLangList'); await p.waitForTimeout(500);
      r.open = await p.evaluate(() => { const s = document.getElementById('sh-signin'); s.scrollTop = s.scrollHeight; const os = [...document.querySelectorAll('#siLangList .lgp-o')]; return { n: os.length, clipped: os.filter((o) => o.scrollWidth > o.clientWidth + 1).map((o) => o.textContent), below: os.filter((o) => o.getBoundingClientRect().bottom > innerHeight).length }; });
      if (r.open.n !== 6 || r.open.clipped.length || r.open.below) r.issues.push('sheet list ' + JSON.stringify(r.open));
      await p.waitForTimeout(300); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_si2.png` });
      const to = l === 'ko' ? 'ja' : 'ko';
      await p.click(`#siLangList [data-pick-lang="${to}"]`); await p.waitForTimeout(1200);
      r.after = await p.evaluate(() => ({ saved: localStorage.getItem('kr8_lang'), h: (document.querySelector('#sh-signin h3') || {}).textContent, btn: ((document.getElementById('siLangBtn') || {}).textContent || '').trim(), open: !!document.getElementById('sh-signin') }));
      if (r.after.saved !== to || r.after.btn !== NAME[to] || !r.after.open) r.issues.push('sheet choice ' + JSON.stringify(r.after));
      await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_si3.png` });
    }
  } catch (e) { r.issues.push('ERR ' + String(e).slice(0, 300)); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_ERR.png` }).catch(() => {}); }
  r.errs = errs; console.log(JSON.stringify(r)); await c.close(); await b.close();
})();
