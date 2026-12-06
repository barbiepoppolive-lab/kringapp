/**
 * Round 10 (founder-approved "Tasks get you in, reach wins it"): the podium + list, built like the live board members know
 * (V5KxRanking: #2 · #1 raised · #3, big real photos, prize under each, slim rows, a prize line, my row pinned with one button) in the
 * revamp colours. The score is "people" (reach). Every row: photo, name, small badges where true (▲ moved up, New), a thin bar +
 * "N more to pass {name}", their people count and the prize / bonus at that rank. No explanation lines here (they live in How to win).
 */
import { rv7Tx } from './rv7Strings';
import { TicketIc } from './V7Earn';

/** round 11: `full` = their prize ticket is full this week (shown as a small ticket on This week) */
export interface ReachRow { id: string; rank: number; name: string; photo: string | null; people: number; thb: number; rings: number; me: boolean; move?: number | null; isNew?: boolean; full?: boolean }

const Crown = () => (
  <svg className="rb7-crown" viewBox="0 0 40 26" aria-hidden="true"><path d="M3 22l3-15 9 8 5-12 5 12 9-8 3 15z" /><circle cx="6" cy="6" r="2.6" /><circle cx="20" cy="2.8" r="2.6" /><circle cx="34" cy="6" r="2.6" /></svg>
);
const ShareIc = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
);
const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;

export function ReachBoard(props: { lang: string; rows: ReachRow[]; paid: number; lineLabel: string; onPerson: (id: string) => void;
  me: ReachRow | null; emptyText: string; onShare: () => void; loading?: boolean;
  /** round 11: my prize ticket for the pinned row; showTickets = a ticket icon on every row (This week) */
  ticket?: { have: number; need: number; full: boolean } | null; showTickets?: boolean }) {
  const t = rv7Tx(props.lang);
  const { rows, paid } = props;
  const at = (r: number) => rows.find((x) => x.rank === r);
  const prizeOf = (x: ReachRow) => (x.thb > 0 ? baht(x.thb) : null);
  const tk = (x: ReachRow) => (props.showTickets ? <TicketIc full={!!x.full} title={x.full ? t('tkTicketOn') : t('tkTicketOff')} /> : null);
  const ringsSmall = (n: number) => <em className="rb7-rs">{t('tkRingsN', n)}</em>;
  const above = (x: ReachRow) => rows.find((y) => y.rank === x.rank - 1);
  const pass = (x: ReachRow) => { const a = above(x); return a ? { n: Math.max(1, a.people - x.people + 1), name: a.me ? t('you') : a.name, pct: Math.max(4, Math.min(100, Math.round((x.people / Math.max(1, a.people)) * 100))) } : null; };
  const badges = (x: ReachRow) => (
    <>{x.move && x.move > 0 ? <i className="rb7-b up">▲{x.move}</i> : null}{x.isNew ? <i className="rb7-b nw">{t('bdNew')}</i> : null}</>
  );
  const row = (x: ReachRow) => {
    const p = pass(x);
    return (
      <div key={x.id} className={`rb7-row${x.me ? ' me' : ''}${x.rank > paid ? ' plain' : ''}`} data-rank={x.rank}>
        <span className="rb7-n">{x.rank}</span>
        <button type="button" className="rb7-av" onClick={() => props.onPerson(x.id)} aria-label={x.name}
          style={x.photo ? { backgroundImage: `url('${x.photo}')` } : undefined}>{x.photo ? '' : (x.name || '?').charAt(0).toUpperCase()}</button>
        <span className="rb7-mid">
          <span className="rb7-nm"><b>{x.me ? t('you') : x.name}</b>{tk(x)}{badges(x)}</span>
          {p ? <><span className="rb7-bar"><i style={{ width: `${p.pct}%` }} /></span><small>{t('bdPass', p.n, p.name)}</small></> : null}
        </span>
        <span className="rb7-end">
          <b>{x.people}</b><small>{t('bdPeople', '').trim() || ''}</small>
          {prizeOf(x) ? <em className="thb">{prizeOf(x)}</em> : x.rings > 0 && x.rank <= 10 ? ringsSmall(x.rings) : null}
        </span>
      </div>
    );
  };
  const tkt = props.ticket;
  return (
    <div className="rb7" id="bv7Board">
      {props.loading ? <><div className="soi-skel" /><div className="soi-skel" /><div className="soi-skel" /></> : !rows.length ? <p className="bv7-empty">{props.emptyText}</p> : (
        <>
          <div className="rb7-pod" id="bv7Podium">
            {[2, 1, 3].map((r) => { const x = at(r); return (
              <div key={r} className={`rb7-pc p${r}${x?.me ? ' me' : ''}${x ? '' : ' open'}`}>
                {r === 1 ? <Crown /> : null}
                <button type="button" className="rb7-ph" disabled={!x} onClick={() => x && props.onPerson(x.id)} aria-label={x?.name || ''}
                  style={x?.photo ? { backgroundImage: `url('${x.photo}')` } : undefined}>{x && !x.photo ? (x.name || '?').charAt(0).toUpperCase() : ''}<i>{r}</i></button>
                <b className="rb7-pn">{x ? (x.me ? t('you') : x.name) : '—'}{x ? tk(x) : null}</b>
                {x ? <span className="rb7-pp"><b>{x.people}</b> {t('bdPeople', '').trim()}</span> : null}
                {x && prizeOf(x) ? <em className="rb7-pz">{prizeOf(x)}</em> : null}
                {x ? <span className="rb7-pb">{badges(x)}</span> : null}
              </div>
            ); })}
          </div>
          <div className="rb7-list">
            {rows.filter((x) => x.rank > 3 && x.rank <= paid).map(row)}
            <div className="rb7-line" id="bv7PrizeLine"><span>{props.lineLabel}</span></div>
            {rows.filter((x) => x.rank > Math.max(3, paid)).map(row)}
          </div>
        </>
      )}
      <div className="rb7-pin" id="bv7Pin">
        {props.me ? (
          <div className="rb7-you">
            <span className="rb7-yr">#{props.me.rank}</span>
            <span className="rb7-av sm" style={props.me.photo ? { backgroundImage: `url('${props.me.photo}')` } : undefined} />
            <span className="rb7-yt"><b>{tkt ? (tkt.full ? t('tkMeFull', props.me.people) : t('tkMe', props.me.people, tkt.have, tkt.need)) : t('bdMe', props.me.people)}</b></span>
            {tkt ? <TicketIc full={tkt.full} /> : null}
          </div>
        ) : null}
        <button type="button" className="rb7-share" id="bv7ShareBring" onClick={props.onShare}><ShareIc />{t('bdShare')}</button>
      </div>
    </div>
  );
}
