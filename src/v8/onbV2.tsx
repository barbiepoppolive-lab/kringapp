/**
 * Onboarding v2 (3 Dec 2026, funnel audit fixes 1–5 + the shortest path to the first hello). Test site first.
 *  · one prize story everywhere before the account exists: "win up to ฿1,200 a week + ฿60 a day"
 *  · a trust line near every sign-in button; 44 px secondary buttons
 *  · after the card: no six-step builder, no coach bubble, no photo / "open to" sheets until the first hello is sent
 *  · "Say hi to <inviter / this week's host>": the hello is written for them, the face check (same consent text, same version)
 *    runs once, and the hello sends itself right after the check passes (the server still refuses any hello before the check).
 * One language at a time: en, th, zh, hi, ja, ko.
 */
import { useBackLayerOver } from './backStack';
import { tx } from './tx';
import { useState } from 'react';
import './onbV2.css';
import { FunLine, funTx, RulesPolicyText } from './onbFun';
import { d2JoinOn, d2Map } from './d2Switch';

const EN = {
  sentH: 'Hello sent to {0} 👋',
  prize: 'Win up to ฿1,200 a week + ฿60 a day · free',
  trust: 'We never post for you · 18+ · 1 minute',
  joinBar: 'Join free · win up to ฿1,200 a week + ฿60 a day',
  signinH: 'Join Kring free',
  signinS: 'Share your trips, make new friends · win up to ฿1,200 a week + ฿60 a day', web: 'Works right in your browser, no app to download',
  cardPrize: 'Your card is your pass · win up to ฿1,200 a week + ฿60 a day',
  create: 'Create my card', createHi: 'Create card & say hi',
  visiting: 'Visiting Bangkok? Likes count ×2',
  hostH: 'Meet {0}, this week’s host', hostBy: 'This week’s host',
  inapp: 'LINE opens in 1 tap in Chrome or Safari', inappBtn: 'Open in browser',
  google: 'Google', email: 'Email', look: 'Watch Reels first',
  hiH: 'Say hi to {0}', hiP: 'Quick 10-second selfie, then your hello goes out. Everyone on Kring is a real face.',
  hiGo: 'Take selfie & say hi', hiGoV: 'Send hello', hiLater: 'Later', hiYour: 'Your hello',
  sent: 'Hello sent to {0} · usually replies within a few hours',
  queued: 'Your hello to {0} sends as soon as your check is done',
  bar: 'Say hi to {0} · win up to ฿1,200 a week + ฿60 a day',
  travProof: '✈ Boarding pass ready · added when you create your card', travTd: '✈ TDAC ready · sent when you create your card',
  travOk: '✈ You’re a verified traveller · likes count ×2', travPend: '✈ TDAC sent · we’ll check within 24 h',
  hiTick: 'Use my selfie to confirm I’m real',
};
type D = typeof EN;
const TH: D = {
  sentH: 'ส่งคำทักทายถึง {0} แล้ว 👋',
  prize: 'รับสูงสุด ฿1,200 ต่อสัปดาห์ + ฿60 ต่อวัน · ฟรี',
  trust: 'เราไม่โพสต์อะไรแทนคุณ · 18+ · ใช้เวลา 1 นาที',
  joinBar: 'สมัครฟรี · รับสูงสุด ฿1,200/สัปดาห์ + ฿60/วัน',
  signinH: 'สมัครกริ๊งฟรี',
  signinS: 'แชร์ที่เที่ยว หาเพื่อนใหม่ · รับสูงสุด ฿1,200 ต่อสัปดาห์ + ฿60 ต่อวัน', web: 'เข้าใช้งานผ่านเว็บได้เลย ไม่ต้องโหลดแอป',
  cardPrize: 'การ์ดคือบัตรผ่านของคุณ · รับสูงสุด ฿1,200 ต่อสัปดาห์ + ฿60 ต่อวัน',
  create: 'สร้างการ์ดเลย', createHi: 'สร้างการ์ดแล้วทักทายเลย',
  visiting: 'มาเที่ยวกรุงเทพฯ? ไลก์นับ ×2',
  hostH: 'มาทำความรู้จัก {0} โฮสต์ประจำสัปดาห์', hostBy: 'โฮสต์ประจำสัปดาห์',
  inapp: 'เปิดใน Chrome หรือ Safari แล้ว LINE จะเข้าได้ในแตะเดียว', inappBtn: 'เปิดในเบราว์เซอร์',
  google: 'Google', email: 'อีเมล', look: 'ดูรีลก่อน',
  hiH: 'ทักทาย {0}', hiP: 'เซลฟี่ 10 วินาที แล้วคำทักทายส่งทันที ทุกคนในกริ๊งเป็นคนจริง',
  hiGo: 'เซลฟี่แล้วทักเลย', hiGoV: 'ส่งคำทักทาย', hiLater: 'ไว้ทีหลัง', hiYour: 'คำทักทายของคุณ',
  sent: 'ส่งคำทักทายถึง {0} แล้ว · ส่วนใหญ่ตอบภายในไม่กี่ชั่วโมง',
  queued: 'คำทักทายถึง {0} จะส่งทันทีที่ตรวจเสร็จ',
  bar: 'ทักทาย {0} · รับสูงสุด ฿1,200 ต่อสัปดาห์ + ฿60 ต่อวัน',
  travProof: '✈ บอร์ดดิ้งพาสพร้อมแล้ว · จะเพิ่มให้ตอนสร้างการ์ด', travTd: '✈ TDAC พร้อมแล้ว · จะส่งตอนสร้างการ์ด',
  travOk: '✈ คุณเป็นนักท่องเที่ยวที่ยืนยันแล้ว · ไลก์นับ ×2', travPend: '✈ ส่ง TDAC แล้ว · จะตรวจภายใน 24 ชม.',
  hiTick: 'ยินยอมให้กริ๊งใช้เซลฟี่เพื่อยืนยันว่าเป็นคนจริง',
};
const ZH: D = {
  sentH: '已向 {0} 打招呼 👋',
  prize: '每周最高赢 ฿1,200 · 免费', trust: '我们绝不替你发帖 · 18+ · 只需 1 分钟', joinBar: '免费加入 · 每周最高赢 ฿1,200',
  signinH: '免费加入 Kring', signinS: '分享旅行，认识新朋友 · 每周最高赢 ฿1,200', web: '直接在浏览器里用，不用下载 App', cardPrize: '你的卡片就是通行证 · 每周最高赢 ฿1,200',
  create: '创建我的卡片', createHi: '创建卡片并打招呼', visiting: '来曼谷玩？点赞算 ×2', hostH: '认识 {0}，本周主持人', hostBy: '本周主持人',
  inapp: '在 Chrome 或 Safari 中打开，LINE 一键登录', inappBtn: '在浏览器中打开', google: 'Google', email: '电子邮件', look: '先看看短视频',
  hiH: '和 {0} 打个招呼', hiP: '10 秒快速自拍，然后你的招呼马上发出。Kring 上每个人都是真实的面孔。', hiGo: '自拍并打招呼', hiGoV: '发送招呼', hiLater: '稍后', hiYour: '你的招呼',
  sent: '已向 {0} 打招呼 · 通常几小时内回复', queued: '验证完成后，你给 {0} 的招呼会立刻发出', bar: '和 {0} 打招呼 · 每周最高赢 ฿1,200',
  travProof: '✈ 登机牌已就绪 · 创建卡片时添加', travTd: '✈ TDAC 已就绪 · 创建卡片时提交', travOk: '✈ 你是已验证的旅行者 · 点赞算 ×2', travPend: '✈ TDAC 已提交 · 24 小时内检查',
  hiTick: '使用我的自拍确认我是真人',
};
const HI: D = {
  sentH: '{0} को हाय भेज दिया 👋',
  prize: 'हर हफ़्ते ฿1,200 तक जीतें · मुफ़्त', trust: 'हम आपकी ओर से कभी पोस्ट नहीं करते · 18+ · 1 मिनट', joinBar: 'मुफ़्त जुड़ें · हर हफ़्ते ฿1,200 तक जीतें',
  signinH: 'Kring से मुफ़्त जुड़ें', signinS: 'घूमना शेयर करें, नए दोस्त बनाएँ · हर हफ़्ते ฿1,200 तक जीतें', web: 'सीधे ब्राउज़र में चलता है, ऐप डाउनलोड की ज़रूरत नहीं', cardPrize: 'आपका कार्ड आपका पास है · हर हफ़्ते ฿1,200 तक जीतें',
  create: 'मेरा कार्ड बनाएँ', createHi: 'कार्ड बनाएँ और हाय कहें', visiting: 'बैंकॉक घूमने आए? लाइक ×2', hostH: '{0} से मिलिए, इस हफ़्ते के होस्ट', hostBy: 'इस हफ़्ते के होस्ट',
  inapp: 'Chrome या Safari में LINE 1 टैप में खुलता है', inappBtn: 'ब्राउज़र में खोलें', google: 'Google', email: 'ईमेल', look: 'पहले Reels देखें',
  hiH: '{0} को हाय कहें', hiP: 'बस 10 सेकंड की सेल्फ़ी, फिर आपका हाय चला जाएगा। Kring पर हर कोई असली चेहरा है।', hiGo: 'सेल्फ़ी लें और हाय कहें', hiGoV: 'हाय भेजें', hiLater: 'बाद में', hiYour: 'आपका हाय',
  sent: '{0} को हाय भेज दिया · अक्सर कुछ घंटों में जवाब आता है', queued: 'चेक पूरा होते ही {0} को आपका हाय चला जाएगा', bar: '{0} को हाय कहें · हर हफ़्ते ฿1,200 तक जीतें',
  travProof: '✈ बोर्डिंग पास तैयार · कार्ड बनाते ही जुड़ जाएगा', travTd: '✈ TDAC तैयार · कार्ड बनाते ही भेजा जाएगा', travOk: '✈ आप सत्यापित ट्रैवलर हैं · लाइक ×2', travPend: '✈ TDAC भेज दिया · 24 घंटे में जाँच',
  hiTick: 'मेरी सेल्फ़ी से पुष्टि करें कि मैं असली हूँ',
};
const JA: D = {
  sentH: '{0} にあいさつしました 👋',
  prize: '毎週最大 ฿1,200 が当たる · 無料', trust: 'あなたの代わりに投稿することはありません · 18+ · 1分', joinBar: '無料で参加 · 毎週最大 ฿1,200',
  signinH: 'Kring に無料で参加', signinS: '旅をシェアして新しい友だちを · 毎週最大 ฿1,200', web: 'ブラウザでそのまま使える、アプリのダウンロード不要', cardPrize: 'カードはあなたのパス · 毎週最大 ฿1,200',
  create: 'カードを作る', createHi: 'カードを作ってあいさつ', visiting: 'バンコク旅行中？いいね ×2', hostH: '今週のホスト、{0} です', hostBy: '今週のホスト',
  inapp: 'Chrome か Safari なら LINE が1タップで開きます', inappBtn: 'ブラウザで開く', google: 'Google', email: 'メール', look: '先にリールを見る',
  hiH: '{0} にあいさつ', hiP: '10秒のセルフィーで、すぐにあいさつが届きます。Kring にいるのはみんな本人です。', hiGo: 'セルフィーを撮ってあいさつ', hiGoV: 'あいさつを送る', hiLater: 'あとで', hiYour: 'あなたのあいさつ',
  sent: '{0} にあいさつしました · たいてい数時間以内に返信があります', queued: 'チェックが終わり次第、{0} へのあいさつを送ります', bar: '{0} にあいさつ · 毎週最大 ฿1,200',
  travProof: '✈ 搭乗券の準備OK · カード作成時に追加', travTd: '✈ TDAC の準備OK · カード作成時に送信', travOk: '✈ 確認済みの旅行者 · いいね ×2', travPend: '✈ TDAC を送信 · 24時間以内に確認',
  hiTick: '本人確認にセルフィーを使うことに同意します',
};
const KO: D = {
  sentH: '{0}님에게 인사했어요 👋',
  prize: '매주 최대 ฿1,200 · 무료', trust: '대신 게시하는 일은 절대 없어요 · 18+ · 1분', joinBar: '무료 가입 · 매주 최대 ฿1,200',
  signinH: 'Kring 무료 가입', signinS: '여행을 공유하고 새 친구 만들기 · 매주 최대 ฿1,200', web: '브라우저에서 바로 써요, 앱 다운로드 필요 없어요', cardPrize: '카드가 곧 패스예요 · 매주 최대 ฿1,200',
  create: '내 카드 만들기', createHi: '카드 만들고 인사하기', visiting: '방콕 여행 중? 좋아요 ×2', hostH: '이번 주 호스트 {0}님', hostBy: '이번 주 호스트',
  inapp: 'Chrome이나 Safari에서는 LINE이 한 번에 열려요', inappBtn: '브라우저에서 열기', google: 'Google', email: '이메일', look: '릴스 먼저 보기',
  hiH: '{0}님에게 인사하기', hiP: '10초 셀카 한 번이면 인사가 바로 전송돼요. Kring의 모두는 진짜 얼굴이에요.', hiGo: '셀카 찍고 인사하기', hiGoV: '인사 보내기', hiLater: '나중에', hiYour: '내 인사',
  sent: '{0}님에게 인사했어요 · 보통 몇 시간 안에 답장해요', queued: '확인이 끝나면 {0}님에게 인사가 바로 전송돼요', bar: '{0}님에게 인사하기 · 매주 최대 ฿1,200',
  travProof: '✈ 탑승권 준비 완료 · 카드를 만들면 추가돼요', travTd: '✈ TDAC 준비 완료 · 카드를 만들면 보내져요', travOk: '✈ 인증된 여행자 · 좋아요 ×2', travPend: '✈ TDAC 전송 · 24시간 안에 확인',
  hiTick: '내 셀카로 실제 사람임을 확인하는 데 동의해요',
};
const ALL: Record<string, D> = { en: EN, th: TH, zh: ZH, hi: HI, ja: JA, ko: KO };
export const onbV2 = (lang: string): D => d2Map(ALL[lang] || EN, d2JoinOn());   // 15 Dec: daily wording on a first visit too
export const ONB_V2 = ALL;
export const f1 = (s: string, a: string) => s.replace('{0}', a);

// ───────── first run: from the new card until the first hello is sent (this phone) ─────────
const FR = 'kr8_first_run', HQ = 'kr8_hello_q';
export function markFirstRun(): void { try { localStorage.setItem(FR, String(Date.now())); } catch { /* private */ } }
/** true from a new card until the first hello went out (at most 3 days, so a member who never says hi gets the normal app back) */
export function firstRunOn(now = Date.now()): boolean { try { const t = Number(localStorage.getItem(FR) || 0); return t > 0 && now - t < 3 * 864e5; } catch { return false; } }
export function endFirstRun(): void { try { localStorage.removeItem(FR); } catch { /* private */ } }
export type QueuedHello = { id: string; name: string; photo: string | null; body: string; t: number };
export function queueHello(h: Omit<QueuedHello, 't'>): void { try { localStorage.setItem(HQ, JSON.stringify({ ...h, t: Date.now() })); } catch { /* private */ } }
export function peekHello(now = Date.now()): QueuedHello | null {
  try { const h = JSON.parse(localStorage.getItem(HQ) || 'null') as QueuedHello | null; if (!h || !h.id || now - h.t > 7 * 864e5) { localStorage.removeItem(HQ); return null; } return h; } catch { return null; }
}
export function dropHello(): void { try { localStorage.removeItem(HQ); } catch { /* private */ } }
/** The server face check's consent (V5VerifyAws FACE_AWS_CONSENT_VERSION): agreed here with the same text, so the check opens on the camera. */
export const FACE_AWS_CONSENT = 'face-2026-12-04a';
/** The on-phone face check's consent (v5Face FACE_CONSENT_VERSION), used when face_aws_on is off. */
export const FACE_PHONE_CONSENT = 'face-2026-12-04';
export function saveFaceConsent(aws = true): void { try { if (aws) localStorage.setItem('kr8_face_aws_consent', FACE_AWS_CONSENT); else localStorage.setItem('kr8_face_consent', FACE_PHONE_CONSENT); } catch { /* private */ } }

type Tx = (en: string) => string;
/** "Say hi to <name>": who, the hello that will be sent, the face-check consent (same words as the check itself), one button. */
export function FirstHelloSheet(p: { lang: string; L: Tx; name: string; photo: string | null; body: string; verified: boolean; busy?: boolean; onGo: () => void; onLater: () => void;
  /** reveal (4 Dec): the hello is editable (the member writes or keeps it, then sends it themselves) */ onBody?: (s: string) => void;
  /** which face check opens next (server = AWS text, else the on-phone text): the consent words are exactly that check's own */ aws?: boolean;
  /** onboarding v2 C (5 Dec): the hello to the member's own inviter. No steps line, no face words, no tick: "Send" / "Later" */ v2?: boolean }) {
  useBackLayerOver(true, p.onLater);
  const t = onbV2(p.lang);
  if (p.v2) return <FirstHelloV2 {...p} />;
  return (
    <div className="fh-scrim" id="firstHello" role="dialog" aria-modal="true" aria-labelledby="fhH" lang={p.lang} onClick={p.onLater}>
      <div className="fh" onClick={(e) => e.stopPropagation()}>
        <i className="fh-grab" aria-hidden="true" />
        {/* 5 Dec (Thai onboarding test): no steps bar here; it marked "Face" done before the face check */}
        <div className="fh-who">
          {p.photo ? <img src={p.photo} alt="" /> : <span className="fh-ph" aria-hidden="true">{[...p.name][0] || '•'}</span>}
          {p.onBody
            ? <label className="fh-bubble fh-edit" id="fhHello"><small>{t.hiYour}</small>
                <textarea id="fhHelloEdit" value={p.body} maxLength={300} rows={3} onChange={(e) => p.onBody?.(e.target.value)} /></label>
            : <div className="fh-bubble" id="fhHello"><small>{t.hiYour}</small>{p.body}</div>}
        </div>
        <h2 id="fhH">{f1(t.hiH, p.name)}</h2>
        <FunLine id="fhFun" tone="gold" text={funTx(p.lang).hi(p.name)} />
        {p.verified ? null : <p className="fh-p">{t.hiP}</p>}
        {p.verified ? null : (
          <>
            <details className="fh-consent" id="fhConsent">
              <summary>{p.L('Your face data')}</summary>
              {p.aws !== false ? (
              <ul>
                <li>{p.L('Your face is sensitive personal data under Thailand’s PDPA. We use it only to confirm you are a real person and that your profile photo is you.')}</li>
                <li>{p.L('Your phone takes 3 quick photos. They go securely to our face-check service (Amazon Web Services, Australia), which compares them with your card photo and with other members’ faces, to keep Kring one person, one account.')}</li>
                <li><b>{p.L('We keep one photo for our team to check and delete it about 30 days later. Your face code stays with Amazon until you delete your face data or your account.')}</b></li>
                <li>{p.L('Questions or deletion: ops@kringapp.com')}</li>
              </ul>) : (
              <ul>
                <li>{p.L('Your face is sensitive personal data under Thailand’s PDPA. We use it only to confirm you are a real person and that your profile photo is you.')}</li>
                <li>{p.L('The check runs on your phone and the result comes right away. To keep Kring one person, one account, we keep a face code made from your selfie and from your card photo (numbers, not a photo) and compare it with other members’ face codes. Only the Kring team can see it.')}</li>
                <li>{p.L('We delete the face code with your account. If you received a prize, we keep it for one year so the same prize can’t be claimed twice.')}</li>
                <li><b>{p.L('Usually your face photo stays on your phone and Kring keeps only a face code (numbers). If the check is unsure, or your phone can’t run it, one selfie goes to our team to look at, and we delete it about 30 days after the review.')}</b></li>
                <li>{p.L('Questions or deletion: ops@kringapp.com')}</li>
              </ul>)}
            </details>
          </>
        )}
        <FhGo t={t} lang={p.lang === 'th' ? 'th' : 'en'} verified={p.verified} busy={p.busy} L={p.L} onGo={p.onGo} aws={p.aws !== false} />
        <button type="button" className="fh-later" id="fhLater" onClick={p.onLater}>{t.hiLater}</button>
        <p className="fh-prize">{t.prize}</p>
      </div>
    </div>
  );
}
function FhGo(p: { t: D; lang: string; verified: boolean; busy?: boolean; L: Tx; onGo: () => void; aws: boolean }) {
  const [agree, setAgree] = useState(false);
  if (p.verified) return <button type="button" className="fh-go" id="fhGo" disabled={p.busy} onClick={p.onGo}>{p.t.hiGoV}</button>;
  return (
    <>
      <label className="fh-agree"><input type="checkbox" id="fhAgree" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><RulesPolicyText lang={p.lang} /></label>
      <button type="button" className="fh-go" id="fhGo" disabled={!agree || p.busy} onClick={() => { saveFaceConsent(p.aws); p.onGo(); }}>{p.t.hiGo}</button>
    </>
  );
}

/** First-run bar where the steps strip sits: one line back to the hello if "Later" was tapped. */
export function FirstHelloBar(p: { lang: string; name: string; photo: string | null; onOpen: () => void }) {
  const t = onbV2(p.lang);
  return (
    <button type="button" className="fh-bar" id="fhBar" lang={p.lang} onClick={p.onOpen}>
      {p.photo ? <img src={p.photo} alt="" /> : <span className="fh-ph sm" aria-hidden="true">{[...p.name][0] || '•'}</span>}
      <span>{f1(t.bar, p.name)}</span>
    </button>
  );
}

/** onboarding v2 C: "Say hi to Jaaaa, who invited you", pre-filled "Hi Jaaaa! Ploy is here 👋" (editable), Send / Later. */
export const HELLO_V2 = {
  en: { inH: 'You’re in! 🎉 Win up to ฿1,200 a week + ฿60 a day', h: (n: string) => `Say hi to ${n}, who invited you`, body: (n: string, me: string) => `Hi ${n}! ${me ? `${me} is` : 'I’m'} here 👋`, go: 'Send', later: 'Later' },
  th: { inH: 'เข้ามาแล้ว! 🎉 รับสูงสุด ฿1,200 ต่อสัปดาห์ + ฿60 ต่อวัน', h: (n: string) => `ทักทาย ${n} คนที่ชวนคุณมา`, body: (n: string, me: string) => `ฮัลโหล ${n}! ${me || 'เรา'}มาแล้วน้า 👋`, go: 'ส่งเลย', later: 'ไว้ทีหลัง' },
};
export const helloV2 = (lang: string) => (lang === 'th' ? d2Map(HELLO_V2.th, d2JoinOn()) : tx(d2Map(HELLO_V2.en, d2JoinOn())));   // 15 Dec: inH said ฿1,200 a week
function FirstHelloV2(p: Parameters<typeof FirstHelloSheet>[0]) {
  const x = helloV2(p.lang);
  return (
    <div className="fh-scrim" id="firstHello" data-v2="1" role="dialog" aria-modal="true" aria-labelledby="fhH" lang={p.lang} onClick={p.onLater}>
      <div className="fh fh-v2" onClick={(e) => e.stopPropagation()}>
        <i className="fh-grab" aria-hidden="true" />
        <p className="fh-in" id="fhIn">{x.inH}</p>
        <div className="fh-who">
          {p.photo ? <img src={p.photo} alt="" /> : <span className="fh-ph" aria-hidden="true">{[...p.name][0] || '•'}</span>}
          <label className="fh-bubble fh-edit" id="fhHello">
            <textarea id="fhHelloEdit" value={p.body} maxLength={280} rows={2} onChange={(e) => p.onBody?.(e.target.value)} aria-label={x.h(p.name)} />
          </label>
        </div>
        <h2 id="fhH">{x.h(p.name)}</h2>
        <button type="button" className="fh-go" id="fhGo" disabled={p.busy || !p.body.trim()} onClick={p.onGo}>{x.go}</button>
        <button type="button" className="fh-later" id="fhLater" onClick={p.onLater}>{x.later}</button>
      </div>
    </div>
  );
}
