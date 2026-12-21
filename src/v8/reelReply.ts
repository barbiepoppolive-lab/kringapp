/**
 * "Reply to this Reel" (founder 3 Dec, variant C, mock reel_reply_mock/variant_C_*): Say hi on a Reel opens a sheet with the Reel card,
 * 4 one-tap stickers and an optional one-line message. The server keeps the sticker as a code (m285 kr8_reel_hello), so each side
 * reads it in their own language. One language at a time: Thai mode = Thai only, every other mode = English only.
 */
import { tx } from './tx';
export type StickerCode = 'yum' | 'where' | 'take' | 'hi';
export const STICKERS: { code: StickerCode; emoji: string }[] = [
  { code: 'yum', emoji: '😋' }, { code: 'where', emoji: '📍' }, { code: 'take', emoji: '🙌' }, { code: 'hi', emoji: '👋' },
];
const LABEL: Record<'en' | 'th', Record<StickerCode, string>> = {
  en: { yum: 'Yum!', where: 'Where is this?', take: 'Take me next time!', hi: 'Hi from Kring!' },
  th: { yum: 'แซ่บ!', where: 'ที่ไหนอะ?', take: 'คราวหน้าพาไปด้วย!', hi: 'หวัดดีจากกริ๊ง!' },
};
const th = (lang: string) => lang === 'th';
export const isSticker = (s: unknown): s is StickerCode => typeof s === 'string' && STICKERS.some((x) => x.code === s);
export const stickerEmoji = (code: string | null | undefined) => STICKERS.find((x) => x.code === code)?.emoji || '';
export const stickerLabel = (lang: string, code: string | null | undefined) => (isSticker(code) ? (th(lang) ? LABEL.th[code] : tx(LABEL.en[code])) : '');
/**
 * The first message of a Reel reply is stored as "<emoji>" or "<emoji> <line>" (language-neutral). Shown to a reader: the sticker in
 * their own language + the line. Returns null when the body is not a sticker message.
 */
export function stickerBody(lang: string, code: string | null | undefined, body: string): { label: string; emoji: string; line: string } | null {
  const e = stickerEmoji(code);
  if (!e || !body.startsWith(e)) return null;
  return { label: stickerLabel(lang, code), emoji: e, line: body.slice(e.length).trim() };
}

/** the name on the sheet and the toast: the first two words ("Happy Linn Linn แฮปปี้หลินหลิน" → "Happy Linn") */
export const rrShortName = (name: string) => (name || '').trim().split(/\s+/).slice(0, 2).join(' ') || name;

/** all copy, one language */
/** 22 Dec: zh / hi / ja / ko read the English table through tx() */
export function rrTx(lang: string) { const r = rrTx0(lang); return th(lang) ? r : tx(r); }
function rrTx0(lang: string) {
  const T = th(lang);
  return T ? {
    title: 'ตอบรีลนี้', replyingTo: (n: string) => `ตอบกลับรีลของ ${n}`, sub: 'แตะครั้งเดียวส่งเลย เขาจะเห็นเป็นภาษาของเขาเอง',
    add: 'เพิ่มข้อความสั้น ๆ (ไม่ใส่ก็ได้)', send: 'ส่ง',
    rule: (left: number) => [`ทักได้ 1 ข้อความ · เมื่อเขาตอบ แชตจะเปิด · `, `วันนี้เหลือ ${left} ครั้ง`],
    limT: (n: number) => `วันนี้ทักครบ ${n} คนแล้ว`, limS: 'พรุ่งนี้ทักใหม่ได้ ยังกดถูกใจและบันทึกได้นะ',
    offT: (n: string) => `${n} ปิดการตอบรีลไว้`, offS: 'ยังกดถูกใจ บันทึก หรือทักทายจากโปรไฟล์ได้นะ', offHi: 'ทักทายจากโปรไฟล์',
    sent: (n: string) => `ส่งถึง ${n} แล้ว · ปกติตอบภายในไม่กี่ชั่วโมง`,
    pick: 'เลือกสติกเกอร์ก่อนนะ', close: 'ปิด', sayHi: 'ทักทาย',
    // the poster's side
    replied: (n: string) => `${n} ตอบรีลของคุณ`, reviewTitle: (i: number, n: number) => `ตอบรีลของคุณ (${i} จาก ${n})`,
    hiTitle: (i: number, n: number) => `ทักทายคุณ (${i} จาก ${n})`, yourReel: (d: string) => `รีลของคุณ · ${d}`, theirReel: (n: string) => `รีลของ ${n}`,
    chips: ['สวัสดี! ดีใจที่ทักมานะ 👋', 'เดี๋ยวบอกพิกัดให้นะ 📍', 'ขอบคุณนะ! 🙏'],
    toggle: 'เปิดให้ตอบรีลของฉัน', block: 'บล็อก', report: 'รายงาน',
    saidHi: (n: number) => `${n} คนทักทายคุณ`,
  } : {
    title: 'Reply to this Reel', replyingTo: (n: string) => `Replying to ${n}’s Reel`, sub: 'One tap sends it. They see it in their own language.',
    add: 'Add one line (optional)', send: 'Send',
    rule: (left: number) => ['1 hello · when they reply, chat opens · ', `${left} left today`],
    limT: (n: number) => `You’ve said hi to ${n} people today`, limS: 'More tomorrow. You can still like and save.',
    offT: (n: string) => `${n} has Reel replies off`, offS: 'You can still like, save, or say hi from their profile.', offHi: 'Say hi from profile',
    sent: (n: string) => `Sent to ${n} · usually replies in a few hours`,
    pick: 'Pick a sticker first', close: 'Close', sayHi: 'Say hi',
    replied: (n: string) => `${n} replied to your Reel`, reviewTitle: (i: number, n: number) => `Replied to your Reel (${i} of ${n})`,
    hiTitle: (i: number, n: number) => `Said hi (${i} of ${n})`, yourReel: (d: string) => `Your Reel · ${d}`, theirReel: (n: string) => `${n}’s Reel`,
    chips: ['Hi! Nice to hear from you 👋', 'I’ll tell you the spot 📍', 'Thanks! 🙏'],
    toggle: 'Replies on my Reels', block: 'Block', report: 'Report',
    saidHi: (n: number) => (n === 1 ? '1 person said hi' : `${n} people said hi`),
  };
}

/** server error code → a short line in the member's language (null = use the app's general message) */
export function rrError(lang: string, code: string): string | null {
  const T = th(lang);
  switch (code) {
    case 'REPLIES_OFF': return T ? 'เขาปิดการตอบรีลไว้' : tx('Reel replies are off for this person');
    case 'DAILY_LIMIT': return T ? 'วันนี้ทักครบ 15 คนแล้ว พรุ่งนี้ทักใหม่ได้' : tx('You’ve said hi to 15 people today. More tomorrow.');
    case 'BAD_TEXT': return T ? 'ข้อความนี้ส่งไม่ได้ ห้ามใส่เบอร์โทร ไอดี LINE หรือลิงก์' : tx('That line can’t be sent: no phone numbers, LINE IDs or links.');
    case 'NO_LINKS': return T ? 'ห้ามใส่ลิงก์ในข้อความแรกนะ' : tx('Links can’t go in a first hello.');
    case 'NO_POST': return T ? 'รีลนี้ไม่มีแล้ว' : tx('This Reel is no longer here.');
    case 'BAD_STICKER': return T ? 'เลือกสติกเกอร์ก่อนนะ' : tx('Pick a sticker first');
    default: return null;
  }
}
