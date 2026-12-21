/**
 * Kring Helper (18 Nov 2026, founder approved Help design "B · Chat-first").
 * 18 FAQs (Thai + English, checked against the live code) and a tiny client-side matcher:
 * each FAQ has Thai keywords (substring, spaces ignored) and English keywords (word-start match; "!" = whole word only).
 * Best score ≥ MATCH_MIN wins; otherwise "not sure" + Talk to the team.
 */
import { tx } from './tx';
import { RISING50_ON, RISING_NAME } from './risingName';
import { RINGS, fmtBaht, ringsRules, sumBaht, weeklyLadder, type RingsRules } from './rewardsConfig';
import { cashMinDefault } from './d2Switch';

export type HelpCat = 'start' | 'rings' | 'codes' | 'safe' | 'acct';
export interface HelpFaq {
  id: string; cat: HelpCat;
  qTh: string; qEn: string; aTh: string; aEn: string;
  /** short label for a quick-reply chip */
  chipTh?: string; chipEn?: string;
  /** [keyword, weight] */
  th: [string, number][]; en: [string, number][];
}

// T-392: no reply-time promise (nothing in the app guarantees one); the reply comes in the member's Kring Team chat
export const HELP_TEAM_PROMISE = { th: 'ทีมงานตอบกลับในแชทนี้ภายใน 1 ชั่วโมงครับ', en: 'The team replies in this chat within 1 hour' };
export const HELP_EMAIL = 'ops@kringapp.com';

const HELP_FAQS_ALL: HelpFaq[] = [
  // ── start ──
  { id: 'face_why', cat: 'start', qTh: 'ทำไมต้องยืนยันใบหน้า?', qEn: 'Why do I need the face check?', chipTh: 'ทำไมต้องยืนยันใบหน้า?', chipEn: 'Why the face check?',
    // 21 Nov (founder): the face check makes your and your friends' Rings count in full (no longer "only to claim a prize")
    aTh: 'เพื่อให้ริงของคุณและเพื่อนนับเต็ม กริ๊ง! เป็นของคนจริง หนึ่งคน หนึ่งบัญชี และรางวัลไม่ถูกรับซ้ำ ใช้เวลาแค่ราว 10 วินาที',
    aEn: 'So your and your friends’ Rings count in full. Kring is for real people, one person, one account, so the same person can’t claim a prize twice. It takes about 10 seconds.',
    th: [['ยืนยันใบหน้า', 3], ['สแกนหน้า', 3], ['ทำไมต้องยืนยัน', 3], ['ยืนยันตัวตน', 2], ['ยืนยัน', 1], ['เซลฟี่', 1], ['ใบหน้า', 1]],
    en: [['why verify', 3], ['why face', 3], ['why the face', 3], ['why do i have to verif', 3], ['why do i need', 2], ['face check', 2], ['face scan', 2], ['verif', 1], ['selfie', 1]] },
  { id: 'face_privacy', cat: 'start', qTh: 'รูปหน้าของฉันถูกส่งออกจากมือถือไหม?', qEn: 'Does my face photo leave my phone?',
    // T-392 (PDPA): true to the code. Pass/block send only the face code; need_photo (0092) and the simple path (0082) upload ONE selfie
    // for the team; reviewed selfies are queued for deletion 30 days after the review (0081 kr8_verify_selfies_expire, nightly 0075 job)
    aTh: 'ส่วนใหญ่ไม่ออก การตรวจทำบนมือถือของคุณ และกริ๊ง! เก็บแค่ “รหัสใบหน้า” ที่เป็นตัวเลข ไว้เช็กว่าหนึ่งคนมีบัญชีเดียว แต่ถ้าระบบยังไม่แน่ใจ หรือมือถือตรวจเองไม่ได้ เราจะส่งเซลฟี่ 1 รูปให้ทีมงานดู แล้วลบทิ้งราว 30 วันหลังตรวจเสร็จ ลบข้อมูลใบหน้าเองได้ทุกเมื่อที่ การตั้งค่า ',
    aEn: 'Usually not. The check runs on your phone, and Kring keeps a face code (numbers) to keep it one person, one account. If the check is unsure, or your phone can’t run it, one selfie goes to our team to look at, and we delete it about 30 days after the review. You can delete your face data in Settings any time.',
    th: [['ออกจากมือถือ', 3], ['ส่งออก', 2], ['เก็บรูป', 3], ['เก็บหน้า', 3], ['รูปหน้า', 2], ['ความเป็นส่วนตัว', 2], ['ปลอดภัยไหม', 2], ['เก็บไว้ไหม', 2], ['ใครเห็น', 2]],
    en: [['leave my phone', 3], ['leave the phone', 3], ['leaves my phone', 3], ['privacy', 2], ['private', 1], ['store', 2], ['stored', 2], ['keep my face', 3], ['face photo', 2], ['upload', 1], ['safe', 1], ['who can see my face', 3]] },
  { id: 'face_fail', cat: 'start', qTh: 'ยืนยันใบหน้าไม่ผ่าน ทำยังไงดี?', qEn: 'The face check didn’t work. What now?',
    aTh: 'ใส่รูปหน้าชัด ๆ บนการ์ดก่อน แล้วไปที่ที่แสงสว่าง มองกล้อง หันหน้านิดหน่อย แล้วกะพริบตา ลองได้วันละ 3 ครั้ง ถ้ากล้องไม่ขึ้นในแอป LINE หรือ IG ให้เปิดใน Chrome หรือ Safari ',
    aEn: 'Add a clear face photo to your card first. Then find good light, look at the camera, turn your head a little and blink. 3 tries a day. If the camera won’t start inside LINE or Instagram, open Kring in Chrome or Safari.',
    th: [['ไม่ผ่าน', 3], ['หน้าไม่ผ่าน', 3], ['สแกนไม่ผ่าน', 3], ['กล้องไม่ขึ้น', 3], ['กล้องไม่เปิด', 3], ['กล้อง', 2], ['กะพริบ', 2], ['ล้มเหลว', 2], ['ยืนยันไม่ได้', 3], ['สแกนไม่ได้', 3]],
    en: [['didn\'t work', 2], ['didnt work', 2], ['not working', 2], ['doesn\'t work', 2], ['fail', 3], ['camera', 2], ['blink', 2], ['won\'t start', 2], ['error', 1], ['tries', 1], ['stuck', 1]] },
  { id: 'face_taken', cat: 'start', qTh: 'ขึ้นว่า “หน้านี้อยู่ในบัญชี Kring อื่นแล้ว”', qEn: 'It says “This face is already on another Kring account”',
    aTh: 'หนึ่งคนใช้ได้หนึ่งบัญชี ถ้าคิดว่าเป็นความผิดพลาด กด “คุยกับทีมงาน” ด้านล่าง แล้วเราจะช่วยดูให้',
    aEn: 'One person, one account. If you think it’s a mistake, tap “Talk to the team” below and we’ll sort it out.',
    th: [['บัญชีอื่น', 3], ['อยู่ในบัญชี', 2], ['สองบัญชี', 3], ['บัญชีซ้ำ', 3], ['หน้าซ้ำ', 3], ['ซ้ำ', 1]],
    en: [['another account', 3], ['another kring account', 3], ['already on', 2], ['already used', 2], ['two accounts', 3], ['duplicate', 3], ['old account', 2], ['same face', 2]] },
  // 8 Dec (founder-approved anti Ring-farming): accounts, phones and prizes. Same text as the Fair play page (fairPlay.ts) and the public site
  { id: 'fair_phone', cat: 'safe', qTh: 'กติกาเรื่องหลายบัญชีและมือถือเครื่องเดียวกัน', qEn: 'Can I have two accounts or share a phone? (Fair play rules)', chipTh: 'กติกาแฟร์เพลย์', chipEn: 'Fair play rules',
    aTh: 'หนึ่งคน หนึ่งบัญชี ถ้ามีหลายบัญชีใช้บนมือถือเครื่องเดียวกัน เฉพาะบัญชีที่มีริงมากที่สุดที่รับรางวัลได้ (ท็อป 8 รายสัปดาห์ และท็อป 3 รายวัน) บัญชีอื่นยังใช้แอปกริ๊ง!ได้ตามปกติ แต่ไม่ได้รางวัล และบัญชีบนมือถือเครื่องเดียวกันไม่ได้ริงจากกัน (ชวนเพื่อน ริงจากเพื่อน ตอบคำทักทาย โหวตคำตอบ เปิดหน้ากับแฝดโหวต) การสแกนหน้าต้องเป็นหน้าของคุณเอง ถ้าบัญชีของคุณถูกพักจากรางวัล ทีมงานจะส่งข้อความหาคุณในแชททีมกริ๊ง ใช้บัญชีนั้นบนมือถือของตัวเอง แล้วกด “คุยกับทีมงาน” ให้เราตรวจให้ได้เลย อ่านกติกาทั้งหมด: https://kringapp.com/app/?page=fairplay',
    aEn: 'One person, one account. If more than one account is used on the same phone, only the account with the most Rings keeps the prize spot (a seat in the top 8 weekly or top 3 daily prizes). The others stay on Kring but sit out the prizes. Accounts on one phone also do not earn Rings from each other (invites, friend Rings, hello replies, backed answers, face reveals). Your face check must be your own face. If your account is paused from prizes, we write to you in your Kring Team chat: use that account on your own phone, then tap “Talk to the team” and we will check it. All the rules: https://kringapp.com/app/?page=fairplay',
    th: [['หลายบัญชี', 3], ['สองบัญชี', 3], ['บัญชีที่สอง', 3], ['มือถือเครื่องเดียว', 3], ['มือถือเดียวกัน', 3], ['ใช้มือถือร่วม', 3], ['พักรางวัล', 3], ['ถูกพัก', 3], ['ไม่ได้รางวัล', 2], ['แฟร์เพลย์', 3], ['กติกา', 1], ['ปั๊มริง', 3]],
    en: [['two accounts', 3], ['second account', 3], ['2 accounts', 3], ['more than one account', 3], ['multiple accounts', 3], ['same phone', 3], ['share a phone', 3], ['shared phone', 3], ['one phone', 3], ['my phone', 1], ['paused', 3], ['no prize', 2], ['not eligible', 2], ['fair play', 3], ['fairplay', 3], ['rules', 1], ['farming', 3], ['cheat', 2]] },
  // ── rings ──
  // 30 Nov (founder, rules v3 + audit item 8 decision): every way to earn Rings, nothing hidden; no amounts beyond Rings here except the in-app prizes
  { id: 'rings_what', cat: 'rings', qTh: 'ริงคืออะไร เก็บยังไง?', qEn: 'What are Rings and how do I get them?', chipTh: 'ริงคืออะไร?', chipEn: 'What are Rings?',
    aTh: 'ริงคือคะแนนประจำสัปดาห์ของคุณ ภารกิจรายวัน: รีลที่มีคุณอยู่ในนั้น +5 · รีลวิวหรือรูป +3 · รูปประจำวัน +2 · ตอบ ถาม BKK +3 · โหวต +1 · ดูรีลครบ 3 คลิป +1 · ครบทุกอย่าง +2 เพื่อน: +25 ตอนเพื่อนสมัครผ่านลิงก์ของคุณและสแกนหน้าผ่าน +5 ตอนเพื่อนโพสต์ครั้งแรก เพื่อนได้ +10 (นับได้วันละ 5 คน · ชวนครบ 3 คนในสัปดาห์เดียว โบนัส +30) รีลของคุณ: ไลก์ +1 · เซฟ +3 · คนเปิดลิงก์ที่คุณแชร์ +5 (สูงสุดวันละ 10) นักท่องเที่ยวที่ยืนยันแล้วนับ 2 เท่า โบนัส: 3 อันดับแรกของวัน +10/+6/+3 ตอน 23:59 ไต่อันดับไวสุด +5 และคำตอบ ถาม BKK ที่มีประโยชน์ที่สุดหรือฮาที่สุด +5 ตอน 2 ทุ่ม',
    aEn: 'Rings are your weekly score. Daily tasks: a Reel with you in it +5 · a scenery Reel or a photo +3 · photo of the day +2 · an Ask BKK answer +3 · vote +1 · watch 3 Reels +1 · all done +2. Friends: +25 when a friend joins with your link and passes the face check, +5 more at their first post, your friend gets +10 (up to 5 friends a day · 3 friends in a week = +30 bonus). Your Reels: like +1 · save +3 · each open of your shared link +5 (up to 10 a day); a verified traveller counts ×2. Bonuses: the day’s top 3 get +10/+6/+3 at 23:59, the biggest climber +5, and the most helpful or funniest Ask BKK answer +5 at 8pm.',
    th: [['ริงคือ', 3], ['ริงคืออะไร', 3], ['เก็บริง', 3], ['ได้ริง', 2], ['ริง', 2], ['คะแนน', 2], ['นับยังไง', 1]],
    en: [['what are rings', 3], ['what is a ring', 3], ['ring', 2], ['points', 2], ['score', 2], ['get rings', 2], ['earn', 1], ['how are rings', 2], ['rings work', 3], ['how do rings', 3]] },
  { id: 'friend_rings', cat: 'rings', qTh: 'ชวนเพื่อนได้ริงยังไง?', qEn: 'How do friends earn me Rings?', chipTh: 'ชวนเพื่อน', chipEn: 'Invite friends',
    aTh: 'แชร์ลิงก์ส่วนตัวของคุณ (กด ชวนเพื่อน) +25 ริง เมื่อเพื่อนสมัครผ่านลิงก์ของคุณและสแกนหน้าผ่าน และอีก +5 เมื่อเพื่อนโพสต์ครั้งแรก เพื่อนของคุณได้ +10 นับได้วันละ 5 คน · ชวนครบ 3 คนในสัปดาห์เดียว โบนัส +30 ลิงก์จากแคมเปญที่จ้างไม่นับ',
    aEn: 'Share your personal link (tap Invite a friend). +25 Rings when a friend joins with your link and passes the face check, and +5 more at their first post. Your friend gets +10. Up to 5 friends a day count. Invite 3 friends in one week for a +30 bonus. Paid campaign links don’t count.',
    th: [['ชวนเพื่อน', 3], ['ลิงก์ชวน', 3], ['เพื่อนสมัคร', 3]], en: [['invite', 3], ['friend', 2], ['referral', 3], ['bring friends', 3]] },
  { id: 'connectors', cat: 'rings', qTh: 'คอนเนคเตอร์คืออะไร?', qEn: 'What is Kring Connectors?', chipTh: 'คอนเนคเตอร์', chipEn: 'Connectors',
    // m305 (founder 5 Dec): the friend rule changes on Mon 7 Dec 00:00 Bangkok; read at the moment the answer is shown
    aTh: 'บอร์ดที่สองของทุกสัปดาห์ จัดอันดับตามจำนวนเพื่อนที่คุณชวนมา เพื่อนจะนับเมื่อสมัครผ่านลิงก์ส่วนตัวของคุณและทำ Daily set ครบหนึ่งครั้ง ทุกคนที่เพิ่มมา +25 ริง ชวน 3 คนขึ้นไปจึงเข้าชิงรางวัลบอร์ดนี้ ผู้ชนะ 4 อันดับแรกดูรางวัลได้ในแอปที่บอร์ด → คอนเนคเตอร์ และคุณชนะได้ทั้งสองบอร์ด',
    aEn: 'The second board every week, ranked by the friends you bring. A friend counts when they join via your personal link and finish the Daily set once. Every friend is +25 Rings. Bring 3 or more to be in the race. The top 4 win prizes, shown in the app under board → Connectors. You can win both boards.',
    th: [['คอนเนคเตอร์', 3], ['เพื่อนที่ใช้งานจริง', 3], ['บอร์ดชวนเพื่อน', 3]], en: [['connector', 3], ['connectors', 3], ['active friend', 3]] },
  { id: 'rising50', cat: 'rings', qTh: `${RISING_NAME.th} คืออะไร?`, qEn: `What is ${RISING_NAME.en}?`, chipTh: RISING_NAME.th, chipEn: RISING_NAME.en,
    aTh: `โปรพิเศษสำหรับคนสมัครใหม่สัปดาห์นี้! 🎉 แค่สแกนหน้าผ่าน แล้วเก็บให้ครบ 50 ริง รับโค้ดรางวัล ฿50 ไปเลย (จำกัด 10 คนแรก) รางวัลเข้าหน้ารางวัลภายใน 5 นาทีหลังครบ 50 ริง ส่วนใครสมัครก่อนหน้านี้ ชวนเพื่อนมาล่าด้วยกันได้!`,
    aEn: `For members who joined Kring this week. The first 10 new members to reach 50 Rings in their first week each get a prize code (face check needed). Joined earlier? Invite a friend to race. The prize shows in Rewards within about 5 minutes of reaching 50. See the race under board → ${RISING_NAME.en}.`,
    th: [['ล่า 50', 4], ['50 ริง', 3], ['grab', 2]], en: [['50 rings', 3], ['rising 50', 3], ['weekly 50', 3], ['grab', 2]] },
  { id: 'photo_task', cat: 'rings', qTh: 'รูปประจำวันคืออะไร?', qEn: 'What is today’s photo?', chipTh: 'รูปประจำวัน', chipEn: 'Today’s photo',
    aTh: 'วันละ 1 รูปจากสถานที่จริงในกรุงเทพฯ ได้สูงสุด +5 ริง (+3 จากภารกิจโพสต์ ถ้าวันนั้นยังไม่ได้โพสต์รีล และ +2 จากรูปประจำวัน) ได้อัตโนมัติ ไม่ต้องเห็นหน้าก็ได้ ถ่ายด้านหลัง ด้านข้าง หรือลุคของคุณ (ไม่รับภาพแคปจอ รูปอาหารล้วน หรือรูปจากเน็ต) รูปขึ้นบนโปรไฟล์ทันที และรูปที่สวยอาจได้ขึ้นฟีดหลัก',
    aEn: 'One photo a day at a real Bangkok spot gives up to +5 Rings, added automatically: +3 for the post task if you haven’t posted a Reel that day, and +2 for photo of the day. Your face is optional: your back, your side or your outfit (no screenshots, food-only or internet photos). It shows on your profile at once, and the best ones go on the main feed.',
    th: [['รูปประจำวัน', 3], ['โพสต์รูป', 3], ['ลงรูป', 3], ['รูป', 1]], en: [['photo', 3], ['picture', 2], ['daily photo', 3]] },
  { id: 'ask_award', cat: 'rings', qTh: 'รางวัล ถาม BKK คืออะไร?', qEn: 'What are the Ask BKK awards?', chipTh: 'รางวัล ถาม BKK', chipEn: 'Ask BKK awards',
    aTh: 'ทุกวันตอน 2 ทุ่ม คำตอบที่มีประโยชน์ที่สุด (❤️ 💯) และฮาที่สุด (😂) ได้คนละ +5 ริง โหวตนับเฉพาะสมาชิกที่ยืนยันใบหน้าแล้ว คำตอบต้องยาว 40 ตัวอักษรขึ้นไป ได้สูงสุด 2 รางวัลต่อสัปดาห์ การกดอีโมจิไม่ได้ริง',
    aEn: 'Every day at 8pm the most helpful (❤️ 💯) and the funniest (😂) answer win +5 Rings each. Only face-checked members’ votes count, the answer needs 40+ characters, and you can win up to 2 a week. Reacting itself gives no Rings.',
    th: [['รางวัล ถาม', 3], ['ฮาที่สุด', 3], ['มีประโยชน์ที่สุด', 3], ['รางวัลคำตอบ', 3]], en: [['award', 3], ['funniest', 3], ['most helpful', 3]] },
  { id: 'newcomers', cat: 'rings', qTh: 'ลีกน้องใหม่ กับป้ายดาวรุ่ง คืออะไร?', qEn: 'What is the Newcomers league?', chipTh: 'ลีกน้องใหม่', chipEn: 'Newcomers league',
    aTh: 'บอร์ดเล็กสำหรับคนที่เข้าร่วมสัปดาห์นี้ ใช้ริงเดียวกับบอร์ดหลัก 3 อันดับแรกได้ป้าย “ดาวรุ่ง” บนโปรไฟล์ตลอดสัปดาห์ถัดไป',
    aEn: 'A small board for members who joined this week, with the same Rings as the main board. The top 3 get the Rising Local tag on their profile for the next week.',
    th: [['น้องใหม่', 3], ['ดาวรุ่ง', 3], ['ลีก', 2]], en: [['newcomer', 3], ['rising local', 3], ['league', 2]] },
  { id: 'bestie', cat: 'rings', qTh: 'สตรีคเพื่อนซี้คืออะไร?', qEn: 'What is a bestie streak?', chipTh: 'สตรีคเพื่อนซี้', chipEn: 'Bestie streak',
    aTh: 'เพื่อนที่ติดตามกันและกันเริ่มสตรีคด้วยกันได้ ทุกวันที่ทั้งคู่ทำภารกิจอย่างน้อย 1 อย่าง สตรีคจะเพิ่ม 1 วัน ถ้าพลาดวันนึงสตรีคจะเริ่มใหม่ สตรีคไม่ได้ริง',
    aEn: 'Friends who follow each other can start a streak. Each day you both do at least one task, it grows by a day; miss a day and it starts again. Streaks give no Rings.',
    th: [['สตรีค', 3], ['เพื่อนซี้', 3]], en: [['streak', 3], ['bestie', 3]] },
  { id: 'b5', cat: 'rings', qTh: 'กรุงเทพฯ ตอน 5 โมงเย็น คืออะไร?', qEn: 'What is Bangkok at 5?', chipTh: '5 โมงเย็น', chipEn: 'Bangkok at 5',
    aTh: 'ทุกวัน 5 โมงเย็นถึง 1 ทุ่ม โพสต์คลิป 10 วินาทีว่าตอนนี้อยู่ที่ไหน ไม่ต้องเห็นหน้า ไม่ต้องตัดต่อ เมื่อผ่านการตรวจจะขึ้นแถว 5 โมงเย็น และได้ +1 ริงในภารกิจ',
    aEn: 'Every day from 5 to 7pm, post a 10-second clip of where you are, with no face needed and no editing. Once it passes the check it joins the 5pm row and gives +1 Ring in your tasks.',
    th: [['5 โมง', 3], ['ห้าโมง', 3]], en: [['bangkok at 5', 3], ['5pm', 3]] },
  { id: 'orb', cat: 'rings', qTh: 'ดูอันดับประจำสัปดาห์ได้ที่ไหน?', qEn: 'Where is the weekly board?', chipTh: 'อันดับของฉัน', chipEn: 'My rank',
    aTh: 'ที่แท็บ ฉัน ตรงวงกลมเรืองแสงมุมขวาบน จะเห็นอันดับสัปดาห์นี้และอีกกี่ริงถึงอันดับถัดไป แตะเพื่อเปิดบอร์ด ดูได้ด้วยว่าแต่ละคนได้ริงมาจากไหน',
    aEn: 'In Me, the glowing circle at the top right shows your rank this week and the Rings to the next rank. Tap it for the board, where you can see how anyone got their Rings.',
    th: [['อันดับ', 2], ['บอร์ด', 2], ['ลีดเดอร์บอร์ด', 3]], en: [['leaderboard', 3], ['my rank', 3], ['board', 1]] },
  { id: 'rings_line', cat: 'rings', qTh: 'อันดับตัดสินยังไง? ริงมาจากไหน?', qEn: 'How is my rank decided? Where do Rings come from?',
    aTh: 'การเปิดลิงก์จาก LINE การเปิดเองจากมือถือของคุณ และบอทพรีวิวลิงก์ ไม่นับ ลองแชร์ทาง IG, Facebook, TikTok หรือ X แทน',
    aEn: 'Opens from LINE, your own opens and link-preview robots don’t count. Share on Instagram, Facebook, TikTok or X instead.',
    th: [['ริงไม่ขึ้น', 3], ['ไม่ได้ริง', 3], ['ริงไม่เพิ่ม', 3], ['ไลน์', 2], ['แชร์ลิงก์', 2], ['แชร์แล้ว', 2], ['ไม่นับ', 2]],
    en: [['line!', 2], ['no rings', 3], ['shared', 1], ['share', 1], ['my link', 1], ['didn\'t count', 2], ['not counting', 2], ['don\'t count', 2], ['opens', 1]] },
  { id: 'prize_win', cat: 'rings', qTh: 'ต้องทำยังไงถึงได้รางวัลประจำสัปดาห์?', qEn: 'How do I win a weekly prize?',
    // T-392: every number is a {token} filled from the live rules (kr8_rings_config over rewardsConfig RINGS) by faqAnswer()
    aTh: 'ทุกสัปดาห์ {seats} อันดับแรกบนบอร์ดแบ่งกัน {total} (อันดับ 1 ได้ {first}) ชวนเพื่อนที่ใช้งานครบ {minf} คนในสัปดาห์นี้ ก็ได้สิทธิ์รับเงินรางวัล (สมัครผ่านลิงก์ของคุณ + ผ่านการตรวจใบหน้า + ทำภารกิจรายวันครบ 1 ครั้ง) หลังจากนั้นชวนเพิ่มได้อีก เพื่อนทุกคนได้ริงเพิ่ม {best_th} และในรีลมีตัวคุณอยู่ด้วย{founding_th} ',
    aEn: 'Every week the top {seats} on the board share {total} ({first} for #1). {minf} active friends this week unlock the prize money (joined with your link + face check + finished the Daily set once; keep inviting, every friend adds Rings), {best_en}, and Reels with you in them.{founding_en}',
    th: [['ได้รางวัล', 3], ['รางวัลประจำสัปดาห์', 3], ['ชนะ', 3], ['ถึงได้รางวัล', 3], ['อันดับ', 1], ['8อันดับ', 2], ['รางวัล', 1], ['เท่าไหร่', 2]],
    en: [['win', 3], ['weekly prize', 3], ['prize', 2], ['top 8', 2], ['top eight', 2], ['rank', 1], ['reward', 1], ['25 rings', 2], ['how much', 2]] },
  // m259 (founder 29 Nov): shy members — no full face needed; back, hands, outfit or voice is enough
  { id: 'reel_face', cat: 'rings', qTh: 'ต้องโชว์หน้าในรีลไหม?', qEn: 'Do I have to show my face in a Reel?',
    aTh: 'ไม่ต้องโชว์หน้าเต็มก็ได้ แค่ให้มีตัวคุณอยู่ในรีลสักนิด เช่น ด้านหลัง มือที่ถือแก้วโปรด ชุดที่ใส่ ภาพในกระจก หรือเสียงคุณพูดเล่าในคลิป ขอแค่เป็นตัวคุณในตอนนั้นจริง ๆ รีลแบบนี้ได้ +5 ส่วนรีลวิวอย่างเดียวก็ยังโพสต์ได้ ได้ +3 ',
    aEn: 'You don’t have to show your full face. Just have a bit of you in the Reel: your back, your hand holding your drink, your outfit, a mirror shot, or your voice talking over the clip, as long as it’s really you in the moment. That earns +5. A scenery-only Reel is still welcome and earns +3.',
    th: [['โชว์หน้า', 3], ['ไม่อยากโชว์หน้า', 3], ['เห็นหน้า', 3], ['ไม่อยากเห็นหน้า', 3], ['หน้าในรีล', 3], ['ออกกล้อง', 3], ['อาย', 2], ['เขิน', 2], ['ไม่กล้า', 2], ['ถ่ายวิว', 2]],
    en: [['show my face', 3], ['shy', 3], ['camera shy', 3], ['without my face', 3], ['no face', 3], ['scenery', 2], ['be in the reel', 3], ['on camera', 2]] },
  { id: 'week_end', cat: 'rings', qTh: 'รอบสัปดาห์ปิดเมื่อไหร่?', qEn: 'When does the week end?',
    aTh: 'ทุกวันอาทิตย์ 23:59 น. เวลากรุงเทพฯ แล้วสัปดาห์ใหม่ทุกคนเริ่มนับจาก 0 ',
    aEn: 'Every Sunday at 23:59 Bangkok time. Then the new week starts and everyone is back at 0.',
    th: [['ปิดเมื่อไหร่', 3], ['หมดเมื่อไหร่', 3], ['จบเมื่อไหร่', 3], ['วันอาทิตย์', 2], ['รีเซ็ต', 2], ['เริ่มใหม่', 2], ['รอบสัปดาห์', 2], ['สัปดาห์', 1]],
    en: [['week end', 3], ['week ends', 3], ['end of the week', 3], ['when does the week', 3], ['sunday', 2], ['reset', 3], ['deadline', 2], ['new week', 2], ['ends', 1]] },
  { id: 'reel_board', cat: 'rings', qTh: 'ทำไมรีลของฉันยังไม่ขึ้นบอร์ด?', qEn: 'Why isn’t my Reel on the board yet?',
    aTh: 'รีลใหม่ส่วนใหญ่ต้องผ่านการตรวจสั้น ๆ ก่อน ระหว่างรอจะเห็นแค่คุณคนเดียว (สมาชิกที่มีรีลผ่านแล้ว 3 รีลขึ้นไปจะขึ้นทันที) ผ่านแล้วจะขึ้นฟีดและบอร์ด (ปักหมุดสถานที่หรือไม่ก็ได้) รีลที่ทีมงานตั้งเป็น “ฟีดเท่านั้น” เช่น รีลที่ไม่ได้ถ่ายเอง จะขึ้นฟีดแต่ไม่ขึ้นบอร์ด',
    aEn: 'Most new Reels get a quick check first; until then only you can see it (members with 3 approved Reels skip the wait). Once approved it shows in the Feed and on the board (a place pin is optional). Reels the team marks Feed-only, like ones you didn’t film yourself, stay off the board.',
    th: [['ไม่ขึ้นบอร์ด', 3], ['ขึ้นบอร์ด', 3], ['รีลไม่ขึ้น', 3], ['รีลหาย', 3], ['บอร์ด', 2], ['รอตรวจ', 2], ['ไม่ขึ้นฟีด', 3]],
    en: [['board', 2], ['not on the board', 3], ['reel not showing', 3], ['can\'t see my reel', 3], ['my reel', 1], ['pending', 2], ['approved', 2], ['not in the feed', 3], ['missing', 1]] },
  // ── codes ──
  { id: 'claim_how', cat: 'codes', qTh: 'รับรางวัลยังไง?', qEn: 'How do I claim my prize?', chipTh: 'รับรางวัลยังไง?', chipEn: 'How to claim?',
    aTh: 'ไปที่ ฉัน → “รางวัลของฉัน” (หรือแตะ “ริงสัปดาห์นี้”) กด “กดรับ” รับเป็นโค้ด TrueMoney (กดรับได้ครั้งเดียวต่อรางวัล) แตะ “โค้ด” เพื่อดูโค้ดได้ทุกเมื่อ',
    aEn: 'Go to Me → My prizes (or tap “Rings this week”), tap Claim to get a TrueMoney code (once per prize). Tap Code there to see your code any time.',
    th: [['รับรางวัลยังไง', 3], ['รับรางวัล', 3], ['กดรับ', 3], ['รับยังไง', 2], ['แลกรางวัล', 2]],
    en: [['claim', 3], ['how to claim', 3], ['get my prize', 2], ['collect', 2], ['grab', 1], ['truemoney', 1]] },
  { id: 'code_late', cat: 'codes', qTh: 'กดรับแล้ว แต่โค้ดยังไม่มา', qEn: 'I claimed, but my code hasn’t come', chipTh: 'โค้ดยังไม่มา', chipEn: 'Code not here yet',
    // T-392: after Claim a code waits only when the claim is held for the team to check (0075) or that amount is out of stock
    aTh: 'รางวัลของคุณยังอยู่ครบ บางครั้งทีมงานต้องตรวจการกดรับก่อน หรือกำลังเติมโค้ดมูลค่านั้นอยู่ พอโค้ดพร้อมจะขึ้นใน “รางวัลของฉัน” เลย',
    aEn: 'Your prize is safe. Sometimes our team checks a claim first, or we’re restocking codes of that amount. Your code shows in My prizes as soon as it’s ready.',
    th: [['โค้ดยังไม่มา', 3], ['ยังไม่ได้รับโค้ด', 3], ['ยังไม่มา', 3], ['ยังไม่ได้รับ', 3], ['ยังไม่ได้โค้ด', 3], ['รอโค้ด', 2], ['โค้ด', 1]],
    en: [['hasn\'t come', 3], ['hasnt come', 3], ['not here', 2], ['not received', 3], ['haven\'t received', 3], ['didn\'t get', 2], ['no code', 3], ['still waiting', 2], ['waiting', 1], ['code', 1]] },
  { id: 'code_use', cat: 'codes', qTh: 'ใช้โค้ดยังไง?', qEn: 'How do I use my code?',
    aTh: 'กด “คัดลอก” (หรือ “คัดลอกลิงก์” ถ้าเป็นลิงก์ TrueMoney) แล้วกดเติมเข้า TrueMoney ใช้แล้วเลื่อนสวิตช์เป็น “ใช้แล้ว” จะได้รู้ว่าเหลือโค้ดไหนบ้าง',
    aEn: 'Tap Copy (or Copy link for a TrueMoney link), then tap Redeem into TrueMoney. After using it, switch it to USED so you know which codes are left.',
    th: [['ใช้โค้ด', 3], ['ใช้ยังไง', 2], ['คัดลอก', 2], ['เติมเงิน', 2], ['เติม', 1], ['โค้ด', 1]],
    en: [['use my code', 3], ['use the code', 3], ['use code', 3], ['how to use', 2], ['redeem', 2], ['copy', 2], ['top up', 2], ['code', 1]] },
  // ── safe ──
  { id: 'links', cat: 'safe', qTh: 'ทำไมส่งลิงก์ในแชทไม่ได้?', qEn: 'Why can’t I send links in chat?', chipTh: 'ส่งลิงก์ในแชทไม่ได้', chipEn: 'Can’t send links',
    aTh: 'เพื่อความปลอดภัยของทุกคน กันลิงก์หลอกดูดเงิน ยังพิมพ์ @ไอจี หรือเบอร์โทรได้ สนิทกันแล้วค่อยแลกไอจีกัน',
    aEn: 'For everyone’s safety: no scam links. You can still type an @Instagram handle or phone number once you trust each other.',
    th: [['ส่งลิงก์', 3], ['ลิงก์ในแชท', 3], ['ส่งลิ้ง', 3], ['แชทไม่ได้', 1]],
    en: [['send link', 3], ['send a link', 3], ['links', 2], ['link in chat', 3], ['in chat', 1], ['url', 2], ['can\'t send', 2], ['cant send', 2]] },
  { id: 'hide_socials', cat: 'safe', qTh: 'ซ่อนไอจี / ติ๊กต็อกบนการ์ดได้ไหม?', qEn: 'Can I hide my Instagram / TikTok?',
    aTh: 'ได้ แก้ไขการ์ด แล้วปิด “โชว์ไอจีและติ๊กต็อกบนการ์ดของฉัน” คนอื่นจะไม่เห็น แต่คุณยังเห็นของตัวเอง',
    aEn: 'Yes. Edit your card and turn off “Show my Instagram & TikTok on my card”. Others won’t see them; you still do.',
    th: [['ซ่อนไอจี', 3], ['ซ่อน', 3], ['ไอจี', 2], ['ติ๊กต็อก', 2], ['ติ้กต้อก', 2]],
    en: [['hide', 3], ['instagram', 2], ['tiktok', 2], ['ig!', 2], ['socials', 2], ['handle', 1]] },
  { id: 'report_block', cat: 'safe', qTh: 'รายงานหรือบล็อกคนอื่นยังไง?', qEn: 'How do I report or block someone?',
    aTh: 'เปิดโปรไฟล์หรือแชทของคนนั้น กด ⋯ แล้วเลือก “รายงาน” หรือ “บล็อก” ปลดบล็อกได้ที่ การตั้งค่า → คนที่บล็อกไว้ เหตุฉุกเฉินโทร 1155',
    aEn: 'Open their profile or chat, tap ⋯ and choose Report or Block. Unblock in Settings → Blocked people. In an emergency call 1155.',
    th: [['รายงาน', 3], ['บล็อก', 3], ['ปลดบล็อก', 3], ['ฉุกเฉิน', 2], ['คุกคาม', 2], ['ไม่ปลอดภัย', 2], ['โดนหลอก', 2]],
    en: [['report', 3], ['block', 3], ['unblock', 3], ['harass', 2], ['emergency', 2], ['unsafe', 2], ['creepy', 2], ['spam', 1], ['scam', 1]] },
  { id: 'delete_data', cat: 'safe', qTh: 'ลบข้อมูลใบหน้าหรือบัญชี (PDPA) ยังไง?', qEn: 'How do I delete my face data or account (PDPA)?', chipTh: 'ลบข้อมูลของฉัน', chipEn: 'Delete my data',
    // T-392 + 0107: kr8_forget_my_face deletes every face code (kr8_face_vectors + kr8_face_prints) and queues the selfies for deletion;
    // a prize winner's face code is copied to kr8_prize_faces (kept 1 year, checked only by kr8_founding_try), as on account deletion (0067)
    aTh: 'การตั้งค่า → “ลบข้อมูลใบหน้าของฉัน” ลบรหัสใบหน้าและเซลฟี่ทั้งหมด (เครื่องหมาย ✓ จะหายจนกว่าจะยืนยันใหม่) หรือ “ลบบัญชี” ถ้าเคยได้รางวัล เราเก็บรหัสใบหน้า (ตัวเลข ไม่ใช่รูป) ไว้ไม่เกิน 1 ปี ใช้แค่กันไม่ให้คนเดิมรับรางวัล Founding Local ซ้ำ',
    aEn: 'Settings → “Delete my face data” deletes your face codes and selfies (your ✓ goes until you verify again), or “Delete account”. If you’ve won a prize, we keep a face code (numbers, not a photo) for up to one year, used only to stop the same person getting the Founding Local prize twice.',
    th: [['ลบข้อมูล', 3], ['ลบบัญชี', 3], ['ลบใบหน้า', 3], ['ลบ', 2], ['ปิดบัญชี', 3], ['ข้อมูลใบหน้า', 2]],
    en: [['delete', 3], ['pdpa', 3], ['remove my data', 3], ['remove my account', 3], ['erase', 2], ['close my account', 3], ['face data', 2], ['gdpr', 2]] },
  // ── acct ──
  { id: 'change_profile', cat: 'acct', qTh: 'เปลี่ยนรูป ชื่อ หรือภาษาแอปยังไง?', qEn: 'How do I change my photo, name or app language?',
    aTh: 'แตะรูปดินสอบนการ์ดเพื่อแก้รูป ชื่อ และไบโอ เปลี่ยนภาษาได้ที่ การตั้งค่า → ภาษาของแอป (ไทย, English, 中文, हिन्दी, 日本語, 한국어)',
    aEn: 'Tap the pencil on your card to change your photo, name and bio. Change language in Settings → App language (Thai, English, Chinese, Hindi, Japanese, Korean).',
    th: [['เปลี่ยนรูป', 3], ['เปลี่ยนชื่อ', 3], ['ภาษา', 3], ['แก้การ์ด', 2], ['แก้ไขการ์ด', 2], ['ไบโอ', 2], ['เปลี่ยน', 1]],
    en: [['change my photo', 3], ['change my name', 3], ['language', 3], ['edit my card', 2], ['edit', 1], ['bio', 2], ['profile picture', 2], ['rename', 2], ['change', 1], ['name', 1], ['photo', 1]] },
  { id: 'promo_off', cat: 'acct', qTh: 'รีลและรูปของฉันไปขึ้นที่ไหนได้บ้าง?', qEn: 'Where can my Reels and photos appear?',
    aTh: 'โพสต์สาธารณะของคุณแสดงในแอป รีลที่ผ่านการตรวจยังมีหน้าบน kringapp.com ได้ด้วย ถ้าเปิด การตั้งค่า → “แสดงรีลของฉันบนเว็บ” และกริ๊ง! อาจนำโพสต์สาธารณะไปใช้โปรโมตกริ๊ง! เอง โดยใช้แค่ชื่อต้นของคุณ ดูรายละเอียดในข้อกำหนด',
    aEn: 'Your public posts show in the app. Approved Reels can also get a page on kringapp.com when “Show my Reels on the web” is on in Settings. Kring may also feature public posts in its own promotion, with your first name only. Details are in the Terms.',
    th: [['โปรโมต', 3], ['บนเว็บ', 3], ['เว็บไซต์', 2], ['เว็บ', 2], ['โฆษณา', 2]],
    en: [['promot', 3], ['web', 2], ['website', 2], ['on the web', 3], ['advert', 2], ['marketing', 2]] },
];
/** patch13 (founder 15 Dec): Rising 50 is over, so its help entry and chip are gone while RISING50_ON is off */
export const HELP_FAQS: HelpFaq[] = HELP_FAQS_ALL.filter((f) => RISING50_ON || f.id !== 'rising50');

/** The six quick-reply chips under the greeting (design B). */
export const HELP_CHIPS = ['face_why', 'rings_what', 'claim_how', 'code_late', 'links', 'delete_data'];

export const faqById = (id: string) => HELP_FAQS.find((f) => f.id === id);

/**
 * Revamp 7 Dec (Rings v3, SPEC §2–3): the answers that change when the revamp_7dec switch is on. Same ids, same questions; only the
 * answer text. The help bot's copy (ob_kb, db/help_answers_v3.sql) says the same. Rising 50 = the native-reviewed answer (6 Dec).
 */
export const RV7_FAQ: Record<string, { aTh: string; aEn: string }> = {
  face_why: {
    aTh: 'ทำไมต้องสแกนหน้า? เพื่อกันแอคปลอมและการสวมรอย · 1 คน 1 บัญชี ใช้เวลาแค่ราว 10 วินาที สแกนผ่านแล้วหัวใจที่คุณกดให้ริงได้ และโพสต์ แชท รับรางวัลได้ทันที ไม่ต้องรอวัน',
    aEn: 'Why scan your face? To stop fake accounts and impersonation · 1 person, 1 account. It takes about 10 seconds. Right after it, your hearts give Rings and you can post, chat and win prizes. No waiting days.' },
  rings_what: {
    aTh: 'ริงคือคะแนนประจำสัปดาห์ของคุณ (จันทร์ 00:00 ถึงอาทิตย์ 23:59 เวลาไทย) ที่ได้ริง: โหวตอันไหนดี +{vote} · ดู 3 รีล +{watch} · ตอบใน ถาม BKK +{ask} (พิมพ์อย่างน้อย 15 ตัวอักษร) · โพสต์รูป +{photo} · โพสต์รีล +{reel} (นับวันละ 2 โพสต์ ริงเข้าเมื่อผ่านการอนุมัติ) · การ์ดดวงสูงสุด +10 · ภารกิจรายวันครบ +{daily} · กลับมา 3 วันติด +{s3} และ 7 วันติด +{s7} · หัวใจจากสมาชิก +{heart} · มีคนโหวตคำตอบของคุณ +{back} (วันละไม่เกิน {backday} ริง) · เปิดหน้ากับแฝดโหวต +{reveal} · เขาตอบคำทักของคุณ +{hello} (วันละไม่เกิน 3 ครั้ง) · เพื่อนสมัครผ่านลิงก์ของคุณ +{fr} ต่อคน รางวัลรายสัปดาห์ต้องมีอย่างน้อย {floor} ริงในสัปดาห์นั้น และเพื่อน {minf} คน (ริงเก็บได้ไม่จำกัด)',
    aEn: 'Rings are your weekly score (Monday 00:00 to Sunday 23:59 Bangkok time). Ways to earn: vote This or That +{vote} · watch 3 Reels +{watch} · answer Ask BKK +{ask} (write 15+ characters) · post a photo +{photo} · post a Reel +{reel} (2 paying posts a day, paid when approved) · luck card up to +10 · Daily set +{daily} · come back 3 days +{s3}, 7 days +{s7} · a heart from a member +{heart} · your answer backed +{back} (up to {backday} Rings a day) · face reveal with a vote twin +{reveal} · someone replies to your hello +{hello} (max 3 a day) · a friend joins with your link +{fr} each. A weekly prize needs at least {floor} Rings that week and {minf} friends (you can collect as many Rings as you like).' },
  friend_rings: {
    aTh: 'แชร์ลิงก์ส่วนตัวของคุณ (กด ชวนเพื่อน) +{fr} ริง เมื่อเพื่อนสมัครผ่านลิงก์ของคุณและสแกนหน้าผ่าน และอีก +5 เมื่อเพื่อนโพสต์ครั้งแรก เพื่อนของคุณได้ +10 นับได้วันละ 5 คน · ชวนครบ 3 คนในสัปดาห์เดียว โบนัส +30 ลิงก์แคมเปญแบบจ้างไม่นับ',
    aEn: 'Share your personal link (tap Invite a friend). +{fr} Rings when a friend joins with your link and passes the face check, and +5 more at their first post. Your friend gets +10. Up to 5 friends a day count. Invite 3 friends in one week for a +30 bonus. Paid campaign links don’t count.' },
  connectors: {
    aTh: 'ริงจากการชวนเพื่อนเข้าคะแนนของคุณทันที: เพื่อนใหม่ที่สมัครผ่านลิงก์ของคุณ +{fr} ริงต่อคน ริงทั้งหมดนับในบอร์ดรายวันและรายสัปดาห์',
    aEn: 'Inviting friends pays straight into your Rings: each new friend who joins with your link gives +{fr} Rings. Every Ring counts on the daily and weekly boards.' },
  photo_task: {
    aTh: 'โพสต์รูปคุณจากที่จริงวันละรูป รับ +{photo} ริง (นับวันละ 2 โพสต์ ทั้งรีลและรูป) ไม่ต้องเห็นหน้าก็ได้ ถ่ายด้านหลัง ด้านข้าง หรือลุคของคุณ (ไม่รับภาพแคปจอ รูปอาหารล้วน หรือรูปจากเน็ต) หัวใจจากสมาชิกได้อีกหัวใจละ +1 ',
    aEn: 'Post one photo of you at a real spot each day and get +{photo} Rings (2 posts a day count, Reels or photos). Your face is optional: your back, your side or your outfit (no screenshots, food-only or internet photos). Each heart from a member adds +{heart}.' },
  reel_face: {
    aTh: 'ไม่ต้องโชว์หน้าเต็มก็ได้ แค่ให้มีตัวคุณอยู่ในรีลสักนิด เช่น ด้านหลัง มือที่ถือแก้วโปรด ชุดที่ใส่ ภาพในกระจก หรือเสียงคุณพูดเล่าในคลิป โพสต์รีลได้ +{reel} ริง (นับวันละ 2 โพสต์) และหัวใจจากสมาชิกที่สแกนหน้าแล้วได้ +{heart} ต่อหัวใจ',
    aEn: 'You don’t have to show your full face. Just have a bit of you in the Reel: your back, your hand holding your drink, your outfit, a mirror shot, or your voice over the clip. A Reel earns +{reel} (2 posts a day count), and each heart from a face-checked member adds +{heart}.' },
  ask_award: {
    aTh: 'ตั้งแต่วันจันทร์ที่ 7 ธ.ค. รางวัลคำตอบรายวันเปลี่ยนเป็นโหวต: สมาชิกที่สแกนหน้าแล้วโหวตคำตอบของคุณ ได้โหวตละ +2 ริง (สูงสุด 10 โหวตต่อคำตอบ และวันละไม่เกิน 20 ริง คำตอบต้องยาว 30 ตัวอักษรขึ้นไป) และถ้าคำถามของคุณมีสมาชิกตอบ 2 คนขึ้นไป รับ +2 ',
    aEn: 'From Monday 7 Dec the daily Ask BKK awards are replaced by backs: each face-checked member who backs your answer gives you +2 Rings (up to 10 backs per answer and 20 Rings a day; answers need 30+ characters). Your question earns +2 when 2 or more members answer it.' },
  b5: {
    aTh: 'ทุกวัน 5 โมงเย็นถึง 1 ทุ่ม โพสต์คลิป 10 วินาทีว่าตอนนี้อยู่ที่ไหน ไม่ต้องเห็นหน้า ไม่ต้องตัดต่อ เมื่อผ่านการตรวจจะขึ้นแถว 5 โมงเย็น ริงตอนนี้มาจากโพสต์ หัวใจ ภารกิจรายวัน และการ์ดดวง',
    aEn: 'Every day from 5 to 7pm, post a 10-second clip of where you are, with no face needed and no editing. Once it passes the check it joins the 5pm row. Rings now come from posts, hearts, the Daily set and the luck card.' },
  rings_line: {
    aTh: 'บอร์ดรายวันและรายสัปดาห์จัดอันดับจากริงที่คุณได้ (ริงคือคะแนนของคุณ) ถ้าริงเท่ากัน คนที่ได้ก่อนอยู่สูงกว่า ริงได้จากโพสต์ (รีล +{reel} รูป +{photo}) หัวใจจากสมาชิกที่สแกนหน้าแล้ว +{heart} ภารกิจรายวัน +{daily} การ์ดดวง เพื่อนใหม่ +{fr} และหัวใจจากคนนอกกริ๊ง +1 ต่อหัวใจ (วันละไม่เกิน 10 ริง รวมกับริงจากการเปิดลิงก์)',
    aEn: 'The daily and weekly boards rank by the Rings you earn (Rings are your points). If tied, whoever got there first ranks higher. Rings come from posts (Reel +{reel}, photo +{photo}), hearts from face-checked members +{heart}, the Daily set +{daily}, the luck card, new friends +{fr}, and hearts from people outside Kring +1 each (up to 10 a day, together with link opens). A plain link open gives no Rings.', },
  prize_win: {
    aTh: 'รายวัน: ริงที่ได้วันนี้มากที่สุดได้ {d1} / {d2} / {d3} (3 อันดับแรก ต้องได้อย่างน้อย 1 ริงวันนี้ ไม่ต้องมีเพื่อน) สัปดาห์นี้: ริงที่ได้สัปดาห์นี้มากที่สุดได้ {first} → {last} ({seats} อันดับ) การรับรางวัลรายสัปดาห์ต้องมีริงอย่างน้อย {floor} และมีเพื่อน {minf} คน เพื่อนที่นับคือคนที่สมัครผ่านลิงก์ของคุณ สแกนหน้าผ่าน และทำภารกิจรายวันครบ 1 ครั้ง ถ้าริงเท่ากัน ใครถึงก่อนอยู่ข้างหน้า เงินรางวัลรายวันเก็บไว้ให้ และโอนเป็นโค้ด TrueMoney ทุกคืนวันอาทิตย์ · ครบ {cashmin} รับทีละ {step}',
    aEn: 'Daily: most Rings earned today wins {d1} / {d2} / {d3} (top 3, at least 1 Ring today, no friends needed). This week: most Rings earned this week wins {first} → {last} (top {seats}). A weekly prize needs at least {floor} Rings and {minf} friends who joined with your link and stay active (a friend counts once they pass the face check and finish the Daily set once). Ties: whoever got there first is ahead. Daily wins are saved and paid as a TrueMoney code every Sunday night, from {cashmin}, in {step} steps.' },
};
/** 8 Dec one-build: the Rings v3 answers are the only answers (the old v2 numbers are gone from Help) */
const rv7Faq = (f: HelpFaq): HelpFaq => (RV7_FAQ[f.id] ? { ...f, ...RV7_FAQ[f.id] } : f);

/**
 * An FAQ answer with its {tokens} filled from the rules (server kr8_rings_config over the defaults), so a config change
 * (best_reels, prizes, the Rings floor, Founding Local) changes the Help answer without a code edit. One language at a time.
 */
export function faqAnswer(f: HelpFaq, thai: boolean, server?: Record<string, number> | null): string {
  const r: RingsRules = server ? ringsRules(server) : { ...RINGS };
  const ladder = weeklyLadder(r);
  // 20 Nov: Founding Local seats are all taken; the answer stops promising ฿100 to new members while founding_promo_on is 0
  const founding = r.founding_on === 1 && r.founding_slots > 0 && r.founding_thb > 0 && (server?.founding_promo_on ?? 1) === 1;
  const tok: Record<string, string> = {
    seats: String(ladder.length),
    total: fmtBaht(sumBaht(ladder)),
    first: fmtBaht(ladder[0] ?? 0),
    floor: String(r.min_rings_for_paid_seat),
    best_th: 'นับรีลที่ดีที่สุดของแต่ละวัน',   // board v2 (since 23 Nov): the best Reel of each posting day
    best_en: 'your best Reel of each day counts',
    founding_th: founding ? ` ส่วน ${r.founding_slots} คนแรกที่มีรีลผ่านการตรวจ รับเพิ่ม ${fmtBaht(r.founding_thb)} (Founding Local)` : '',
    founding_en: founding ? ` The first ${r.founding_slots} members with an approved Reel also get ${fmtBaht(r.founding_thb)} (Founding Local).` : '',
  };
  // round 19: every number in the revamp answers comes from the rules config (kr8_rings_rules), live values as defaults
  const c = (k: string, d: number) => { const v = server?.[k]; return String(typeof v === 'number' && Number.isFinite(v) ? v : d); };
  const paid = ladder.filter((x) => x > 0);
  Object.assign(tok, {
    reel: c('rv_post_reel', 5), photo: c('rv_post_photo', 2), daily: c('rv_daily_set', 3), heart: c('rv_heart', 1), pair: c('rv_pair_day', 3),
    back: c('rv_answer_back', 2), backmax: c('rv_answer_back_max', 10), qans: c('rv_q_answers_rings', 2), s3: c('rv_streak3', 3), s7: c('rv_streak7', 10),
    vote: '1', watch: '1', ask: '3', reveal: '3', hello: c('rv_hello_reply', 2),
    view: c('rv5_pts_view', 1), vheart: c('rv5_pts_vheart', 2), friend: c('rv5_pts_friend', 25), minf: c('rv_week_min_friends', 4), fr: c('rv5_pts_friend', 25), adays: c('rv_friend_active_days', 1), backday: c('rv_answer_back_day_max', 20),
    d1: fmtBaht(Number(c('rv_race_thb1', 60))), d2: fmtBaht(Number(c('rv_race_thb2', 30))), d3: fmtBaht(Number(c('rv_race_thb3', 20))),
    cashmin: fmtBaht(Number(c('rv_cashout_min', cashMinDefault()))), step: fmtBaht(Number(c('rv_cashout_step', 50))),
    seats: String(paid.length || ladder.length), first: fmtBaht(paid[0] ?? ladder[0] ?? 0), last: fmtBaht(paid[paid.length - 1] ?? 0),
  });
  const g = rv7Faq(f);
  return (thai ? g.aTh : tx(g.aEn)).replace(/\{([a-z0-9_]+)\}/g, (m, k: string) => (k in tok ? tok[k] : m));
}

/** lower case, NFC, curly quotes → straight, punctuation → space, one space between words */
export function normHelp(s: string): string {
  return (s || '').normalize('NFC').toLowerCase()
    .replace(/[​-‍﻿]/g, '')
    .replace(/[’‘`]/g, '\'')
    .replace(/[?!.,;:“”"()[\]{}/\\|~*_+=<>«»…·→-]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
const thaiKey = (s: string) => normHelp(s).replace(/\s+/g, '');
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function scoreFaq(f: HelpFaq, query: string): number {
  const q = normHelp(query);
  if (!q) return 0;
  const qt = q.replace(/\s+/g, '');
  if (qt === thaiKey(f.qTh) || q === normHelp(f.qEn) || (f.chipTh && qt === thaiKey(f.chipTh)) || (f.chipEn && q === normHelp(f.chipEn))) return 99;
  let s = 0;
  for (const [k, w] of f.th) if (qt.includes(thaiKey(k))) s += w;
  for (const [k0, w] of f.en) {
    const exact = k0.endsWith('!');
    const k = normHelp(exact ? k0.slice(0, -1) : k0);
    if (new RegExp(`(^|[^a-z0-9'])${escRe(k)}${exact ? '($|[^a-z0-9])' : ''}`).test(q)) s += w;
  }
  return s;
}

export const MATCH_MIN = 3;
export interface HelpMatch { faq: HelpFaq | null; score: number; similar: HelpFaq[] }

/** Best FAQ for a typed question (null under MATCH_MIN) + up to 2 similar questions. */
export function matchHelp(query: string): HelpMatch {
  const ranked = HELP_FAQS.map((f, i) => ({ f, i, s: scoreFaq(f, query) })).sort((a, b) => b.s - a.s || a.i - b.i);
  const top = ranked[0];
  const faq = top && top.s >= MATCH_MIN ? top.f : null;
  const similar: HelpFaq[] = [];
  for (const r of ranked) {
    if (similar.length >= 2) break;
    if (r.f === faq || r.s <= 0) continue;
    similar.push(r.f);
  }
  if (faq) for (const f of HELP_FAQS) {
    if (similar.length >= 2) break;
    if (f !== faq && f.cat === faq.cat && !similar.includes(f)) similar.push(f);
  }
  if (!faq && !similar.length) similar.push(...HELP_CHIPS.slice(0, 2).map((id) => faqById(id)!));
  return { faq, score: top ? top.s : 0, similar };
}

/** Member-facing banned words (founder copy rules). Used by tests on every Help string. */
export const HELP_BANNED = ['meet', 'guide', 'tour', 'host', 'creator', 'reviews', 'hidden gem', 'alcohol', 'gift', 'wallet', 'credit', 'lucky', 'draw', 'temples', 'ลุ้น'];

/** 30 Nov (founder): every Rings rule leads to its task. FAQ id → the place to do it (the app maps the action), with the button label. */
export type FaqGo = 'reel' | 'photo' | 'ask' | 'vote' | 'tasks' | 'invite' | 'feed' | 'weekly' | 'conn' | 'rising';
export const FAQ_GO: Record<string, FaqGo> = {
  rings_what: 'tasks', friend_rings: 'invite', connectors: 'conn', rising50: 'rising', photo_task: 'photo', ask_award: 'ask',
  newcomers: 'weekly', orb: 'weekly', rings_line: 'feed', prize_win: 'weekly', reel_face: 'reel', week_end: 'weekly', reel_board: 'reel',
};
export const FAQ_GO_LABEL: Record<FaqGo, [string, string]> = {
  reel: ['โพสต์รีล', 'Post a Reel'], photo: ['เพิ่มรูป', 'Add a photo'], ask: ['ตอบคำถามวันนี้', 'Answer today’s question'], vote: ['โหวตเลย', 'Vote now'],
  tasks: ['เปิดภารกิจ', 'Open my tasks'], invite: ['ชวนเพื่อน', 'Invite a friend'], feed: ['ไปที่ฟีด', 'Go to Feed'], weekly: ['ดูบอร์ดรายสัปดาห์', 'See the weekly board'],
  conn: ['เปิดคอนเนคเตอร์', 'Open Connectors'], rising: ['ดูการแข่ง', 'See the race'],
};
