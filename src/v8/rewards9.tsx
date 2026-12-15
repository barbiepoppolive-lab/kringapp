/**
 * 9 Dec polish (founder: the Rewards body under the hero "is shit"): three tidy variants of the part under the purple hero card.
 * ?rwv=1 podium + chips in the hero · ?rwv=2 one prize ladder · ?rwv=3 Bangkok photo cards. No ?rwv = V1 (default since 9 Dec); ?rwv=0 = the old page.
 * Same data, same words and amounts as the current page (no prize amount or rule text is new); the hero, the claim flow and My prizes rows are the same code.
 * Black, blue, pink; gold only for ranks #1-3. No glow.
 */
import { RISING50_ON } from './risingName';
import { useEffect, useState, type ReactNode } from 'react';
import { b9 } from './bal9Strings';
import { Tip } from './V9Info';
import { connTx, connV2 } from './V5Conn';
import type { KxConnMe } from './v5Kx';
import { rv7Tx } from './rv7Strings';
import * as A from './soiApi';
import { d2Tx } from './daily2Strings';
import { FriendIcon } from './d2FriendIcon';
import './rewards9.css';

export type Rwv = 0 | 1 | 2 | 3;
let RWV: Rwv | null = null;
/** read once, at the first Rewards render (the address is rewritten after load, so it is kept for the session) */
export function rwvOf(): Rwv {
  if (RWV !== null) return RWV;
  let v: string | null = null;
  try { v = new URLSearchParams(location.search).get('rwv') || sessionStorage.getItem('kr9_rwv'); } catch { /* private mode */ }
  RWV = v === '0' ? 0 : v === '2' ? 2 : v === '3' ? 3 : 1;   // 9 Dec: V1 (podium + chips) is the default; ?rwv=0 is the old page
  try { if (RWV) sessionStorage.setItem('kr9_rwv', String(RWV)); } catch { /* private mode */ }
  return RWV;
}

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;
const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/app/';
const PH = (n: string) => `${base}media/places/${n}.jpg`;

export function useSaved9(): A.SavedBalance | null {
  const [b, setB] = useState<A.SavedBalance | null>(null);
  useEffect(() => { let off = false; void A.savedBalance().then((r) => { if (!off) setB(r || null); }).catch(() => undefined); return () => { off = true; }; }, []);
  return b;
}

interface P {
  lang: string; ladder: number[]; floor: number; myRank: number | null; week: number; conn: KxConnMe | null; saved: A.SavedBalance | null; prizeN: number;
  /** the real My prizes rows (Claim / Code buttons): empty node when there is none */
  rows: ReactNode; hasRows: boolean; onPrizes?: () => void; onRanking?: () => void;
  /** 15 Dec (Thai tester): the ladder is today's race (daily rules v2), `full` = top seats that need a full friend icon */
  daily?: { full: number } | null;
}

const GiftIc = () => <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="9" width="16" height="11" rx="2" /><path d="M12 9v11M4 13h16M12 9c-1.5-3-5-3.5-5-1.2C7 9 9.5 9 12 9zM12 9c1.5-3 5-3.5 5-1.2C17 9 14.5 9 12 9z" /></svg>;
const BoltIc = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" /></svg>;
const CoinIc = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M9.5 9.2h4a1.7 1.7 0 010 3.4h-4m0-3.4v6.8m0-3.4h4.4a1.7 1.7 0 010 3.4h-4.4" /></svg>;

function totals(P: P) {
  const T = connTx(P.lang, connV2(P.conn));
  const w50raw = P.conn?.w50 || { target: 50, slots: 10, amount: 50, left: 10, mine: false } as NonNullable<KxConnMe['w50']>;
  const w50 = RISING50_ON ? w50raw : { ...w50raw, slots: 0, amount: 0 };   // patch13: Rising 50 is over (daily rewards only)
  const total = P.ladder.reduce((s, n) => s + n, 0) + w50.slots * w50.amount;
  return { T, w50, total, count: P.ladder.length + (w50.amount > 0 ? w50.slots : 0) };   // 15 Dec: a ฿0 Rising prize is not a prize
}

/** "Needs 50 Rings (i)" · optionally with a thin progress bar (33 of 50) */
function Needs9({ P, bar }: { P: P; bar?: boolean }) {
  const { T } = totals(P);
  const pct = Math.max(0, Math.min(100, Math.round((P.week * 100) / Math.max(1, P.floor))));
  if (P.daily) {   // 15 Dec: the daily race rule (locked: the top seats need a new friend who joined and played today), no weekly Rings floor
    const [a, b] = d2Tx(P.lang)('top5', P.daily.full).split('{icon}');
    return <div className="rw9-need" id="rw9Need" data-daily="1"><span>{a}<FriendIcon half full />{b}</span></div>;
  }
  return (
    <div className="rw9-need" id="rw9Need">
      <span>{b9(P.lang)('needs', P.floor)}<Tip lang={P.lang} text={T.weeklyNote(P.floor)} /></span>
      {bar ? <i className="bar" aria-hidden="true"><b style={{ width: `${pct}%` }} /></i> : null}
      {bar ? <em>{P.week} / {P.floor}</em> : null}
    </div>
  );
}

/** the Rising 50 row: same words as the current card */
function Rise9({ P }: { P: P }) {
  const { T, w50 } = totals(P);
  if (!RISING50_ON || !(w50.amount > 0)) return null;   // patch13: no Rising 50 card   // 15 Dec (Thai tester): a "฿0 prize code" card reads like a bug or a trick
  return (
    <div className={`rw9-rise${w50.mine ? ' got' : ''}`} id="rw9Rise" data-left={w50.left}>
      <i aria-hidden="true"><BoltIc /></i>
      <span><b>{T.w50Card(w50.amount)}</b><small>{w50.mine ? T.w50Got : w50.new === false ? T.riseOld : <>{b9(P.lang)('left', w50.left, w50.slots)}<Tip lang={P.lang} text={T.w50Sub(w50.slots, w50.target, w50.left)} /></>}</small></span>
    </div>
  );
}

const Head9 = ({ P, id }: { P: P; id?: string }) => {
  const { T, total, count } = totals(P);
  if (P.daily) { const t = d2Tx(P.lang); return <div className="rw9-hd" id={id} data-daily="1"><h2>{t('title')}</h2><span>{t('prizes', P.ladder.length)}</span></div>; }   // 15 Dec: today's race
  return <div className="rw9-hd" id={id}><h2>{T.prizes}</h2><span>{T.total(total, count)}</span></div>;
};

/** V1 chips, inside the purple hero card */
export function Chips9({ lang, saved, prizeN, hasRows, onPrizes }: { lang: string; saved: A.SavedBalance | null; prizeN: number; hasRows: boolean; onPrizes?: () => void }) {
  const t = rv7Tx(lang);
  return (
    <div className="rw9-chips" id="rw9Chips">
      {saved ? (
        <div className="rw9-chip" id="rw9Race"><i aria-hidden="true"><CoinIc /></i><span><small>{t('savedTitle')}</small><b>{baht(saved.balance_thb)}</b></span></div>
      ) : null}
      <button type="button" className={`rw9-chip pz${prizeN > 0 ? ' on' : ''}`} id="rw9Mine" onClick={onPrizes} data-n={prizeN}>
        <i aria-hidden="true"><GiftIc /></i>
        <span><small>{t('myPrizes')}</small>{prizeN > 0 ? <b>{prizeN}</b> : <b className="z">{hasRows ? '' : '0'}</b>}</span>
      </button>
    </div>
  );
}

const rankSplit = (l: number[]) => ({ top: l.slice(0, 3), rest: l.slice(3) });

/** V1: podium top 3 (#1 gold + bigger) and one slim line for #4 onwards */
function V1({ P }: { P: P }) {
  const { top, rest } = rankSplit(P.ladder);
  const order = [1, 0, 2].filter((i) => top[i] != null);
  return (
    <section className="rw9 v1" id="rw9" data-daily={P.daily ? '1' : undefined}>
      {P.hasRows ? <div className="rw9-rows kx-pzs">{P.rows}</div> : null}
      <Head9 P={P} />
      <div className="rw9-pod" id="rw9Podium">
        {order.map((i) => (
          <div key={i} className={`pc r${i + 1}${P.myRank === i + 1 ? ' me' : ''}`} data-rank={i + 1} data-amount={top[i]}><i>#{i + 1}</i><b>{baht(top[i])}</b></div>
        ))}
      </div>
      {rest.length ? (
        <div className="rw9-rest" id="rw9Rest">
          {rest.map((a, i) => <span key={i} className={P.myRank === i + 4 ? 'me' : ''} data-rank={i + 4} data-amount={a}><i>#{i + 4}</i><b>{baht(a)}</b></span>)}
        </div>
      ) : null}
      <Needs9 P={P} />
      <Rise9 P={P} />
    </section>
  );
}

/** V2: ONE vertical prize ladder: race winnings + My prizes on top, ranks #1..#8, me in pink, thin progress to the seat */
function V2({ P }: { P: P }) {
  const t = rv7Tx(P.lang);
  const mineOnLadder = P.myRank != null && P.myRank >= 1 && P.myRank <= P.ladder.length;
  const you = (
    <li className="you" id="rw9You">
      <i className="bd you">{P.myRank ? `#${P.myRank}` : '#—'}</i>
      <span className="mid"><b>{P.myRank ? t('meRank', String(P.myRank)) : ''}</b><Needs9 P={P} bar /></span>
    </li>
  );
  return (
    <section className="rw9 v2" id="rw9">
      <Head9 P={P} />
      <ul className="rw9-lad" id="rw9Ladder">
        {P.saved ? (
          <li className="top" id="rw9Race"><i className="bd ic"><CoinIc /></i><span className="mid"><b>{t('savedTitle')}</b><small>{b9(P.lang)('paid')}</small></span><em>{baht(P.saved.balance_thb)}</em></li>
        ) : null}
        <li className="top" id="rw9Mine"><i className="bd ic"><GiftIc /></i><span className="mid"><b>{t('myPrizes')}</b><small>{P.prizeN > 0 ? P.prizeN : t('svCodes')}</small></span></li>
        {P.hasRows ? <li className="rows">{P.rows}</li> : null}
        {P.ladder.map((a, i) => (
          <li key={i} className={`r${i + 1 <= 3 ? ' g' : ''}${P.myRank === i + 1 ? ' me' : ''}`} data-rank={i + 1} data-amount={a}><i className="bd">#{i + 1}</i><span className="mid"><i className="pb" aria-hidden="true"><b style={{ width: `${Math.max(6, Math.round((a * 100) / Math.max(1, P.ladder[0] || a)))}%` }} /></i></span><em>{baht(a)}</em></li>
        ))}
        {mineOnLadder ? null : you}
      </ul>
      <Rise9 P={P} />
    </section>
  );
}

/** V3: photo-led. My prizes + race winnings in one row, then one Bangkok photo card per tier */
function V3({ P }: { P: P }) {
  const t = rv7Tx(P.lang);
  const [a, b, c, ...rest] = P.ladder;
  return (
    <section className="rw9 v3" id="rw9" data-daily={P.daily ? '1' : undefined}>
      <div className="rw9-top" id="rw9Top">
        <button type="button" className="mine" id="rw9Mine" onClick={P.onPrizes}><i aria-hidden="true"><GiftIc /></i><span><b>{t('myPrizes')}</b><small>{P.prizeN > 0 ? P.prizeN : t('svCodes')}</small></span></button>
        {P.saved ? <div className="race" id="rw9Race"><small>{t('savedTitle')}</small><b>{baht(P.saved.balance_thb)}</b></div> : null}
      </div>
      {P.hasRows ? <div className="rw9-rows kx-pzs">{P.rows}</div> : null}
      <Head9 P={P} />
      {a != null ? (
        <div className={`ph one${P.myRank === 1 ? ' me' : ''}`} data-rank="1" data-amount={a} style={{ backgroundImage: `url('${PH('tot-rooftop-bar')}')` }}><i>#1</i><b>{baht(a)}</b></div>
      ) : null}
      {b != null ? (
        <div className="pair">
          {[b, c].filter((x) => x != null).map((x, i) => (
            <div key={i} className={`ph two${P.myRank === i + 2 ? ' me' : ''}`} data-rank={i + 2} data-amount={x} style={{ backgroundImage: `url('${PH(i ? 'silom-road' : 'rama-viii-bridge')}')` }}><i>#{i + 2}</i><b>{baht(x as number)}</b></div>
          ))}
        </div>
      ) : null}
      {rest.length ? (
        <div className="ph low" id="rw9Rest" style={{ backgroundImage: `url('${PH('tot-sukhumvit-night')}')` }}>
          {rest.map((x, i) => <span key={i} className={P.myRank === i + 4 ? 'me' : ''} data-rank={i + 4} data-amount={x}><i>#{i + 4}</i><b>{baht(x)}</b></span>)}
        </div>
      ) : null}
      <Needs9 P={P} />
      <Rise9 P={P} />
    </section>
  );
}

export function Rewards9(props: { v: 1 | 2 | 3; P: P }) {
  return props.v === 1 ? <V1 P={props.P} /> : props.v === 2 ? <V2 P={props.P} /> : <V3 P={props.P} />;
}
export type { P as Rewards9Props };
