// Ask BKK question pages for search and AI answers (founder 21 Nov). Since 25 Nov (SEO plan): kringapp.com/ask/<words>-<id8> (English)
// and /ask/th/<words>-<id8> (Thai), one language per page; old kringapp.com/q/<question id> links 301 there.
// Server-rendered: the question and up to 10 visible answers, each page in ONE language: the original text when it is already in
// that language, otherwise the stored translation (kr8_ask_tr). Only what kr8_ask_public_page returns (0192): public questions with at
// least one visible answer, display first names only (old template), no photos, no member ids.
import { SUPA_LIVE, ANON_LIVE, ORIGIN, esc, ldJson, AREA_TH } from './webreels.js';
import { HOOK_CSS, hookCard, hookBar } from './seohook.js';
import { renderQuestion2, renderHub2, askPath2, sitemapXml, relatedFor, askNoindex } from './askpage2.js';   // 8 Dec: new Thai-first template (needs m331b RPCs; falls back to the page below when they are missing)   // 30 Nov: app hook for Google visitors (inline card + phone bar)

const TTL = 600;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isQuestionId = (s) => UUID.test(String(s || ''));
const thai = (s) => /[฀-๿]/.test(String(s || ''));
const cut = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };
const SEC = { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin' };

// 10 Dec (Search Console "Not found (404)"): a slow or failed database call used to come back as null, which the router read as
// "no such question" and answered 404 (cached 5 min). Under a burst of crawling some live questions flapped to 404. Now: a good
// answer is kept at the edge for TTL seconds (cf.cacheTtl never cached these POSTs), a failure is retried once, and a call that
// still fails sets FAILED so the router answers 503 "try again" instead of 404.
const FAILED = Symbol('rpc failed');
async function rpcOnce(url, anon, fn, args) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
  try {
    const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', signal: ctl.signal, headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args) });
    if (r.status === 404) return null;            // the function is not there (e.g. v2 not applied yet): a real "nothing"
    return r.ok ? await r.json() : FAILED;
  } catch { return FAILED; } finally { clearTimeout(t); }
}
async function rpcRaw(env, fn, args) {
  const url = (env && env.WEB_SUPA_URL) || SUPA_LIVE, anon = (env && env.WEB_SUPA_ANON) || ANON_LIVE;
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const k = new Request(`${ORIGIN}/__askrpc/${fn}/${encodeURIComponent(JSON.stringify(args))}`);
  if (cache) { try { const hit = await cache.match(k); if (hit) return await hit.json(); } catch { /* miss */ } }
  let v = await rpcOnce(url, anon, fn, args);
  if (v === FAILED) v = await rpcOnce(url, anon, fn, args);
  if (v !== FAILED && v !== null && cache) {
    try { await cache.put(k, new Response(JSON.stringify(v), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${TTL}` } })); } catch { /* ignore */ }
  }
  return v;
}
// same contract as before for every other caller: null for "nothing or failed"
async function rpc(env, fn, args) { const v = await rpcRaw(env, fn, args); return v === FAILED ? null : v; }

// the other language of a text: Thai original → English translation, English original → Thai translation
const other = (orig, tr) => { const o = thai(orig) ? 'en' : 'th'; const v = tr && tr[o]; return v && v.trim() && v.trim() !== String(orig).trim() ? { lang: o, text: v.trim() } : null; };

// link_visits counter, same as the other pages (one row per phone per Bangkok day per ref); ref = utm_source or ?ref
const visitJs = (path) => `<script>(function(){try{var q=new URLSearchParams(location.search),r=(q.get('utm_source')||q.get('ref')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,40)||null;var s=null;try{s=localStorage.getItem('kr_vid')}catch(e){}if(!s||!/^[a-z0-9]{4,40}$/.test(s)){s=Math.random().toString(36).slice(2,12)+Math.random().toString(36).slice(2,8);try{localStorage.setItem('kr_vid',s)}catch(e){}}if(navigator.webdriver&&s.indexOf('zztest')!==0)s=('zztest'+s).slice(0,40);var dy=new Date(Date.now()+252e5).toISOString().slice(0,10),k='kr_lv:'+dy+':'+${JSON.stringify(path)}+':'+(r||'');try{if(localStorage.getItem(k))return;localStorage.setItem(k,'1')}catch(e){}var h='';try{h=document.referrer?new URL(document.referrer).host:''}catch(e){}var K=${JSON.stringify(ANON_LIVE)};fetch(${JSON.stringify(SUPA_LIVE)}+'/rest/v1/link_visits',{method:'POST',keepalive:true,credentials:'omit',headers:{apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({ref:r,path:${JSON.stringify(path)},referrer:h.slice(0,200)||null,session_id:s})}).catch(function(){})}catch(e){}})();</script>`;

const CSS = `:root{--pk:#FF4FD8;--bl:#5B8CFF}*{box-sizing:border-box}html,body{margin:0;background:#0B0A16;color:#fff;font-family:Inter,Anuphan,system-ui,sans-serif}
body{min-height:100dvh;background:radial-gradient(circle at 90% 4%,rgba(255,79,216,.22),transparent 42%),radial-gradient(circle at 0% 96%,rgba(91,140,255,.2),transparent 48%),#0B0A16}
.w{max-width:620px;margin:0 auto;padding:20px 16px 48px;display:flex;flex-direction:column;gap:16px}
header{display:flex;align-items:center;justify-content:space-between;gap:10px}
.brand{display:inline-flex;align-items:center;gap:10px;padding:6px 16px 6px 8px;border-radius:999px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.16);color:#fff;text-decoration:none;font-weight:700}
.rk{position:relative;width:34px;height:22px;display:inline-block}.rk b{position:absolute;top:0;width:22px;height:22px;border-radius:50%;border:3.5px solid var(--bl)}.rk b+b{left:12px;border-color:var(--pk)}
.chip{padding:6px 14px;border-radius:999px;font-weight:800;font-size:.85rem;background:linear-gradient(90deg,var(--bl),var(--pk))}
.area{margin:14px 0 0;color:rgba(255,255,255,.72);font-size:.9rem}
h1{margin:0;font-size:clamp(1.55rem,6.2vw,2.15rem);line-height:1.22;font-weight:800}
.sub{margin:-6px 0 0;color:rgba(255,255,255,.72);font-size:1.02rem;line-height:1.45}
.n{margin:4px 0 0;color:rgba(255,255,255,.6);font-weight:700;font-size:.85rem;text-transform:uppercase;letter-spacing:.04em}
ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
li{padding:16px 16px 18px;border-radius:20px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.13)}
.who{display:flex;align-items:center;gap:8px;font-size:.92rem}.who b{font-weight:700}.who em{font-style:normal;font-size:.72rem;font-weight:700;color:#F3D98B;padding:2px 9px;border-radius:999px;border:1px solid rgba(233,196,106,.55)}
.who span{margin-left:auto;color:rgba(255,255,255,.5);font-size:.78rem}
li p{margin:8px 0 0;font-size:1.04rem;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}
li p.tr{margin-top:6px;font-size:.95rem;color:rgba(255,255,255,.7)}
.cta{display:flex;align-items:center;justify-content:center;height:54px;border-radius:999px;color:#fff;text-decoration:none;font-weight:800;background:linear-gradient(90deg,var(--bl),var(--pk))}
.more{display:block;text-align:center;color:#fff;font-weight:700;text-decoration:underline;text-underline-offset:3px;padding:6px}
.hl{display:block;color:#fff;text-decoration:none}.hl small{display:block;margin-top:6px;color:rgba(255,255,255,.66);font-size:.9rem;line-height:1.45}.hl b{display:block;font-size:1.06rem;line-height:1.4}
.tag{margin:0;text-align:center;color:rgba(255,255,255,.55);font-size:.85rem}html[lang=th] h1,html[lang=th] li p{line-height:1.6}`;

// ── Keyword addresses (SEO plan T1–T3, 25 Nov) ───────────────────────────────────────────────────────────────────────────────
// One question now has two pages, one language each (founder rule: one language at a time):
//   English  /ask/<english-words>-<first 8 of id>        e.g. /ask/is-it-easy-to-make-friends-in-bangkok-6e097a3a
//   Thai     /ask/th/<thai-words>-<first 8 of id>
// The words come from the question (or its stored translation), so they can change if the text is edited: the 8-character id at
// the end is what finds the question, and any other words 301 to the current address. Old /q/<question id> links 301 here too,
// to the page in the question's own language, keeping ?ref= / utm. Nothing new is stored in the database.
const ID8 = /^[0-9a-f]{8}$/;
// Thai or not, by letters: more Thai letters than Latin letters (฿ and digits do not count), so "What does เกรงใจ mean?" is English
const isTh = (s) => { const t = String(s || ''); return (t.match(/[\u0E01-\u0E3A\u0E40-\u0E5B]/g) || []).length > (t.match(/[A-Za-z]/g) || []).length; };
const textIn = (d, lang) => { const q = String(d.q || '').trim(); if (isTh(q) === (lang === 'th')) return { text: q, tr: false }; const t = d.tr && d.tr[lang] && String(d.tr[lang]).trim(); return t ? { text: t, tr: true } : { text: q, tr: false, orig: true }; };
const ansIn = (a, lang) => { const b = String(a.body || '').trim(); if (isTh(b) === (lang === 'th')) return { text: b, tr: false }; const t = a.tr && a.tr[lang] && String(a.tr[lang]).trim(); return t ? { text: t, tr: true } : { text: b, tr: false, orig: true }; };
const slugEn = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  .split('-').reduce((o, w) => (o.full || o.s.length + w.length + 1 > 70 ? { s: o.s, full: true } : { s: o.s ? `${o.s}-${w}` : w }), { s: '' }).s || 'question';
// Thai has no spaces between words: keep up to 32 characters, cut at the last space if that still leaves 14 or more
const slugTh = (s) => { const t = String(s || '').replace(/[^ก-๛0-9A-Za-z]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase(); const ch = [...t];
  if (ch.length <= 32) return t || 'คำถาม'; const c = ch.slice(0, 32).join(''); const k = c.lastIndexOf('-'); return (k >= 14 ? c.slice(0, k) : c).replace(/-+$/g, '') || 'คำถาม'; };
// path (not encoded) of a question page in one language
export const askPath = (d, lang) => {
  const id8 = String(d.id || '').toLowerCase().slice(0, 8);
  const t = textIn(d, lang).text;
  return lang === 'th' ? `/ask/th/${isTh(t) ? slugTh(t) : slugEn(t)}-${id8}` : `/ask/${isTh(t) ? 'question' : slugEn(t)}-${id8}`;
};
const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
const askUrl = (d, lang, origin = ORIGIN) => `${origin}${enc(askPath(d, lang))}`;
const homeLang = (d) => (isTh(d.q) ? 'th' : 'en');
const redirect = (to) => new Response(null, { status: 301, headers: { Location: to, 'Cache-Control': 'public, max-age=3600', ...SEC } });

// /q/<question id>: the old address → 301 to the keyword page in the question's own language (query kept). No data: the old 404 page.
export async function questionRedirect(env, id, url) {
  const d = await rpc(env, 'kr8_ask_public_page', { p_post: id });
  if (!d || !d.q) return notFound();
  return redirect(askUrl(d, homeLang(d), url.origin) + url.search);
}

// /ask/... router
export async function askRoute(env, url) {
  const parts = url.pathname.replace(/^\/ask\/?/, '').split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  let lang = 'en';
  if (parts[0] === 'th') { lang = 'th'; parts.shift(); }
  // 30 Nov (GEO): Markdown twins for AI readers: /ask/index.md, /ask/th/index.md and /ask/<words>-<id8>.md
  let md = false;
  if (parts.length && /\.md$/i.test(parts[parts.length - 1])) { md = true; const l = parts[parts.length - 1].replace(/\.md$/i, ''); if (l === 'index') parts.pop(); else parts[parts.length - 1] = l; }
  // 26 Nov: /ask/ and /ask/th/ are the question list pages (search engines need a page that links every question)
  // 8 Dec: v2 data (all answers, real likes, one list call). null until supabase/m331b_ask_public_v2.sql is applied → the old pages below keep working.
  const list2raw = md ? null : await rpcRaw(env, 'kr8_ask_public_list2', {});
  let down = list2raw === FAILED;
  const list2 = down ? null : list2raw;
  const v2 = Array.isArray(list2) && list2.length ? list2.filter((x) => x && isQuestionId(x.id)) : null;
  if (parts.length === 0) return md ? renderHubMd(env, lang) : v2 ? renderHub2(v2, lang, env) : renderHub(env, lang);
  if (parts.length !== 1) return Response.redirect(`${url.origin}/app/?feed=ask`, 302);
  // 22 Dec (seo-w1): /ask/<full question id> (old blog links) -> 301 to the keyword page in the asked language
  if (!md && isQuestionId(parts[0])) {
    const f2 = await rpc(env, 'kr8_ask_public_page2', { p_post: parts[0].toLowerCase() });
    if (f2 && f2.q) return redirect(`${url.origin}${enc(askPath2(f2, lang))}${url.search}`);
    const f1 = await rpc(env, 'kr8_ask_public_page', { p_post: parts[0].toLowerCase() });
    if (f1 && f1.q) return redirect(askUrl(f1, lang, url.origin) + url.search);
    return notFound();
  }
  const id8 = (/-([0-9a-f]{8})$/i.exec(parts[0]) || [])[1];
  if (!id8 || !ID8.test(id8.toLowerCase())) return notFound();
  if (v2) {
    const h2 = v2.filter((x) => String(x.id).toLowerCase().startsWith(id8.toLowerCase()));
    if (h2.length !== 1) return notFound();
    const d2raw = await rpcRaw(env, 'kr8_ask_public_page2', { p_post: String(h2[0].id) });
    if (d2raw === FAILED) down = true;
    const d2 = d2raw === FAILED ? null : d2raw;
    if (d2 && d2.q && Array.isArray(d2.answers) && d2.answers.length) {
      const want2 = askPath2(d2, lang);
      if (`/${['ask', ...(lang === 'th' ? ['th'] : []), parts[0]].join('/')}` !== want2) return redirect(`${url.origin}${enc(want2)}${url.search}`);
      return renderQuestion2(d2, lang, v2, env);
    }
  }
  const listRaw = await rpcRaw(env, 'kr8_ask_public_list', {});
  if (listRaw === FAILED) return busy();
  const list = listRaw || [];
  const hit = (Array.isArray(list) ? list : []).filter((x) => isQuestionId(x.id) && String(x.id).toLowerCase().startsWith(id8.toLowerCase()));
  if (hit.length !== 1) return down ? busy() : notFound();
  const dRaw = await rpcRaw(env, 'kr8_ask_public_page', { p_post: String(hit[0].id) });
  if (dRaw === FAILED) return busy();
  const d = dRaw;
  if (!d || !d.q) return down ? busy() : notFound();
  const want = askPath(d, lang);
  if (`/${['ask', ...(lang === 'th' ? ['th'] : []), parts[0]].join('/')}` !== want) return redirect(askUrl(d, lang, url.origin) + (md ? '.md' : '') + url.search);
  return md ? renderQuestionMd(d, lang) : renderQuestion(d, lang);
}

const head = (title, extra) => `<!doctype html><html lang="${extra.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>${extra.meta}<meta name="theme-color" content="#0B0A16"><link rel="icon" href="/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Anuphan:wght@500;700&family=Inter:wght@500;700;800&display=swap" rel="stylesheet">
<style>${CSS}.lgs{margin-left:auto;color:#fff;font-size:.8rem;font-weight:700;text-decoration:none;padding:6px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.3)}</style></head>`;

// 10 Dec: the database could not be read: 503 + Retry-After (Google keeps the page and comes back), never cached
function busy() {
  return new Response(head('Ask BKK · Kring', { lang: 'en', meta: '<meta name="robots" content="noindex">' }) + `<body><main class="w"><header><a class="brand" href="/"><i class="rk"><b></b><b></b></i>Kring</a></header><h1>Please try again in a moment.</h1><a class="cta" href="/app/?feed=ask">Ask BKK</a></main></body></html>`,
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': '120', ...SEC } });
}

function notFound() {
  return new Response(head('Ask BKK · Kring', { lang: 'en', meta: '<meta name="robots" content="noindex">' }) + `<body><main class="w"><header><a class="brand" href="/"><i class="rk"><b></b><b></b></i>Kring · กริ๊ง!</a></header><h1>This question isn’t available.</h1><p class="sub" lang="th">คำถามนี้ไม่มีแล้ว</p><a class="cta" href="/app/?feed=ask">Ask BKK · ถาม BKK</a></main></body></html>`,
    { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300', ...SEC } });
}

// 3 Dec (SEO title pass): titles about 60 characters or fewer, descriptions about 155 or fewer.
const TITLE_MAX = 60;
const noEmoji = (s) => String(s || '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu, '').replace(/\s+/g, ' ').trim();
// "<question> · 18 local answers · Kring": drop the brand, then try the first sentence of a long question, then drop the promise;
// a question that is still too long is shortened at a space, never mid-word. Thai vowel and tone marks take no width on screen,
// so they are not counted.
const len = (t) => [...String(t).replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '')].length;
const atSpace = (t, n) => { let c = ''; for (const ch of t) { if (len(c + ch) > n - 1) break; c += ch; } const k = c.lastIndexOf(' ');
  return `${(k >= c.length * 0.6 ? c.slice(0, k) : c).replace(/[\s,;:·—–-]+$/, '')}…`; };
export const askTitle = (text, n, lang) => {
  const q0 = noEmoji(text) || (lang === 'th' ? 'คำถามเรื่องกรุงเทพฯ' : 'A Bangkok question');
  const first = (/^(.{12,}?[?？])\s/.exec(`${q0} `) || [])[1] || q0;   // the first question in it (ends in ?)
  const promise = lang === 'th' ? `คนกรุงเทพฯ ตอบ ${n} คำตอบ` : `${n} local ${n === 1 ? 'answer' : 'answers'}`;
  const brand = lang === 'th' ? 'กริ๊ง!' : 'Kring';
  const tries = [`${q0} · ${promise} · ${brand}`, `${q0} · ${promise}`, `${first} · ${promise}`, q0, first];
  for (const t of tries) if (len(t) <= TITLE_MAX) return t;
  return atSpace(first, TITLE_MAX);
};

const W = {
  en: { ask: 'Ask BKK', member: 'Kring member', local: 'BKK Local', n: (n) => `${n} ${n === 1 ? 'answer' : 'answers'}`, trn: 'Some answers were translated automatically from Thai.',
    cta: 'Answer on Kring', tag: 'Bangkok questions, answered by people who live here.', other: 'ไทย', brand: 'Ask BKK · Kring', locale: 'en_US',
    who: 'Bangkok locals answer', brandShort: 'Kring', more: 'More Bangkok questions answered by locals', hubT: 'Ask Bangkok Locals: Real Answers From People Who Live Here',
    hubH: 'Ask Bangkok locals', hubSub: 'Real questions about Bangkok, answered by Thai people who live here: where to go, what to eat, how to get around and how Thai friends really think.', hubN: (n) => `${n} ${n === 1 ? 'answer' : 'answers'}`, hubCta: 'Ask your own question on Kring' },
  th: { ask: 'ถาม BKK', member: 'สมาชิกกริ๊ง!', local: 'คนกรุงเทพฯ', n: (n) => `${n} คำตอบ`, trn: 'บางคำตอบแปลจากภาษาอังกฤษโดยอัตโนมัติ',
    cta: 'ตอบบนกริ๊ง!', tag: 'คำถามเรื่องกรุงเทพฯ ตอบโดยคนที่อยู่ที่นี่', other: 'EN', brand: 'ถาม BKK · กริ๊ง!', locale: 'th_TH',
    who: 'คนกรุงเทพฯ ตอบ', brandShort: 'กริ๊ง!', more: 'ดูคำถามอื่นเรื่องกรุงเทพฯ', hubT: 'ถาม BKK: คำถามเรื่องกรุงเทพฯ ตอบโดยคนกรุงเทพฯ · กริ๊ง!',
    hubH: 'ถาม BKK', hubSub: 'คำถามเรื่องกรุงเทพฯ ตอบโดยคนที่อยู่ที่นี่จริง ไปไหนดี กินอะไรดี เดินทางยังไง และคนไทยคิดยังไงจริงๆ', hubN: (n) => `${n} คำตอบ`, hubCta: 'ถามคำถามของคุณบนกริ๊ง!' },
};

function renderQuestion(d, lang) {
  const w = W[lang];
  const q = textIn(d, lang);
  const canon = askUrl(d, lang);
  const alt = lang === 'th' ? 'en' : 'th';
  const ans = (d.answers || []).map((a, i) => ({ ...a, v: ansIn(a, lang), i: i + 1, who: a.team ? 'Kring Team' : a.name || w.member }));
  const anyTr = ans.some((a) => a.v.tr);
  const hookSlug = `ask-${lang === 'th' ? 'th-' : ''}${String(d.id || '').toLowerCase().slice(0, 8)}`;   // → ?ref=seo_ask-<id8> / seo_ask-th-<id8>
  const top = ans[0];
  // 3 Dec (SEO title pass): the searcher's words = the question itself, then ONE honest promise the page keeps (how many answers
  // from people in Bangkok), all within ~60 characters; brand only if it still fits. Description within ~155 characters.
  const title = askTitle(q.text, d.n || ans.length, lang);
  // the description starts with the question itself, then the first answer's words (never the member's name first)
  // (3 Dec) when the first answer is very short ("รอด", "Grab"), the next answers follow, so the snippet shows real answers
  let desc = noEmoji(q.text);
  for (const a of ans.slice(0, 4)) { const t = noEmoji(a.v.text); if (!t) continue; desc += desc === noEmoji(q.text) ? ` ${t}` : ` · ${t}`; if (len(desc) >= 155) break; }
  desc = len(desc) <= 155 ? desc : atSpace(desc, 155);
  const day = (s) => String(s || '').slice(0, 10);
  const A = (a) => ({ '@type': 'Answer', text: a.v.text, inLanguage: lang, dateCreated: a.at, upvoteCount: a.score || 0, url: `${canon}#a${a.i}`, author: { '@type': 'Person', name: a.who } });
  const ld = { '@context': 'https://schema.org', '@type': 'QAPage', url: canon, inLanguage: lang,
    mainEntity: { '@type': 'Question', name: cut(q.text, 300), text: q.text, inLanguage: lang, answerCount: d.n || ans.length, dateCreated: d.at,
      author: { '@type': 'Person', name: w.member }, ...(top ? { acceptedAnswer: A(top) } : {}), suggestedAnswer: ans.slice(1).map(A) } };
  const meta = `<meta name="description" content="${esc(desc)}"><meta name="robots" content="${askNoindex(d) ? 'noindex,follow' : 'index,follow,max-snippet:-1'}"><link rel="canonical" href="${esc(canon)}"><link rel="alternate" type="text/markdown" href="${esc(canon)}.md">
<link rel="alternate" hreflang="${lang}" href="${esc(canon)}"><link rel="alternate" hreflang="${alt}" href="${esc(askUrl(d, alt))}"><link rel="alternate" hreflang="x-default" href="${esc(askUrl(d, homeLang(d)))}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Kring"><meta property="og:locale" content="${w.locale}"><meta property="og:title" content="${esc(cut(q.text, 120))}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canon)}"><meta property="og:image" content="${ORIGIN}/assets/home/og.jpg?v=3"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${ldJson(ld)}</script>${lang === 'en' ? LANG_HOP : ''}`;
  const li = (a) => `<li id="a${a.i}"><div class="who"><b>${esc(a.who)}</b>${a.local && !a.team ? `<em>${w.local}</em>` : ''}<span>${esc(day(a.at))}</span></div>
<p${a.v.orig ? ` lang="${isTh(a.v.text) ? 'th' : 'en'}"` : ''} dir="auto">${esc(a.v.text)}</p></li>`;
  const body = `<body><main class="w"><header><a class="brand" href="${lang === 'th' ? '/' : '/en/'}"><i class="rk"><b></b><b></b></i>Kring · กริ๊ง!</a><span class="chip">${w.ask}</span><a class="lgs" href="${esc(enc(askPath(d, alt)))}" hreflang="${alt}">${w.other}</a></header>
<p class="area">📍 ${esc(lang === 'th' ? (AREA_TH[d.area] || d.area || 'กรุงเทพฯ') : (d.area || 'Bangkok'))}</p>
<h1${q.orig ? ` lang="${isTh(q.text) ? 'th' : 'en'}"` : ''}>${esc(q.text)}</h1>
<p class="n">${w.n(d.n || ans.length)}</p>
<ol>${ans.slice(0, 1).map(li).join('')}</ol>
${hookCard(lang, hookSlug, 'ask')}${ans.length > 1 ? `<ol>${ans.slice(1).map(li).join('')}</ol>` : ''}
${anyTr ? `<p class="tag">${w.trn}</p>` : ''}
<a class="cta" href="/app/?ask=${encodeURIComponent(d.id)}">${w.cta}</a>
<p class="tag">${w.tag}</p>
<a class="more" href="${lang === 'th' ? '/ask/th/' : '/ask/'}">${w.more}</a></main>
${hookBar(lang, hookSlug)}
${visitJs(askPath(d, lang))}</body></html>`;
  return new Response(head(title, { lang, meta: meta + HOOK_CSS }) + body, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=600', ...SEC } });
}

// kept for anything that still imports it: the old mixed-language page now answers with the redirect's target language page
export async function questionPage(env, id) {
  const d = await rpc(env, 'kr8_ask_public_page', { p_post: id });
  return d && d.q ? renderQuestion(d, homeLang(d)) : notFound();
}

// 26 Nov: question list pages /ask/ (English) and /ask/th/ (Thai). Same data and the same 45-question cap as the sitemap.
async function publicPages(env) {
  const list = (await rpc(env, 'kr8_ask_public_list', {})) || [];
  const ids = (Array.isArray(list) ? list : []).filter((x) => isQuestionId(x.id)).slice(0, SITEMAP_MAX);
  const pages = await Promise.all(ids.map((x) => rpc(env, 'kr8_ask_public_page', { p_post: String(x.id) }).then((d) => (d && d.q ? { d, x } : null))));
  return pages.filter(Boolean);
}
// 30 Nov (live audit): an English Ask page opened on a phone set to Thai goes to the Thai page once, unless the reader chose English
// (same key as the app and the site switch). Search engines read both pages through hreflang; nothing changes for them.
const LANG_HOP = `<script>(function(){try{var s=localStorage.getItem('kr8_lang');document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a.lgs[hreflang]');if(a)try{localStorage.setItem('kr8_lang',a.getAttribute('hreflang'))}catch(x){}},true);if(s==='en')return;var n=((navigator.languages&&navigator.languages[0])||navigator.language||'').toLowerCase();if(s==='th'||(!s&&n.indexOf('th')===0)){var l=document.querySelector('link[rel=alternate][hreflang=th]');if(l&&l.href&&l.href!==location.href)location.replace(l.href)}}catch(e){}})();</script>`;
async function renderHub(env, lang) {
  const w = W[lang], alt = lang === 'th' ? 'en' : 'th';
  const hubUrl = (l) => `${ORIGIN}${l === 'th' ? '/ask/th/' : '/ask/'}`;
  const pages = await publicPages(env);
  const items = pages.map(({ d }) => { const q = textIn(d, lang); const a = (d.answers || [])[0]; return { d, q, a: a ? ansIn(a, lang).text : '', n: d.n || (d.answers || []).length, path: askPath(d, lang) }; });
  const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', url: hubUrl(lang), inLanguage: lang, name: w.hubH,
    mainEntity: { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, url: `${ORIGIN}${enc(it.path)}`, name: cut(it.q.text, 200) })) } };
  const meta = `<meta name="description" content="${esc(cut(w.hubSub, 155))}"><meta name="robots" content="index,follow,max-snippet:-1"><link rel="canonical" href="${esc(hubUrl(lang))}"><link rel="alternate" type="text/markdown" href="${esc(hubUrl(lang))}index.md">
<link rel="alternate" hreflang="${lang}" href="${esc(hubUrl(lang))}"><link rel="alternate" hreflang="${alt}" href="${esc(hubUrl(alt))}"><link rel="alternate" hreflang="x-default" href="${esc(hubUrl('en'))}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Kring"><meta property="og:locale" content="${w.locale}"><meta property="og:title" content="${esc(w.hubH)}"><meta property="og:description" content="${esc(cut(w.hubSub, 155))}">
<meta property="og:url" content="${esc(hubUrl(lang))}"><meta property="og:image" content="${ORIGIN}/assets/home/og.jpg?v=3"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${ldJson(ld)}</script>${lang === 'en' ? LANG_HOP : ''}`;
  const li = (it) => `<li><a class="hl" href="${esc(enc(it.path))}"><b${it.q.orig ? ` lang="${isTh(it.q.text) ? 'th' : 'en'}"` : ''}>${esc(it.q.text)}</b><small>${esc(w.hubN(it.n))}${it.a ? ` · ${esc(cut(it.a, 110))}` : ''}</small></a></li>`;
  const body = `<body><main class="w"><header><a class="brand" href="${lang === 'th' ? '/' : '/en/'}"><i class="rk"><b></b><b></b></i>Kring · กริ๊ง!</a><span class="chip">${w.ask}</span><a class="lgs" href="${lang === 'th' ? '/ask/' : '/ask/th/'}" hreflang="${alt}">${w.other}</a></header>
<h1>${esc(w.hubH)}</h1><p class="sub">${esc(w.hubSub)}</p>
<ol>${items.slice(0, 3).map(li).join('')}</ol>
${hookCard(lang, lang === 'th' ? 'ask-th' : 'ask', 'ask')}${items.length > 3 ? `<ol>${items.slice(3).map(li).join('')}</ol>` : ''}
<a class="cta" href="/app/?feed=ask">${w.hubCta}</a>
<p class="tag">${w.tag}</p></main>
${hookBar(lang, lang === 'th' ? 'ask-th' : 'ask')}
${visitJs(lang === 'th' ? '/ask/th/' : '/ask/')}</body></html>`;
  return new Response(head(w.hubT, { lang, meta: meta + HOOK_CSS }) + body, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=600', ...SEC } });
}

// sitemap: every public question (kr8_ask_public_list = all public questions with at least one visible answer), both language
// pages with hreflang pairs. The keyword words need each question's text, so each one is read once; capped at 45 questions per
// request to stay under the Functions sub-request limit (50). Past 45, the list needs a database function that returns the texts.
const SITEMAP_MAX = 45;
export async function askSitemap(env) {
  const l2 = await rpc(env, 'kr8_ask_public_list2', {});
  if (Array.isArray(l2) && l2.length) return sitemapXml(l2.filter((x) => x && isQuestionId(x.id)));   // sitemapXml skips askNoindex ids   // 8 Dec: one call, no 45-question cap
  const list = (await rpc(env, 'kr8_ask_public_list', {})) || [];
  const ids = (Array.isArray(list) ? list : []).filter((x) => isQuestionId(x.id)).slice(0, SITEMAP_MAX);
  const pages = await Promise.all(ids.map((x) => rpc(env, 'kr8_ask_public_page', { p_post: String(x.id) }).then((d) => (d && d.q ? { d, x } : null))));
  const rows = [];
  for (const p of pages.filter(Boolean).filter((p) => !askNoindex(p.d))) {
    const en = askUrl(p.d, 'en'), th = askUrl(p.d, 'th'), def = askUrl(p.d, homeLang(p.d)), mod = esc(String(p.x.updated || '').slice(0, 10));
    const links = `<xhtml:link rel="alternate" hreflang="th" href="${esc(th)}"/><xhtml:link rel="alternate" hreflang="en" href="${esc(en)}"/><xhtml:link rel="alternate" hreflang="x-default" href="${esc(def)}"/>`;
    for (const loc of [th, en]) rows.push(`  <url><loc>${esc(loc)}</loc><lastmod>${mod}</lastmod>${links}</url>`);
  }
  // 26 Nov: the two question list pages first
  { const hl = `<xhtml:link rel="alternate" hreflang="th" href="${ORIGIN}/ask/th/"/><xhtml:link rel="alternate" hreflang="en" href="${ORIGIN}/ask/"/><xhtml:link rel="alternate" hreflang="x-default" href="${ORIGIN}/ask/"/>`;
    const today = new Date().toISOString().slice(0, 10);
    rows.unshift(`  <url><loc>${ORIGIN}/ask/th/</loc><lastmod>${today}</lastmod>${hl}</url>`, `  <url><loc>${ORIGIN}/ask/</loc><lastmod>${today}</lastmod>${hl}</url>`); }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows.join('\n')}\n</urlset>\n`;
}

// 30 Nov (GEO): Markdown twins of the Ask pages, one language per page, same data as the HTML page (nothing new is read or stored)
const MDL = { en: { area: 'Area', page: 'Web page', updated: 'Updated' }, th: { area: 'ย่าน', page: 'หน้าเว็บ', updated: 'อัปเดต' } };
const mdOut = (lines, canon) => new Response(`${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`, { headers: { 'Content-Type': 'text/markdown; charset=utf-8',
  'Cache-Control': 'public, max-age=300, s-maxage=600', Link: `<${canon}>; rel="canonical"`, ...SEC } });
const mdLine = (t) => String(t || '').replace(/\r/g, '').replace(/^\s*#/gm, '\\#').trim();
function renderQuestionMd(d, lang) {
  const w = W[lang], m = MDL[lang], q = textIn(d, lang), canon = askUrl(d, lang);
  const ans = (d.answers || []).map((a) => ({ ...a, v: ansIn(a, lang), who: a.team ? 'Kring Team' : a.name || w.member }));
  const area = lang === 'th' ? (AREA_TH[d.area] || d.area || 'กรุงเทพฯ') : (d.area || 'Bangkok');
  const L = [`# ${mdLine(q.text)}`, '', `${w.brand} · ${w.tag}`, '', `- ${m.area}: ${area}`, `- ${w.n(d.n || ans.length)}`, `- ${m.page}: ${canon}`, ''];
  ans.forEach((a, i) => { L.push(`## ${i + 1}. ${a.who}${a.local && !a.team ? ` (${w.local})` : ''} · ${String(a.at || '').slice(0, 10)}`, '', mdLine(a.v.text), ''); });
  if (ans.some((a) => a.v.tr)) L.push(`_${w.trn}_`, '');
  L.push(`[${w.cta}](${ORIGIN}/app/?ask=${encodeURIComponent(d.id)}) · [${w.more}](${ORIGIN}${lang === 'th' ? '/ask/th/index.md' : '/ask/index.md'})`);
  return mdOut(L, canon);
}
async function renderHubMd(env, lang) {
  const w = W[lang], canon = `${ORIGIN}${lang === 'th' ? '/ask/th/' : '/ask/'}`;
  const pages = await publicPages(env);
  const L = [`# ${w.hubH}`, '', w.hubSub, '', `- ${MDL[lang].page}: ${canon}`, ''];
  for (const { d } of pages) { const q = textIn(d, lang); const a = (d.answers || [])[0];
    L.push(`- [${mdLine(q.text).replace(/[\[\]]/g, '')}](${ORIGIN}${enc(askPath(d, lang))}.md) · ${w.hubN(d.n || (d.answers || []).length)}${a ? ` · ${cut(ansIn(a, lang).text, 140)}` : ''}`); }
  L.push('', `[${w.hubCta}](${ORIGIN}/app/?feed=ask)`);
  return mdOut(L, canon);
}
