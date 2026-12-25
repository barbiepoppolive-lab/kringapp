/**
 * Thread (24 Dec, founder-approved picture thread-v1): one open feed for posts and questions. Pure helpers and words; no React here.
 * One server call (kr8_thread_feed, m474) or, on a server without it, the older Soi feed + questions joined on the phone.
 */
import type { SoiAuthor, SoiItem, SoiQ } from './soiApi';
import { hash } from './luckPick';

export type Side = 'kaew' | 'mango';
export type Tag = 'spotted' | 'plan' | 'card' | null;
export interface Parrot { side: Side; en: string; th: string }
export interface Prev { id: string; kind: 'a' | 'c'; name: string; photo: string | null; body: string }
export interface TItem {
  id: string; kind: 'soi' | 'ask'; author: SoiAuthor; body: string; photo: string | null; tag: Tag; at: string; hearts: number; liked: boolean; replies: number;
  top: boolean; pending: boolean; /** the daily question, posted by Mango */ mango: boolean; parrots: Parrot[]; /** a parrot is still reading it */ typing: boolean; /** the photo is fetched when it comes on screen (kr8_thread_photo) */ lazy: boolean; prev: Prev[]; /** Luck card number (0-27) */ card: number | null;
}
export interface ThreadFeed { pin: TItem | null; items: TItem[]; next: string | null }

/** the Kring Team account: its posts speak as Mango */
export const TEAM = 'fd5cca36-9be2-4dde-9d7d-2dd9c898deaa';

/** "Card 7, “The Sent Letter”. …" / "ไพ่ใบที่ 7 “…” …" (what "Post my card" writes) → 6 */
export function cardNo(body: string): number | null {
  const m = /^(?:Card (\d{1,2}), “|ไพ่ใบที่ (\d{1,2}) “)/.exec(body || '');
  const n = m ? Number(m[1] || m[2]) : 0;
  return n >= 1 && n <= 28 ? n - 1 : null;
}

type L2 = [string, string];
/** Short lines for the moment before a parrot has really read the post (or if it cannot). They never state a fact. */
const SAY: Record<'post' | 'spotted' | 'plan' | 'ask' | 'card', Record<Side, L2[]>> = {
  post: {
    kaew: [['I wanted to say something wise. I only have hello.', 'อยากพูดอะไรดีๆ สักประโยค คิดได้แค่ สวัสดีค่ะ'], ["I read every word. Mango did too, but he won't say.", 'อ่านครบทุกคำเลย มะม่วงก็อ่าน แต่ไม่ยอมบอก'], ["I'm staying here with you. I brought a pillow.", 'อยู่ตรงนี้ด้วยนะคะ หอบหมอนมาเลย'], ['I moved closer. Mango moved too. He says it was the wind.', 'แก้วขยับมานั่งใกล้ๆ มะม่วงก็ขยับ แต่บอกว่าลมพัด'], ["I let my tea go cold reading this. I don't mind.", 'อ่านจนชาเย็นหมดเลย ไม่เป็นไรค่ะ ชารอได้']],
    mango: [["I nodded at this. Nobody saw, so I'm writing it down.", 'ผมพยักหน้าอยู่คนเดียว ไม่มีใครเห็น เลยมาบอกครับ'], ['I was on my way out. I took my shoes off again.', 'ผมกำลังจะออกจากบ้าน ถอดรองเท้ากลับมานั่งอ่านครับ'], ['I wrote a long reply. Then I deleted it. Hi.', 'พิมพ์ไว้ยาวมาก ลบหมด สวัสดีครับ'], ["I'm not good with words. I'm good at staying.", 'ผมพูดไม่ค่อยเก่ง แต่นั่งเป็นเพื่อนได้นานครับ']],
  },
  spotted: {
    kaew: [['I sit up here all day and I missed it.', 'เกาะอยู่ตรงนี้ทั้งวัน ยังไม่เห็นเลย'], ['Thank you for noticing. I was looking at my phone.', 'ขอบคุณที่สังเกตนะคะ ตอนนั้นก้มดูมือถืออยู่พอดี']],
    mango: [['You look around. I look down, for the tile that splashes.', 'คุณมองรอบๆ ผมมองพื้นครับ กลัวเหยียบกระเบื้องน้ำพุ่ง'], ['You found this. I spent an hour finding glasses I was wearing.', 'คุณหาเจอด้วย ผมหาแว่นอยู่ชั่วโมงนึง ใส่อยู่ครับ']],
  },
  plan: {
    kaew: [["I said yes already. Now I'll read the details.", 'ตอบไปว่าไปค่ะ เดี๋ยวค่อยอ่านว่าไปไหน'], ["I'm interested. My bag is already by the door.", 'สนใจค่ะ กระเป๋าวางหน้าประตูเรียบร้อย'], ["I'll be early. Mango will say he's almost there.", 'แก้วจะไปก่อนเวลา ส่วนมะม่วงจะบอกว่าใกล้ถึงแล้ว']],
    mango: [['Somebody say yes first. Everyone is waiting to be second.', 'ใครก็ได้ตอบคนแรกหน่อยครับ ที่เหลือรอพิมพ์ “ไปด้วย”'], ["I'm free. I'm always free. Let's not discuss it.", 'ผมว่างครับ ว่างตลอด อย่าถามต่อเลย']],
  },
  ask: {
    kaew: [["I don't know this one. I've asked the fruit seller too.", 'ข้อนี้ไม่รู้ค่ะ ไปถามป้าร้านผลไม้มา ป้าก็ไม่รู้'], ['I asked Mango. He said "hmm". We need a human.', 'ถามมะม่วงมา ได้แค่ “อืม” ใครรู้ช่วยตอบหน่อยค่ะ']],
    mango: [["I'd search for it, but I'd end up watching videos.", 'ว่าจะช่วยเสิร์ชให้ รู้ตัวอีกทีดูคลิปแมวอยู่ครับ'], ["I know this. It's in my head, behind an old song.", 'คำตอบอยู่ในหัวผมนี่แหละครับ แต่มีเพลงเก่าบังอยู่']],
  },
  card: {
    kaew: [['I picked this one. My wing was shaking a little.', 'ใบนี้หยิบเองกับปีกเลยค่ะ สั่นนิดนึง']],
    mango: [["Kaew picked it. I stood next to her. We're both tired.", 'แก้วหยิบ ผมยืนข้างๆ เหนื่อยทั้งคู่ครับ'], ["Mine said to rest. I didn't need a card for that.", 'ใบของผมบอกให้พัก ไม่ต้องเปิดไพ่ก็รู้ครับ']],
  },
};
/** every post gets a parrot, always the same one for the same post; a question gets both (Kaew first) */
export function fallbackParrots(id: string, kind: 'soi' | 'ask', tag: Tag): Parrot[] {
  const h = hash(id); const set = SAY[kind === 'ask' ? 'ask' : tag || 'post'];
  const one = (side: Side): Parrot => { const l = set[side][(h >>> 3) % set[side].length]; return { side, en: l[0], th: l[1] }; };
  if (kind === 'ask') return [one('kaew'), one('mango')];
  return [one(h % 2 ? 'kaew' : 'mango')];
}

type RawParrot = { side?: string; en?: string | null; th?: string | null };
type RawItem = { id: string; kind?: string; author: SoiAuthor; official?: boolean; body: string; photo?: string | null; tag?: string | null; created_at: string; hearts?: number; liked?: boolean;
  replies?: number; top?: boolean; status?: string; parrots?: RawParrot[] | null; /** m474: typing · spare (use a line of ours) · quiet (none, on purpose) */ wait?: string | null; has_photo?: boolean;
  preview?: { id: string; kind?: string; by?: string; name?: string; photo?: string | null; body: string }[] | null };
export interface RawThread { on?: boolean; pin?: RawItem | null; items: RawItem[]; next: string | null; people?: Record<string, string | null> }

const tagOf = (t: string | null | undefined, body: string): Tag => (cardNo(body) !== null ? 'card' : t === 'spotted' || t === 'plan' ? t : null);
export function mapItem(r: RawItem, faces: Record<string, string | null> = {}): TItem {
  const kind = r.kind === 'ask' ? 'ask' as const : 'soi' as const; const tag = kind === 'ask' ? null : tagOf(r.tag, r.body);
  const said = (r.parrots || []).filter((x) => (x.side === 'kaew' || x.side === 'mango') && x.en && x.th).map((x) => ({ side: x.side as Side, en: String(x.en), th: String(x.th) }));
  const spare = fallbackParrots(r.id, kind, tag);
  const none = r.wait === 'typing' || r.wait === 'quiet';
  return { id: r.id, kind, author: { ...r.author, photo: r.author.photo || faces[r.author.id] || null }, typing: r.wait === 'typing', lazy: !!r.has_photo && !r.photo, body: r.body || '', photo: r.photo || null, tag, at: r.created_at, hearts: r.hearts || 0, liked: !!r.liked, replies: r.replies || 0, top: !!r.top,
    pending: r.status === 'pending', mango: !!r.official || r.author?.id === TEAM, parrots: said.length ? said : none ? [] : spare,
    prev: (r.preview || []).map((x) => ({ id: x.id, kind: x.kind === 'c' ? 'c' as const : 'a' as const, name: x.name || '', photo: x.photo || (x.by && faces[x.by]) || null, body: x.body })), card: tag === 'card' ? cardNo(r.body) : null };
}
export function mapThread(d: RawThread): ThreadFeed { return { pin: d.pin ? mapItem(d.pin, d.people) : null, items: (d.items || []).map((x) => mapItem(x, d.people)), next: d.next || null }; }

/** an older server: the Soi feed and the questions become one list, newest first; the newest team question is today's */
export function joinFeeds(soi: SoiItem[] | null, qs: SoiQ[] | null): ThreadFeed | null {
  if (!soi && !qs) return null;
  const a = (soi || []).filter((x) => x.author.id !== TEAM).map((x) => mapItem({ ...x, kind: 'soi' }));
  const q = (qs || []).map((x) => mapItem({ id: x.id, kind: 'ask', author: x.author, official: (x as SoiQ & { official?: boolean }).official, body: x.body, created_at: x.created_at, hearts: x.backs, liked: x.backed, replies: x.answers, status: x.status,
    preview: x.top_answer ? [{ id: x.top_answer.id, kind: 'a', name: x.top_answer.author.name, photo: x.top_answer.author.photo, body: x.top_answer.body }] : [] }));
  const pin = q.find((x) => x.mango) || null;
  return { pin, items: [...a, ...q.filter((x) => !x.mango)].sort((x, y) => y.at.localeCompare(x.at)), next: null };
}

/** Today's cards (Bangkok day) go to the row on top, everything else stays in the feed */
export function splitCards(items: TItem[], day: string): { cards: TItem[]; rest: TItem[] } {
  const isToday = (x: TItem) => x.card !== null && new Date(Date.parse(x.at) + 7 * 3600e3).toISOString().slice(0, 10) === day;
  const seen = new Set<string>();
  const cards = items.filter((x) => isToday(x) && !seen.has(x.author.id) && !!seen.add(x.author.id));
  return { cards, rest: items.filter((x) => !cards.includes(x)) };
}

// ── a visitor's question survives the LINE / Google trip ──
const DRAFT = 'kr8_thread_draft';
export function keepDraft(text: string): void { try { if (text.trim()) localStorage.setItem(DRAFT, JSON.stringify({ t: text.slice(0, 200), at: Date.now() })); } catch { /* private */ } }
export function takeDraft(): string { try { const x = JSON.parse(localStorage.getItem(DRAFT) || 'null'); localStorage.removeItem(DRAFT); return x && Date.now() - x.at < 36e5 ? String(x.t || '') : ''; } catch { return ''; } }

// ── words ──
const W = {
  en: { best: 'Best post today wins on the board.', cards: 'Today’s cards', tq: 'Today’s question', ask: 'Ask', spotted: 'Spotted', plan: 'Plan', post: 'Post', say: 'Say something to the soi', askSoi: 'Ask the soi anything', spottedPh: 'What did you spot, and where?', planPh: 'What’s the plan? Where and when?', postPh: 'What’s happening in your soi?',
    r1: '1 reply', rn: '{0} replies', a1: '1 answer', an: '{0} answers, best first', a0: 'No answers from people yet', reply: 'Reply', addAns: 'Add your answer', first: 'Kaew or Mango will answer first.', open: 'One tap to post. Reading is always open.', pub: 'Everyone can read this, signed in or not.', photo: 'Add a photo', cancel: 'Cancel', note: 'Kaew and Mango are AI parrots. Check times and prices yourself.', local: 'local', more: 'Show more', posted: 'Posted', answered: 'Answer posted', back: 'Back', send: 'Send', kaew: 'Kaew', mango: 'Mango', alH: 'Want to know when someone replies?', alP: 'One tap. Only replies, friends, prizes and your rank.', alYes: 'Yes, tell me', alNo: 'Not now' },
  th: { best: 'โพสต์เด็ดประจำวันได้ขึ้นบอร์ด', cards: 'ไพ่วันนี้', tq: 'คำถามวันนี้', ask: 'ถาม', spotted: 'เจอมา', plan: 'ชวนไป', post: 'โพสต์', say: 'คุยกับคนในซอย', askSoi: 'ถามคนในซอยได้ทุกเรื่อง', spottedPh: 'เจออะไรมา แถวไหน?', planPh: 'ชวนไปไหน กี่โมงดี?', postPh: 'วันนี้ในซอยมีอะไรบ้าง?',
    r1: '1 ตอบกลับ', rn: '{0} ตอบกลับ', a1: '1 คำตอบ', an: '{0} คำตอบ เรียงจากที่คนชอบที่สุด', a0: 'ยังไม่มีคนมาตอบ', reply: 'ตอบกลับ', addAns: 'ตอบคำถามนี้', first: 'แก้วหรือมะม่วงจะตอบก่อนเลย', open: 'แตะครั้งเดียวก็โพสต์ได้ ส่วนการอ่านเปิดให้ทุกคน', pub: 'ทุกคนอ่านได้ ไม่ต้องเข้าสู่ระบบ', photo: 'เพิ่มรูป', cancel: 'ยกเลิก', note: 'แก้วกับมะม่วงเป็นนกแก้ว AI เวลาและราคาเช็กเองอีกทีนะ', local: 'คนกรุงเทพฯ', more: 'ดูเพิ่ม', posted: 'โพสต์แล้ว', answered: 'ตอบแล้ว', back: 'กลับ', send: 'ส่ง', kaew: 'แก้ว', mango: 'มะม่วง', alH: 'อยากรู้ไหมเวลามีคนตอบ?', alP: 'แตะครั้งเดียว แจ้งแค่คำตอบ เพื่อน รางวัล และอันดับของคุณ', alYes: 'อยากรู้ บอกเลย', alNo: 'ไว้ก่อน' },
  zh: { best: '今日最佳帖子会上榜。', cards: '今日卡牌', tq: '今日问题', ask: '提问', spotted: '发现', plan: '约起来', post: '发帖', say: '和巷子里的人说点什么', askSoi: '什么都可以问', spottedPh: '你发现了什么？在哪里？', planPh: '去哪里？几点？', postPh: '今天巷子里有什么新鲜事？',
    r1: '1 条回复', rn: '{0} 条回复', a1: '1 个回答', an: '{0} 个回答，最佳在前', a0: '还没有人回答', reply: '回复', addAns: '写下你的回答', first: 'Kaew 或 Mango 会先回答。', open: '点一下就能发布，阅读始终开放。', pub: '所有人都能看到，无需登录。', photo: '添加照片', cancel: '取消', note: 'Kaew 和 Mango 是 AI 鹦鹉，时间和价格请自行确认。', local: '本地人', more: '查看更多', posted: '已发布', answered: '回答已发布', back: '返回', send: '发送', kaew: 'Kaew', mango: 'Mango', alH: '有人回复时告诉你？', alP: '点一下即可。只提醒回复、朋友、奖品和你的排名。', alYes: '好，告诉我', alNo: '暂时不用' },
  hi: { best: 'आज की सबसे अच्छी पोस्ट बोर्ड पर आती है।', cards: 'आज के कार्ड', tq: 'आज का सवाल', ask: 'पूछें', spotted: 'दिखा', plan: 'प्लान', post: 'पोस्ट', say: 'गली से कुछ कहें', askSoi: 'गली से कुछ भी पूछें', spottedPh: 'क्या दिखा, और कहाँ?', planPh: 'क्या प्लान है? कहाँ और कब?', postPh: 'आज गली में क्या चल रहा है?',
    r1: '1 जवाब', rn: '{0} जवाब', a1: '1 जवाब', an: '{0} जवाब, सबसे अच्छा पहले', a0: 'अभी किसी ने जवाब नहीं दिया', reply: 'जवाब दें', addAns: 'अपना जवाब लिखें', first: 'Kaew या Mango सबसे पहले जवाब देंगे।', open: 'एक टैप में पोस्ट। पढ़ना हमेशा खुला है।', pub: 'इसे कोई भी पढ़ सकता है, साइन इन किए बिना भी।', photo: 'फ़ोटो जोड़ें', cancel: 'रद्द करें', note: 'Kaew और Mango AI तोते हैं। समय और दाम खुद जाँच लें।', local: 'लोकल', more: 'और देखें', posted: 'पोस्ट हो गया', answered: 'जवाब पोस्ट हो गया', back: 'वापस', send: 'भेजें', kaew: 'Kaew', mango: 'Mango', alH: 'कोई जवाब दे तो बताएँ?', alP: 'बस एक टैप। सिर्फ़ जवाब, दोस्त, इनाम और आपकी रैंक।', alYes: 'हाँ, बताइए', alNo: 'अभी नहीं' },
  ja: { best: '今日のベスト投稿はボードに載ります。', cards: '今日のカード', tq: '今日の質問', ask: '質問', spotted: '発見', plan: '誘う', post: '投稿', say: 'ソイのみんなに一言', askSoi: '何でも聞いてみて', spottedPh: '何を見つけた？どこで？', planPh: 'どこへ？何時に？', postPh: '今日のソイはどんな感じ？',
    r1: '返信1件', rn: '返信{0}件', a1: '回答1件', an: '回答{0}件・人気順', a0: 'まだ回答がありません', reply: '返信', addAns: '回答を書く', first: 'まずKaewかMangoが答えます。', open: 'ワンタップで投稿。読むのはいつでも自由です。', pub: 'ログインしていない人も含め、誰でも読めます。', photo: '写真を追加', cancel: 'キャンセル', note: 'KaewとMangoはAIのオウムです。時間と値段はご自身でご確認ください。', local: '地元の人', more: 'もっと見る', posted: '投稿しました', answered: '回答しました', back: '戻る', send: '送信', kaew: 'Kaew', mango: 'Mango', alH: '返信が来たらお知らせしますか？', alP: 'ワンタップ。返信・友だち・賞品・順位だけをお知らせします。', alYes: 'はい、知らせて', alNo: 'あとで' },
  ko: { best: '오늘의 베스트 글은 보드에 올라가요.', cards: '오늘의 카드', tq: '오늘의 질문', ask: '질문', spotted: '발견', plan: '같이 가요', post: '글쓰기', say: '골목에 한마디', askSoi: '무엇이든 물어보세요', spottedPh: '무엇을 봤나요? 어디서요?', planPh: '어디로, 몇 시에 갈까요?', postPh: '오늘 골목에 무슨 일이 있나요?',
    r1: '답글 1개', rn: '답글 {0}개', a1: '답변 1개', an: '답변 {0}개, 인기순', a0: '아직 답변이 없어요', reply: '답글', addAns: '답변 쓰기', first: 'Kaew나 Mango가 먼저 답해요.', open: '한 번 탭하면 올라가요. 읽기는 언제나 자유예요.', pub: '로그인하지 않은 사람도 누구나 볼 수 있어요.', photo: '사진 추가', cancel: '취소', note: 'Kaew와 Mango는 AI 앵무새예요. 시간과 가격은 직접 확인하세요.', local: '현지인', more: '더 보기', posted: '올렸어요', answered: '답변을 올렸어요', back: '뒤로', send: '보내기', kaew: 'Kaew', mango: 'Mango', alH: '답글이 오면 알려 드릴까요?', alP: '한 번만 탭하세요. 답글, 친구, 상품, 내 순위만 알려 드려요.', alYes: '네, 알려 주세요', alNo: '나중에' },
};
export type ThKey = keyof typeof W['en'];
export const thTx = (lang: string) => { const d = (W as Record<string, typeof W['en']>)[lang] || W.en; return (k: ThKey, n?: number): string => d[k].replace('{0}', String(n ?? '')); };
export const THREAD_WORDS = W; export const THREAD_SAY = SAY;
