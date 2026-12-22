import { tx } from './tx';
/** Daily rules v2 (13 Dec): every line on the new board, How to win and Best post sheets. One language at a time:
 *  Thai mode = Thai only, every other language = English (the other four languages fall back to English on these screens). */
export const D2_EN = {
  title: 'Today’s race', dToday: 'Today', dYest: 'Yesterday', dPick: 'Pick a day', dPast: 'Race · {0}', dYestT: 'Yesterday’s race', dEmpty: 'No winner', dNone: 'No race results for this day.', racing: '{0} racing', prizes: '{0} prizes', left: '{0}h {1}m left', final: 'Final', back: 'Back',
  howWin: 'How to win', you: 'You', youName: 'You · {0}',
  seatTop: 'Free · bring a friend', seatRest: 'Free · earn Rings', freeOne: '#{0} free', freeRun: '#{0}–#{1} free', freeTop: 'Bring a friend to take one', freeRest: 'Earn Rings to take one', each: '{0} each', top5: 'Top {0} need a full {icon} today', wins: 'Everyone above this line wins at {0}',
  aLevel: '{0} is level with you.', aLevelV: '1 Ring to pass.', aPass: '{0} is just above you.', aPassV: '{0} Rings to pass.', aPass1: '1 Ring to pass.',
  aFull: 'Bring a friend today.', aFullV: 'A full {icon} moves you into the top {0}.', aSeat: 'A ฿{0} seat is waiting.', aSeatV: '{0} Rings to take it.', aSeat1: '1 Ring to take it.',
  aTop: 'You’re #1.', aTopV: 'Hold it till {0}.', go: 'Go', loading: 'Loading…', empty: 'No Rings yet today. Be the first.',
  iconHalf: 'Friend joined today', iconFull: 'Friend joined and played today', iconNone: 'No new friend today', needed: 'needed', freeSeat: 'Free prize, nobody here yet', freeSeatTop: 'Free prize · bring a friend', top5Cap: 'Top {0} · {icon} = brought a new friend today', zone: 'Prize zone · everyone above wins at {0}',
  // How to win
  hwSub: 'Most Rings by {0} wins. New race every day.', earn: 'Earn Rings today',
  tDaily: 'Daily set', tDailyV: 'Flip, vote, 3 hearts',
  tPost: 'Post a Reel or photo', tPostV: 'Your day in Bangkok',
  tShare: 'Share your Reel or card', tShareV: 'Hearts from outside Kring count too', share: 'Share',
  tAsk: 'Answer Ask BKK', tAskV: 'Share a real tip',
  tTot: 'This or That', tTotV: 'Pick a side, say why', postRw: '+2 to +5',
  tBest: 'Best post of the day', tBestV: 'Your best Ask BKK answer, Soi post or This or That reason. Members vote, Kaew & Mango pick. +{0} Rings.', see: 'See',
  needFull: 'Top {0} seats need a full {icon}', friendH: 'Bring 1 new friend today', invite: 'Invite',
  friendHalf: 'half: they join with your link and pass the face check', friendFull: 'full: they earn {0} Rings today from any task: Reels, photos, Ask BKK, This or That, hearts, Soi, the Daily set and more',
  wallet: 'Wins land in your Kring wallet. Cash out from ฿{0}, paid every Sunday.', close: 'Close',
  // Best post sheet
  bpSub: 'Your best Ask BKK answer, Soi post or This or That reason. Members vote, Kaew & Mango pick. +{0} Rings.', bpHow: 'Half the score is member votes, half is the Kaew & Mango pick. The winner gets the Rings at {0}.',
  bestToday: 'Best post today', bestOpen: 'Your best post can win +{0} Rings',
  bpToday: 'Most voted today', bpYesterday: 'Last race’s best post', bpNone: 'No votes yet today. Vote for posts you like.',
  bpVotes: '{0} votes', bpVote1: '1 vote', kAnswer: 'Ask BKK answer', kQuestion: 'Ask BKK question', kSoi: 'Soi thread', kReason: 'This or That reason',
} as const;
export type D2Key = keyof typeof D2_EN;
export const D2_TH: Record<D2Key, string> = {
  title: 'แข่งวันนี้', dToday: 'วันนี้', dYest: 'เมื่อวาน', dPick: 'เลือกวัน', dPast: 'แข่ง · {0}', dYestT: 'แข่งเมื่อวาน', dEmpty: 'ไม่มีผู้ชนะ', dNone: 'ไม่มีผลแข่งของวันนี้', racing: 'แข่งอยู่ {0} คน', prizes: '{0} รางวัล', left: 'เหลือ {0} ชม. {1} นาที', final: 'ผลสุดท้าย', back: 'กลับ',
  howWin: 'วิธีชนะ', you: 'คุณ', youName: 'คุณ · {0}',
  seatTop: 'ว่าง · ชวนเพื่อนมานั่ง', seatRest: 'ว่าง · เก็บริงมานั่ง', freeOne: '#{0} ว่าง', freeRun: '#{0}–#{1} ว่าง', freeTop: 'ชวนเพื่อนมา 1 คนก็ได้ที่นั่ง', freeRest: 'เก็บริงเพิ่มก็ได้ที่นั่ง', each: 'ที่นั่งละ {0}', top5: 'ท็อป {0} ต้องมี {icon} เต็มวันนี้', wins: 'ทุกคนเหนือเส้นนี้ได้รางวัลตอน {0}',
  aLevel: '{0} มีริงเท่าคุณแล้ว', aLevelV: 'อีก 1 ริงก็แซงได้', aPass: '{0} อยู่เหนือคุณอันดับเดียว', aPassV: 'อีก {0} ริงก็แซงได้', aPass1: 'อีก 1 ริงก็แซงได้',
  aFull: 'ชวนเพื่อนวันนี้', aFullV: 'มี {icon} เต็มแล้วจะได้ขึ้นท็อป {0}', aSeat: 'ที่นั่ง ฿{0} ยังว่างอยู่', aSeatV: 'อีก {0} ริงก็ได้ที่นั่ง', aSeat1: 'อีก 1 ริงก็ได้ที่นั่ง',
  aTop: 'คุณอันดับ 1 อยู่', aTopV: 'รักษาไว้ให้ถึง {0}', go: 'ไปเลย', loading: 'กำลังโหลด…', empty: 'วันนี้ยังไม่มีใครได้ริง มาเป็นคนแรกกัน',
  iconHalf: 'เพื่อนสมัครแล้ววันนี้', iconFull: 'เพื่อนสมัครและเล่นแล้ววันนี้', iconNone: 'วันนี้ยังไม่มีเพื่อนใหม่', needed: 'ยังไม่มี', freeSeat: 'รางวัลว่าง ยังไม่มีใครนั่ง', freeSeatTop: 'รางวัลว่าง · ชวนเพื่อนมา', top5Cap: 'ท็อป {0} · {icon} = ชวนเพื่อนใหม่มาวันนี้', zone: 'โซนรางวัล · ทุกคนเหนือเส้นนี้ได้รางวัลตอน {0}',
  hwSub: 'ใครได้ริงมากสุดก่อน {0} ชนะ เริ่มใหม่ทุกวัน', earn: 'เก็บริงวันนี้',
  tDaily: 'ภารกิจรายวัน', tDailyV: 'เปิดการ์ด โหวต กดหัวใจ 3 ครั้ง',
  tPost: 'โพสต์รีลหรือรูป', tPostV: 'วันของคุณในกรุงเทพฯ',
  tShare: 'แชร์รีลหรือการ์ดของคุณ', tShareV: 'หัวใจจากคนนอก Kring ก็นับด้วย', share: 'แชร์',
  tAsk: 'ตอบ Ask BKK', tAskV: 'แชร์ทิปที่ใช้ได้จริง',
  tTot: 'This or That', tTotV: 'เลือกฝั่ง แล้วบอกเหตุผล', postRw: '+2 ถึง +5',
  tBest: 'โพสต์เด็ดประจำวัน', tBestV: 'คำตอบ Ask BKK โพสต์ในซอย หรือเหตุผล This or That ที่ดีที่สุดของคุณ สมาชิกโหวต น้องแก้วกับมะม่วงเลือก รับ +{0} ริง', see: 'ดู',
  needFull: 'ท็อป {0} ต้องมี {icon} เต็ม', friendH: 'ชวนเพื่อนใหม่ 1 คนวันนี้', invite: 'ชวนเลย',
  friendHalf: 'ครึ่ง: เพื่อนสมัครผ่านลิงก์คุณและสแกนหน้าผ่าน', friendFull: 'เต็ม: เพื่อนได้ {0} ริงวันนี้ จากงานไหนก็ได้ ทั้งรีล รูป ตอบ Ask BKK โหวต This or That หัวใจ ซอย ภารกิจรายวัน และอื่นๆ',
  wallet: 'เงินรางวัลเข้ากระเป๋า Kring ถอนได้ตั้งแต่ ฿{0} จ่ายทุกวันอาทิตย์', close: 'ปิด',
  bpSub: 'คำตอบ Ask BKK โพสต์ในซอย หรือเหตุผล This or That ที่ดีที่สุดของคุณ สมาชิกโหวต น้องแก้วกับมะม่วงเลือก รับ +{0} ริง', bpHow: 'คะแนนครึ่งหนึ่งมาจากโหวตของสมาชิก อีกครึ่งมาจากน้องแก้วกับมะม่วงเลือก คนชนะได้ริงตอน {0}',
  bestToday: 'โพสต์เด็ดวันนี้', bestOpen: 'โพสต์เด็ดของคุณรับได้ +{0} ริง',
  bpToday: 'โหวตเยอะสุดวันนี้', bpYesterday: 'โพสต์เด็ดรอบที่แล้ว', bpNone: 'วันนี้ยังไม่มีโหวต กดโหวตโพสต์ที่ชอบได้เลย',
  bpVotes: '{0} โหวต', bpVote1: '1 โหวต', kAnswer: 'คำตอบ Ask BKK', kQuestion: 'คำถาม Ask BKK', kSoi: 'กระทู้ซอย', kReason: 'เหตุผล This or That',
};
export function d2Tx(lang: string) {
  const T = lang === 'th' ? D2_TH : tx(D2_EN);
  return (k: D2Key, ...a: (string | number)[]) => a.reduce<string>((s, v, i) => s.split(`{${i}}`).join(String(v)), T[k]);
}
export type D2T = ReturnType<typeof d2Tx>;
/** the close time in words (13 Dec founder: the race closes at 20:00 Bangkok = "8 pm" / "2 ทุ่ม"; key daily2_close_hour) */
export function closeWord(hour: number, lang: string): string {
  const h = ((Math.round(hour) % 24) + 24) % 24;
  if (lang === 'th') return h === 0 ? 'เที่ยงคืน' : h === 12 ? 'เที่ยงวัน' : h >= 19 ? `${h - 18} ทุ่ม` : h >= 13 ? `บ่าย ${h - 12} โมง` : `${h}:00 น.`;
  return tx(h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? `${h} am` : `${h - 12} pm`);   // 22 Dec QA: "8 pm" in the reader's language
}
