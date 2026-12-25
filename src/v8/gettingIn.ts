/**
 * The new lines of "getting in" (24 Dec): a refused card photo, the LINE sign-in that comes back, "finish your card",
 * the join titles and the face check right after the card. All six languages, one language at a time (same pattern as onbV2).
 */
export type GinLang = 'en' | 'th' | 'zh' | 'hi' | 'ja' | 'ko';
export type PhotoNo = 'none' | 'small' | 'group' | 'text' | 'child';

const en = {
  photoNo: {
    none: 'We can’t see your face. Try one more photo.',
    small: 'Come a bit closer and try one more photo.',
    group: 'Only you in the photo, please. Try one more.',
    text: 'Use a photo, not a screenshot. Try one more.',
    child: 'We can’t read this one well. Try one more photo.',
  } as Record<PhotoNo, string>,
  photoWait: 'You can come in now. Your photo shows after your 10-second face check.',
  photoRedo: 'We couldn’t use that photo. Please add a new, clear one.',
  photoWaitNew: 'You can come in now. After your 10-second face check, add a clear photo of you.',
  lineAs: 'Continue as {0}?', lineAsNoName: 'Continue with your LINE?', lineContinue: 'Continue', lineNotMe: 'Not me',
  lineFail: 'Sign-in didn’t finish', lineCancel: 'LINE sign-in was cancelled', lineFailSub: 'Choose how to continue.',
  lineAgain: 'Try LINE again', google: 'Continue with Google', email: 'Use email', lineWait: 'Signing you in…',
  finishCard: 'Finish your card. One step left.', finishBtn: 'Finish',
  joinTo: {
    like: 'Join free to like this', save: 'Join free to save this', comment: 'Join free to comment', luck: 'Join free to see your card', reply: 'Join free to reply',
    follow: 'Join free to follow {0}', hi: 'Join free to say hi to {0}', followNoName: 'Join free to follow', hiNoName: 'Join free to say hi',
  },
  selfieAsk: 'Use this selfie as your photo?', selfieUse: 'Use it', selfieOther: 'Choose another photo',
  faceTitle: 'You’re in! One last thing: a 10\u2011second face check', faceWhy: 'So everyone you meet is real.', later: 'Later',
  faceBar: 'Finish: 10-second face check to say hi',
};
export type Gin = typeof en;

const th: Gin = {
  photoNo: {
    none: 'ยังไม่เห็นหน้าคุณ ลองอีกรูปนะ',
    small: 'ขยับเข้าใกล้อีกนิด แล้วลองอีกรูปนะ',
    group: 'ขอรูปที่มีแค่คุณคนเดียวนะ ลองอีกรูป',
    text: 'ใช้รูปถ่าย ไม่ใช่ภาพแคปหน้าจอ ลองอีกรูปนะ',
    child: 'รูปนี้อ่านได้ไม่ค่อยชัด ลองอีกรูปนะ',
  },
  photoWait: 'เข้ามาได้เลย รูปของคุณจะแสดงหลังสแกนหน้า 10\u00a0วินาที',
  photoRedo: 'รูปก่อนหน้านี้ยังใช้ไม่ได้ ขอรูปใหม่ที่ชัด ๆ นะ',
  photoWaitNew: 'เข้ามาได้เลย หลังสแกนหน้า 10\u00a0วินาที ค่อยเพิ่มรูปที่เห็นหน้าชัดนะ',
  lineAs: 'ใช้ต่อในชื่อ {0} ไหม', lineAsNoName: 'ใช้ LINE ของคุณต่อไหม', lineContinue: 'ใช้ต่อ', lineNotMe: 'ไม่ใช่ฉัน',
  lineFail: 'เข้าสู่ระบบยังไม่สำเร็จ', lineCancel: 'ยกเลิกการเข้าด้วย LINE แล้ว', lineFailSub: 'เลือกวิธีเข้าได้เลย',
  lineAgain: 'ลอง LINE อีกครั้ง', google: 'เข้าด้วย Google', email: 'ใช้อีเมล', lineWait: 'กำลังเข้าสู่ระบบ…',
  finishCard: 'อีกขั้นเดียว ทำการ์ดให้เสร็จนะ', finishBtn: 'ทำต่อ',
  joinTo: {
    like: 'สมัครฟรีเพื่อกดถูกใจ', save: 'สมัครฟรีเพื่อบันทึก', comment: 'สมัครฟรีเพื่อคอมเมนต์', luck: 'สมัครฟรีเพื่อเปิดไพ่', reply: 'สมัครฟรีเพื่อตอบกลับ',
    follow: 'สมัครฟรีเพื่อติดตาม {0}', hi: 'สมัครฟรีเพื่อทัก {0}', followNoName: 'สมัครฟรีเพื่อติดตาม', hiNoName: 'สมัครฟรีเพื่อทักทาย',
  },
  selfieAsk: 'ใช้เซลฟี่นี้เป็นรูปของคุณไหม', selfieUse: 'ใช้รูปนี้', selfieOther: 'เลือกรูปอื่น',
  faceTitle: 'เข้ามาแล้ว! เหลืออย่างเดียว สแกนหน้า 10\u00a0วินาที', faceWhy: 'ให้ทุกคนที่คุณเจอเป็นคนจริง', later: 'ไว้ก่อน',
  faceBar: 'สแกนหน้า 10\u00a0วินาที แล้วทักเพื่อนได้เลย',
};

const zh: Gin = {
  photoNo: {
    none: '看不到你的脸，再换一张试试。',
    small: '靠近一点，再拍一张试试。',
    group: '照片里只要你一个人哦，再换一张。',
    text: '请用照片，不要用截图。再换一张。',
    child: '这张看不太清楚，再换一张试试。',
  },
  photoWait: '现在就可以进来。完成 10 秒刷脸后，你的照片就会显示。',
  photoRedo: '刚才那张照片用不了，请换一张清晰的新照片。',
  photoWaitNew: '现在就可以进来。完成 10 秒刷脸后，再添加一张清晰的本人照片。',
  lineAs: '以 {0} 的身份继续？', lineAsNoName: '用你的 LINE 继续？', lineContinue: '继续', lineNotMe: '不是我',
  lineFail: '登录没有完成', lineCancel: '已取消 LINE 登录', lineFailSub: '选择一种方式继续。',
  lineAgain: '再试一次 LINE', google: '用 Google 继续', email: '用邮箱', lineWait: '正在登录…',
  finishCard: '完成你的名片，只差一步。', finishBtn: '继续',
  joinTo: {
    like: '免费加入即可点赞', save: '免费加入即可收藏', comment: '免费加入即可评论', luck: '免费加入即可看牌', reply: '免费加入即可回复',
    follow: '免费加入即可关注 {0}', hi: '免费加入即可向 {0} 打招呼', followNoName: '免费加入即可关注', hiNoName: '免费加入即可打招呼',
  },
  selfieAsk: '用这张自拍做你的照片吗？', selfieUse: '就用这张', selfieOther: '换一张照片',
  faceTitle: '你进来啦！最后一步：10 秒刷脸', faceWhy: '让你遇到的每个人都是真人。', later: '以后再说',
  faceBar: '完成 10 秒刷脸，就能打招呼',
};

const hi: Gin = {
  photoNo: {
    none: 'आपका चेहरा नहीं दिख रहा। एक और फ़ोटो आज़माएँ।',
    small: 'थोड़ा पास आएँ और एक और फ़ोटो आज़माएँ।',
    group: 'फ़ोटो में सिर्फ़ आप हों। एक और आज़माएँ।',
    text: 'स्क्रीनशॉट नहीं, फ़ोटो लगाएँ। एक और आज़माएँ।',
    child: 'यह फ़ोटो ठीक से पढ़ी नहीं गई। एक और आज़माएँ।',
  },
  photoWait: 'आप अभी अंदर आ सकते हैं। 10 सेकंड की फ़ेस जाँच के बाद आपकी फ़ोटो दिखेगी।',
  photoRedo: 'वह फ़ोटो इस्तेमाल नहीं हो सकी। एक नई, साफ़ फ़ोटो जोड़ें।',
  photoWaitNew: 'आप अभी अंदर आ सकते हैं। 10 सेकंड की फ़ेस जाँच के बाद अपनी साफ़ फ़ोटो लगाएँ।',
  lineAs: '{0} के रूप में जारी रखें?', lineAsNoName: 'अपने LINE से जारी रखें?', lineContinue: 'जारी रखें', lineNotMe: 'यह मैं नहीं',
  lineFail: 'साइन-इन पूरा नहीं हुआ', lineCancel: 'LINE साइन-इन रद्द हुआ', lineFailSub: 'आगे बढ़ने का तरीका चुनें।',
  lineAgain: 'LINE फिर आज़माएँ', google: 'Google से जारी रखें', email: 'ईमेल से', lineWait: 'साइन-इन हो रहा है…',
  finishCard: 'अपना कार्ड पूरा करें। बस एक कदम बाकी।', finishBtn: 'पूरा करें',
  joinTo: {
    like: 'लाइक करने के लिए मुफ़्त जुड़ें', save: 'सेव करने के लिए मुफ़्त जुड़ें', comment: 'कमेंट करने के लिए मुफ़्त जुड़ें', luck: 'अपना कार्ड देखने के लिए मुफ़्त जुड़ें', reply: 'जवाब देने के लिए मुफ़्त जुड़ें',
    follow: '{0} को फ़ॉलो करने के लिए मुफ़्त जुड़ें', hi: '{0} को हाय कहने के लिए मुफ़्त जुड़ें', followNoName: 'फ़ॉलो करने के लिए मुफ़्त जुड़ें', hiNoName: 'हाय कहने के लिए मुफ़्त जुड़ें',
  },
  selfieAsk: 'क्या इस सेल्फ़ी को अपनी फ़ोटो बनाएँ?', selfieUse: 'इसे लगाएँ', selfieOther: 'दूसरी फ़ोटो चुनें',
  faceTitle: 'आप अंदर हैं! आखिरी काम: 10 सेकंड की फ़ेस जाँच', faceWhy: 'ताकि आप जिससे भी मिलें, वह असली हो।', later: 'बाद में',
  faceBar: 'हाय कहने के लिए 10 सेकंड की फ़ेस जाँच करें',
};

const ja: Gin = {
  photoNo: {
    none: '顔が見えません。別の写真でもう一度。',
    small: 'もう少し近づいて、もう一枚試してください。',
    group: '写るのはあなただけにして、もう一枚。',
    text: 'スクリーンショットではなく写真を使ってください。',
    child: 'この写真はうまく読み取れません。もう一枚試してください。',
  },
  photoWait: 'このまま入れます。写真は10秒の顔チェックのあとに表示されます。',
  photoRedo: 'その写真は使えませんでした。はっきり写った新しい写真を追加してください。',
  photoWaitNew: 'このまま入れます。10秒の顔チェックのあと、顔がはっきり分かる写真を追加してください。',
  lineAs: '{0} さんとして続けますか？', lineAsNoName: 'このLINEで続けますか？', lineContinue: '続ける', lineNotMe: '自分ではない',
  lineFail: 'ログインが完了しませんでした', lineCancel: 'LINEログインはキャンセルされました', lineFailSub: '続ける方法を選んでください。',
  lineAgain: 'LINEでもう一度', google: 'Googleで続ける', email: 'メールを使う', lineWait: 'ログイン中…',
  finishCard: 'カードを完成させましょう。あと1ステップ。', finishBtn: '続ける',
  joinTo: {
    like: '無料登録していいね', save: '無料登録して保存', comment: '無料登録してコメント', luck: '無料登録してカードを見る', reply: '無料登録して返信',
    follow: '無料登録して{0}さんをフォロー', hi: '無料登録して{0}さんにあいさつ', followNoName: '無料登録してフォロー', hiNoName: '無料登録してあいさつ',
  },
  selfieAsk: 'この自撮りを写真にしますか？', selfieUse: 'これを使う', selfieOther: '別の写真を選ぶ',
  faceTitle: '登録できました！最後に10秒の顔チェック', faceWhy: '出会う人がみんな本物であるように。', later: 'あとで',
  faceBar: '10秒の顔チェックであいさつできます',
};

const ko: Gin = {
  photoNo: {
    none: '얼굴이 보이지 않아요. 다른 사진으로 해 보세요.',
    small: '조금 더 가까이에서 한 장 더 시도해 보세요.',
    group: '혼자 나온 사진으로 한 장 더 부탁해요.',
    text: '캡처 화면 말고 사진을 써 주세요.',
    child: '이 사진은 잘 읽히지 않아요. 한 장 더 시도해 보세요.',
  },
  photoWait: '지금 바로 들어올 수 있어요. 사진은 10초 얼굴 확인 후에 보여요.',
  photoRedo: '그 사진은 사용할 수 없었어요. 선명한 새 사진을 올려 주세요.',
  photoWaitNew: '지금 바로 들어올 수 있어요. 10초 얼굴 확인 후에 얼굴이 잘 보이는 사진을 추가해 주세요.',
  lineAs: '{0}(으)로 계속할까요?', lineAsNoName: '이 LINE으로 계속할까요?', lineContinue: '계속', lineNotMe: '내가 아니에요',
  lineFail: '로그인이 끝나지 않았어요', lineCancel: 'LINE 로그인이 취소됐어요', lineFailSub: '계속할 방법을 골라 주세요.',
  lineAgain: 'LINE 다시 시도', google: 'Google로 계속', email: '이메일 사용', lineWait: '로그인 중…',
  finishCard: '카드를 완성하세요. 한 단계 남았어요.', finishBtn: '완성하기',
  joinTo: {
    like: '무료 가입하고 좋아요 누르기', save: '무료 가입하고 저장하기', comment: '무료 가입하고 댓글 달기', luck: '무료 가입하고 카드 보기', reply: '무료 가입하고 답글 달기',
    follow: '무료 가입하고 {0}님 팔로우', hi: '무료 가입하고 {0}님에게 인사', followNoName: '무료 가입하고 팔로우', hiNoName: '무료 가입하고 인사하기',
  },
  selfieAsk: '이 셀피를 프로필 사진으로 쓸까요?', selfieUse: '사용하기', selfieOther: '다른 사진 고르기',
  faceTitle: '들어왔어요! 마지막으로 10초 얼굴 확인', faceWhy: '만나는 모두가 진짜 사람이도록.', later: '나중에',
  faceBar: '10초 얼굴 확인하고 인사하기',
};

export const GIN: Record<GinLang, Gin> = { en, th, zh, hi, ja, ko };
export const gin = (lang: string): Gin => GIN[(lang as GinLang)] || en;

/** taps that open the small join sheet (never the tour) */
export const ACT_WHY: readonly string[] = ['like', 'save', 'comment', 'follow', 'hello', 'reply', 'luck'];
export function actTitle(lang: string, why: string, name: string): string {
  const t = gin(lang).joinTo;
  if (why === 'follow') return name ? t.follow.replace('{0}', name) : t.followNoName;
  if (why === 'hello') return name ? t.hi.replace('{0}', name) : t.hiNoName;
  return t[why === 'save' || why === 'comment' || why === 'reply' || why === 'luck' ? why : 'like'];
}
