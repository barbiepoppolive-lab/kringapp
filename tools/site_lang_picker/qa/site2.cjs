// Site QA 2 (22 Dec fixes): (a) the chat slide's parrot line + sample chat, (b) the winner pop-up on the Rings slide (daily wording), (c) the top bar over the last slide / footer.
// usage: [BASE=...] LANGS=th,en,zh,hi,ja,ko SIZE=390x844 node site2.cjs
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const fs = require('fs');
const OUTD = process.env.SHOTS || '/dev/shm/shots'; fs.mkdirSync(OUTD, { recursive: true });
const PATHS = { th: '/', en: '/en/', zh: '/zh/', hi: '/hi/', ja: '/ja/', ko: '/ko/' };
const WON = { th: 'ผู้ชนะการแข่งประจำวัน', en: 'Daily race winner', zh: '每日比赛获奖者', hi: 'डेली रेस का विजेता', ja: 'デイリーレースの入賞者', ko: '데일리 레이스 수상자' };
const CHAT = { zh: '你用中文打字，对方看到的是泰语。', hi: 'आप हिंदी में लिखते हैं, वो थाई में पढ़ते हैं।', ja: 'あなたが日本語で打つと、相手はタイ語で読める。', ko: '한국어로 쓰면 상대는 태국어로 읽어요.', en: 'You type in Thai, they read it in English.', th: 'คุณพิมพ์ไทย เขาอ่านเป็นอังกฤษครับ' };
const langs = (process.env.LANGS || 'th,en,zh,hi,ja,ko').split(','), [w, h] = (process.env.SIZE || '390x844').split('x').map(Number), tag = process.env.TAG || 'site2';
(async () => {
  const b = await launch();
  for (const l of langs) {
    const c = await ctx(b, w, h, {}); const p = await c.newPage(); const errs = []; watch(p, errs); const r = { l, w, h, issues: [] };
    const go = async (id, ms) => { await p.evaluate((i) => document.getElementById(i).scrollIntoView({ block: 'start', behavior: 'instant' }), id); await p.waitForTimeout(ms); };
    try {
      await p.goto(BASE + PATHS[l], { waitUntil: 'load' }); await p.waitForTimeout(1500);
      // (a) chat slide
      await go('s4', 7000);
      r.chat = await p.evaluate(() => { const s = document.getElementById('s4'); return { line: s.querySelector('.say.mango p').textContent, inMsgs: [...s.querySelectorAll('.in-m .bub')].map((x) => [...x.querySelectorAll('span')].map((y) => y.className + '=' + y.textContent.slice(0, 26)).join(' | ')), outMsgs: [...s.querySelectorAll('.out-m .bub')].map((x) => x.textContent.slice(0, 30)) }; });
      if (r.chat.line !== CHAT[l]) r.issues.push('chat line: ' + r.chat.line);
      await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_1chat.png` });
      // (b) winner pop-up
      await go('s1', 3500);
      await p.click('#s1 .pp.p1'); await p.waitForSelector('#s1 .pop.on', { timeout: 5000 }); await p.waitForTimeout(700);
      r.pop = await p.evaluate(() => document.querySelector('#s1 .pop.on .pcard').innerText.replace(/\s+/g, ' '));
      if (!r.pop.includes(WON[l])) r.issues.push('winner card: ' + r.pop);
      if (/week|สัปดาห์|TrueMoney/i.test(r.pop)) r.issues.push('weekly wording left: ' + r.pop);
      await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_2winner.png` });
      await p.click('#s1 .pop.on .px'); await p.waitForTimeout(300);
      // (c) the fixed top bar over the last slide and the footer
      const over = () => p.evaluate(() => { const R = (e) => e.getBoundingClientRect(); const bar = R(document.querySelector('#lgp summary')); const hit = [];
        document.querySelectorAll('#s7 .say, #s7 h2, #s7 .big b').forEach((e) => { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity < 0.05) return; const rg = document.createRange(); rg.selectNodeContents(e); const q = e.matches('.say') ? R(e) : rg.getBoundingClientRect(); if (q.top < 0) return;   /* cut off by the top of the screen at the very end of the page: not a reading position */ if (q.width && !(q.right <= bar.left || q.left >= bar.right || q.bottom <= bar.top || q.top >= bar.bottom)) hit.push((e.className || e.tagName) + ' "' + e.textContent.slice(0, 20) + '"'); });
        return { bar: [Math.round(bar.left), Math.round(bar.right)], label: (document.querySelector('#lgp summary span') ? getComputedStyle(document.querySelector('#lgp summary span')).display : ''), hit }; });
      await go('s7', 3500); r.fin = await over(); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_3join.png` });
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(1200);
      r.foot = await over(); await p.screenshot({ path: `${OUTD}/${tag}_${w}_${l}_4footer.png` });
      if (r.fin.hit.length) r.issues.push('picker over the last slide: ' + r.fin.hit.join(', '));
      if (r.foot.hit.length) r.issues.push('picker over a bubble at the footer: ' + r.foot.hit.join(', '));
      // the globe still opens the six choices here
      await p.click('#lgp summary'); await p.waitForTimeout(300); r.menuAtFooter = await p.evaluate(() => document.getElementById('lgp').open && document.querySelectorAll('#lgp .lgl a').length);
      if (r.menuAtFooter !== 6) r.issues.push('picker does not open at the footer');
    } catch (e) { r.issues.push('ERR ' + String(e).slice(0, 300)); }
    r.errs = errs; console.log(JSON.stringify(r)); await c.close();
  }
  await b.close();
})();
