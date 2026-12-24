/**
 * 10 Dec (founder-approved): the prize entry lives INSIDE the weekly board's "More" panel.
 * "Prize entry N/4" · a row of friend faces (blue ✓ = counts, pink ⏳ = joined, still needs 1 daily mission) · + slots that run past 4
 * · one line "4 friends unlock prize money · every friend after that = +25 Rings" · pink Invite button.
 * Never "you need 4 friends to win": 4 is only the minimum entry for prize money, members keep inviting.
 */
import { useBackLayer } from './backStack';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { rv7Tx } from './rv7Strings';
import type { GateFriend } from './soiApi';

export interface TicketProps {
  lang: string; minF: number; friendR: number;
  /** per-friend rows (kr8_gate_friends_me); null = not loaded → counts only */
  friends: GateFriend[] | null; activeN: number; pendingN: number; onInvite: () => void;
}
const MAX_FACES = 6;

/** the small badge on the More button: "3/4", or "✓" once the prize money is unlocked */
export function ticketBadge(n: number, minF: number): string { return n >= minF ? '✓' : `${n}/${minF}`; }

export function PrizeTicket(p: TicketProps) {
  const t = rv7Tx(p.lang);
  const list = p.friends;
  const act = list ? list.filter((f) => f.active) : [];
  const pend = list ? list.filter((f) => !f.active) : [];
  const nAct = list ? act.length : p.activeN;
  const nPend = list ? pend.length : p.pendingN;
  const ok = nAct >= p.minF;
  const faces: (GateFriend | 'a' | 'p')[] = [
    ...(list ? act : Array.from({ length: nAct }, () => 'a' as const)),
    ...(list ? pend : Array.from({ length: nPend }, () => 'p' as const)),
  ];
  const shown = faces.slice(0, MAX_FACES);
  const extra = faces.length - shown.length;
  // + slots keep going past the minimum: always at least one, and the row reads as open-ended (4 is the start, not the cap)
  const plus = extra > 0 ? 1 : Math.max(1, p.minF + 2 - shown.length);
  const [open, setOpen] = useState<GateFriend | null>(null);
  useBackLayer(!!open, () => setOpen(null));
  const nudge = (f: GateFriend) => {
    const msg = t('ptNudgeMsg', f.name || '');
    try { if (navigator.share) { void navigator.share({ text: msg }); } else { void navigator.clipboard?.writeText(msg); } } catch { /* */ }
    setOpen(null);
  };
  return (
    <section className="pt9" id="bv7Ticket" data-in={ok ? '1' : '0'}>
      <h4 className="pt9-h" id="bv7TicketHead">{t('ptEntry', nAct, p.minF)}</h4>
      <div className="pt9-row" id="bv7TicketDots" aria-label={`${nAct}/${p.minF}`}>
        {shown.map((x, i) => {
          const f = typeof x === 'string' ? null : x;
          const on = f ? f.active : x === 'a';
          const inner = (
            <>
              {f && !f.photo ? (f.name || '?').charAt(0).toUpperCase() : ''}
              {on ? <u className="on" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></u> : <u className="wait" aria-hidden="true">⏳</u>}
            </>
          );
          const st = f?.photo ? { backgroundImage: `url('${f.photo}')` } : undefined;
          return !on && f
            ? <button type="button" key={i} className="pt9-f p" style={st} aria-label={t('ptWaitT', f.name || '')} onClick={() => setOpen(f)}>{inner}</button>
            : <span key={i} className={`pt9-f ${on ? 'a' : 'p'}`} style={st} title={f?.name || undefined}>{inner}</span>;
        })}
        {extra > 0 ? <span className="pt9-more">+{extra}</span> : null}
        {Array.from({ length: plus }, (_, i) => (
          <button type="button" key={`e${i}`} className="pt9-f e" aria-label={t('ptInvite')} onClick={p.onInvite}>+</button>
        ))}
      </div>
      <p className="pt9-l" id="bv7TicketLine">{t('ptUnlock', p.minF, p.friendR).split(' · ').map((x, i) => <span key={i}>{i ? x : `${x}\u00a0·\u00a0`}</span>)}</p>
      <button type="button" className="pt9-btn" id="bv7TicketInvite" onClick={p.onInvite}>{t('ptInviteR', p.friendR)}</button>
      {open ? createPortal(
        <div className="pv7-layer" lang={p.lang}>
          <div className="pv7-shade" onClick={() => setOpen(null)} />
          <div className="pv7-sheet rv7-grow pt7-sheet" role="dialog" aria-label={t('ptWaitT', open.name || '')}>
            <span className="pt7-sface" style={open.photo ? { backgroundImage: `url('${open.photo}')` } : undefined} />
            <h3>{t('ptWaitT', open.name || '')}</h3>
            <p>{t('ptWaitS')}</p>
            <button type="button" className="pt7-btn pt7-nudge" id="bv7Nudge" onClick={() => nudge(open)}>{t('ptNudge', open.name || '')}</button>
          </div>
        </div>, document.body) : null}
    </section>
  );
}
