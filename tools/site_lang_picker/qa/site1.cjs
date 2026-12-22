// Site QA: every home page, slide by slide. usage: [BASE=https://<preview>] LANGS=zh,ja SIZES=390x844 node site1.cjs   -> shots/site_<w>_<lang>_<n>.png + one JSON line per page
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const fs = require('fs');
const OUTD = process.env.SHOTS || '/dev/shm/shots'; fs.mkdirSync(OUTD, { recursive: true });
const NAME = { en: 'English', th: 'ไทย', zh: '中文', hi: 'हिन्दी', ja: '日本語', ko: '한국어' };
const PATHS = { th: '/', en: '/en/', zh: '/zh/', hi: '/hi/', ja: '/ja/', ko: '/ko/' };
const sizes = (process.env.SIZES || '360x640,390x844,412x915,1366x768').split(',').map((s) => s.split('x').map(Number));
const langs = (process.env.LANGS || 'zh,hi,ja,ko,en,th').split(',');
const SHOT = process.env.NOSHOT ? false : true;
(async () => {
  const b = await launch();
  for (const [w, h] of sizes) for (const l of langs) {
    const c = await ctx(b, w, h, { locale: 'en-US' }); const p = await c.newPage(); const errs = []; watch(p, errs);
    const r = { w, h, l, issues: [] };
    try {
      await p.goto(BASE + PATHS[l], { waitUntil: 'load' }); await p.waitForTimeout(1800);
      r.url = p.url().replace(BASE, ''); r.htmlLang = await p.evaluate(() => document.documentElement.lang);
      r.title = await p.title();
      // picker
      r.pick = (await p.textContent('#lgp summary')).trim(); if (r.pick !== NAME[l]) r.issues.push('picker shows ' + r.pick);
      await p.click('#lgp summary'); await p.waitForTimeout(250);
      r.menu = await p.evaluate(() => { const R = (e) => e.getBoundingClientRect(); const as = [...document.querySelectorAll('#lgp .lgl a')]; const bad = [];
        as.forEach((a) => { const q = R(a); if (q.left < 0 || q.right > innerWidth || q.width < 60 || a.scrollWidth > a.clientWidth + 1) bad.push('menu ' + a.textContent); });
        return { n: as.length, on: (document.querySelector('#lgp .lgl a.on') || {}).textContent, hrefs: as.map((a) => a.getAttribute('href')).join(' '), bad, open: document.getElementById('lgp').open }; });
      if (r.menu.n !== 6 || r.menu.on !== NAME[l] || r.menu.bad.length) r.issues.push('menu ' + JSON.stringify(r.menu));
      if (SHOT) await p.screenshot({ path: `${OUTD}/site_${w}_${l}_0menu.png` });
      await p.mouse.click(w / 2, h * 0.6); await p.waitForTimeout(250);
      if (await p.evaluate(() => document.getElementById('lgp').open)) r.issues.push('menu did not close on outside tap');
      // links into the app carry the language
      r.links = await p.evaluate(() => [...new Set([...document.querySelectorAll('a[href*="/app/"]')].map((a) => { const u = new URL(a.href); return u.pathname + ' lang=' + u.searchParams.get('lang') + (u.searchParams.get('join') ? ' join' : '') + (u.searchParams.get('ref') ? ' ref=' + u.searchParams.get('ref') : ''); }))].join(' ; '));
      if (!['th', 'en'].includes(l)) { const bad = await p.evaluate((L) => [...document.querySelectorAll('a[href*="/app/"]')].filter((a) => new URL(a.href).searchParams.get('lang') !== L).map((a) => a.outerHTML.slice(0, 90)), l); if (bad.length) r.issues.push('app links without lang: ' + bad.join(' | ')); }
      // slide by slide
      const stops = await p.evaluate(() => [...document.querySelectorAll('[data-stop]')].map((e) => e.id));
      r.stops = stops.length;
      for (let i = 0; i < stops.length; i++) {
        await p.evaluate((id) => { const e = document.getElementById(id); e.scrollIntoView({ block: 'start', behavior: 'instant' }); }, stops[i]);
        await p.waitForTimeout(i === 0 ? 900 : stops[i] === "s4" ? 7000 : 3000);
        const chk = await p.evaluate((id) => {
          const s = document.getElementById(id), R = (e) => e.getBoundingClientRect(), sr = R(s), out = [];
          const vis = (e) => { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return false; const q = R(e); return q.width > 1 && q.height > 1; };
          // text boxes inside this slide: outside the screen, or their text wider than the box
          s.querySelectorAll('h1,h2,h3,p,b,strong,small,span,a,button,li').forEach((e) => {
            if (!vis(e) || !e.textContent.trim() || e.closest('.meme,.pop,.wall,svg')) return;
            let a = e; while (a && a !== s) { const cs = getComputedStyle(a); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return; a = a.parentElement; }
            const q = R(e); const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
            if (!own) return;
            const cls = (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '');
            if (q.left < -1 || q.right > innerWidth + 1) out.push('offscreen-x ' + e.tagName + cls + ' "' + e.textContent.trim().slice(0, 24) + '" ' + Math.round(q.left) + '..' + Math.round(q.right));
            const cs = getComputedStyle(e);
            if (e.scrollWidth > e.clientWidth + 2 && cs.display !== 'inline' && cs.overflow !== 'visible') out.push('clipped ' + e.tagName + cls + ' "' + e.textContent.trim().slice(0, 24) + '" ' + e.scrollWidth + '>' + e.clientWidth);
            if (cs.whiteSpace === 'nowrap' && cs.display !== 'inline' && e.scrollWidth > e.clientWidth + 2) out.push('nowrap-over ' + e.tagName + cls + ' "' + e.textContent.trim().slice(0, 24) + '"');
          });
          return { h: Math.round(sr.height), sw: document.documentElement.scrollWidth, out: [...new Set(out)].slice(0, 12) };
        }, stops[i]);
        if (chk.sw > w + 1) r.issues.push(stops[i] + ' page wider than screen ' + chk.sw);
        if (chk.out.length) r.issues.push(stops[i] + ': ' + chk.out.join(' ; '));
        if (SHOT) await p.screenshot({ path: `${OUTD}/site_${w}_${l}_${i + 1}${stops[i]}.png` });
      }
      // footer
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(700);
      if (SHOT) await p.screenshot({ path: `${OUTD}/site_${w}_${l}_9footer.png` });
      r.footer = await p.evaluate(() => { const f = document.querySelector('footer.ft'); return f ? f.innerText.replace(/\s+/g, ' ').slice(0, 260) : 'NO FOOTER'; });
    } catch (e) { r.issues.push('ERR ' + String(e).slice(0, 300)); }
    r.errs = errs; console.log(JSON.stringify(r)); await c.close();
  }
  await b.close();
})();
