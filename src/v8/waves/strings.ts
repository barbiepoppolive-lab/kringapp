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
  invTitle: { en: 'Invite a friend, you both get +25 Rings', th: 'ชวนเพื่อน ได้ +25 ริงทั้งคู่' },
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
  let t: string = S[k][wl(lang)];
  for (const [a, b] of Object.entries(vars)) t = t.split('{' + a + '}').join(String(b));
  return t;
};
export const W_STRINGS = S;
/** The screens that only get a translate function L(en) (face check guides): Thai when L turns a known line into Thai. */
export const langFromL = (L: (en: string) => string): WLang => (/[฀-๿]/.test(L('Try again')) ? 'th' : 'en');

// ── Daily tasks, Design A (8 Dec 2026): ring + one Next button + 3 collapsed groups
const T = {
  today: { en: 'Today', th: 'วันนี้' },
  left: { en: '{n} Rings left', th: 'เหลืออีก {n} ริง' },
  daily: { en: 'Daily', th: 'ประจำวัน' },
  dailySet: { en: 'Daily set', th: 'ชุดประจำวัน' },
  dailyDone: { en: 'Daily 6/6 ✓', th: 'ภารกิจประจำวันครบแล้ว ✓' },
  bonus: { en: 'Bonus Rings', th: 'ริงโบนัส' },
  allDone: { en: 'All done today', th: 'ครบแล้ววันนี้' },
  seeTomorrow: { en: 'Come back tomorrow for more Rings', th: 'พรุ่งนี้มาเก็บริงต่อนะ' },
  resets: { en: 'Resets in {h}h', th: 'รีเซ็ตใน {h} ชม.' },
  resetsM: { en: 'Resets in {m} min', th: 'รีเซ็ตใน {m} นาที' },
  next: { en: 'Next: {t} (+{n})', th: 'ถัดไป: {t} (+{n})' },
  collect: { en: 'Collect: {t} (+{n})', th: 'รับริง: {t} (+{n})' },
  gQuick: { en: 'Quick, 1 tap', th: 'ทำเร็ว 1 แตะ' },
  gShare: { en: 'Share', th: 'แชร์' },
  gFriends: { en: 'Friends', th: 'เพื่อน' },
  ringsN: { en: '+{n} Rings', th: '+{n} ริง' },
  tVote: { en: 'vote This or That', th: 'โหวต This or That' },
  tWatch: { en: 'watch 3 Reels', th: 'ดู 3 รีล' },
  tOpen: { en: 'daily check-in', th: 'เช็กอินวันนี้' },
  tAsk: { en: 'answer Ask BKK', th: 'ตอบ Ask BKK' },
  tPhoto: { en: 'photo of the day', th: 'รูปประจำวัน' },
  tPost: { en: 'post a photo or Reel', th: 'โพสต์รูปหรือรีล' },
  tInvite: { en: 'invite a friend', th: 'ชวนเพื่อน' },
  tHi: { en: 'say hi to someone new', th: 'ทักทายเพื่อนใหม่' },
  go: { en: 'Go', th: 'ไป' },
  claim: { en: 'Collect', th: 'รับ' },
  autoPost: { en: 'Rings come automatically when your post is approved', th: 'ริงเข้าเองเมื่อโพสต์ของคุณผ่านการอนุมัติ' },
  doneLine: { en: '{t} · done', th: '{t} · เสร็จแล้ว' },
  verifyNote: { en: 'Verify your face to collect Rings', th: 'ยืนยันใบหน้าเพื่อรับริง' },
  chest: { en: 'Daily chest', th: 'หีบประจำวัน' },
} as const;
export const TT = T;
export const wtt = (lang: string, k: keyof typeof T, vars: Record<string, string | number> = {}): string => {
  let t: string = T[k][wl(lang)];
  for (const [a, b] of Object.entries(vars)) t = t.split('{' + a + '}').join(String(b));
  return t;
};
