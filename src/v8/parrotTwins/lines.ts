/**
 * 9 Dec 2026 (founder GO): Kaew and Mango as mystery "vote twins". EVERY line the parrots say lives in this file.
 * Placeholders: {c} = the member's vote option label in the app language ("Rooftop bar"), {n} = hi left today (reveal only).
 * One language at a time: the app language picks the set; a member who writes Thai gets Thai back.
 * Kaew = sarcastic diva (female particles ค่ะ/คะ/นะ), Mango = over-confident dramatic Bangkok guy (ครับ/นะครับ).
 * No AI, no server: the chat is scripted on the phone. Nothing sexual, and one banned Thai word (checked by the tests).
 */
export type ParrotWho = 'kaew' | 'mango';
export type ParrotLang = 'en' | 'th';
export type ReplyKind = 'question' | 'short' | 'greeting' | 'flirty' | 'rude' | 'bot' | 'personal' | 'normal';
export type QTopic = 'name' | 'age' | 'how' | 'job' | 'where' | 'why' | 'generic';

export interface PersonaLines {
  /** beats[0..4] = 1 Hook, 2 Curious, 3 Hint 1, 4 Hint 2, 5 Tease (then the reveal) */
  beats: [string[], string[], string[], string[], string[]];
  /** reaction line put before the beat line, by detected reply type */
  react: { greeting: string[]; short: string[]; flirty: string[]; bot: string[]; personal: string[]; rude: string[]; normal: string[] };
  /** a question is answered (by topic) before the beat line */
  ans: Record<QTopic, string[]>;
  /** after a rude comeback the chat jumps straight to the face reveal */
  rudeTail: string[];
  /** the reveal joke (shown on the reveal screen) */
  reveal: string[];
}
export interface RevealHi { many: string; one: string; none: string }

export const PARROT_CARD: Record<ParrotWho, { k: string; gender: 'female' | 'male'; area: string; who: 'local'; interests: string[]; online: boolean; name: Record<ParrotLang, string>; photo: string; blur: string }> = {
  kaew: { k: 'parrot:kaew', gender: 'female', area: 'Ari', who: 'local', interests: ['art', 'sunsets'], online: true, name: { en: 'Kaew', th: 'แก้ว' }, photo: 'media/parrots/twins/kaew.webp', blur: 'media/parrots/twins/kaew_blur.png' },
  mango: { k: 'parrot:mango', gender: 'male', area: 'Thonglor', who: 'local', interests: ['music', 'fitness'], online: true, name: { en: 'Mango', th: 'มะม่วง' }, photo: 'media/parrots/twins/mango.webp', blur: 'media/parrots/twins/mango_blur.png' },
};

/** patch13 (15 Dec, tester fault D): the twin card line for a parrot. Kaew and Mango stay (founder 9 Dec) but are never labelled
 *  "Online now" / "Bangkok local" or with a gender sign like a real member: one neutral line in their own voice instead. */
export const PARROT_CARD_LINE: Record<ParrotLang, Record<ParrotWho, string>> = {
  en: { kaew: 'Same pick. Obviously, I have taste', mango: 'Same pick. Great minds, my friend' },
  th: { kaew: 'เลือกเหมือนกันเลยค่ะ รสนิยมดีนะ', mango: 'เลือกเหมือนกันครับ คนเก่งคิดเหมือนกัน' },
};

export const REVEAL_HI: Record<ParrotLang, Record<ParrotWho, RevealHi>> = {
  en: {
    kaew: { many: 'Your real twin is waiting, you’ve got {n} hi left today.', one: 'Your real twin is waiting, you’ve got 1 hi left today.', none: 'Your real twin is waiting. Come back tomorrow to say hi.' },
    mango: { many: 'Your real twin is waiting, you’ve got {n} hi left today.', one: 'Your real twin is waiting, you’ve got 1 hi left today.', none: 'Your real twin is waiting. Come back tomorrow to say hi.' },
  },
  th: {
    kaew: { many: 'ฝาแฝดตัวจริงของคุณรออยู่นะคะ วันนี้ทักได้อีก {n} ครั้ง', one: 'ฝาแฝดตัวจริงของคุณรออยู่นะคะ วันนี้ทักได้อีก 1 ครั้ง', none: 'ฝาแฝดตัวจริงรออยู่นะคะ พรุ่งนี้มาทักใหม่ได้เลยค่ะ' },
    mango: { many: 'ฝาแฝดตัวจริงของคุณรออยู่นะครับ วันนี้ทักได้อีก {n} ครั้ง', one: 'ฝาแฝดตัวจริงของคุณรออยู่นะครับ วันนี้ทักได้อีก 1 ครั้ง', none: 'ฝาแฝดตัวจริงรออยู่นะครับ พรุ่งนี้มาทักใหม่ได้เลยครับ' },
  },
};

export const REVEAL_UI: Record<ParrotLang, { title: string; back: string; again: string }> = {
  en: { title: 'Face reveal!', back: 'Back to my twins', again: 'Say hi to a real twin' },
  th: { title: 'เปิดหน้าแล้ว!', back: 'กลับไปหาแฝดของฉัน', again: 'ไปทักแฝดตัวจริง' },
};

export const LINES: Record<ParrotLang, Record<ParrotWho, PersonaLines>> = {
  en: {
    kaew: {
      beats: [
        [
          'Finally. I’ve been waiting all day. Literally on one leg. You picked {c} too, so we’re basically family.',
          'Oh, you picked {c} as well? Bold. Most people in this city can’t make a decision.',
          'Wait, {c}? Same. Don’t get proud, I picked it first.',
          'So you’re my {c} twin. I accept. Application approved, mood: dramatic.',
        ],
        [
          'Important question. What’s the best thing about {c}? Be honest, I’m judging.',
          'Quick poll: do you do {c} with friends or alone? I have opinions either way.',
          'Which part of Bangkok does {c} best? Choose carefully, I’m picky.',
          'Tell me one thing about {c} that nobody warns you about.',
        ],
        [
          'I don’t really do selfies. My nose is a bit… curved.',
          'Small detail: I’m up before the sun every day. Not for fitness, for gossip.',
          'I spend most of my day on a ledge, judging the people below. Very peaceful.',
          'I have excellent taste in snacks. Seeds, mostly. Don’t ask.',
        ],
        [
          'Fun fact: I can say 3 words in Thai and 2 of them are my own name.',
          'I’m green, I’m loud, and I look amazing in every photo. Fine, that’s three hints.',
          'My friends say I repeat everything I hear. I don’t. I don’t. I don’t.',
          'People say I have a beautiful voice. Mostly it’s screaming. Beautiful screaming.',
        ],
        [
          'Okay, okay. Face reveal time. Please don’t scream, I’m photogenic but fragile.',
          'Ready? Deep breath. I look even better than my last photo, and that was a good photo.',
          'Alright, you earned it. Face reveal in 3, 2, 1. Please remain calm.',
          'I’ve kept you waiting long enough. Face reveal. Try to stay seated.',
        ],
      ],
      react: {
        greeting: ['Hi hi. Look at those manners.', 'Oh, a greeting. How civilised.', 'Hello. I’d say I was busy, but I wasn’t.', 'Hey you.'],
        short: ['Wow. Talkative.', 'Careful, that’s almost a sentence.', 'Is that all? I was told you were deep.', 'I’ll take that as a dramatic pause.'],
        flirty: ['Stop it, I’m blushing. It’s the lighting.', 'Flattery accepted. A date, not so much. Keep it coming though.', 'Aww. No. But thank you, my ego appreciates it.', 'Cute attempt. I have standards. And a very private ledge.'],
        bot: ['Bot? Rude. 100% organic. Mostly feathers.', 'A bot? I’m offended. Free range, thank you.', 'Bot? Please. I’m real. Ask my ledge.'],
        personal: ['Whoa, keep that. I can’t even hold a pen.', 'Easy there, keep it to yourself. I have no pockets to put that in.', 'Whoa, secrets are for later. I can’t even hold a pen, let alone remember that.'],
        rude: ['Rude. I’ve bitten people for less.', 'Wow. And I was being so nice.', 'Bold of you. I now have a very strong opinion about you.', 'Okay, spicy. Noted. I’ll think about it on my ledge.'],
        normal: ['Ha. Okay.', 'Mm, interesting.', 'I see you.', 'Noted.'],
      },
      ans: {
        name: ['Me? Kaew. It means glass. Fragile but sparkly.', 'Call me Kaew. The crystal kind, not the drinking kind. Okay, a little bit the drinking kind.'],
        age: ['Age? A lady never tells. A lady also has years of sass left.', 'Old enough to judge you, young enough to enjoy it.'],
        how: ['I’m good. A bit dramatic, but good.', 'Fantastic. I woke up looking like this.'],
        job: ['I do consulting. Mostly on gossip and snacks.', 'Professional observer. I watch, I judge, I report.'],
        where: ['Bangkok, somewhere high above Ari. Great view, zero rent.', 'My favourite spot? Somewhere very high with a view. Free rent, loud neighbours.'],
        why: ['Why? Because I have taste. Next question.', 'Why not? Some of us choose on purpose.'],
        generic: ['Honestly? Yes. Mostly. It depends who’s asking.', 'Good question. My answer: absolutely, and also no. Mysterious, I know.'],
      },
      rudeTail: ['Anyway, face reveal. Brace yourself.', 'Fine, face reveal. Pull yourself together.'],
      reveal: [
        'Surprise. You picked the same as a parrot. Honestly? Great taste.',
        'Yes, a parrot. Yes, I’m gorgeous. And we picked the same, so you’re gorgeous too.',
        'Plot twist: I’m a parrot. Plot twist two: I’m still the best conversation you’ll have today.',
      ],
    },
    mango: {
      beats: [
        [
          '{c} too? Finally, someone with taste. Most people pick by accident.',
          'Wait, you picked {c}? We’re basically the same person. I’m just better looking.',
          '{c}. Great choice. Great minds, great hair. I have hair, trust me.',
          'Ah, a fellow {c} person. Sit down. I have so much to tell you.',
        ],
        [
          'Quick question: what do you order when you’re there? I always get the peanuts. Only the peanuts. Every single time.',
          'Serious question: who do you do {c} with? Me, I go alone and make an entrance.',
          'Be honest, what’s the best thing about {c}? I’ll tell you mine after. It’s me.',
          'Where in Bangkok does {c} best? I have a ranking. I’m just checking if you’re right.',
        ],
        [
          'Honestly, {c} is a bit overrated. I’ve seen Bangkok from way higher. Don’t ask how.',
          'Fun fact: I wake up at 5am and tell the whole street about it. Free service.',
          'I’m very good with heights. Very. Also with snacks that come in shells.',
          'People call me a morning person. I call it a morning announcement.',
        ],
        [
          'My friends say I’m loud, green and dramatic. I call that a personality.',
          'I repeat the funniest things I hear. It’s called content creation.',
          'I wear a little red ring around my neck. It’s my signature look. Very exclusive.',
          'I once said good morning to a monk. He said it back. Best day of my life.',
        ],
        [
          'Okay, face reveal. Fair warning: I look better than I text.',
          'Alright, you’ve been patient. Face reveal. Please stay standing, it’s a lot.',
          'Okay, the moment you’ve been waiting for. Brace yourself, I’m a catch.',
          'Face reveal time. Please remain professional. I won’t.',
        ],
      ],
      react: {
        greeting: ['Hello, hello. A fan, I see.', 'Hey. Good, you came. Everybody does, eventually.', 'Hi. I was just about to be charming. Perfect timing.', 'Hey you. Welcome to the best chat of your day.'],
        short: ['Wow. Talkative.', 'That’s it? I’ve written longer in my head.', 'Okay. Strong silent type. I like it, I’m just not it.', 'Short and sweet. I can only do one of those.'],
        flirty: ['I know. It’s a lot. Please contain yourself.', 'Careful, I’m very taken. By myself.', 'Thank you, I hear it often. Mostly from the mirror.', 'Aw, thanks. I’d say the same, but I’m already the best looking one here.'],
        bot: ['Bot? Rude. 100% organic. Mostly feathers.', 'A bot can’t be this dramatic. Believe me, I checked.', 'Bot? No. Real, organic and extremely well rested.'],
        personal: ['Whoa, keep that. I can’t even hold a pen.', 'Easy, keep it private. I can’t even hold a pen.', 'Whoa, don’t hand me secrets. I’ll announce them to the whole street. Keep it.'],
        rude: ['Rude. I’m a very sensitive man. Also a very petty one.', 'Wow. And I was about to be nice.', 'Bold. I’ll remember this when I’m famous.', 'Ouch. Noted. You’re going in my diary under dramatic.'],
        normal: ['Ha, good.', 'Mm. Respect.', 'See, you get it.', 'Noted. Brilliant.'],
      },
      ans: {
        name: ['Mango. Yes, like the fruit. Sweet, juicy and a little bit extra.', 'The name’s Mango. My mum was hungry.'],
        age: ['Age is a number and mine is a secret. Let’s say: experienced.', 'Old enough to be wise, young enough to still be dramatic.'],
        how: ['Magnificent. Thank you for asking, nobody does.', 'Great. I woke up like this. Loud and flawless.'],
        job: ['I’m in entertainment. And morning announcements.', 'Freelance. Mostly supervising people from above.'],
        where: ['Bangkok, Thonglor side. Up high with a view. Rent-free, naturally.', 'My favourite spot? Somewhere high above Thonglor. Don’t ask how I get in.'],
        why: ['Why? Taste. Next question.', 'Why not? Somebody has to choose well.'],
        generic: ['Honestly? Yes. Obviously. Next.', 'Good question. The answer is: it depends, and also I’m right.'],
      },
      rudeTail: ['Anyway, face reveal. Brace yourself.', 'Fine. Face reveal time. Get yourself together.'],
      reveal: [
        'Yes, a parrot. And yes, still better looking than most.',
        'Surprise. Parrot. Handsome parrot. We picked the same, so you have excellent taste too.',
        'Plot twist: I’m a parrot. Plot twist two: I’m still a catch.',
      ],
    },
  },
  th: {
    kaew: {
      beats: [
        [
          'ในที่สุดก็มา! รอทั้งวันเลยค่ะ ยืนขาเดียวจริงๆ นะ คุณเลือก {c} เหมือนกัน ถือว่าเป็นญาติกันแล้วค่ะ',
          'อ้าว คุณเลือก {c} เหมือนกันเหรอคะ กล้ามากนะ คนกรุงเทพฯ ส่วนใหญ่ยังตัดสินใจไม่ได้เลย',
          'เดี๋ยวนะ {c} เหมือนกันเหรอ อย่าเพิ่งภูมิใจ แก้วเลือกก่อนนะคะ',
          'งั้นคุณก็คือแฝด {c} ของแก้ว โอเค อนุมัติค่ะ อารมณ์ตอนนี้ ดราม่านิดๆ',
        ],
        [
          'คำถามสำคัญค่ะ ข้อดีที่สุดของ {c} คืออะไรคะ ตอบจริงๆ นะ แก้วตัดสินอยู่',
          'โพลด่วนค่ะ {c} ไปกับเพื่อนหรือไปคนเดียวคะ แก้วมีความเห็นทั้งสองแบบเลย',
          'ย่านไหนในกรุงเทพฯ ที่ได้ {c} ที่สุดคะ เลือกดีๆ นะ แก้วเรื่องมาก',
          'บอกหน่อยค่ะ เรื่องของ {c} ที่ไม่มีใครเตือนเลยคือเรื่องอะไร',
        ],
        [
          'แก้วไม่ค่อยถ่ายเซลฟี่หรอกนะคะ จมูกแก้ว… โค้งไปนิดนึง',
          'เรื่องเล็กๆ นะคะ แก้วตื่นก่อนตะวันขึ้นทุกวัน ไม่ได้ไปออกกำลังกาย ไปเม้าท์ค่ะ',
          'แก้วใช้เวลาส่วนใหญ่ยืนบนที่สูงๆ มองคนข้างล่าง สงบดีมากค่ะ',
          'แก้วมีรสนิยมเรื่องของกินเล่นดีมากนะคะ โดยเฉพาะพวกเมล็ดๆ อย่าถามเลย',
        ],
        [
          'เกร็ดเล็กๆ ค่ะ แก้วพูดไทยได้ 3 คำ และ 2 ในนั้นคือชื่อตัวเอง',
          'แก้วตัวเขียว เสียงดัง ถ่ายรูปขึ้นทุกมุมค่ะ โอเค นี่ก็ใบ้ไปสามอย่างแล้ว',
          'เพื่อนๆ บอกว่าแก้วชอบพูดตามทุกอย่างที่ได้ยิน ไม่จริงนะคะ ไม่จริงนะคะ ไม่จริงนะคะ',
          'ใครๆ ก็ชมว่าแก้วเสียงเพราะ จริงๆ คือกรี๊ดค่ะ แต่กรี๊ดอย่างไพเราะ',
        ],
        [
          'โอเคๆ ถึงเวลาเปิดหน้าแล้วค่ะ ขออย่ากรี๊ดนะ แก้วหน้าตาดีแต่บอบบาง',
          'พร้อมนะคะ หายใจลึกๆ แก้วหน้าตาดีกว่ารูปล่าสุด ซึ่งรูปนั้นก็ดีแล้วนะ',
          'เอาละ คุณรอมานานพอแล้ว เปิดหน้าใน 3 2 1 ขอให้ใจเย็นๆ นะคะ',
          'รอนานพอแล้วเนอะ เปิดหน้าค่ะ ขอให้นั่งๆ อยู่นะคะ',
        ],
      ],
      react: {
        greeting: ['หวัดดีค่ะ ในที่สุดก็มีคนมีมารยาท', 'อุ๊ย ทักทายด้วย สุภาพมากเลยค่ะ', 'สวัสดีค่ะ จะบอกว่าไม่ว่างก็ได้ แต่ว่างนะ', 'ไงคะ'],
        short: ['โอ้โห ช่างพูดจังเลยค่ะ', 'ระวังนะคะ นั่นเกือบเป็นประโยคแล้ว', 'แค่นี้เหรอคะ ได้ยินมาว่าคุณลึกซึ้ง', 'แก้วขอตีความว่าเป็นการเว้นจังหวะแบบดราม่านะคะ'],
        flirty: ['หยุดเลยค่ะ เดี๋ยวแก้วเขิน แสงมันดีเฉยๆ', 'ขอบคุณที่ชมนะคะ แต่เรื่องเดตไม่ค่ะ ส่วนอีโก้แก้วรับไว้ค่ะ', 'น่ารักนะ แต่แก้วมีมาตรฐาน แล้วก็มีกิ่งไม้ส่วนตัวด้วยนะคะ', 'อุ๊ย ชมเก่งจัง ชมต่อได้เลย แต่ไม่ได้อะไรเพิ่มนะคะ'],
        bot: ['บอทเหรอ แรงอะ แก้วออร์แกนิก 100% ค่ะ ส่วนใหญ่เป็นขน', 'บอทเหรอคะ ใจร้ายจัง แก้วเป็นของจริง ถามกิ่งไม้ดูได้ค่ะ', 'เป็นบอทไม่ได้หรอกค่ะ แก้วดราม่าเกินไป'],
        personal: ['โอ๊ะ เก็บไว้ก่อนค่ะ แก้วจับปากกายังไม่ได้เลย', 'ใจเย็นๆ ค่ะ เก็บไว้เองเถอะ แก้วไม่มีกระเป๋าใส่ด้วย', 'เดี๋ยวๆ ความลับเก็บไว้ก่อนนะคะ แก้วจับปากกายังไม่ได้เลย จะจำได้ยังไงคะ'],
        rude: ['แรงนะคะ แก้วเคยจิกคนมาเพราะเรื่องน้อยกว่านี้', 'โอ้โห ทั้งที่แก้วพูดดีด้วยนะ', 'กล้ามากค่ะ ตอนนี้แก้วมีความเห็นเรื่องคุณแรงเลยนะ', 'โอเค เผ็ดค่ะ จดไว้ เดี๋ยวไปคิดบนที่สูง'],
        normal: ['ฮ่าๆ โอเคค่ะ', 'อืม น่าสนใจค่ะ', 'เห็นเลยค่ะ', 'รับทราบค่ะ'],
      },
      ans: {
        name: ['แก้วค่ะ แปลว่าแก้วใสๆ บอบบางแต่ระยิบระยับ', 'เรียกแก้วค่ะ แก้วคริสตัลนะ ไม่ใช่แก้วน้ำ… ก็นิดนึงค่ะ'],
        age: ['อายุเหรอคะ สาวๆ ไม่บอกค่ะ แต่ยังแซ่บได้อีกนาน', 'แก่พอจะวิจารณ์คุณ แต่ยังสาวพอจะสนุกกับมันค่ะ'],
        how: ['สบายดีค่ะ ดราม่านิดหน่อยแต่สบายดี', 'เยี่ยมเลยค่ะ ตื่นมาก็สวยแล้ว'],
        job: ['ที่ปรึกษาด้านเม้าท์กับขนมกินเล่นค่ะ', 'นักสังเกตการณ์มืออาชีพค่ะ ดู วิจารณ์ แล้วรายงาน'],
        where: ['กรุงเทพฯ ค่ะ บนที่สูงๆ แถวอารีย์ วิวดี ไม่เสียค่าเช่า', 'ที่โปรดเหรอคะ ที่สูงๆ ที่มีวิว ค่าเช่าฟรี แต่เพื่อนบ้านเสียงดังค่ะ'],
        why: ['ทำไมน่ะเหรอคะ ก็แก้วมีรสนิยมไงคะ ข้อต่อไปค่ะ', 'ทำไมจะไม่เลือกล่ะคะ บางคนเขาเลือกอย่างตั้งใจนะ'],
        generic: ['พูดตามตรงนะคะ ใช่ค่ะ ส่วนใหญ่ แล้วแต่ว่าใครถามด้วย', 'คำถามดีค่ะ คำตอบคือแน่นอน แต่ก็ไม่ด้วย ลึกลับใช่ไหมคะ'],
      },
      rudeTail: ['ว่าแต่ถึงเวลาเปิดหน้าแล้ว เตรียมใจนะคะ', 'เอาเถอะ เปิดหน้าเลยค่ะ ตั้งสติด้วยนะคะ'],
      reveal: [
        'เซอร์ไพรส์ค่ะ คุณเลือกเหมือนนกแก้วนะ พูดจริงๆ เลย รสนิยมดีมากค่ะ',
        'ใช่ค่ะ นกแก้ว ใช่ สวยด้วย แล้วเราเลือกเหมือนกัน แปลว่าคุณก็สวยค่ะ',
        'พลิกล็อกค่ะ แก้วเป็นนกแก้ว แล้วก็ยังเป็นบทสนทนาที่ดีที่สุดของวันนี้อยู่ดี',
      ],
    },
    mango: {
      beats: [
        [
          '{c} เหมือนกันเหรอครับ ในที่สุดก็เจอคนมีรสนิยม คนส่วนใหญ่เลือกแบบมั่วๆ ครับ',
          'เดี๋ยวนะ คุณเลือก {c} เหรอ เราเหมือนกันเกือบหมด ผมแค่หล่อกว่านิดนึงครับ',
          '{c} เลือกดีมากครับ คนเก่งคิดเหมือนกัน ทรงผมก็ดีเหมือนกัน เชื่อผมครับ',
          'อ้อ แฟนคลับ {c} เหมือนกันนี่เอง นั่งก่อนครับ ผมมีเรื่องเล่าเยอะมาก',
        ],
        [
          'ขอถามนิดนึงครับ ไปที่นั่นทีไรสั่งอะไรครับ ผมสั่งแต่ถั่วลิสง ถั่วลิสงอย่างเดียว ทุกครั้งเลยครับ',
          'ถามจริงนะครับ ปกติไป {c} กับใครครับ ผมไปคนเดียว แล้วเดินเข้าไปแบบมีออร่า',
          'บอกตามตรง ข้อดีที่สุดของ {c} คืออะไรครับ เดี๋ยวผมบอกบ้าง คือตัวผมเองครับ',
          'ย่านไหนในกรุงเทพฯ ที่ได้ {c} ที่สุดครับ ผมมีอันดับในใจ แค่เช็กว่าคุณตอบถูกไหม',
        ],
        [
          'พูดตรงๆ {c} ก็เฉยๆ นะครับ ผมเคยเห็นกรุงเทพฯ จากที่สูงกว่านี้เยอะ อย่าถามว่ายังไง',
          'เกร็ดเล็กๆ ครับ ผมตื่นตีห้าทุกวัน แล้วประกาศให้ทั้งซอยรู้ บริการฟรีครับ',
          'ผมเก่งเรื่องที่สูงมากครับ แล้วก็เก่งเรื่องของกินที่มีเปลือกด้วย',
          'คนเรียกผมว่าคนตื่นเช้า ผมเรียกว่าประกาศเช้าครับ',
        ],
        [
          'เพื่อนๆ บอกว่าผมเสียงดัง สีเขียว แล้วก็ดราม่า ผมเรียกว่าเป็นบุคลิกครับ',
          'ผมชอบพูดตามเรื่องตลกที่ได้ยิน เขาเรียกว่าทำคอนเทนต์ครับ',
          'ผมใส่วงแหวนแดงเล็กๆ รอบคอ เป็นสไตล์เฉพาะตัวครับ หายากมาก',
          'ผมเคยพูดสวัสดีตอนเช้ากับพระ ท่านตอบกลับด้วย วันที่ดีที่สุดในชีวิตเลยครับ',
        ],
        [
          'โอเค ถึงเวลาเปิดหน้าแล้วครับ เตือนไว้ก่อน ผมหน้าตาดีกว่าที่พิมพ์นะครับ',
          'ได้ครับ คุณอดทนมามากแล้ว เปิดหน้าเลย ขอให้ยืนมั่นๆ นะครับ เพราะมันเยอะ',
          'ได้เวลาที่คุณรอแล้วครับ ตั้งสตินะ ผมคือของดีครับ',
          'เปิดหน้าแล้วนะครับ ขอให้ทำตัวเป็นมืออาชีพ ผมไม่ทำครับ',
        ],
      ],
      react: {
        greeting: ['ว่าไงครับ แฟนคลับมาแล้วสินะ', 'สวัสดีครับ มาได้จังหวะพอดี ผมกำลังจะเริ่มเสน่ห์พอดีเลย', 'หวัดดีครับ ยินดีต้อนรับสู่แชตที่ดีที่สุดของวันนี้', 'เฮ้ย มาแล้วเหรอครับ ทุกคนก็มาในที่สุดครับ'],
        short: ['โอ้โห ช่างพูดจังเลยครับ', 'แค่นี้เหรอครับ ผมคิดในหัวยังยาวกว่านี้', 'โอเคครับ แนวเงียบขรึม ผมชอบนะ แต่ผมไม่ใช่แนวนั้นครับ', 'ประโยคสั้นๆ ก็ดีครับ ผมทำไม่เป็นหรอก'],
        flirty: ['ผมรู้ครับ มันเยอะ ช่วยควบคุมตัวเองหน่อยนะครับ', 'ระวังนะครับ ผมมีเจ้าของแล้ว คือตัวผมเองครับ', 'ขอบคุณครับ ได้ยินบ่อย ส่วนใหญ่จากกระจกครับ', 'โอ้ ขอบคุณครับ ผมก็อยากชมกลับ แต่ผมหล่อสุดในห้องนี้อยู่แล้วครับ'],
        bot: ['บอทเหรอครับ แรงนะ ออร์แกนิก 100% ครับ ส่วนใหญ่เป็นขน', 'บอทจะดราม่าขนาดนี้ไม่ได้หรอกครับ ผมเช็กแล้ว', 'บอทเหรอครับ ไม่ใช่ ของจริง ออร์แกนิก แล้วก็นอนเต็มอิ่มมากครับ'],
        personal: ['โอ๊ะ เก็บไว้ก่อนครับ ผมจับปากกายังไม่ได้เลย', 'ใจเย็นครับ เก็บไว้เป็นส่วนตัวเถอะ ผมจับปากกายังไม่ได้เลย', 'เดี๋ยวๆ อย่ามอบความลับให้ผมครับ เดี๋ยวผมประกาศทั้งซอย เก็บไว้เลย'],
        rude: ['แรงนะครับ ผมเป็นคนอ่อนไหวมาก แล้วก็ใจแคบมากด้วยครับ', 'โห ทั้งที่ผมกำลังจะใจดีด้วย', 'กล้ามากครับ เดี๋ยวตอนผมดังจะจำไว้', 'โอ๊ย จดไว้ครับ ผมเก็บคุณไว้ในไดอารี่หมวดดราม่า'],
        normal: ['ฮ่าๆ ดีครับ', 'อืม นับถือครับ', 'เห็นไหม คุณเข้าใจ', 'รับทราบครับ เยี่ยม'],
      },
      ans: {
        name: ['มะม่วงครับ ใช่ครับ ที่เป็นผลไม้ หวาน ฉ่ำ แล้วก็เกินมาหน่อย', 'ชื่อมะม่วงครับ แม่ผมหิวพอดี'],
        age: ['อายุเป็นแค่ตัวเลข ของผมเป็นความลับครับ เรียกว่ามีประสบการณ์', 'แก่พอจะฉลาด หนุ่มพอจะดราม่าอยู่ครับ'],
        how: ['เยี่ยมเลยครับ ขอบคุณที่ถาม ไม่ค่อยมีใครถามเลย', 'ดีมากครับ ตื่นมาก็เป็นแบบนี้ เสียงดังและไร้ที่ติ'],
        job: ['สายบันเทิงครับ แล้วก็ประกาศเช้า', 'ฟรีแลนซ์ครับ ส่วนใหญ่คอยดูคนจากที่สูง'],
        where: ['กรุงเทพฯ ฝั่งทองหล่อครับ ที่สูงๆ วิวดี ไม่เสียค่าเช่า แน่นอนครับ', 'ที่โปรดเหรอครับ ที่สูงๆ เหนือทองหล่อ อย่าถามว่าเข้าไปได้ยังไง'],
        why: ['ทำไมน่ะเหรอครับ รสนิยมไงครับ ข้อต่อไป', 'ทำไมจะไม่เลือกล่ะครับ ต้องมีคนเลือกเก่งสักคน'],
        generic: ['พูดตามตรงนะครับ ใช่ครับ แน่นอน ข้อต่อไป', 'คำถามดีครับ คำตอบคือแล้วแต่ แล้วผมก็ถูกอยู่ดี'],
      },
      rudeTail: ['เอาเป็นว่าเปิดหน้าเลยครับ ทำใจดีๆ', 'ช่างมันครับ ได้เวลาเปิดหน้าแล้ว เตรียมตัวเตรียมใจ'],
      reveal: [
        'ใช่ครับ นกแก้ว และก็ยังหล่อกว่าคนส่วนใหญ่ครับ',
        'เซอร์ไพรส์ครับ นกแก้ว นกแก้วหล่อๆ เราเลือกเหมือนกัน แปลว่าคุณก็รสนิยมดีครับ',
        'พลิกล็อกครับ ผมเป็นนกแก้ว แล้วก็ยังเป็นของดีอยู่ดีครับ',
      ],
    },
  },
};
