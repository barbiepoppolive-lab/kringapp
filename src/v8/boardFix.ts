/**
 * 8 Dec board trust fixes (Thai-member audit): the few NEW strings for the Ranking board, the feed badge counter and the vote result.
 * Kept in their own file (not rv7Strings / rv7I18n) so the rules-wording work and this one never touch the same lines.
 * One language at a time. Thai: natural, no gender-marked particles, never "ลุ้น".
 */
type Lang = 'en' | 'th' | 'zh' | 'hi' | 'ja' | 'ko';
const EN = {
  /** Daily board: what the number beside each name is (it is NOT Rings) */
  ptsCap: 'Points = people opening your link + their hearts + friends who join. Equal points: more Rings today ranks higher.',
  /** Weekly board, the member's own line, said once: what she still needs */
  needF: 'You need {0} friends to win', needFOne: 'You need 1 more friend to win',
  ofN: '{0} of {1}',
  /** feed strip counter label (the 4 steps of the Bangkok Local badge, not the Daily set) */
  badge: 'Badge',
  /** vote result with no twin yet */
  twinWait: 'Your twin shows up when someone votes like you. Meanwhile, a quick one:',
  twinNextFlip: 'Flip today’s luck card', twinNextAsk: 'Answer an Ask BKK question',
};
type K = keyof typeof EN;
const TH: Record<K, string> = {
  ptsCap: 'คะแนน = คนที่เปิดลิงก์ของคุณ + หัวใจจากพวกเขา + เพื่อนที่สมัคร คะแนนเท่ากัน ใครได้ริงวันนี้มากกว่าจะอยู่สูงกว่า',
  needF: 'ต้องมีเพื่อน {0} คน ถึงจะรับรางวัลได้', needFOne: 'ขาดเพื่อนอีก 1 คน ถึงจะรับรางวัลได้',
  ofN: '{0} จาก {1}',
  badge: 'ป้าย',
  twinWait: 'แฝดของคุณจะขึ้นเมื่อมีคนโหวตเหมือนคุณ ระหว่างนี้ทำอีกอย่างได้เลย',
  twinNextFlip: 'พลิกการ์ดดวงวันนี้', twinNextAsk: 'ตอบคำถามใน ถาม BKK',
};
const ZH: Record<K, string> = {
  ptsCap: '积分 = 打开你链接的人 + 他们的点赞 + 加入的好友。积分相同时，今天获得圆环更多的排在前面。',
  needF: '需要 {0} 位好友才能获奖', needFOne: '还差 1 位好友才能获奖', ofN: '{0} / {1}', badge: '徽章',
  twinWait: '有人和你投票一样时，你的双胞胎会出现在这里。先做点别的：', twinNextFlip: '翻今天的幸运卡', twinNextAsk: '回答一个曼谷问答',
};
const HI: Record<K, string> = {
  ptsCap: 'पॉइंट = आपका लिंक खोलने वाले लोग + उनके दिल + जुड़ने वाले दोस्त। पॉइंट बराबर हों तो आज ज़्यादा रिंग वाला ऊपर रहता है।',
  needF: 'जीतने के लिए {0} दोस्त चाहिए', needFOne: 'जीतने के लिए 1 और दोस्त चाहिए', ofN: '{0} / {1}', badge: 'बैज',
  twinWait: 'जब कोई आपकी तरह वोट करेगा, आपका ट्विन यहाँ दिखेगा। तब तक एक छोटा काम:', twinNextFlip: 'आज का लकी कार्ड पलटें', twinNextAsk: 'एक Ask BKK सवाल का जवाब दें',
};
const JA: Record<K, string> = {
  ptsCap: 'ポイント = リンクを開いた人 + そのハート + 参加した友達。同点なら、今日のリング数が多い人が上位です。',
  needF: '受賞には友達が{0}人必要です', needFOne: '受賞まであと友達1人です', ofN: '{0} / {1}', badge: 'バッジ',
  twinWait: '同じ投票をした人が出ると、ここにツインが表示されます。その間にひとつどうぞ:', twinNextFlip: '今日のラッキーカードをめくる', twinNextAsk: 'Ask BKKの質問に答える',
};
const KO: Record<K, string> = {
  ptsCap: '포인트 = 내 링크를 연 사람 + 그들의 하트 + 가입한 친구. 포인트가 같으면 오늘 링이 더 많은 사람이 위에 있어요.',
  needF: '수상하려면 친구 {0}명이 필요해요', needFOne: '수상까지 친구 1명 남았어요', ofN: '{0} / {1}', badge: '배지',
  twinWait: '나와 같이 투표한 사람이 생기면 트윈이 여기에 나타나요. 그동안 하나만 해봐요:', twinNextFlip: '오늘의 럭키 카드 뒤집기', twinNextAsk: 'Ask BKK 질문에 답하기',
};
const T: Record<Lang, Record<K, string>> = { en: EN, th: TH, zh: ZH, hi: HI, ja: JA, ko: KO };
export function bfTx(lang: string) {
  const d = T[(lang as Lang) in T ? (lang as Lang) : 'en'];
  return (k: K, ...a: (string | number)[]) => a.reduce<string>((s, v, i) => s.split(`{${i}}`).join(String(v)), d[k] || EN[k]);
}
