// kringapp.com/go/<slug> (Thai) and /en/go/<slug> (English): "Going together" event pages. REVAMP v2 (16 Dec 2026, front-end only; DB/RPCs m452/m453 unchanged).
// One full-bleed picture per page type, Kaew + Mango banter, hook-first copy, a short funnel: hook -> who's going -> trust -> 3 steps -> options -> sticky CTA.
// Who is going = first names + blurred faces for visitors (clear after sign-in). Never a member count, never artist photos or logos, never made-up people.
// The button opens the app sign-up / face check (/app/?gojoin=<slug>) and the app joins afterwards; a signed-in face-verified member joins right here.
// Funnel events go to web_events with the event names its RLS policy already allows: page_view, engaged, scroll_50, cta_tap, signin_start, share_tap, join_complete.
import { SUPA_LIVE, ANON_LIVE, ORIGIN, esc, ldJson, SEC_HEADERS, footExtra } from './webreels.js';

const DOW = { th: ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };

// ---------- shared UI strings ----------
const T = {
  th: {
    going: 'ใครไปบ้าง', empty: 'เป็นคนแรกที่บอกว่าไปด้วย', emptyS: 'คนที่เข้าร่วมก่อนจะถูกเจอก่อน', signed: 'เข้าสู่ระบบเพื่อดูหน้าชัด',
    trust1: 'ยืนยันใบหน้าทุกคน', trust2: 'ตัวเลือกเฉพาะผู้หญิง', trust3: 'นัดเจอที่สาธารณะ',
    how: 'ง่ายแค่ 3 ขั้น', s1: 'บอกว่าไปด้วย', s2: 'สแกนหน้า 30 วิ',
    opts: 'อยากเจอกันแบบไหน?', optsS: 'เลือกหรือข้ามก็ได้', home: 'กลับบ้านด้วยกัน', trav: 'ฉันเป็นนักท่องเที่ยว',
    starts: 'เริ่มในอีก', d: 'วัน', h: 'ชม.', m: 'นาที',
    busy: 'กำลังเข้าร่วม…', youGo: 'คุณไปด้วยแล้ว ✓ เปิดกลุ่ม', leave: 'ยกเลิก', share: 'ส่งให้เพื่อนที่ไปด้วย', copied: 'คัดลอกลิงก์แล้ว',
    face: 'ต้องยืนยันใบหน้าก่อนเข้าร่วม กำลังพาไปยืนยัน…', womenNa: 'ตัวเลือกเฉพาะผู้หญิงใช้ได้กับบัญชีผู้หญิงเท่านั้น', err: 'ลองใหม่อีกครั้งนะครับ',
    other: 'EN', brandSub: 'กริ๊ง! ไปกันเลย', kaew: 'แก้ว', mango: 'มะม่วง', photo: 'ภาพ', every: 'ทุก', next: 'ครั้งถัดไป', alt_k: 'แก้ว นกแก้วสีเขียว', alt_m: 'มะม่วง นกแก้วคอแดง',
    micro: 'ยืนยันใบหน้าครั้งเดียว แล้วทักคนในกลุ่มได้เลย',safety:'ทุกคนยืนยันใบหน้า · นัดเจอที่สาธารณะเท่านั้น',aiImg:'ภาพ AI',grp:'กลุ่ม', shareText: 'ไปด้วยกันไหม?', goingHome: 'กลับบ้านด้วยกัน',
  },
  en: {
    going: "Who's going", empty: "Be the first to say you're going", emptyS: 'People who join early get found first.', signed: 'Sign in to see faces clearly',
    trust1: 'Face-verified only', trust2: 'Women-only option', trust3: 'Public meeting points',
    how: 'Three easy steps', s1: "Say you're going", s2: 'Face check (30s)',
    opts: 'How do you want to meet?', optsS: 'Pick some, or skip', home: 'Go home together', trav: "I'm a traveller",
    starts: 'Starts in', d: 'days', h: 'hrs', m: 'min',
    busy: 'Joining…', youGo: "You're going ✓ Open the group", leave: 'Leave', share: "Send to a friend who's going", copied: 'Link copied',
    face: 'A quick face check comes first. Taking you there…', womenNa: 'Women only is for women accounts.', err: 'Please try again.',
    other: 'ไทย', brandSub: "Kring, let's go.", kaew: 'Kaew', mango: 'Mango', photo: 'Photo', every: 'Every', next: 'Next', alt_k: 'Kaew, the green parrot', alt_m: 'Mango, the red-ringed parrot',
    micro: 'One quick face check, then say hi to the group.',safety:'Everyone is face-verified. Public meeting points only.',aiImg:'AI image',grp:'group', shareText: 'Want to go together?', goingHome: 'Going home',
  },
};

// ---------- page types: picture, parrot poses, credit ----------
const UNS = (id) => `https://unsplash.com/photos/${id}`;
const THEMES = {
  concert: { ai: 1, bg: 'concert', pos: '50% 60%', k: 'k_joy', m: 'm_shrug', credit: ['Rafael Garcin', UNS('d8clU5pcFJQ'), 'Unsplash'] },
  home: { ai: 1, bg: 'home', pos: '50% 45%', k: 'k_curious', m: 'm_look', credit: ['note thanun', UNS('N2ujH-QlbIo'), 'Unsplash'] },
  run: { ai: 1, bg: 'run', pos: '50% 50%', k: 'k_joy', m: 'm_shrug', credit: ['Sergei Gussev', 'https://commons.wikimedia.org/wiki/File:Bangkok_-_49531280958.jpg', 'Wikimedia Commons', 'CC BY 2.0', 'https://creativecommons.org/licenses/by/2.0/'] },
  muay: { bg: 'muay', pos: '60% 30%', k: 'k_gasp', m: 'm_look', credit: ['Anastase Maragos', UNS('64BK2Ix1TvM'), 'Unsplash'] },
  cafe: { bg: 'cafe', pos: '50% 55%', k: 'k_hope', m: 'm_look', credit: ['Aditya Citratama', UNS('ZYHjXAFqCF0'), 'Unsplash'] },
  float: { bg: 'float', pos: '50% 50%', k: 'k_joy', m: 'm_shrug', credit: ['Marek Okon', UNS('S4WDLqubwoc'), 'Unsplash'] },
};
const PW = { k_joy: 300, k_hope: 159, k_curious: 178, k_gasp: 143, m_look: 151, m_shrug: 129 }; // source widths at height 240
const pw = (n) => Math.round((PW[n] || 150) * 104 / 240);
const themeOf = (e) => {
  const s = String(e.slug || '');
  if (e.kind === 'trip_home' || /^home-/.test(s)) return 'home';
  if (e.kind === 'concert') return 'concert';
  if (/run|lumpini/.test(s)) return 'run';
  if (/muay/.test(s)) return 'muay';
  if (/cafe/.test(s)) return 'cafe';
  if (/float/.test(s)) return 'float';
  return 'concert';
};
// copy per type and language. hook = h1, sub = one line under it, cta = the big button, s3 = step 3, lines = [Kaew, Mango]
const COPY = {
  concert: {
    th: { hook: 'ตั๋วได้แล้ว เพื่อนยังไม่มี?', sub: 'หาคนที่ไปงานเดียวกับคุณ นัดเจอก่อนเข้างาน ทุกคนยืนยันใบหน้าแล้ว', cta: 'ฉันไปด้วย — หาเพื่อนเลย', s3: 'คุย แล้วเจอกันที่งาน', lines: ['เดี๋ยวฉันกรี๊ดทุกเพลงเลย!', '…มิน่าไม่มีใครไปด้วย'] },
    en: { hook: 'Got the ticket. No one to go with?', sub: "Meet someone going too and say hi before the doors open. Everyone's face-verified.", cta: "I'm going — find my people", s3: 'Chat & meet at the gate', lines: ["I'll scream every song!", "…so that's why nobody goes with you."] },
  },
  'concert:taeyeon-bangkok-feb-2027': {
    th: { hook: 'ตั๋วได้แล้ว คนร้องตามด้วยยังไม่มี?', lines: ['ฉันร้องตามได้ทุกเพลงนะ!', 'ในห้องน้ำน่ะสิ'] },
    en: { hook: 'Got the ticket. Who sings along with you?', lines: ['I know every lyric!', 'In the shower, you mean.'] },
  },
  'concert:bodyslamfest-feb-2027': {
    th: { hook: 'ตั๋วเฟสได้แล้ว แก๊งยังไม่มี?', sub: 'หาแก๊งที่จะโดดไปด้วยกัน นัดเจอก่อนเข้างาน ทุกคนยืนยันใบหน้าแล้ว', lines: ['จะโดดตั้งแต่เพลงแรกเลย!', 'งั้นเจอกันที่เต็นท์พยาบาล'] },
    en: { hook: 'Festival ticket sorted. Crew still missing?', sub: "Find people who'll jump with you. Say hi before the gates open. Everyone's face-verified.", lines: ["I'm jumping from song one!", 'See you at the first-aid tent.'] },
  },
  home: {
    th: { hook: (p) => `ปีใหม่นี้กลับ${p}… คนเดียวอีกแล้ว?`, sub: 'เจอสาวที่กลับทางเดียวกัน นัดที่สถานี นั่งใกล้กัน ถึงบ้านพร้อมกัน', cta: 'หาเพื่อนกลับบ้าน', s3: 'คุย แล้วเจอกันที่สถานี', lines: ['นั่งรถ 12 ชั่วโมงคนเดียว? ไม่ไหวอะ', 'เดี๋ยวก็คุยกับกระจกอีกแล้ว'] },
    en: { hook: (p) => `Going home to ${p} for New Year, alone again?`, sub: 'Meet girls on your route. Meet at the terminal, sit close, arrive together.', cta: 'Find my travel buddies', s3: 'Chat & meet at the terminal', lines: ['12 hours on a bus alone? No way.', "She'll talk to the window again."] },
  },
  run: {
    th: { hook: 'วิ่งสวนลุมคนเดียวอีกแล้ว? หาคู่วิ่งกัน', sub: 'วิ่งเบาๆ ไปด้วยกัน ไม่ต้องเร็ว ไม่ต้องเก่ง แค่มาเจอ', cta: 'ฉันไปวิ่งด้วย', s3: 'คุย แล้วเจอกันที่ประตู', lines: ['ฉันวิ่งเร็วนะ!', 'ไปทางแผงขนมน่ะสิ'] },
    en: { hook: 'Running Lumpini solo again? Find a running buddy.', sub: 'Easy pace, no pressure. Just show up and meet someone.', cta: "I'm running too", s3: 'Chat & meet at the gate', lines: ["I'm a fast runner!", 'Towards the snack stall, yes.'] },
  },
  muay: {
    th: { hook: 'อยากลองมวยไทย แต่ไม่กล้าไปคนเดียว?', sub: 'ดรอปอิน ไม่ต้องมีพื้นฐาน ไปกับคนอื่นก็หายเขิน', cta: 'ฉันไปลองด้วย', s3: 'คุย แล้วเจอกันที่ค่าย', lines: ['ไม่เจ็บใช่มั้ย? ใช่มั้ย?', 'กระสอบทรายกลัวเธอมากกว่าอีก'] },
    en: { hook: 'Want to try Muay Thai but not brave enough alone?', sub: "Drop-in, no experience needed. It's less awkward with someone beside you.", cta: "I'll try it too", s3: 'Chat & meet at the gym', lines: ["It doesn't hurt, right? Right?", 'The punching bag is more scared of you.'] },
  },
  cafe: {
    th: { hook: 'นั่งทำงานคาเฟ่คนเดียวทุกวัน? หาเพื่อนนั่งโต๊ะเดียวกัน', sub: 'เปิดโน้ตบุ๊ก จิบกาแฟ แล้วคุยกับคนที่นั่งโต๊ะเดียวกัน', cta: 'ฉันไปนั่งด้วย', s3: 'คุย แล้วเจอกันที่คาเฟ่', lines: ['เอาโน้ตบุ๊กไปทำงาน… แล้วก็คุย', 'ครั้งก่อนเปิดจอแค่ดูเมนู'] },
    en: { hook: 'Another solo day at a café? Find someone to share the table.', sub: 'Open the laptop, sip something, and actually talk to the person at your table.', cta: "I'll join the table", s3: 'Chat & meet at the café', lines: ["I'll bring my laptop and… chat.", 'Last time you opened it to read the menu.'] },
  },
  float: {
    th: { hook: 'ตลาดน้ำสนุกกว่า ถ้ามีเพื่อนแชร์ก๋วยเตี๋ยวเรือ', sub: 'ลงเรือ ชิมของ ถ่ายรูป ไปกับคนที่มาคนเดียวเหมือนกัน', cta: 'ฉันไปด้วย', s3: 'คุย แล้วเจอกันที่ท่าเรือ', lines: ['ก๋วยเตี๋ยวเรือเป็นมื้อเช้า!', 'บอกว่าแค่ชิม… นี่ชามที่สามแล้ว'] },
    en: { hook: 'Floating markets are better with someone to share the boat noodles.', sub: 'Hop on a boat, taste everything, take photos, with others who came solo too.', cta: "I'm in", s3: 'Chat & meet at the pier', lines: ['Boat noodles for breakfast!', "You said 'just a taste'… that's bowl three."] },
  },
};
const GROUP = {
  'iu-bangkok-jan-2027': ['IU 16 Jan', 'IU 16 ม.ค.'], 'bodyslamfest-feb-2027': ['BODYSLAMFEST 13 Feb', 'BODYSLAMFEST 13 ก.พ.'], 'taeyeon-bangkok-feb-2027': ['Taeyeon 27 Feb', 'แทยอน 27 ก.พ.'],
  'lumpini-evening-run': ['Lumpini run', 'วิ่งสวนลุม'], 'muay-thai-dropin': ['Muay Thai drop-in', 'มวยไทยดรอปอิน'], 'cafe-cowork-thonglor': ['Café cowork', 'นั่งทำงานคาเฟ่'], 'floating-market-saturday': ['Floating market', 'ตลาดน้ำ'],
};
const groupName = (e, lang, prov, trip) => trip ? (lang === 'th' ? `${prov} ปีใหม่` : `${prov} New Year`) : ((GROUP[e.slug] || [])[lang === 'th' ? 1 : 0] || stripParen(lang === 'th' ? e.title_th : e.title_en));
const copyFor = (theme, slug, lang, prov) => {
  const base = COPY[theme][lang], over = (COPY[`${theme}:${slug}`] || {})[lang] || {};
  const c = { ...base, ...over };
  if (typeof c.hook === 'function') c.hook = c.hook(prov || '');
  return c;
};

async function rpc(env, fn, args) {
  const url = (env && env.WEB_SUPA_URL) || SUPA_LIVE, anon = (env && env.WEB_SUPA_ANON) || ANON_LIVE;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
  try {
    const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', signal: ctl.signal, headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    return r.ok ? await r.json() : undefined;
  } catch { return undefined; } finally { clearTimeout(t); }
}
const fmt = (d, lang, o) => new Intl.DateTimeFormat(lang === 'th' ? 'th-TH' : 'en-GB', { timeZone: 'Asia/Bangkok', ...o }).format(new Date(d));
export function whenText(e, lang) {
  const t = T[lang];
  if (e.recurring) {
    const days = (e.recurring.dow || []).map((n) => DOW[lang][n]).join(' + ');
    return lang === 'th' ? `ทุก${days} ${e.recurring.time} น. · ${t.next} ${fmt(e.next_at, lang, { weekday: 'short', day: 'numeric', month: 'short' })}` : `${t.every} ${days} ${e.recurring.time} · ${t.next}: ${fmt(e.next_at, lang, { weekday: 'short', day: 'numeric', month: 'short' })}`;
  }
  const a = fmt(e.starts_at, lang, { day: 'numeric', month: 'long', year: 'numeric' });
  if (e.date_only && e.ends_at) { const b = fmt(e.ends_at, lang, { day: 'numeric', month: 'long', year: 'numeric' }); return a === b ? a : `${fmt(e.starts_at, lang, { day: 'numeric' })}–${b}`; }
  return `${a}${e.date_only ? '' : (lang === 'th' ? ' ' : ', ') + fmt(e.starts_at, lang, { hour: '2-digit', minute: '2-digit', hour12: false })}`;
}
const stripParen = (s) => String(s || '').replace(/\s*[（(][^)）]*[)）]\s*/g, ' ').replace(/\s+/g, ' ').trim();
const provOf = (e, lang) => {
  if (lang === 'th') { const m = /สาว(.+?)ในกรุงเทพ/.exec(e.title_th || ''); return stripParen(m ? m[1] : ''); }
  const m = /^(.+?) girls in Bangkok/i.exec(e.title_en || ''); return stripParen(m ? m[1] : '');
};
const cdParts = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60) }; };

const CSS = `:root{--bg:#0B0A16;--pk:#FF4FA3;--bl:#3C6EFF;--pu:#8A4DFF;--mu:#DAD7EE;color-scheme:dark}*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:#fff;font:500 16px/1.5 Anuphan,Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden}
.bg{position:fixed;left:0;top:0;width:100%;height:100lvh;z-index:-3;overflow:hidden;background:var(--bg)}.bg img{display:block;width:100%;height:100%;object-fit:cover}
.veil{position:fixed;left:0;top:0;width:100%;height:100lvh;z-index:-2;background:linear-gradient(180deg,rgba(11,10,22,.62) 0,rgba(11,10,22,.08) 24%,rgba(11,10,22,.20) 44%,rgba(11,10,22,.84) 78%,rgba(11,10,22,.94) 100%)}
.dim{position:fixed;left:0;top:0;width:100%;height:100lvh;z-index:-1;background:rgba(11,10,22,.74);opacity:0;pointer-events:none}
.w{max-width:560px;margin:0 auto;padding:0 18px}
.hero{min-height:100svh;display:flex;flex-direction:column;padding:14px 18px calc(22px + env(safe-area-inset-bottom))}
header{display:flex;align-items:center;gap:10px}.brand{display:flex;align-items:center;gap:8px;color:#fff;text-decoration:none;font-weight:800;font-size:1.02rem;text-shadow:0 1px 12px rgba(0,0,0,.5)}
.rk{display:inline-flex}.rk b{width:12px;height:12px;border-radius:50%;border:3px solid var(--pk)}.rk b+b{border-color:var(--bl);margin-left:-6px}
.lgs{margin-left:auto;display:inline-flex;align-items:center;min-height:44px;color:#fff;font-size:.85rem;font-weight:800;text-decoration:none;padding:0 14px;border-radius:999px;background:rgba(11,10,22,.45);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.sp{flex:1;min-height:120px}
.eb{display:inline-flex;align-items:center;gap:8px;align-self:flex-start;font-weight:800;font-size:.78rem;letter-spacing:.05em;text-transform:uppercase;color:#fff;background:rgba(255,79,163,.42);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);padding:7px 13px;border-radius:999px;margin:0 0 12px}
.th .eb{text-transform:none;letter-spacing:0;font-size:.85rem}
h1{font-size:clamp(2rem,9.4vw,2.7rem);line-height:1.1;margin:0 0 12px;font-weight:800;letter-spacing:-.015em;text-shadow:0 2px 28px rgba(0,0,0,.55);text-wrap:balance}.th h1{line-height:1.28;letter-spacing:0}
.sub{margin:0 0 12px;color:#fff;font-size:1.02rem;line-height:1.5;text-shadow:0 1px 14px rgba(0,0,0,.6);max-width:34em}
.meta{margin:0 0 12px;font-size:.92rem;color:var(--mu);text-shadow:0 1px 10px rgba(0,0,0,.6)}.meta b{color:#fff}
.cd{display:flex;align-items:flex-end;gap:16px;margin:0 0 14px;min-height:50px}.cd>span{font-size:.78rem;font-weight:800;color:var(--mu);text-transform:uppercase;letter-spacing:.06em;align-self:center;max-width:5.5em;line-height:1.2}.th .cd>span{text-transform:none;letter-spacing:0;font-size:.85rem}
.cd b{display:block;font-size:1.9rem;line-height:1;font-weight:800;font-variant-numeric:tabular-nums;min-width:1.6ch;text-shadow:0 2px 16px rgba(0,0,0,.5)}.cd small{font-size:.74rem;font-weight:700;color:var(--mu)}
.cta{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:58px;border:0;border-radius:999px;padding:0 22px;color:#fff;text-decoration:none;font:800 1.1rem/1.15 inherit;font-family:inherit;text-align:center;background:linear-gradient(90deg,#E6338A,#7B3FE4);box-shadow:0 12px 32px -10px rgba(255,79,163,.7);cursor:pointer;transition:transform .15s,filter .15s}
.cta:hover{filter:brightness(1.08)}.cta:active{transform:scale(.98)}.cta svg{flex:none}.cta.done{background:#3C6EFF;box-shadow:none}
.micro{margin:10px 2px 0;font-size:.85rem;color:var(--mu);text-align:center;text-shadow:0 1px 10px rgba(0,0,0,.6)}
.lnk{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:48px;margin-top:2px;background:none;border:0;color:#fff;font:800 .95rem/1 inherit;font-family:inherit;cursor:pointer;text-decoration:underline;text-underline-offset:4px;text-decoration-color:rgba(255,255,255,.45)}
.lnk:hover{text-decoration-color:var(--pk)}
.msg{min-height:1.3em;margin:2px 2px 0;color:#FFC3DE;font-size:.9rem;text-align:center}
.sec{padding:34px 0 8px}.sec h2{font-size:1.2rem;line-height:1.3;margin:0 0 6px;font-weight:800;text-shadow:0 1px 14px rgba(0,0,0,.6)}.sec .hint{margin:0 0 14px;color:var(--mu);font-size:.9rem}
.ban{display:flex;flex-direction:column;gap:14px;padding-top:30px}
.say{display:flex;align-items:flex-end;gap:10px}.say.r{flex-direction:row-reverse}.say img{display:block;height:104px;width:auto;flex:none;filter:drop-shadow(0 6px 14px rgba(0,0,0,.45))}
.bub{position:relative;margin:0 0 18px;padding:12px 15px;border-radius:20px;background:rgba(255,255,255,.17);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);font-weight:700;font-size:1rem;line-height:1.4;text-shadow:0 1px 8px rgba(0,0,0,.35);max-width:15.5em}
.bub small{display:block;font-size:.72rem;font-weight:800;letter-spacing:.04em;margin-bottom:2px}.say.l .bub small{color:#9DF2C0}.say.r .bub small{color:#FFB4D6}
.say.l .bub{border-bottom-left-radius:6px}.say.r .bub{border-bottom-right-radius:6px}
.ppl{display:flex;gap:16px;overflow-x:auto;padding:4px 2px 10px;scrollbar-width:none}.ppl::-webkit-scrollbar{display:none}
.p{flex:none;width:68px;text-align:center}.av{width:64px;height:64px;border-radius:50%;margin:0 auto 6px;display:grid;place-items:center;overflow:hidden;background:linear-gradient(135deg,#FF4FA3,#3C6EFF);font-weight:800;font-size:1.4rem}
.av img{width:100%;height:100%;object-fit:cover}.bl img,.bl span{filter:blur(8px);transform:scale(1.25)}.p b{display:block;font-size:.85rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.p .tg{display:block;font-size:.66rem;font-weight:700;color:#9DD6FF}
.you{display:flex;align-items:center;gap:14px;padding-left:8px}.you .plus{flex:none;width:64px;height:64px;border-radius:50%;display:grid;place-items:center;background:rgba(255,79,163,.4);color:#fff;animation:pl 2.4s ease-in-out infinite}
.you b{display:block;font-size:1.02rem;line-height:1.35;text-shadow:0 1px 10px rgba(0,0,0,.6)}.you p{margin:2px 0 0;color:var(--mu);font-size:.9rem}
@keyframes pl{0%,100%{box-shadow:0 0 0 0 rgba(255,79,163,.5)}60%{box-shadow:0 0 0 14px rgba(255,79,163,0)}}
.tr{display:flex;flex-wrap:wrap;gap:8px}.chip{appearance:none;border:0;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 15px;border-radius:999px;background:rgba(255,255,255,.16);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:#fff;font:700 .9rem/1.1 inherit;font-family:inherit;text-align:left}
.chip svg{flex:none;color:#7FE3B0}button.chip{cursor:pointer}button.chip[aria-pressed=true]{background:rgba(214,40,120,.75)}button.chip[aria-pressed=true] svg{color:#fff}
.st{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;list-style:none;padding:0;margin:0}.st li{text-align:center}
.st .ic{width:56px;height:56px;margin:0 auto 8px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.18);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}.st .ic svg{color:#fff}
.st .n{display:block;font-size:.72rem;font-weight:800;color:#FF8CC4;margin-bottom:2px}.st p{margin:0;font-weight:700;font-size:.9rem;line-height:1.3;text-shadow:0 1px 10px rgba(0,0,0,.6)}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}
.note{margin:18px 0 0;color:var(--mu);font-size:.85rem;text-shadow:0 1px 10px rgba(0,0,0,.6)}
.ft{margin:30px 0 0;padding-bottom:calc(112px + env(safe-area-inset-bottom));color:#C4C1DC;font-size:.78rem;text-align:center;line-height:1.6}.ft a{color:#E6E4F5}
.stk{position:fixed;left:0;right:0;bottom:0;z-index:5;display:flex;gap:10px;max-width:560px;margin:0 auto;padding:10px 14px calc(10px + env(safe-area-inset-bottom));transform:translateY(130%);visibility:hidden;transition:transform .28s ease,visibility 0s .28s}
.stk::before{content:"";position:absolute;left:-40px;right:-40px;bottom:0;top:-26px;background:linear-gradient(180deg,rgba(11,10,22,0),rgba(11,10,22,.9) 55%);pointer-events:none;z-index:-1}
.stk.on{transform:none;visibility:visible;transition:transform .28s ease}
.ico{flex:none;width:58px;height:58px;border-radius:50%;border:0;display:grid;place-items:center;color:#fff;background:rgba(255,255,255,.2);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);cursor:pointer}
.tst{position:fixed;left:50%;bottom:calc(92px + env(safe-area-inset-bottom));transform:translate(-50%,10px);z-index:6;background:#fff;color:#0B0A16;font-weight:800;font-size:.9rem;padding:10px 16px;border-radius:999px;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s}.tst.on{opacity:1;transform:translate(-50%,0)}
[hidden]{display:none!important}a:focus-visible,button:focus-visible{outline:3px solid #fff;outline-offset:3px}
@media (prefers-reduced-motion:no-preference){.hero .eb,.hero h1,.hero .sub,.hero .meta,.hero .cd,.hero .cta{animation:up .6s cubic-bezier(.2,.7,.2,1) both}.hero h1{animation-delay:.05s}.hero .sub{animation-delay:.12s}.hero .meta{animation-delay:.18s}.hero .cd{animation-delay:.22s}.hero .cta{animation-delay:.28s}@keyframes up{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.you .plus{animation:none}.stk,.tst{transition:none}}
@media (min-width:700px){.say img{height:128px}h1{font-size:3rem}.hero{padding-left:max(24px,calc((100vw - 560px)/2));padding-right:max(24px,calc((100vw - 560px)/2))}}`;

const svg = (s, p, w = 20, sw = 2.2) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = {
  shield: svg(0, '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>'),
  woman: svg(0, '<circle cx="12" cy="8" r="4.5"/><path d="M12 12.5V21M9 17.5h6"/>'),
  pin: svg(0, '<path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
  flag: svg(0, '<path d="M5 21V4M5 4h12l-2.5 4 2.5 4H5"/>', 26, 2),
  face: svg(0, '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 10v1M15 10v1M9 15c1.2 1.2 4.8 1.2 6 0"/>', 26, 2),
  chat: svg(0, '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>', 26, 2),
  arrow: svg(0, '<path d="M5 12h14M13 6l6 6-6 6"/>', 20, 2.6),
  share: svg(0, '<path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>', 22),
  plus: svg(0, '<path d="M12 5v14M5 12h14"/>', 26, 2.6),
};

const pplHtml = (rows, lang, signed) => {
  const t = T[lang];
  if (!rows.length) return `<div class="you" id="empty"><span class="plus">${IC.plus}</span><div><b>${t.empty}</b><p>${t.emptyS}</p></div></div>`;
  return `<div class="ppl">${rows.map((r) => {
    const n = esc(r.first_name || ''); const bl = signed || r.is_me ? '' : ' bl';
    return `<div class="p"><div class="av${bl}">${r.photo ? `<img alt="" src="${esc(r.photo)}" width="64" height="64" loading="lazy" decoding="async">` : `<span>${esc((r.first_name || '?').slice(0, 1))}</span>`}</div><b>${n}</b>${r.home ? `<span class="tg">${t.goingHome}</span>` : ''}</div>`;
  }).join('')}</div><p class="hint" style="margin:6px 0 0">${t.signed}</p>`;
};

const notFound = (lang) => new Response(`<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Kring</title><body style="background:#0B0A16;color:#fff;font:16px system-ui;padding:24px"><h1>${lang === 'th' ? 'ไม่พบงานนี้' : 'This event is not available'}</h1><p><a style="color:#FF4FA3" href="/app/">Kring</a></p></body></html>`,
  { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300', ...SEC_HEADERS } });

export async function goPage(env, slug, lang, reqUrl) {
  const [e, rows] = await Promise.all([rpc(env, 'kr8_go_event', { p_slug: slug }), rpc(env, 'kr8_go_list', { p_slug: slug })]);
  if (!e || !e.slug) return notFound(lang);
  const t = T[lang]; const L = lang === 'th';
  const theme = themeOf(e), TH = THEMES[theme], prov = provOf(e, lang);
  const c = copyFor(theme, e.slug, lang, prov);
  const gname = groupName(e, lang, prov, theme === 'home');
  c.cta = L ? `เข้ากลุ่ม ${gname}` : `Join the ${gname} group`;
  const title = L ? e.title_th : e.title_en, venue = L ? e.venue_th : e.venue_en, note = L ? e.note_th : e.note_en;
  const path = (l) => `${l === 'th' ? '' : '/en'}/go/${e.slug}`;
  const canon = ORIGIN + path(lang), when = whenText(e, lang);
  const trip = theme === 'home';
  const eyebrow = trip ? (L ? `กรุงเทพ → ${prov} · ปีใหม่` : `Bangkok → ${prov} · New Year`) : stripParen(title);
  const metaTitle = `${c.hook} ${stripParen(title)} | Kring`;
  const desc = `${c.sub} ${stripParen(title)}, ${when}.`;
  const og = `${ORIGIN}/assets/go/og-${e.slug}.jpg`;
  const ld = { '@context': 'https://schema.org', '@type': 'Event', name: e.title_en, startDate: e.recurring ? e.next_at : (e.date_only ? e.starts_at.slice(0, 10) : e.starts_at),
    ...(e.ends_at && !e.recurring ? { endDate: e.date_only ? e.ends_at.slice(0, 10) : e.ends_at } : {}),
    eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: e.venue_en, address: { '@type': 'PostalAddress', addressLocality: 'Bangkok', addressCountry: 'TH' } },
    description: desc, image: [og], url: canon, inLanguage: lang };
    const target = e.recurring ? e.next_at : e.starts_at;
  const ms = new Date(target).getTime() - Date.now();
  const cd = ms > 0 ? cdParts(ms) : null;
  const joinHref = `/app/?gojoin=${encodeURIComponent(e.slug)}`;
  const shareText = `${t.shareText} ${stripParen(title)}`;
  const cfg = { trip, slug: e.slug, lang, theme, target: cd ? target : null, url: SUPA_LIVE, key: ANON_LIVE, shareText,
    t: { btn: c.cta, busy: t.busy, youGo: t.youGo, leave: t.leave, face: t.face, womenNa: t.womenNa, err: t.err, copied: t.copied, share: t.share } };
  const cr = TH.credit;
  const credit = TH.ai ? t.aiImg : `${t.photo}: ${esc(cr[0])} / <a href="${esc(cr[1])}" rel="noopener" target="_blank">${esc(cr[2])}</a>${cr[3] ? `, <a href="${esc(cr[4])}" rel="noopener" target="_blank">${esc(cr[3])}</a>` : ''}`;
  const ctaInner = (txt) => `<span>${esc(txt)}</span>${IC.arrow}`;
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(metaTitle)}</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(canon)}"><link rel="alternate" hreflang="th" href="${ORIGIN + path('th')}"><link rel="alternate" hreflang="en" href="${ORIGIN + path('en')}"><link rel="alternate" hreflang="x-default" href="${ORIGIN + path('th')}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Kring"><meta property="og:title" content="${esc(metaTitle)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(canon)}"><meta property="og:image" content="${og}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0B0A16"><link rel="icon" href="/icon-192.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Anuphan:wght@500;700;800&family=Inter:wght@500;700;800&display=swap" rel="stylesheet">
<script type="application/ld+json">${ldJson(ld)}</script><style>${CSS}</style></head><body class="${L ? 'th' : 'en'}">
<div class="bg" aria-hidden="true"><picture><source media="(min-width:700px)" srcset="/assets/go/bg/go-${TH.bg}-d.webp"><img src="/assets/go/bg/go-${TH.bg}-m.webp" alt="" width="900" height="1500" fetchpriority="high" decoding="async" style="object-position:${TH.pos}"></picture></div><div class="veil"></div><div class="dim" id="dim"></div>
<main>
<section class="hero"><header><a class="brand" href="${L ? '/' : '/en/'}"><span class="rk"><b></b><b></b></span>${t.brandSub}</a><a class="lgs" href="${path(L ? 'en' : 'th')}" hreflang="${L ? 'en' : 'th'}">${t.other}</a></header>
<div class="sp"></div>
<p class="eb">${esc(eyebrow)}</p><h1>${esc(c.hook)}</h1><p class="sub">${esc(c.sub)}</p><p class="meta"><b>${esc(when)}</b> · ${esc(venue)}</p>
${cd ? `<div class="cd" id="cd" role="timer" aria-label="${esc(t.starts)}"><span>${t.starts}</span><div><b id="cdd">${cd.d}</b><small>${t.d}</small></div><div><b id="cdh">${cd.h}</b><small>${t.h}</small></div><div><b id="cdm">${cd.m}</b><small>${t.m}</small></div></div>` : ''}
<a class="cta" id="go" data-w="hero" href="${joinHref}">${ctaInner(c.cta)}</a><p class="micro" id="micro">${t.micro}</p><button class="lnk" type="button" id="shr">${IC.share}<span>${t.share}</span></button><button class="lnk" type="button" id="lv" hidden>${t.leave}</button><p class="msg" id="msg" role="status" aria-live="polite"></p></section>
<div class="w">
<section class="ban" aria-label="${t.kaew} &amp; ${t.mango}"><div class="say l"><img src="/assets/go/p/${TH.k}.webp" alt="${esc(t.alt_k)}" height="104" width="${pw(TH.k)}" loading="lazy" decoding="async"><p class="bub"><small>${t.kaew}</small>${esc(c.lines[0])}</p></div>
<div class="say r"><img src="/assets/go/p/${TH.m}.webp" alt="${esc(t.alt_m)}" height="104" width="${pw(TH.m)}" loading="lazy" decoding="async"><p class="bub"><small>${t.mango}</small>${esc(c.lines[1])}</p></div></section>
<section class="sec"><h2>${t.going}</h2><div id="ppl">${pplHtml(Array.isArray(rows) ? rows : [], lang, false)}</div></section>
<section class="sec"><div class="tr"><button type="button" class="chip" id="wm" aria-pressed="${trip ? 'true' : 'false'}">${IC.woman}${t.trust2}</button></div><p class="note">${t.safety}</p></section>

<p class="ft">${credit}<br>kringapp.com</p><footer style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 16px;padding:8px 0 24px;font-size:14px">${(lang === 'th' ? '<a href="/">หน้าแรก</a>' : '<a href="/en/">Home</a>') + footExtra(lang)}</footer></div></main>
<div class="stk" id="stk" aria-hidden="true"><a class="cta" id="go3" data-w="sticky" href="${joinHref}" tabindex="-1">${ctaInner(c.cta)}</a><button class="ico" type="button" id="shr2" aria-label="${esc(t.share)}" tabindex="-1">${IC.share}</button></div><div class="tst" id="tst" role="status" aria-live="polite"></div>
<script>window.__GO=${ldJson(cfg)};${CLIENT}</script></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60, s-maxage=60', ...SEC_HEADERS } });
}

const CLIENT = `(function(){var G=window.__GO,T=G.t,D=document,W=window,$=function(i){return D.getElementById(i)},sel={},women=$('wm')&&$('wm').getAttribute('aria-pressed')==='true',home=!!G.trip,going=false,busy=false;
var QS=new URLSearchParams(location.search);
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}
var sid=ls('kr_vid');if(!sid||!/^[a-z0-9]{4,40}$/.test(sid)){sid=Math.random().toString(36).slice(2,12)+Math.random().toString(36).slice(2,8);ls('kr_vid',sid)}
if(navigator.webdriver&&sid.indexOf('zztest')!==0)sid=('zztest'+sid).slice(0,40);
var ref=(QS.get('ref')||QS.get('src')||QS.get('utm_source')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,40);
var done={};function ev(n,p,again){if(!again&&done[n])return;done[n]=1;try{fetch(G.url+'/rest/v1/web_events',{method:'POST',keepalive:true,credentials:'omit',headers:{apikey:G.key,Authorization:'Bearer '+G.key,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({session_id:sid,event:n,path:location.pathname.slice(0,300),ref:ref||null,lang:G.lang,props:p||null})}).catch(function(){})}catch(e){}}
function tok(){try{var j=JSON.parse(localStorage.getItem('kr8-v5-auth')||'null');if(j&&j.access_token&&(!j.expires_at||j.expires_at*1000>Date.now()+15000))return j.access_token}catch(e){}return null}
function rpc(fn,a,t){return fetch(G.url+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:G.key,Authorization:'Bearer '+(t||G.key),'Content-Type':'application/json'},body:JSON.stringify(a)}).then(function(r){return r.text().then(function(x){var b=null;try{b=x?JSON.parse(x):null}catch(e){}return{ok:r.ok,status:r.status,b:b}})})}
var msg=$('msg'),btns=[$('go'),$('go3')].filter(Boolean);
function tags(){return Object.keys(sel).filter(function(k){return sel[k]})}
function setBtn(b,txt,doneCls){var s=b.querySelector('span');if(s)s.textContent=txt;b.classList.toggle('done',!!doneCls)}
function setGoing(on){going=on;btns.forEach(function(b){setBtn(b,on?T.youGo:T.btn,on)});$('lv').hidden=!on;$('micro').hidden=on;msg.className='msg';msg.textContent=''}
function toast(s){var o=$('tst');o.textContent=s;o.classList.add('on');setTimeout(function(){o.classList.remove('on')},2400)}
function share(){ev('share_tap',null,true);var u=location.href.split('?')[0]+'?src=share';if(navigator.share){navigator.share({url:u,title:D.title,text:G.shareText}).catch(function(){})}else if(navigator.clipboard){navigator.clipboard.writeText(u).then(function(){toast(T.copied)})}}
['shr','shr2'].forEach(function(i){var b=$(i);if(b)b.addEventListener('click',share)});
if($('wm'))$('wm').addEventListener('click',function(){women=!women;this.setAttribute('aria-pressed',women?'true':'false')});
function intent(){try{localStorage.setItem('kr_go_intent',JSON.stringify({slug:G.slug,lang:G.lang,tags:tags(),women:women,home:home,ts:Date.now()}))}catch(e){}}
function appUrl(face,w){return '/app/?gojoin='+encodeURIComponent(G.slug)+(ref?'&ref='+encodeURIComponent(ref):'')+'&cta='+encodeURIComponent(w||'page')+(face?'&open=verify':'')}
function toApp(face,w){intent();ev('signin_start',{w:w||'page'},true);location.href=appUrl(face,w)}
function paint(rows,signed){var p=$('ppl');if(!rows.length)return;var g=D.createElement('div');g.className='ppl';rows.forEach(function(r){var d=D.createElement('div');d.className='p';var a=D.createElement('div');a.className='av'+(signed||r.is_me?'':' bl');if(r.photo){var i=D.createElement('img');i.alt='';i.width=64;i.height=64;i.src=r.photo;a.appendChild(i)}else{var s=D.createElement('span');s.textContent=(r.first_name||'?').slice(0,1);a.appendChild(s)}var n=D.createElement('b');n.textContent=r.first_name||'';d.appendChild(a);d.appendChild(n);if(r.home){var h=D.createElement('span');h.className='tg';h.textContent=G.lang==='th'?'กลับบ้านด้วยกัน':'Going home';d.appendChild(h)}g.appendChild(d)});p.textContent='';p.appendChild(g)}
function refresh(t){return rpc('kr8_go_list',{p_slug:G.slug},t).then(function(r){if(r.ok&&Array.isArray(r.b))paint(r.b,!!t)})}
function join(w){var t=tok();if(!t){toApp(false,w);return}
 if(busy)return;busy=true;btns.forEach(function(b){setBtn(b,T.busy)});msg.textContent='';
 rpc('kr8_go_join',{p_slug:G.slug,p_tags:tags(),p_women_only:women,p_home:home},t).then(function(r){busy=false;
  if(r.ok){ev('join_complete',{via:'page'},true);setGoing(true);refresh(t);setTimeout(function(){location.href='/app/?gogroup='+encodeURIComponent(G.slug)+'&fresh=1'},350);return}
  var m=JSON.stringify(r.b||'');btns.forEach(function(b){setBtn(b,T.btn)});
  if(m.indexOf('KR8_NEED_FACE')>-1||m.indexOf('KR8_NEED_CARD')>-1){msg.textContent=T.face;setTimeout(function(){toApp(true,w)},900)}
  else if(m.indexOf('KR8_WOMEN_ONLY_NA')>-1){msg.textContent=T.womenNa;women=false;if($('wm'))$('wm').setAttribute('aria-pressed','false')}
  else if(m.indexOf('KR8_AUTH')>-1||r.status===401){toApp(false,w)}
  else msg.textContent=T.err}).catch(function(){busy=false;btns.forEach(function(b){setBtn(b,T.btn)});msg.textContent=T.err})}
btns.forEach(function(b){b.addEventListener('click',function(e){var w=b.getAttribute('data-w');ev('cta_tap',{w:w},true);
 if(going){e.preventDefault();location.href='/app/?gogroup='+encodeURIComponent(G.slug);return}
 if(tok()){e.preventDefault();join(w);return}
 intent();ev('signin_start',{w:w},true);b.href=appUrl(false,w)})});
$('lv').addEventListener('click',function(){var t=tok();$('lv').disabled=true;rpc('kr8_go_leave',{p_slug:G.slug},t).then(function(){$('lv').disabled=false;setGoing(false);refresh(t)})});
function tick(){if(!G.target||!$('cdd'))return;var s=Math.max(0,Math.floor((new Date(G.target).getTime()-Date.now())/1000));$('cdd').textContent=Math.floor(s/86400);$('cdh').textContent=Math.floor(s%86400/3600);$('cdm').textContent=Math.floor(s%3600/60);if(s<=0&&$('cd'))$('cd').hidden=true}
tick();setInterval(tick,30000);
var stk=$('stk'),dim=$('dim'),hero=D.querySelector('.hero'),raf=0,optsIn=false,heroIn=true;
function sticky(on){stk.classList.toggle('on',on);stk.setAttribute('aria-hidden',on?'false':'true');[$('go3'),$('shr2')].forEach(function(b){b.tabIndex=on?0:-1})}
function onScroll(){raf=0;var y=W.scrollY||0,h=hero.offsetHeight||W.innerHeight;dim.style.opacity=String(Math.min(1,y/(h*.75)));sticky(!heroIn&&!optsIn&&y>40);var m=D.documentElement.scrollHeight-W.innerHeight;if(m>0&&y/m>=.5)ev('scroll_50')}
W.addEventListener('scroll',function(){if(!raf)raf=requestAnimationFrame(onScroll)},{passive:true});
if('IntersectionObserver' in W){new IntersectionObserver(function(en){heroIn=en[0].isIntersecting;onScroll()},{threshold:.1}).observe($('go'))}
onScroll();
ev('page_view',{vp:W.innerWidth});setTimeout(function(){if(!D.hidden)ev('engaged')},10000);
var t0=tok();if(t0){refresh(t0);rpc('kr8_go_me',{p_slug:G.slug},t0).then(function(r){if(r.ok&&r.b&&r.b.going){home=!!r.b.home;women=!!r.b.women_only;if($('wm'))$('wm').setAttribute('aria-pressed',women?'true':'false');setGoing(true)}})}
if(/[?&]joined=1/.test(location.search)&&t0){ev('join_complete',{via:'app'});setGoing(true)}
})();`;

export async function goSitemap(env) {
  const list = await rpc(env, 'kr8_go_upcoming', { p_limit: 20 });
  const rows = Array.isArray(list) ? list : [];
  const u = (s) => `<url><loc>${ORIGIN}/go/${s}</loc><xhtml:link rel="alternate" hreflang="th" href="${ORIGIN}/go/${s}"/><xhtml:link rel="alternate" hreflang="en" href="${ORIGIN}/en/go/${s}"/></url><url><loc>${ORIGIN}/en/go/${s}</loc><xhtml:link rel="alternate" hreflang="th" href="${ORIGIN}/go/${s}"/><xhtml:link rel="alternate" hreflang="en" href="${ORIGIN}/en/go/${s}"/></url>`;
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${rows.map((r) => u(r.slug)).join('')}</urlset>`;
}
