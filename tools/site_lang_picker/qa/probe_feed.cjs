// Guest Feed (returning guest: tour seen), top area, per language. usage: [BASE=...] LANGS=.. SIZE=360x640 node probe_feed.cjs
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const fs = require('fs'); const OUTD = process.env.SHOTS || '/dev/shm/shots'; fs.mkdirSync(OUTD, { recursive: true });
const LOC = { en: 'en-US', th: 'th-TH', zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
const langs = (process.env.LANGS || 'en,hi,ja').split(','), [w, h] = (process.env.SIZE || '360x640').split('x').map(Number);
(async () => { const b = await launch();
  for (const l of langs) { const c = await ctx(b, w, h, { locale: LOC[l] });
    await c.addInitScript(() => { try { localStorage.setItem('kr8_tour_seen:traveller', '1'); localStorage.setItem('kr8_tour_seen:thai', '1'); localStorage.setItem('kr8_iw_seen:host', '1'); } catch (e) {} });
    const p = await c.newPage(); const errs = []; watch(p, errs);
    await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(9000);
    const info = await p.evaluate(() => { const out = []; const scr = document.querySelector('.v8-screen.active') || document.body; scr.querySelectorAll('*').forEach((e) => { const q = e.getBoundingClientRect(); if (q.top < 190 && q.bottom > 0 && q.width > 8 && q.width < innerWidth - 4 && q.height > 8 && q.height < 80) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity < 0.05) return; if ([...e.children].some((ch) => { const r = ch.getBoundingClientRect(); return r.width > 8 && r.height > 8; })) return; out.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className && e.className.baseVal === undefined ? e.className : '').split(' ')[0]) + ' ' + Math.round(q.left) + ',' + Math.round(q.top) + ' ' + Math.round(q.width) + 'x' + Math.round(q.height) + ' ' + (e.textContent || '').trim().slice(0, 14)); } }); return { ids: ['visitorLanding', 'joinPrompt', 'tourStage'].filter((i) => document.getElementById(i)), top: out.slice(0, 30) }; });
    await p.screenshot({ path: `${OUTD}/feed_${w}_${l}.png` });
    console.log(l, JSON.stringify(info)); await c.close(); }
  await b.close(); })();
