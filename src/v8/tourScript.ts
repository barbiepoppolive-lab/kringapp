/**
 * Parrot tour v4.1 script (founder-approved tone, 8 Dec 2026). Kaew = over-eager local guide (female, all green, no neck ring). Mango = bored, sarcastic, seen-it-all (male, red neck ring);
 * he roasts Kaew, never the visitor. Every step is a banter of two or three beats: one bird's line, the other bird's comeback (one tap = next beat). The English and Thai lines are the founder-approved
 * v3.1/v3.2 pairs (Thai untouched), except the two face-verified People lines, which are new.
 * Markup inside a line: "*" wraps the key words that turn pink; "|" and "/" are old breath marks that plain() / wordsOf() turn into spaces. One language at a time (Thai mode Thai only, everything else English).
 * {t} = the live weekly prize total (฿3,000 by default).
 */
import type { BeatId, TourFlowId } from './tourLogic';

export type Who = 'kaew' | 'mango';
export type MemeId = 'think' | 'feet' | 'phone' | 'taxi' | 'pigeon';
/** one beat: one bird talks; meme = the picture that pops in beside Mango on his punchline */
export interface Utt { w: Who; t: string; meme?: MemeId }
/** poses: Kaew k_<name>, Mango m_<name> (public/media/parrots/big/) */
export type KPose = 'curious' | 'gasp' | 'hide' | 'hope' | 'joy' | 'neutral' | 'talk';
export type MPose = 'cam' | 'look' | 'neutral' | 'roll' | 'sad' | 'shrug' | 'side' | 'talk';
export const K_POSES: KPose[] = ['curious', 'gasp', 'hide', 'hope', 'joy', 'neutral', 'talk'];
export const M_POSES: MPose[] = ['cam', 'look', 'neutral', 'roll', 'sad', 'shrug', 'side', 'talk'];

type L2 = { en: string; th: string };
/** k / m = the pose of each bird during the beat (the speaker's talking or expression pose, the listener's reaction); no (k, m) pair repeats inside a flow */
export interface Beat2 { who: Who; k: KPose; m: MPose; line: L2; meme?: MemeId }
const th = (s: string) => s;
const B = (who: Who, k: KPose, m: MPose, en: string, thai: string, meme?: MemeId): Beat2 => ({ who, k, m, line: { en, th: th(thai) }, meme });
const JOIN: Beat2[] = [
  B('kaew', 'hope', 'sad', 'Free. *LINE or Google.* Ten seconds.', 'ฟรี *สมัครด้วย LINE หรือ Google* สิบวินาที'),
  B('mango', 'hide', 'shrug', 'I timed Kaew. *Forty.* She has wings, not thumbs.', 'เรากดเวลาแก้ว *สี่สิบวินาที* ก็ปีกมี นิ้วโป้งไม่มี', 'phone'),
];
/** the "real, face-verified people" step: a wall of every face-checked member (see tourWall.ts), just before Join */
const FACES = (kb: [KPose, MPose], mb: [KPose, MPose]): Beat2[] => [
  B('kaew', kb[0], kb[1], 'See the tick? Everyone with one passed a *face check.*', 'เห็นติ๊กถูกไหม ทุกคนที่มีติ๊ก *ผ่านการสแกนหน้าแล้ว*'),
  B('mango', mb[0], mb[1], 'One face, one account. I tried two. *Got caught.*', 'หนึ่งหน้า หนึ่งบัญชี ฉันลองสองบัญชี... *โดนจับ*'),
];

/** the steps. Every v3.1 step is here, in its v3.1 order, with its v3.1 lines (one line per beat, one tap per beat): Thai flow 15 beats, traveller flow 14 beats. */
export const STEPS: Record<TourFlowId, Partial<Record<BeatId, Beat2[]>>> = {
  thai: {
    hello: [
      B('mango', 'hide', 'talk', 'Oh look. A human. *Finally.*', 'โอ้โห มนุษย์ *ในที่สุดก็มา*'),
      B('kaew', 'joy', 'roll', 'Be nice. Hi! Want to see something *only Bangkok people know?*', 'ใจดีหน่อยสิ สวัสดี! อยากดูของ *ที่มีแต่คนกรุงเทพฯ รู้ไหม*'),
    ],
    vote: [
      B('kaew', 'talk', 'look', 'Quick, pick one. *Don’t think.*', 'เร็ว เลือกข้อเดียว *ห้ามคิด*'),
      B('mango', 'curious', 'side', 'They *always* think.', '*ทุกคนคิดตลอด*', 'think'),
    ],
    twins: [
      B('kaew', 'joy', 'side', 'Someone in Bangkok *picked exactly like you.*', 'มีคนในกรุงเทพฯ *เลือกเหมือนคุณเป๊ะ*'),
      B('mango', 'curious', 'talk', 'Could be a new friend. Could be cuter than that. Face unlocks after *5 messages each.*', 'อาจได้เพื่อนใหม่ อาจได้มากกว่านั้น เห็นหน้ากัน เมื่อคุยครบ *คนละ 5 ข้อความ*'),
    ],
    post: [
      B('kaew', 'talk', 'roll', '*Post your Bangkok.* Travellers ask locals like you where to go.', '*โพสต์กรุงเทพฯ ของคุณสิ* นักท่องเที่ยว ถามคนท้องถิ่น อย่างคุณ ว่าไปไหนดี'),
      B('mango', 'hide', 'cam', 'Kaew posted her own feet. Eleven hearts. *I’m still upset.*', 'แก้วโพสต์ รูปเท้าตัวเอง ได้หัวใจ 11 ดวง *เรายังงอนอยู่*', 'feet'),
    ],
    rewards: [
      B('mango', 'gasp', 'cam', 'Now the part you *actually came for.*', 'ถึงส่วนที่คุณ *มาหาจริง ๆ แล้ว*'),
      B('kaew', 'joy', 'look', 'Real people. Real prizes. *{t} every week.*', 'คนจริง รางวัลจริง *{t} ทุกสัปดาห์*'),
      B('mango', 'hope', 'neutral', 'To enter: *4 friends* who finish the Daily set once.', 'เงื่อนไข: *ชวนเพื่อน 4 คน* ที่ทำภารกิจรายวันครบหนึ่งครั้ง'),
    ],
    faces: FACES(['hope', 'roll'], ['gasp', 'side']),
    join: JOIN,
  },
  traveller: {
    hello: [
      B('kaew', 'joy', 'look', 'Hi! *New in Bangkok?*', 'สวัสดี! *มากรุงเทพฯ ครั้งแรกใช่ไหม*'),
      B('mango', 'hide', 'talk', 'She says that to everyone. *It works.*', 'แก้วพูดกับทุกคน *แต่ได้ผล*'),
    ],
    treasure: [
      B('kaew', 'talk', 'roll', 'First rule: never pay *airport prices.*', 'กฎข้อแรก *อย่าจ่ายราคาสนามบิน*'),
      B('mango', 'gasp', 'cam', 'The taxi queue is our *natural predator.*', 'คิวแท็กซี่คือ *ศัตรูตาม ธรรมชาติของเรา*', 'taxi'),
      B('kaew', 'joy', 'neutral', 'eSIM, rides, tickets. *Locals’ prices.*', 'eSIM รถ ตั๋ว *ราคาคนท้องถิ่น*'),
    ],
    people: [
      B('kaew', 'joy', 'side', '*Real Bangkok people.* They love showing their city.', '*คนกรุงเทพฯ ตัวจริง* ชอบพาคน เที่ยวเมืองตัวเอง'),
      B('mango', 'curious', 'talk', 'Some came for one tip and left with *dinner plans.* Just saying.', 'บางคนมาขอทิปข้อเดียว กลับไปพร้อม *นัดกินข้าว* พูดเฉย ๆ นะ'),
      B('mango', 'gasp', 'sad', 'They actually reply. Unlike my ex. *She was a pigeon.*', 'เขาตอบแชทจริง ไม่เหมือนแฟนเก่าเรา *ที่เป็นนกพิราบ*', 'pigeon'),
    ],
    ask: [
      B('kaew', 'hope', 'look', 'Ask anything. *People who live here answer.*', 'ถามอะไรก็ได้ *คนที่อยู่ ที่นี่ตอบให้*'),
      B('mango', 'curious', 'side', 'Yes, the street food is safe. *Next question.*', 'ใช่ สตรีทฟู้ดปลอดภัย *ข้อต่อไป*'),
    ],
    faces: FACES(['hope', 'roll'], ['hide', 'side']),
    join: JOIN,
  },
};
export const stepOf = (script: TourFlowId, id: BeatId): Beat2[] | null => STEPS[script][id] || null;
/** the invited visitor's hello: Mango greets by the inviter's first name, Kaew's comeback stays */
const inviteHello = (nm: string): L2 => ({ en: `${nm} sent you. Good taste. *Suspiciously good.*`, th: th(`${nm} ส่งคุณมา สายตาดีนะ *ดีแบบน่าสงสัย*`) });

/** the markup-free text of a line */
export const plain = (t: string): string => t.replace(/\*/g, '').replace(/\s*[|/]\s*/g, ' ').replace(/\s+/g, ' ').trim();
/** a line as words, each flagged pink or not (the *key words*) */
export const wordsOf = (t: string): { s: string; pink: boolean }[] => {
  const out: { s: string; pink: boolean }[] = [];
  t.replace(/[|/]/g, ' ').split('*').forEach((seg, i) => seg.split(/\s+/).filter(Boolean).forEach((s) => out.push({ s, pink: i % 2 === 1 })));
  return out;
};
/** words in a text (Thai has no spaces between phrases: about 4 letters count as a word) */
export const wordCount = (t: string): number => t.split(/\s+/).filter(Boolean).reduce((n, w) => n + (/[ก-๿]/.test(w) ? Math.max(1, Math.ceil(w.length / 4)) : 1), 0);

/** what the birds say in a step: two beats (one line each). {t} = the live weekly prize total; an invited visitor's Mango greets by the inviter's first name. */
export function tourUtts(lang: string, script: TourFlowId, id: BeatId, o: { tot?: string; name?: string } = {}): Utt[] {
  const st = stepOf(script, id); if (!st) return [];
  return st.map((b, i) => {
    const l = id === 'hello' && script === 'thai' && o.name && i === 0 ? inviteHello(o.name) : b.line;
    return { w: b.who, t: (lang === 'th' ? l.th : l.en).replace('{t}', o.tot || '฿3,000'), meme: b.meme };
  });
}
/** the markup-free lines, for tests and screen readers */
export const tourLines = (lang: string, script: TourFlowId, id: BeatId, o: { tot?: string; name?: string } = {}): Utt[] => tourUtts(lang, script, id, o).map((u) => ({ ...u, t: plain(u.t) }));

/** meme captions (English mode / Thai mode) */
export const MEME_CAP: Record<MemeId, { en: string; th: string }> = {
  think: { en: 'day 3', th: 'วันที่ 3' },
  feet: { en: '♥ 11', th: '♥ 11' },
  phone: { en: '0:40', th: '0:40' },
  taxi: { en: '', th: '' },
  pigeon: { en: '2019 - 2019', th: '2019 - 2019' },
};

/* ───────────── the latest closed prize week (week of 30 Nov 2026), top five as verified by the founder in the live database; only members with promo_ok. Photos: members whose real card photo is bundled use it; the others show their initial until their photo file is added under public/media/parrots/winners/ ───────────── */
export interface Winner { rank: number; en: string; th: string; baht: number; photo: string | null }
export const WINNERS_WEEK = { en: 'Last week’s winners', th: 'ผู้ชนะสัปดาห์ที่แล้ว' };
export const WINNERS: Winner[] = [
  { rank: 1, en: 'Nut', th: 'Nut', baht: 1200, photo: 'winners/w2.webp' },
  { rank: 2, en: 'Jasmines', th: 'Jasmines', baht: 550, photo: 'winners/jasmines.webp' },
  { rank: 3, en: 'Linn', th: 'Linn', baht: 400, photo: 'winners/linn.webp' },
  { rank: 4, en: 'Em', th: th('เอ็ม'), baht: 300, photo: 'winners/em.webp' },
  { rank: 5, en: 'M.n', th: 'M.n', baht: 200, photo: 'winners/w4.webp' },
];
