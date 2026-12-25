/** Kaew and Mango on the wire over the Soi street: one small exchange a day (25 Dec, founder: "kaew and mango everyday new witty replies").
 *  [Kaew Thai, Mango Thai, Kaew English, Mango English]. Kaew is the eager one, Mango the dry one. The day decides the pair, so everyone sees the same one that day. */
export const TALK: [string, string, string, string][] = [
  ['คู่นั้นกางร่มคันเดียวกัน น่ารักจัง', 'อีกคันลืมไว้บนรถไฟฟ้าต่างหาก', 'They’re sharing one umbrella. So cute.', 'The other one is on the BTS. Forgotten.'],
  ['เขาบอกว่าใกล้ถึงแล้ว', 'แปลว่ายังไม่ได้อาบน้ำ', 'He says he’s almost here.', 'So he hasn’t showered yet.'],
  ['นักท่องเที่ยวถ่ายรูปเราด้วย!', 'บอกเขาถ่ายใหม่ มุมซ้ายฉันดูดีกว่า', 'The tourists took our photo!', 'Tell them to redo it. My left side is better.'],
  ['วันนี้จะเริ่มลดหวาน', 'ชานมหวานน้อย แก้วใหญ่สุด ใช่ไหม', 'I’m cutting down on sugar today.', 'Less sweet milk tea. Largest cup. Right?'],
  ['เธออ่านแล้วไม่ตอบ', 'อย่างน้อยก็อ่านหนังสือออก', 'She read it and didn’t reply.', 'At least she can read.'],
  ['แมวตัวนั้นมองเราอยู่', 'มองเหมือนเราเป็นเมนู', 'That cat is staring at us.', 'Like we’re the menu.'],
  ['คืนนี้จะนอนเร็ว', 'พูดประโยคนี้ตอนตีสองทุกคืน', 'Early night tonight.', 'You say that at 2 am every night.'],
  ['รถไฟฟ้าขบวนนี้ว่างจัง', 'ลองขึ้นตอนหกโมงเย็นสิ', 'That train looks so empty.', 'Try it at 6 pm.'],
  ['อยากมีคนไปกินข้าวด้วย', 'คนเต็มซอย ทักสักคนก่อน', 'I want someone to eat with.', 'The soi is full of people. Say hi to one.'],
  ['สั่งเผ็ดน้อยนะ', 'เผ็ดน้อยของป้า คือร้องไห้ข้างเดียว', 'I ordered it mild.', 'Auntie’s mild means you cry from one eye.'],
  ['เขาถามว่าโสดไหม', 'บอกว่าโสด แต่เลือกอยู่', 'He asked if I’m single.', 'Say yes. But picky.'],
  ['ช่วงนี้เก็บเงินเก่งมาก', 'เก็บไว้ในตะกร้าช้อปปิ้งหมดเลย', 'I’ve been so good at saving.', 'All of it in your shopping cart.'],
  ['พี่วินบอกห้านาทีถึง', 'หลับตาแป๊บเดียว ลืมตาอีกทีถึงแล้ว', 'The bike taxi says five minutes.', 'Close your eyes. You won’t want to look.'],
  ['ซักผ้าเสร็จแล้ว!', 'ฝนเลยมาตามนัด', 'I finished the laundry!', 'And the rain came right on time.'],
  ['เขาบอกว่าแล้วแต่เธอเลย', 'กับดัก อย่าเพิ่งเลือกร้าน', 'He said “up to you”.', 'It’s a trap. Don’t pick the restaurant.'],
  ['กลุ่มเพื่อนนัดเจอกันแล้ว!', 'นัดมาสามปี ยังไม่เคยเจอ', 'The group chat set a date to meet!', 'Three years of plans. Zero meetings.'],
  ['ถ่ายรูปนี้รูปเดียวพอ', 'นี่รูปที่สี่สิบเจ็ดแล้ว', 'Just one photo.', 'This is number forty-seven.'],
  ['พรุ่งนี้จะตื่นมาวิ่ง', 'วิ่งตามรถเมล์ใช่ไหม', 'Tomorrow I’ll wake up and run.', 'After the bus, you mean.'],
  ['หมอดูบอกว่าเนื้อคู่อยู่ใกล้ ๆ', 'ใกล้สุดตอนนี้คือแมว', 'The fortune teller says my soulmate is close.', 'Closest right now is the cat.'],
  ['ทำไมหน้าบึ้งล่ะ', 'นี่หน้าปกติ', 'Why the long face?', 'This is my normal face.'],
  ['เดินไปเซเว่นแป๊บเดียว', 'ได้ของกลับมาเจ็ดอย่าง ลืมของที่จะซื้อ', 'Just a quick trip to 7-Eleven.', 'Back with seven things. Not the one you went for.'],
];
const DAY = 86400e3;
/** the pair for a Bangkok day ('2026-12-25' is the first one) */
export function talkOf(day: string): { kaew: [string, string]; mango: [string, string] } {
  const n = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.UTC(2026, 11, 25)) / DAY); const k = TALK[(((Number.isFinite(n) ? n : 0) % TALK.length) + TALK.length) % TALK.length];
  return { kaew: [k[0], k[2]], mango: [k[1], k[3]] };
}
