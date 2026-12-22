// App QA 6: the guest Me tab's prize peek (tap the orb): today's race, three top seats ฿150 / ฿80 / ฿50, no weekly wording. usage: [BASE=...] LANGS=en,th,.. SIZE=390x844 node app6.cjs
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const fs = require('fs');
const OUTD = process.env.SHOTS || '/dev/shm/shots'; fs.mkdirSync(OUTD, { recursive: true });
const LOC = { en: 'en-US', th: 'th-TH', zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
const HEAD = { en: 'Today’s race: top 3', th: 'ท็อป 3 วันนี้', zh: '今日比赛：前 3 名', hi: 'आज की रेस: टॉप 3', ja: '今日のレース：トップ3', ko: '오늘의 레이스: 톱 3' };
const langs = (process.env.LANGS || 'en,th,zh,hi,ja,ko').split(','), [w, h] = (process.env.SIZE || '390x844').split('x').map(Number), tag = process.env.TAG || 'app6';
(async () => {
  const b = await launch();
  for (const l of langs) {
    const c = await ctx(b, w, h, { locale: LOC[l] }); const p = await c.newPage(); const errs = []; watch(p, errs); const r = { l, w, h, issues: [] };
    try {
      await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#tourSkip', { timeout: 40000 }); await p.waitForTimeout(2500); await p.click('#tourSkip'); await p.waitForTimeout(2000);
      await p.click('.dock [data-tab="me"]'); await p.waitForSelector('#meOrb', { timeout: 15000 }); await p.waitForTimeout(2500);
      r.meText = await p.evaluate(() => (document.getElementById('vmeRoot') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 400));
      await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_1me.png` });
      await p.click('#meOrb'); await p.waitForSelector('#vmPeek', { timeout: 8000 }); await p.waitForTimeout(1500);
      r.peek = await p.evaluate(() => { const s = document.getElementById('vmPeek'); const q = s.getBoundingClientRect(); return { h: document.getElementById('vmPeekH').textContent, seats: [...s.querySelectorAll('.vm-seat')].map((e) => e.getAttribute('data-rank') + ':' + e.querySelector('.vm-sn').textContent + ':' + ((e.querySelector('.vm-sp') || {}).textContent || '') + ':' + ((e.querySelector('.vm-sr') || {}).textContent || '')), imgs: s.querySelectorAll('.vm-seat img').length, text: s.innerText.replace(/\s+/g, ' '), fits: q.bottom <= innerHeight + 1 && q.top >= 0, clipped: [...s.querySelectorAll('.vm-sn, .vm-sp, h2, .vm-top8, .vm-yt b, .vm-yt small, .vm-ybtn')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent) }; });
      if (r.peek.h !== HEAD[l]) r.issues.push('title is "' + r.peek.h + '"');
      const prizes = r.peek.seats.map((s) => s.split(':')[2]).join(' ');
      if (prizes !== '฿80 ฿150 ฿50') r.issues.push('prizes shown: ' + prizes);
      if (/1,200|550|400|week|สัปดาห์|周|हफ़्त|週|주간|이번 주/i.test(r.peek.text)) r.issues.push('weekly wording or prize left: ' + r.peek.text.slice(0, 200));
      if (r.peek.imgs) r.issues.push('weekly faces still shown');
      if (!r.peek.fits || r.peek.clipped.length) r.issues.push('layout ' + JSON.stringify({ fits: r.peek.fits, clipped: r.peek.clipped }));
      if (l !== 'en' && !['th'].includes(l) && /[A-Za-z]{4,}/.test(r.peek.text.replace(/Kring|Reels?|Rings?|LINE|Google/g, ''))) r.issues.push('English left in the sheet: ' + r.peek.text.slice(0, 160));
      await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_2peek.png` });
    } catch (e) { r.issues.push('ERR ' + String(e).slice(0, 300)); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_ERR.png` }).catch(() => {}); }
    r.errs = errs; console.log(JSON.stringify(r)); await c.close();
  }
  await b.close();
})();
