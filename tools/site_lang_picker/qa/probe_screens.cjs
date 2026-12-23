// Every guest screen's top area (returning guest). usage: [BASE=...] LANGS=en SIZE=360x640 node probe_screens.cjs
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const fs = require('fs'); const OUTD = process.env.SHOTS || '/dev/shm/shots'; fs.mkdirSync(OUTD, { recursive: true });
const LOC = { en: 'en-US', th: 'th-TH', zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
const langs = (process.env.LANGS || 'en').split(','), [w, h] = (process.env.SIZE || '360x640').split('x').map(Number);
(async () => { const b = await launch();
  for (const l of langs) { const c = await ctx(b, w, h, { locale: LOC[l] });
    await c.addInitScript(() => { try { localStorage.setItem('kr8_tour_seen:traveller', '1'); localStorage.setItem('kr8_tour_seen:thai', '1'); localStorage.setItem('kr8_iw_seen:host', '1'); } catch (e) {} });
    const p = await c.newPage(); const errs = []; watch(p, errs);
    await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(8000);
    const top = () => p.evaluate(() => { const out = []; document.querySelectorAll('.v8-app-root *').forEach((e) => { const q = e.getBoundingClientRect(); if (q.top < 130 && q.bottom > 0 && q.width > 8 && q.width < innerWidth - 4 && q.height > 8 && q.height < 90) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity < 0.05 || cs.display === 'none') return; let a = e.parentElement; while (a) { const s2 = getComputedStyle(a); if (s2.visibility === 'hidden' || s2.display === 'none' || +s2.opacity < 0.05) return; a = a.parentElement; } if ([...e.children].some((ch) => { const r = ch.getBoundingClientRect(); return r.width > 8 && r.height > 8; })) return; out.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + String(e.className && e.className.baseVal === undefined ? e.className : '').split(' ')[0]) + ' ' + Math.round(q.left) + ',' + Math.round(q.top) + ' ' + Math.round(q.width) + 'x' + Math.round(q.height) + ' ' + (e.textContent || '').trim().slice(0, 10)); } }); return out.slice(0, 26); });
    const shot = async (n) => { await p.waitForTimeout(1800); await p.screenshot({ path: `${OUTD}/scr_${w}_${l}_${n}.png` }); console.log(l, n, JSON.stringify(await top())); };
    await shot('1reels');
    const tabs = await p.$$('.v8-screen.active .tt button, #s-feed button'); 
    const clickText = async (sel) => { const e = await p.$(sel); if (e) { await e.click(); return true; } return false; };
    await p.evaluate(() => { const bs = [...document.querySelectorAll('.v8-app-root button')].filter((x) => { const q = x.getBoundingClientRect(); return q.top < 60 && q.width > 30 && q.left > 100 && q.left < 240; }); if (bs[0]) bs[0].click(); }); await shot('2ask');
    await clickText('#atSoi'); await shot('3soi');
    await p.click('.dock [data-tab="people"]'); await shot('4people');
    await p.click('.dock [data-tab="treasure"]').catch(async () => { const d = await p.$$('.dock [data-tab]'); await d[2].click(); }); await shot('5treasure');
    await p.click('.dock [data-tab="me"]'); await shot('6me');
    console.log(l, 'dock', await p.evaluate(() => [...document.querySelectorAll('.dock [data-tab]')].map((e) => e.getAttribute('data-tab')).join(',')));
    await c.close(); }
  await b.close(); })();
