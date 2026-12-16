/**
 * Places sign-up, founder-approved design 28 Nov (R5 landing + R4 form): kringapp.com/app/#apply (also #venue-onboard,
 * #venue-consent, ?biz=, ?claim=, and "List your place free" on kringapp.com/partners/).
 *  · 7 full-bleed photo story pages, one short line each, progress bars, pink "List my place free" pinned, the app's tab bar
 *  · Step 1: place name, type (Café / Dessert / Bar / Restaurant / Hostel-guesthouse), Google Maps link, LINE ID
 *  · Step 2: "No treat for now" (valid on its own) or "Add a treat" (photo, words, condition, most per day 10/20/30/50)
 * One language per screen (Thai or English, by the app language). Writes kr6_venue_applications via kr8_apply_venue4 (m253),
 * which the admin "New venues" queue reviews and approves. No account needed; the server rate-limits per IP.
 */
import qrcode from 'qrcode-generator';
import { v5Client } from '../v8/v5Live';
import '../v8/fonts-v8.css';
import './apply.css';

type Lang = 'th' | 'en';
type Kind = 'cafe' | 'dessert' | 'bar' | 'restaurant' | 'stay';

export function applyLang(search = location.search): Lang {
  try {
    const asked = new URLSearchParams(search).get('lang')?.toLowerCase();
    if (asked === 'th' || asked === 'en') return asked;
    const saved = localStorage.getItem('kr8_lang');
    if (saved) return saved === 'th' ? 'th' : 'en';
  } catch { /* private mode */ }
  const nav = ((typeof navigator !== 'undefined' && (navigator.languages?.[0] || navigator.language)) || '').slice(0, 2).toLowerCase();
  return nav === 'th' ? 'th' : 'en';
}

const COPY = {
  th: {
    brand: 'กริ๊ง!', forp: 'สำหรับร้าน', cta: 'ลงร้านฟรี', back: 'ย้อนกลับ',
    tabs: { feed: 'ฟีด', people: 'ผู้คน', deals: 'ดีล', me: 'ฉัน' },
    ask: 'ถาม BKK',
    s1: 'ร้านของคุณ', s1s: '4 ช่อง ไม่ถึง 1 นาที', name: 'ชื่อร้าน', namePh: 'บ้านริมน้ำ คาเฟ่', type: 'ประเภทร้าน',
    maps: 'ลิงก์ Google Maps', mapsPh: 'วางลิงก์ร้านจาก Google Maps', line: 'LINE ID ร้าน', linePh: '@baanrimnam', lineH: 'กริ๊ง! ทักกลับทาง LINE นี้',
    next: 'ถัดไป', pickType: 'เลือกประเภท...', pasteMaps: 'วางลิงก์ Maps...', mapsOk: 'กรุงเทพฯ',
    s2: 'ของแถมสมาชิก', s2s: 'ไม่บังคับ เลือกทีหลังได้', no: 'ยังไม่มีของแถม', noS: 'ลงร้านอย่างเดียวก่อน', yes: 'เพิ่มของแถม', yesS: 'คนแวะร้านมากขึ้น',
    tw: 'ท็อปปิ้งฟรี 1 อย่าง', tc: 'เมื่อซื้อครบ ฿150', lim: 'ต่อวันไม่เกิน', photo: 'รูปของแถม',
    terms: ['การลงร้านถือว่ายอมรับ', 'ข้อตกลงพาร์ทเนอร์', 'ของกริ๊ง!'],
    nudge: 'เพิ่มของแถมทีหลังได้ทุกเมื่อ ร้านที่มีของแถมมีคนแวะมากกว่า', pause: 'พักร้านได้ทุกเมื่อ แจ้งล่วงหน้า 2 วัน', submit: 'ลงร้านฟรี', sending: 'กำลังส่ง…',
    doneH: 'ได้รับร้านของคุณแล้ว', doneS: 'กริ๊ง! จะทักกลับทาง LINE ภายใน 24 ชั่วโมง', doneQr: 'พร้อมส่งสติ๊กเกอร์ QR ของร้านให้คุณ', doneBtn: 'กลับไปที่กริ๊ง!',
    kinds: { cafe: 'คาเฟ่', dessert: 'ของหวาน', bar: 'บาร์', restaurant: 'ร้านอาหาร', stay: 'โฮสเทล / เกสต์เฮาส์' },
    story: [
      ['ลงร้านฟรี ฿0', 'ไม่หัก GP เงินเข้า POS ร้านคุณ'],
      ['นักท่องเที่ยวและคนไทย\nเห็นร้านคุณ', 'ในแอปกริ๊ง! ทุกวัน'],
      ['สมาชิกถ่ายรีล\nที่ร้านคุณ', 'แชร์ไป IG และ TikTok'],
      ['ทุกคลิปอยู่บน\nหน้าร้านคุณตลอด', 'คลิปเด่นขึ้นช่องของกริ๊ง!'],
      ['ไม่ต้องอบรม\nไม่ต้องมีเครื่อง', 'พนักงานแค่ดูพาสสมาชิก'],
      ['สมาชิกแนะนำร้านคุณ', 'เวลามีคนถามหาร้านดีๆ'],
      ['สติ๊กเกอร์ QR ฟรี\nไม่มีสัญญา', 'พักได้ทุกเมื่อ แจ้ง 2 วัน'],
    ],
    err: {
      name: 'ใส่ชื่อร้าน', kind: 'เลือกประเภทร้าน', maps: 'วางลิงก์ Google Maps ของร้าน (maps.app.goo.gl/…)', line: 'ใส่ LINE ID (ตัวอักษรอังกฤษหรือตัวเลข)',
      treat: 'บอกของแถมสั้นๆ (3–140 ตัวอักษร)', tphoto: 'ใส่รูปของแถมจริงของร้าน', KR8_DEAL_WORDS: 'เขียนของแถมเป็นบาทหรือของฟรี ไม่ใช้เปอร์เซ็นต์ ลิงก์ หรือเบอร์โทร',
      ALREADY_APPLIED: 'ร้านนี้ลงไว้แล้ว กริ๊ง! จะทักกลับทาง LINE', RATE_LIMIT: 'ส่งหลายครั้งเกินไปวันนี้ ลองพรุ่งนี้ หรือทัก LINE @194hsqbc',
      BAD_PHOTO: 'รูปนี้ใช้ไม่ได้ ลองรูปอื่น', NETWORK: 'เชื่อมต่อไม่ได้ ลองอีกครั้ง',
    },
  },
  en: {
    brand: 'Kring', forp: 'For places', cta: 'List my place free', back: 'Back',
    tabs: { feed: 'Feed', people: 'People', deals: 'Deals', me: 'Me' },
    ask: 'Ask BKK',
    s1: 'Your place', s1s: '4 fields, under a minute', name: 'Place name', namePh: 'Baan Rim Nam Café', type: 'Type',
    maps: 'Google Maps link', mapsPh: 'Paste your Google Maps link', line: 'Your LINE ID', linePh: '@baanrimnam', lineH: 'Kring replies to you on this LINE',
    next: 'Next', pickType: 'Pick a type...', pasteMaps: 'Paste Maps link...', mapsOk: 'Bangkok',
    s2: 'Member treat', s2s: 'Optional. Decide later if you like', no: 'No treat for now', noS: 'Just list my place', yes: 'Add a treat', yesS: 'Brings more visits',
    tw: 'One free topping', tc: 'With any ฿150 order', lim: 'Most per day', photo: 'Treat photo',
    terms: ['By listing, you agree to Kring’s ', 'partner terms', ''],
    nudge: 'Add a treat any time. Places with a treat get more visits.', pause: 'Pause any time with 2 days’ notice', submit: 'List my place free', sending: 'Sending…',
    doneH: 'Your place is in', doneS: 'Kring will message you on LINE within 24 hours', doneQr: 'with your free QR sticker', doneBtn: 'Back to Kring',
    kinds: { cafe: 'Café', dessert: 'Dessert', bar: 'Bar', restaurant: 'Restaurant', stay: 'Hostel / guesthouse' },
    story: [
      ['List free. ฿0.', 'No GP. Your own POS.'],
      ['Travellers and Thais\nfind your place', 'Every day on Kring'],
      ['Members film Reels\nat your place', 'Shared to IG and TikTok'],
      ['Every clip stays\non your page', 'Best ones go on Kring’s channels'],
      ['No training.\nNo hardware.', 'Staff just check the pass'],
      ['Members\nrecommend you', 'When people ask for good spots'],
      ['Free QR sticker.\nNo contract.', 'Pause any time, 2 days’ notice'],
    ],
    err: {
      name: 'Add the place name', kind: 'Pick a type', maps: 'Paste your Google Maps link (maps.app.goo.gl/…)', line: 'Add a LINE ID (letters or numbers)',
      treat: 'Describe the treat in a few words (3–140 characters)', tphoto: 'Add a photo of your real treat', KR8_DEAL_WORDS: 'Write the treat in baht or a free item: no percent, links or phone numbers',
      ALREADY_APPLIED: 'This place is already listed. Kring will message you on LINE', RATE_LIMIT: 'Too many tries today. Try tomorrow or message LINE @194hsqbc',
      BAD_PHOTO: 'This photo cannot be used. Try another', NETWORK: 'Could not connect. Try again',
    },
  },
} as const;

const KINDS: [Kind, string][] = [['cafe', '☕'], ['dessert', '🍨'], ['bar', '🌙'], ['restaurant', '🍽️'], ['stay', '🛏️']];
/** Story pages: photo, focus point, extra (platform chips · Ask BKK pill · QR sticker). Page 6 uses a Kring skyline photo (28 Nov). */
const PAGES: [string, string, '' | 'plat' | 'ask' | 'qr'][] = [
  ['cafe', '38% 50%', ''], ['river', '22% 50%', ''], ['neon', '72% 50%', ''], ['rooftop', '50% 40%', 'plat'],
  ['courtyard', '56% 50%', ''], ['skyline', '50% 50%', 'ask'], ['fireworks', '42% 50%', 'qr'],
];
const STORY_MS = 5200;
export const MAPS_RE = /^https:\/\/(maps\.app\.goo\.gl\/|goo\.gl\/maps\/|maps\.google\.[a-z.]+\/|www\.google\.[a-z.]+\/maps)/i;
export const LINE_RE = /^@?[a-z0-9._-]{3,30}$/i;
export const DEAL_BAD_RE = /[%％٪]|https?:\/\/|www\.|line\.me|\+?\d[\d\s-]{8,}\d/i;

const I = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0113 0c0 4.9-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>',
  line: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.5c5 0 9 3.2 9 7.2 0 4.2-4.7 7.5-9.9 9 .4-.9.6-1.7.4-2.3C6.6 17 3 14.4 3 10.7c0-4 4-7.2 9-7.2z"/></svg>',
  cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13.2" r="3.6"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M9.5 7v10M14.5 7v10"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
};
/** The app's tab icons (KDock, inactive look). */
const TAB_IC: Record<string, string> = {
  feed: '<rect x="3.75" y="3.25" width="16.5" height="17.5" rx="5.25"/><path d="M10.1 8.75v6.5c0 .62.68.99 1.2.66l4.9-3.25a.8.8 0 0 0 0-1.32l-4.9-3.25c-.52-.33-1.2.04-1.2.66Z"/>',
  people: '<path d="M15.4 4.6a3.4 3.4 0 0 1 0 6.6M17.9 14.2c1.9.6 3.1 2.2 3.4 4.4.1.6-.3 1.1-.9 1.1h-1.2"/><circle cx="9.25" cy="8.1" r="3.6"/><path d="M2.85 18.9c.6-3.2 3.2-5.3 6.4-5.3s5.8 2.1 6.4 5.3c.1.5-.3.95-.85.95H3.7c-.55 0-.95-.45-.85-.95Z"/>',
  deals: '<path d="M2.5 8.25a3.25 3.25 0 0 1 3.25-3.25h12.5a3.25 3.25 0 0 1 3.25 3.25v1.3a2.45 2.45 0 0 0 0 4.9v1.3a3.25 3.25 0 0 1-3.25 3.25H5.75a3.25 3.25 0 0 1-3.25-3.25v-1.3a2.45 2.45 0 0 0 0-4.9Z"/><path d="M12 8.4l1.06 2.15 2.37.34-1.72 1.67.41 2.36L12 13.8l-2.12 1.12.41-2.36-1.72-1.67 2.37-.34Z" fill="currentColor"/>',
  me: '<circle cx="12" cy="12" r="9.25"/><circle cx="12" cy="9.9" r="3.15"/><path d="M6.6 18.25c1.25-2.05 3.15-3.2 5.4-3.2s4.15 1.15 5.4 3.2"/>',
};
const RINGS = '<svg class="ap-rings" viewBox="0 0 1024 1024" aria-hidden="true"><circle cx="392" cy="512" r="225" fill="none" stroke="#3440E0" stroke-width="64"/><circle cx="632" cy="512" r="225" fill="none" stroke="#FF4FA3" stroke-width="64"/><path d="M512 321a225 225 0 0 1 0 382" fill="none" stroke="#3440E0" stroke-width="64"/></svg>';

type Kid = Node | string | null | false | undefined;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string | boolean | undefined> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') n.className = String(v); else if (k === 'html') n.innerHTML = String(v); else n.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids) if (k) n.append(k);
  return n;
}
const svg = (s: string, cls = 'ic') => h('span', { class: cls, 'aria-hidden': 'true', html: s });
const lines = (s: string) => { const f = document.createDocumentFragment(); s.split('\n').forEach((p, i) => { if (i) f.append(h('br')); f.append(p); }); return f; };

function base(): string {
  return ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.BASE_URL || '/').replace(/\/?$/, '/');
}
function refCode(): string {
  const q = new URLSearchParams(location.search);
  const raw = q.get('ref') || q.get('biz') || (() => { try { return localStorage.getItem('kr8_ref'); } catch { return null; } })() || '';
  return /^[A-Za-z0-9_-]{3,40}$/.test(raw) ? raw.toLowerCase() : '';
}
async function toJpegB64(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  for (const [side, q] of [[1280, 0.8], [1024, 0.72], [800, 0.66], [640, 0.6]] as const) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', q);
    const b64 = url.slice(url.indexOf(',') + 1);
    if (b64.length * 0.75 <= 280_000) return b64;
  }
  throw new Error('BAD_PHOTO');
}
function qrSvg(text: string): string {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg viewBox="-1 -1 ${n + 2} ${n + 2}" shape-rendering="crispEdges"><rect x="-1" y="-1" width="${n + 2}" height="${n + 2}" fill="#fff"/><path d="${d}" fill="#0b0a12"/></svg>`;
}
const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

export function mountApply(root: HTMLElement) {
  const L = applyLang();
  const t = COPY[L];
  document.documentElement.lang = L;
  document.title = L === 'th' ? 'ลงร้านฟรีกับกริ๊ง!' : 'List your place free · Kring';
  const ref = refCode();
  const shell = h('main', { class: `ap ap-${L}${L === 'th' ? ' ap-th' : ''}`, id: 'apply' });
  root.replaceChildren(shell);

  // form state survives going back and forth
  const f = { name: '', kind: '' as Kind | '', maps: '', line: '', treat: false, words: '', cond: '', daily: 20, photo: '' };

  const tabBar = () => h('nav', { class: 'ap-tabs', 'aria-label': 'Kring' }, ...(['feed', 'people', 'deals', 'me'] as const).map((k) => {
    const b = h('a', { href: `${base()}?tab=${k}`, class: k === 'me' ? 'on' : '', 'data-tab': k },
      h('span', { class: 'pl', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${TAB_IC[k]}</svg>` }),
      h('span', { class: 'lb' }, t.tabs[k]));
    return b;
  }));
  const topbar = (onBack: () => void) => {
    const b = h('button', { type: 'button', class: 'ap-fab', 'aria-label': t.back, id: 'apBack', html: I.back });
    b.onclick = onBack;
    return h('div', { class: 'ap-top' }, b, h('span', { class: 'ap-pill', html: `${RINGS}<b>${t.brand}</b><span>${t.forp}</span>` }));
  };
  const leave = () => { if (history.length > 1 && document.referrer && new URL(document.referrer).origin === location.origin) history.back(); else location.href = base(); };

  // ─────────────── landing: 7 photo story pages ───────────────
  let timer = 0;
  const stopTimer = () => { if (timer) { clearTimeout(timer); timer = 0; } };
  function story(start = 0) {
    stopTimer();
    let i = start;
    const imgs = PAGES.map(([img, pos], k) => h('img', { src: `${base()}media/forplaces/${img}.webp`, alt: '', style: `object-position:${pos}`, class: k === i ? 'on' : '', decoding: 'async', ...(k > 1 ? { loading: 'lazy' } : {}) }));
    const bars = PAGES.map(() => h('i', {}, h('b')));
    const copy = h('div', { class: 'ap-copy', 'aria-live': 'polite' });
    const sticker = h('div', { class: 'ap-sticker', 'aria-hidden': 'true', html: `${qrSvg('https://kringapp.com/app/')}<div class="lg">${RINGS}${t.brand}</div>` });
    const cta = h('button', { type: 'button', class: 'ap-cta', id: 'apStart' }, t.cta);
    cta.onclick = () => { stopTimer(); step1(); };
    const tap = h('div', { class: 'ap-tap' });
    const scr = h('section', { class: 'ap-screen ap-story', id: 'apStory' },
      h('div', { class: 'ap-ph' }, ...imgs), h('div', { class: 'ap-scrim' }), h('div', { class: 'ap-bars' }, ...bars), tap,
      topbar(leave), sticker, copy, h('div', { class: 'ap-bot' }, cta), tabBar());
    const show = (k: number) => {
      i = Math.max(0, Math.min(PAGES.length - 1, k));
      imgs.forEach((im, n) => im.classList.toggle('on', n === i));
      bars.forEach((b, n) => { b.className = n < i ? 'done' : n === i ? 'now' : ''; });
      const [head, sub] = t.story[i];
      const extra = PAGES[i][2];
      copy.replaceChildren(...[h('h1', {}, lines(head)), h('p', { class: 'sub' }, sub),
        extra === 'plat' ? h('div', { class: 'ap-plats' }, h('span', {}, 'IG'), h('span', {}, 'TikTok'), h('span', {}, 'Lemon8')) : null,
        extra === 'ask' ? h('span', { class: 'ap-askpill' }, t.ask) : null].filter((x): x is HTMLElement => !!x));
      sticker.classList.toggle('on', extra === 'qr');
      scr.dataset.page = String(i + 1);
      stopTimer();
      if (!reduced() && i < PAGES.length - 1) {
        // restart the bar fill animation for this page
        const b = bars[i].firstElementChild as HTMLElement; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
        timer = window.setTimeout(() => show(i + 1), STORY_MS);
      }
    };
    // tap left third = back, elsewhere = next; swipe left/right too
    let x0 = 0, y0 = 0, t0 = 0;
    tap.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); });
    tap.addEventListener('pointerup', (e) => {
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { show(dx < 0 ? i + 1 : i - 1); return; }
      if (Date.now() - t0 > 600) { show(i); return; }   // a long press just restarts the page
      const r = tap.getBoundingClientRect();
      show(e.clientX - r.left < r.width / 3 ? i - 1 : i + 1);
    });
    shell.replaceChildren(scr);
    show(i);
  }

  // ─────────────── step 1: the place ───────────────
  const kindLabel = (k: Kind | '') => (k ? t.kinds[k] : t.pickType);
  const emoji = (k: Kind | '') => KINDS.find((x) => x[0] === k)?.[1] || '📍';
  function preview(step: 1 | 2) {
    const th = f.photo ? h('span', { class: 'th', style: `background-image:url('data:image/jpeg;base64,${f.photo}')` }) : h('span', { class: 'th em' }, emoji(f.kind));
    const sub = h('small', {}, kindLabel(f.kind), ' · ', f.maps && MAPS_RE.test(f.maps) ? t.mapsOk : h('em', {}, t.pasteMaps));
    return h('div', { class: 'ap-prev', id: `apPrev${step}` }, th, h('div', {}, h('b', {}, f.name.trim() || t.namePh), sub));
  }
  const prog = (n: 1 | 2) => h('div', { class: 'ap-prog' }, h('i', { class: 'on' }), h('i', { class: n === 2 ? 'on' : '' }));
  const errBox = (id: string) => h('p', { class: 'ap-err', id, role: 'alert' });

  function step1() {
    stopTimer();
    const name = h('input', { id: 'apName', maxlength: '120', autocomplete: 'organization', placeholder: t.namePh, value: f.name, enterkeyhint: 'next' });
    const chips = h('div', { class: 'ap-chips', id: 'apKinds', role: 'radiogroup', 'aria-label': t.type });
    for (const [k, em] of KINDS) {
      const b = h('button', { type: 'button', class: 'ap-chip', 'data-kind': k, role: 'radio', 'aria-checked': String(f.kind === k) }, `${em} ${t.kinds[k]}`);
      b.onclick = () => { f.kind = k; chips.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(x === b))); setE('eKind', ''); paint(); };
      chips.append(b);
    }
    const maps = h('input', { id: 'apMaps', type: 'url', inputmode: 'url', placeholder: t.mapsPh, value: f.maps, autocomplete: 'off', autocapitalize: 'none', enterkeyhint: 'next' });
    const line = h('input', { id: 'apLine', placeholder: t.linePh, value: f.line, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'done' });
    const prevSlot = h('div', {});
    const paint = () => prevSlot.replaceChildren(preview(1));
    name.oninput = () => { f.name = name.value; setE('eName', ''); paint(); };
    maps.oninput = () => { f.maps = maps.value.trim(); setE('eMaps', ''); paint(); };
    line.oninput = () => { f.line = line.value.trim(); setE('eLine', ''); };
    const errs = { eName: errBox('eName'), eKind: errBox('eKind'), eMaps: errBox('eMaps'), eLine: errBox('eLine') };
    const setE = (k: keyof typeof errs, m: string) => { errs[k].textContent = m; errs[k].previousElementSibling?.classList.toggle('bad', !!m); };
    const next = h('button', { type: 'button', class: 'ap-cta', id: 'apNext' }, t.next);
    next.onclick = () => {
      const ok = [
        ['eName', f.name.trim().length >= 2, t.err.name, name],
        ['eKind', !!f.kind, t.err.kind, chips],
        ['eMaps', MAPS_RE.test(f.maps), t.err.maps, maps],
        ['eLine', LINE_RE.test(f.line), t.err.line, line],
      ] as const;
      let first: HTMLElement | null = null;
      for (const [k, good, msg, node] of ok) { setE(k, good ? '' : msg); if (!good && !first) first = node; }
      if (first) { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (first instanceof HTMLInputElement) first.focus({ preventScroll: true }); return; }
      step2();
    };
    const field = (label: string, input: HTMLElement, e: HTMLElement, icon?: string, hint?: string) =>
      h('div', { class: 'ap-f' }, h('label', {}, label), icon ? h('div', { class: 'ap-in' }, svg(icon), input) : h('div', { class: 'ap-in' }, input), e, hint ? h('p', { class: 'ap-hint' }, hint) : null);
    paint();
    shell.replaceChildren(h('section', { class: 'ap-screen ap-form', id: 'apStep1' },
      h('div', { class: 'ap-glow' }), h('div', { class: 'ap-head' }, topbar(() => story(PAGES.length - 1)), prog(1)),
      h('div', { class: 'ap-scroll' }, prevSlot,
        h('div', { class: 'ap-sh' }, h('div', { class: 'n' }, '1 / 2'), h('h2', {}, t.s1), h('p', {}, t.s1s)),
        field(t.name, name, errs.eName),
        h('div', { class: 'ap-f' }, h('label', {}, t.type), chips, errs.eKind),
        field(t.maps, maps, errs.eMaps, I.pin),
        field(t.line, line, errs.eLine, I.line, t.lineH)),
      h('div', { class: 'ap-bot2' }, next)));
    window.scrollTo(0, 0);
  }

  // ─────────────── step 2: optional treat ───────────────
  function step2() {
    const words = h('input', { id: 'apTreat', maxlength: '90', placeholder: t.tw, value: f.words });
    const cond = h('input', { id: 'apCond', maxlength: '48', placeholder: t.tc, value: f.cond });
    const file = h('input', { id: 'apTreatPhoto', type: 'file', accept: 'image/*', hidden: true });
    const ph = h('button', { type: 'button', class: 'ap-tph', id: 'apAddTreatPhoto', 'aria-label': t.photo });
    const drawPh = () => { ph.replaceChildren(f.photo ? '' : svg(I.cam)); ph.style.backgroundImage = f.photo ? `url('data:image/jpeg;base64,${f.photo}')` : ''; ph.classList.toggle('has', !!f.photo); };
    drawPh();
    const daily = h('div', { class: 'ap-daily', id: 'apDaily', role: 'radiogroup', 'aria-label': t.lim });
    for (const n of [10, 20, 30, 50]) {
      const b = h('button', { type: 'button', 'data-daily': String(n), role: 'radio', 'aria-checked': String(f.daily === n) }, String(n));
      b.onclick = () => { pick(true); f.daily = n; daily.querySelectorAll('button').forEach((x) => x.setAttribute('aria-checked', String(x === b))); };
      daily.append(b);
    }
    const eTreat = errBox('eTreat');
    const top = errBox('eTop');
    const panel = h('div', { class: 'ap-treat', id: 'apTreatPanel' },
      h('div', { class: 'row1' }, ph, h('div', { class: 'c' }, h('div', { class: 'ap-in sm' }, words), h('div', { class: 'ap-in sm' }, cond))),
      h('div', { class: 'row2' }, h('span', {}, t.lim), daily), eTreat);
    const optNo = h('button', { type: 'button', class: 'ap-opt', id: 'apNoTreat', role: 'radio' }, h('span', { class: 'em' }, '🙌'), h('span', {}, h('b', {}, t.no), h('small', {}, t.noS)));
    const optYes = h('button', { type: 'button', class: 'ap-opt', id: 'apAddTreat', role: 'radio' }, h('span', { class: 'em' }, '✨'), h('span', {}, h('b', {}, t.yes), h('small', {}, t.yesS)));
    const prevSlot = h('div', {}, preview(2));
    const pick = (yes: boolean) => {
      f.treat = yes;
      optNo.setAttribute('aria-checked', String(!yes)); optYes.setAttribute('aria-checked', String(yes));
      panel.classList.toggle('on', yes);
      if (!yes) eTreat.textContent = '';
    };
    pick(f.treat);
    optNo.onclick = () => pick(false);
    optYes.onclick = () => { pick(true); if (!f.words) words.focus(); };
    panel.addEventListener('focusin', () => pick(true));
    words.oninput = () => { f.words = words.value; };
    cond.oninput = () => { f.cond = cond.value; };
    ph.onclick = () => { pick(true); file.click(); };
    file.onchange = async () => {
      const x = file.files?.[0];
      file.value = '';
      if (!x) return;
      try { f.photo = await toJpegB64(x); eTreat.textContent = ''; } catch { eTreat.textContent = t.err.BAD_PHOTO; }
      drawPh(); prevSlot.replaceChildren(preview(2));
    };
    const send = h('button', { type: 'button', class: 'ap-cta', id: 'apSend' }, t.submit);
    send.onclick = async () => {
      top.textContent = ''; eTreat.textContent = '';
      const tw = f.words.trim(), tc = f.cond.trim();
      if (f.treat) {
        const full = tw + (tc ? ` · ${tc}` : '');
        if (tw.length < 3 || full.length > 140) { eTreat.textContent = t.err.treat; words.focus(); return; }
        if (DEAL_BAD_RE.test(full)) { eTreat.textContent = t.err.KR8_DEAL_WORDS; return; }
        if (!f.photo) { eTreat.textContent = t.err.tphoto; return; }
      }
      send.disabled = true; send.textContent = t.sending;
      try {
        const c = await v5Client();
        const { error } = await c.rpc('kr8_apply_venue4', {
          p_name: f.name.trim(), p_kind: f.kind, p_maps_url: f.maps.trim(), p_line_id: f.line.trim(),
          p_treat: f.treat ? tw : null, p_treat_cond: f.treat && tc ? tc : null, p_daily: f.treat ? f.daily : null,
          p_treat_photo_b64: f.treat ? f.photo : null, p_ref: ref || null, p_lang: L,
        });
        if (error) throw new Error((String(error.message).match(/KR8_[A-Z_]+|ALREADY_APPLIED|RATE_LIMIT|BAD_PHOTO/) || ['NETWORK'])[0]);
        done();
      } catch (e) {
        send.disabled = false; send.textContent = t.submit;
        const k = String((e as Error).message);
        const m = (t.err as Record<string, string>)[k];
        if (k === 'KR8_DEAL_WORDS' || k === 'KR8_TREAT_LENGTH') eTreat.textContent = m || t.err.treat;
        else if (k === 'KR8_TREAT_PHOTO') eTreat.textContent = t.err.tphoto;
        else if (k === 'KR8_BAD_MAPS' || k === 'KR8_LINE_REQUIRED' || k === 'KR8_BAD_NAME' || k === 'KR8_BAD_KIND') { step1(); }
        else top.textContent = m || t.err.NETWORK;
      }
    };
    shell.replaceChildren(h('section', { class: 'ap-screen ap-form', id: 'apStep2' },
      h('div', { class: 'ap-glow' }), h('div', { class: 'ap-head' }, topbar(step1), prog(2)),
      h('div', { class: 'ap-scroll' }, prevSlot,
        h('div', { class: 'ap-sh' }, h('div', { class: 'n' }, '2 / 2'), h('h2', {}, t.s2), h('p', {}, t.s2s)),
        h('div', { class: 'ap-opts', role: 'radiogroup', 'aria-label': t.s2 }, optNo, optYes), panel, file,
        h('p', { class: 'ap-nudge' }, t.nudge), top),
      h('div', { class: 'ap-bot2' }, h('p', { class: 'ap-pz' }, svg(I.pause), t.pause),
        h('p', { class: 'ap-terms', id: 'apTerms' }, t.terms[0], h('a', { href: '/partner-terms', target: '_blank', rel: 'noopener' }, t.terms[1]), t.terms[2]), send)));
    window.scrollTo(0, 0);
  }

  // ─────────────── sent ───────────────
  function done() {
    const back = h('a', { class: 'ap-cta', id: 'apDoneBtn', href: base() }, t.doneBtn);
    shell.replaceChildren(h('section', { class: 'ap-screen ap-story ap-done', id: 'applyDone' },
      h('div', { class: 'ap-ph' }, h('img', { class: 'on', src: `${base()}media/forplaces/fireworks.webp`, alt: '', style: 'object-position:42% 50%' })), h('div', { class: 'ap-scrim' }),
      h('div', { class: 'ap-copy' }, h('span', { class: 'ap-ok', html: I.check }), h('h1', {}, f.name.trim()), h('p', { class: 'sub big' }, t.doneH),
        h('p', { class: 'sub' }, `${t.doneS} ${L === 'en' ? t.doneQr : ''}`.trim()), L === 'th' ? h('p', { class: 'sub' }, t.doneQr) : null),
      h('div', { class: 'ap-bot' }, back), tabBar()));
    window.scrollTo(0, 0);
  }

  story(0);
}
