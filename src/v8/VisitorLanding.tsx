/**
 * Visitor landing (8 Dec 2026, conversion revamp). A signed-out first-time visitor lands ON the real Reels feed; this one panel sits at the
 * bottom, above the dock (the dock and the Reel stay usable): one promise, the prize amounts, ONE primary button (LINE; Google and email
 * smaller, in that order), the consent as one small line, and "peek first", which just closes the panel (no second sheet).
 * Proof of real people = a face and "posted 12 min ago" from the newest real Reel; never a member count. One language at a time.
 * Logged as kr8_log_client 'join_prompt' (the one kind visitors may log): visitor_view, peek, signin_start (+ the old line / google codes).
 */
import { useEffect, useRef, useState } from 'react';
import './visitorLanding.css';
import { useJoinGo } from './JoinPrompt';
import { v5LogClient } from './v5Live';
import { LineLogo } from './V5Sheets';
import { shellDone, takeShellTap } from './landingShell';
import { inAppTx } from './onbJoin';
import { agoLine, visitorLog } from './visitorFlow';

export type Proof = { name: string; photo: string | null; at?: string };
const TX = {
  th: { h: 'เจอเพื่อนใหม่ในกรุงเทพฯ รับรางวัลทุกสัปดาห์ครับ', prize: 'รับสูงสุด ฿1,200 ต่อสัปดาห์ + ฿60 ต่อวัน · ฟรี', line: 'เข้าร่วมแล้วทักทายเลย · ฟรี', google: 'Google', email: 'อีเมล', or: 'หรือ',
    peek: 'ขอส่องก่อน', consent: 'กด “เข้าร่วม” แปลว่ายอมรับ', terms: 'เงื่อนไข', and: 'และ', priv: 'นโยบายความเป็นส่วนตัวครับ', age: 'อายุ 18+', posted: 'โพสต์รีล', by: 'ชวนคุณมาครับ' },
  en: { h: 'Make friends in Bangkok. Win prizes every week.', prize: 'Win up to ฿1,200 a week + ฿60 a day · free', line: 'Join & say hi · free', google: 'Google', email: 'Email', or: 'or',
    peek: 'Explore Kring first', consent: 'Tapping Join means you accept the', terms: 'Terms', and: 'and', priv: 'Privacy Policy', age: '18+', posted: 'posted a Reel', by: 'invited you' },
};
const GIcon = () => <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>;
const MailIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></svg>;

export function VisitorLanding(p: { lang: string; proof: Proof | null; /** poster of the first Reel: shown behind the panel until the video plays (no black frame) */ poster?: string; /** a friend's invite: their name replaces the Reel poster as the proof */ inviterName?: string; onPeek: (via: string) => void; onFallback: () => void; onEmail: () => void }) {
  const lk = p.lang === 'th' ? 'th' : 'en';
  const tx = TX[lk];
  const it = inAppTx(p.lang);
  const { busy, go, lineOn, goog, out, safari, via } = useJoinGo('join_prompt', 'card', p.onFallback);
  const [leaving, setLeaving] = useState(false);
  const [tapped, setTapped] = useState('');
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!p.poster) return undefined;
    const t = window.setInterval(() => { const v = Array.from(document.querySelectorAll<HTMLVideoElement>('#s-feed video')).find((x) => x.readyState >= 2 && x.videoWidth > 0 && x.getBoundingClientRect().height > 200); if (v) { setPlaying(true); window.clearInterval(t); } }, 300);
    const stop = window.setTimeout(() => window.clearInterval(t), 20000);
    return () => { window.clearInterval(t); window.clearTimeout(stop); };
  }, [p.poster]);
  const doneRef = useRef(false);
  useEffect(() => { visitorLog(v5LogClient, 'visitor_view', 'card'); }, []);
  const peek = (how: string) => {
    if (doneRef.current) return;
    doneRef.current = true;
    visitorLog(v5LogClient, 'peek', how, true);
    setLeaving(true);                                   // instant feedback: the panel slides away at once
    window.setTimeout(() => p.onPeek(how), 150);
  };
  const start = (m: 'line' | 'google') => { setTapped(m); visitorLog(v5LogClient, 'signin_start', m, true); void go(m); };
  const mail = () => { setTapped('email'); visitorLog(v5LogClient, 'signin_start', 'email', true); p.onEmail(); };
  // the plain-HTML landing from index.html hands over to this one; a tap made there is done here
  useEffect(() => {
    const t = takeShellTap();
    shellDone();
    if (!t) return;
    if (t === 'peek') peek('shell');
    else if (t === 'email') mail();
    else if (t === 'google' && goog) start('google');
    else if (lineOn) start('line'); else p.onFallback();
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const ago = p.proof ? agoLine(p.lang, p.proof.at) : '';
  const first = (n: string) => ([...(n || '').replace(/\p{Extended_Pictographic}|️|‍/gu, '').trim().split(/\s+/)[0]].slice(0, 14).join(''));
  const proofTxt = p.inviterName ? `${first(p.inviterName)} ${tx.by}` : p.proof && ago ? `${first(p.proof.name)} ${tx.posted} · ${ago}` : '';
  const face = p.proof?.photo;
  const lineBtn = out ? (
    <a className="vl-line" id="vlOpenBrowser" href={out} onClick={() => visitorLog(v5LogClient, 'signin_start', 'browser', true)}>{it.open}</a>
  ) : via ? (
    <button type="button" className="vl-line vl-mail" id="vlGoogleMain" disabled={busy} aria-busy={tapped === 'google'} onClick={() => start('google')}><GIcon />{p.lang === 'th' ? 'สมัครด้วย Google · ฟรี' : 'Join with Google · free'}</button>
  ) : !lineOn && (safari !== null) ? (
    <button type="button" className="vl-line vl-mail" id="vlEmailMain" onClick={mail}><MailIcon />{it.email}</button>
  ) : (
    <button type="button" className="vl-line" id={lineOn ? 'vlLine' : 'vlMore'} disabled={busy} aria-busy={tapped === 'line'} onClick={lineOn ? () => start('line') : p.onFallback}>
      {tapped === 'line' ? <span className="vl-dots" aria-hidden="true"><i /><i /><i /></span> : <><LineLogo />{tx.line}</>}
    </button>
  );
  return (
    <>
    {p.poster && !playing ? <img className="vl-poster" src={p.poster} alt="" aria-hidden="true" draggable={false} /> : null}
    <section className={`vl${leaving ? ' vl-out' : ''}`} id="visitorLanding" role="region" aria-labelledby="vlH" lang={p.lang}
      onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      {proofTxt ? (
        <p className="vl-proof" id="vlProof">
          {face ? <img src={face} alt="" width={22} height={22} /> : <span className="vl-ph" aria-hidden="true">{[...first(p.inviterName || p.proof?.name || '')][0] || '•'}</span>}
          <span>{proofTxt}</span>
        </p>
      ) : null}
      <h2 className="vl-h" id="vlH">{tx.h}</h2>
      <p className="vl-prize" id="vlPrize">{tx.prize}</p>
      {lineBtn}
      <div className="vl-alt">
        <span>{tx.or}</span>
        {goog && !via ? <button type="button" id="vlGoogle" disabled={busy} aria-busy={tapped === 'google'} onClick={() => start('google')}><GIcon />{tx.google}</button> : null}
        {!(safari !== null && !lineOn) ? <button type="button" id="vlEmail" aria-busy={tapped === 'email'} onClick={mail}><MailIcon />{tx.email}</button> : null}
      </div>
      <p className="vl-fine" id="vlFine">{tx.consent} <a href="https://kringapp.com/terms" target="_blank" rel="noopener">{tx.terms}</a> {tx.and} <a href="https://kringapp.com/privacy" target="_blank" rel="noopener">{tx.priv}</a><span className="vl-age"> · {tx.age}</span></p>
      <button type="button" className="vl-peek" id="vlPeek" onClick={() => peek('card')}>{tx.peek}</button>
    </section>
    </>
  );
}
