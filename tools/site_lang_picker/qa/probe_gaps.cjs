// Free room in each guest screen's header row, per language. usage: [BASE=...] LANGS=.. SIZE=360x640 node probe_gaps.cjs
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const LOC = { en: 'en-US', th: 'th-TH', zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
const langs = (process.env.LANGS || 'en,th,zh,hi,ja,ko').split(','), [w, h] = (process.env.SIZE || '360x640').split('x').map(Number);
(async () => { const b = await launch();
  for (const l of langs) { const c = await ctx(b, w, h, { locale: LOC[l] });
    await c.addInitScript(() => { try { localStorage.setItem('kr8_tour_seen:traveller', '1'); localStorage.setItem('kr8_tour_seen:thai', '1'); localStorage.setItem('kr8_iw_seen:host', '1'); } catch (e) {} });
    const p = await c.newPage();
    await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(8500);
    const row = (y0, y1) => p.evaluate(([y0, y1]) => { const xs = []; document.querySelectorAll('.v8-app-root *').forEach((e) => { if (e.closest('#feedLang, #guestLang')) return; const q = e.getBoundingClientRect(); if (q.bottom <= y0 || q.top >= y1 || q.width < 6 || q.height < 6 || q.width > innerWidth - 30 || q.height > 120) return; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || +cs.opacity < 0.05 || cs.display === 'none') return; let a = e.parentElement; while (a) { const s2 = getComputedStyle(a); if (s2.visibility === 'hidden' || s2.display === 'none' || +s2.opacity < 0.05) return; a = a.parentElement; } if ([...e.children].some((ch) => { const r = ch.getBoundingClientRect(); return r.width > 6 && r.height > 6; })) return; xs.push([Math.round(q.left), Math.round(q.right), Math.round(q.top), Math.round(q.bottom)]); }); xs.sort((a, b2) => a[0] - b2[0]); const gaps = []; let end = 0; for (const [a, z] of xs) { if (a - end >= 40) gaps.push([end, a]); end = Math.max(end, z); } if (innerWidth - end >= 40) gaps.push([end, innerWidth]); return gaps.map((g) => g.join('-')).join(' '); }, [y0, y1]);
    const scrolls = () => p.evaluate(() => { const out = []; document.querySelectorAll('.v8-screen.active, .v8-screen.active *').forEach((e) => { if (e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY)) out.push((e.id || String(e.className).split(' ')[0]) + ':' + e.clientHeight + '/' + e.scrollHeight); }); return out.slice(0, 4).join(' '); });
    const out = { l };
    await p.evaluate(() => { const bs = [...document.querySelectorAll('.v8-app-root button')].filter((x) => { const q = x.getBoundingClientRect(); return q.top < 60 && q.width > 30 && q.left > 100 && q.left < 240; }); if (bs[0]) bs[0].click(); }); await p.waitForTimeout(2500);
    out.askBar = await row(8, 48); out.askRow2 = await row(50, 90); out.askScroll = await scrolls();
    await p.click('#atSoi'); await p.waitForTimeout(2500); out.soiBar = await row(8, 48); out.soiRow2 = await row(56, 100); out.soiScroll = await scrolls();
    await p.click('.dock [data-tab="people"]'); await p.waitForTimeout(2500); out.people = await row(6, 50); out.peopleScroll = await scrolls();
    await p.click('.dock [data-tab="deals"]'); await p.waitForTimeout(2500); out.treasure = await row(10, 52); out.treasureScroll = await scrolls();
    await p.click('.dock [data-tab="me"]'); await p.waitForTimeout(2500); out.me = await row(10, 54); out.meScroll = await scrolls();
    console.log(JSON.stringify(out)); await c.close(); }
  await b.close(); })();
