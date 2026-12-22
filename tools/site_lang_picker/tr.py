# -*- coding: utf-8 -*-
"""Words of the Kring home page in Chinese, Hindi, Japanese and Korean (22 Dec 2026).
Source of every key: the live English home page (/en/). Where the app already says the same thing (tab names, Ask BKK, Rings,
the parrots' lines of the welcome tour), the app's own wording is used (src/v8/strings/x.<lang>.ts, v8I18n.ts), so site and app agree.
Prize wording is the daily race only (14 places every day, #1 gets ฿150). No member numbers. Brand names stay: Kring, Reels, Ring(s), LINE."""

LANGS = ['zh', 'hi', 'ja', 'ko']
OWN = {'en': 'English', 'th': 'ไทย', 'zh': '中文', 'hi': 'हिन्दी', 'ja': '日本語', 'ko': '한국어'}
HTML_LANG = {'th': 'th', 'en': 'en', 'zh': 'zh-Hans', 'hi': 'hi', 'ja': 'ja', 'ko': 'ko'}
OG_LOCALE = {'zh': 'zh_CN', 'hi': 'hi_IN', 'ja': 'ja_JP', 'ko': 'ko_KR'}
A11Y_LANG = {'en': 'Language', 'th': 'ภาษา', 'zh': '语言', 'hi': 'भाषा', 'ja': '言語', 'ko': '언어'}

# text that stays as it is on every page (names of people, brand words, initials)
KEEP = ['Kring', 'Reels', 'Jasmines', 'Linn', 'Nut', 'Em', 'M.n', 'Otop', 'M', 'O']

# ---------------------------------------------------------------- the parrots' lines (inner HTML of each line, <em> kept)
SAY = {
 'Bangkok humans have 300 friends on LINE…': {
  'zh': '曼谷人 LINE 上有 300 个好友…', 'hi': 'बैंकॉक के लोगों के LINE पर 300 दोस्त होते हैं…', 'ja': 'バンコクの人はLINEに友だちが300人…', 'ko': '방콕 사람들은 LINE 친구가 300명…'},
 '<em>…and eat 7-Eleven toasties alone.</em> Let’s fix that.': {
  'zh': '<em>……却一个人吃 7-Eleven 烤吐司。</em>我们来改变这一点。', 'hi': '<em>…और 7-Eleven का टोस्टी अकेले खाते हैं।</em> चलो इसे बदलें।',
  'ja': '<em>…なのにセブンのホットサンドをひとりで食べる。</em>それ、変えよう。', 'ko': '<em>…그런데 세븐일레븐 토스트를 혼자 먹어요.</em> 이제 바꿔 봐요.'},
 'I posted a sunset at Rama VIII. 40 hearts.': {
  'zh': '我发了一张拉玛八世桥的日落。40 个赞。', 'hi': 'मैंने रामा VIII ब्रिज का सूर्यास्त पोस्ट किया। 40 हार्ट मिले।',
  'ja': 'ラマ8世橋の夕日を投稿したら、ハートが40個。', 'ko': '라마 8세 다리 노을을 올렸더니 하트가 40개.'},
 'I posted the same sunset. She hearted it. <em>Then unhearted it.</em>': {
  'zh': '我也发了同一个日落。她点了赞。<em>然后又取消了。</em>', 'hi': 'मैंने भी वही सूर्यास्त पोस्ट किया। उसने हार्ट दिया। <em>फिर वापस ले लिया।</em>',
  'ja': 'ぼくも同じ夕日を投稿した。彼女がハートをくれた。<em>そして取り消した。</em>', 'ko': '저도 같은 노을을 올렸어요. 그녀가 하트를 눌렀죠. <em>그러고는 취소했어요.</em>'},
 'Every face here is real. I wore a fake mustache.': {
  'zh': '这里每张脸都是真的。我戴了假胡子。', 'hi': 'यहाँ हर चेहरा असली है। मैंने नकली मूँछ लगाई थी।', 'ja': 'ここにいる顔はみんな本物。ぼくはつけヒゲをしてた。', 'ko': '여기 얼굴은 다 진짜예요. 저는 가짜 수염을 붙였어요.'},
 'The app said: <em>“That’s a mango.”</em>': {
  'zh': 'App 说：<em>“这是一个芒果。”</em>', 'hi': 'ऐप ने कहा: <em>“यह तो आम है।”</em>', 'ja': 'アプリの判定：<em>「それはマンゴーです」</em>', 'ko': '앱이 말했어요: <em>“그건 망고예요.”</em>'},
 'Rooftop bar or night market? Choose wisely. <em>People are watching.</em>': {
  'zh': '天台酒吧还是夜市？好好选。<em>大家都在看。</em>', 'hi': 'रूफ़टॉप बार या नाइट मार्केट? सोच-समझकर चुनें। <em>लोग देख रहे हैं।</em>',
  'ja': '屋上バーかナイトマーケットか？よく考えて。<em>みんな見てるよ。</em>', 'ko': '루프톱 바 아니면 야시장? 잘 골라요. <em>다들 보고 있어요.</em>'},
 # each new page speaks to ITS reader: you write in your own language, your Thai friend reads it in Thai (the sample chat above shows the same)
 'You type in Thai, they read it in English.': {
  'zh': '你用中文打字，对方看到的是泰语。', 'hi': 'आप हिंदी में लिखते हैं, वो थाई में पढ़ते हैं।', 'ja': 'あなたが日本語で打つと、相手はタイ語で読める。', 'ko': '한국어로 쓰면 상대는 태국어로 읽어요.'},
 'Finally, something that <em>understands Mango.</em>': {
  'zh': '终于有东西<em>能听懂芒果了。</em>', 'hi': 'आख़िरकार, कुछ ऐसा जो <em>मैंगो को समझता है।</em>', 'ja': 'ついに<em>マンゴーをわかってくれる</em>ものが。', 'ko': '드디어 <em>망고를 이해하는</em> 게 생겼어요.'},
 'Ask Bangkok anything. Like: best mango sticky rice?': {
  'zh': '什么都可以问曼谷。比如：哪家芒果糯米饭最好吃？', 'hi': 'बैंकॉक से कुछ भी पूछें। जैसे: सबसे अच्छा मैंगो स्टिकी राइस?',
  'ja': 'バンコクに何でも聞こう。たとえば：一番おいしいマンゴーもち米は？', 'ko': '방콕에 뭐든 물어보세요. 예를 들면: 망고 찹쌀밥 맛집?'},
 '<em>PLEASE don’t.</em> I have family there.': {
  'zh': '<em>拜托不要。</em>我家人在那里。', 'hi': '<em>प्लीज़ मत पूछो।</em> वहाँ मेरा परिवार है।', 'ja': '<em>お願いやめて。</em>そこに家族がいるの。', 'ko': '<em>제발 그러지 마요.</em> 거기 제 가족이 있어요.'},
 'Local deals, no tourist price.': {
  'zh': '本地优惠，没有游客价。', 'hi': 'लोकल डील्स, टूरिस्ट वाला दाम नहीं।', 'ja': '地元のお得、観光客価格なし。', 'ko': '현지 혜택, 관광객 가격 없음.'},
 'He still paid ฿200 for a coconut. <em>He’s a parrot.</em>': {
  'zh': '他还是花 ฿200 买了一个椰子。<em>他可是只鹦鹉。</em>', 'hi': 'फिर भी उसने एक नारियल के ฿200 दे दिए। <em>वो तो तोता है।</em>',
  'ja': 'それでも彼はココナッツに ฿200 払った。<em>オウムなのに。</em>', 'ko': '그래도 코코넛 하나에 ฿200을 냈어요. <em>앵무새인데요.</em>'},
 'Post, say hi, earn Rings. Daily prizes are a bonus.': {
  'zh': '发布、打招呼、赚 Ring。每日奖品是额外的惊喜。', 'hi': 'पोस्ट करें, हाय कहें, Rings कमाएँ। रोज़ के इनाम तो बोनस हैं।',
  'ja': '投稿して、あいさつして、Ringを貯めよう。毎日の賞品はおまけ。', 'ko': '올리고, 인사하고, Ring을 모아요. 매일 받는 상은 덤이에요.'},
 'I’ve earned zero. <em>“Screaming at 6am”</em> isn’t a task.': {
  'zh': '我一个都没赚到。<em>“早上 6 点尖叫”</em>不算任务。', 'hi': 'मैंने ज़ीरो कमाया। <em>“सुबह 6 बजे चिल्लाना”</em> कोई टास्क नहीं है।',
  'ja': 'ぼくはゼロ。<em>「朝6時に叫ぶ」</em>はタスクじゃないらしい。', 'ko': '저는 하나도 못 모았어요. <em>‘아침 6시에 소리 지르기’</em>는 미션이 아니래요.'},
 'Joining takes 10 seconds.': {
  'zh': '加入只要 10 秒。', 'hi': 'जुड़ने में 10 सेकंड लगते हैं।', 'ja': '参加は10秒。', 'ko': '가입은 10초면 돼요.'},
 'Mango took 40. No thumbs. <em>Don’t be Mango.</em>': {
  'zh': '芒果用了 40 秒。没有大拇指。<em>别学芒果。</em>', 'hi': 'मैंगो को 40 लगे। अंगूठे नहीं हैं। <em>मैंगो मत बनो।</em>',
  'ja': 'マンゴーは40秒かかった。親指がないから。<em>マンゴーにならないで。</em>', 'ko': '망고는 40초 걸렸어요. 엄지가 없거든요. <em>망고처럼 되지 마요.</em>'},
}

# ---------------------------------------------------------------- plain text (whole text nodes)
TEXT = {
 # hero
 'Make friends': {'zh': '在曼谷', 'hi': 'बैंकॉक में', 'ja': 'バンコクで', 'ko': '방콕에서'},
 'in Bangkok.': {'zh': '交朋友。', 'hi': 'दोस्त बनाइए।', 'ja': '友だちを|つくろう。', 'ko': '친구를 사귀어요.'},
 'Post your moments · meet people who pick like you · earn Rings': {
  'zh': '发布你的瞬间 · |遇见和你选得一样的人 · |赚 Ring', 'hi': 'अपने पल पोस्ट करें · अपने जैसी पसंद वालों से मिलें · Rings कमाएँ',
  'ja': '日常を投稿 · |同じものを選ぶ人と出会う · |Ringを貯める', 'ko': '일상을 올리고 · 취향이 같은 사람을 만나고 · Ring을 모아요'},
 'Scroll, we’ll show you around': {'zh': '往下滑，带你逛一圈', 'hi': 'स्क्रॉल करें, हम सब दिखाते हैं', 'ja': 'スクロールして、ご案内します', 'ko': '스크롤하면 안내해 드릴게요'},
 # 1 post
 'Post your Bangkok moments': {'zh': '发布你的|曼谷瞬间', 'hi': 'अपने बैंकॉक के पल पोस्ट करें', 'ja': 'バンコクの|日常を|投稿しよう', 'ko': '방콕의 순간을 올려요'},
 'Your city, your clips': {'zh': '你的城市，你的短片', 'hi': 'आपका शहर, आपकी क्लिप्स', 'ja': 'あなたの街を、あなたの動画で', 'ko': '나의 도시, 나의 영상'},
 'Ask BKK': {'zh': '问 BKK', 'hi': 'BKK से पूछें', 'ja': 'BKKに聞く', 'ko': 'BKK에 묻기'},
 'Soi': {'zh': '巷子', 'hi': 'सोई', 'ja': 'ソイ', 'ko': '소이'},
 'Sample reel': {'zh': '示例 Reel', 'hi': 'नमूना Reel', 'ja': 'サンプルReel', 'ko': '예시 Reel'},
 'Ratchada': {'zh': '拉差达', 'hi': 'रत्चादा', 'ja': 'ラチャダー', 'ko': '랏차다'},
 'Soi at night ✨': {'zh': '夜晚的巷子 ✨', 'hi': 'रात की सोई ✨', 'ja': '夜のソイ ✨', 'ko': '밤의 소이 ✨'},
 'Post': {'zh': '发布', 'hi': 'पोस्ट करें', 'ja': '投稿', 'ko': '올리기'},
 # the app's own tab names (v8I18n.ts)
 'Feed': {'zh': '动态', 'hi': 'फ़ीड', 'ja': 'フィード', 'ko': '피드'},
 'People': {'zh': '新朋友', 'hi': 'लोग', 'ja': 'ピープル', 'ko': '피플'},
 'Treasure': {'zh': '宝藏', 'hi': 'ख़ज़ाना', 'ja': 'お宝', 'ko': '보물'},
 'Me': {'zh': '我的', 'hi': 'प्रोफ़ाइल', 'ja': 'マイページ', 'ko': '마이'},
 # 2 faces
 'Real faces': {'zh': '都是真人', 'hi': 'सब असली चेहरे', 'ja': 'みんな|本物の顔', 'ko': '모두 진짜 얼굴'},
 'Every one passed a face check': {'zh': '每个人都通过了人脸验证', 'hi': 'हर किसी ने फ़ेस चेक पास किया है', 'ja': '全員が顔チェック済み', 'ko': '모두 얼굴 확인을 통과했어요'},
 # 3 this or that
 'Find friends who pick like you': {'zh': '找到和你|选得一样的|朋友', 'hi': 'अपने जैसी पसंद वाले दोस्त ढूँढें', 'ja': '同じものを|選ぶ友だちを|見つけよう', 'ko': '취향이 같은 친구를 찾아요'},
 'or': {'zh': '还是', 'hi': 'या', 'ja': 'or', 'ko': 'or'},
 'Karaoke night: belt out luk thung, or sing sweet pop?': {
  'zh': 'K 歌之夜：吼一首泰国乡村歌，还是唱甜甜的流行歌？', 'hi': 'कराओके नाइट: ज़ोर से लूक थुंग गाएँ, या मीठा पॉप?',
  'ja': 'カラオケの夜：ルークトゥンを熱唱？それとも甘いポップ？', 'ko': '노래방의 밤: 룩퉁을 열창할까요, 달콤한 팝을 부를까요?'},
 'Luk thung': {'zh': '泰国乡村歌', 'hi': 'लूक थुंग', 'ja': 'ルークトゥン', 'ko': '룩퉁'},
 'Sweet pop': {'zh': '甜甜的流行歌', 'hi': 'मीठा पॉप', 'ja': '甘いポップ', 'ko': '달콤한 팝'},
 'Your twin picked Sweet pop too. Say hi.': {
  'zh': '你的双胞胎也选了甜甜的流行歌。打个招呼吧。', 'hi': 'आपके ट्विन ने भी मीठा पॉप चुना। हाय कहें।',
  'ja': 'あなたのツインも甘いポップを選んだよ。あいさつしよう。', 'ko': '쌍둥이도 달콤한 팝을 골랐어요. 인사해 보세요.'},
 'Say hi': {'zh': '打招呼', 'hi': 'हाय कहें', 'ja': 'あいさつ', 'ko': '인사하기'},
 'Sathorn': {'zh': '沙吞', 'hi': 'साथोर्न', 'ja': 'サトーン', 'ko': '사톤'},
 'One vote a day · faces show after 5 messages each': {
  'zh': '每天一票 · 双方各发 5 条消息后露脸', 'hi': 'दिन में एक वोट · दोनों के 5-5 मैसेज के बाद चेहरे दिखते हैं',
  'ja': '投票は1日1回 · お互い5通ずつ送ると顔が見える', 'ko': '하루 한 번 투표 · 서로 메시지 5개씩 보내면 얼굴 공개'},
 # 4 chat (the sample shows a Thai message translated into the reader's language)
 'Chat that translates': {'zh': '自带翻译的|聊天', 'hi': 'चैट जो खुद अनुवाद करती है', 'ja': '翻訳つき|チャット', 'ko': '번역되는 채팅'},
 'Your Kring twin': {'zh': '你的 Kring 双胞胎', 'hi': 'आपका Kring ट्विन', 'ja': 'あなたのKringツイン', 'ko': '나의 Kring 쌍둥이'},
 'Sample chat': {'zh': '示例聊天', 'hi': 'नमूना चैट', 'ja': 'サンプルチャット', 'ko': '예시 채팅'},
 'Fancy a walk in Lumpini Park this Saturday?': {
  'zh': '这周六去伦披尼公园走走吗？', 'hi': 'इस शनिवार लुम्पिनी पार्क में टहलने चलें?', 'ja': '今週の土曜、ルンピニー公園を散歩しない？', 'ko': '이번 토요일에 룸피니 공원 산책할래요?'},
 'Translated automatically': {'zh': '已自动翻译', 'hi': 'अपने-आप अनुवाद हुआ', 'ja': '自動翻訳', 'ko': '자동 번역됨'},
 'Yes! What time?': {'zh': '好啊！几点？', 'hi': 'हाँ! कितने बजे?', 'ja': 'いいね！何時？', 'ko': '좋아요! 몇 시에요?'},
 '5 pm? It’s cooler then, and the lake is lovely at sunset': {
  'zh': '下午五点怎么样？那时不热了，日落时的湖特别美', 'hi': 'शाम 5 बजे? तब गर्मी कम होती है, और सूर्यास्त में झील बहुत सुंदर लगती है',
  'ja': '夕方5時はどう？涼しくなるし、夕暮れの湖がきれいだよ', 'ko': '오후 5시 어때요? 그때는 덜 덥고, 해 질 녘 호수가 정말 예뻐요'},
 'Perfect. Meet at the Silom gate?': {'zh': '太好了。在是隆门见？', 'hi': 'बढ़िया। सीलोम गेट पर मिलें?', 'ja': '完璧。シーロム側のゲートで待ち合わせ？', 'ko': '좋아요. 실롬 쪽 입구에서 만날까요?'},
 'Deal! I’ll bring iced coffee ☕': {'zh': '说定了！我带冰咖啡去 ☕', 'hi': 'पक्का! आइस्ड कॉफ़ी मेरी तरफ़ से ☕', 'ja': '決まり！アイスコーヒー持っていくね ☕', 'ko': '좋아요! 아이스커피 사 갈게요 ☕'},
 # 5 ask bkk
 'Answers from people who live here': {'zh': '住在这里的人来回答', 'hi': 'जवाब उन लोगों से जो यहीं रहते हैं', 'ja': 'ここに住む人たちが答えます', 'ko': '여기 사는 사람들이 답해요'},
 'A secret spot in Bangkok that tourists don’t know yet? Where, and why? 🤫': {
  'zh': '曼谷有哪个游客还不知道的秘密地点？在哪里，为什么？🤫', 'hi': 'बैंकॉक की कोई ऐसी जगह जो टूरिस्ट अभी नहीं जानते? कहाँ, और क्यों? 🤫',
  'ja': '観光客がまだ知らないバンコクの穴場は？どこ？その理由は？🤫', 'ko': '관광객이 아직 모르는 방콕의 숨은 명소는? 어디이고, 왜인가요? 🤫'},
 'Answer': {'zh': '回答', 'hi': 'जवाब दें', 'ja': '回答する', 'ko': '답변하기'},
 'Baan Silapin on Khlong Bang Luang. Sit by the water, watch the long-tail boats, see the art.': {
  'zh': '邦銮运河边的艺术家之家（Baan Silapin）。坐在水边，看长尾船来来往往，顺便看看艺术。',
  'hi': 'ख्लोंग बांग लुआंग पर बान सिलापिन। पानी के किनारे बैठें, लॉन्ग-टेल नावें देखें, कला देखें।',
  'ja': 'バーンルアン運河沿いのバーン・シラピン（アーティストハウス）。水辺に座って、ロングテールボートを眺めて、アートを楽しめる。',
  'ko': '방루앙 운하의 반 실라핀(아티스트 하우스). 물가에 앉아 롱테일 보트를 구경하고 예술 작품도 봐요.'},
 'Translated from Thai': {'zh': '译自泰语', 'hi': 'थाई से अनुवादित', 'ja': 'タイ語から翻訳', 'ko': '태국어에서 번역'},
 '฿500 for a whole day in Bangkok. Where do you go? 💸': {
  'zh': '带 ฿500 在曼谷玩一整天，你会去哪儿？💸', 'hi': 'बैंकॉक में पूरे दिन के लिए ฿500। आप कहाँ जाएँगे? 💸',
  'ja': '฿500でバンコクを丸一日。どこへ行く？💸', 'ko': '฿500으로 방콕에서 하루 종일. 어디로 갈래요? 💸'},
 'Take the orange-flag express boat (฿16) to Sathorn Pier, then watch the sunset from Taksin Bridge. ฿500 covers the whole day, and every stop is photo-ready.': {
  'zh': '坐橙旗快船（฿16）到沙吞码头，再去郑信大桥看日落。฿500 够玩一整天，每一站都很出片。',
  'hi': 'ऑरेंज-फ़्लैग एक्सप्रेस बोट (฿16) से साथोर्न पियर जाएँ, फिर तकसिन ब्रिज से सूर्यास्त देखें। ฿500 में पूरा दिन निकल जाता है, और हर जगह फ़ोटो के लायक है।',
  'ja': 'オレンジ旗のエクスプレスボート（฿16）でサトーン船着場へ。そのあとタクシン橋から夕日を眺める。฿500で丸一日楽しめて、どこも写真映えする。',
  'ko': '주황 깃발 익스프레스 보트(฿16)를 타고 사톤 선착장으로 가서, 탁신 다리에서 노을을 봐요. ฿500이면 하루 종일 충분하고, 가는 곳마다 사진 찍기 좋아요.'},
 'See all questions ›': {'zh': '查看全部问题 ›', 'hi': 'सभी सवाल देखें ›', 'ja': 'すべての質問を見る ›', 'ko': '모든 질문 보기 ›'},
 # 6 treasure
 'Trip essentials at locals’ prices': {'zh': '旅行必备，本地人价格', 'hi': 'ट्रिप की ज़रूरी चीज़ें, लोकल दाम पर', 'ja': '旅の必需品を地元価格で', 'ko': '여행 필수품을 현지인 가격으로'},
 'Bangkok life': {'zh': '曼谷生活', 'hi': 'बैंकॉक की ज़िंदगी', 'ja': 'バンコク暮らし', 'ko': '방콕 생활'},
 'Visiting': {'zh': '来旅游', 'hi': 'घूमने आए', 'ja': '旅行中', 'ko': '여행 중'},
 'First 24 hours in Bangkok': {'zh': '曼谷最初 24 小时', 'hi': 'बैंकॉक में पहले 24 घंटे', 'ja': 'バンコク最初の24時間', 'ko': '방콕 첫 24시간'},
 '5 Bangkok sights, 1 pass': {'zh': '5 大曼谷景点，1 张通票', 'hi': '5 बैंकॉक नज़ारे, 1 पास', 'ja': 'バンコク5大名所パス', 'ko': '방콕 명소 5곳, 패스 1장'},
 'Thailand eSIM · 7 days': {'zh': '泰国 eSIM · 7 天', 'hi': 'थाईलैंड eSIM · 7 दिन', 'ja': 'タイ eSIM · 7日間', 'ko': '태국 eSIM · 7일'},
 'Airport → Sukhumvit': {'zh': '机场 → 素坤逸', 'hi': 'एयरपोर्ट → सुखुमवित', 'ja': '空港 → スクンビット', 'ko': '공항 → 수쿰윗'},
 'Airport → Pattaya': {'zh': '机场 → 芭提雅', 'hi': 'एयरपोर्ट → पटाया', 'ja': '空港 → パタヤ', 'ko': '공항 → 파타야'},
 # 7 rings and the daily race
 'Earn Rings. Get a daily bonus.': {'zh': '赚 Ring，|每天拿奖励。', 'hi': 'Rings कमाएँ। रोज़ बोनस पाएँ।', 'ja': 'Ringを貯めて、|毎日ボーナスを|ゲット。', 'ko': 'Ring을 모으고, 매일 보너스를 받아요.'},
 'Bonus: ฿400 every day across 14 places · #1 gets ฿150 · closes 8 pm': {
  'zh': '奖励：每天 ฿400，共 14 个名次 · 第 1 名得 ฿150 · 晚上 8 点截止', 'hi': 'बोनस: हर दिन ฿400, 14 स्थानों में · #1 को ฿150 · रात 8 बजे बंद',
  'ja': 'ボーナス：毎日 ฿400 を14人に · 1位は ฿150 · 毎日20時に締め切り', 'ko': '보너스: 매일 ฿400을 14명에게 · 1위 ฿150 · 저녁 8시 마감'},
 'Ranking': {'zh': '排行榜', 'hi': 'रैंकिंग', 'ja': 'ランキング', 'ko': '랭킹'},
 # join
 'Post. Meet friends. Earn.': {'zh': '发布。|交朋友。|赚奖励。', 'hi': 'पोस्ट करें। दोस्त बनाएँ। कमाएँ।', 'ja': '投稿して、|友だちに出会って、|稼ごう。', 'ko': '올리고, 친구를 만나고, 벌어요.'},
 'Make friends in Bangkok': {'zh': '在曼谷|交朋友', 'hi': 'बैंकॉक में दोस्त बनाइए', 'ja': 'バンコクで|友だちを|つくろう', 'ko': '방콕에서 친구를 사귀어요'},
 'or join in your browser': {'zh': '或在浏览器中加入', 'hi': 'या ब्राउज़र में जुड़ें', 'ja': 'またはブラウザで参加', 'ko': '또는 브라우저에서 가입'},
 'Scan to get Kring on your Android phone': {'zh': '扫码在安卓手机上下载 Kring', 'hi': 'अपने Android फ़ोन पर Kring पाने के लिए स्कैन करें', 'ja': 'スキャンしてAndroidスマホにKringを入れよう', 'ko': '스캔해서 Android 폰에 Kring을 받으세요'},
 'Scan to get Kring on Android': {'zh': '扫码下载安卓版 Kring', 'hi': 'Android पर Kring पाने के लिए स्कैन करें', 'ja': 'スキャンしてAndroid版Kringを入手', 'ko': '스캔해서 Android용 Kring 받기'},
 'Join with LINE · free': {'zh': '用 LINE 加入 · 免费', 'hi': 'LINE से जुड़ें · मुफ़्त', 'ja': 'LINEで参加 · 無料', 'ko': 'LINE으로 가입 · 무료'},
 'Join with Google · free': {'zh': '用 Google 加入 · 免费', 'hi': 'Google से जुड़ें · मुफ़्त', 'ja': 'Googleで参加 · 無料', 'ko': 'Google로 가입 · 무료'},
 'Open Kring': {'zh': '打开 Kring', 'hi': 'Kring खोलें', 'ja': 'Kringを開く', 'ko': 'Kring 열기'},
 'After joining, tap Share → Add to Home Screen': {
  'zh': '加入后，点“分享”→“添加到主屏幕”', 'hi': 'जुड़ने के बाद शेयर → “होम स्क्रीन में जोड़ें” पर टैप करें',
  'ja': '参加したら、共有 →「ホーム画面に追加」をタップ', 'ko': '가입 후 공유 → ‘홈 화면에 추가’를 누르세요'},
 'Join Kring, it’s free': {'zh': '加入 Kring，免费', 'hi': 'Kring से जुड़ें, यह मुफ़्त है', 'ja': 'Kringに参加しよう、無料です', 'ko': 'Kring에 가입하세요, 무료예요'},
 'Not now': {'zh': '以后再说', 'hi': 'अभी नहीं', 'ja': 'あとで', 'ko': '나중에'},
 # footer
 'Kring Locals': {'zh': 'Kring 本地人', 'hi': 'Kring लोकल्स', 'ja': 'Kringローカル', 'ko': 'Kring 로컬'},
 'For venues': {'zh': '商家合作', 'hi': 'वेन्यू के लिए', 'ja': '店舗の方へ', 'ko': '매장 제휴'},
 'Ask Bangkok locals': {'zh': '问曼谷本地人', 'hi': 'बैंकॉक के लोकल्स से पूछें', 'ja': 'バンコクの地元民に聞く', 'ko': '방콕 현지인에게 묻기'},
 'Rules': {'zh': '规则', 'hi': 'नियम', 'ja': 'ルール', 'ko': '규칙'},
 'Safety': {'zh': '安全', 'hi': 'सुरक्षा', 'ja': '安全', 'ko': '안전'},
 'Privacy': {'zh': '隐私', 'hi': 'गोपनीयता', 'ja': 'プライバシー', 'ko': '개인정보'},
 'Terms': {'zh': '条款', 'hi': 'शर्तें', 'ja': '利用規約', 'ko': '이용약관'},
 'Contact': {'zh': '联系我们', 'hi': 'संपर्क', 'ja': 'お問い合わせ', 'ko': '문의'},
 'Blog': {'zh': '博客', 'hi': 'ब्लॉग', 'ja': 'ブログ', 'ko': '블로그'},
 'About': {'zh': '关于我们', 'hi': 'हमारे बारे में', 'ja': 'Kringについて', 'ko': '소개'},
 '© 2026 Kring · For ages 18 and over': {'zh': '© 2026 Kring · 仅限 18 岁及以上', 'hi': '© 2026 Kring · 18 वर्ष और उससे अधिक उम्र के लिए', 'ja': '© 2026 Kring · 18歳以上の方向け', 'ko': '© 2026 Kring · 만 18세 이상 이용 가능'},
 # sticky buttons
 'Join free': {'zh': '免费加入', 'hi': 'मुफ़्त जुड़ें', 'ja': '無料で参加', 'ko': '무료 가입'},
 'Get the app': {'zh': '下载 App', 'hi': 'ऐप पाएँ', 'ja': 'アプリを入手', 'ko': '앱 받기'},
 # in-app browser sheet
 'Open in your browser for an easy sign-in': {'zh': '在浏览器中打开，登录更方便', 'hi': 'आसान साइन-इन के लिए ब्राउज़र में खोलें', 'ja': 'ブラウザで開くと、かんたんにログインできます', 'ko': '브라우저에서 열면 쉽게 로그인할 수 있어요'},
 'Tap ⋯ at the top right': {'zh': '点右上角的 ⋯', 'hi': 'ऊपर दाईं ओर ⋯ पर टैप करें', 'ja': '右上の ⋯ をタップ', 'ko': '오른쪽 위의 ⋯ 를 누르세요'},
 'Copy link': {'zh': '复制链接', 'hi': 'लिंक कॉपी करें', 'ja': 'リンクをコピー', 'ko': '링크 복사'},
 'Open in Chrome': {'zh': '在 Chrome 中打开', 'hi': 'Chrome में खोलें', 'ja': 'Chrome で開く', 'ko': 'Chrome에서 열기'},
 'Open in Safari': {'zh': '在 Safari 中打开', 'hi': 'Safari में खोलें', 'ja': 'Safari で開く', 'ko': 'Safari에서 열기'},
 'Copied. Paste it in your browser.': {'zh': '已复制。请粘贴到浏览器中。', 'hi': 'कॉपी हो गया। इसे अपने ब्राउज़र में पेस्ट करें।', 'ja': 'コピーしました。ブラウザに貼り付けてください。', 'ko': '복사했어요. 브라우저에 붙여 넣으세요.'},
 'Continue here': {'zh': '在这里继续', 'hi': 'यहीं जारी रखें', 'ja': 'このまま続ける', 'ko': '여기서 계속하기'},
}

# ---------------------------------------------------------------- pieces with links inside ({a}…{/a} = the link of the English line, in order)
UNITS = {
 # "🍎 App Store coming soon · iPhone? Use the <a>web app</a>"
 'ios': {'zh': '🍎 App Store 即将上线 · 用 iPhone？先用{a}网页版{/a}', 'hi': '🍎 App Store पर जल्द आ रहा है · iPhone है? {a}वेब ऐप{/a} इस्तेमाल करें',
         'ja': '🍎 App Store は近日公開 · iPhoneの方は{a}Web版{/a}をどうぞ', 'ko': '🍎 App Store 곧 출시 · iPhone이라면 {a}웹 앱{/a}을 이용하세요'},
 # "Free · 18+ · Tapping “Join” = you accept the <a>Terms</a> and <a>Privacy</a>"
 'fine': {'zh': '免费 · 18+ · 点“加入”即表示你同意{a}条款{/a}和{a}隐私政策{/a}', 'hi': 'मुफ़्त · 18+ · “जुड़ें” पर टैप करने का मतलब है कि आप {a}शर्तें{/a} और {a}गोपनीयता नीति{/a} स्वीकार करते हैं',
          'ja': '無料 · 18歳以上 ·「参加」をタップすると{a}利用規約{/a}と{a}プライバシーポリシー{/a}に同意したことになります', 'ko': '무료 · 18+ · ‘가입’을 누르면 {a}이용약관{/a}과 {a}개인정보 처리방침{/a}에 동의하게 됩니다'},
 # 'Choose "Open in browser"' (no straight double quotes: the text is also kept in an attribute)
 'openin': {'zh': '选择“在浏览器中打开”', 'hi': '“ब्राउज़र में खोलें” चुनें', 'ja': '「ブラウザで開く」を選ぶ', 'ko': '‘브라우저에서 열기’를 선택하세요'},
}

# ---------------------------------------------------------------- alt / aria-label / title
ATTR = {
 'Get it on Google Play': {'zh': '在 Google Play 下载', 'hi': 'Google Play पर पाएँ', 'ja': 'Google Play で手に入れよう', 'ko': 'Google Play에서 다운로드'},
 'Like': {'zh': '赞', 'hi': 'पसंद', 'ja': 'いいね', 'ko': '좋아요'},
 'QR code to Kring on Google Play': {'zh': 'Google Play 上 Kring 的二维码', 'hi': 'Google Play पर Kring का QR कोड', 'ja': 'Google Play の Kring へのQRコード', 'ko': 'Google Play의 Kring으로 가는 QR 코드'},
 'Turn parrot sounds on': {'zh': '打开鹦鹉音效', 'hi': 'तोते की आवाज़ चालू करें', 'ja': 'オウムの音をオンにする', 'ko': '앵무새 소리 켜기'},
 'Steps': {'zh': '步骤', 'hi': 'स्टेप', 'ja': 'ステップ', 'ko': '단계'},
 'Start': {'zh': '开始', 'hi': 'शुरू', 'ja': 'スタート', 'ko': '시작'},
 'Post': {'zh': '发布', 'hi': 'पोस्ट', 'ja': '投稿', 'ko': '올리기'},
 'Faces': {'zh': '真人', 'hi': 'चेहरे', 'ja': '顔', 'ko': '얼굴'},
 'Friends': {'zh': '朋友', 'hi': 'दोस्त', 'ja': '友だち', 'ko': '친구'},
 'Chat': {'zh': '聊天', 'hi': 'चैट', 'ja': 'チャット', 'ko': '채팅'},
 'Ask BKK': {'zh': '问 BKK', 'hi': 'BKK से पूछें', 'ja': 'BKKに聞く', 'ko': 'BKK에 묻기'},
 'Treasure': {'zh': '宝藏', 'hi': 'ख़ज़ाना', 'ja': 'お宝', 'ko': '보물'},
 'Rings': {'zh': 'Ring', 'hi': 'Rings', 'ja': 'Ring', 'ko': 'Ring'},
 'Join': {'zh': '加入', 'hi': 'जुड़ें', 'ja': '参加', 'ko': '가입'},
 'Kring on Google Play': {'zh': 'Google Play 上的 Kring', 'hi': 'Google Play पर Kring', 'ja': 'Google Play の Kring', 'ko': 'Google Play의 Kring'},
 'Open in your browser for an easy sign-in': TEXT['Open in your browser for an easy sign-in'],
}

# ---------------------------------------------------------------- <head>
HEAD = {
 'Kring · Make new friends in Thailand, find your Kring twin': {
  'zh': 'Kring · 在泰国结识新朋友，找到你的 Kring 双胞胎', 'hi': 'Kring · थाईलैंड में नए दोस्त बनाइए, अपना Kring ट्विन ढूँढें',
  'ja': 'Kring · タイで新しい友だちをつくろう、Kringツインを見つけよう', 'ko': 'Kring · 태국에서 새 친구를 사귀고, Kring 쌍둥이를 찾아보세요'},
 'Make new friends in Thailand on Kring. Watch Reels from real people, say hi and chat in Thai or English with built-in translation. Free, 18+.': {
  'zh': '在 Kring 上结识泰国的新朋友。看真人拍的 Reels，打个招呼，聊天自带翻译。免费，18+。',
  'hi': 'Kring पर थाईलैंड में नए दोस्त बनाइए। असली लोगों की Reels देखें, हाय कहें और बिल्ट-इन अनुवाद के साथ चैट करें। मुफ़्त, 18+।',
  'ja': 'Kringでタイの新しい友だちをつくろう。リアルな人たちのReelsを見て、あいさつして、翻訳つきチャットで話そう。無料・18歳以上。',
  'ko': 'Kring에서 태국의 새 친구를 사귀어 보세요. 실제 사람들의 Reels를 보고, 인사하고, 번역되는 채팅으로 대화해요. 무료, 18+.'},
 'Kring · Find your Kring twin, make new friends': {
  'zh': 'Kring · 找到你的 Kring 双胞胎，结识新朋友', 'hi': 'Kring · अपना Kring ट्विन ढूँढें, नए दोस्त बनाइए',
  'ja': 'Kring · Kringツインを見つけて、新しい友だちをつくろう', 'ko': 'Kring · Kring 쌍둥이를 찾고, 새 친구를 사귀어요'},
 'Post your Bangkok moments, meet people who pick like you, make friends, earn Rings and win daily prizes. Free · 18+.': {
  'zh': '发布你的曼谷瞬间，遇见和你选得一样的人，交朋友，赚 Ring，每天赢奖品。免费 · 18+。',
  'hi': 'अपने बैंकॉक के पल पोस्ट करें, अपने जैसी पसंद वालों से मिलें, दोस्त बनाएँ, Rings कमाएँ और रोज़ इनाम जीतें। मुफ़्त · 18+।',
  'ja': 'バンコクの日常を投稿して、同じものを選ぶ人と出会い、友だちをつくり、Ringを貯めて毎日の賞品をゲット。無料 · 18歳以上。',
  'ko': '방콕의 순간을 올리고, 취향이 같은 사람을 만나 친구가 되고, Ring을 모아 매일 상을 받아요. 무료 · 18+.'},
 'Four friends laughing on the Chao Phraya riverside in Bangkok at dusk': {
  'zh': '黄昏时分，四个朋友在曼谷湄南河边欢笑', 'hi': 'शाम के समय बैंकॉक में चाओ फ्राया नदी के किनारे हँसते चार दोस्त',
  'ja': '夕暮れのバンコク、チャオプラヤー川沿いで笑い合う4人の友だち', 'ko': '해 질 녘 방콕 짜오프라야 강변에서 웃고 있는 친구 네 명'},
}

# ---------------------------------------------------------------- words the page script (parrot.js) writes: window.KR_T on each translated page.
# Same keys as the script's own English table, plus lbl/psst (swipe cue: [touch, mouse]), sndOn/sndOff, seeAll, backA, tabsA.
# 'won' is the line on a winner's card: the daily race only (the English and Thai lines were changed to match on 22 Dec).
JS = {
 'zh': r"""{joinTo:function(x){return '加入后即可'+x},sayhi:'打招呼',close:'关闭',
 hiJoin:'加入后就能打招呼',member:'已验证成员',faceOk:'已通过人脸验证 · 真人',
 won:'每日比赛获奖者',rankN:function(n){return '第 '+n+' 名'},climb:'加入后参加排名',
 ans:['回答','加入后回答'],sample:'示例回答',
 a0:'我家附近运河边的早市，早上六点去。人少，东西好吃，本地价。',
 a1:'海南鸡饭 ฿50，橙旗船 ฿16，再去伦披尼公园看日落。不到 ฿500。',
 item:'本地人价格',itemJoin:'加入后解锁',lifeJoin:'曼谷生活优惠仅限成员',
 tab:{feed:'动态',people:'新朋友',treasure:'宝藏',me:'我的'},
 open:function(x){return '加入后打开'+x},chatJoin:'加入后聊天',back:'加入后使用 App',post:'加入后发布',
 luk:'泰国乡村歌',pop:'甜甜的流行歌',tcue:'点一下选择',twin:function(c){return '你的双胞胎也选了'+c+'。打个招呼吧。'},
 rk:'加入后发布、打招呼、赚 Ring',
 react:{l:{who:'mango',k:'curious',m:'talk',t:'恭喜，你有一个双胞胎。<em>放心，不是我。</em>'},r:{who:'mango',k:'curious',m:'talk',t:'恭喜，你有一个双胞胎。<em>放心，不是我。</em>'}},
 demo:'仅为演示 · 不会保存任何内容',
 lbl:['向上滑','向下滚动'],psst:['<em>嘘。</em>向上滑。','<em>嘘。</em>向下滚动。'],sndOn:'打开鹦鹉音效',sndOff:'关闭鹦鹉音效',seeAll:'全部问题',backA:'返回',tabsA:'App 标签栏 '}""",
 'hi': r"""{joinTo:function(x){return x+' के लिए जुड़ें'},sayhi:'हाय कहें',close:'बंद करें',
 hiJoin:'हाय कहने के लिए जुड़ें',member:'वेरिफ़ाइड मेंबर',faceOk:'फ़ेस चेक पास · असली इंसान',
 won:'डेली रेस का विजेता',rankN:function(n){return 'रैंक #'+n},climb:'बोर्ड पर ऊपर चढ़ने के लिए जुड़ें',
 ans:['जवाब दें','जवाब देने के लिए जुड़ें'],sample:'नमूना जवाब',
 a0:'मेरे घर के पास नहर किनारे का सुबह का बाज़ार, सुबह 6 बजे। कम भीड़, बढ़िया खाना, लोकल दाम।',
 a1:'खाओ मन गाई ฿50, ऑरेंज-फ़्लैग बोट ฿16, फिर लुम्पिनी पार्क में सूर्यास्त। ฿500 से कम।',
 item:'लोकल दाम',itemJoin:'अनलॉक करने के लिए जुड़ें',lifeJoin:'बैंकॉक की ज़िंदगी वाली डील्स मेंबर्स के लिए हैं',
 tab:{feed:'फ़ीड',people:'लोग',treasure:'ख़ज़ाना',me:'प्रोफ़ाइल'},
 open:function(x){return x+' खोलने के लिए जुड़ें'},chatJoin:'चैट करने के लिए जुड़ें',back:'ऐप इस्तेमाल करने के लिए जुड़ें',post:'पोस्ट करने के लिए जुड़ें',
 luk:'लूक थुंग',pop:'मीठा पॉप',tcue:'चुनने के लिए टैप करें',twin:function(c){return 'आपके ट्विन ने भी '+c+' चुना। हाय कहें।'},
 rk:'पोस्ट करने, हाय कहने और Rings कमाने के लिए जुड़ें',
 react:{l:{who:'mango',k:'curious',m:'talk',t:'बधाई हो, आपका एक जुड़वाँ है। <em>घबराइए मत, वो मैं नहीं हूँ।</em>'},r:{who:'mango',k:'curious',m:'talk',t:'बधाई हो, आपका एक जुड़वाँ है। <em>घबराइए मत, वो मैं नहीं हूँ।</em>'}},
 demo:'सिर्फ़ डेमो · कुछ भी सेव नहीं होता',
 lbl:['ऊपर स्वाइप','नीचे स्क्रॉल'],psst:['<em>श्श्श।</em> ऊपर स्वाइप करें।','<em>श्श्श।</em> नीचे स्क्रॉल करें।'],sndOn:'तोते की आवाज़ चालू करें',sndOff:'तोते की आवाज़ बंद करें',seeAll:'सभी सवाल',backA:'वापस',tabsA:'ऐप टैब '}""",
 'ja': r"""{joinTo:function(x){return '参加して'+x},sayhi:'あいさつ',close:'閉じる',
 hiJoin:'参加してあいさつしよう',member:'認証済みメンバー',faceOk:'顔チェック済み · 本物の人',
 won:'デイリーレースの入賞者',rankN:function(n){return n+'位'},climb:'参加してランキングを上がろう',
 ans:['回答する','参加して回答する'],sample:'サンプル回答',
 a0:'家の近くの運河沿いの朝市、朝6時。人が少なくて、おいしくて、地元価格。',
 a1:'カオマンガイ ฿50、オレンジ旗のボート ฿16、そのあとルンピニー公園で夕日。฿500以内。',
 item:'地元価格',itemJoin:'参加してアンロック',lifeJoin:'バンコク暮らしのお得はメンバー限定',
 tab:{feed:'フィード',people:'ピープル',treasure:'お宝',me:'マイページ'},
 open:function(x){return '参加して「'+x+'」を開く'},chatJoin:'参加してチャットする',back:'参加してアプリを使う',post:'参加して投稿する',
 luk:'ルークトゥン',pop:'甘いポップ',tcue:'タップして選ぶ',twin:function(c){return 'あなたのツインも'+c+'を選んだよ。あいさつしよう。'},
 rk:'参加して、投稿・あいさつでRingを貯めよう',
 react:{l:{who:'mango',k:'curious',m:'talk',t:'おめでとう、あなたに双子がいたよ。<em>安心して、ぼくじゃない。</em>'},r:{who:'mango',k:'curious',m:'talk',t:'おめでとう、あなたに双子がいたよ。<em>安心して、ぼくじゃない。</em>'}},
 demo:'デモ表示 · 何も保存されません',
 lbl:['スワイプ','スクロール'],psst:['<em>ねえねえ。</em>上にスワイプ。','<em>ねえねえ。</em>下にスクロール。'],sndOn:'オウムの音をオンにする',sndOff:'オウムの音をオフにする',seeAll:'すべての質問',backA:'戻る',tabsA:'アプリのタブ '}""",
 'ko': r"""{joinTo:function(x){return '가입하고 '+x},sayhi:'인사하기',close:'닫기',
 hiJoin:'가입하고 인사하기',member:'인증된 멤버',faceOk:'얼굴 확인 통과 · 진짜 사람',
 won:'데일리 레이스 수상자',rankN:function(n){return n+'위'},climb:'가입하고 순위에 도전하기',
 ans:['답변하기','가입하고 답변하기'],sample:'예시 답변',
 a0:'집 근처 운하 옆 아침 시장, 아침 6시. 사람이 적고, 맛있고, 현지인 가격이에요.',
 a1:'카오만까이 ฿50, 주황 깃발 보트 ฿16, 그리고 룸피니 공원에서 노을. ฿500 이하.',
 item:'현지인 가격',itemJoin:'가입하고 잠금 해제',lifeJoin:'방콕 생활 혜택은 멤버 전용이에요',
 tab:{feed:'피드',people:'피플',treasure:'보물',me:'마이'},
 open:function(x){return '가입하고 '+x+' 열기'},chatJoin:'가입하고 채팅하기',back:'가입하고 앱 사용하기',post:'가입하고 올리기',
 luk:'룩퉁',pop:'달콤한 팝',tcue:'눌러서 선택',twin:function(c){return '쌍둥이도 '+c+'을 골랐어요. 인사해 보세요.'},
 rk:'가입하고 올리고, 인사하고, Ring을 모아요',
 react:{l:{who:'mango',k:'curious',m:'talk',t:'축하해요, 쌍둥이가 생겼어요. <em>걱정 마요, 저 아니에요.</em>'},r:{who:'mango',k:'curious',m:'talk',t:'축하해요, 쌍둥이가 생겼어요. <em>걱정 마요, 저 아니에요.</em>'}},
 demo:'데모 화면 · 아무것도 저장되지 않아요',
 lbl:['스와이프','스크롤'],psst:['<em>쉿.</em> 위로 스와이프하세요.','<em>쉿.</em> 아래로 스크롤하세요.'],sndOn:'앵무새 소리 켜기',sndOff:'앵무새 소리 끄기',seeAll:'모든 질문',backA:'뒤로',tabsA:'앱 탭 '}""",
}
