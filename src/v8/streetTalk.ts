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

/** 25 Dec (founder: "it should have subtle mango and kaew to check thread luck and other options also"): after the day's pair, one bird at a time points at one
 *  sign. Every line says only what is really behind the sign. Three per sign, a new one each day; 'done' is for a member whose card is already picked. */
export type HintSign = 'luck' | 'thread' | 'today' | 'tools';
export const HINTS: { k: HintSign; who: 0 | 1; say: [string, string][]; done?: [string, string] }[] = [
  { k: 'luck', who: 0, say: [['ไพ่วันนี้ของเธอยังคว่ำอยู่เลย', 'Your card today is still face down.'], ['อยากรู้เรื่องความรักไหม เดี๋ยวแก้วจิกไพ่ให้', 'Curious about love? I’ll pick you a card.'], ['ปากพร้อมแล้ว มาเปิดไพ่กัน', 'My beak is ready. Let’s pick your card.']],
    done: ['ไพ่ของเธออยู่ข้างใน อ่านซ้ำได้นะ', 'Your card is still inside. Read it again?'] },
  { k: 'thread', who: 1, say: [['ถามอะไรก็ได้ใน Thread มะม่วงตอบเอง', 'Ask anything in Thread. I answer. I’m very wise.'], ['มีเรื่องเล่าไหม ไปเล่าใน Thread สิ', 'Got a story? Tell it in Thread.'], ['อยากบ่นก็ไป Thread มะม่วงฟังอยู่', 'Need to complain? Thread. I’m listening.']] },
  { k: 'today', who: 0, say: [['ไม่รู้จะไปไหน ดู TODAY ก่อน', 'No plans yet? Look in Today.'], ['อยากรู้ว่าแถวนี้มีอะไร แตะ TODAY เลย', 'What’s on nearby? Tap Today.'], ['ก่อนออกไป เช็กฝุ่นใน TODAY ก่อนนะ', 'Going out? Check the air in Today first.']] },
  { k: 'tools', who: 1, say: [['เดตน่าเบื่อเหรอ TOOLS มีสายหลอกให้หนี', 'Boring date? Tools has a fake call.'], ['เสียงดังจนคุยไม่ได้ เปิดป้ายไฟใน TOOLS', 'Too loud to talk? Tools has a light sign.'], ['ให้มะม่วงโทรหาไหม กดใน TOOLS', 'Want me to call you? It’s in Tools.']] },
];
/** the four hints of a day, in the order the birds say them */
export function hintsOf(day: string, picked: boolean): { k: HintSign; who: 0 | 1; th: string; en: string }[] {
  const n = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.UTC(2026, 11, 25)) / DAY); const d = Number.isFinite(n) ? n : 0;
  return HINTS.map((h) => { const l = picked && h.done ? h.done : h.say[((d % h.say.length) + h.say.length) % h.say.length]; return { k: h.k, who: h.who, th: l[0], en: l[1] }; });
}

/** 26 Dec (audit release 2): the birds speak from what this member has and has not done today. `steps` comes from the account
 *  (kr8_my_next: 'msg' unread message, 'vote' not voted, 'luck' card face down, 'goal' yesterday's card not answered, then the
 *  signs). Each line says only what is true for that member; null or empty steps = the plain four hints of the day. */
export type StepKey = HintSign | 'msg' | 'vote' | 'goal';
export const STEP_SAY: Record<'msg' | 'vote' | 'goal', { who: 0 | 1; say: [string, string] }> = {
  msg: { who: 1, say: ['มีคนทักเธอมานะ ยังไม่ได้อ่านเลย', 'Someone messaged you. Still unread.'] },
  vote: { who: 0, say: ['วันนี้เธอยังไม่ได้โหวตเลย เลือกข้างหน่อย', 'You haven’t voted today. Pick a side.'] },
  goal: { who: 0, say: ['ไพ่เมื่อวาน เป็นจริงไหม มาบอกแก้วหน่อย', 'Yesterday’s card. Did it come true? Tell me.'] },
};
export const STEP_MAX = 4;
export function hintsFor(day: string, picked: boolean, steps?: readonly string[] | null): { k: StepKey; who: 0 | 1; th: string; en: string }[] {
  const base = hintsOf(day, picked);
  if (!steps || !steps.length) return base;
  const out: { k: StepKey; who: 0 | 1; th: string; en: string }[] = [];
  for (const k of steps) {
    if (out.some((x) => x.k === k)) continue;
    if (k === 'msg' || k === 'vote' || k === 'goal') { const h = STEP_SAY[k]; out.push({ k, who: h.who, th: h.say[0], en: h.say[1] }); }
    else { const b = base.find((x) => x.k === k); if (b) out.push(b); }
    if (out.length >= STEP_MAX) break;
  }
  return out.length ? out : base;
}
