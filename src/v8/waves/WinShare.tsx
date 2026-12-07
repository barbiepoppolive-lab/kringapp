/** Wave 1 (8 Dec 2026): after a win (Rings earned, prize, board place, answer liked) a small strip above the tab bar offers
 *  "Send to LINE" with the member's own invite link. At most 3 a day, 10 minutes apart, never over an open sheet. */
import { useEffect, useRef, useState } from 'react';
import { wl, wt } from './strings';
import { WIN_EVENT, winDue, winNext, winRead, winWrite, type WinEvent } from './winShare';
import './waves.css';

export function WinShare(props: { lang: string; blocked: boolean; onSend: (text: string, kind: string) => void }) {
  const [win, setWin] = useState<WinEvent | null>(null);
  const timer = useRef<number | null>(null);
  const blockedRef = useRef(props.blocked);
  blockedRef.current = props.blocked;
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<WinEvent>).detail;
      if (!d || blockedRef.current) return;
      const now = Date.now();
      const memo = winRead();
      if (!winDue(memo, now)) return;
      winWrite(winNext(memo, now));
      setWin(d);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setWin(null), 9000);
    };
    window.addEventListener(WIN_EVENT, on);
    return () => { window.removeEventListener(WIN_EVENT, on); if (timer.current) window.clearTimeout(timer.current); };
  }, []);
  if (!win || props.blocked) return null;
  const L = wl(props.lang);
  const n = win.n ?? 0;
  const title = win.kind === 'prize' ? wt(L, 'winPrize') : win.kind === 'board' ? wt(L, 'winBoard', { n }) : win.kind === 'liked' ? wt(L, 'winLiked')
    : n > 0 ? wt(L, 'winRing', { n }) : wt(L, 'winRingOne');
  const msg = win.kind === 'prize' ? wt(L, 'winMsgPrize') : win.kind === 'board' ? wt(L, 'winMsgBoard', { n }) : win.kind === 'liked' ? wt(L, 'winMsgLiked') : wt(L, 'winMsgRing');
  return (
    <div className="wv-win" id="winShare" role="status" lang={L} data-kind={win.kind}>
      <span className="wv-win-t">{title}</span>
      <button type="button" className="wv-win-go" id="winShareLine" onClick={() => { props.onSend(msg, win.kind); setWin(null); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3C6.5 3 2 6.6 2 11c0 3.9 3.5 7.2 8.3 7.9.3.1.8.2.9.5.1.3.1.7 0 1l-.1.9c0 .3-.2 1 .9.5s5.9-3.5 8-6C21.4 14.2 22 12.7 22 11c0-4.4-4.5-8-10-8Z" /></svg>
        {wt(L, 'winSend')}
      </button>
      <button type="button" className="wv-win-x" aria-label={wt(L, 'winClose')} onClick={() => setWin(null)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}
