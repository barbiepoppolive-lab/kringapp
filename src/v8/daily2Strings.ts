/** Daily rules v2 (13 Dec): every line on the new board, How to win and Best post sheets. One language at a time:
 *  Thai mode = Thai only, every other language = English (the other four languages fall back to English on these screens). */
export const D2_EN = {
  title: 'Today’s race', racing: '{0} racing', prizes: '{0} prizes', toMidnight: 'to midnight', final: 'Final', back: 'Back',
  howWin: 'How to win', you: 'You', youName: 'You · {0}',
  freeSeat: 'Free seat', takeIt: 'take it', top5: 'Top {0} need a full {icon} today', wins: 'Everyone above this line wins at midnight',
  aLevel: '{0} is level with you.', aLevelV: '1 Ring to pass.', aPass: '{0} is just above you.', aPassV: '{0} Rings to pass.', aPass1: '1 Ring to pass.',
  aFull: 'Bring a friend today.', aFullV: 'A full {icon} moves you into the top {0}.', aSeat: 'A ฿{0} seat is waiting.', aSeatV: '{0} Rings to take it.', aSeat1: '1 Ring to take it.',
  aTop: 'You’re #1.', aTopV: 'Hold it till midnight.', go: 'Go', loading: 'Loading…', empty: 'No Rings yet today. Be the first.',
  iconHalf: 'Friend joined today', iconFull: 'Friend joined and played today', iconNone: 'No new friend today',
  // How to win
  hwSub: 'Most Rings by midnight wins. New race daily.', earn: 'Earn Rings today',
  tDaily: 'Daily set', tDailyV: 'Flip, vote, 3 hearts',
  tPost: 'Post a Reel or photo', tPostV: 'Your day in Bangkok',
  tShare: 'Share your Reel or card', tShareV: 'Hearts from outside Kring count too', share: 'Share',
  tAsk: 'Answer Ask BKK', tAskV: 'Share a real tip',
  tTot: 'This or That', tTotV: 'Pick a side, say why', postRw: '+2 to +5',
  tBest: 'Best post of the day', tBestV: 'Picked by members and Kaew & Mango', see: 'See',
  needFull: 'Top {0} seats need a full {icon}', friendH: 'Bring 1 new friend today', invite: 'Invite',
  friendHalf: 'half: they join with your link and pass the face check', friendFull: 'full: they finish today’s Daily set or earn {0} Rings',
  wallet: 'Wins land in your Kring wallet. Paid every Sunday.', close: 'Close',
  // Best post sheet
  bpSub: 'Half the score is member votes, half is the Kaew & Mango pick. The winner gets +{0} Rings at midnight.',
  bpToday: 'Most voted today', bpYesterday: 'Yesterday’s best post', bpNone: 'No votes yet today. Vote for posts you like.',
  bpVotes: '{0} votes', bpVote1: '1 vote', kAnswer: 'Ask BKK answer', kQuestion: 'Ask BKK question', kSoi: 'Soi thread', kReason: 'This or That reason',
} as const;
export type D2Key = keyof typeof D2_EN;
export const D2_TH: Record<D2Key, string> = {
  title: 'แข่งวันนี้', racing: 'แข่งอยู่ {0} คน', prizes: '{0} รางวัล', toMidnight: 'ถึงเที่ยงคืน', final: 'ผลสุดท้าย', back: 'กลับ',
  howWin: 'วิธีชนะ', you: 'คุณ', youName: 'คุณ · {0}',
  freeSeat: 'ที่ว่าง', takeIt: 'มาจองเลย', top5: 'ท็อป {0} ต้องมี {icon} เต็มวันนี้', wins: 'ทุกคนเหนือเส้นนี้ได้รางวัลตอนเที่ยงคืน',
  aLevel: '{0} มีริงเท่าคุณแล้ว', aLevelV: 'อีก 1 ริงก็แซงได้', aPass: '{0} อยู่เหนือคุณอันดับเดียว', aPassV: 'อีก {0} ริงก็แซงได้', aPass1: 'อีก 1 ริงก็แซงได้',
  aFull: 'ชวนเพื่อนวันนี้', aFullV: 'มี {icon} เต็มแล้วจะได้ขึ้นท็อป {0}', aSeat: 'ที่นั่ง ฿{0} ยังว่างอยู่', aSeatV: 'อีก {0} ริงก็ได้ที่นั่ง', aSeat1: 'อีก 1 ริงก็ได้ที่นั่ง',
  aTop: 'คุณอันดับ 1 อยู่', aTopV: 'รักษาไว้ให้ถึงเที่ยงคืน', go: 'ไปเลย', loading: 'กำลังโหลด…', empty: 'วันนี้ยังไม่มีใครได้ริง มาเป็นคนแรกกัน',
  iconHalf: 'เพื่อนสมัครแล้ววันนี้', iconFull: 'เพื่อนสมัครและเล่นแล้ววันนี้', iconNone: 'วันนี้ยังไม่มีเพื่อนใหม่',
  hwSub: 'ใครได้ริงมากสุดก่อนเที่ยงคืนชนะ เริ่มแข่งใหม่ทุกวัน', earn: 'เก็บริงวันนี้',
  tDaily: 'ภารกิจรายวัน', tDailyV: 'เปิดการ์ด โหวต กดหัวใจ 3 ครั้ง',
  tPost: 'โพสต์รีลหรือรูป', tPostV: 'วันของคุณในกรุงเทพฯ',
  tShare: 'แชร์รีลหรือการ์ดของคุณ', tShareV: 'หัวใจจากคนนอก Kring ก็นับด้วย', share: 'แชร์',
  tAsk: 'ตอบ Ask BKK', tAskV: 'แชร์ทิปที่ใช้ได้จริง',
  tTot: 'This or That', tTotV: 'เลือกฝั่ง แล้วบอกเหตุผล', postRw: '+2 ถึง +5',
  tBest: 'โพสต์เด็ดประจำวัน', tBestV: 'สมาชิกโหวต และน้องแก้วกับมะม่วงเลือก', see: 'ดู',
  needFull: 'ท็อป {0} ต้องมี {icon} เต็ม', friendH: 'ชวนเพื่อนใหม่ 1 คนวันนี้', invite: 'ชวนเลย',
  friendHalf: 'ครึ่ง: เพื่อนสมัครผ่านลิงก์คุณและสแกนหน้าผ่าน', friendFull: 'เต็ม: เพื่อนทำภารกิจรายวันเสร็จ หรือได้ {0} ริงวันนี้',
  wallet: 'เงินรางวัลเข้ากระเป๋า Kring ของคุณ จ่ายทุกวันอาทิตย์', close: 'ปิด',
  bpSub: 'คะแนนครึ่งหนึ่งมาจากโหวตของสมาชิก อีกครึ่งมาจากน้องแก้วกับมะม่วงเลือก คนชนะได้ +{0} ริงตอนเที่ยงคืน',
  bpToday: 'โหวตเยอะสุดวันนี้', bpYesterday: 'โพสต์เด็ดเมื่อวาน', bpNone: 'วันนี้ยังไม่มีโหวต กดโหวตโพสต์ที่ชอบได้เลย',
  bpVotes: '{0} โหวต', bpVote1: '1 โหวต', kAnswer: 'คำตอบ Ask BKK', kQuestion: 'คำถาม Ask BKK', kSoi: 'กระทู้ซอย', kReason: 'เหตุผล This or That',
};
export function d2Tx(lang: string) {
  const T = lang === 'th' ? D2_TH : D2_EN;
  return (k: D2Key, ...a: (string | number)[]) => a.reduce<string>((s, v, i) => s.split(`{${i}}`).join(String(v)), T[k]);
}
export type D2T = ReturnType<typeof d2Tx>;
