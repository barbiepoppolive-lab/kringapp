// Ask BKK page intro written by Kring (founder request 10 Dec 2026, seo_ask_10dec).
// A short block ABOVE the member answers: target keyword in the H1 and the first sentence, 2-3 in-text links.
//   Thai page    -> Thai women: join free (/app/?join=1), weekly prize rules (/rules/), earn by posting clips (/locals/)
//   English page -> travellers: Treasure deals (/app/?tab=treasure), safety + local help (/safety/), Tourist Police 1155
// Hand-written intros (by question id8) win; every other question gets the topic template below.
// The intro is Kring's own text, so it is NOT marked up as an Answer (Google QAPage rules); it goes into QAPage.description.
// Wording rules: never ลุ้น; never "not a dating app"; prize line = founder's exact words; no member counts; no first names.

// 10 Dec 22:00 (founder, group-post research): prize line and the TikTok comparison get EQUAL weight; ONE main CTA (join free).
const PITCH = {
  th: ['TikTok ให้ยอดวิว กริ๊ง! ให้เพื่อน + รางวัล', 'ชิงรางวัลรายวัน + รายสัปดาห์ สูงสุด ฿1,200'],
  en: ['TikTok gives you views. Kring gives you friends + prizes.', 'Daily + weekly prizes, up to ฿1,200'],
};
const CTA = { th: 'เล่นกริ๊ง! ฟรี', en: 'Join Kring free' };
const L = (href, text, w) => ({ href, text, w });   // w = data-w tag for the click tracker

// ── hand-written pages (the 3 Ask BKK pages Google already sends visitors to; Supabase link_visits, 24 Nov-10 Dec) ──────────
const HAND = {
  fd5fb8d9: {
    en: {
      kw: 'how to say no in Thai politely',
      title: 'How to Say No in Thai Politely: Bangkok Locals Answer',
      desc: 'How do Thais say no without saying no? Bangkok locals share the real phrases, like "khor kit doo gon na", and the signals to notice.',
      h1: 'How do Thais politely say no, without actually saying no?',
      body: [
        'Wondering how to say no in Thai politely? In Bangkok a flat "no" can sound harsh, so most people soften it. The answer you will hear most below is "khor kit doo gon na" (let me think about it first), often followed by a smile and a new topic. Others say "I\'ll pass for now", mention some business they have to take care of, or promise to check again. It comes from kreng jai (เกรงใจ): not wanting to put anyone out. Read the {n} answers from people who live here before your next invitation.',
        'Kring is the Bangkok app where locals and travellers post, answer questions like this and make friends. Before you head out, see the {deals} for rides, eSIMs and activities, our {safety}, and the Tourist Police line {police} (24/7, English).',
      ],
      links: { join: L('/app/?join=1&ref=ask-intro-fd5fb8d9', 'joining is free', 'intro-join'), deals: L('/app/?tab=treasure&ref=ask-intro-fd5fb8d9', 'Treasure deals', 'intro-deals'), safety: L('/safety/', 'Bangkok safety and local-help page', 'intro-safety'), police: L('tel:1155', '1155', 'intro-1155') },
    },
    th: {
      kw: 'ปฏิเสธยังไงไม่ให้เสียความรู้สึก',
      title: 'ปฏิเสธยังไงไม่ให้เสียความรู้สึก คนกรุงเทพฯ ตอบ',
      desc: 'ปฏิเสธยังไงไม่ให้เสียความรู้สึก แบบที่คนไทยทำจริง คำที่ใช้บ่อยสุดคือ "ขอคิดดูก่อนนะ" อ่านคำตอบจากคนกรุงเทพฯ แล้วมาแชร์วิธีของคุณ',
      h1: 'คนไทยปฏิเสธยังไงไม่ให้เสียความรู้สึก โดยไม่ต้องพูดว่า "ไม่"?',
      body: [
        'ปฏิเสธยังไงไม่ให้เสียความรู้สึก คือเรื่องที่เราเจอกันแทบทุกวัน ทั้งเพื่อนชวนเที่ยว หัวหน้าชวนกินข้าว หรือคนคุยชวนไปต่อ คำว่า "ไม่" ตรงๆ อาจฟังแรงไป คำตอบที่เจอบ่อยที่สุดด้านล่างคือ "ขอคิดดูก่อนนะ" แล้วยิ้มหวานๆ เปลี่ยนเรื่อง บางคนบอกว่าติดธุระสำคัญ บางคนขอดูอีกที และมีคนที่ว่าพูดตรงๆ ไปเลยดีกว่าให้อีกฝ่ายรอ อ่าน {n} คำตอบจากคนที่อยู่กรุงเทพฯ จริง แล้วเลือกแบบที่เป็นตัวคุณ',
        'คุณมีประโยคเด็ดของตัวเองใช่ไหม? มาตอบคำถามนี้บนกริ๊ง! แล้วเจอเพื่อนที่คิดคล้ายกัน ดู {rules} หรือ {locals}',
      ],
      links: { join: L('/app/?join=1&ref=ask-intro-fd5fb8d9', 'สมัครกริ๊ง! ฟรี', 'intro-join'), rules: L('/rules/', 'กติการางวัล', 'intro-rules'), locals: L('/locals/', 'ลงคลิปบนกริ๊ง!', 'intro-locals') },
    },
  },
  '41aeef4f': {
    en: {
      kw: 'living in Bangkok on 20,000 baht a month',
      title: 'Living in Bangkok on ฿20,000 a Month? Locals Answer',
      desc: 'Can you live in Bangkok on ฿20,000 a month? Most locals say yes if you plan your money, a few say no way. Real answers from people who live here.',
      h1: 'Living in Bangkok on ฿20,000 a month: can you survive alone?',
      body: [
        'Can you live in Bangkok on 20,000 baht a month? It is one of the most-asked cost-of-living questions about the city, and the people who live here mostly say yes, with a catch. Many answered "survived", but the honest ones add "with no savings" or "only if you manage your money well", and a couple say no way. Rent, the area you live in and how often you eat out decide which side you land on. Read all {n} answers from Bangkok locals before you pick a neighbourhood.',
        'Visiting first? Stretch your baht with {deals} on airport rides, eSIMs and activities, keep our {safety} on your phone, and for scams or emergencies call the Tourist Police on {police} (24/7, English).',
      ],
      links: { join: L('/app/?join=1&ref=ask-intro-41aeef4f', 'Join Kring free', 'intro-join'), deals: L('/app/?tab=treasure&ref=ask-intro-41aeef4f', 'Treasure deals', 'intro-deals'), safety: L('/safety/', 'Bangkok safety and local-help page', 'intro-safety'), police: L('tel:1155', '1155', 'intro-1155') },
    },
    th: {
      kw: 'เงินเดือน 20,000 อยู่กรุงเทพฯ',
      title: 'เงินเดือน 20,000 อยู่กรุงเทพฯ คนเดียวพอไหม? · กริ๊ง!',
      desc: 'เงินเดือน 20,000 อยู่กรุงเทพฯ คนเดียวพอไหม? คนกรุงเทพฯ ส่วนใหญ่บอกว่ารอด ถ้าวางแผนเงินดี แต่บางคนบอกว่าไม่เหลือเก็บ อ่านคำตอบจริงที่นี่',
      h1: 'เงินเดือน 20,000 อยู่กรุงเทพฯ คนเดียว รอดไหม?',
      body: [
        'เงินเดือน 20,000 อยู่กรุงเทพฯ คนเดียว พอไหม? เป็นคำถามค่าครองชีพกรุงเทพฯ ต่อเดือนที่คนเพิ่งย้ายมาทำงานถามกันเยอะมาก คำตอบส่วนใหญ่ด้านล่างบอกว่า "รอด" แต่หลายคนเสริมว่ารอดแบบไม่มีเงินเก็บ หรือรอดได้ถ้าจัดการเงินดี และมีบางคนบอกว่าไม่ไหวแน่นอน ค่าห้อง ย่านที่อยู่ และกินข้าวนอกบ้านบ่อยแค่ไหน คือสิ่งที่ตัดสิน อ่าน {n} คำตอบจากคนที่อยู่กรุงเทพฯ จริง แล้วมาแชร์ตัวเลขของคุณ',
        'อยากมีรายได้เสริมโดยไม่ต้องลงทุน? บนกริ๊ง! แค่โพสต์และตอบคำถามก็ได้ทั้งเพื่อนใหม่และรางวัล ดู {rules} หรือ {locals}',
      ],
      links: { locals: L('/locals/', 'ลงคลิปบนกริ๊ง!', 'intro-locals'), rules: L('/rules/', 'กติการางวัล', 'intro-rules'), join: L('/app/?join=1&ref=ask-intro-41aeef4f', 'สมัครฟรี', 'intro-join') },
    },
  },
  '354e06f3': {
    th: {
      kw: 'ที่เดทกรุงเทพฯ กลางคืน',
      title: 'ที่เดทกรุงเทพฯ กลางคืน ย่านไหนบรรยากาศดีสุด? · กริ๊ง!',
      desc: 'ที่เดทกรุงเทพฯ กลางคืน แบบไม่ต้องเข้าห้าง คนกรุงเทพฯ แนะนำสะพานพุทธ เยาวราช ใต้สะพานพระราม 8 และทรงวาด พร้อมเหตุผลว่าทำไมบรรยากาศดี',
      h1: 'ที่เดทกรุงเทพฯ กลางคืน: ย่านไหนเดินเล่นกับคนพิเศษแล้วบรรยากาศดีที่สุด?',
      body: [
        'หาที่เดทกรุงเทพฯ กลางคืนแบบไม่ต้องเข้าห้างอีกแล้ว? คนกรุงเทพฯ ตอบไว้ชัดมาก ย่านที่ถูกพูดถึงบ่อยที่สุดคือสะพานพุทธที่เห็นวิวแม่น้ำเจ้าพระยากับเรือ เยาวราชที่ได้ฟีลวินเทจกลางเมือง ใต้สะพานพระราม 8 ที่ลมริมน้ำเย็นสบาย และถนนทรงวาดที่หลายคนบอกว่าโรแมนติกสุด ด้านล่างคือ {n} คำตอบพร้อมเหตุผลว่าทำไมเดินแล้วคุยกันไม่เขิน',
        'ยังไม่มีคนพิเศษให้ชวน? บนกริ๊ง! มีคนกรุงเทพฯ ที่ชอบออกไปเดินเล่นตอนกลางคืนเหมือนกัน และอาจเป็นแฝดกริ๊งที่เลือกเหมือนคุณ ดู {rules} หรือ {locals}',
      ],
      links: { join: L('/app/?join=1&ref=ask-intro-354e06f3', 'สมัครฟรีแล้วเจอเพื่อนใหม่', 'intro-join'), rules: L('/rules/', 'กติการางวัล', 'intro-rules'), locals: L('/locals/', 'ลงคลิปบนกริ๊ง!', 'intro-locals') },
    },
    en: {
      kw: 'romantic things to do in Bangkok at night',
      title: 'Romantic Bangkok at Night: Best Areas for a Walk',
      desc: 'Romantic things to do in Bangkok at night: locals pick Saphan Phut, Yaowarat, the Rama VIII Bridge riverside and Song Wat, and say why.',
      h1: 'Romantic Bangkok at night: which area is best for an evening walk with someone special?',
      body: [
        'Looking for romantic things to do in Bangkok at night that are not another mall? People who live here keep naming the same few places: Saphan Phut for views of the Chao Phraya and the cruise boats, Yaowarat for its vintage Chinatown glow, the riverside under the Rama VIII Bridge for the cool breeze, and Song Wat, which one local calls the most romantic street in town. Read the {n} answers below for the why behind each pick.',
        'Planning your evening? See the {deals} for river cruises, rides and activities, save our {safety} for late nights, and the Tourist Police answer 24/7 in English on {police}.',
      ],
      links: { join: L('/app/?join=1&ref=ask-intro-354e06f3', 'Join Kring free', 'intro-join'), deals: L('/app/?tab=treasure&ref=ask-intro-354e06f3', 'Treasure deals', 'intro-deals'), safety: L('/safety/', 'Bangkok safety and local-help page', 'intro-safety'), police: L('tel:1155', '1155', 'intro-1155') },
    },
  },
};

// ── template for every other question: topic picked from the question text, links by page language ───────────────────────
const TOPICS = [
  ['date', /เดท|เดต|คนพิเศษ|คนคุย|แฟน|โสด|อกหัก|นัดแรก|date|dating|crush|single|heartbr|someone special|talking to/i],
  ['earn', /รายได้|หาเงิน|เงินเดือน|ได้เงิน|งานเสริม|ค่าห้อง|ค่าครองชีพ|side income|side hustle|salary|earn|rent|budget|฿\s?\d/i],
  ['safe', /หลอก|โกง|ปลอดภัย|กลางคืนคนเดียว|เดินคนเดียว|สนามบิน|สุวรรณภูมิ|แท็กซี่|ทิป|scam|safe|airport|taxi|tip/i],
  ['out', /ที่เที่ยว|ร้าน|คาเฟ่|ถ่ายรูป|เคาท์ดาวน์|ปีใหม่|คริสต์มาส|กลางคืน|ย่าน|nightlife|rooftop|cafe|café|photo|countdown|new year|christmas|night|area/i],
  ['friends', /.*/],
];
const topicOf = (t) => (TOPICS.find(([, re]) => re.test(t)) || TOPICS[TOPICS.length - 1])[0];

const T_TH = {
  date: 'เรื่องหัวใจในกรุงเทพฯ ถามใครก็ได้คำตอบไม่เหมือนกัน',
  earn: 'เรื่องเงินในกรุงเทพฯ ฟังจากคนที่จ่ายเองทุกเดือนชัดที่สุด',
  safe: 'เรื่องนี้ถามคนที่ใช้ชีวิตในกรุงเทพฯ ทุกวันดีที่สุด',
  out: 'ที่เที่ยวกรุงเทพฯ ที่คนในเมืองไปจริง มักไม่อยู่ในรีวิวทั่วไป',
  friends: 'ชีวิตในกรุงเทพฯ สนุกขึ้นเยอะเมื่อมีเพื่อนที่คิดคล้ายกัน',
};
const T_EN = {
  date: 'Dating and relationships in Bangkok look different from the inside.',
  earn: 'Money in Bangkok is best explained by people who pay the bills here every month.',
  safe: 'This is the kind of thing only people who live in Bangkok every day really know.',
  out: 'The places Bangkok locals actually go are rarely the ones in the guidebooks.',
  friends: 'Bangkok is a lot more fun once you know a few people who live here.',
};

function template(d, lang, qtext, n) {
  const topic = topicOf(`${d.q || ''} ${(d.tr && (d.tr.en || d.tr.th)) || ''}`);
  const id8 = String(d.id || '').slice(0, 8).toLowerCase();
  const q = String(qtext || '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();
  if (lang === 'th') return {
    kw: q, title: null, desc: null, h1: null, lede: T_TH[topic],
    body: [
      `${q} คำถามนี้คนที่อยู่กรุงเทพฯ จริงช่วยกันตอบไว้ ${T_TH[topic]} ด้านล่างคือ {n} คำตอบพร้อมเหตุผล เรียงจากคำตอบที่คนกดหัวใจมากที่สุด อ่านแล้วจะเห็นว่าแต่ละคนคิดต่างกันยังไง และบางคำตอบอาจตรงกับชีวิตคุณมากกว่าที่คิด ถ้ายังไม่เจอคำตอบที่ใช่ ช่องตอบด้านล่างรอคุณอยู่`,
      `บนกริ๊ง! ทุกวันมีคำถามใหม่เรื่องกรุงเทพฯ ให้ตอบ และได้เจอแฝดกริ๊งที่เลือกเหมือนคุณ ดู {rules} หรือ {locals}`,
    ],
    links: { join: L(`/app/?join=1&ref=ask-intro-${id8}`, 'สมัครฟรี', 'intro-join'), rules: L('/rules/', 'กติการางวัล', 'intro-rules'), locals: L('/locals/', 'ลงคลิปบนกริ๊ง!', 'intro-locals') },
  };
  return {
    kw: q, title: null, desc: null, h1: null, lede: T_EN[topic],
    body: [
      `${q} Here is how people who live in Bangkok answer it. ${T_EN[topic]} Below are {n} answers from Kring members in the city, sorted by how many other members liked them, each with the reason behind it. Read a few and you will see the range: what locals agree on, where they disagree, and the small details a visitor would never guess.`,
      `Travelling to Bangkok? See the {deals} for airport rides, eSIMs and activities, save our {safety}, and the Tourist Police answer 24/7 in English on {police}.`,
    ],
    links: { join: L(`/app/?join=1&ref=ask-intro-${id8}`, 'Join Kring free', 'intro-join'), deals: L(`/app/?tab=treasure&ref=ask-intro-${id8}`, 'Treasure deals', 'intro-deals'), safety: L('/safety/', 'Bangkok safety and local-help page', 'intro-safety'), police: L('tel:1155', '1155', 'intro-1155') },
  };
}

const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plain = (p, links, n) => p.replace(/\{n\}/g, String(n)).replace(/\{(\w+)\}/g, (_, k) => (links[k] ? links[k].text : ''));
const html = (p, links, n) => escH(p).replace(/\{n\}/g, String(n)).replace(/\{(\w+)\}/g, (_, k) => { const l = links[k]; if (!l) return '';
  const ext = l.href.startsWith('tel:'); return `<a href="${escH(l.href)}"${ext ? '' : ` class="j" data-w="${escH(l.w)}"`}>${escH(l.text)}</a>`; });

/** Kring's intro for one question page, or null. n = number of visible answers on the page. */
export function introFor(d, lang, qtext, n) {
  const id8 = String(d && d.id || '').slice(0, 8).toLowerCase();
  const hand = HAND[id8] && HAND[id8][lang];
  const it = hand || template(d || {}, lang, qtext, n);
  const HAND_LEDE = {
    '354e06f3': { en: 'Looking for romantic things to do in Bangkok at night that are not another mall? Locals name the same few places.', th: 'หาที่เดทกรุงเทพฯ กลางคืนแบบไม่ต้องเข้าห้างอีกแล้ว? คนกรุงเทพฯ ตอบไว้ชัดมาก' },
    '41aeef4f': { en: 'Can you live in Bangkok on 20,000 baht a month? The people who live here mostly say yes, with a catch.', th: 'เงินเดือน 20,000 อยู่กรุงเทพฯ คนเดียว พอไหม? คนส่วนใหญ่ตอบว่ารอด แต่มีเงื่อนไข' },
    'fd5fb8d9': { en: 'Wondering how to say no in Thai politely? In Bangkok a flat "no" can sound harsh, so most people soften it.', th: 'ปฏิเสธยังไงไม่ให้เสียความรู้สึก คือเรื่องที่เราเจอกันแทบทุกวัน' },
  };
  const by = lang === 'th' ? 'เขียนโดยทีมกริ๊ง! ในกรุงเทพฯ · คำตอบด้านล่างมาจากสมาชิกจริง' : 'Written by the Kring team in Bangkok · the answers below are from real members';
  const join = (it.links.join && it.links.join.href) || `/app/?join=1&ref=ask-intro-${id8}`;
  const [p1, more] = it.body;
  const text = [plain(p1, it.links, n), PITCH[lang].join(' · '), plain(more, it.links, n)].join('\n\n');
  // 10 Dec redesign: the page shows a short lede (about 3 phone lines) + one row of the intro's links; the full intro stays in
  // QAPage.description (text). The first sentence that just repeats the question (template intros) is skipped.
  const p1t = plain(p1, it.links, n);
  const qn = String(qtext || '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim();
  const body1 = qn && p1t.startsWith(qn) ? p1t.slice(qn.length).trim() : p1t;
  const parts = lang === 'th' ? body1.split(/\s+/) : body1.split(/(?<=[.?!])\s+/);
  const LIM = lang === 'th' ? 96 : 132;
  let lede = '';
  for (const s0 of parts) { const s = s0.trim(); if (!s) continue; const nx = lede ? `${lede} ${s}` : s; if ([...nx].length > LIM && lede) break; lede = nx; if ([...lede].length >= (lang === 'th' ? 58 : LIM * 0.7)) break; }
  if (it.lede) lede = it.lede;
  if (HAND_LEDE[id8] && HAND_LEDE[id8][lang]) lede = HAND_LEDE[id8][lang];
  if (!lede) lede = parts[0] || p1t;
  const SHORT = { safety: lang === 'th' ? 'ความปลอดภัย' : 'Safety help', police: lang === 'th' ? 'ตำรวจท่องเที่ยว 1155' : 'Tourist Police 1155' };
  const row = Object.entries(it.links).filter(([k]) => k !== 'join').map(([k, l]) => ({ href: l.href, w: l.w, text: SHORT[k] || l.text, tel: l.href.startsWith('tel:') }));
  return {
    lede, row,
    hand: !!hand, kw: it.kw, title: it.title, desc: it.desc, h1: it.h1, text,
    html: `<section class="intro" aria-label="${lang === 'th' ? 'เกี่ยวกับคำถามนี้' : 'About this question'}"><p>${html(p1, it.links, n)}</p>`
      + `<div class="pitch"><b>${escH(PITCH[lang][0])}</b><b>${escH(PITCH[lang][1])}</b></div>`
      + `<a class="btn j" data-w="intro-join" href="${escH(join)}">${escH(CTA[lang])}</a>`
      + `<p class="more">${html(more, it.links, n)}</p><p class="by">${escH(by)}</p></section>`,
  };
}

export const INTRO_CSS = `.intro{display:flex;flex-direction:column;gap:10px;padding:2px 2px 4px}.intro p{margin:0;color:rgba(255,255,255,.84);font-size:.98rem;line-height:1.62}html[lang=th] .intro p{line-height:1.75}
.intro a{color:#fff;font-weight:800;text-decoration:underline;text-decoration-color:var(--pk);text-decoration-thickness:2px;text-underline-offset:3px}.intro .by{color:rgba(255,255,255,.5);font-size:.76rem}
.intro .pitch{display:grid;grid-template-columns:1fr 1fr;gap:8px}.intro .pitch b{display:flex;align-items:center;padding:12px 12px;border-radius:16px;font-size:.92rem;line-height:1.35;font-weight:800;background:linear-gradient(135deg,rgba(91,108,255,.28),rgba(255,79,163,.22))}
.intro a.btn{text-decoration:none;color:#fff}.intro .more{font-size:.86rem;color:rgba(255,255,255,.66)}.intro .more a{font-weight:700;text-decoration-thickness:1px}`;
