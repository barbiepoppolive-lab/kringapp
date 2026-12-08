/**
 * Round 10 → 8 Dec "supreme level up": money first. The podium shows big real photos with a thin gold / silver / bronze ring, the PRIZE as the
 * biggest number under each (pink), then the name and Rings (blue). One clean line per row: rank · photo · name · Rings · a slim prize chip on
 * prize ranks (solid pink = prize unlocked, faint with a lock = not yet). A tiny friend count shows only on prize ranks still under the friend
 * minimum. The pinned "You" bar (rank · Rings · one gap line · Invite) replaces the old bottom bar. Rings and amounts count up on open (reduced motion: none).
 */
import React, { useLayoutEffect, useRef, useState } from 'react';
import { RingsMark } from './IconRail';
import { rv7Tx } from './rv7Strings';
import { ParrotPts } from './V7Earn';
import type { V3Rules } from './revamp7';
import { Collapse, howOpenDefault, restOpenDefault } from './V7Collapse';
import { bfTx } from './boardFix';

/** wr = their Rings this week (null when unknown) */
export interface ReachRow { id: string; rank: number; name: string; photo: string | null; people: number; thb: number; rings: number; me: boolean; move?: number | null; isNew?: boolean; wr?: number | null; needs?: boolean; needText?: string | null;
  q?: { r: number; rn: number; f: number; fn: number } | null; rt?: number | null;
  /** this week's NEW friends (photos dim = joined, bright = stayed 3 task days); undefined = none */
  fc?: { photos: { photo: string | null; stayed: boolean }[]; n: number; stayed: number } }

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;
const Sil = () => <svg className="rb7-sil" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="15" r="7" /><path d="M7 36c1.5-7.5 6.8-11 13-11s11.5 3.5 13 11z" /></svg>;

/** count-up on open, 450 ms ease-out; none when the browser asks for reduced motion (or has no matchMedia, e.g. tests) */
const canAnimate = () => { try { return typeof window.matchMedia === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
function useCount(n: number): number {
  const [v, setV] = useState(n); const shown = useRef(n); const first = useRef(true);
  useLayoutEffect(() => {
    if (!canAnimate()) { shown.current = n; setV(n); return undefined; }
    const from = first.current ? 0 : shown.current; first.current = false;
    const t0 = performance.now(); let raf = 0;
    const step = (t: number) => { const k = Math.min(1, (t - t0) / 450); const x = Math.round(from + (n - from) * (1 - Math.pow(1 - k, 3))); shown.current = x; setV(x); if (k < 1) raf = requestAnimationFrame(step); };
    shown.current = from; setV(from); raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return v;
}
const Num = ({ n, baht: b = false }: { n: number; baht?: boolean }) => { const v = useCount(n); return <>{b ? baht(v) : v}</>; };
/** 8 Dec: the Daily number is reach POINTS (people opening your link, their hearts, friends), not Rings: its own mark, never the Rings icon */
export const PtsMark = () => <svg className="pt8-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.6 6.9 6.9 2.6-6.9 2.6L12 21.5l-2.6-6.9L2.5 12l6.9-2.6z" /></svg>;
const Pts = ({ n, cls, pts }: { n: number; cls: string; pts?: boolean }) => <b className={cls}>{pts ? <PtsMark /> : <RingsMark />}<Num n={n} /></b>;

export function ReachBoard(props: { lang: string; rows: ReachRow[]; paid: number; lineLabel: string; onPerson: (id: string) => void;
  me: ReachRow | null; emptyText: string; onShare: () => void; loading?: boolean;
  myRings?: { have: number; need: number; full: boolean } | null; need: number;
  myFriends?: { have: number; need: number } | null; fillUnder?: boolean;
  seatThb?: number[]; pts?: { view: number; vheart: number; friend: number }; lastWin?: { id: string; name: string; photo: string | null; thb: number }[] | null;
  rules?: V3Rules;
  /** weekly board: the prize chip is solid once the member has the friend minimum */
  week?: boolean; nudge?: React.ReactNode; myFc?: { photos: { photo: string | null; stayed: boolean }[]; n: number; stayed: number };
  /** pinned "You" bar: the single most useful gap line; hideInvite = the prize ticket's own Invite button is on screen */
  gapLine?: React.ReactNode; hideInvite?: boolean;
  /** v4: the prize hero (above the podium), a collapsible slot under the podium (Your friends), the last rank that is always visible, and the row-memory scope */
  hero?: React.ReactNode; afterPodium?: React.ReactNode; visibleTo?: number; scope?: string }) {
  const t = rv7Tx(props.lang); const bf = bfTx(props.lang);
  const { rows, paid } = props;
  const isDay = (props.scope || (props.week ? 'week' : 'day')) === 'day';
  const at = (r: number) => rows.find((x) => x.rank === r);
  const minF = props.myFriends?.need ?? 4;
  // the weekly prize is friends-only (what kr8_week_qualifies pays in revamp weeks)
  const qual = (x: ReachRow) => !props.week || (x.fc ? x.fc.stayed >= minF : !x.needs);
  const prizeOf = (x: ReachRow) => (x.thb > 0 ? baht(x.thb) : null);
  // 8 Dec: no padlocks. Other members' prizes always read as plain amounts; only the member's OWN unfinished row is a quiet outline (the "You need 4 friends" line explains it once)
  const soft = (x: ReachRow) => !!props.week && x.me && !qual(x);
  const pill = (x: ReachRow, cls: string) => (x.thb > 0 ? <em className={`${cls} rb7-pill ${soft(x) ? 'out' : 'fill'}`}><Num n={x.thb} baht /></em> : null);
  const row = (x: ReachRow) => (
    <div key={x.id} className={`lb8-row${x.me ? ' me' : ''}${x.rank > paid ? ' plain' : ''}`} data-rank={x.rank}>
      <span className="lb8-n">{x.rank}</span>
      <button type="button" className="lb8-av" onClick={() => props.onPerson(x.id)} aria-label={x.name}
        style={x.photo ? { backgroundImage: `url('${x.photo}')` } : undefined}>{x.photo ? '' : (x.name || '?').charAt(0).toUpperCase()}</button>
      <span className="lb8-nm"><b>{x.me ? t('you') : x.name}</b></span>
      <Pts n={x.people} cls="lb8-pt" pts={isDay} />
      <span className="lb8-chip">{prizeOf(x) ? pill(x, 'thb') : null}</span>
    </div>
  );
  const ringCls = (r: number) => (r === 1 ? 'gold' : r === 2 ? 'silver' : 'bronze');
  const podium = (
    <div className="lb8-pod" id="bv7Podium">
      {[2, 1, 3].map((r) => { const x = at(r); const thb = x ? x.thb : (props.seatThb || [])[r - 1] || 0; return (
        <div key={r} className={`lb8-pc p${r}${x?.me ? ' me' : ''}${x ? '' : ' open'}`} data-rank={r}>
          <button type="button" className="lb8-ph" disabled={!x} onClick={() => x && props.onPerson(x.id)} aria-label={x ? `${r} ${x.name}` : String(r)}
            style={x?.photo ? { backgroundImage: `url('${x.photo}')` } : undefined}>{x ? (x.photo ? '' : (x.name || '?').charAt(0).toUpperCase()) : <Sil />}</button>
          <div className="lb8-step">
            <i className={`lb8-medal ${ringCls(r)}`}>{r}</i>
            <b className="lb8-pn">{x ? (x.me ? t('you') : x.name) : '—'}</b>
            {thb > 0 ? <em className={`lb8-amt${x && soft(x) ? ' dim' : ''}`}><Num n={thb} baht /></em> : null}
            {x ? <Pts n={x.people} cls="lb8-pr" pts={isDay} /> : null}
          </div>
        </div>
      ); })}
    </div>
  );
  const scope = props.scope || (props.week ? 'week' : 'day');
  const vis = Math.max(3, props.visibleTo ?? paid);
  const beyond = rows.filter((x) => x.rank > vis);
  const mine = beyond.find((x) => x.me) || null;
  const others = beyond.filter((x) => !x.me);
  const fewRows = !props.loading && rows.length < 3;
  const howLast = props.lastWin && props.lastWin.length ? (
    <>
      {(
        <div className="rb7-last" id="bv7LastWeek">
          <h4>{t('bdLastWeek')}</h4>
          <div className="rb7-lw">{props.lastWin.slice(0, 3).map((w, i) => (
            <button type="button" key={w.id} className="rb7-lwp" onClick={() => props.onPerson(w.id)}>
              <span className="rb7-av sm" style={w.photo ? { backgroundImage: `url('${w.photo}')` } : undefined}>{w.photo ? '' : (w.name || '?').charAt(0).toUpperCase()}</span>
              <span className="rb7-lwt"><b>#{i + 1} {w.name}</b><small>{baht(w.thb)}</small></span>
            </button>
          ))}</div>
        </div>
      )}
    </>
  ) : null;
  const how = props.rules ? (
    <Collapse id={`${scope}.how`} defaultOpen={howOpenDefault} label={t('cvHow')} cls="cv7-how">
      <div className="rb7-how" id="bv7HowPts"><ParrotPts lang={props.lang} rules={props.rules} onShare={props.onShare} /></div>
    </Collapse>
  ) : null;
  return (
    <div className="rb7 lb8" id="bv7Board">
      {props.loading ? <><div className="soi-skel" /><div className="soi-skel" /><div className="soi-skel" /></> : (
        <>
          {props.hero}
          {podium}
          {props.afterPodium}
          {fewRows ? <>{howLast ? <div className="rb7-empty" id="bv7EmptyBoard">{howLast}</div> : null}</> : (
            <>
              <div className={`lb8-list${rows.some((x) => x.rank > 3 && x.thb > 0) ? '' : ' nochip'}`}>
                {rows.filter((x) => x.rank > 3 && x.rank <= vis).map(row)}
                {mine ? row(mine) : null}
              </div>
              {others.length ? (
                <Collapse id={`${scope}.rest`} defaultOpen={restOpenDefault} label={t('cvRest', others.length)}>
                  <div className={`lb8-list${rows.some((x) => x.rank > 3 && x.thb > 0) ? '' : ' nochip'}`}>{others.map(row)}</div>
                </Collapse>
              ) : null}
              {props.fillUnder && howLast ? <div className="rb7-empty rb7-under">{howLast}</div> : null}
            </>
          )}
          {isDay && rows.length ? <p className="lb8-ptscap" id="bv7PtsCap">{bf('ptsCap')}</p> : null}
          {how}
        </>
      )}
      <div className="lb8-pin" id="bv7Pin">
        {props.me ? (
          <>
            <span className="lb8-yr">#{props.me.rank}</span>
            <span className="lb8-yt"><Pts n={props.me.people} cls="lb8-yp" pts={isDay} />{props.gapLine ? <span className="lb8-gap" id="bv7Gap">{props.gapLine}</span> : null}</span>
          </>
        ) : <span className="lb8-yt" />}
        {props.hideInvite ? null : <button type="button" className="lb8-inv" id="bv7ShareBring" onClick={props.onShare}>{t('ptInvite')}</button>}
      </div>
    </div>
  );
}
