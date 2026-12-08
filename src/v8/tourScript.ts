/**
 * Parrot tour v3 script (founder-approved tone, 8 Dec 2026). Kaew = over-eager local guide (female, all green). Mango = bored, sarcastic, seen-it-all (male, red neck ring);
 * he roasts Kaew, never the visitor. English lines are exact. Thai is written as natural everyday Thai (no ครับ/ค่ะ/จ้า from the birds, never ลุ้น).
 * Markup inside a line: "|" ends a chunk (2-3 words that pop out of the beak together), "/" ends a breath (about 6 words on screen, then they clear).
 * plain() strips the markup. One language at a time (Thai mode Thai only, everything else English).
 */
import type { BeatId, TourFlowId } from './tourLogic';

export type Who = 'kaew' | 'mango';
export type MemeId = 'think' | 'feet' | 'phone' | 'taxi' | 'pigeon';
/** one thing a bird says. meme = the picture that slaps onto the screen on the punchline (default: the last breath); ev = a real moment that follows the line */
export interface Utt { w: Who; t: string; meme?: MemeId; memeBreath?: number; ev?: 'board' | 'total' }

const th = (s: string) => s;
type UL = Utt[];
type BeatSet = Partial<Record<BeatId, UL>>;

const EN_THAI: BeatSet = {
  hello: [
    { w: 'mango', t: 'Oh look.|A human.|Finally.' },
    { w: 'kaew', t: 'Be nice.|Hi!/Want to|see something/only Bangkok|people know?' },
  ],
  vote: [
    { w: 'kaew', t: 'Quick,|pick one./Don’t think.' },
    { w: 'mango', t: 'They always think.', meme: 'think' },
  ],
  twins: [
    { w: 'kaew', t: 'Someone in Bangkok/picked exactly|like you.' },
    { w: 'mango', t: 'Could be|a new friend./Could be|cuter than that./Face unlocks|after 5|messages each.' },
  ],
  post: [
    { w: 'kaew', t: 'Post your Bangkok./Travellers ask locals/like you|where to go.' },
    { w: 'mango', t: 'Kaew posted|her own feet./Eleven hearts./I’m still upset.', meme: 'feet', memeBreath: 1 },
  ],
  rewards: [
    { w: 'mango', t: 'Now the part|you actually|came for.', ev: 'board' },
    { w: 'kaew', t: 'Real people./Real prizes./{t} every week.', ev: 'total' },
    { w: 'mango', t: 'To enter:/4 friends who/finish the|Daily set once.' },
  ],
  join: [
    { w: 'kaew', t: 'Free./LINE or Google./Ten seconds.' },
    { w: 'mango', t: 'I timed Kaew./Forty./She has wings,|not thumbs.', meme: 'phone' },
  ],
};
const EN_TRAV: BeatSet = {
  hello: [
    { w: 'kaew', t: 'Hi!/New in Bangkok?' },
    { w: 'mango', t: 'She says that|to everyone./It works.' },
  ],
  treasure: [
    { w: 'kaew', t: 'First rule:/never pay|airport prices.' },
    { w: 'mango', t: 'The taxi|queue is/our natural|predator.', meme: 'taxi' },
    { w: 'kaew', t: 'eSIM, rides, tickets./Locals’ prices.' },
  ],
  people: [
    { w: 'kaew', t: 'Real Bangkok people./They love|showing their city.' },
    { w: 'mango', t: 'Some came|for one tip/and left|with dinner plans./Just saying.' },
    { w: 'mango', t: 'They actually reply./Unlike my ex./She was a pigeon.', meme: 'pigeon' },
  ],
  ask: [
    { w: 'kaew', t: 'Ask anything./People who|live here answer.' },
    { w: 'mango', t: 'Yes,|the street|food is safe./Next question.' },
  ],
  join: EN_THAI.join,
};

const TH_THAI: BeatSet = {
  hello: [
    { w: 'mango', t: 'โอ้โห|มนุษย์/ในที่สุดก็มา' },
    { w: 'kaew', t: 'ใจดีหน่อยสิ|สวัสดี!/อยากดูของ/ที่มีแต่คนกรุงเทพฯ|รู้ไหม' },
  ],
  vote: [
    { w: 'kaew', t: 'เร็ว|เลือกข้อเดียว/ห้ามคิด' },
    { w: 'mango', t: 'ทุกคนคิดตลอด', meme: 'think' },
  ],
  twins: [
    { w: 'kaew', t: 'มีคนในกรุงเทพฯ/เลือกเหมือนคุณเป๊ะ' },
    { w: 'mango', t: 'อาจได้เพื่อนใหม่/อาจได้มากกว่านั้น/เห็นหน้ากัน/เมื่อคุยครบ|คนละ 5 ข้อความ' },
  ],
  post: [
    { w: 'kaew', t: 'โพสต์กรุงเทพฯ|ของคุณสิ/นักท่องเที่ยว|ถามคนท้องถิ่น/อย่างคุณ|ว่าไปไหนดี' },
    { w: 'mango', t: 'แก้วโพสต์|รูปเท้าตัวเอง/ได้หัวใจ 11 ดวง/เรายังงอนอยู่', meme: 'feet', memeBreath: 1 },
  ],
  rewards: [
    { w: 'mango', t: 'ถึงส่วนที่คุณ|มาหาจริง ๆ แล้ว', ev: 'board' },
    { w: 'kaew', t: 'คนจริง/รางวัลจริง/{t} ทุกสัปดาห์', ev: 'total' },
    { w: 'mango', t: 'เงื่อนไข:/ชวนเพื่อน 4 คน/ที่ทำ Daily set|ครบหนึ่งครั้ง' },
  ],
  join: [
    { w: 'kaew', t: 'ฟรี/สมัครด้วย LINE|หรือ Google/สิบวินาที' },
    { w: 'mango', t: 'เรากดเวลาแก้ว/สี่สิบวินาที/ก็ปีกมี|นิ้วโป้งไม่มี', meme: 'phone' },
  ],
};
const TH_TRAV: BeatSet = {
  hello: [
    { w: 'kaew', t: 'สวัสดี!/มากรุงเทพฯ|ครั้งแรกใช่ไหม' },
    { w: 'mango', t: 'แก้วพูดกับทุกคน/แต่ได้ผล' },
  ],
  treasure: [
    { w: 'kaew', t: 'กฎข้อแรก/อย่าจ่ายราคาสนามบิน' },
    { w: 'mango', t: 'คิวแท็กซี่คือ/ศัตรูตาม|ธรรมชาติของเรา', meme: 'taxi' },
    { w: 'kaew', t: 'eSIM รถ ตั๋ว/ราคาคนท้องถิ่น' },
  ],
  people: [
    { w: 'kaew', t: 'คนกรุงเทพฯ ตัวจริง/ชอบพาคน|เที่ยวเมืองตัวเอง' },
    { w: 'mango', t: 'บางคนมาขอทิปข้อเดียว/กลับไปพร้อม|นัดกินข้าว/พูดเฉย ๆ นะ' },
    { w: 'mango', t: 'เขาตอบแชทจริง/ไม่เหมือนแฟนเก่าเรา/ที่เป็นนกพิราบ', meme: 'pigeon' },
  ],
  ask: [
    { w: 'kaew', t: 'ถามอะไรก็ได้/คนที่อยู่|ที่นี่ตอบให้' },
    { w: 'mango', t: 'ใช่|สตรีทฟู้ดปลอดภัย/ข้อต่อไป' },
  ],
  join: TH_THAI.join,
};
const LINES = { en: { thai: EN_THAI, traveller: EN_TRAV }, th: { thai: TH_THAI, traveller: TH_TRAV } };

/** meme captions (English mode / Thai mode); "feet" carries a heart counter */
export const MEME_CAP: Record<MemeId, { en: string; th: string }> = {
  think: { en: 'day 3', th: 'วันที่ 3' },
  feet: { en: '♥ 11', th: '♥ 11' },
  phone: { en: '0:40', th: '0:40' },
  taxi: { en: '', th: '' },
  pigeon: { en: '2019 - 2019', th: '2019 - 2019' },
};

/** the markup-free text of a line */
export const plain = (t: string): string => t.replace(/\s*[|/]\s*/g, ' ').replace(/\s+/g, ' ').trim();
/** a line as breaths of chunks */
export const breaths = (t: string): string[][] => t.split('/').map((b) => b.split('|').map((c) => c.trim()).filter(Boolean)).filter((b) => b.length);
/** words in a text (Thai has no spaces between phrases: about 4 letters count as a word) */
export const wordCount = (t: string): number => t.split(/\s+/).filter(Boolean).reduce((n, w) => n + (/[ก-๿]/.test(w) ? Math.max(1, Math.ceil(w.length / 4)) : 1), 0);

/** what the birds say in a beat. {t} = the live weekly prize total; an invited visitor's Mango greets by the inviter's first name */
export function tourUtts(lang: string, script: TourFlowId, id: BeatId, o: { tot?: string; name?: string } = {}): Utt[] {
  const L = ((lang === 'th' ? LINES.th : LINES.en)[script][id] || []).map((u) => ({ ...u, t: u.t.replace('{t}', o.tot || '฿3,000') }));
  if (id === 'hello' && script === 'thai' && o.name && L.length === 2) {
    const nm = o.name;
    return lang === 'th'
      ? [{ w: 'mango', t: `${nm} ส่งคุณมา/สายตาดีนะ/ดีแบบน่าสงสัย` }, { w: 'kaew', t: 'ใจดีหน่อยสิ|สวัสดี!/อยากดูของ/ที่มีแต่คนกรุงเทพฯ|รู้ไหม' }]
      : [{ w: 'mango', t: `${nm} sent you.|Good taste./Suspiciously good.` }, { w: 'kaew', t: 'Be nice.|Hi!/Want to|see something/only Bangkok|people know?' }];
  }
  return L;
}
/** everything a beat says, markup-free, per bird (for tests and screen readers) */
export const tourLines = (lang: string, script: TourFlowId, id: BeatId, o: { tot?: string; name?: string } = {}): Utt[] => tourUtts(lang, script, id, o).map((u) => ({ ...u, t: plain(u.t) }));

/* ───────────── the first prize week: real result, read from the database 8 Dec 2026 (kr8_prizes kind weekly, not test, earliest closed week 2026-11-16; only members with promo_ok) ───────────── */
export interface Winner { rank: number; en: string; th: string; baht: number; photo: string }
export const WINNERS_WEEK = { en: 'Week 1 winners', th: 'ผู้ชนะสัปดาห์ที่ 1' };
export const WINNERS: Winner[] = [
  { rank: 1, en: 'Jaaaa', th: 'Jaaaa', baht: 1500, photo: 'winners/w1.webp' },
  { rank: 2, en: 'Nut', th: 'Nut', baht: 900, photo: 'winners/w2.webp' },
  { rank: 3, en: th('โอท็อปไงจะใครหล่ะ'), th: th('โอท็อปไงจะใครหล่ะ'), baht: 600, photo: 'winners/w3.webp' },
  { rank: 4, en: 'M.n', th: 'M.n', baht: 500, photo: 'winners/w4.webp' },
  { rank: 5, en: 'game_pnp', th: 'game_pnp', baht: 400, photo: 'winners/w5.webp' },
];

/* ───────────── choreography: every punchline and every reaction has its own move (poses: tilt, talk, point, land, up, down + rotation / scale / hop) ───────────── */
export type Move = 'deadpan' | 'shrug' | 'lean' | 'hopfreeze' | 'sulk' | 'sideeye' | 'point' | 'bounce' | 'cheer' | 'hopback' | 'flap' | 'snap' | 'startle';
/** "<script>:<beat>:<line number>" = [the speaker's move on the punch, the listener's reaction]; consecutive Mango punchlines never repeat */
export const MOVES: Record<string, [Move, Move]> = {
  'thai:hello:0': ['deadpan', 'snap'], 'thai:hello:1': ['bounce', 'sideeye'],
  'thai:vote:0': ['point', 'startle'], 'thai:vote:1': ['sideeye', 'hopback'],
  'thai:twins:0': ['cheer', 'sulk'], 'thai:twins:1': ['lean', 'flap'],
  'thai:post:0': ['bounce', 'deadpan'], 'thai:post:1': ['sulk', 'flap'],
  'thai:rewards:0': ['hopfreeze', 'startle'], 'thai:rewards:1': ['cheer', 'sideeye'], 'thai:rewards:2': ['deadpan', 'hopback'],
  'thai:join:0': ['point', 'sulk'], 'thai:join:1': ['shrug', 'snap'],
  'traveller:hello:0': ['bounce', 'deadpan'], 'traveller:hello:1': ['sideeye', 'snap'],
  'traveller:treasure:0': ['point', 'sideeye'], 'traveller:treasure:1': ['lean', 'hopback'], 'traveller:treasure:2': ['cheer', 'shrug'],
  'traveller:people:0': ['bounce', 'sulk'], 'traveller:people:1': ['hopfreeze', 'flap'], 'traveller:people:2': ['sulk', 'startle'],
  'traveller:ask:0': ['point', 'deadpan'], 'traveller:ask:1': ['deadpan', 'hopback'],
  'traveller:join:0': ['cheer', 'sideeye'], 'traveller:join:1': ['shrug', 'snap'],
};
export const movesOf = (script: string, id: string, i: number, who: Who): [Move, Move] => MOVES[`${script}:${id}:${i}`] || (who === 'mango' ? ['deadpan', 'snap'] : ['bounce', 'sideeye']);
