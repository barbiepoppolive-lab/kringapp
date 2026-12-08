/**
 * 8 Dec "Your prize ticket" (founder: the weekly rule must be obvious, and inviting the natural next step).
 * Two reads, one card: Rings this week (a plain bar to the 50) and friends this week as an OPEN-ENDED count with dots that keep going past
 * the minimum (the 4th dot carries a small "prize unlocked" tick). Joined-but-not-active friends are grey dots with "needs Daily set (2/3 days)".
 * One pink "Invite a friend" button in every state; it opens the app's own share flow (kr8:sharelink → V5ShareWin).
 */
import { rv7Tx } from './rv7Strings';
import type { GateFriend } from './soiApi';

export interface TicketProps {
  lang: string; rings: number; need: number; minF: number; activeDays: number;
  /** per-friend rows (m334); null = not live yet → counts only */
  friends: GateFriend[] | null; activeN: number; pendingN: number;
  inviterRings: number; postRings: number; onInvite: () => void;
}
const MAX_DOTS = 12;

export function PrizeTicket(p: TicketProps) {
  const t = rv7Tx(p.lang);
  const list = p.friends;
  const act = list ? list.filter((f) => f.active) : [];
  const pend = list ? list.filter((f) => !f.active) : [];
  const nAct = list ? act.length : p.activeN;
  const nPend = list ? pend.length : p.pendingN;
  const ringsOk = p.rings >= p.need; const friendsOk = nAct >= p.minF;
  const total = Math.min(MAX_DOTS, Math.max(p.minF, nAct + nPend));
  const slots: (GateFriend | 'a' | 'p' | null)[] = [];
  for (let i = 0; i < total; i++) slots.push(i < nAct ? (act[i] || 'a') : i < nAct + nPend ? (pend[i - nAct] || 'p') : null);
  const extra = Math.max(0, nAct + nPend - MAX_DOTS);
  const notes = pend.slice(0, 2).map((f) => t('ptNeeds', f.name || t('ptFriend'), Math.min(f.days, p.activeDays), p.activeDays));
  const line = ringsOk && friendsOk ? t('ptIn', p.inviterRings, p.postRings) : friendsOk ? t('ptFMin', p.inviterRings, p.postRings) : '';
  const pct = Math.min(100, Math.round((Math.max(0, p.rings) / Math.max(1, p.need)) * 100));
  return (
    <section className="pt7" id="bv7Ticket" data-in={ringsOk && friendsOk ? '1' : '0'}>
      <h3 className="pt7-h">{ringsOk && friendsOk ? t('ptYes') : t('ptH')}</h3>
      <div className="pt7-r">
        <span className="pt7-l">{t('ptRings')}</span><b className="pt7-v">{p.rings}/{p.need}</b>
        <span className="pt7-bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /></span>
      </div>
      <div className="pt7-r pt7-fr">
        <span className="pt7-l">{t('ptFriends')}</span><b className="pt7-v" id="bv7TicketF">{nAct}</b>
      </div>
      <div className="pt7-dots" id="bv7TicketDots">
        {slots.map((x, i) => {
          const st = x === null ? 'e' : (typeof x === 'string' ? (x === 'a' ? 'a' : 'p') : x.active ? 'a' : 'p');
          const f = x && typeof x !== 'string' ? x : null;
          return (
            <span key={i} className={`pt7-d ${st}`} style={f && f.photo ? { backgroundImage: `url('${f.photo}')` } : undefined} data-i={i + 1}>
              {f && !f.photo ? (f.name || '?').charAt(0).toUpperCase() : ''}
              {i === p.minF - 1 ? <><u className={nAct >= p.minF ? 'on' : ''} aria-hidden="true">✓</u><small>{t('ptTick')}</small></> : null}
            </span>
          );
        })}
        {extra > 0 ? <span className="pt7-more">+{extra}</span> : null}
      </div>
      {notes.length ? <p className="pt7-need" id="bv7TicketNeed">{notes.join(' · ')}</p> : nPend > 0 ? <p className="pt7-need">{t('tkOnWay', nPend)}</p> : null}
      {line ? <p className="pt7-in" id="bv7TicketIn">{line}</p> : null}
      <p className="pt7-fine">{t('ptNote', p.activeDays)}</p>
      <button type="button" className="pt7-btn" id="bv7TicketInvite" onClick={p.onInvite}>{t('ptInvite')}</button>
    </section>
  );
}
