/** Reply-type detector for the parrot chat (runs on what the member wrote, English and Thai). Pure, no I/O. */
import type { QTopic, ReplyKind } from './lines';

const THAI_DIGIT = /[๐-๙]/g;
const FULL_DIGIT = /[０-９]/g;
const foldDigits = (s: string) => s.replace(THAI_DIGIT, (c) => String(c.charCodeAt(0) - 0x0e50)).replace(FULL_DIGIT, (c) => String(c.charCodeAt(0) - 0xff10));
/** NOT NFKC: it splits the Thai sara am into two code points and the Thai words below would never match */
const foldWide = (s: string) => s.replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
const clean = (s: string) => foldDigits(foldWide((s || '').normalize('NFC').replace(/[\u200b-\u200d\ufeff]/g, ''))).toLowerCase().trim();

const PERSONAL = [
  /(?:\d[\s\-.()]?){6,}/,                                              // a phone-number-like run of 6+ digits
  /@/,
  /\bline\s*(?:id|:)|\bmy\s+line\b|\badd\s+(?:me\s+)?(?:on\s+)?line\b|ไลน์|ไอดีไลน์|ไอดี\s*line|\bline@/,
  /\b(?:whats\s?app|telegram|instagram|insta|ig|facebook|messenger|wechat|snap(?:chat)?)\s*(?:id|:|is|me)\b|\bmy\s+(?:ig|insta|number|phone|email|whatsapp|snap)\b|\bphone\s+number\b|\bgive\s+me\s+your\s+(?:number|line|ig)\b/,
  /เบอร์|อินสตา|เฟส(?:บุ๊ก|บุ๊ค)?|ทักไลน์|แอดไลน์|ขอไลน์|ขอเบอร์|อีเมล/,
  /https?:\/\/|www\.|\.com\b|\.co\b/,
];
const RUDE = [
  /\b(?:fuck\w*|shit\w*|bitch\w*|stupid|idiot|dumb\w*|ugly|shut\s*up|stfu|asshole|bastard|moron|loser|trash|suck\w*|piss\s*off|screw\s*you|dick\w*|crap|retard\w*|go\s+away|go\s+to\s+hell)\b/,
  /เหี้ย|ห่า|ควาย|โง่|ไอ้บ้า|ไอ้สัตว์|สัตว์นรก|ปัญญาอ่อน|กวนตีน|หน้าด้าน|ไปตาย|หุบปาก|น่ารำคาญ|เลวมาก|ไอ้เลว|ระยำ|ส้นตีน|ชาติหมา|ไอ้ขี้|สัส|มึงมัน|ไอ้ห่า/,
];
const BOT = [
  /\b(?:bot|robot|chat\s?bot|chat\s?gpt|a\.?i\.?)\b/,
  /\b(?:are|r)\s+(?:you|u)\s+(?:a\s+|an\s+)?(?:real|human|actual|person|fake|scam|alive)/,
  /\b(?:real|actual)\s+(?:person|human)\b|\bis\s+this\s+real\b|\bam\s+i\s+(?:talking|chatting)\s+to\s+(?:a\s+)?(?:real|human|person)/,
  /บอท|หุ่นยนต์|เอไอ|คนจริง|คนรึเปล่า|คนหรือเปล่า|คนหรือบอท|ของจริงไหม|ตัวจริงไหม/,
];
const FLIRTY = [
  /\b(?:cute|beautiful|pretty|handsome|gorgeous|sexy|hottie|date|dating|girlfriend|boyfriend|are\s+you\s+single|crush|babe|baby|darling|marry\s+me|kiss\w*|love\s+(?:you|u)|luv\s+u|i\s+like\s+(?:you|u)|miss\s+you|send\s+(?:me\s+)?(?:a\s+)?(?:pic|photo|selfie|nudes?)\w*|you(?:'|’)?re\s+hot|u\s+hot|so\s+hot|hot\s+(?:girl|guy|babe))\b/,
  /น่ารัก|สวย|หล่อ|แฟน|เดท|โสด|จีบ|รักนะ|รักคุณ|รักเธอ|คิดถึง|ชอบเธอ|ชอบคุณ|เซ็กซี่|ส่งรูป|ขอรูป|รูปหน่อย|อยากเจอ|เป็นแฟน/,
];
const QUESTION = [
  /[?？]/,
  /อะไร|ไหม|มั้ย|ยังไง|อย่างไร|ทำไม|ที่ไหน|กี่|ใคร|เมื่อไหร่|เมื่อไร|เท่าไหร่|เท่าไร|หรือเปล่า|รึเปล่า|เหรอ|หรอ(?!\S)/,
  /^(?:what|why|how|where|who|when|which|do|does|did|are|is|can|could|would)\b/,
];
const GREETING = /^(?:h+i+|he+y+|hello+|hiya|yo+|sup|howdy|good\s+(?:morning|evening|afternoon|day)|sawa+d+e+e*|sa+wa+t+d+i+|สวัสดี|หวัดดี|ดีจ้า|ดีค่ะ|ดีครับ|ดีคับ|ว่าไง|เฮ้|ฮัลโหล|ฮัลโล|ไฮ|เฮลโล)/;

const any = (res: RegExp[], t: string) => res.some((r) => r.test(t));

/** letters (any script) left after dropping emoji, digits and punctuation */
const letterCount = (t: string) => (t.match(/[\p{L}\p{M}]/gu) || []).length;

/** Order matters: personal info first (never echoed), then rude, "are you a bot", flirty, a question, a greeting, a very short / emoji-only line, else normal. */
export function detectReply(raw: string): ReplyKind {
  const t = clean(raw);
  if (any(PERSONAL, t)) return 'personal';
  if (any(RUDE, t)) return 'rude';
  if (any(BOT, t)) return 'bot';
  if (any(FLIRTY, t)) return 'flirty';
  if (any(QUESTION, t)) return 'question';
  if (GREETING.test(t) && letterCount(t) <= 24) return 'greeting';
  if (letterCount(t) <= 2) return 'short';
  return 'normal';
}

/** what a question asks about (so the parrot can answer it before the next beat) */
export function questionTopic(raw: string): QTopic {
  const t = clean(raw);
  if (/your\s+name|ur\s+name|called\b|ชื่อ/.test(t)) return 'name';
  if (/how\s+old|your\s+age|ur\s+age|อายุ|กี่ขวบ|กี่ปี/.test(t)) return 'age';
  if (/how\s+are\s+(?:you|u)|how(?:'|’)?s\s+your|how\s+is\s+your|how\s+r\s+u|how\s+was\s+your|เป็นไงบ้าง|เป็นยังไงบ้าง|สบายดี|วันนี้เป็น|ทำอะไรอยู่/.test(t)) return 'how';
  if (/what\s+do\s+you\s+do|your\s+job|ur\s+job|for\s+work|do\s+you\s+work|ทำงาน|อาชีพ/.test(t)) return 'job';
  if (/\bwhere\b|\bfrom\b|\blive\b|ที่ไหน|อยู่ไหน|แถวไหน|มาจาก|ย่านไหน/.test(t)) return 'where';
  if (/\bwhy\b|how\s+come|made\s+you|ทำไม|เพราะอะไร/.test(t)) return 'why';
  return 'generic';
}

/** Thai script in the member's own line: the parrot answers in Thai even when the app is in English */
export const hasThai = (s: string) => /[฀-๿]/.test(s || '');
