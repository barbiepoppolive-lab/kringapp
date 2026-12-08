/**
 * 8 Dec "Your prize ticket": ONLY your progress, no sentence. Friend dots (open-ended: they keep going past the minimum, the 4th dot carries a
 * small tick, grey = joined but not active yet) and the pink Invite button. The rule is said once, at the top of the board.
 */
import { rv7Tx } from './rv7Strings';
import type { GateFriend } from './soiApi';

export interface TicketProps {
  lang: string; minF: number;
  /** per-friend rows (m334); null = not live yet → counts only */
  friends: GateFriend[] | null; activeN: number; pendingN: number; onInvite: () => void;
}
const MAX_DOTS = 5;

export function PrizeTicket(p: TicketProps) {
  const t = rv7Tx(p.lang);
  const list = p.friends;
  const act = list ? list.filter((f) => f.active) : [];
  const pend = list ? list.filter((f) => !f.active) : [];
  const nAct = list ? act.length : p.activeN;
  const nPend = list ? pend.length : p.pendingN;
  const ok = nAct >= p.minF;
  const total = Math.min(MAX_DOTS, Math.max(p.minF, nAct + nPend));
  const slots: (GateFriend | 'a' | 'p' | null)[] = [];
  for (let i = 0; i < total; i++) slots.push(i < nAct ? (act[i] || 'a') : i < nAct + nPend ? (pend[i - nAct] || 'p') : null);
  const extra = Math.max(0, nAct + nPend - MAX_DOTS);
  return (
    <section className="pt7" id="bv7Ticket" data-in={ok ? '1' : '0'}>
      <div className="pt7-dots" id="bv7TicketDots" aria-label={`${nAct}`}>
        {slots.map((x, i) => {
          const f = x && typeof x !== 'string' ? x : null;
          const st = x === null ? 'e' : f ? (f.active ? 'a' : 'p') : x;
          return (
            <span key={i} className={`pt7-d ${st}`} style={f && f.photo ? { backgroundImage: `url('${f.photo}')` } : undefined} data-i={i + 1}>
              {f && !f.photo ? (f.name || '?').charAt(0).toUpperCase() : ''}
              {i === p.minF - 1 ? <u className={ok ? 'on' : ''} aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></u> : null}
            </span>
          );
        })}
        {extra > 0 ? <span className="pt7-more">+{extra}</span> : null}
      </div>
      <button type="button" className="pt7-btn" id="bv7TicketInvite" onClick={p.onInvite}>{t('ptInvite')}</button>
    </section>
  );
}
