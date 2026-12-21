/**
 * Parrot tour v4.1 script (founder-approved tone, 8 Dec 2026; 9 Dec: story order post > real faces > friends who pick like you > Rings and prizes as a bonus > Join, prizes never the headline). Kaew = over-eager local guide (female, all green, no neck ring). Mango = bored, sarcastic, seen-it-all (male, red neck ring);
 * he roasts Kaew, never the visitor. Every step is a banter of two or three beats: one bird's line, the other bird's comeback (one tap = next beat). The English and Thai lines are the founder-approved
 * v3.1/v3.2 pairs (Thai untouched), except the two face-verified People lines, which are new.
 * Markup inside a line: "*" wraps the key words that turn pink; "|" and "/" are old breath marks that plain() / wordsOf() turn into spaces. One language at a time (Thai mode Thai only, everything else English).
 * {t} = the live weekly prize total (฿3,000 by default).
 */
import { tx } from './tx';
import type { BeatId, TourFlowId } from './tourLogic';

export type Who = 'kaew' | 'mango';
export type MemeId = 'think' | 'feet' | 'phone' | 'taxi' | 'pigeon' | 'meme_01_toastie' | 'meme_02_sunset' | 'meme_03_mustache' | 'meme_04_vote' | 'meme_05_translate' | 'meme_06_mango' | 'meme_07_coconut' | 'meme_08_balcony' | 'meme_09_join' | 'meme_10_love' | 'meme_11_price' | 'meme_12_paid' | 'meme_13_city';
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
const HELLO: Beat2[] = [
  B('mango', 'hide', 'talk', 'Bangkok humans have 300 friends on LINE…', 'คนกรุงเทพฯ มีเพื่อนในไลน์ 300 คน…'),
  B('kaew', 'joy', 'roll', '*…and eat 7-Eleven toasties alone.* Let’s fix that.', '*…แต่กินโทสต์เซเว่นคนเดียวค่ะ* มาแก้กันนะคะ', 'meme_01_toastie'),
];
/* 13 Dec v4 (founder's pick "The confession"): Kaew thinks it's love, Mango says it's the top-5 friend seat, Kaew turns it to the visitor: same posts as Instagram, paid here.
   ฿1,050 = ฿150 x 7 (the most one member can win in a week). The board on screen shows the daily seats. */
const POST: Beat2[] = [
  B('kaew', 'joy', 'look', 'Welcome! Bangkok *has been waiting for you!*', 'ยินดีต้อนรับค่ะ! กรุงเทพฯ *รอคุณอยู่นะคะ!*', 'meme_10_love'),
  B('mango', 'hide', 'talk', 'Bangkok has 11 million people. *It wasn’t waiting.*', 'กรุงเทพฯ มีคน 11 ล้านคน *ไม่ได้รอใครหรอกครับ*', 'meme_13_city'),
  B('kaew', 'hope', 'roll', 'Your turn: one post or heart and you’re racing. *Win daily: ฿400 shared across 14 places, top prize ฿150.* Mango’s on zero.', 'ตาคุณแล้ว: โพสต์หรือกดหัวใจครั้งเดียวก็ได้ลงแข่ง *รางวัลทุกวัน ฿400 แบ่ง 14 อันดับ ที่ 1 รับ ฿150* มะม่วงยังศูนย์อยู่เลยค่ะ'),
];
/** an invited visitor hears the inviter's name in the first two beats */
const invitePost = (nm: string): (L2 & { meme?: MemeId })[] => [
  // 15 Dec proposal 11(a) (Thai tester: "loves you" read like a dating hook, "you're worth ฿150 to them" like being recruited for someone's
  // prize money): a friend asked you along because Bangkok is better with friends; Mango's deadpan stays, no price tag on the visitor
  { en: `${nm} invited you because *Bangkok is more fun with friends!*`, th: th(`${nm} ชวนคุณมาเพราะ *กรุงเทพฯ สนุกกว่าเมื่อมีเพื่อนค่ะ!*`) },
  { en: `Friends who join together *race together, every day.* I race alone.`, th: th(`เพื่อนที่มาด้วยกัน *ก็แข่งด้วยกันได้ทุกวันครับ* ส่วนผมแข่งคนเดียว`) },
  { en: 'Your turn: one post or heart and you’re racing. *Win daily: ฿400 shared across 14 places, top prize ฿150.* Mango’s on zero.', th: th('ตาคุณแล้ว: โพสต์หรือกดหัวใจครั้งเดียวก็ได้ลงแข่ง *รางวัลทุกวัน ฿400 แบ่ง 14 อันดับ ที่ 1 รับ ฿150* มะม่วงยังศูนย์อยู่เลยค่ะ') },
];
const FACES: Beat2[] = [
  B('mango', 'gasp', 'side', 'Every face here is real. I wore a fake mustache.', 'ทุกหน้าในนี้ของจริงครับ ผมติดหนวดปลอมไป'),
  B('kaew', 'hope', 'roll', 'The app said: *“That’s a mango.”*', 'แอปบอกว่า *“นั่นมะม่วงค่ะ”*', 'meme_03_mustache'),
];
const JOIN: Beat2[] = [
  B('mango', 'hide', 'shrug', 'Joining takes 10 seconds.', 'สมัครแค่ 10 วินาทีครับ'),
  B('kaew', 'hope', 'sad', 'Mango took 40. No thumbs. *Don’t be Mango.*', 'มะม่วงใช้ 40 ค่ะ ไม่มีนิ้วโป้ง *อย่าเป็นมะม่วงนะคะ*', 'meme_09_join'),
];
const ASK: Beat2[] = [
  B('kaew', 'hope', 'look', 'Ask Bangkok anything. Like: best mango sticky rice?', 'ถามกรุงเทพฯ ได้ทุกเรื่องค่ะ เช่น ข้าวเหนียวมะม่วงร้านไหนอร่อยสุด?'),
  B('mango', 'curious', 'side', '*PLEASE don’t.* I have family there.', '*อย่าถามเลยครับ* ผมมีญาติอยู่ที่นั่น', 'meme_06_mango'),
];
const CHAT: Beat2[] = [
  B('mango', 'curious', 'talk', 'You type in Thai, they read it in English.', 'คุณพิมพ์ไทย เขาอ่านเป็นอังกฤษครับ'),
  B('kaew', 'joy', 'side', 'Finally, something that *understands Mango.*', 'ในที่สุด ก็มีอะไร *เข้าใจมะม่วงสักทีค่ะ*', 'meme_05_translate'),
];
const DEALS: Beat2[] = [
  B('mango', 'gasp', 'cam', 'Local deals, no tourist price.', 'ดีลคนท้องถิ่น ไม่ใช่ราคานักท่องเที่ยวครับ'),
  B('kaew', 'joy', 'neutral', 'He still paid ฿200 for a coconut. *He’s a parrot.*', 'แต่เขายังจ่ายมะพร้าว ฿200 ค่ะ *ก็เป็นนกแก้วนี่นะคะ*', 'meme_07_coconut'),
];

/** the steps (9 Dec v3 banter: setup, then the punch; the punch bird's meme pops in). The old v3.1 lines are retired by the founder's approval of the new banter. */
export const STEPS: Record<TourFlowId, Partial<Record<BeatId, Beat2[]>>> = {
  thai: {
    hello: HELLO,
    vote: [B('kaew', 'talk', 'look', 'Rooftop bar or night market? Choose wisely. *People are watching.*', 'รูฟท็อปบาร์ หรือตลาดนัดกลางคืน เลือกดี ๆ นะคะ *มีคนดูอยู่*', 'meme_04_vote')],
    twins: [B('mango', 'curious', 'talk', 'Congrats, you have a twin. *Relax, it’s not me.*', 'ยินดีด้วย คุณมีแฝดแล้วครับ *ใจเย็น ไม่ใช่ผมนะ*')],
    post: POST,
    rewards: [
      B('kaew', 'joy', 'look', 'Post, say hi, earn *Rings.* Weekly prizes ({t}) are a bonus.', 'โพสต์ ทักทาย สะสม *ริงส์* ค่ะ รางวัลรายสัปดาห์ ({t}) เป็นโบนัสนะคะ'),
    ],
    faces: FACES,
    join: JOIN,
  },
  traveller: {
    hello: HELLO,
    post: POST,
    vote: [B('kaew', 'talk', 'look', 'Rooftop bar or night market? Choose wisely. *People are watching.*', 'รูฟท็อปบาร์ หรือตลาดนัดกลางคืน เลือกดี ๆ นะคะ *มีคนดูอยู่*', 'meme_04_vote')],
    twins: [B('mango', 'curious', 'talk', 'Congrats, you have a twin. *Relax, it’s not me.*', 'ยินดีด้วย คุณมีแฝดแล้วครับ *ใจเย็น ไม่ใช่ผมนะ*')],
    rewards: [B('kaew', 'joy', 'look', 'Post, say hi, earn *Rings.* Weekly prizes ({t}) are a bonus.', 'โพสต์ ทักทาย สะสม *ริงส์* ค่ะ รางวัลรายสัปดาห์ ({t}) เป็นโบนัสนะคะ')],
    treasure: DEALS,
    people: CHAT,
    ask: ASK,
    faces: FACES,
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
    const l = script === 'thai' && o.name && i === 0 && id === 'hello' ? inviteHello(o.name) : o.name && id === 'post' ? invitePost(o.name)[i] || b.line : b.line;
    return { w: b.who, t: (lang === 'th' ? l.th : tx(l.en)).replace('{t}', o.tot || '฿3,000'), meme: (l as { meme?: MemeId }).meme || b.meme };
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
  meme_01_toastie: { en: '', th: '' }, meme_02_sunset: { en: '', th: '' }, meme_03_mustache: { en: '', th: '' }, meme_04_vote: { en: '', th: '' }, meme_05_translate: { en: '', th: '' },
  meme_06_mango: { en: '', th: '' }, meme_07_coconut: { en: '', th: '' }, meme_08_balcony: { en: '', th: '' }, meme_09_join: { en: '', th: '' },
  meme_10_love: { en: '', th: '' }, meme_11_price: { en: '', th: '' }, meme_12_paid: { en: '', th: '' }, meme_13_city: { en: '', th: '' },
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
