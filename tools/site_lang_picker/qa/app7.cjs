// App QA 7: the tour's chat line in the build the phone really loads. The line belongs to a tour step ("people") that today's 4-step tour does not show,
// so it cannot be seen on screen; this opens the app in each language, reads the word files the app loaded and looks for the line there.
// usage: [BASE=...] node app7.cjs
const { launch, ctx, watch, BASE } = require('./lib.cjs');
const LOC = { en: 'en-US', th: 'th-TH', zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
const NEW = { zh: '你用中文打字，对方看到的是泰语。', hi: 'आप हिंदी में लिखते हैं, वो थाई में पढ़ते हैं।', ja: 'あなたが日本語で打つと、相手はタイ語で読める。', ko: '한국어로 쓰면 상대는 태국어로 읽어요.' };
const OLD = { zh: '你用泰语打字，他们看到的是英语。', hi: 'आप थाई में लिखते हैं, वो अंग्रेज़ी में पढ़ते हैं।', ja: 'あなたがタイ語で打つと、相手は英語で読める。', ko: '태국어로 쓰면 상대는 영어로 읽어요.' };
(async () => {
  const b = await launch();
  for (const l of ['zh', 'hi', 'ja', 'ko', 'en', 'th']) {
    const c = await ctx(b, 390, 844, { locale: LOC[l] }); const p = await c.newPage(); const errs = []; watch(p, errs); const r = { l, issues: [] };
    try {
      await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#tourLangBtn', { timeout: 40000 }); await p.waitForTimeout(3500);
      r.tour = (await p.textContent('#tourNext')).trim() + ' | ' + (await p.textContent('#tourWords').catch(() => '')).trim().slice(0, 40);
      const found = await p.evaluate(async (want) => { const urls = [...new Set(performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /\/app\/assets\/.*\.js/.test(u)))]; const out = {}; for (const u of urls) { const t = await (await fetch(u)).text(); for (const [k, v] of Object.entries(want)) if (v && t.includes(v)) (out[k] = out[k] || []).push(u.split('/').pop()); } return { files: urls.length, out }; },
        { new: NEW[l] || '', old: OLD[l] || '', en: 'You type in Thai, they read it in English.', th: 'คุณพิมพ์ไทย เขาอ่านเป็นอังกฤษครับ' });
      r.found = found;
      if (NEW[l]) { if (!found.out.new) r.issues.push('new line not in the loaded word files'); if (found.out.old) r.issues.push('old line still there: ' + found.out.old.join(',')); }
      if (!found.out.en || !found.out.th) r.issues.push('English / Thai line missing from the build');
    } catch (e) { r.issues.push('ERR ' + String(e).slice(0, 200)); }
    r.errs = errs; console.log(JSON.stringify(r)); await c.close();
  }
  await b.close();
})();
