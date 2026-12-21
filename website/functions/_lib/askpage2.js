// Ask BKK question pages v2 (8 Dec conversion plan). Thai-first, answer-first. Used by askpage.js when the m331b RPCs exist
// (kr8_ask_public_page2 / kr8_ask_public_list2); otherwise askpage.js keeps serving the old page, so deploying this before the SQL is safe.
//   page  : H1, face strip, best answer, ONE-LINE ANSWER BOX (draft kept through sign-in), all answers (fold after 8, all in the HTML),
//           5 related questions, "send to LINE", join block, sticky prize banner (after first scroll, closable)
//   hub   : /ask/ and /ask/th/ newest + most answered list, same banner
//   data  : answers are ordered by member likes (real likes from other members), then newest; acceptedAnswer only when the top answer has >= 2 likes.
// Colours black / blue / pink, no borders, 390 px first. No member counts. Prize line (founder, 8 Dec): never ลุ้น.
// 10 Dec: visual REDESIGN below (renderQuestion2 / renderHub2 replaced); prize line everywhere, old ฿3,000 banner gone. 22 Dec (seo-w1): weekly board ended 13 Dec, line is now the daily race (14 prizes, #1 ฿150, see /rules/).
import { ORIGIN, esc, ldJson, AREA_TH, footExtra } from './webreels.js';
import { trackScript, clarityOn } from './asktrack.js';
import { introFor } from './askintro.js';   // 10 Dec: Kring intro above the answers (seo_ask_10dec)

const SEC = { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin' };
const cut = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };
const isTh = (s) => { const t = String(s || ''); return (t.match(/[ก-ฺเ-๛]/g) || []).length > (t.match(/[A-Za-z]/g) || []).length; };
const textIn = (d, lang) => { const q = String(d.q || '').trim(); if (isTh(q) === (lang === 'th')) return { text: q, tr: false }; const t = d.tr && d.tr[lang] && String(d.tr[lang]).trim(); return t ? { text: t, tr: true } : { text: q, tr: false, orig: true }; };
const ansIn = (a, lang) => { const b = String(a.body || '').trim(); if (isTh(b) === (lang === 'th')) return { text: b, tr: false }; const t = a.tr && a.tr[lang] && String(a.tr[lang]).trim(); return t ? { text: t, tr: true } : { text: b, tr: false, orig: true }; };
const slugEn = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  .split('-').reduce((o, w) => (o.full || o.s.length + w.length + 1 > 70 ? { s: o.s, full: true } : { s: o.s ? `${o.s}-${w}` : w }), { s: '' }).s || 'question';
const slugTh = (s) => { const t = String(s || '').replace(/[^ก-๛0-9A-Za-z]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase(); const ch = [...t];
  if (ch.length <= 32) return t || 'คำถาม'; const c = ch.slice(0, 32).join(''); const k = c.lastIndexOf('-'); return (k >= 14 ? c.slice(0, k) : c).replace(/-+$/g, '') || 'คำถาม'; };
// same address rule as askpage.js (the 8-character id at the end is what finds the question)
// 22 Dec (seo-w1): questions kept off search (noindex + out of the sitemap), by id8. f198c3f5 = royal question with a wrong year.
export const NOINDEX_ID8 = new Set(['f198c3f5']);
export const askNoindex = (d) => NOINDEX_ID8.has(String((d && d.id) || '').toLowerCase().slice(0, 8));
export const askPath2 = (d, lang) => { const id8 = String(d.id || '').toLowerCase().slice(0, 8); const t = textIn(d, lang).text;
  return lang === 'th' ? `/ask/th/${isTh(t) ? slugTh(t) : slugEn(t)}-${id8}` : `/ask/${isTh(t) ? 'question' : slugEn(t)}-${id8}`; };
const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
const askUrl2 = (d, lang) => `${ORIGIN}${enc(askPath2(d, lang))}`;
const noEmoji = (s) => String(s || '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu, '').replace(/\s+/g, ' ').trim();
const len = (t) => [...String(t).replace(/[ัิ-ฺ็-๎]/g, '')].length;
const atSpace = (t, n) => { let c = ''; for (const ch of t) { if (len(c + ch) > n - 1) break; c += ch; } const k = c.lastIndexOf(' ');
  return `${(k >= c.length * 0.6 ? c.slice(0, k) : c).replace(/[\s,;:·—–-]+$/, '')}…`; };
const TITLE_MAX = 60;
const titleOf = (text, n, lang) => {
  const q0 = noEmoji(text) || (lang === 'th' ? 'คำถามเรื่องกรุงเทพฯ' : 'A Bangkok question');
  const first = (/^(.{12,}?[?？])\s/.exec(`${q0} `) || [])[1] || q0;
  const promise = lang === 'th' ? `คนกรุงเทพฯ ตอบ ${n} คำตอบ` : `${n} local ${n === 1 ? 'answer' : 'answers'}`;
  const brand = lang === 'th' ? 'กริ๊ง!' : 'Kring';
  for (const t of [`${q0} · ${promise} · ${brand}`, `${q0} · ${promise}`, `${first} · ${promise}`, q0, first]) if (len(t) <= TITLE_MAX) return t;
  return atSpace(first, TITLE_MAX);
};

// ── words (Thai first). One language per page. Prize line is the founder's exact wording (8 Dec). ─────────────────────────────
const W = {
  th: { ask: 'ถาม BKK', other: 'EN', locale: 'th_TH', brandHref: '/', join: 'เล่นกริ๊ง! ฟรี', member: 'สมาชิกกริ๊ง!', local: 'คนกรุงเทพฯ', ver: 'ยืนยันใบหน้าแล้ว',
    n: (n) => `${n} คำตอบ`, top: 'คำตอบเด่น', faces: 'ดูหน้าคนตอบจริง', trn: 'บางคำตอบแปลจากภาษาอังกฤษโดยอัตโนมัติ',
    prize: 'รางวัลทุกวัน 14 รางวัล อันดับ 1 รับ ฿150', prizeShort: 'รางวัลทุกวัน 14 รางวัล อันดับ 1 รับ ฿150', boxT: 'คุณล่ะ ตอบว่าอะไร?', boxPh: 'ตอบสั้นๆ ก็ได้ เช่น ย่านที่ชอบ + เหตุผล', boxBtn: 'ส่งคำตอบ',
    boxVia: 'ต่อด้วย LINE หรือ Google · คำตอบของคุณจะไม่หาย', boxErr: 'พิมพ์คำตอบสั้นๆ ก่อนนะ', boxBack: 'คำตอบที่คุณพิมพ์ไว้ยังอยู่', fine: 'กดส่ง = ยอมรับ ข้อกำหนด และ นโยบายความเป็นส่วนตัว · อายุ 18+',
    fold: (n) => `ดูอีก ${n} คำตอบ`, foldHint: 'อ่านต่อและตอบกลับได้ฟรี', rel: 'คำถามต่อไป', relAll: 'ดูคำถามทั้งหมด', share: 'ส่งให้เพื่อนใน LINE', shareTxt: 'ถามคนกรุงเทพฯ ดู',
    foot: 'เปิดกริ๊ง! ฟรี', footLine: 'ตอบคำถามจริงๆ จากคนกรุงเทพฯ แล้วได้เพื่อนใหม่', barBtn: 'ตอบเลย', close: 'ปิด', tag: 'คำถามเรื่องกรุงเทพฯ ตอบโดยคนที่อยู่ที่นี่',
    privacy: 'เราใช้ Microsoft Clarity ดูว่าหน้านี้ใช้ง่ายแค่ไหน · ไม่บันทึกสิ่งที่คุณพิมพ์', privNo: 'ไม่เอา', privLink: 'ความเป็นส่วนตัว',
    hubT: 'ถาม BKK: คำถามเรื่องกรุงเทพฯ ตอบโดยคนกรุงเทพฯ · กริ๊ง!', hubH: 'ถาม BKK', hubSub: 'คำถามเรื่องกรุงเทพฯ ตอบโดยคนที่อยู่ที่นี่จริง', newest: 'ล่าสุด', most: 'ตอบเยอะสุด', all: 'ทุกคำถาม',
    hubCta: 'ถามคำถามของคุณบนกริ๊ง!', lastBy: 'คำตอบเด่น', mo: ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'] },
  en: { ask: 'Ask BKK', other: 'ไทย', locale: 'en_US', brandHref: '/en/', join: 'Join Kring free', member: 'Kring member', local: 'BKK Local', ver: 'Face-verified',
    n: (n) => `${n} ${n === 1 ? 'answer' : 'answers'}`, top: 'Top answer', faces: 'See the real people who answered', trn: 'Some answers were translated automatically from Thai.',
    prize: '14 prizes every day · #1 wins ฿150', prizeShort: '14 prizes every day · #1 wins ฿150', boxT: 'And you? What would you say?', boxPh: 'A short answer is fine, like your area and why', boxBtn: 'Post answer',
    boxVia: 'Continue with LINE or Google · your answer is kept', boxErr: 'Type a short answer first', boxBack: 'Your typed answer is still here', fine: 'Tapping Post = you accept the Terms and Privacy Policy · 18+',
    fold: (n) => `See ${n} more ${n === 1 ? 'answer' : 'answers'}`, foldHint: 'Keep reading and reply, free', rel: 'Next question', relAll: 'See all questions', share: 'Send to a friend on LINE', shareTxt: 'Ask Bangkok locals',
    foot: 'Open Kring free', footLine: 'Real answers from people in Bangkok, and new friends', barBtn: 'Answer', close: 'Close', tag: 'Bangkok questions, answered by people who live here.',
    privacy: 'We use Microsoft Clarity to see how easy this page is to use · it does not record what you type', privNo: 'No thanks', privLink: 'Privacy',
    hubT: 'Ask Bangkok Locals: Real Answers From People Who Live Here', hubH: 'Ask Bangkok', hubSub: 'Real questions about Bangkok, answered by Thai people who live here.', newest: 'Newest', most: 'Most answered', all: 'All questions',
    hubCta: 'Ask your own question on Kring', lastBy: 'Top answer', mo: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] },
};
// question topic -> one of the site's own Bangkok photos (/app/media/places). First match wins; otherwise a stable pick by question id.
const PH = [
  [/rent|budget|salary|20,?000|live alone|move|neighbo|condo|เงินเดือน|อยู่คนเดียว|ย้ายมา|ย่านไหน.*อยู่|น่าอยู่/i, 'tot-rooftop-bar'],
  [/firework|vijit|พลุ|วิจิตร|river|แม่น้ำ|chao phraya/i, 'tot-river-walk'],
  [/night walk|first date|date|เดต|นัดแรก|คนพิเศษ|rooftop|หาคู่|single|โสด/i, 'rama-viii-bridge'],
  [/motorbike|grab|วิน|แกร็บ|taxi|bts|commut/i, 'tot-motorbike-taxi'],
  [/temple|merit|วัด|ทำบุญ|long weekend|วันหยุดยาว|father/i, 'tot-temple-dawn'],
  [/hidden|secret|ที่ลับ|gems|yaowarat|เยาวราช|local food|street/i, 'rv4-yaowarat'],
  [/mall|siam|iconsiam|central|ห้าง|สยาม|shopping/i, 'tot-mall-night'],
  [/friend|chat|message|app|เพื่อน|ชวนคุย|แชท|แอป|nickname|ชื่อเล่น|thai word|คำไทย/i, 'tot-soi-party'],
  [/home|family|พ่อแม่|ครอบครัว|บ้านเพื่อน|gift|ของฝาก|polite|kreng|เกรงใจ|invitation|ปฏิเสธ|say no/i, 'tot-sukhumvit-night'],
];
const FALL = ['rv4-me-sky', 'tot-rooftop-bar', 'tot-sukhumvit-night', 'tot-mall-night', 'rama-viii-bridge', 'tot-soi-party'];
export const photoFor = (d) => { const t = `${d.q || ''} ${(d.tr && (d.tr.en || d.tr.th)) || ''}`; for (const [re, f] of PH) if (re.test(t)) return f;
  let h = 0; for (const c of String(d.id || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return FALL[h % FALL.length]; };
const photoUrl = (f) => `/app/media/places/${f}.jpg`;
// Founder decision (9 Dec): no first names anywhere. Only 1-2 initials ("N.P."), shown small and soft; a photo only when the member turned on show-on-web ('av').
const initials = (n) => { if (/^\s*(kring (member|team)|สมาชิกกริ๊ง!?)\s*$/i.test(String(n || ''))) return ''; const R = /[A-Za-z\u00C0-\u024F\u0E01-\u0E2E]/;
  return String(n || '').split(/[\s.\-_,]+/).map((x) => (x.match(R) || [''])[0]).filter(Boolean).slice(0, 2).map((c) => `${c.toLocaleUpperCase('en')}.`).join(''); };
const dstr = (at, w) => { const t = new Date(new Date(at).getTime() + 7 * 36e5); if (isNaN(t)) return ''; return `${t.getUTCDate()} ${w.mo[t.getUTCMonth()]}`; };
const areaOf = (a, lang) => { if (!a) return ''; return lang === 'th' ? AREA_TH[a] || a : a; };

// ── CSS (9 Dec restyle): app vibe. Full-bleed Bangkok photo hero, rows instead of boxes, no borders/outlines, glow only on the primary button.
const LANG_HOP = `<script>(function(){try{var s=localStorage.getItem('kr8_lang');document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a.lg[hreflang]');if(a)try{localStorage.setItem('kr8_lang',a.getAttribute('hreflang'))}catch(x){}},true);if(s==='en')return;var n=((navigator.languages&&navigator.languages[0])||navigator.language||'').toLowerCase();if(s==='th'||(!s&&n.indexOf('th')===0)){var l=document.querySelector('link[rel=alternate][hreflang=th]');if(l&&l.href&&l.href!==location.href)location.replace(l.href)}}catch(e){}})();</script>`;
const joinHref = (ref, qid) => `/app/?ref=${encodeURIComponent(ref)}&join=1${qid ? `&ask=${encodeURIComponent(qid)}` : ''}&cta=page`;
const lineShare = (text, url) => `https://line.me/R/share?text=${encodeURIComponent(`${text}\n${url}`)}`;
/** all answers in the page's language, best (likes) first then newest; every answer is in the HTML */
const sortAnswers = (arr) => [...arr].sort((a, b) => (b.likes || 0) - (a.likes || 0) || String(b.at).localeCompare(String(a.at)));
const grams = (s) => { const t = noEmoji(s).toLowerCase().replace(/[^฀-๿a-z0-9]+/g, ''); const set = new Set(); for (let i = 0; i < t.length - 1; i++) set.add(t.slice(i, i + 2)); return set; };
export function relatedFor(d, list, lang, n = 5) {
  const mine = grams(textIn(d, lang).text);
  const sc = (x) => { let s = 0; if (x.area && x.area === d.area && x.area !== 'Bangkok') s += 3; const g = grams(textIn(x, lang).text); let h = 0; for (const k of g) if (mine.has(k)) h++; s += Math.min(h, 12) / 3; s += Math.min(x.n || 0, 20) / 40; return s; };
  return list.filter((x) => String(x.id) !== String(d.id)).map((x) => ({ x, s: sc(x) })).sort((a, b) => b.s - a.s).slice(0, n).map((o) => o.x);
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 10 Dec 2026 REDESIGN (ask_redesign_10dec, founder approved the 354e06f3 mock): full-bleed topic hero with the H1 on the photo,
// short Kring lede + link row, ONE pitch band (TikTok line | daily-race prize line, equal weight) with the one main CTA,
// "where locals would take you" tally (only when answers name places), answers as chat bubbles (top answer larger),
// the in-app answer box between answers, related questions as photo tiles, sticky join bar on phones. Black / blue / pink.
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
const PITCH2 = {
  th: ['TikTok ให้ยอดวิว กริ๊ง! ให้เพื่อน + รางวัล', 'รางวัลทุกวัน 14 รางวัล อันดับ 1 รับ ฿150'],
  en: ['TikTok gives you views. Kring gives you friends + prizes.', '14 prizes every day · #1 wins ฿150'],
};
const X = {
  th: { local: 'คนกรุงเทพฯ', meta: (n) => `${n} คำตอบจากคนกรุงเทพฯ`, tallyH: (n) => `คนกรุงเทพฯ ${n} คน เลือกที่ไหน`, ansH: 'คนกรุงเทพฯ ตอบว่า', of: (k, n) => `${k} / ${n} คำตอบ`,
    also: 'คนตอบถึงด้วย:', nudgeH: 'ถ้าเป็นคุณ จะตอบว่าอะไร?', nudgeP: 'ตอบในกริ๊ง! แล้วเจอคนที่คิดเหมือนคุณ', ph: 'ตอบสั้นๆ ก็ได้', send: 'ส่งคำตอบ', err: 'พิมพ์คำตอบสั้นๆ ก่อนนะ',
    relH: 'คำถามอื่นเรื่องกรุงเทพฯ', skip: 'ข้ามไปที่คำตอบ', hubLede: 'คำถามเรื่องกรุงเทพฯ ตอบโดยคนที่อยู่ที่นี่จริง ทุกวันมีคำถามใหม่ให้ตอบบนกริ๊ง!', likes: 'ถูกใจ', allN: (n) => `${n} คำถาม` },
  en: { local: 'Bangkok local', meta: (n) => `${n} ${n === 1 ? 'answer' : 'answers'} from Bangkok locals`, tallyH: (n) => `Where ${n} locals would take you`, ansH: 'What locals said', of: (k, n) => `${k} / ${n} answers`,
    also: 'Also named:', nudgeH: 'What would you say?', nudgeP: 'Answer in Kring and meet people who think like you.', ph: 'A short answer is fine', send: 'Post answer', err: 'Type a short answer first',
    relH: 'More Bangkok questions', skip: 'Skip to answers', hubLede: 'Real questions about Bangkok, answered by Thai people who live here. A new one every day on Kring.', likes: 'likes', allN: (n) => `${n} questions` },
};
X.th.prize = PITCH2.th[1]; X.en.prize = PITCH2.en[1];

// topic -> hero pair (phone portrait / desktop wide), /assets/ask/h/<key>-m.webp + -d.webp. Posh, lively Bangkok; no food-heavy pictures.
const HERO = [
  ['fireworks', /firework|vijit|countdown|new year|พลุ|วิจิตร|เคาท์ดาวน์|ปีใหม่/i],
  ['transport', /motorbike|grab|taxi|\bbts\b|commut|วินมอเตอร์|แกร็บ|แท็กซี่/i],
  ['culture', /\bhome\b|family|polite|say no|kreng|nickname|thai word|wedding|envelope|foreigners do|friendly|ซอง|ครอบครัว|บ้านเพื่อน|เกรงใจ|ปฏิเสธ|ชื่อเล่น|คำไทย|ฝรั่งพูด|เป็นมิตร/i],
  ['outing', /hidden|tourist|first time|one day|visiting|long weekend|trip|weekend|ที่ลับ|นักท่องเที่ยว|วันหยุด/i],
  ['money', /\brent\b|salary|budget|\bbaht\b|฿|20,?000|live alone|living alone|moving to|live in|ค่าห้อง|เงินเดือน|งบ|อยู่คนเดียว|ย้ายมา|น่าอยู่/i],
  ['night', /night|\bdate\b|dating|someone special|singles?\b|first meet|เดท|เดต|คนพิเศษ|โสด|หาคู่|กลางคืน|นัดแรก|นัดเจอ/i],
  ['river', /river|chao phraya|panoram|view of bangkok|แม่น้ำ|เจ้าพระยา|ชมวิว/i],
  ['lights', /menu|food|eat|shop|mall|เมนู|ร้าน|ห้าง/i],
  ['friends', /.*/],
];
const HERO_ALT = {
  fireworks: { en: 'Friends watching fireworks over the Rama VIII Bridge', th: 'เพื่อนดูพลุเหนือสะพานพระราม 8' },
  transport: { en: 'Tuk-tuks on Yaowarat Road at night', th: 'ตุ๊กตุ๊กบนถนนเยาวราชตอนกลางคืน' },
  money: { en: 'Bangkok skyline at sunset', th: 'เส้นขอบฟ้ากรุงเทพฯ ยามเย็น' },
  culture: { en: 'Friends in an old Bangkok neighbourhood', th: 'เพื่อนเดินเล่นย่านเก่าในกรุงเทพฯ' },
  night: { en: 'Friends laughing on Yaowarat Road at night under the neon signs', th: 'เพื่อนเดินเล่นถนนเยาวราชตอนกลางคืนใต้ป้ายไฟ' },
  river: { en: 'Friends by the Chao Phraya River', th: 'เพื่อนริมแม่น้ำเจ้าพระยา' },
  outing: { en: 'Friends walking in a green Bangkok neighbourhood', th: 'เพื่อนเดินเล่นย่านร่มรื่นในกรุงเทพฯ' },
  lights: { en: 'Bangkok lights at night', th: 'แสงไฟกรุงเทพฯ ยามค่ำคืน' },
  friends: { en: 'Friends on a Bangkok rooftop at night', th: 'เพื่อนบนดาดฟ้าในกรุงเทพฯ ตอนกลางคืน' },
};
const qAll = (d) => `${d.q || ''} ${(d.tr && (d.tr.en || d.tr.th)) || ''}`;
export const heroFor = (d) => (HERO.find(([, re]) => re.test(qAll(d))) || HERO[HERO.length - 1])[0];
const heroM = (k) => `/assets/ask/h/${k}-m.webp`, heroD = (k) => `/assets/ask/h/${k}-d.webp`;
const placeImg = (f) => `/assets/ask/p/${f}.webp`;

// places members name in answers -> tally tiles. One answer counts once per place. img = /assets/ask/p/<img>.webp (null = text only)
const PLACES = [
  { k: 'river', img: 'tot-river-walk', en: 'The river', th: 'ริมเจ้าพระยา', sub: { en: 'The Chao Phraya after dark', th: 'แม่น้ำเจ้าพระยายามค่ำคืน' }, a: [
    [/saphan phut|memorial bridge|สะพานพุทธ/i, 'Saphan Phut', 'สะพานพุทธ'], [/rama (viii|8) bridge|พระราม ?8/i, 'Rama VIII Bridge', 'สะพานพระราม 8'],
    [/song wat|ทรงวาด/i, 'Song Wat', 'ทรงวาด'], [/taksin bridge|สะพานตากสิน|sathorn pier|ท่าเรือสาทร/i, 'Taksin Bridge', 'สะพานตากสิน'],
    [/sky park|พระปกเกล้า/i, 'Chao Phraya Sky Park', 'สวนลอยฟ้าเจ้าพระยา'], [/tha tien|ท่าเตียน/i, 'Tha Tien', 'ท่าเตียน'],
    [/chao phraya|riverside|by the river|เจ้าพระยา|ริมน้ำ|ริมแม่น้ำ/i, '', '']] },
  { k: 'yaowarat', img: 'rv4-yaowarat', en: 'Yaowarat', th: 'เยาวราช', sub: { en: 'Chinatown after dark', th: 'ไชน่าทาวน์ยามค่ำคืน' }, a: [[/yaowarat|chinatown|เยาวราช|ไชน่าทาวน์/i, '', '']] },
  { k: 'iconsiam', img: 'river-city-bangkok', en: 'ICONSIAM', th: 'ไอคอนสยาม', sub: { en: 'Riverside mall', th: 'ห้างริมแม่น้ำ' }, a: [[/icon ?siam|ไอคอนสยาม/i, '', '']] },
  { k: 'siam', img: 'tot-mall-night', en: 'Siam', th: 'สยาม', sub: { en: 'Malls and the BTS heart of town', th: 'ย่านห้างใจกลางเมือง' }, a: [
    [/siam paragon|พารากอน/i, 'Siam Paragon', 'สยามพารากอน'], [/central ?world|เซ็นทรัลเวิลด์/i, 'CentralWorld', 'เซ็นทรัลเวิลด์'], [/siam square|สยามสแควร์/i, 'Siam Square', 'สยามสแควร์'],
    [/sam ?yan|สามย่าน/i, 'Samyan', 'สามย่าน'], [/(?<!icon ?)\bsiam\b(?! amazing)|(?<!ไอคอน|สวน)สยาม(?!อะเมซิ่ง)/i, '', '']] },
  { k: 'sukhumvit', img: 'terminal-21-asok', en: 'Sukhumvit', th: 'สุขุมวิท', sub: { en: 'Asok and the BTS line', th: 'อโศกและแนวรถไฟฟ้า' }, a: [[/sukhumvit|asoke?\b|สุขุมวิท|อโศก/i, '', '']] },
  { k: 'thonglor', img: 'thonglor', en: 'Thonglor', th: 'ทองหล่อ', sub: { en: 'Thonglor and Ekkamai', th: 'ทองหล่อ เอกมัย' }, a: [[/thong ?lor|ekkamai|ทองหล่อ|เอกมัย/i, '', '']] },
  { k: 'silom', img: 'silom-road', en: 'Silom', th: 'สีลม', sub: { en: 'Silom, Sathorn and Bang Rak', th: 'สีลม สาทร บางรัก' }, a: [[/silom|sathorn|bang rak|สีลม|สาทร|บางรัก/i, '', '']] },
  { k: 'lumphini', img: 'lumphini-park', en: 'Lumphini Park', th: 'สวนลุมพินี', sub: { en: 'The big green park', th: 'สวนใหญ่กลางเมือง' }, a: [[/lumphini|lumpini|ลุมพินี/i, '', '']] },
  { k: 'benjakitti', img: 'benjakitti-forest-park', en: 'Benjakitti Park', th: 'สวนเบญจกิติ', sub: { en: 'Forest park in the city', th: 'สวนป่ากลางเมือง' }, a: [[/benjakitti|เบญจกิติ/i, '', '']] },
  { k: 'oldtown', img: 'giant-swing', en: 'Old town', th: 'พระนคร', sub: { en: 'Phra Nakhon', th: 'เกาะรัตนโกสินทร์' }, a: [
    [/wat pho|วัดโพธิ์/i, 'Wat Pho', 'วัดโพธิ์'], [/wat arun|วัดอรุณ/i, 'Wat Arun', 'วัดอรุณ'], [/wat phra kaew|emerald buddha|grand palace|วัดพระแก้ว|พระบรมมหาราชวัง/i, 'Wat Phra Kaew', 'วัดพระแก้ว'],
    [/giant swing|เสาชิงช้า/i, 'Giant Swing', 'เสาชิงช้า'], [/city pillar|หลักเมือง/i, 'City Pillar Shrine', 'ศาลหลักเมือง'], [/phra nakhon|rattanakosin|พระนคร|รัตนโกสินทร์/i, '', '']] },
  { k: 'khaosan', img: 'khao-san-road', en: 'Khao San', th: 'ข้าวสาร', sub: { en: 'Khao San and Banglamphu', th: 'ข้าวสาร บางลำพู' }, a: [[/khao ?san|banglamphu|bang lamphu|phra athit|ข้าวสาร|บางลำพู|พระอาทิตย์/i, '', '']] },
  { k: 'chatuchak', img: 'chatuchak-weekend-market', en: 'Chatuchak', th: 'จตุจักร', sub: { en: 'The weekend market', th: 'ตลาดนัดสุดสัปดาห์' }, a: [[/chatuchak|\bjj\b|จตุจักร|เจเจ/i, '', '']] },
  { k: 'jodd', img: 'tot-jodd-fairs', en: 'Jodd Fairs', th: 'จ๊อดแฟร์', sub: { en: 'Night market', th: 'ตลาดกลางคืน' }, a: [[/jodd|จ๊อด/i, '', '']] },
  { k: 'ari', img: 'tot-ari', en: 'Ari', th: 'อารีย์', sub: { en: 'Leafy café lanes', th: 'ซอยร่มรื่น' }, a: [[/\bari\b|อารีย์/i, '', '']] },
  { k: 'talatphlu', img: 'talat-phlu', en: 'Talat Phlu', th: 'ตลาดพลู', sub: { en: 'Old Thonburi market', th: 'ตลาดเก่าฝั่งธน' }, a: [[/talat phlu|ตลาดพลู/i, '', '']] },
  { k: 'charoenkrung', img: 'charoen-krung', en: 'Charoen Krung', th: 'เจริญกรุง', sub: { en: 'Old road, new galleries', th: 'ถนนเก่า แกลเลอรีใหม่' }, a: [[/charoen ?krung|เจริญกรุง|talat noi|ตลาดน้อย/i, '', '']] },
  { k: 'pakkhlong', img: 'pak-khlong-talat', en: 'Pak Khlong Talat', th: 'ปากคลองตลาด', sub: { en: 'The flower market', th: 'ตลาดดอกไม้' }, a: [[/pak khlong|ปากคลอง/i, '', '']] },
  { k: 'asiatique', img: 'asiatique-the-riverfront', en: 'Asiatique', th: 'เอเชียทีค', sub: { en: 'The riverfront', th: 'ริมแม่น้ำ' }, a: [[/asiatique|เอเชียทีค/i, '', '']] },
  { k: 'bacc', img: 'bacc', en: 'BACC', th: 'หอศิลป์ กทม.', sub: { en: 'Bangkok Art and Culture Centre', th: 'หอศิลปวัฒนธรรมแห่งกรุงเทพฯ' }, a: [[/\bbacc\b|art and culture cent|หอศิลป์/i, '', '']] },
  { k: 'bangkrachao', img: null, en: 'Bang Krachao', th: 'บางกระเจ้า', a: [[/bang krachao|บางกระเจ้า/i, '', '']] },
  { k: 'bangluang', img: null, en: 'Khlong Bang Luang', th: 'คลองบางหลวง', a: [[/bang luang|บางหลวง|artist house|บ้านศิลปิน/i, '', '']] },
];
export function tallyFor(d, lang) {
  const ans = d.answers || [];
  const rows = PLACES.map((p) => ({ p, n: 0, names: new Set() }));
  for (const a of ans) {
    const t = `${a.body || ''} ${(a.tr && (a.tr.en || a.tr.th)) || ''}`;
    for (const r of rows) { let hit = false; for (const [re, en, th] of r.p.a) if (re.test(t)) { hit = true; if (en) r.names.add(lang === 'th' ? th : en); } if (hit) r.n++; }
  }
  const named = rows.filter((r) => r.n > 0).sort((a, b) => b.n - a.n);
  const total = named.reduce((s, r) => s + r.n, 0);
  if (named.length < 2 || total < 3) return null;
  const tiles = named.filter((r) => r.p.img).slice(0, 2);
  if (tiles.length < 2 || tiles[0].n < 2) return null;
  const rest = named.filter((r) => !tiles.includes(r)).slice(0, 6);
  return { n: ans.length, tiles: tiles.map((r) => ({ img: r.p.img, name: r.p[lang], n: r.n, sub: r.names.size ? [...r.names].join(' · ') : r.p.sub[lang] })), also: rest.map((r) => r.p[lang]) };
}

// Thai line breaking: keep common compounds and number+unit pairs on one line (spans, no hidden characters, text stays crawlable)
const TH_UNITS = 'ยังไง|ไม่ให้|ความรู้สึก|ไม่ต้อง|พูดว่า|ที่มา|ชื่อเล่น|คนไทย|น่ารัก|เสียมารยาท|จริงๆ|ครั้งแรก|อยู่ด้วย|ไม่ควร|คำตอบยอดนิยม|คำตอบ|คำถาม|อีกแล้ว|ยอดวิว|รายวัน|ทุกวัน|14 รางวัล|อันดับ 1 รับ ฿150|สะพานพระราม 8|สะพานพุทธ|สะพานตากสิน|เจ้าพระยา|แม่น้ำ|คนกรุงเทพฯ|กรุงเทพฯ|เยาวราช|ทรงวาด|เดินเล่น|คนพิเศษ|ที่สุด|ที่นี่|ไชน่าทาวน์|ยามค่ำคืน|กลางคืน|สมาชิก|กริ๊ง!|กติการางวัล|ลงคลิป|เพื่อน|รางวัล|โรแมนติก|บรรยากาศ|สวนลุมพินี|วัดโพธิ์|สุขุมวิท|ทั้งหมด|อัตโนมัติ|ภาษาอังกฤษ|ทั้งวัน|ครอบครัว|วันหยุด|เงินเดือน|อยู่คนเดียว|ที่เดท|ชิงรางวัล|ที่ไหน|ทำไม|เหตุผล|ด้านล่าง|เหมือน|ตำรวจท่องเที่ยว|ความปลอดภัย|แอปหาคู่|แอป|ต่างชาติ|นักท่องเที่ยว|ค่าห้อง|ไม่เขิน|ส่งคำตอบ|ตอบสั้นๆ'.split('|').sort((a, b) => b.length - a.length);
const TH_RE = new RegExp(TH_UNITS.map((u) => u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
const nb = (lang, h) => (lang !== 'th' ? h : String(h).replace(/(\d+) (ธ\.ค\.|พ\.ย\.|ม\.ค\.|คำตอบ|คน|คำถาม)/g, '$1 $2').replace(TH_RE, (m) => `<span class="nb">${m}</span>`));
const T = (lang, s) => nb(lang, esc(s));

const thaiScript = (s) => /[฀-๿]/.test(String(s || ''));
const ORB = ['o1', 'o2', 'o3', 'o4'];
const ICON_TICK = '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M8 0l2 1.6 2.6-.2.6 2.5 2.2 1.4-1 2.4 1 2.4-2.2 1.4-.6 2.5-2.6-.2L8 16l-2-1.6-2.6.2-.6-2.5L.6 10.7l1-2.4-1-2.4 2.2-1.4.6-2.5 2.6.2z" fill="currentColor"/><path d="M5 8.2l2 2 4-4.2" stroke="#05060a" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_HEART2 = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.7 4.5c2.1 0 3.6 1.1 4.3 2.4h2c.7-1.3 2.2-2.4 4.3-2.4 3.7 0 5.8 3.8 4.3 7.2C19.5 16.4 12 21 12 21z" fill="currentColor"/></svg>';
const ICON_SEND = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 12l15-7-5 15-2.6-6.2z" fill="currentColor"/></svg>';
const KR_ICON = '<svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true"><rect width="40" height="40" rx="10" fill="#0a0b1e"/><circle cx="16" cy="20" r="7.5" fill="none" stroke="#4d63ff" stroke-width="3.2"/><circle cx="24" cy="20" r="7.5" fill="none" stroke="#ff3f8f" stroke-width="3.2"/></svg>';

const CSS2 = `@font-face{font-family:"Bricolage";font-weight:200 800;font-display:swap;src:url(/fonts/bricolage-7.woff2) format("woff2");unicode-range:U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2212}
@font-face{font-family:"Anuphan";font-weight:100 700;font-display:swap;src:url(/fonts/anuphan-1.woff2) format("woff2");unicode-range:U+0E01-0E5B,U+200C-200D,U+25CC}
@font-face{font-family:"Anuphan";font-weight:100 700;font-display:swap;src:url(/fonts/anuphan-4.woff2) format("woff2");unicode-range:U+0000-00FF,U+2000-206F}
@font-face{font-family:"Jakarta";font-weight:400;font-display:swap;src:url(/fonts/plus-jakarta-sans-latin-400-normal.woff2) format("woff2")}
@font-face{font-family:"Jakarta";font-weight:600;font-display:swap;src:url(/fonts/plus-jakarta-sans-latin-600-normal.woff2) format("woff2")}
@font-face{font-family:"Jakarta";font-weight:700;font-display:swap;src:url(/fonts/plus-jakarta-sans-latin-700-normal.woff2) format("woff2")}
:root{--black:#05060a;--bubble:#131627;--line:rgba(255,255,255,.08);--text:#f3f4fa;--mute:#a7abc4;--blue:#4d63ff;--blue-soft:#8c9bff;--pink:#ff3f8f;--pink-press:#e8307c;
--display:"Bricolage","Anuphan",system-ui,sans-serif;--body:"Jakarta","Anuphan",system-ui,sans-serif;--pad:16px;--max:1180px}
html[lang=th]{--display:"Anuphan",system-ui,sans-serif;--body:"Anuphan",system-ui,sans-serif}
*{box-sizing:border-box;margin:0}html{background:var(--black);color:var(--text);-webkit-text-size-adjust:100%}
body{background:var(--black);font:400 16px/1.6 var(--body);overflow-x:hidden}html[lang=th] body{font-size:17px;line-height:1.75}
img{display:block;max-width:100%}a{color:inherit}.nb{white-space:nowrap}
.wrap{width:100%;max-width:var(--max);margin-inline:auto;padding-inline:var(--pad)}
.skip{position:absolute;left:-999px;top:8px;z-index:50;background:var(--text);color:var(--black);padding:10px 14px;border-radius:10px}.skip:focus{left:12px}
:focus-visible{outline:2px solid var(--blue-soft);outline-offset:3px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:0 28px;border-radius:999px;background:var(--pink);color:#fff;font:700 17px/1 var(--body);text-decoration:none;border:0;cursor:pointer;transition:transform .15s ease,background .15s ease}
html[lang=th] .btn{font-weight:600;font-size:18px}.btn:hover{transform:translateY(-1px);background:#ff5a9f}.btn:active{transform:translateY(1px);background:var(--pink-press)}
.btn.sm{min-height:40px;padding:0 18px;font-size:15px}
.nav{position:absolute;top:0;left:0;right:0;z-index:5;display:flex;align-items:center;justify-content:space-between;padding:max(14px,env(safe-area-inset-top)) var(--pad) 0}
.logo{display:flex;align-items:center;gap:10px;text-decoration:none;font:700 19px/1 var(--display);letter-spacing:-.01em}
.nav nav{display:flex;align-items:center;gap:10px}
.lg{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:999px;background:rgba(5,6,10,.45);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);text-decoration:none;font-weight:600;font-size:15px}
.navcta{display:none}
.hero{position:relative;min-height:min(86svh,760px);display:flex;align-items:flex-end;isolation:isolate}
.hero picture,.hero picture img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 20%;z-index:-2}
.hero::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(5,6,10,.55) 0%,rgba(5,6,10,0) 22%,rgba(5,6,10,0) 34%,rgba(5,6,10,.82) 62%,var(--black) 96%)}
.hero-in{padding-bottom:28px;text-shadow:0 1px 18px rgba(5,6,10,.55)}
.crumb{display:inline-flex;align-items:center;min-height:32px;margin-bottom:6px;font-weight:600;font-size:14px;color:var(--blue-soft);text-decoration:none}.crumb:hover{text-decoration:underline}
h1{font:800 31px/1.08 var(--display);letter-spacing:-.025em;max-width:18ch;text-wrap:balance}
html[lang=th] h1{font-weight:700;font-size:29px;line-height:1.32;letter-spacing:0;max-width:16em;line-break:strict}
.hero .sub{margin-top:12px;font-size:17px;color:#e2e4f0;max-width:34ch}
.who{display:flex;align-items:center;gap:10px;margin-top:18px;font-weight:600;font-size:15px}
.stack{display:flex;flex:none}.stack .av{margin-left:-8px;box-shadow:0 0 0 2px var(--black)}.stack .av:first-child{margin-left:0}
.av{flex:none;display:grid;place-items:center;width:36px;height:36px;border-radius:50%;object-fit:cover;font:700 13px/1 var(--body);color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.35);background:var(--bubble)}
.av.sm{width:30px;height:30px;font-size:12px}
.o1{background:radial-gradient(circle at 30% 30%,#ff8cbc,var(--pink) 45%,#3b1a5e 100%)}.o2{background:radial-gradient(circle at 30% 30%,#9fb0ff,var(--blue) 50%,#141a4f 100%)}
.o3{background:radial-gradient(circle at 70% 30%,#ff6aa6 0%,var(--blue) 70%)}.o4{background:radial-gradient(circle at 30% 70%,var(--pink),#24307a 75%)}
.intro2{display:grid;gap:24px;padding-top:6px}
.lede{font-size:17px;line-height:1.6;text-wrap:pretty}html[lang=th] .lede{font-size:18px;line-height:1.75}
.links{display:flex;flex-wrap:wrap;gap:0 14px;margin-top:4px}
.links a{display:inline-flex;align-items:center;min-height:44px;font-weight:600;font-size:14px;text-decoration:underline;text-decoration-color:var(--blue);text-underline-offset:4px;text-decoration-thickness:2px}
.links a:hover{text-decoration-color:var(--pink)}
.byline{color:var(--mute);font-size:13px}
.promo{position:relative;margin-inline:calc(-1 * var(--pad));min-height:290px;display:flex;align-items:flex-end;overflow:hidden;isolation:isolate}
.promo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}
.promo::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(5,6,10,.15),rgba(5,6,10,.55) 45%,rgba(5,6,10,.92))}
.promo-in{width:100%;padding:24px var(--pad)}
.pair{display:grid;grid-template-columns:1fr 1fr;margin-bottom:20px}
.pair p{font:700 20px/1.2 var(--display);letter-spacing:-.01em;padding-right:14px;text-wrap:balance}
.pair p+p{padding:0 0 0 14px;box-shadow:inset 1px 0 0 rgba(255,255,255,.28)}
html[lang=th] .pair p{font-weight:600;font-size:19px;line-height:1.45;letter-spacing:0}
.promo .btn{width:100%}
section h2{font:800 26px/1.15 var(--display);letter-spacing:-.02em;text-wrap:balance}
html[lang=th] section h2{font-weight:700;font-size:25px;line-height:1.4;letter-spacing:0}
.tally{padding-top:56px}
.picks{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:18px}
.pick{position:relative;aspect-ratio:3/4.3;border-radius:18px;overflow:hidden;isolation:isolate}
.pick img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;transition:transform .5s ease}.pick:hover img{transform:scale(1.03)}
.pick::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(5,6,10,0) 30%,rgba(5,6,10,.9) 92%)}
.pick figcaption{position:absolute;left:0;right:0;bottom:0;padding:14px;display:flex;flex-direction:column}
.n{font:800 64px/.9 "Bricolage",sans-serif;letter-spacing:-.04em}
.pn{margin-top:6px;font:700 19px/1.2 var(--display)}
.ps{margin-top:4px;font-size:12.5px;line-height:1.4;min-height:2.8em;color:#d6d8e8}html[lang=th] .ps{font-size:13.5px;line-height:1.55;min-height:3.1em}
.bar{margin-top:12px;height:4px;border-radius:4px;background:rgba(255,255,255,.18);overflow:hidden}.bar i{display:block;height:100%;background:linear-gradient(90deg,var(--blue),var(--pink))}
.pc{margin-top:6px;font-size:12px;color:#d6d8e8;font-weight:600}
.also{margin-top:14px;color:var(--mute);font-size:15px}
.answers{padding-top:56px}.count{font-size:.6em;vertical-align:.35em;color:var(--blue-soft);margin-left:4px}
.feed{display:grid;gap:14px;margin-top:20px;padding:0;list-style:none}
.ans{position:relative;display:grid;grid-template-columns:36px 1fr;gap:10px;align-items:start}
.ans .body{position:relative;background:var(--bubble);border-radius:6px 20px 20px 20px;padding:12px 52px 14px 16px;min-width:0}
.ans header{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;font-size:12.5px;color:var(--mute);line-height:1.3}
.ans header b{color:var(--text);font-size:14px;font-weight:700}
.badge{display:inline-flex;align-items:center;gap:4px;color:var(--blue-soft);font-weight:600}
.txt{margin-top:6px;font-size:17px;line-height:1.5;text-wrap:pretty;overflow-wrap:anywhere}html[lang=th] .txt{font-size:18px;line-height:1.7;overflow-wrap:break-word}
.lk{position:absolute;top:4px;right:4px;display:flex;flex-direction:column;align-items:center;justify-content:center;width:44px;height:52px;color:var(--mute);text-decoration:none;font-size:13px;font-weight:700;border-radius:12px;transition:color .15s,transform .15s}
.lk:hover{color:var(--pink);transform:translateY(-1px)}.lk.on{color:var(--pink)}
.ans.top .body{background:linear-gradient(var(--bubble),var(--bubble)) padding-box,linear-gradient(120deg,var(--blue),var(--pink)) border-box;border:1.5px solid transparent;padding:14px 52px 18px 18px}
.ans.top .txt{font:700 22px/1.3 var(--display);letter-spacing:-.01em}html[lang=th] .ans.top .txt{font-weight:600;font-size:21px;line-height:1.55;letter-spacing:0}
.toplabel{font-size:12px;font-weight:700;color:var(--pink);margin-bottom:6px}
.nudge{padding:22px 0 18px;margin:4px 0;list-style:none}
.nh{font:800 22px/1.2 var(--display);letter-spacing:-.015em}html[lang=th] .nh{font-weight:700;font-size:21px;line-height:1.45;letter-spacing:0}
.np{margin-top:4px;color:var(--mute);font-size:15px}
.compose{margin-top:14px;display:flex;align-items:center;gap:8px;min-height:56px;padding:0 6px 0 20px;border-radius:999px;background:var(--bubble);box-shadow:inset 0 0 0 1px var(--line);transition:box-shadow .15s}
.compose:focus-within{box-shadow:inset 0 0 0 1px var(--blue)}
.compose input{flex:1;min-width:0;height:52px;border:0;background:transparent;color:var(--text);font:400 16px var(--body);outline:none}
.compose input::placeholder{color:var(--mute)}
.send{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;border:0;background:var(--blue);color:#fff;cursor:pointer;transition:transform .15s}.send:active{transform:scale(.94)}
.hint,.errm{display:none;margin-top:8px;font-size:13px;color:var(--mute)}#ka-form.has .hint{display:block}#ka-form.err .errm{display:block;color:var(--pink)}
.fold{grid-column:1/-1;list-style:none}.fold summary{display:inline-flex;align-items:center;min-height:48px;padding:0 22px;border-radius:999px;background:var(--bubble);font-weight:700;cursor:pointer;list-style:none}
.fold summary::-webkit-details-marker{display:none}.fold[open] summary{display:none}.fold .feed{margin-top:0}
.note{margin-top:18px;color:var(--mute);font-size:13px}
.related{padding-top:64px}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:18px}
.tile{position:relative;display:flex;flex-direction:column;justify-content:flex-end;min-height:220px;padding:14px;border-radius:18px;overflow:hidden;text-decoration:none;isolation:isolate;transition:transform .2s ease}
.tile.wide{grid-column:span 2;min-height:200px}
.tile img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;transition:transform .5s ease}
.tile::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgba(5,6,10,.1) 0%,rgba(5,6,10,.55) 40%,rgba(5,6,10,.94) 100%)}
.tile:hover{transform:translateY(-2px)}.tile:hover img{transform:scale(1.03)}
.tq{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:5;overflow:hidden;font:700 16px/1.25 var(--display);text-wrap:pretty;text-shadow:0 1px 12px rgba(5,6,10,.6);overflow-wrap:anywhere}html[lang=th] .tq{font-weight:600;font-size:16px;line-height:1.5;overflow-wrap:break-word}
.tile.wide .tq{font-size:20px}.tn{margin-top:6px;font-size:12.5px;color:#d6d8e8;font-weight:600}
.more{display:flex;flex-wrap:wrap;gap:6px 24px;margin-top:18px}
.more a{display:inline-flex;align-items:center;min-height:44px;font-weight:600;text-decoration:underline;text-decoration-color:var(--blue);text-underline-offset:4px;text-decoration-thickness:2px}
.rows{margin-top:14px;padding:0;list-style:none}
.rows a{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:56px;padding:12px 0;text-decoration:none;box-shadow:inset 0 -1px 0 var(--line)}
.rows a:hover b{text-decoration:underline;text-decoration-color:var(--pink)}
.rows b{font-weight:600;font-size:16px;line-height:1.45}.rows small{flex:none;color:var(--mute);font-size:13px;font-weight:600}
.priv{margin-top:28px;color:var(--mute);font-size:12px}.priv button{background:none;border:0;color:var(--text);text-decoration:underline;font:inherit;cursor:pointer;min-height:32px}
.foot2{display:flex;align-items:center;gap:10px;padding-top:40px;padding-bottom:120px;color:var(--mute);font-size:14px}
#ka-bar{position:fixed;left:0;right:0;bottom:0;z-index:20;display:flex;align-items:center;gap:8px;padding:12px var(--pad) max(12px,env(safe-area-inset-bottom));background:linear-gradient(180deg,rgba(5,6,10,0),rgba(5,6,10,.92) 35%)}
#ka-bar .btn{flex:1}#ka-bar .x{flex:none;width:44px;height:44px;border-radius:50%;border:0;background:rgba(255,255,255,.08);color:var(--mute);font-size:20px;cursor:pointer}
body:has(#ka-form input:focus) #ka-bar{display:none}
@media (min-width:760px){:root{--pad:40px}.navcta{display:inline-flex}
.hero{min-height:min(96vh,900px)}.hero picture img{object-position:50% 12%}.hero-in{padding-bottom:48px}
.hero::after{background:linear-gradient(180deg,rgba(5,6,10,.5) 0%,rgba(5,6,10,0) 20%,rgba(5,6,10,0) 44%,rgba(5,6,10,.8) 70%,var(--black) 100%)}
h1{font-size:58px;max-width:24ch}html[lang=th] h1{font-size:48px;max-width:19em}
.intro2{grid-template-columns:1.1fr 1fr;gap:56px;align-items:center;padding-top:16px}.lede,html[lang=th] .lede{font-size:21px}
.promo{margin-inline:0;border-radius:22px;min-height:380px}.promo-in{padding:32px}.pair p{font-size:24px}html[lang=th] .pair p{font-size:22px}
section h2{font-size:40px}html[lang=th] section h2{font-size:36px}
.tally{padding-top:96px}.pick{aspect-ratio:16/10}.pick figcaption{padding:28px}.n{font-size:104px}.pn{font-size:28px}.ps{font-size:15px}html[lang=th] .ps{font-size:16px}.bar{max-width:420px}
.answers{padding-top:96px}.feed{grid-template-columns:1fr 1fr;gap:18px 28px;align-items:start}.ans.top,.nudge{grid-column:1/-1}
.ans.top .txt{font-size:30px}html[lang=th] .ans.top .txt{font-size:27px}
.nudge{display:grid;grid-template-columns:1fr 1fr;column-gap:28px;align-items:center;padding:28px 0}.nudge form{grid-column:2;grid-row:1/3}.nudge .compose{margin:0}
.related{padding-top:104px}.tiles{grid-template-columns:repeat(3,1fr);gap:14px}.tile{min-height:280px;padding:22px}.tile.wide{grid-column:span 2;min-height:280px}.tile.wide .tq{font-size:26px}.tq{font-size:19px}html[lang=th] .tq{font-size:18px}
.intro2.solo{grid-template-columns:1fr}.rows{columns:2;column-gap:48px}.rows li{break-inside:avoid}
#ka-bar{display:none}.foot2{padding-bottom:56px}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}`;

const head2 = (title, lang, meta, preload) => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>${meta}<meta name="theme-color" content="#05060a"><link rel="icon" href="/icon-192.png">${preload}<style>${CSS2}</style></head>`;
const preloadHero = (k) => `<link rel="preload" as="image" href="${heroM(k)}" media="(max-width: 759px)"><link rel="preload" as="image" href="${heroD(k)}" media="(min-width: 760px)">`;
const nav2 = (w, lang, altHref, alt, join) => `<header class="nav"><a class="logo" href="${w.brandHref}">${KR_ICON}<span>${lang === 'th' ? 'กริ๊ง!' : 'Kring'}</span></a><nav><a class="lg" href="${esc(altHref)}" hreflang="${alt}" lang="${alt}">${w.other}</a><a class="btn sm navcta j" data-w="header" href="${esc(join)}">${w.join}</a></nav></header>`;
const heroPic = (k, lang) => `<picture><source media="(min-width: 760px)" srcset="${heroD(k)}"><img src="${heroM(k)}" alt="${esc(HERO_ALT[k][lang])}" fetchpriority="high" decoding="async"></picture>`;
const promo2 = (lang, w, href, wtag) => `<div class="promo"><img src="${placeImg('rv4-me-sky')}" alt="" loading="lazy" decoding="async"><div class="promo-in"><div class="pair"><p>${T(lang, PITCH2[lang][0])}</p><p>${T(lang, PITCH2[lang][1])}</p></div><a class="btn j" data-w="${wtag}" href="${esc(href)}">${w.join}</a></div></div>`;
const bar2 = (w, href) => `<div id="ka-bar" role="complementary" aria-label="Kring"><a class="btn j" data-w="banner" href="${esc(href)}">${w.join}</a><button class="x" type="button" aria-label="${w.close}">×</button></div>`;
const priv2 = (w, on) => (on ? `<p class="priv">${esc(w.privacy)} <button type="button" id="ka-noc">${w.privNo}</button> · <a href="/privacy">${w.privLink}</a></p>` : '');
const foot2 = (lang, w) => `<footer class="foot2 wrap" style="flex-wrap:wrap">${KR_ICON.replace('width="30" height="30"', 'width="22" height="22"')}<span>${T(lang, w.tag)}</span><nav class="foot2n" style="flex:1 0 100%;display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;margin-top:8px">${footExtra(lang).replace(/<a href=/g, '<a style="color:inherit" href=')}</nav></footer>`;   // 22 Dec (seo-w1): Blog, About, Google Play

// related / hub tile picture: the question's topic hero (phone crop), unless that topic is already on the page -> a place photo
const HERO_KEYS = ['night', 'river', 'friends', 'outing', 'culture', 'money', 'fireworks', 'lights', 'transport'];
const tileImg = (x, used) => { const k = heroFor(x); if (!used.has(k)) { used.add(k); return heroM(k); } const k2 = HERO_KEYS.find((h) => !used.has(h)); if (k2) { used.add(k2); return heroM(k2); }
  const f = photoFor(x); if (!used.has(f)) { used.add(f); return placeImg(f); }
  const all = ['rv4-me-sky', 'tot-rooftop-bar', 'tot-sukhumvit-night', 'tot-mall-night', 'rama-viii-bridge', 'tot-soi-party', 'tot-bts', 'tot-stay-home', 'tot-memes-all-day', 'thonglor', 'silom-road', 'tot-ari', 'charoen-krung'];
  const g = all.find((p) => !used.has(p)) || f; used.add(g); return placeImg(g); };
const tilesHtml = (arr, lang, w, used, cls) => arr.map((x, i) => { const t = textIn(x, lang); return `<a class="tile${i === 0 ? ' wide' : ''} ${cls}" href="${esc(enc(askPath2(x, lang)))}"><img src="${tileImg(x, used)}" alt="" loading="lazy" decoding="async"><span class="tq"${t.orig ? ` lang="${isTh(t.text) ? 'th' : 'en'}"` : ''}>${T(lang, t.text)}</span><span class="tn">${T(lang, w.n(x.n || 0))}</span></a>`; }).join('');

export function renderQuestion2(d, lang, list, env) {
  const w = W[lang], x = X[lang], alt = lang === 'th' ? 'en' : 'th';
  const q = textIn(d, lang), canon = askUrl2(d, lang), id8 = String(d.id).slice(0, 8).toLowerCase();
  const ans = sortAnswers(d.answers || []).map((a, i) => ({ ...a, v: ansIn(a, lang), ini: a.team ? '' : initials(a.name), who: a.team ? 'Kring Team' : a.name ? `${w.member} ${initials(a.name)}` : w.member, i: i + 1 }));
  const anyTr = ans.some((a) => a.v.tr);
  const top = ans[0] && (ans[0].likes || 0) >= 2 ? ans[0] : null;       // QAPage acceptedAnswer: a real top-liked answer only
  const shownTop = ans[0] && (ans[0].likes || 0) >= 1 ? ans[0] : null;    // visual "Top answer": the most-liked one, if it has any like
  const ref = `ask-${id8}`;
  const clar = clarityOn(env);
  let desc = noEmoji(q.text);
  for (const a of ans.slice(0, 4)) { const t = noEmoji(a.v.text); if (!t) continue; desc += desc === noEmoji(q.text) ? ` ${t}` : ` · ${t}`; if (len(desc) >= 155) break; }
  desc = len(desc) <= 155 ? desc : atSpace(desc, 155);
  const intro = introFor(d, lang, q.text, ans.length);
  if (intro && intro.desc) desc = intro.desc;
  const title = (intro && intro.title) || titleOf(q.text, ans.length, lang);
  const A = (a) => ({ '@type': 'Answer', text: a.v.text, inLanguage: lang, dateCreated: a.at, upvoteCount: a.likes || 0, url: `${canon}#a${a.i}`, author: { '@type': 'Person', name: a.who } });
  const ORG = { '@type': 'Organization', '@id': `${ORIGIN}/#org`, name: 'Kring', alternateName: 'กริ๊ง!', url: `${ORIGIN}/` };
  const ld = { '@context': 'https://schema.org', '@type': 'QAPage', url: canon, inLanguage: lang, name: title, ...(intro ? { description: intro.text } : {}), publisher: ORG,
    breadcrumb: { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Kring', item: `${ORIGIN}${w.brandHref}` },
      { '@type': 'ListItem', position: 2, name: w.ask, item: `${ORIGIN}${lang === 'th' ? '/ask/th/' : '/ask/'}` },
      { '@type': 'ListItem', position: 3, name: cut(q.text, 110), item: canon }] },
    mainEntity: { '@type': 'Question', name: cut(q.text, 300), text: q.text, inLanguage: lang, answerCount: ans.length, dateCreated: d.at, author: { '@type': 'Person', name: w.member },
      ...(top ? { acceptedAnswer: A(top) } : {}), suggestedAnswer: ans.filter((a) => a !== top).map(A) } };
  const og = `${ORIGIN}/og/qq/${id8}${lang === 'th' ? '-th' : ''}.jpg?v=1`;
  const xdef = askUrl2(d, 'th');
  const meta = `<meta name="description" content="${esc(desc)}"><meta name="robots" content="${askNoindex(d) ? 'noindex,follow' : 'index,follow,max-snippet:-1'}"><link rel="canonical" href="${esc(canon)}"><link rel="alternate" type="text/markdown" href="${esc(canon)}.md">
<link rel="alternate" hreflang="${lang}" href="${esc(canon)}"><link rel="alternate" hreflang="${alt}" href="${esc(askUrl2(d, alt))}"><link rel="alternate" hreflang="x-default" href="${esc(xdef)}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Kring"><meta property="og:locale" content="${w.locale}"><meta property="og:title" content="${esc(cut(q.text, 110))}"><meta property="og:description" content="${esc(`${w.n(ans.length)} · ${x.prize}`)}">
<meta property="og:url" content="${esc(canon)}"><meta property="og:image" content="${esc(og)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(cut(q.text, 100))}"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${ldJson(ld)}</script>${lang === 'en' ? LANG_HOP : ''}`;
  const jh = joinHref(ref, d.id);
  // EN page shows no Thai script: a member whose initials are Thai letters shows as "Bangkok local" with a plain orb
  const hideIni = (a) => lang === 'en' && thaiScript(a.ini);
  // public pages show initials only (founder rule): never a member photo, always the blurred blue/pink initial orb
  const av2 = (a, k, sm) => (`<span class="av${sm ? ' sm' : ''} ${ORB[k % 4]}" aria-hidden="true">${esc(a.team ? 'K' : hideIni(a) ? '' : (a.ini || '').replace(/\./g, '').slice(0, sm ? 1 : 2))}</span>`);
  const li = (a, k) => {
    const name = a.team ? a.who : hideIni(a) || !a.ini ? (a.local ? x.local : w.member) : a.ini;
    const badge = a.verified || a.local ? `<span class="badge">${a.verified ? ICON_TICK : ''}${T(lang, a.local && name !== x.local ? x.local : w.ver)}</span>` : '';
    const area = a.area && a.area !== 'Bangkok' ? `<span>${T(lang, areaOf(a.area, lang))}</span>` : '';
    const isTop = a === shownTop;
    return `<li class="ans${isTop ? ' top' : ''}" id="a${a.i}">${av2(a, k)}<div class="body">${isTop ? `<p class="toplabel">${T(lang, w.top)}</p>` : ''}<header><b>${T(lang, name)}</b>${badge}${area}<time datetime="${esc(String(a.at || '').slice(0, 10))}">${T(lang, dstr(a.at, w))}</time></header>`
      + `<p class="txt"${a.v.orig ? ` lang="${isTh(a.v.text) ? 'th' : 'en'}"` : ''} dir="auto">${T(lang, a.v.text)}</p></div>`
      + `<a class="lk j${(a.likes || 0) > 0 ? ' on' : ''}" data-w="like" href="${esc(jh)}" aria-label="${a.likes || 0} ${x.likes}">${ICON_HEART2}<span>${a.likes || 0}</span></a></li>`;
  };
  const box = `<li class="nudge"><p class="nh">${T(lang, x.nudgeH)}</p><p class="np">${T(lang, x.nudgeP)}</p>
<form id="ka-form" novalidate action="/app/" method="get"><input type="hidden" name="ref" value="${esc(ref)}"><input type="hidden" name="join" value="1"><input type="hidden" name="ask" value="${esc(d.id)}">
<div class="compose"><input type="text" maxlength="500" autocomplete="off" enterkeyhint="send" placeholder="${esc(x.ph)}" aria-label="${esc(x.nudgeH)}" data-clarity-mask="True"><button class="send" type="submit" aria-label="${esc(x.send)}">${ICON_SEND}</button></div>
<p class="hint">${T(lang, w.boxBack)}</p><p class="errm">${T(lang, x.err)}</p></form></li>`;
  const FOLD_AT = ans.length <= 12 ? ans.length : 10, BOX_AT = Math.min(5, ans.length);
  const shown = ans.slice(0, FOLD_AT), rest = ans.slice(FOLD_AT);
  const items = shown.map((a, k) => li(a, k) + (k === BOX_AT - 1 ? box : '')).join('\n');
  const restHtml = rest.length ? `<li class="fold"><details class="fold"><summary>${T(lang, w.fold(rest.length))}</summary><ol class="feed">${rest.map((a, k) => li(a, k + FOLD_AT)).join('\n')}</ol></details></li>` : '';
  const used = new Set([heroFor(d), 'rv4-me-sky']);
  const tal = tallyFor(d, lang);
  const tallyHtml = tal ? `<section class="tally wrap" aria-labelledby="tally-h"><h2 id="tally-h">${T(lang, x.tallyH(tal.n))}</h2><div class="picks">${tal.tiles.map((t) => { used.add(t.img); return `<figure class="pick"><img src="${placeImg(t.img)}" alt="" loading="lazy" decoding="async"><figcaption><b class="n">${t.n}</b><span class="pn">${T(lang, t.name)}</span><span class="ps">${T(lang, t.sub)}</span><span class="bar"><i style="width:${Math.round((t.n / tal.n) * 1000) / 10}%"></i></span><span class="pc">${T(lang, x.of(t.n, tal.n))}</span></figcaption></figure>`; }).join('')}</div>${tal.also.length ? `<p class="also">${T(lang, `${x.also} ${tal.also.join(lang === 'th' ? ' ' : ', ')}`)}</p>` : ''}</section>` : '';
  const rel = relatedFor(d, list || [], lang, 5);
  const relHtml = rel.length ? `<section class="related wrap" aria-labelledby="rel-h"><h2 id="rel-h">${T(lang, x.relH)}</h2><div class="tiles">${tilesHtml(rel, lang, w, used, 'rq')}</div>
<p class="more"><a href="${lang === 'th' ? '/ask/th/' : '/ask/'}">${T(lang, w.relAll)}</a><a class="sh" target="_blank" rel="noopener" href="${esc(lineShare(`${w.shareTxt}: ${cut(q.text, 90)}`, `${canon}?ref=share-line`))}">${T(lang, w.share)}</a></p></section>` : '';
  const hk = heroFor(d);
  const stack = ans.slice(0, 6).map((a, k) => av2(a, k, true)).join('');
  const lede = intro ? intro.lede : '';
  const row = intro ? intro.row.map((l) => `<a href="${esc(l.href)}"${l.tel ? '' : ` data-w="${esc(l.w)}"`}>${T(lang, l.text)}</a>`).join('') : '';
  const body = `<body><a class="skip" href="#answers">${x.skip}</a>${nav2(w, lang, enc(askPath2(d, alt)), alt, jh)}
<main><section class="hero">${heroPic(hk, lang)}<div class="wrap hero-in"><a class="crumb" href="${lang === 'th' ? '/ask/th/' : '/ask/'}">${T(lang, w.ask)}</a>
<h1${q.orig && !(intro && intro.h1) ? ` lang="${isTh(q.text) ? 'th' : 'en'}"` : ''}>${T(lang, (intro && intro.h1) || q.text)}</h1>
<div class="who"><span class="stack">${stack}</span><span>${T(lang, x.meta(ans.length))}</span></div></div></section>
<section class="intro2 wrap" aria-label="${lang === 'th' ? 'เกี่ยวกับคำถามนี้' : 'About this question'}"><div>${lede ? `<p class="lede">${T(lang, lede)}</p>` : ''}${row ? `<p class="links">${row}</p>` : ''}<p class="byline">${T(lang, lang === 'th' ? 'เขียนโดยทีมกริ๊ง! คำตอบจากสมาชิกจริง' : 'By the Kring team. Answers from real members.')}</p></div>
${promo2(lang, w, `/app/?join=1&ref=ask-intro-${id8}`, 'intro-join')}</section>
${tallyHtml}
<section class="answers wrap" id="answers" aria-labelledby="ans-h"><h2 id="ans-h">${T(lang, x.ansH)} <span class="count">${ans.length}</span></h2>
<ol class="feed">
${items}
${restHtml}
</ol>${anyTr ? `<p class="note">${T(lang, w.trn)}</p>` : ''}</section>
${relHtml}
<div class="wrap">${priv2(w, !!clar)}</div></main>
${foot2(lang, w)}
${bar2(w, jh)}
${trackScript({ id8, qid: String(d.id), lang, path: askPath2(d, lang), ref, kind: 'q', clarity: clar })}</body></html>`;
  return new Response(head2(title, lang, meta, preloadHero(hk)) + body, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=600', ...SEC } });
}

export function renderHub2(list, lang, env) {
  const w = W[lang], x = X[lang], alt = lang === 'th' ? 'en' : 'th';
  const hubUrl = (l) => `${ORIGIN}${l === 'th' ? '/ask/th/' : '/ask/'}`;
  const clar = clarityOn(env);
  const items = (list || []).map((d) => ({ d, q: textIn(d, lang), n: d.n || 0, path: askPath2(d, lang) }));
  const byNew = [...items].sort((a, b) => String(b.d.at).localeCompare(String(a.d.at)));
  const byMost = [...items].sort((a, b) => b.n - a.n || String(b.d.at).localeCompare(String(a.d.at)));
  const seen = new Set();
  const take = (arr, n) => { const out = []; for (const it of arr) { if (out.length >= n) break; if (seen.has(it.d.id)) continue; seen.add(it.d.id); out.push(it); } return out; };
  const secNew = take(byNew, 5), secMost = take(byMost, 5);
  const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', url: hubUrl(lang), inLanguage: lang, name: w.hubH,
    mainEntity: { '@type': 'ItemList', numberOfItems: items.length, itemListElement: byNew.map((it, i) => ({ '@type': 'ListItem', position: i + 1, url: `${ORIGIN}${enc(it.path)}`, name: cut(it.q.text, 200) })) } };
  const meta = `<meta name="description" content="${esc(cut(w.hubSub, 155))}"><meta name="robots" content="index,follow,max-snippet:-1"><link rel="canonical" href="${esc(hubUrl(lang))}"><link rel="alternate" type="text/markdown" href="${esc(hubUrl(lang))}index.md">
<link rel="alternate" hreflang="${lang}" href="${esc(hubUrl(lang))}"><link rel="alternate" hreflang="${alt}" href="${esc(hubUrl(alt))}"><link rel="alternate" hreflang="x-default" href="${esc(hubUrl('th'))}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Kring"><meta property="og:locale" content="${w.locale}"><meta property="og:title" content="${esc(w.hubH)}"><meta property="og:description" content="${esc(cut(w.hubSub, 155))}">
<meta property="og:url" content="${esc(hubUrl(lang))}"><meta property="og:image" content="${ORIGIN}/assets/home/og${lang === 'th' ? '3-th' : '3-en'}.jpg"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${ldJson(ld)}</script>${lang === 'en' ? LANG_HOP : ''}`;
  const ref = lang === 'th' ? 'ask-th' : 'ask-en';
  const jh = `/app/?ref=${ref}&join=1&cta=page`;
  const used = new Set(['friends', 'rv4-me-sky']);
  const toX = (it) => ({ ...it.d, n: it.n });
  const sec = (id, t, arr) => (arr.length ? `<section class="related wrap" aria-labelledby="${id}"><h2 id="${id}">${T(lang, t)}</h2><div class="tiles">${tilesHtml(arr.map(toX), lang, w, used, 'hq')}</div></section>` : '');
  const allRows = byNew.map((it) => `<li><a class="hq" href="${esc(enc(it.path))}"><b${it.q.orig ? ` lang="${isTh(it.q.text) ? 'th' : 'en'}"` : ''}>${T(lang, it.q.text)}</b><small>${T(lang, w.n(it.n))}</small></a></li>`).join('');
  const body = `<body><a class="skip" href="#all-h">${lang === 'th' ? 'ข้ามไปที่ทุกคำถาม' : 'Skip to all questions'}</a>${nav2(w, lang, lang === 'th' ? '/ask/' : '/ask/th/', alt, jh)}
<main><section class="hero">${heroPic('friends', lang)}<div class="wrap hero-in"><h1>${T(lang, w.hubH)}</h1><p class="sub">${T(lang, x.hubLede)}</p></div></section>
<section class="intro2 solo wrap" aria-label="Kring">${promo2(lang, w, jh, 'intro-join')}</section>
${sec('new-h', w.newest, secNew)}${sec('most-h', w.most, secMost)}
<section class="related wrap" aria-labelledby="all-h"><h2 id="all-h">${T(lang, w.all)} <span class="count">${items.length}</span></h2><ul class="rows">${allRows}</ul></section>
<div class="wrap">${priv2(w, !!clar)}</div></main>
${foot2(lang, w)}
${bar2(w, jh)}
${trackScript({ id8: '', qid: '', lang, path: lang === 'th' ? '/ask/th/' : '/ask/', ref, kind: 'hub', clarity: clar })}</body></html>`;
  return new Response(head2(w.hubT, lang, meta, preloadHero('friends')) + body, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=600', ...SEC } });
}

// avatar bytes for answers whose member allowed it (kr8_ask_public_avatar returns null otherwise): data URI -> image, cached a day
export function avatarResponse(dataUri) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUri || ''));
  if (!m) return new Response('', { status: 404, headers: { 'Cache-Control': 'public, max-age=300' } });
  const bin = atob(m[2]); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Response(u8, { headers: { 'Content-Type': `image/${m[1]}`, 'Cache-Control': 'public, max-age=86400, s-maxage=86400', 'X-Content-Type-Options': 'nosniff' } });
}

// sitemap rows from the single list2 call (no more one request per question, so the 45-question cap is gone)
export function sitemapXml(list) {
  const rows = [];
  const hl = `<xhtml:link rel="alternate" hreflang="th" href="${ORIGIN}/ask/th/"/><xhtml:link rel="alternate" hreflang="en" href="${ORIGIN}/ask/"/><xhtml:link rel="alternate" hreflang="x-default" href="${ORIGIN}/ask/th/"/>`;
  const today = new Date().toISOString().slice(0, 10);
  rows.push(`  <url><loc>${ORIGIN}/ask/th/</loc><lastmod>${today}</lastmod>${hl}</url>`, `  <url><loc>${ORIGIN}/ask/</loc><lastmod>${today}</lastmod>${hl}</url>`);
  for (const d of list) {
    if (askNoindex(d)) continue;   // 22 Dec (seo-w1)
    const en = askUrl2(d, 'en'), th = askUrl2(d, 'th'), mod = esc(String(d.updated || d.at || '').slice(0, 10));
    const links = `<xhtml:link rel="alternate" hreflang="th" href="${esc(th)}"/><xhtml:link rel="alternate" hreflang="en" href="${esc(en)}"/><xhtml:link rel="alternate" hreflang="x-default" href="${esc(th)}"/>`;
    for (const loc of [th, en]) rows.push(`  <url><loc>${esc(loc)}</loc><lastmod>${mod}</lastmod>${links}</url>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${rows.join('\n')}\n</urlset>\n`;
}
