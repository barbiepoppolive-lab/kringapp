/**
 * Round 11 (founder: how the rules are TOLD was confusing, the rules stay): only TWO ideas on member screens.
 *   "Prize ticket" = the 50 Rings a week. Rings only ever show as filling the ticket ("Prize ticket 33/50", full → "Ticket ✓").
 *   "People" = the score: people you bring to Kring, always with the same plain line
 *     "Friend opens your link = 1 · hearts it = 2 · joins Kring = 25" (numbers from the rules feed, kr8_rv_rules.rv5).
 * Shared by Today's quests (ticket card, people card, Prizes fold) and How to win (three picture cards + one example).
 */
import React, { useState } from 'react';
import type { V3Rules } from './revamp7';
import { rv7Tx } from './rv7Strings';

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;
const S = (d: React.ReactNode, vb = '0 0 24 24') => <svg viewBox={vb} aria-hidden="true">{d}</svg>;
const IcShare = S(<path d="M7 17L17 7M9 7h8v8" />);

/** a ticket shape: filled when the ticket is full, outline when not */
export const TicketIc = ({ full, title }: { full: boolean; title?: string }) => (
  <svg className={`tk7-ic${full ? ' full' : ''}`} viewBox="0 0 24 24" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
    <path d="M3 7.5A1.5 1.5 0 014.5 6h15A1.5 1.5 0 0121 7.5V10a2 2 0 000 4v2.5a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 16.5V14a2 2 0 000-4z" />
    <path className="cut" d="M15 6.5v11" />
  </svg>
);
const IcPeople = S(<><circle cx="9" cy="8.5" r="3.2" /><circle cx="16.5" cy="9.5" r="2.6" /><path d="M3.5 19c0-3.2 2.5-5.5 5.5-5.5s5.5 2.3 5.5 5.5M14.5 14c3 0 5.5 1.8 5.5 5" /></>);
const IcWin = S(<><path d="M7 4h10v4a5 5 0 01-10 0z" /><path d="M7 6H4v1.5A3.5 3.5 0 007.5 11M17 6h3v1.5A3.5 3.5 0 0116.5 11M12 13v4M8.5 20h7" /></>);

export const ticketOf = (rings: number | null | undefined, need: number) => {
  const have = Math.max(0, Math.round(rings ?? 0)); return { have: Math.min(have, need), need, full: have >= need, pct: Math.min(100, Math.round((have * 100) / Math.max(1, need))) };
};

/** the one plain line that explains "people" everywhere it appears */
export function PeopleLine(props: { lang: string; rules: V3Rules }) {
  const t = rv7Tx(props.lang); const r = props.rules.rv5;
  return <p className="tk7-line">{t('tkLine', r.view, r.vheart, r.friend)}</p>;
}

/** a · "Your prize ticket" + the bar + one line */
export function TicketCard(props: { lang: string; rules: V3Rules; rings: number | null }) {
  const t = rv7Tx(props.lang); const k = ticketOf(props.rings, props.rules.seat_min_rings || 50);
  return (
    <section className={`tk7 tk7-card${k.full ? ' full' : ''}`} id="tkTicket">
      <div className="tk7-hd"><TicketIc full={k.full} /><h4>{t('tkYour')}</h4></div>
      {props.rings === null ? null : <>
        <div className="tk7-bar" aria-hidden="true"><i style={{ width: `${k.pct}%` }} /></div>
        <b className="tk7-n">{k.full ? t('tkFull') : t('tkBar', k.have, k.need)}</b>
      </>}
      {k.full ? null : <small className="tk7-sub">{t('tkFill')}</small>}
    </section>
  );
}

/** b · "Your people today: 2 · #12 today" + big Share + the plain line (+ the m317 "1 person / 5 people today" rows) */
export function PeopleCard(props: { lang: string; rules: V3Rules; today: number | null; rank: number | null; onShare: () => void; children?: React.ReactNode }) {
  const t = rv7Tx(props.lang);
  const n = props.today ?? 0;
  return (
    <section className="tk7 tk7-card tk7-people" id="tkPeople">
      <div className="tk7-hd"><i className="tk7-pi">{IcPeople}</i><h4>{props.rank ? t('tkPeopleH', n, props.rank) : t('tkPeopleH0', n)}</h4></div>
      <button type="button" className="tk7-share" id="tkShare" onClick={props.onShare}>{IcShare}{t('bdShare')}</button>
      <PeopleLine lang={props.lang} rules={props.rules} />
      {props.children}
    </section>
  );
}

/** d · Prizes (collapsed by default in Today's quests) */
export function PrizesFold(props: { lang: string; rules: V3Rules; open?: boolean }) {
  const t = rv7Tx(props.lang); const r = props.rules;
  const [open, setOpen] = useState(!!props.open);
  const wp = r.weekly_prizes;
  return (
    <section className={`tk7 tk7-pz${open ? ' open' : ''}`} id="tkPrizes">
      <button type="button" className="tk7-fold" aria-expanded={open} onClick={() => setOpen(!open)}>
        <h4>{t('tkPrizes')}</h4><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open ? (
        <ul className="tk7-pl">
          <li>{t('tkPzDay', r.race.top_thb.map(baht).join(' · '))}</li>
          <li className="dim">{t('tkPzDay10')}</li>
          <li>{t('tkPzWeek', wp.length, `${baht(wp[0] || 0)} … ${baht(wp[wp.length - 1] || 0)}`)}</li>
          <li>{t('tkPzNew', r.rising.slots, baht(r.rising.thb))}</li>
        </ul>
      ) : null}
    </section>
  );
}

/** How to win: three big picture cards (one line each) + one example */
export function HowCards(props: { lang: string; rules: V3Rules }) {
  const t = rv7Tx(props.lang); const r = props.rules; const v = r.rv5; const wp = r.weekly_prizes;
  const day = r.race.top_thb.length ? `${baht(r.race.top_thb[0])}/${r.race.top_thb.slice(1).map((x) => Math.round(x)).join('/')}` : '';
  const week = `${baht(wp[0] || 0)}→${baht(wp[wp.length - 1] || 0)}`;
  const cards: [string, React.ReactNode, string][] = [
    ['1', <TicketIc full key="t" />, t('tkH1', r.seat_min_rings || 50)],
    ['2', IcPeople, t('tkH2', v.view, v.vheart, v.friend)],
    ['3', IcWin, t('tkH3', day, week)],
  ];
  const opened = 12, hearted = 3;
  return (
    <>
      <div className="tk7-how" id="tkHow">
        {cards.map(([n, ic, line]) => (
          <div key={n} className={`tk7-hc c${n}`}><i className="tk7-hi">{ic}</i><span className="tk7-hn">{n}</span><b>{line}</b></div>
        ))}
      </div>
      <p className="tk7-ex" id="tkExample">{t('tkEx', opened, hearted, opened * v.view + hearted * v.vheart, baht(r.race.top_thb[1] || 0))}</p>
    </>
  );
}
