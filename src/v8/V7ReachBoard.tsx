/**
 * Round 10 (founder-approved "Tasks get you in, reach wins it"): the podium + list, built like the live board members know
 * (V5KxRanking: #2 · #1 raised · #3, big real photos, prize under each, slim rows, a prize line, my row pinned with one button) in the
 * revamp colours. The order is by people.
 * Round 12 (founder: Rings back): every row and podium card shows two small stats after the name, [people] 18 · [Rings] 42 (this
 * week's Rings; pink at the weekly gate). The pinned row reads "You · [people] 2 · [Rings] 33/50" + Share.
 * Round 13c (founder): every row is one clean line (rank · photo · name · people · Rings · prize/+Rings): no "N more to pass" line, no bar.
 */
import type React from 'react';
import { RingsMark } from './IconRail';
import { rv7Tx } from './rv7Strings';
import { ParrotPts } from './V7Earn';
import type { V3Rules } from './revamp7';

/** wr = their Rings this week (null when unknown) */
export interface ReachRow { id: string; rank: number; name: string; photo: string | null; people: number; thb: number; rings: number; me: boolean; move?: number | null; isNew?: boolean; wr?: number | null; needs?: boolean; needText?: string | null;
  /** round 21: weekly gate progress while NOT qualified (Rings r/rn · friends f/fn), shown as icons only; rt = Rings today (Daily) */
  q?: { r: number; rn: number; f: number; fn: number } | null; rt?: number | null;
  /** round 23: this week's NEW friends as 4 circles (photo dim = joined, bright = stayed 3 task days); undefined = no circles */
  fc?: { photos: { photo: string | null; stayed: boolean }[]; n: number; stayed: number } }

const Crown = () => (
  <svg className="rb7-crown" viewBox="0 0 40 26" aria-hidden="true"><path d="M3 22l3-15 9 8 5-12 5 12 9-8 3 15z" /><circle cx="6" cy="6" r="2.6" /><circle cx="20" cy="2.8" r="2.6" /><circle cx="34" cy="6" r="2.6" /></svg>
);
const ShareIc = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
);
const Lock = () => <svg className="rb7-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>;
const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;

export function ReachBoard(props: { lang: string; rows: ReachRow[]; paid: number; lineLabel: string; onPerson: (id: string) => void;
  me: ReachRow | null; emptyText: string; onShare: () => void; loading?: boolean;
  /** my Rings this week for the pinned row; need = the weekly gate (Rings turn pink at it) */
  myRings?: { have: number; need: number; full: boolean } | null; need: number;
  /** hotfix A (6 Dec, live): fewer than 3 on the board → an empty podium with the prizes, how to get points, last week's real winners */
  /** round 17: my friends joined this week (pinned row) · fillUnder = fewer than the paid ranks: how to get points + last week under the list */
  myFriends?: { have: number; need: number } | null; fillUnder?: boolean;
  seatThb?: number[]; pts?: { view: number; vheart: number; friend: number }; lastWin?: { id: string; name: string; photo: string | null; thb: number }[] | null;
  /** round 21: the parrot scenes for How to get points */
  rules?: V3Rules;
  /** round 23: weekly board (prize pills ✓ only with 4/4 stayed friends); nudge = the member's own bottom-bar line; myFc = my circles */
  week?: boolean; nudge?: React.ReactNode; myFc?: { photos: { photo: string | null; stayed: boolean }[]; n: number; stayed: number } }) {
  const t = rv7Tx(props.lang);
  const { rows, paid } = props;
  const at = (r: number) => rows.find((x) => x.rank === r);
  // round 23 (founder): ONE number, Kring Rings. Every row: rank · photo · name · 4 friend circles · big Rings · prize pill.
  // Weekly pill: filled ✓ once 4/4 friends stayed, an outline pill with the same amount until then (the circles show what's missing).
  const prizeOf = (x: ReachRow) => (x.thb > 0 ? baht(x.thb) : null);
  const minF = props.myFriends?.need ?? 4;
  const qual = (x: ReachRow) => !props.week || ((x.fc ? x.fc.stayed >= minF : !x.needs) );   // 8 Dec: Prize ✓ = the friend minimum only (what kr8_week_qualifies pays in revamp weeks)
  const pill = (x: ReachRow, cls: string) => (x.thb > 0 ? <em className={`${cls} rb7-pill ${qual(x) ? 'fill' : 'out'}`}>{props.week && !qual(x) ? <Lock /> : null}{baht(x.thb)}</em> : null);
  // round 25 (founder): friends are never "4": 👥 N (new friends this week, no cap), pink once 4+ stayed; up to 3 photos stacked, no empty dots
  const circles = (fc: { photos: { photo: string | null; stayed: boolean }[]; n: number; stayed: number } | undefined, cls = '') => (fc ? (
    <span className={`rb7-fc${cls}${fc.stayed >= 4 ? ' ok' : ''}`} aria-label={`${fc.n}`}><b className="rb7-fcm">👥 {fc.n}</b>
      {fc.photos.filter((f) => f.photo).slice(0, 3).map((f, i) => <i key={i} className={f.stayed ? 'st' : 'jn'} style={{ backgroundImage: `url('${f.photo}')` }} />)}</span>
  ) : null);
  const score = (x: ReachRow, cls: string) => <b className={cls}><RingsMark />{x.people}</b>;
  const needs = (x: ReachRow) => circles(x.fc, ' pod');
  const stats = (x: ReachRow) => score(x, 'rb7-big');
  const badges = (x: ReachRow) => (
    <>{x.move && x.move > 0 ? <i className="rb7-b up">▲{x.move}</i> : null}{x.isNew ? <i className="rb7-b nw">{t('bdNew')}</i> : null}{props.week && qual(x) ? <i className="rb7-chip">{t('ptChip')}</i> : null}</>
  );
  const row = (x: ReachRow) => {
    return (
      <div key={x.id} className={`rb7-row${x.me ? ' me' : ''}${x.rank > paid ? ' plain' : ''}`} data-rank={x.rank}>
        <span className="rb7-n">{x.rank}</span>
        <button type="button" className="rb7-av" onClick={() => props.onPerson(x.id)} aria-label={x.name}
          style={x.photo ? { backgroundImage: `url('${x.photo}')` } : undefined}>{x.photo ? '' : (x.name || '?').charAt(0).toUpperCase()}</button>
        <span className="rb7-mid">
          <span className="rb7-nm"><b>{x.me ? t('you') : x.name}</b>{badges(x)}</span>
          {circles(x.fc)}
        </span>
        <span className="rb7-end">
          {score(x, 'rb7-pt')}
          {prizeOf(x) ? pill(x, 'thb') : null}
        </span>
      </div>
    );
  };
  const Sil = () => <svg className="rb7-sil" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="15" r="7" /><path d="M7 36c1.5-7.5 6.8-11 13-11s11.5 3.5 13 11z" /></svg>;
  const fewRows = !props.loading && rows.length < 3;
  const howLast = (
    <>
      <div className="rb7-how" id="bv7HowPts">
        <h4>{t('bdHowPts')}</h4>
        {props.rules ? <ParrotPts lang={props.lang} rules={props.rules} onShare={props.onShare} /> : null}
      </div>
      {props.lastWin && props.lastWin.length ? (
        <div className="rb7-last" id="bv7LastWeek">
          <h4>{t('bdLastWeek')}</h4>
          <div className="rb7-lw">{props.lastWin.slice(0, 3).map((w, i) => (
            <button type="button" key={w.id} className="rb7-lwp" onClick={() => props.onPerson(w.id)}>
              <span className="rb7-av sm" style={w.photo ? { backgroundImage: `url('${w.photo}')` } : undefined}>{w.photo ? '' : (w.name || '?').charAt(0).toUpperCase()}</span>
              <span className="rb7-lwt"><b>#{i + 1} {w.name}</b><small>{baht(w.thb)}</small></span>
            </button>
          ))}</div>
        </div>
      ) : null}
    </>
  );
  const emptyBoard = (
    <div className="rb7-empty" id="bv7EmptyBoard">
      <div className="rb7-pod" id="bv7Podium">
        {[2, 1, 3].map((r) => { const x = at(r); const thb = (props.seatThb || [])[r - 1] || 0; return (
          <div key={r} className={`rb7-pc p${r}${x?.me ? ' me' : ''}${x ? '' : ' open'}`}>
            {r === 1 ? <Crown /> : null}
            {x ? (
              <button type="button" className="rb7-ph" onClick={() => props.onPerson(x.id)} aria-label={x.name}
                style={x.photo ? { backgroundImage: `url('${x.photo}')` } : undefined}>{x.photo ? '' : (x.name || '?').charAt(0).toUpperCase()}<i>{r}</i></button>
            ) : <span className="rb7-ph sil"><Sil /><i>{r}</i></span>}
            <b className="rb7-pn">{x ? (x.me ? t('you') : x.name) : r === 1 ? t('bdYourSpot') : '—'}</b>
            {x ? stats(x) : null}
            {x ? needs(x) : null}
            {x && prizeOf(x) ? pill(x, 'rb7-pz') : thb ? <em className="rb7-pz rb7-pill out">{baht(thb)}</em> : null}
          </div>
        ); })}
      </div>
      {howLast}
    </div>
  );
  return (
    <div className="rb7" id="bv7Board">
      {props.loading ? <><div className="soi-skel" /><div className="soi-skel" /><div className="soi-skel" /></> : fewRows ? emptyBoard : (
        <>
          <div className="rb7-pod" id="bv7Podium">
            {[2, 1, 3].map((r) => { const x = at(r); return (
              <div key={r} className={`rb7-pc p${r}${x?.me ? ' me' : ''}${x ? '' : ' open'}`}>
                {r === 1 ? <Crown /> : null}
                <button type="button" className="rb7-ph" disabled={!x} onClick={() => x && props.onPerson(x.id)} aria-label={x?.name || ''}
                  style={x?.photo ? { backgroundImage: `url('${x.photo}')` } : undefined}>{x && !x.photo ? (x.name || '?').charAt(0).toUpperCase() : ''}<i>{r}</i></button>
                <b className="rb7-pn">{x ? (x.me ? t('you') : x.name) : '—'}</b>
                {x ? stats(x) : null}
                {x ? needs(x) : null}
                {x && prizeOf(x) ? pill(x, 'rb7-pz') : null}
                {x ? <span className="rb7-pb">{badges(x)}</span> : null}
              </div>
            ); })}
          </div>
          <div className="rb7-list">
            {rows.filter((x) => x.rank > 3 && x.rank <= paid).map(row)}
            <div className="rb7-line" id="bv7PrizeLine"><span>{props.lineLabel}</span></div>
            {rows.filter((x) => x.rank > Math.max(3, paid)).map(row)}
          </div>
          {props.fillUnder ? <div className="rb7-empty rb7-under">{howLast}</div> : null}
        </>
      )}
      <div className="rb7-pin" id="bv7Pin">
        {props.me ? (
          <div className="rb7-you">
            <span className="rb7-yr">#{props.me.rank}</span>
            <span className="rb7-av sm" style={props.me.photo ? { backgroundImage: `url('${props.me.photo}')` } : undefined} />
            <span className="rb7-yt"><b className="rb7-ys">{props.nudge}</b>{props.week ? circles(props.myFc, ' me') : null}</span>
          </div>
        ) : null}
        {props.week ? null : <button type="button" className="rb7-share" id="bv7ShareBring" onClick={props.onShare}><ShareIc />{t('bdShare')}</button>}
      </div>
    </div>
  );
}
