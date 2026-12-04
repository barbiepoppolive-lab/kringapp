/**
 * Invite welcome (27 Nov 2026, founder "go as per your recommendation", variant 2 then 3).
 * A signed-out visitor who arrived on a member's invite link (?ref=k00114, ?ref=pich) sees, once per invite, a full invitation card:
 * the inviter's face and first name, one promise, one green "Accept the invitation with LINE" button and a soft "Watch Reels first".
 * After "Watch Reels first" (or ✕) a quiet bar with the same LINE button stays at the bottom while they browse. Nothing else changes.
 * Logged as kr8_log_client 'invite_welcome' (shown / bar / line / google / look). One language at a time.
 */
import { useEffect, useRef, useState } from 'react';
import { refAlias } from './refAlias';
import './inviteWelcome.css';
import { useJoinGo } from './JoinPrompt';
import { v5LogClient } from './v5Live';
import { onbV2 } from './onbV2';
import { inAppOf } from './escape';
import { placeImg, totClink, totLab, totReduced, totTx, type TotPublic } from './tot2';
import { shellDone, takeShellTap } from './landingShell';
import { inAppTx } from './onbJoin';
import { onbOn } from './onbFlags';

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
  /** This or That v2: organic visitors vote first (the twin hook), then join */ tot?: TotPublic | null; onTotPick?: (k: 'a' | 'b') => void;
  /** reveal (4 Dec): the side picked in the twin sheet (it can be changed there), so the card here follows */ totPicked?: 'a' | 'b' | null;
  /** funnel revamp (4 Dec): this week's public Reel posters from Bangkok members (the feed behind the card), the social-proof strip */ peek?: string[];
  /** 4 Dec (visual audit bug 22): the faces are still on their way: their row keeps its place (no jump when they arrive) */ meetLoading?: boolean }) {
  const tx = inviteTx(p.lang);
  const ob = onbV2(p.lang);
  const ia = typeof navigator === 'undefined' ? null : inAppOf(navigator.userAgent);
  const name = inviterShort(p.inviter.name);
  const { busy, go, lineOn, goog, out, safari, via } = useJoinGo('invite_welcome', 'card', p.onFallback);
  const it = inAppTx(p.lang);
  /** onboarding v2 C: a visitor without an invite link never gets a stranger's face or name at the top */
  const noHostFace = !!p.isHost && onbOn('reveal');
  const logged = useRef(false);
  useEffect(() => { if (!logged.current) { logged.current = true; v5LogClient('invite_welcome', 'shown', 'card'); } }, []);
  const look = () => { v5LogClient('invite_welcome', 'look', 'card'); p.onLook(); };
  // 4 Dec (audit bug 2): the plain-HTML landing from index.html hands over to this one; a tap made there is done here
  useEffect(() => {
    const t = takeShellTap();
    shellDone();
    if (!t) return;
    v5LogClient('invite_welcome', 'shell_tap', t);
    if (t === 'peek') setPeekOpen(true);
    else if (t === 'email') p.onEmail?.();
    else if (t === 'google' && goog) void go('google');
    else if (lineOn) void go('line'); else p.onFallback();
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  // 30 Nov (founder sheet 12 C): full-screen Bangkok skyline, the inviter's face, "Join <name> on Kring", one green LINE button, the credit line
  const lk = p.lang === 'th' ? 'th' : p.lang === 'en' ? 'en' : null;
  const V3 = { en: { line: 'Join & say hi · free' }, th: { line: 'เข้าร่วมแล้วทักทายเลย · ฟรี' } };
  const v = lk ? V3[lk] : null;
  const fr = (p.inviter.friends || []).filter((f) => f.photo).slice(0, 4);
  const [peekOpen, setPeekOpen] = useState(false);
  const join = () => (lineOn ? void go('line') : p.onFallback());
  // funnel revamp (4 Dec, founder: "subtly pitch the app"): skyline backdrop, the inviter small, real members' Reels, one live This or That, one LINE button
  const N = NEW[lk || 'en'];
  const strip = p.meet && p.meet.length >= 3 ? p.meet.map((m) => m.photo) : (p.peek || []);
  const pics = strip.filter(Boolean).slice(0, 5);
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/app/';
  const t2 = totTx(p.lang);
  // reveal (founder 4 Dec 20:15): the picked card grows with a soft clink and one blue/pink ring pulse, the other fades, then the sheet
  const [tp, setTp] = useState<'a' | 'b' | null>(null);
  const tpAt = useRef(0);
  useEffect(() => { if (p.totPicked) setTp(p.totPicked); }, [p.totPicked]);
  const pickTot = (k: 'a' | 'b') => {
    if (Date.now() - tpAt.current < 700) return;   // one pick per beat (no double sheet)
    tpAt.current = Date.now();
    v5LogClient('invite_welcome', 'tot', k);
    setTp(k);
    if (totReduced()) { p.onTotPick?.(k); return; }
    totClink();
    window.setTimeout(() => p.onTotPick?.(k), 420);
  };
  return (
    <div className={`iw iw4${p.isHost ? ' iw4-host' : ''}`} id="inviteWelcome" role="dialog" aria-modal="true" aria-labelledby="iwH" lang={p.lang}
      onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      {/* 4 Dec (audit bug 1): a tiny blurred skyline sits under the photo (never a black hero); imgRetry tries the photo again */}
      <span className="iw4-sky" aria-hidden="true" data-bg-src={`${base}media/board/skyline.jpg`} style={{ backgroundImage: `url('${base}media/board/skyline.jpg'), var(--kr-sky-ph)` }} />
      <div className="iw4-top">
        <p className="iw4-logo" aria-hidden="true">{p.lang === 'th' ? 'กริ๊ง!' : 'กริ๊ง! Kring'}</p>
        {noHostFace ? null : <div className="iw4-by" id="iwStub">
          {p.inviter.photo ? <img className="iw4-av" src={p.inviter.photo} alt="" /> : <span className="iw4-av iw4-ph" aria-hidden="true">{[...name][0] || '•'}</span>}
          <span className="iw4-byt"><b>{p.isHost ? ob.hostBy : N.by(name)}</b>
            {fr.length ? <span className="iw4-fr" id="iwJoined"><span className="iw4-ff">{fr.slice(0, 2).map((f, i) => <img key={i} src={f.photo as string} alt="" />)}</span></span> : null}
          </span>
        </div>}
      </div>
      <div className="iw4-body">
        <h2 className="iw4-h" id="iwH">{N.h}</h2>
        <p className="iw4-s" id="iwSub">{N.s}</p>
        {pics.length >= 3 ? (
          <button type="button" className="iw4-reels" id="iwReels" onClick={() => { v5LogClient('invite_welcome', 'reels_strip', 'card'); setPeekOpen(true); }}>
            <span className="iw4-rr" aria-hidden="true">{pics.map((u, i) => <i key={i} data-bg-src={u} style={{ backgroundImage: `url('${u}'), var(--kr-dusk)` }} />)}</span>
            <span className="iw4-rt">{p.meet && p.meet.length >= 3 ? N.faces : N.reels}</span>
          </button>
        ) : p.meetLoading ? (
          <span className="iw4-reels iw4-reels-wait" aria-hidden="true"><span className="iw4-rr">{[0, 1, 2, 3, 4].map((i) => <i key={i} />)}</span><span className="iw4-rt">{N.faces}</span></span>
        ) : null}
        {p.tot && p.onTotPick ? (
          <section className="iw4-tot" id="iwTot" aria-label={t2.cap}>
            <p className="iw4-tq"><span className="iw4-live" aria-hidden="true" />{p.lang === 'th' ? p.tot.q_th : p.tot.q_en}</p>
            <div className={`iw4-pair${tp ? ' picked' : ''}`}>
              {(['a', 'b'] as const).map((k) => (
                <button type="button" key={k} data-side={k} className={`iw4-side${tp === k ? ' mine' : tp ? ' dim' : ''}`} aria-pressed={tp === k} onClick={() => pickTot(k)}>
                  <img src={placeImg(k === 'a' ? p.tot!.a_img : p.tot!.b_img)} alt="" draggable={false} />
                  <b>{totLab(p.lang, p.tot!, k)}</b>
                  {tp === k ? <i className="iw4-ring" key={`ring${tpAt.current}`} aria-hidden="true" /> : null}
                </button>
              ))}
              <span className="iw4-or" aria-hidden="true">{t2.or}</span>
            </div>
            <p className="iw4-tn">{N.tap}</p>
          </section>
        ) : null}
        <p className="iw4-prize" id="iwPrize">{lk ? PRIZE[lk] : ob.prize}</p>
        {/* onboarding v2 B: inside Instagram / Facebook / TikTok, Android leads with the phone's browser, iPhone with email; never LINE web login */}
        {out ? (<>
          <a className="iw2-line iw4-line iw4-out" id="iwOpenBrowser" href={out} onClick={() => v5LogClient('invite_welcome', 'open_browser', 'card')}>{it.open}</a>
          <p className="iw4-outtip" id="iwOutTip">{it.openTip}</p>
        </>) : via ? (
          <button type="button" className="iw2-line iw4-line iw4-mail" id="iwGoogleMain" disabled={busy} onClick={() => void go('google')}><GIcon />{p.lang === 'th' ? 'สมัครด้วย Google · ฟรี' : 'Join with Google · free'}</button>
        ) : !lineOn && p.onEmail && (out !== null || safari !== null) ? (<>
          <button type="button" className="iw2-line iw4-line iw4-mail" id="iwEmailMain" onClick={() => { v5LogClient('invite_welcome', 'email', 'main'); p.onEmail?.(); }}><MailIcon />{it.email}</button>
          {safari ? <a className="iw4-outtip iw4-safari" id="iwSafari" href={safari}>{it.safari}</a> : null}
        </>) : (
        <button type="button" className="iw2-line iw4-line" id={lineOn ? 'iwLine' : 'iwMore'} disabled={busy} onClick={lineOn ? () => void go('line') : p.onFallback}><LineLogo />{v ? v.line : tx.line}</button>
        )}
        {ia && ia !== 'line' && p.onEscape && out === null && safari === null ? (
          <div className="ob-inapp" id="iwInApp"><span>{ob.inapp}</span><button type="button" id="iwEscape" onClick={p.onEscape}>{ob.inappBtn}</button></div>
        ) : null}
        <div className="iw4-alt">
          <span>{N.or}</span>
          {goog && !via ? <button type="button" id="iwGoogle" disabled={busy} onClick={() => void go('google')}><GIcon />{ob.google}</button> : null}
          {p.onEmail && !(safari !== null && !lineOn) ? <button type="button" id="iwEmail" onClick={() => { v5LogClient('invite_welcome', 'email', 'card'); p.onEmail?.(); }}><MailIcon />{ob.email}</button> : null}
        </div>
        <div className="iw4-foot">
          {p.onTravel && p.lang !== 'th' ? <button type="button" className="iw4-trav" id="iwTravel" onClick={() => { v5LogClient('invite_welcome', 'traveller', 'card'); p.onTravel?.(); }}><span aria-hidden="true">✈</span>{ob.visiting}</button> : null}
          <button type="button" className="iw4-peek" id="iwPeek" onClick={() => { v5LogClient('invite_welcome', 'peek', 'card'); setPeekOpen(true); }}>{N.peek}</button>
        </div>
      </div>
      {peekOpen ? (
        <div className="iw4-pk" id="iwPeekSheet" role="dialog" aria-modal="true" aria-labelledby="iwPkH" onClick={() => setPeekOpen(false)}>
          <div className="iw4-pks" onClick={(e) => e.stopPropagation()}>
            <i className="iw4-grab" aria-hidden="true" />
            {pics.length ? <span className="iw4-pkr" aria-hidden="true">{pics.slice(0, 4).map((u, i) => <i key={i} style={{ backgroundImage: `url('${u}'), var(--kr-dusk)` }} />)}<b><LockIcon /></b></span> : null}
            <h3 id="iwPkH">{N.pkH}</h3>
            <p className="iw4-pkp">{N.pkP}</p>
            <button type="button" className="iw2-line iw4-line" id="iwPeekJoin" disabled={busy} onClick={() => { v5LogClient('invite_welcome', 'peek_join', 'card'); setPeekOpen(false); join(); }}><LineLogo />{N.pkJoin}</button>
            <button type="button" className="iw4-keep" id="iwLook" onClick={() => { setPeekOpen(false); look(); }}>{N.pkKeep}</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const GIcon = () => <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>;
const MailIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></svg>;
const LockIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="#fff" /><path d="M8 11V8a4 4 0 018 0v3" stroke="#fff" strokeWidth="2.4" fill="none" /></svg>;
/** Funnel revamp copy (4 Dec). 4 Dec 19:40 (founder): no member / vote counts on this public page (no "+N joined", no "N votes today").
 *  EN + TH only; other languages read the English lines. The "Explore" sheet is cheeky, never mocking.
 *  No face-check talk before sign-up (3 Dec rule, hostInvite.test). */
const NEW = {
  en: { by: (n: string) => `${n} invited you`, h: 'Find your Kring twin', s: 'Pick this or that, meet who picked the same, say hi. Real Bangkok people only.',
    reels: 'This week on Kring: Reels from Bangkok members', faces: 'Real Bangkok members on Kring', tap: 'Tap one. See who in Bangkok voted like you', or: 'or',
    peek: 'Explore Kring first', pkH: 'Peeking is free 👀', pkP: 'Winning ฿1,600 needs a name 😉', pkJoin: 'Join in 1 minute', pkKeep: 'Keep peeking' },
  th: { by: (n: string) => `${n} ชวนคุณมา`, h: 'หาแฝดกริ๊งของคุณ', s: 'เลือกอันนี้หรืออันนั้น เจอคนที่เลือกเหมือนกัน แล้วทักทาย คนกรุงเทพฯ ตัวจริงทั้งนั้น',
    reels: 'สัปดาห์นี้ในกริ๊ง: รีลจากคนกรุงเทพฯ', faces: 'คนกรุงเทพฯ ตัวจริงบนกริ๊ง', tap: 'แตะเลือกหนึ่งข้อ แล้วดูว่าใครในกรุงเทพฯ เลือกเหมือนคุณ', or: 'หรือ',
    peek: 'ขอส่องก่อน 👀', pkH: 'ส่องฟรีจ้า 👀', pkP: 'แต่จะลุ้น ฿1,600 ต้องมีชื่อก่อนนะ 😉', pkJoin: 'สมัครใน 1 นาที', pkKeep: 'ขอส่องต่อ' },
};

/** The quiet bar after "Watch Reels first": the inviter's face + one LINE button, at the bottom, while browsing. */
export function InviteBar(p: { lang: string; inviter: Inviter; onFallback: () => void;
  /** onboarding v2 D: signed in but the card is not made yet → "Finish your card · 1 step left" (never "Join free" again) */ resume?: (() => void) | null }) {
  const tx = inviteTx(p.lang);
  const name = inviterShort(p.inviter.name);
  const { busy, go, lineOn } = useJoinGo('invite_welcome', 'bar', p.onFallback);
  const logged = useRef(false);
  useEffect(() => { if (!logged.current) { logged.current = true; v5LogClient('invite_welcome', 'bar', 'shown'); } }, []);
  return (
    <div className="iwb" id="inviteBar" lang={p.lang} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" className="iw-line" id="iwbLine" disabled={busy} onClick={() => (p.resume ? p.resume() : lineOn ? void go('line') : p.onFallback())}>
        <Face inviter={p.inviter} cls="iwb-face" />{p.resume ? (p.lang === 'th' ? 'ทำการ์ดต่อ · อีก 1 ขั้น' : 'Finish your card · 1 step left') : onbV2(p.lang).joinBar}
      </button>
      <p className="iwb-s">{tx.pill(name)} · {tx.fine}</p>{/* 5 Dec: no "everyone is face-verified" claim (not true since open join) */}
    </div>
  );
}
