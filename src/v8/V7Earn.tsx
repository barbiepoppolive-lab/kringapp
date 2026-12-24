/**
 * Round 12 (founder: Rings back everywhere, no "prize ticket" term): Rings show as "33/50 Rings this week" with the Rings mark.
 * Round 11 (founder: how the rules are TOLD was confusing, the rules stay): only TWO ideas on member screens.
 *   "Prize ticket" = the 50 Rings a week. Rings only ever show as filling the ticket ("Prize ticket 33/50", full → "Ticket ✓").
 *   "People" = the score: people you bring to Kring, always with the same plain line
 *     "Friend opens your link = 1 · hearts it = 2 · joins Kring = 25" (numbers from the rules feed, kr8_rv_rules.rv5).
 * Shared by Today's quests (ticket card, people card, Prizes fold) and How to win (three picture cards + one example).
 */
import { useBackLayerOver } from './backStack';
import React, { useState } from 'react';
import { paidPrizes, type V3Rules } from './revamp7';
import { rv7Tx } from './rv7Strings';
import { ParrotAv, type Parrot } from './V5Help';
import { cashMinDefault } from './d2Switch';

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
  return <p className="tk7-line">{t('tkLine', props.rules.post.reel, props.rules.heart.member, r.friend)}</p>;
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
          <li className="pay" id="tkPay">{t('tkPay', baht(PAY_STEP), baht(r.cashout_min_thb || cashMinDefault()))}</li>
          <li>{t('tkPzWeek', wp.length, `${baht(wp[0] || 0)} … ${baht(wp[wp.length - 1] || 0)}`)}</li>
          <li className="dim">{t('tkH1', r.seat_min_rings || 50, mf, r.rv5.active_days || 1)}</li>
          <li>{t('tkPzNew', r.rising.slots, baht(r.rising.thb), r.rising.rings)}</li>
        </ul>
      ) : null}
    </section>
  );
}

/** round 21 (founder): open · heart · join as tiny parrot scenes (Mango peeking 👀 · Kaew with 💗 · both celebrating 🎉) */
export function ParrotPts(props: { lang: string; rules: V3Rules; onShare?: () => void; compact?: boolean }) {
  const t = rv7Tx(props.lang); const v = props.rules.rv5;
  const rows: [React.ReactNode, string, number, string][] = [
    [<><ParrotAv p="mango" size={30} /><i className="pp7-e">📸</i></>, t('bdP1'), props.rules.post.reel, 'reel'],   // round 23: Rings only
    [<><ParrotAv p="kaew" size={30} /><i className="pp7-e">💗</i></>, t('bdP2'), props.rules.heart.member, 'heart'],
    [<><ParrotAv p="mango" size={26} /><ParrotAv p="kaew" size={26} /><i className="pp7-e">🎉</i></>, t('bdP3'), v.friend, 'join'],
  ];
  if (props.compact) return (
    <span className="pp7-row" id="tkPtsScenes">{rows.map(([av, , n, k]) => <span key={k} className="pp7-c" data-k={k}><span className="pp7-av">{av}</span><b>+{n}</b></span>)}</span>
  );
  return (
    <div className="pp7" id="bv7PtsScenes">
      {rows.map(([av, l, n, k]) => (
        <div key={k} className="pp7-l" data-k={k}><span className="pp7-av">{av}</span><span className="pp7-t">{l}</span><b>+{n}</b>
          {props.onShare ? <button type="button" className="rb7-hs" onClick={props.onShare}>{t('share')}</button> : null}</div>
      ))}
    </div>
  );
}

type HowK = 'q' | 'e' | 'w';
/** round 21 (founder): each How to win card opens a short parrot sheet — Mango for numbers, Kaew for the friendly part,
 *  one tiny example, one button to the matching action. Every number comes from the rules config. */
export function HowSheet(props: { lang: string; rules: V3Rules; k: HowK; onClose: () => void; onShare: () => void; onToday: () => void }) {
  useBackLayerOver(true, props.onClose);
  const t = rv7Tx(props.lang); const r = props.rules; const v = r.rv5; const wp = paidPrizes(r.weekly_prizes);
  const step = PAY_STEP; const saved = (r.cashout_min_thb || cashMinDefault()) + Math.round(step * 0.6);
  const paidNow = Math.floor(saved / step) * step;
  const B = (p: Parrot, txt: string, ex?: boolean) => (
    <div className={`hs7-b${ex ? ' ex' : ''}`} data-parrot={p}>{ex ? null : <ParrotAv p={p} size={34} />}<span lang={props.lang}>{txt}</span></div>
  );
  const body: Record<HowK, [string, React.ReactNode, string, () => void]> = {
    q: [t('shQT'), <>{B('mango', t('shQ1', r.seat_min_rings || 50, v.min_friends || 4, v.active_days || 1))}{B('kaew', t('shQ2', v.active_days || 1))}{B('kaew', t('shQEx'), true)}</>, t('shQBtn'), props.onShare],
    e: [t('shET'), <>{B('mango', t('shE1', r.post.reel))}{B('kaew', t('shE2', r.heart.member))}<div className="hs7-b both" data-parrot="both"><ParrotAv p="mango" size={30} /><ParrotAv p="kaew" size={30} /><span lang={props.lang}>{t('shE3', v.friend)}</span></div>{B('mango', t('shEEx', 2 * r.post.reel + 6 * r.heart.member + v.friend), true)}</>, t('shEBtn'), props.onShare],
    w: [t('shWT'), <>{B('mango', t('shW1', r.race.top_thb.map(baht).join(' · ')))}{B('mango', t('shW2', wp.length, `${baht(wp[0] || 0)} → ${baht(wp[wp.length - 1] || 0)}`))}{B('kaew', t('shW3', baht(step)))}{B('kaew', t('shWEx', baht(saved), baht(paidNow), baht(saved - paidNow)), true)}</>, t('shWBtn'), props.onToday],
  };
  const [title, bubbles, btn, go] = body[props.k];
  return (
    <div className="hs7-scrim" id="howSheet" data-k={props.k} onClick={props.onClose}>
      <div className="hs7" role="dialog" aria-label={title} lang={props.lang} onClick={(e) => e.stopPropagation()}>
        <span className="hs7-grab" />
        <h3>{title}</h3>
        <div className="hs7-bs">{bubbles}</div>
        <button type="button" className="hs7-go" id="howSheetGo" onClick={() => { props.onClose(); go(); }}>{btn}</button>
      </div>
    </div>
  );
}

/** How to win: three big picture cards (one line each); round 21: each card opens its parrot sheet */
export function HowCards(props: { lang: string; rules: V3Rules; onShare?: () => void; onToday?: () => void }) {
  const t = rv7Tx(props.lang); const r = props.rules; const v = r.rv5; const wp = paidPrizes(r.weekly_prizes);
  const [open, setOpen] = useState<HowK | null>(null);
  const day = r.race.top_thb.length ? `${baht(r.race.top_thb[0])}/${r.race.top_thb.slice(1).map((x) => Math.round(x)).join('/')}` : '';
  const week = `${baht(wp[0] || 0)}→${baht(wp[wp.length - 1] || 0)}`;
  const cards: [HowK, string, React.ReactNode, React.ReactNode][] = [
    ['q', '1', IcPeople, <><b>{t('hcFriendA', v.friend || 25)}</b><small className="tk7-hsm">{t('tkH1', r.seat_min_rings || 50, v.min_friends || 4, v.active_days || 1)}</small></>],   // round 25: unlimited reward first, the claim rule smaller
    ['e', '2', IcPeople, <><b>{t('shET')}</b><ParrotPts lang={props.lang} rules={r} compact /></>],
    ['w', '3', IcWin, <b>{t('tkH3', day, week)}</b>],
  ];
  return (
    <>
      <div className="tk7-how" id="tkHow">
        {cards.map(([k, n, ic, line]) => (
          <button type="button" key={n} className={`tk7-hc c${n}`} data-k={k} onClick={() => setOpen(k)}><i className="tk7-hi">{ic}</i><span className="tk7-hn">{n}</span>
            <span className="tk7-hl">{line}</span><svg className="tk7-hgo" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></button>
        ))}
      </div>
      {open ? <HowSheet lang={props.lang} rules={r} k={open} onClose={() => setOpen(null)} onShare={props.onShare || (() => undefined)} onToday={props.onToday || (() => undefined)} /> : null}
    </>
  );
}
