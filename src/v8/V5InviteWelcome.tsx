/**
 * Invite welcome (27 Nov 2026, founder "go as per your recommendation", variant 2 then 3).
 * A signed-out visitor who arrived on a member's invite link (?ref=k00114, ?ref=pich) sees, once per invite, a full invitation card:
 * the inviter's face and first name, one promise, one green "Accept the invitation with LINE" button and a soft "Watch Reels first".
 * After "Watch Reels first" (or ✕) a quiet bar with the same LINE button stays at the bottom while they browse. Nothing else changes.
 * Logged as kr8_log_client 'invite_welcome' (shown / bar / line / google / look). One language at a time.
 */
import { useEffect, useRef } from 'react';
import { refAlias } from './refAlias';
import './inviteWelcome.css';
import { useJoinGo } from './JoinPrompt';
import { v5LogClient } from './v5Live';
import { onbV2 } from './onbV2';
import { inAppOf } from './escape';
import { TotTeaser, type TotPublic } from './tot2';

export type Inviter = { name: string; photo: string | null; /** m270: friends who joined through this link (face-verified, first name + photo) */ friends?: { name: string; photo: string | null }[]; friendsN?: number };
/** 12 C: "Meaw, Ari and 2 more friends joined through Nut"; 1 friend: "Meaw joined through Nut"; none: '' (the card shows just the inviter) */
export function joinedLine(lang: 'th' | 'en', inv: Inviter): string {
  const fr = (inv.friends || []).map((f) => inviterShort(f.name)).filter(Boolean).slice(0, 2);
  if (!fr.length) return '';
  const n = Math.max(inv.friendsN || 0, fr.length), more = n - fr.length, who = inviterShort(inv.name);
  if (lang === 'th') return `${fr.join(', ')}${more > 0 ? ` และเพื่อนอีก ${more} คน` : ''} สมัครผ่าน ${who} แล้ว`;
  return `${fr.join(fr.length === 2 && more <= 0 ? ' and ' : ', ')}${more > 0 ? ` and ${more} more ${more === 1 ? 'friend' : 'friends'}` : ''} joined through ${who}.`;
}
type Tx = { k: (n: string) => string; h: string; s: string; ok: string; line: string; google: string; look: string; fine: string; bar: string; close: string; pill: (n: string) => string };
const TX: Record<string, Tx> = {
  en: { k: (n) => `An invitation from ${n}`, h: 'Come be friends on Kring!', s: 'The app for new friends in Bangkok. Watch Reels from real Bangkok people and say hi to people who like the same spots.',
    ok: 'Everyone is face-verified', line: 'Accept the invitation with LINE', google: 'Continue with Google', look: 'Watch Reels first', fine: 'Free · 18+ · takes 1 minute',
    bar: 'Join with LINE · free', close: 'Close', pill: (n) => `${n} invited you` },
  th: { k: (n) => `คำเชิญจาก ${n}`, h: 'มาเป็นเพื่อนกันในกริ๊ง!', s: 'แอปหาเพื่อนใหม่ในกรุงเทพฯ ดูรีลจากคนกรุงเทพฯ ตัวจริง แล้วทักทายคนที่ชอบที่เดียวกัน',
    ok: 'ทุกคนยืนยันใบหน้าแล้ว', line: 'รับคำเชิญด้วย LINE', google: 'ดำเนินการต่อด้วย Google', look: 'ดูรีลก่อน', fine: 'ฟรี · 18+ · ใช้เวลา 1 นาที',
    bar: 'เข้าร่วมด้วย LINE · ฟรี', close: 'ปิด', pill: (n) => `${n} ชวนคุณมา` },
  zh: { k: (n) => `来自 ${n} 的邀请`, h: '来 Kring 做朋友吧！', s: '在曼谷结识新朋友的应用。看真实曼谷人的短视频，和喜欢同样地方的人打招呼。',
    ok: '每位成员都已人脸验证', line: '用 LINE 接受邀请', google: '通过 Google 继续', look: '先看看短视频', fine: '免费 · 18+ · 只需 1 分钟',
    bar: '用 LINE 加入 · 免费', close: '关闭', pill: (n) => `${n} 邀请了你` },
  hi: { k: (n) => `${n} का न्योता`, h: 'Kring पर दोस्त बनिए!', s: 'बैंकॉक में नए दोस्तों का ऐप। असली बैंकॉक वालों की Reels देखिए और उन्हीं जगहों को पसंद करने वालों को हाय कहिए।',
    ok: 'हर सदस्य का चेहरा सत्यापित है', line: 'LINE से न्योता स्वीकार करें', google: 'Google से जारी रखें', look: 'पहले Reels देखें', fine: 'मुफ़्त · 18+ · 1 मिनट',
    bar: 'LINE से जुड़ें · मुफ़्त', close: 'बंद करें', pill: (n) => `${n} ने आपको बुलाया` },
  ja: { k: (n) => `${n} からの招待`, h: 'Kring で友だちになろう！', s: 'バンコクで新しい友だちをつくるアプリ。地元の人のリールを見て、同じ場所が好きな人にあいさつしよう。',
    ok: '全員が顔認証済み', line: 'LINE で招待を受ける', google: 'Google で続ける', look: '先にリールを見る', fine: '無料 · 18+ · 1分で完了',
    bar: 'LINE で参加 · 無料', close: '閉じる', pill: (n) => `${n} から招待されました` },
  ko: { k: (n) => `${n}님의 초대`, h: 'Kring에서 친구가 되어요!', s: '방콕에서 새 친구를 만나는 앱. 진짜 방콕 사람들의 릴스를 보고, 같은 곳을 좋아하는 사람에게 인사해 보세요.',
    ok: '모든 멤버가 얼굴 인증을 마쳤어요', line: 'LINE으로 초대 수락하기', google: 'Google로 계속하기', look: '릴스 먼저 보기', fine: '무료 · 18+ · 1분이면 끝',
    bar: 'LINE으로 가입 · 무료', close: '닫기', pill: (n) => `${n}님이 초대했어요` },
};
export const inviteTx = (lang: string): Tx => TX[lang] || TX.en;
/** "Pichy Review💗" → "Pichy": first word, no emoji, at most 18 characters. */
export function inviterShort(name: string): string {
  const t = String(name || '').replace(/\p{Extended_Pictographic}|️|‍/gu, '').replace(/[^\p{L}\p{N}\p{M} .'-]/gu, '').trim().split(/\s+/)[0] || '';
  return [...t].slice(0, 18).join('');
}
const PRIZE: Record<'th' | 'en', string> = { en: 'Win up to ฿1,600 every week · free', th: 'ลุ้นรางวัลสูงสุด ฿1,600 ทุกสัปดาห์ · ฟรี' };
const SEEN = (code: string) => `kr8_iw_seen:${code}`;
export function inviteSeen(code: string): boolean { try { return localStorage.getItem(SEEN(code)) === '1'; } catch { return false; } }
export function markInviteSeen(code: string): void { try { localStorage.setItem(SEEN(code), '1'); } catch { /* ignore */ } }
/** Arrived on an invite link this visit: ?ref= in the address at boot (read once, before the app tidies the address). */
export function cameFromInvite(search = typeof location === 'undefined' ? '' : location.search): string {
  try { const r = refAlias(new URLSearchParams(search).get('ref') || '').trim().toLowerCase(); return /^(k[0-9]{5,7}|[a-z]{2,12}[0-9]{0,4})$/.test(r) ? r : ''; } catch { return ''; }
}

function Face(p: { inviter: Inviter; cls: string }) {
  return p.inviter.photo
    ? <img className={p.cls} src={p.inviter.photo} alt="" />
    : <span className={`${p.cls} iw-ph`} aria-hidden="true">{[...p.inviter.name][0] || '•'}</span>;
}

/** host: a visitor with no ?ref= was given a host of the week (or the poster of the Reel they opened): their Reel plays muted behind the card. */
export type HostBg = { video: string | null; poster: string | null };
function LineLogo() {
  return (
    <svg className="iw2-lg" viewBox="0 0 40 40" width="26" height="26" aria-hidden="true" focusable="false">
      <path fill="#fff" d="M20 3C10.1 3 2 9.6 2 17.7c0 7.2 6.4 13.3 15 14.4.6.1 1.4.4 1.6.9.2.5.1 1.2.1 1.7l-.3 1.6c-.1.5-.4 1.8 1.6 1 2-.8 10.7-6.3 14.6-10.8 2.7-2.9 4-5.900 4-8.8C38 9.6 29.900 3 20 3z" />
      <g fill="#06C755"><path d="M10.5 13.2h1.7v7.1h3.6v1.5h-5.3zM17.3 13.200H19v8.6h-1.7zM20.5 13.2h1.6l3.200 4.500v-4.500H27v8.6h-1.600l-3.200-4.500v4.500h-1.700zM28.500 13.200h5v1.500h-3.300v1.400h3.300v1.500h-3.300v1.400h3.300v1.500h-5z" /></g>
    </svg>
  )
}

export function InviteWelcome(p: { lang: string; inviter: Inviter; faces: string[]; onLook: () => void; onFallback: () => void; onEmail?: () => void; host?: HostBg | null; meet?: { photo: string; online: boolean }[];
  /** onboarding v2: a visitor without an invite link sees this week's host, said honestly (no "invited you") */ isHost?: boolean;
  /** onboarding v2: "Visiting Bangkok?" opens the traveller check before sign-in (not in Thai mode) */ onTravel?: () => void;
  /** onboarding v2 (fix 1): inside Facebook / Instagram / TikTok browsers, offer the phone's real browser (LINE opens in 1 tap there) */ onEscape?: () => void;
  /** This or That v2: organic visitors vote first (the twin hook), then join */ tot?: TotPublic | null; onTotPick?: (k: 'a' | 'b') => void }) {
  const tx = inviteTx(p.lang);
  const ob = onbV2(p.lang);
  const ia = typeof navigator === 'undefined' ? null : inAppOf(navigator.userAgent);
  const name = inviterShort(p.inviter.name);
  const { busy, go, lineOn, goog } = useJoinGo('invite_welcome', 'card', p.onFallback);
  const logged = useRef(false);
  useEffect(() => { if (!logged.current) { logged.current = true; v5LogClient('invite_welcome', 'shown', 'card'); } }, []);
  const look = () => { v5LogClient('invite_welcome', 'look', 'card'); p.onLook(); };
  // 30 Nov (founder sheet 12 C): full-screen Bangkok skyline, the inviter's face, "Join <name> on Kring", one green LINE button, the credit line
  const lk = p.lang === 'th' ? 'th' : p.lang === 'en' ? 'en' : null;
  const V3 = { en: { h: (n: string) => `${n} invited you to Kring`, s: 'Make new friends · chat in Thai or English', line: 'Join & say hi · free', look: 'Watch Reels first' },
               th: { h: (n: string) => `${n} ชวนคุณมาเล่นกริ๊ง!`, s: 'เจอเพื่อนใหม่ · แชทไทยหรืออังกฤษก็ได้ แปลให้อัตโนมัติ', line: 'เข้าร่วมแล้วทักทายเลย · ฟรี', look: 'ดูรีลก่อน' } };
  const v = lk ? V3[lk] : null;
  const when = new Date().toLocaleDateString(p.lang === 'th' ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short' });
  const fr = (p.inviter.friends || []).filter((f) => f.photo).slice(0, 4);
  const nJoined = Math.max(p.inviter.friendsN || 0, fr.length);
  const T2 = { en: { by: `Invited by ${name} · ${when}`, joined: `+${nJoined} joined` }, th: { by: `ชวนโดย ${name} · ${when}`, joined: `+${nJoined} คนเข้าร่วมแล้ว` } };
  const t2 = lk ? T2[lk] : { by: `${tx.k(name)} · ${when}`, joined: `+${nJoined}` };
  return (
    <div className={`iw iw2 iw3${p.tot && p.onTotPick ? ' iw-tot' : ''}`} id="inviteWelcome" role="dialog" aria-modal="true" aria-labelledby="iwH" lang={p.lang}
      onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <p className="iw2-logo" aria-hidden="true">{p.lang === 'th' ? 'กริ๊ง!' : 'กริ๊ง! Kring'}</p>
      <div className="iw2-body">
        <div className="iw3-card">
          <svg className="iw3-rings" viewBox="0 0 300 380" aria-hidden="true"><defs><linearGradient id="iw3g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3C6EFF" /><stop offset="1" stopColor="#FFD27A" /></linearGradient></defs>
            <circle cx="104" cy="96" r="84" fill="none" stroke="url(#iw3g)" strokeWidth="2.5" opacity=".75" /><circle cx="204" cy="290" r="84" fill="none" stroke="url(#iw3g)" strokeWidth="2.5" opacity=".75" /></svg>
          {p.inviter.photo ? <img className="iw3-photo" src={p.inviter.photo} alt="" /> : <span className="iw3-photo iw3-ph" aria-hidden="true">{[...name][0] || '•'}</span>}
          <span className="iw3-stub" id="iwStub">{p.isHost ? ob.hostBy : t2.by}</span>
          {fr.length ? <span className="iw3-fr" id="iwJoined"><span className="iw3-faces">{fr.map((f, i) => <img key={i} src={f.photo as string} alt="" />)}</span><b>{t2.joined}</b></span> : null}
        </div>
        <h2 className="iw3-h" id="iwH">{p.isHost ? ob.hostH.replace('{0}', name) : v ? v.h(name) : tx.k(name)}</h2>
        <p className="iw3-s" id="iwSub">{v ? v.s : tx.s}</p>
        {p.tot && p.onTotPick ? <TotTeaser lang={p.lang} d={p.tot} compact onPick={p.onTotPick} /> : p.meet && p.meet.length >= 3 ? (
          <div className="iw3-meet" id="iwMeet">
            <span className="iw3-mf">{p.meet.slice(0, 5).map((m, i) => (
              <button key={i} type="button" className="iw3-m" aria-label={p.lang === 'th' ? 'เข้าร่วม' : 'Join'} onClick={() => (lineOn ? void go('line') : p.onFallback())}>
                <img src={m.photo} alt="" />{m.online ? <i className="iw3-on" /> : null}
              </button>))}</span>
            <span className="iw3-mt">{p.lang === 'th' ? 'ทักทายเพื่อนใหม่ในกรุงเทพฯ' : 'Say hi to new people in Bangkok'}</span>
          </div>
        ) : null}
        <p className="iw3-prize" id="iwPrize">{lk ? PRIZE[lk] : ob.prize}</p>
        {lineOn ? (
          <button type="button" className="iw2-line" id="iwLine" disabled={busy} onClick={() => void go('line')}><LineLogo />{v ? v.line : tx.line}</button>
        ) : (
          <button type="button" className="iw2-line" id="iwMore" disabled={busy} onClick={p.onFallback}><LineLogo />{v ? v.line : tx.line}</button>
        )}
        <p className="ob-trust" id="iwTrust">{ob.trust}</p>
        {ia && ia !== 'line' && p.onEscape ? (
          <div className="ob-inapp" id="iwInApp"><span>{ob.inapp}</span><button type="button" id="iwEscape" onClick={p.onEscape}>{ob.inappBtn}</button></div>
        ) : null}
        {/* onboarding v2 (fix 3): Google / Email are real 44 px buttons; "Watch Reels first" a 44 px text button */}
        <div className={`ob-alt${goog && p.onEmail ? '' : ' one'}`}>
          {goog ? <button type="button" id="iwGoogle" disabled={busy} onClick={() => void go('google')}>{ob.google}</button> : null}
          {p.onEmail ? <button type="button" id="iwEmail" onClick={() => { v5LogClient('invite_welcome', 'email', 'card'); p.onEmail?.(); }}>{ob.email}</button> : null}
        </div>
        {p.onTravel && p.lang !== 'th' ? <button type="button" className="ob-trav" id="iwTravel" onClick={() => { v5LogClient('invite_welcome', 'traveller', 'card'); p.onTravel?.(); }}><span aria-hidden="true">✈</span>{ob.visiting}</button> : null}
        <button type="button" className="ob-look" id="iwLook" onClick={look}>{ob.look}</button>
      </div>
    </div>
  );
}

/** The quiet bar after "Watch Reels first": the inviter's face + one LINE button, at the bottom, while browsing. */
export function InviteBar(p: { lang: string; inviter: Inviter; onFallback: () => void }) {
  const tx = inviteTx(p.lang);
  const name = inviterShort(p.inviter.name);
  const { busy, go, lineOn } = useJoinGo('invite_welcome', 'bar', p.onFallback);
  const logged = useRef(false);
  useEffect(() => { if (!logged.current) { logged.current = true; v5LogClient('invite_welcome', 'bar', 'shown'); } }, []);
  return (
    <div className="iwb" id="inviteBar" lang={p.lang} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" className="iw-line" id="iwbLine" disabled={busy} onClick={() => (lineOn ? void go('line') : p.onFallback())}>
        <Face inviter={p.inviter} cls="iwb-face" />{onbV2(p.lang).joinBar}
      </button>
      <p className="iwb-s">{tx.pill(name)} · {tx.ok}</p>
    </div>
  );
}
