/**
 * Round 12 (founder: Rings back everywhere, no "prize ticket" term): Rings show as "33/50 Rings this week" with the Rings mark.
 * Round 11 (founder: how the rules are TOLD was confusing, the rules stay): only TWO ideas on member screens.
 *   "Prize ticket" = the 50 Rings a week. Rings only ever show as filling the ticket ("Prize ticket 33/50", full → "Ticket ✓").
 *   "People" = the score: people you bring to Kring, always with the same plain line
 *     "Friend opens your link = 1 · hearts it = 2 · joins Kring = 25" (numbers from the rules feed, kr8_rv_rules.rv5).
 * Shared by Today's quests (ticket card, people card, Prizes fold) and How to win (three picture cards + one example).
 */
import React, { useState } from 'react';
import { paidPrizes, type V3Rules } from './revamp7';
import { rv7Tx } from './rv7Strings';
import { RingsMark } from './IconRail';

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;
/** m319: the Sunday payout pays the prize balance in steps of this many baht (kr8_rings_config rv_cashout_step) */
export const PAY_STEP = 50;
const S = (d: React.ReactNode, vb = '0 0 24 24') => <svg viewBox={vb} aria-hidden="true">{d}</svg>;

export const IcPeople = S(<><circle cx="9" cy="8.5" r="3.2" /><circle cx="16.5" cy="9.5" r="2.6" /><path d="M3.5 19c0-3.2 2.5-5.5 5.5-5.5s5.5 2.3 5.5 5.5M14.5 14c3 0 5.5 1.8 5.5 5" /></>);
const IcWin = S(<><path d="M7 4h10v4a5 5 0 01-10 0z" /><path d="M7 6H4v1.5A3.5 3.5 0 007.5 11M17 6h3v1.5A3.5 3.5 0 0116.5 11M12 13v4M8.5 20h7" /></>);

/** round 12: the weekly Rings toward the prize gate (shown as "33/50 Rings this week", pink when full) */
export const ringsOf = (rings: number | null | undefined, need: number) => {
  // round 13 (founder): 50 is a minimum to qualify, never a limit — `have` is the true number; the bar fills at `need` and stays full
  const have = Math.max(0, Math.round(rings ?? 0)); return { have, need, full: have >= need, pct: Math.min(100, Math.round((have * 100) / Math.max(1, need))) };
};

/** the one plain line that explains "people" everywhere it appears */
export function PeopleLine(props: { lang: string; rules: V3Rules }) {
  const t = rv7Tx(props.lang); const r = props.rules.rv5;
  return <p className="tk7-line">{t('tkLine', r.view, r.vheart, r.friend)}</p>;
}

/** d · Prizes (collapsed by default in Today's quests) */
export function PrizesFold(props: { lang: string; rules: V3Rules; open?: boolean }) {
  const t = rv7Tx(props.lang); const r = props.rules;
  const [open, setOpen] = useState(!!props.open);
  const wp = paidPrizes(r.weekly_prizes);   // round 17: last NON-zero prize
  const mf = r.rv5.min_friends || 4;
  return (
    <section className={`tk7 tk7-pz${open ? ' open' : ''}`} id="tkPrizes">
      <button type="button" className="tk7-fold" aria-expanded={open} onClick={() => setOpen(!open)}>
        <h4>{t('tkPrizes')}</h4><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open ? (
        <ul className="tk7-pl">
          <li>{t('tkPzDay', r.race.top_thb.map(baht).join(' · '))}</li>
          <li className="dim">{t('tkPzDay10')}</li>
          <li className="pay" id="tkPay">{t('tkPay', baht(PAY_STEP), baht(r.cashout_min_thb || 100))}</li>
          <li>{t('tkPzWeek', wp.length, `${baht(wp[0] || 0)} … ${baht(wp[wp.length - 1] || 0)}`, r.seat_min_rings || 50, mf)}</li>
          <li className="dim">{t('tkH1', r.seat_min_rings || 50, mf, r.rv5.active_days || 3)}</li>
          <li className="dim">{t('tkActLine', r.rv5.active_days || 3)}</li>
          <li>{t('tkPzNew', r.rising.slots, baht(r.rising.thb), r.rising.rings)}</li>
        </ul>
      ) : null}
    </section>
  );
}

/** How to win: three big picture cards (one line each) + one example */
export function HowCards(props: { lang: string; rules: V3Rules }) {
  const t = rv7Tx(props.lang); const r = props.rules; const v = r.rv5; const wp = paidPrizes(r.weekly_prizes);
  const day = r.race.top_thb.length ? `${baht(r.race.top_thb[0])}/${r.race.top_thb.slice(1).map((x) => Math.round(x)).join('/')}` : '';
  const week = `${baht(wp[0] || 0)}→${baht(wp[wp.length - 1] || 0)}`;
  const cards: [string, React.ReactNode, string][] = [
    ['1', <RingsMark key="r" />, t('tkH1', r.seat_min_rings || 50, v.min_friends || 4, v.active_days || 3)],
    ['2', IcPeople, t('tkH2', v.view, v.vheart, v.friend)],
    ['3', IcWin, t('tkH3', day, week)],
  ];
  const opened = 12, hearted = 3;
  return (
    <>
      <div className="tk7-how" id="tkHow">
        {cards.map(([n, ic, line]) => (
          <div key={n} className={`tk7-hc c${n}`}><i className="tk7-hi">{ic}</i><span className="tk7-hn">{n}</span>
            <span className="tk7-hl"><b>{line}</b>{n === '3' ? <small id="tkHowPay">{t('tkPay', baht(PAY_STEP), baht(r.cashout_min_thb || 100))}</small> : null}</span></div>
        ))}
      </div>
      <p className="tk7-ex" id="tkExample">{t('tkEx', opened, hearted, opened * v.view + hearted * v.vheart, baht(r.race.top_thb[1] || 0), r.seat_min_rings || 50, hearted * v.vheart, v.vheart)}</p>
    </>
  );
}
