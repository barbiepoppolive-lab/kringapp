/**
 * Round 10 (founder-approved "Tasks get you in, reach wins it"): the podium + list, built like the live board members know
 * (V5KxRanking: #2 · #1 raised · #3, big real photos, prize under each, slim rows, a prize line, my row pinned with one button) in the
 * revamp colours. The order is by people.
 * Round 12 (founder: Rings back): every row and podium card shows two small stats after the name, [people] 18 · [Rings] 42 (this
 * week's Rings; pink at the weekly gate). The pinned row reads "You · [people] 2 · [Rings] 33/50" + Share.
 * Round 13c (founder): every row is one clean line (rank · photo · name · people · Rings · prize/+Rings): no "N more to pass" line, no bar.
 */
import { RingsMark } from './IconRail';
import { rv7Tx } from './rv7Strings';
import { IcPeople } from './V7Earn';

/** wr = their Rings this week (null when unknown) */
export interface ReachRow { id: string; rank: number; name: string; photo: string | null; people: number; thb: number; rings: number; me: boolean; move?: number | null; isNew?: boolean; wr?: number | null; needs?: boolean; needText?: string | null }

const Crown = () => (
  <svg className="rb7-crown" viewBox="0 0 40 26" aria-hidden="true"><path d="M3 22l3-15 9 8 5-12 5 12 9-8 3 15z" /><circle cx="6" cy="6" r="2.6" /><circle cx="20" cy="2.8" r="2.6" /><circle cx="34" cy="6" r="2.6" /></svg>
);
const ShareIc = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
);
const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;

export function ReachBoard(props: { lang: string; rows: ReachRow[]; paid: number; lineLabel: string; onPerson: (id: string) => void;
  me: ReachRow | null; emptyText: string; onShare: () => void; loading?: boolean;
  /** my Rings this week for the pinned row; need = the weekly gate (Rings turn pink at it) */
  myRings?: { have: number; need: number; full: boolean } | null; need: number;
  /** hotfix A (6 Dec, live): fewer than 3 on the board → an empty podium with the prizes, how to get points, last week's real winners */
  /** round 17: my friends joined this week (pinned row) · fillUnder = fewer than the paid ranks: how to get points + last week under the list */
  myFriends?: { have: number; need: number } | null; fillUnder?: boolean;
  seatThb?: number[]; pts?: { view: number; vheart: number; friend: number }; lastWin?: { id: string; name: string; photo: string | null; thb: number }[] | null }) {
  const t = rv7Tx(props.lang);
  const { rows, paid, need } = props;
  const at = (r: number) => rows.find((x) => x.rank === r);
  // round 14: a prize amount shows only for members at the weekly gate; under it a muted "needs 50 Rings"
  const prizeOf = (x: ReachRow) => (x.thb > 0 && !x.needs ? baht(x.thb) : null);
  const needs = (x: ReachRow) => (x.needs ? <em className="rb7-rs">{x.needText || t('tkNeeds', need)}</em> : null);
  const stats = (x: ReachRow) => (
    <span className="rb7-st"><i className="rb7-sp">{IcPeople}<b>{x.people}</b></i>
      {typeof x.wr === 'number' ? <i className={`rb7-sr${x.wr >= need ? ' ok' : ''}`}><RingsMark /><b>{x.wr}</b></i> : null}</span>
  );
  const badges = (x: ReachRow) => (
    <>{x.move && x.move > 0 ? <i className="rb7-b up">▲{x.move}</i> : null}{x.isNew ? <i className="rb7-b nw">{t('bdNew')}</i> : null}</>
  );
  const row = (x: ReachRow) => {
    return (
      <div key={x.id} className={`rb7-row${x.me ? ' me' : ''}${x.rank > paid ? ' plain' : ''}`} data-rank={x.rank}>
        <span className="rb7-n">{x.rank}</span>
        <button type="button" className="rb7-av" onClick={() => props.onPerson(x.id)} aria-label={x.name}
          style={x.photo ? { backgroundImage: `url('${x.photo}')` } : undefined}>{x.photo ? '' : (x.name || '?').charAt(0).toUpperCase()}</button>
        <span className="rb7-mid">
          <span className="rb7-nm"><b>{x.me ? t('you') : x.name}</b>{stats(x)}{badges(x)}</span>
          {x.needs ? <small className="rb7-need">{x.needText || t('tkNeeds', need)}</small> : null}
        </span>
        <span className="rb7-end">
          {prizeOf(x) ? <em className="thb">{prizeOf(x)}</em> : x.needs ? null : x.rings > 0 && x.rank <= 10 ? <em className="rb7-rs">{t('tkRingsN', x.rings)}</em> : null}
        </span>
      </div>
    );
  };
  const mr = props.myRings;
  const Sil = () => <svg className="rb7-sil" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="15" r="7" /><path d="M7 36c1.5-7.5 6.8-11 13-11s11.5 3.5 13 11z" /></svg>;
  const pt = props.pts || { view: 1, vheart: 2, friend: 25 };
  const fewRows = !props.loading && rows.length < 3;
  const howLast = (
    <>
      <div className="rb7-how" id="bv7HowPts">
        <h4>{t('bdHowPts')}</h4>
        {([[t('bdP1'), pt.view, 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1'],
          [t('bdP2'), pt.vheart, 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z'],
          [t('bdP3'), pt.friend, 'M9 11.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M18 8v6M15 11h6']] as [string, number, string][]).map(([l, n, d]) => (
          <div key={l} className="rb7-hr"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg></i><span>{l}</span><b>+{n}</b>
            <button type="button" className="rb7-hs" onClick={props.onShare}><ShareIc />{t('share')}</button></div>
        ))}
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
            {x && x.needs ? needs(x) : thb ? <em className="rb7-pz">{baht(thb)}</em> : null}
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
                {x && prizeOf(x) ? <em className="rb7-pz">{prizeOf(x)}</em> : x ? needs(x) : null}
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
            <span className="rb7-yt"><b className="rb7-ys">{t('you')} · <i className="rb7-sp">{IcPeople}{props.me.people}</i>
              {mr ? <> · <i className={`rb7-sr${mr.full ? ' ok' : ''}`}><RingsMark />{mr.full ? mr.have : `${mr.have}/${mr.need}`}</i></> : null}
              {props.myFriends ? <> · <i className={`rb7-sf${props.myFriends.have >= props.myFriends.need ? ' ok' : ''}`}>{t('tkFr', props.myFriends.have, props.myFriends.need)}</i></> : null}</b></span>
          </div>
        ) : null}
        <button type="button" className="rb7-share" id="bv7ShareBring" onClick={props.onShare}><ShareIc />{t('bdShare')}</button>
      </div>
    </div>
  );
}
