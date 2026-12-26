import { tx as txx } from './tx';
/**
 * Visitor landing (8 Dec 2026, conversion revamp). A signed-out first-time visitor lands ON the real Reels feed; this one panel sits at the
 * bottom, above the dock (the dock and the Reel stay usable): one promise, the prize amounts, ONE primary button (LINE; Google and email
 * smaller, in that order), the consent as one small line, and "peek first", which just closes the panel (no second sheet).
 * Proof of real people = a face and "posted 12 min ago" from the newest real Reel; never a member count. One language at a time.
 * Logged as kr8_log_client 'join_prompt' (the one kind visitors may log): visitor_view, peek, signin_start (+ the old line / google codes).
 */
import { tx as tx8 } from './tx';
import { GoogleG } from './GoogleG';
import { useEffect, useRef, useState } from 'react';
import './visitorLanding.css';
import { MysteryFan } from './mystery';
import { useJoinGo } from './JoinPrompt';
import { v5LogClient } from './v5Live';
import { LineLogo } from './V5Sheets';
import { shellDone, takeShellTap } from './landingShell';
import { inAppTx } from './onbJoin';
import { agoLine, visitorLog } from './visitorFlow';
import { d2JoinOn, d2Map, useD2 } from './d2Switch';

export type Proof = { name: string; photo: string | null; at?: string };
const TX = {
  th: { h: 'เจอเพื่อนใหม่ในกรุงเทพฯ รับรางวัลทุกสัปดาห์ค่ะ', prize: 'รับสูงสุด ฿1,200 ต่อสัปดาห์ + ฿60 ต่อวัน · ฟรี', line: 'เข้าร่วมแล้วทักทายเลย · ฟรี', google: 'Google', email: 'อีเมล', or: 'หรือ',
    peek: 'ขอส่องก่อน', consent: 'กด “เข้าร่วม” แปลว่ายอมรับ', terms: 'เงื่อนไข', and: 'และ', priv: 'นโยบายความเป็นส่วนตัวค่ะ', age: 'อายุ 18+', posted: 'โพสต์รีล', by: 'ชวนคุณมาค่ะ' },
  en: { h: 'Make friends in Bangkok. Win prizes every week.', prize: 'Win up to ฿1,200 a week + ฿60 a day · free', line: 'Join & say hi · free', google: 'Google', email: 'Email', or: 'or',
    peek: 'Explore Kring first', consent: 'Tapping Join means you accept the', terms: 'Terms', and: 'and', priv: 'Privacy Policy', age: '18+', posted: 'posted a Reel', by: 'invited you' },
};
/** 23 Dec 2026 (guest entry): the same panel, asked once right after a guest's first pick: people and trust first, the prize small. */
const KEEP = {
  th: { h: 'เก็บอันนี้ไว้ สมัครฟรี', s: 'คนแปลกหน้าส่งข้อความหาคุณไม่ได้ ถ้ายังไม่สแกนใบหน้า' },   // DRAFT Thai: a Thai speaker checks it before it goes live
  en: { h: 'Keep this. Join free.', s: 'No stranger can message you without a face check.' },
};
const GIcon = () => <GoogleG size={20} />;
const MailIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></svg>;

export function VisitorLanding(p: { lang: string; proof: Proof | null; /** poster of the first Reel: shown behind the panel until the video plays (no black frame) */ poster?: string; /** a friend's invite: their name replaces the Reel poster as the proof */ inviterName?: string; /** the calm one-time panel */ keep?: boolean; /** 25 Dec: that panel after a This or That vote shows the hidden people who picked the same */ mys?: { faces: string[]; line: string } | null; /** 26 Dec (first open): the close button reads "Later"; null = no such button any more (tapped twice this session). Not given: unchanged */ later?: { label: string } | null; onPeek: (via: string) => void; onFallback: () => void; onEmail: () => void }) {
  const lk = p.lang === 'th' ? 'th' : 'en';
  const d2 = useD2();   // 13 Dec: daily race wording once daily_rules_v2 is on
  // 15 Dec (Thai tester): a first visit (no saved answer yet) gets the daily wording at once; the server's answer still wins
  // 22 Dec QA: the daily wording is swapped in English FIRST, then translated (zh/hi/ja/ko said "every week" and kept an English prize line)
  const d2x = d2 || d2JoinOn();
  const tx = lk === 'th' ? d2Map(TX.th, d2x) : txx(d2Map(TX.en, d2x));
  const kp = p.keep ? (lk === 'th' ? KEEP.th : txx(KEEP.en)) : null;
  const it = inAppTx(p.lang);
  const { busy, go, lineOn, goog, out, safari, via } = useJoinGo('join_prompt', p.keep ? 'keep' : 'card', p.onFallback);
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
  useEffect(() => { visitorLog(v5LogClient, p.keep ? 'keep_view' : 'visitor_view', 'card'); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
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
    <button type="button" className="vl-line vl-mail" id="vlGoogleMain" disabled={busy} aria-busy={tapped === 'google'} onClick={() => start('google')}><GIcon />{p.lang === 'th' ? 'สมัครด้วย Google · ฟรี' : tx8('Join with Google · free')}</button>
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
      {p.mys && p.mys.faces.length ? <MysteryFan lang={p.lang} faces={p.mys.faces} line={p.mys.line} /> : null}
      <h2 className="vl-h" id="vlH">{kp ? kp.h : tx.h}</h2>
      {kp ? <p className="vl-trust" id="vlTrust">{kp.s}</p> : <p className="vl-prize" id="vlPrize">{tx.prize}</p>}
      {lineBtn}
      <div className="vl-alt">
        <span>{tx.or}</span>
        {goog && !via ? <button type="button" id="vlGoogle" disabled={busy} aria-busy={tapped === 'google'} onClick={() => start('google')}><GIcon />{tx.google}</button> : null}
        {!(safari !== null && !lineOn) ? <button type="button" id="vlEmail" aria-busy={tapped === 'email'} onClick={mail}><MailIcon />{tx.email}</button> : null}
      </div>
      {kp ? <p className="vl-fine" id="vlPrize">{tx.prize}</p> : null}
      <p className="vl-fine" id="vlFine">{tx.consent} <a href="https://kringapp.com/terms" target="_blank" rel="noopener">{tx.terms}</a> {tx.and} <a href="https://kringapp.com/privacy" target="_blank" rel="noopener">{tx.priv}</a><span className="vl-age"> · {tx.age}</span></p>
      {p.later === null ? null : <button type="button" className="vl-peek" id={p.later ? 'vlLater' : 'vlPeek'} onClick={() => peek(p.later ? 'later' : p.keep ? 'keep' : 'card')}>{p.later ? p.later.label : tx.peek}</button>}
    </section>
    </>
  );
}
