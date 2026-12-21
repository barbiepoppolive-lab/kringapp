import { tx } from '../tx';
/**
 * Waves (8 Dec 2026): copy for every new screen. One language at a time: Thai mode Thai only, otherwise English.
 * Rules: ริง never แต้ม, never ลุ้น, no dating words, friends first.
 */
export type WLang = 'th' | 'en';
export const wl = (lang: string): WLang => (lang === 'th' ? 'th' : 'en');

const S = {
  // ── Wave 1: send to LINE after a win
  winRing: { en: '+{n} Rings! Tell a friend on LINE', th: 'ได้ +{n} ริง! บอกเพื่อนใน LINE ไหม' },
  winRingOne: { en: 'Nice, you earned Rings! Tell a friend on LINE', th: 'ได้ริงแล้ว! บอกเพื่อนใน LINE ไหม' },
  winPrize: { en: 'You won a prize! Share the news on LINE', th: 'คุณได้รางวัล! บอกข่าวดีเพื่อนใน LINE' },
  winBoard: { en: 'You are #{n} on the board! Tell a friend', th: 'คุณขึ้นอันดับ {n} บนบอร์ด! บอกเพื่อนไหม' },
  winLiked: { en: 'Someone liked your answer! Tell a friend', th: 'มีคนชอบคำตอบของคุณ! บอกเพื่อนไหม' },
  winSend: { en: 'Send to LINE', th: 'ส่งใน LINE' },
  winClose: { en: 'Close', th: 'ปิด' },
  winMsgRing: { en: 'I just earned Rings on Kring! Come make friends in Bangkok with me 🙌', th: 'เพิ่งได้ริงใน กริ๊ง! มาหาเพื่อนใหม่ในกรุงเทพฯ ด้วยกันนะ 🙌' },
  winMsgPrize: { en: 'I won a prize on Kring! Come make friends in Bangkok with me 🙌', th: 'ฉันได้รางวัลจาก กริ๊ง! มาหาเพื่อนใหม่ในกรุงเทพฯ ด้วยกันนะ 🙌' },
  winMsgBoard: { en: 'I am #{n} on the Kring board! Come make friends in Bangkok with me 🙌', th: 'ฉันอยู่อันดับ {n} บนบอร์ด กริ๊ง! มาหาเพื่อนใหม่ในกรุงเทพฯ ด้วยกันนะ 🙌' },
  winMsgLiked: { en: 'Someone liked my answer on Kring! Come make friends in Bangkok with me 🙌', th: 'มีคนชอบคำตอบของฉันใน กริ๊ง! มาหาเพื่อนใหม่ในกรุงเทพฯ ด้วยกันนะ 🙌' },
  // ── Wave 1: in-app browser help
  inTrouble: { en: 'Trouble signing in?', th: 'เข้าสู่ระบบไม่ได้?' },
  inOpen: { en: 'Open in browser', th: 'เปิดในเบราว์เซอร์' },
  inCopy: { en: 'Copy link', th: 'คัดลอกลิงก์' },
  inCopied: { en: 'Link copied', th: 'คัดลอกลิงก์แล้ว' },
  inWhy: { en: 'Some apps block Google and LINE sign-in. Your phone’s browser works.', th: 'บางแอปบล็อกการเข้าสู่ระบบด้วย Google และ LINE เบราว์เซอร์ของมือถือใช้ได้' },
  // ── Wave 1: camera help
  camHelpLine: { en: 'Need help? Chat with us on LINE', th: 'ต้องการความช่วยเหลือ? แชทกับเราใน LINE' },
  camLater: { en: 'Verify later and keep exploring', th: 'ยืนยันทีหลัง ดูแอปต่อก่อน' },
  camLaterNote: { en: 'Until you verify, you can browse, but saying hi and posting wait.', th: 'ก่อนยืนยัน ดูแอปได้ แต่ทักและโพสต์ต้องรอก่อน' },
  // ── Wave 2
  unreadOne: { en: '1 new message', th: 'ข้อความใหม่ 1 ข้อความ' },
  unreadMany: { en: '{n} new messages', th: 'ข้อความใหม่ {n} ข้อความ' },
  bootTitle: { en: 'Kring did not load', th: 'กริ๊ง! โหลดไม่สำเร็จ' },
  bootBody: { en: 'Your connection may be slow. Nothing is lost.', th: 'สัญญาณอาจช้า ไม่มีอะไรหาย' },
  bootRetry: { en: 'Try again', th: 'ลองอีกครั้ง' },
  bootOffline: { en: 'You are offline. Kring will open when you are back.', th: 'ตอนนี้ออฟไลน์อยู่ กริ๊ง! จะเปิดเมื่อมีสัญญาณ' },
  cropNote: { en: 'Wide video cropped to fit. Drag to choose the part.', th: 'ตัดวิดีโอแนวนอนให้พอดี ลากเพื่อเลือกส่วนที่ต้องการ' },
  cropUse: { en: 'Use this crop', th: 'ใช้ส่วนนี้' },
  cropPick: { en: 'Pick the part to keep', th: 'เลือกส่วนที่จะเก็บ' },
  // ── Wave 3
  sameN: { en: '{n} people picked the same as you', th: 'มี {n} คนเลือกเหมือนคุณ' },
  sameOne: { en: '1 person picked the same as you', th: 'มี 1 คนเลือกเหมือนคุณ' },
  sameHi: { en: 'Say hi', th: 'ทักทาย' },
  sameFirst: { en: 'We both picked “{a}” for “{q}”. Which one is your favourite?', th: 'เราเลือก “{a}” เหมือนกันในคำถาม “{q}” ชอบเพราะอะไรเหรอ' },
  tryVote: { en: 'Vote first, sign up after', th: 'โหวตก่อน สมัครทีหลังได้' },
  tryKept: { en: 'Your vote is saved. Join to see who picked the same.', th: 'โหวตของคุณถูกเก็บไว้ สมัครเพื่อดูว่าใครเลือกเหมือนกัน' },
  freezeHave: { en: 'Streak freeze ready', th: 'พักสตรีคได้ 1 ครั้ง' },
  freezeUsed: { en: 'Streak freeze used. Your streak is safe.', th: 'ใช้ตัวพักสตรีคแล้ว สตรีคของคุณยังอยู่' },
  invTitle: { en: '+25 Rings for every friend who joins', th: 'เพื่อนสมัครทุกคน ได้ +25 ริง' },
  invRule: { en: 'Paid when your friend makes their first post or reply. One verified face each.', th: 'จะได้เมื่อเพื่อนโพสต์หรือตอบครั้งแรก และยืนยันใบหน้าแล้ว' },
  warnT1: { en: 'A friendly heads-up', th: 'ขอเตือนอย่างเป็นมิตร' },
  warnT2: { en: 'Your account is paused for 24 hours', th: 'บัญชีของคุณถูกพัก 24 ชั่วโมง' },
  warnAppeal: { en: 'Ask us to take another look', th: 'ขอให้เราตรวจสอบอีกครั้ง' },
  warnSent: { en: 'Thanks, we will look and reply here.', th: 'ขอบคุณ เราจะตรวจสอบและตอบกลับที่นี่' },
  warnOk: { en: 'I understand', th: 'เข้าใจแล้ว' },
  iceTitle: { en: 'Start with one tap', th: 'เริ่มคุยด้วยการแตะเดียว' },
} as const;
export type WKey = keyof typeof S;
export const wt = (lang: string, k: WKey, vars: Record<string, string | number> = {}): string => {
  let t: string = wl(lang) === 'th' ? S[k].th : tx(S[k].en);
  for (const [a, b] of Object.entries(vars)) t = t.split('{' + a + '}').join(String(b));
  return t;
};
export const W_STRINGS = S;
/** The screens that only get a translate function L(en) (face check guides): Thai when L turns a known line into Thai. */
export const langFromL = (L: (en: string) => string): WLang => (/[฀-๿]/.test(L('Try again')) ? 'th' : 'en');

// ── Daily tasks, Design A (8 Dec, one-build): Daily set n/3 first, then "More ways to earn". Amounts are filled in from the server's own rules.
const T = {
  today: { en: 'Today', th: 'วันนี้' },
  daily: { en: 'Daily set', th: 'ชุดประจำวัน' },
  setLine: { en: 'Finish all 3 for +{n} ◎', th: 'ทำครบ 3 อย่าง ได้ +{n} ◎' },
  setPaid: { en: 'Daily set done · +{n} ◎ paid', th: 'ชุดประจำวันครบแล้ว · ได้ +{n} ◎' },
  allDone: { en: 'All done today', th: 'ครบแล้ววันนี้' },
  seeTomorrow: { en: 'Come back tomorrow for more Rings', th: 'พรุ่งนี้มาเก็บริงต่อนะ' },
  resets: { en: 'Resets in {h}h', th: 'รีเซ็ตใน {h} ชม.' },
  resetsM: { en: 'Resets in {m} min', th: 'รีเซ็ตใน {m} นาที' },
  next: { en: 'Next: {t}', th: 'ถัดไป: {t}' },
  nextN: { en: 'Next: {t} (+{n} ◎)', th: 'ถัดไป: {t} (+{n} ◎)' },
  nextUp: { en: 'Next: {t}', th: 'ถัดไป: {t}' },
  collect: { en: 'Collect: {t} (+{n} ◎)', th: 'รับ: {t} (+{n} ◎)' },
  setH: { en: 'Daily set', th: 'ชุดประจำวัน' },
  moreH: { en: 'More ways to earn', th: 'วิธีหาริงเพิ่ม' },
  topH: { en: 'Earn more today', th: 'หาริงเพิ่มวันนี้' },
  ringsN: { en: '+{n} ◎', th: '+{n} ◎' },
  sFlip: { en: 'Flip your Luck card', th: 'พลิกการ์ดนำโชค' },
  sVote: { en: 'Vote This or That', th: 'โหวตอันไหนดี' },
  sHearts: { en: 'Heart 3 posts', th: 'กดหัวใจ 3 โพสต์' },
  tWatch: { en: 'Watch 3 Reels', th: 'ดู 3 รีล' },
  tAsk: { en: 'Answer Ask BKK', th: 'ตอบใน ถาม BKK' },
  tAskS: { en: 'Write 15+ characters', th: 'พิมพ์อย่างน้อย 15 ตัวอักษร' },
  noPay: { en: 'Nothing to collect right now.', th: 'ตอนนี้ยังไม่มีอะไรให้รับ' },
  tPhoto: { en: 'Post a photo', th: 'โพสต์รูป' },
  tReel: { en: 'Post a Reel', th: 'โพสต์รีล' },
  tPostS: { en: '2 paying posts a day: Reel +{r}, photo +{p}. Rings come when it is approved', th: 'ได้ริงวันละ 2 โพสต์: รีล +{r} รูป +{p} · ริงเข้าเมื่อโพสต์ผ่านการอนุมัติ' },
  tStreak: { en: 'Come back 3 days', th: 'กลับมา 3 วันติด' },
  tStreakS: { en: '3 days +{a} · 7 days +{b}', th: '3 วัน +{a} · 7 วัน +{b}' },
  tInvite: { en: 'Invite a friend', th: 'ชวนเพื่อน' },
  tInviteS: { en: 'for every friend who joins', th: 'เมื่อเพื่อนสมัครแต่ละคน' },
  tHi: { en: 'Say hi to someone new', th: 'ทักทายเพื่อนใหม่' },
  tHiS: { en: '+{n} ◎ when they reply (max 3 a day)', th: '+{n} ◎ เมื่อเขาตอบ (วันละไม่เกิน 3 ครั้ง)' },
  luckS: { en: 'Most cards +1, some +3, rare +10', th: 'ส่วนใหญ่ +1 บางใบ +3 ใบหายาก +10' },
  go: { en: 'Go', th: 'ไป' },
  claim: { en: 'Collect', th: 'รับ' },
  doneLine: { en: '{t} · done', th: '{t} · เสร็จแล้ว' },
  verifyNote: { en: 'Verify your face to collect Rings', th: 'ยืนยันใบหน้าเพื่อรับริง' },
  chest: { en: 'Daily chest', th: 'หีบประจำวัน' },
  help: { en: 'Help', th: 'ช่วยเหลือ' },
  share: { en: 'Share', th: 'แชร์' },
} as const;
export const TT = T;
export const wtt = (lang: string, k: keyof typeof T, vars: Record<string, string | number> = {}): string => {
  let t: string = wl(lang) === 'th' ? T[k].th : tx(T[k].en);
  for (const [a, b] of Object.entries(vars)) t = t.split('{' + a + '}').join(String(b));
  return t;
};
