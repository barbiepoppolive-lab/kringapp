import { tx } from './tx';
/** V5 sheets: real sign-in (Google + email code), member card create/edit, scannable QR pass. Only used when VITE_AUTH_LIVE=1. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LangPick } from './LangPick';
import qrcode from 'qrcode-generator';
import './go.css';
import { InAppTrouble } from './waves/InAppTrouble';
import { v5StoredRef, v5AcceptTerms, v5CompressImage, v5ErrCode, v5SaveCard, v5SetIgHandle, v5SendCode, v5SignInGoogle, v5SignInLine, v5TakeLinePrefill, v5VerifyCode, V5_AREAS, V5_LANGS, v5LineOn, V5_TERMS_VERSION } from './v5Live';
import type { V5Card, V5Me } from './v5Live';
import { v5ErrText } from './v5Strings';
import { inAppBrowser } from './A2HS';
import { liffUrl } from './lineEnv';
import { onbV2 } from './onbV2';
import { inviteTx } from './V5InviteWelcome';
import { JoinSteps, FunLine, funTx } from './onbFun';
import { inAppJoin, inAppTx } from './onbJoin';
import { onbOn } from './onbFlags';
import { useGoogleOneTap } from './googleOneTap';

type Tx = (en: string) => string;
type Txf = (en: string, a: string, b?: string) => string;
const noteStyle: React.CSSProperties = { margin: '0 0 12px', padding: '10px 12px', borderRadius: 14, background: 'rgba(91,108,255,0.18)', fontSize: 13, fontWeight: 700 };
const smallStyle: React.CSSProperties = { margin: '0 0 12px', fontSize: 12.5, color: 'rgba(255,247,236,0.78)', lineHeight: 1.5 };
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 12, fontWeight: 800, margin: '10px 0 6px', color: 'rgba(255,247,236,0.86)' };

/** "By continuing you agree to the {0} and the {1}." with real links (A-05). */
export function TermsLine(props: { L: Tx; id?: string; style?: React.CSSProperties }) {
  const { L } = props;
  const parts = L('By continuing you agree to the {0} and the {1}.').split(/(\{0\}|\{1\})/);
  const link = (href: string, label: string) => (
    <a href={href} target="_blank" rel="noopener" style={{ color: '#FF8CC4', fontWeight: 800 }}>{label}</a>
  );
  return (
    <p id={props.id} style={{ ...smallStyle, ...props.style }}>
      {parts.map((x, i) => (x === '{0}' ? <React.Fragment key={i}>{link('/terms.html', L('Terms'))}</React.Fragment>
        : x === '{1}' ? <React.Fragment key={i}>{link('/privacy.html', L(onbOn('signup') ? 'Privacy Policy' : 'Privacy notice'))}</React.Fragment> : <React.Fragment key={i}>{x}</React.Fragment>))}
    </p>
  );
}

/** 0079 (17 Nov): "I agree to the {0} and {1}, including Kring using my posts to promote Kring." with real links. The text with
 *  {0}/{1} split out, so the same line is used on the new-card checkbox and in the "We updated our Terms" dialog. */
export function TermsAgreeText(props: { L: Tx; text?: string }) {
  const { L } = props;
  const parts = (props.text ?? L('I agree to the {0} and {1}, including Kring using my posts to promote Kring.')).split(/(\{0\}|\{1\})/);
  const link = (href: string, label: string) => (
    <a href={href} target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()} style={{ color: '#FF8CC4', fontWeight: 800 }}>{label}</a>
  );
  return (<>{parts.map((x, i) => (x === '{0}' ? <React.Fragment key={i}>{link('/terms.html', L('Terms'))}</React.Fragment>
    : x === '{1}' ? <React.Fragment key={i}>{link('/privacy.html', L('Privacy Policy'))}</React.Fragment> : <React.Fragment key={i}>{x}</React.Fragment>))}</>);
}

/** makecard-1 (18 Nov): the new-card line: 18+ and Terms in one tick, Terms / Privacy Policy linked. 3 Dec: promotion use spelled out (no separate switch). */
export function CardConsentText(props: { L: Tx }) {
  return <TermsAgreeText L={props.L} text={props.L('I’m 18+ and agree to the {0} and {1}, including that my public posts may appear in Kring promotions.')} />;
}

function useErr(L: Tx, Lf: Txf) {
  return (e: unknown, name = '') => {
    const [k, a] = v5ErrText(typeof e === 'string' ? e : v5ErrCode(e), name);
    return a !== undefined ? Lf(k, a) : L(k);
  };
}

/** Google refuses sign-in inside app browsers (LINE, Instagram, TikTok, Facebook: "disallowed_useragent"), so it is never offered there. */
const googleHere = () => import.meta.env.VITE_GOOGLE_ON === '1' && !inAppBrowser(typeof navigator === 'undefined' ? '' : navigator.userAgent);
/** LINE logo for the LINE button (LINE Login button guideline: white bubble with the green LINE word, on #06C755). */
export function LineLogo() {
  return (
    <svg viewBox="0 0 40 40" width="26" height="26" focusable="false">
      <path fill="#fff" d="M20 5.5C10.9 5.5 3.5 11.5 3.5 18.9c0 6.6 5.9 12.2 13.8 13.2.5.1 1.3.4 1.5.9.2.4.1 1.1.1 1.6l-.2 1.4c-.1.4-.3 1.6 1.4.9 1.7-.7 9.2-5.4 12.6-9.3 2.3-2.5 3.4-5.2 3.4-8.2C36.5 11.5 29.1 5.5 20 5.5z" />
      <text x="20" y="22.6" textAnchor="middle" fill="#06C755" fontFamily="Arial, Helvetica, sans-serif" fontWeight="900" fontSize="8.6" letterSpacing="-0.2">{tx("LINE")}</text>
    </svg>
  );
}
/** "pich" → "Pich" for the invite line. */

const OTP_KEY = 'kr8_otp_pending';
/** the email a code was sent to in the last 15 minutes (this phone), or null */
export function otpPending(now = Date.now()): { email: string; at: number } | null {
  try { const p = JSON.parse(localStorage.getItem(OTP_KEY) || 'null'); return p && p.email && now - p.at < 15 * 60_000 ? p : null; } catch { return null; }
}
const otpSave = (email: string) => { try { localStorage.setItem(OTP_KEY, JSON.stringify({ email, at: Date.now() })); } catch { /* private */ } };
const otpClear = () => { try { localStorage.removeItem(OTP_KEY); } catch { /* private */ } };
const CODE_HELP: Record<string, { q: string; spam: string; resend: string; google: string; line: string; spamTip: string }> = {
  en: { q: 'Didn’t get the code?', spam: 'Check spam', resend: 'Resend', google: 'Use Google instead', line: 'Use LINE instead', spamTip: 'Look in Spam or Promotions for an email from Kring. It can take a minute.' },
  th: { q: 'ไม่ได้รับรหัส?', spam: 'เช็กอีเมลขยะ', resend: 'ส่งใหม่', google: 'ใช้ Google แทน', line: 'ใช้ LINE แทน', spamTip: 'ลองดูในอีเมลขยะหรือโปรโมชัน อีเมลจากกริ๊งอาจใช้เวลาสักนาที' },
  zh: { q: '没收到验证码？', spam: '查看垃圾邮件', resend: '重新发送', google: '改用 Google', line: '改用 LINE', spamTip: '请在垃圾邮件或推广邮件中查找 Kring 的邮件，可能需要一分钟。' },
  hi: { q: 'कोड नहीं मिला?', spam: 'स्पैम देखें', resend: 'फिर से भेजें', google: 'Google इस्तेमाल करें', line: 'LINE इस्तेमाल करें', spamTip: 'Kring का ईमेल स्पैम या प्रमोशन में देखें। इसमें एक मिनट लग सकता है।' },
  ja: { q: 'コードが届かない？', spam: '迷惑メールを確認', resend: '再送信', google: 'Google を使う', line: 'LINE を使う', spamTip: '迷惑メールやプロモーションに Kring からのメールがないか確認してください。1分ほどかかることがあります。' },
  ko: { q: '코드를 못 받았나요?', spam: '스팸함 확인', resend: '다시 보내기', google: 'Google로 하기', line: 'LINE으로 하기', spamTip: '스팸함이나 프로모션함에서 Kring 메일을 찾아보세요. 1분 정도 걸릴 수 있어요.' },
};
const codeHelpTx = (lang: string) => CODE_HELP[lang] || tx(CODE_HELP.en);

export function V5SignInSheet(props: { L: Tx; Lf: Txf; onClose: () => void; initialNotice?: string; invitedBy?: string;
  /** 30 Nov: where they came from — 'sticker' shows the sticker line; anything else that is not a member's name shows nothing */ refKind?: 'sticker' | null;
  /** 30 Nov: "Use email instead" on the invite page opens the email box straight away */ startEmail?: boolean;
  /** onboarding v2: the UI language (prize + trust lines, one language at a time) */ lang?: string }) {
  const { L, Lf } = props;
  const ob = onbV2(props.lang || 'en');
  const errText = useErr(L, Lf);
  // 4 Dec (code screen fix): a code asked for in the last 15 min survives switching to the mail app and back (the tab is often
  // reloaded on phones), so the member lands on the code boxes again instead of an empty sign-in sheet
  const pend = otpPending();
  const [step, setStep] = useState<'email' | 'code'>(pend ? 'code' : 'email');
  // onboarding v2 B: inside Instagram / Facebook / TikTok there is no LINE button (LINE's web login asks for a password); Android leads
  // with "Open in browser", the email box is open. D: a visitor who tapped "Email" sees only the email box (no second choice screen).
  const ij = inAppJoin(v5StoredRef());
  const lineShown = v5LineOn() && !ij.hideLine;
  const v2 = onbOn('signup');
  const onlyEmail = v2 && !!props.startEmail;
  const it = inAppTx(props.lang || 'en');
  const [emailOpen, setEmailOpen] = useState(!!props.startEmail || !!pend || ij.hideLine);
  const [email, setEmail] = useState(pend?.email || '');
  const H = codeHelpTx(props.lang || 'en');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(props.initialNotice || '');
  const [sentAt, setSentAt] = useState(pend?.at || 0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (step !== 'code') return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [step]);
  const wait = Math.max(0, 60 - Math.floor((now - sentAt) / 1000));   // 30 Nov: a new code after 60 s (the mail server's own limit)
  // 4 Dec (visual audit bugs 8, 31): where a message shows. Email problems sit under the email box, code problems under the code box,
  // the spam tip and "New code sent" under the help line.
  const emailBad = step === 'email' && !!notice && (notice === L('Enter a valid email first'));
  const codeErr = step === 'code' && !!notice && notice !== H.spamTip && notice !== L('New code sent. Check your inbox and Spam.');
  const busyRef = useRef(false); // double-tap guard
  // 4 Dec: the code goes in by itself on the 6th digit (or the 8th, if the mail ever carries 8), no extra tap
  useEffect(() => {
    if (step !== 'code' || busyRef.current) return;
    const n = code.length;
    if (n !== 6 && n !== 8) return;
    const id = window.setTimeout(() => { if (!busyRef.current) verify(); }, n === 6 ? 450 : 50);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, step]);
  const run = async (fn: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setNotice(errText(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  // signin-1tap-5dec: Google One Tap ("Continue as …") a moment after the join sheet opens; the Google button below stays as the fallback
  // 9 Dec QA fix: the sheet already shows its own Google button, so the One Tap card is NOT also stacked on top of it (it covered the email option and the fine print); One Tap stays at the This or That moment
  useGoogleOneTap('join', false, 1500, undefined, (c) => setNotice(errText(c)));
  const google = () =>
    run(async () => {
      const r = await v5SignInGoogle();
      if (r !== 'redirect') setNotice(errText(r));
    });
  // 9 Dec QA fix: the website's "Join with Google" button opens the app with ?via=google: go straight to Google, once per tab (nothing else changes when the param is missing)
  useEffect(() => {
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.get('via') !== 'google') return;
      u.searchParams.delete('via'); history.replaceState(history.state, '', u.pathname + u.search + u.hash);
      if (step !== 'email' || !googleHere() || sessionStorage.getItem('kr8_via_done') === '1') return;
      sessionStorage.setItem('kr8_via_done', '1');
      void google();
    } catch { /* ignore */ }
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  // LIFF build + not inside LINE: "Join with LINE" opens the LINE app (liff.line.me), which asks permission natively.
  // Inside LINE (chat browser or LIFF) the one-tap web login below stays. Empty VITE_LIFF_ID: always '' (old behaviour).
  const liffJoin = import.meta.env.VITE_LIFF_ID && inAppBrowser(typeof navigator === 'undefined' ? '' : navigator.userAgent) !== 'line' ? liffUrl(v5StoredRef()) : '';
  const line = () =>
    run(async () => {
      if (liffJoin) {
        window.location.assign(liffJoin);
        return;
      }
      const r = await v5SignInLine();
      if (r !== 'redirect') setNotice(errText(r));
    });
  const sendCode = (again = false) =>
    run(async () => {
      const clean = email.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
        setNotice(L('Enter a valid email first'));
        return;
      }
      try { await v5SendCode(clean); } catch (e) {
        if (v5ErrCode(e) === 'RATE') { setNotice(Lf('Wait {0} seconds and try again.', String(Math.max(5, sentAt ? 60 - Math.floor((Date.now() - sentAt) / 1000) : 60)))); return; }
        throw e;
      }
      setStep('code');
      setCode('');
      setSentAt(Date.now());
      otpSave(clean);
      setNow(Date.now());
      setNotice(again ? L('New code sent. Check your inbox and Spam.') : '');
    });
  const verify = () =>
    run(async () => {
      if (!/^\d{6,8}$/.test(code.trim())) {
        setNotice(L('That code didn’t work. Check it or send a new one.'));
        return;
      }
      await v5VerifyCode(email, code); // the auth listener in the app takes over from here
      otpClear();
    });
  return (
    <div className="v8-sheet" id="sh-signin" data-v5="signin">
      <div className="grab" />
      <div className="sh-head">
        <h3>{ob.signinH}</h3>
        <button type="button" className="xbtn" aria-label={tx("Close")} onClick={props.onClose}>✕</button>
      </div>
      {/* 30 Nov (funnel test): "X invited you" only with a real member's name; a sticker gets its own line; any other code shows nothing */}
      {props.invitedBy && step === 'email' ? (
        <p id="v5Invite" style={{ ...noteStyle, background: 'rgba(6,199,85,0.16)' }}>
          {inviteTx(props.lang || 'en').pill(props.invitedBy)}
        </p>
      ) : props.refKind === 'sticker' && step === 'email' ? (
        <p id="v5Invite" data-kind="sticker" style={{ ...noteStyle, background: 'rgba(6,199,85,0.16)' }}>{L('You scanned a Kring sticker 👋')}</p>
      ) : null}
      {/* onboarding v2 (fix 4): the prize on every screen before the account exists, sign-in sheet and code entry included */}
      {/* fun onboarding (4 Dec): one playful line per step + the gold steps line (it carries the ฿1,200 prize) */}
      <FunLine id="v5Fun" text={step === 'email' ? funTx(props.lang || 'en').signin : funTx(props.lang || 'en').code} />
      {/* onboarding v2 D: the steps line is "Name · Photo" on the card only; no "Face" step before the account exists */}
      {v2 ? <p className="ob-trust" id="v5Prize2" style={{ margin: '0 0 12px' }}>{step === 'email' ? <>{ob.signinS}<br /><span className="ob-web">{ob.web}</span></> : ob.prize}</p> : <div id="v5Prize"><JoinSteps lang={props.lang || 'en'} at={0} id="v5Steps" /></div>}
      {step === 'email' ? (
        <>
          <div className="go-si" id="goSignIn">
          {ij.out && !onlyEmail ? (<>
            <a className="go-sib line" id="v5OpenBrowser" href={ij.out} style={{ background: 'linear-gradient(100deg,#5B6CFF,#FF5FA8)', textDecoration: 'none' }}><span className="lt">{it.open}</span></a>
            <p className="go-linenudge" id="v5OpenTip">{it.openTip}</p>
          </>) : null}
          {lineShown && !onlyEmail && (<>
            {/* line-1 (18 Nov): LINE is the first, main way in (1 tap, no email code; Brevo email volume is limited) */}
            <button type="button" className="go-sib line" id="v5LineBtn" disabled={busy} onClick={line}>
              <span className="lg" aria-hidden="true"><LineLogo /></span>
              <span className="lt">{L('Continue with LINE')}</span>
            </button>
          </>)}
          {googleHere() && !onlyEmail && (
            <button type="button" className="go-sib goog" id="v5GoogleBtn" disabled={busy} onClick={google}>
              <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>
              {L('Continue with Google')}
            </button>
          )}
          {lineShown && !emailOpen && (
            <button type="button" className="go-mailtext" id="v5EmailBtn" disabled={busy} onClick={() => setEmailOpen(true)}>
              {L('Use email instead')}
            </button>
          )}
          </div>
          <InAppTrouble lang={props.lang || 'en'} />
          {googleHere() && !lineShown && !onlyEmail && <p style={{ ...smallStyle, textAlign: 'center', marginTop: 10 }}>{L('or get a sign-in code by email')}</p>}
          <div style={{ height: 12 }} />
          {(emailOpen || !lineShown) && <>
          {(onlyEmail || (!googleHere() && !lineShown)) && <p style={{ ...smallStyle, textAlign: 'center' }}>{L('We’ll email you a 6-digit sign-in code')}</p>}
          {!onlyEmail && !googleHere() && lineShown && <p id="v5OrEmail" style={{ ...smallStyle, textAlign: 'center' }}>{L('We’ll email you a 6-digit sign-in code')}</p>}
          {/* 4 Dec (visual audit bug 31): an email problem shows right under the box, in a slot that is always there (the sheet never jumps) */}
          <div className="si-slot">
            <input autoFocus={emailOpen} type="email" inputMode="email" autoComplete="email" enterKeyHint="send" className={`hi-box${emailBad ? ' si-bad' : ''}`} id="v5Email" style={{ marginBottom: 0 }} value={email}
              aria-invalid={emailBad || undefined} aria-describedby={emailBad ? 'signinNotice' : undefined}
              onChange={(e) => { setEmail(e.target.value); setNotice(''); }} onKeyDown={(e) => { if (e.key === 'Enter') sendCode(); }}
              placeholder={L('Your email address')} />
            {emailBad ? <p id="signinNotice" className="si-err" role="alert">{notice}</p> : null}
          </div>
          <button type="button" className={lineShown && !onlyEmail ? 'ghost-cta' : 'primary-cta'} id="v5SendCode" disabled={busy} onClick={() => sendCode()}
            style={lineShown && !onlyEmail ? { width: '100%', background: 'none', border: '1px solid rgba(255,247,236,0.3)', borderRadius: 999, color: '#FFF7EC', fontWeight: 800, padding: 12, marginBottom: 12 } : { marginBottom: 12 }}>
            {busy ? L('Sending…') : L('Send me a code')}
          </button>
          </>}
          <TermsLine L={L} id="v5Terms" />
        </>
      ) : (
        <>
          <p style={smallStyle}>{Lf('Enter the 6-digit code we sent to {0}', email.trim())}</p>
          <input type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" autoFocus maxLength={12} className="hi-box" id="v5Code" enterKeyHint="go" style={{ marginBottom: 8, letterSpacing: code ? 6 : 0 /* iPhone QA #12: Thai placeholder letters never pulled apart */, fontSize: 20, textAlign: 'center' }}
            value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 8)); setNotice(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter') verify(); }} placeholder="••••••" aria-label={L('6-digit code')} aria-invalid={codeErr || undefined} aria-describedby={codeErr ? 'signinNotice' : undefined} />
          {/* 4 Dec (visual audit bug 8): a wrong code is said right under the code box, not at the bottom of the sheet */}
          {codeErr ? <p id="signinNotice" className="si-err si-err-code" role="alert">{notice}</p> : null}
          <button type="button" className="primary-cta" id="v5Verify" disabled={busy} onClick={verify} style={{ marginBottom: 8 }}>
            {props.lang === 'th' ? 'ยืนยันรหัส' : L('Sign in')}
          </button>
          {/* 4 Dec: one clear help line with three taps (spam tip · resend with the same 60 s wait · Google / LINE instead) */}
          <p className="ob-codehelp" id="v5CodeHelp">
            <span>{H.q}</span>{' '}
            <button type="button" id="v5Spam" onClick={() => setNotice(H.spamTip)}>{H.spam}</button>{' · '}
            <button type="button" id="v5Resend" disabled={busy || wait > 0} onClick={() => sendCode(true)}>{H.resend}</button>{/* 4 Dec calm pass: no countdown; Resend stays grey until it can be used */}
            {googleHere() || lineShown ? <><button type="button" id="v5OtherWay" disabled={busy} onClick={() => { otpClear(); if (googleHere()) void google(); else void line(); }}>{googleHere() ? H.google : H.line}</button></> : null}
          </p>
          {notice && !codeErr ? <p id="signinNotice" role="status" aria-live="polite" className="si-info">{notice}</p> : null}
          <button type="button" className="ob-codeback" id="v5Back" disabled={busy} onClick={() => { otpClear(); setStep('email'); setNotice(''); }}>
            {L('Use a different email')}
          </button>
        </>
      )}
      {notice && step === 'email' && !emailBad && <p id="signinNotice" role="status" aria-live="polite" style={noteStyle}>{notice}</p>}
      <p className="ob-trust" id="v5Trust" style={{ marginBottom: 0 }}>{ob.trust}</p>
      {step === 'email' ? <LangPick lang={props.lang || 'en'} kind="inline" id="siLang" /> : null}
    </div>
  );
}

export function V5CardSheet(props: { L: Tx; Lf: Txf; card: V5Card | null; uiLang: string; onSaved: (me: V5Me) => void; onClose: () => void; toast: (m: string) => void }) {
  const { L, Lf, card } = props;
  const errText = useErr(L, Lf);
  const isNew = !card;
  const defaultLang = ({ th: 'TH', zh: 'ZH', hi: 'HI', ja: 'JA', ko: 'KO' } as Record<string, string>)[props.uiLang] || 'EN';
  const [name, setName] = useState(card?.first_name || '');
  const [langs, setLangs] = useState<string[]>(card?.langs?.length ? card.langs : [defaultLang]);
  const [bio, setBio] = useState(card?.bio || '');
  const [ig, setIg] = useState(card?.ig_handle || '');
  const [area, setArea] = useState(card?.area || 'Bangkok');
  // 0138: the traveller tag is asked for with a passport check (V5Traveller), never picked here
  const who: 'local' | 'traveller' = card?.who === 'traveller' ? 'traveller' : 'local';
  const [photo, setPhoto] = useState<string | null>(null);
  // new card after "Continue with LINE": LINE name (editable) and LINE picture (optional, skipped if it can't be loaded)
  useEffect(() => {
    if (card) return;
    const pre = v5TakeLinePrefill();
    if (!pre) return;
    if (pre.name) setName((n) => n || pre.name);
    if (pre.picture) v5CompressImage(pre.picture, 384, 110000).then((d) => setPhoto((p) => p || d)).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [ageOk, setAgeOk] = useState(false);
  const [more, setMore] = useState(!isNew);   // new card: only photo, name and 18+ first; the rest is optional (13 Nov funnel fix)
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const busyRef = useRef(false);
  const shownPhoto = photo || card?.photo || '';
  const toggleLang = (l: string) => setLangs((prev) => (prev.includes(l) ? prev.filter((x) => x !== l) : prev.length >= 6 ? prev : [...prev, l]));
  const pick = async (f?: File | null) => {
    if (!f) return;
    try {
      setPhoto(await v5CompressImage(f, 384, 110000));
      setNotice('');
    } catch (e) {
      setNotice(errText(e));
    }
  };
  const save = async () => {
    if (busyRef.current) return;
    if (!name.trim()) return setNotice(L('Add your first name.'));
    if (!langs.length) return setNotice(L('Pick at least one language.'));
    if (isNew && !ageOk) return setNotice(L('Please confirm you are 18 or older.'));
    busyRef.current = true;
    setBusy(true);
    try {
      const me = await v5SaveCard({ first_name: name.trim(), langs, bio: bio.trim(), area, who, photo, age_ok: ageOk });
      if (card?.terms_version !== V5_TERMS_VERSION) {
        const at = await v5AcceptTerms().catch(() => null);   // agreed on the sign-in sheet; stored with the card (A-05)
        if (at && me.card) me.card = { ...me.card, terms_accepted_at: at, terms_version: V5_TERMS_VERSION };
      }
      if ((ig.trim() || null) !== (card?.ig_handle || null)) {
        const h = await v5SetIgHandle(ig.trim());
        if (me.card) me.card = { ...me.card, ig_handle: h };
        setIg(h || '');
      }
      props.toast(L('Card saved · กริ๊ง!'));
      props.onSaved(me);
    } catch (e) {
      setNotice(errText(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  return (
    <div className="v8-sheet" id="sh-v5card" data-v5="card">
      <div className="grab" />
      <div className="sh-head">
        <h3>{L('Your Kring card')}</h3>
        <button type="button" className="xbtn" aria-label={tx("Close")} onClick={props.onClose}>✕</button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
        <div style={{ width: 64, height: 64, borderRadius: 20, background: shownPhoto ? `center/cover url('${shownPhoto}')` : 'rgba(255,247,236,0.12)', flex: '0 0 auto' }} aria-hidden />
        <label className="ghost-cta" style={{ cursor: 'pointer', fontWeight: 800, fontSize: 13 }}>
          {shownPhoto ? L('Change photo') : L('＋ Add photo')}
          <input type="file" accept="image/*" id="v5Photo" style={{ display: 'none' }} onChange={(e) => pick(e.target.files?.[0])} />
        </label>
      </div>
      <label style={labelStyle} htmlFor="v5Name">{L('First name')}</label>
      <input id="v5Name" className="hi-box" style={{ marginBottom: 0 }} maxLength={30} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} />
      {!more && (
        <button type="button" id="v5More" onClick={() => setMore(true)}
          style={{ display: 'block', margin: '10px 0 4px', background: 'none', border: 0, padding: 0, color: '#FF8CC4', fontWeight: 800, fontSize: 13 }}>
          {L('More about you (optional) ›')}
        </button>
      )}
      {more && (<>
      <span style={labelStyle}>{L('Languages you speak')}</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} role="group">
        {V5_LANGS.map((l) => (
          <button key={l} type="button" data-lang={l} aria-pressed={langs.includes(l)} onClick={() => toggleLang(l)}
            style={{ padding: '6px 10px', borderRadius: 999, fontWeight: 800, fontSize: 12, border: '1px solid rgba(255,247,236,0.3)',
              background: langs.includes(l) ? '#5B6CFF' : 'transparent', color: '#FFF7EC' }}>{l}</button>
        ))}
      </div>
      <label style={labelStyle} htmlFor="v5Bio">{L('One line about you')}</label>
      <input id="v5Bio" className="hi-box" style={{ marginBottom: 0 }} maxLength={80} value={bio} onChange={(e) => setBio(e.target.value)} placeholder={L('e.g. Coffee walks, street food, sunset spots')} />
      <label style={labelStyle} htmlFor="v5Ig">{L('Instagram (optional)')}</label>
      <input id="v5Ig" className="hi-box" style={{ marginBottom: 0 }} maxLength={60} autoCapitalize="none" autoCorrect="off" spellCheck={false}
        value={ig} onChange={(e) => setIg(e.target.value)} placeholder={tx("@yourname")} />
      <p style={{ ...smallStyle, marginTop: 4 }}>{L('Shown on your Reels as @name.')}</p>
      <label style={labelStyle} htmlFor="v5Area">{L('Your area')}</label>
      <select id="v5Area" className="hi-box" style={{ marginBottom: 4 }} value={area} onChange={(e) => setArea(e.target.value)}>
        {V5_AREAS.map((a) => <option key={a} value={a}>{a === 'Bangkok' ? L('All Bangkok') : L(a)}</option>)}
      </select>
      <p style={{ ...smallStyle, marginTop: 0 }}>{L('Shown as an area only, never your exact location.')}</p>
      </>)}
      {isNew && (
        <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 13.5, fontWeight: 700, margin: '4px 0 12px' }}>
          <input type="checkbox" id="v5Age" checked={ageOk} onChange={(e) => setAgeOk(e.target.checked)} style={{ width: 20, height: 20 }} />
          {L('I confirm I am 18 or older')}
        </label>
      )}
      {card?.terms_version !== V5_TERMS_VERSION && <TermsLine L={L} id="v5CardTerms" style={{ marginTop: 4 }} />}
      {notice && <p id="v5CardNotice" role="status" aria-live="polite" style={noteStyle}>{notice}</p>}
      <button type="button" className="primary-cta" id="v5SaveCard" disabled={busy} onClick={save}>{busy ? L('Saving…') : L('Save my card · กริ๊ง!')}</button>
    </div>
  );
}

/** Real, scannable QR (byte mode, error correction M) for a claimed treat code. */
export function V5Qr(props: { value: string; size?: number }) {
  const svg = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(props.value);
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
    return { n: n + 8, d };
  }, [props.value]);
  const size = props.size || 200;
  return (
    <svg role="img" aria-label={tx("QR code")} data-qr={props.value} width={size} height={size} viewBox={`0 0 ${svg.n} ${svg.n}`} shapeRendering="crispEdges" style={{ background: '#fff', borderRadius: 12, display: 'block', margin: '10px auto' }}>
      <path d={svg.d} fill="#0B0A12" />
    </svg>
  );
}

/** Small helper so the app can re-render a sheet once on mount (used for focus on the code box). */
export function useOnce(fn: () => void) {
  const done = useRef(false);
  useEffect(() => {
    if (!done.current) {
      done.current = true;
      fn();
    }
  }, [fn]);
}
