/** Rate Kring (10 Dec 2026, Testers Community feedback). Android app (TWA) only: a small strip above the tab bar after a happy
 *  moment (a reply in chat, a like on a Reel, a better board place, a prize). It asks nothing ("Do you like Kring?" is against
 *  Play's review rules), gives nothing for a rating, and opens the Play Store page only when tapped.
 *  At most once in 30 days, 3 times ever, never before 3 different days of use, never again after "Rate". */
import { useEffect, useRef, useState } from 'react';
import { WIN_EVENT, type WinEvent } from './waves/winShare';
import { RATE_CLAIM_MIN_DAYS, RATE_EVENT, RATE_MIN_DAYS, isTwa, openPlayListing, rateAsked, rateDone, rateDue, rateRead, rateSeenDay, rateWrite } from './playApp';
import './waves/waves.css';

export const RATE_DELAY_MS = 11_000;   // after the 9 s "Send to LINE" win strip, never on top of it

export function rateTx(lang: string) {
  return lang === 'th'
    ? { t: 'ให้คะแนนกริ๊ง! บน Google Play', go: 'ให้คะแนน', x: 'ปิด', row: 'ให้คะแนนกริ๊ง!' }
    : { t: 'Rate Kring on Google Play', go: 'Rate', x: 'Close', row: 'Rate Kring' };
}

/** Tap on "Rate" (strip or the Settings / Me row): never ask again, open the Play Store page. Call straight from the tap. */
export function rateNow(): void {
  rateWrite(rateDone(rateRead()));
  openPlayListing();
}

export function RateStrip(props: { lang: string; blocked: boolean; enabled?: boolean }) {
  const on = props.enabled ?? isTwa();
  const [show, setShow] = useState(false);
  const blockedRef = useRef(props.blocked);
  blockedRef.current = props.blocked;
  const timer = useRef<number | null>(null);
  const minDays = useRef(RATE_MIN_DAYS);
  useEffect(() => {
    if (!on) return undefined;
    rateWrite(rateSeenDay(rateRead(), Date.now()));
    const tryShow = (left: number) => {
      timer.current = window.setTimeout(() => {
        const busy = blockedRef.current || !!document.getElementById('winShare');
        if (busy) { if (left > 0) tryShow(left - 1); else timer.current = null; return; }
        const m = rateRead();
        if (!rateDue(m, Date.now(), minDays.current)) return;
        rateWrite(rateAsked(m, Date.now()));
        setShow(true);
      }, RATE_DELAY_MS);
    };
    const moment = (e: Event) => {
      const k = (e as CustomEvent<WinEvent | string>).detail;
      const kind = typeof k === 'string' ? k : k?.kind;
      if (kind !== 'reply' && kind !== 'liked' && kind !== 'board' && kind !== 'prize' && kind !== 'claim') return;   // Rings alone are not a moment
      // 24 Dec: a daily-task claim is a moment too, from the first day; it waits (up to ~4 min) for the tasks sheet to close
      const md = kind === 'claim' ? RATE_CLAIM_MIN_DAYS : RATE_MIN_DAYS;
      if (timer.current || !rateDue(rateRead(), Date.now(), md)) return;
      minDays.current = md;
      tryShow(kind === 'claim' ? 20 : 3);
    };
    window.addEventListener(WIN_EVENT, moment);
    window.addEventListener(RATE_EVENT, moment);
    return () => {
      window.removeEventListener(WIN_EVENT, moment);
      window.removeEventListener(RATE_EVENT, moment);
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [on]);
  useEffect(() => { if (!show) return undefined; const t = window.setTimeout(() => setShow(false), 15_000); return () => window.clearTimeout(t); }, [show]);
  if (!on || !show || props.blocked) return null;
  const tx = rateTx(props.lang);
  return (
    <div className="wv-win wv-rate" id="rateStrip" role="status" lang={props.lang === 'th' ? 'th' : 'en'}>
      <span className="wv-rate-star" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6-4.4-4.2 6-.8z" /></svg>
      </span>
      <span className="wv-win-t">{tx.t}</span>
      <button type="button" className="wv-win-go wv-rate-go" id="rateStripGo" onClick={() => { setShow(false); rateNow(); }}>{tx.go}</button>
      <button type="button" className="wv-win-x" id="rateStripX" aria-label={tx.x} onClick={() => setShow(false)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}
