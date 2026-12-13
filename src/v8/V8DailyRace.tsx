/**
 * Daily rules v2 board (founder-approved design 13 Dec, mockups lb3/w8.html + how5.html): "Today's race" with 12 seats, the friend icon
 * on seats 1–5, free seats, the prize line, one rival alert; the How to win sheet with Go buttons that open each real task; the Best post
 * sheet. Data: kr8_race_v2 (m400). With the switch off the server answers {on:false} and the old board (V7Board) shows instead.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { V7Board } from './V7Board';
import * as A from './soiApi';
import { alertFor, d2Peek, d2Save, seatSlots, toMidnight, trackPct, type D2Alert, type D2Best, type RaceV2 } from './daily2';
import { d2Tx, type D2T } from './daily2Strings';
import { BackIcon } from './BoardArt';
import './daily2.css';

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;
const go = (a: string) => { try { window.dispatchEvent(new CustomEvent('kr8:htwgo', { detail: a })); } catch { /* old browser */ } };
const shareReel = () => { try { window.dispatchEvent(new Event('kr8:sharereel')); } catch { /* old browser */ } };

/** Kring Rings logo: two interlocked rings, blue + pink */
export const D2Rings = ({ cls = 'd2-ri' }: { cls?: string }) => (
  <svg className={cls} viewBox="0 0 34 22" aria-hidden="true"><circle cx="11" cy="11" r="8" fill="none" stroke="#5B6CFF" strokeWidth="3" /><circle cx="23" cy="11" r="8" fill="none" stroke="#FF4FA3" strokeWidth="3" /></svg>
);
/** two-person friend icon: left person lit = a friend joined today (half), right lit = that friend played today (full) */
export const FriendIcon = ({ half, full, label }: { half: boolean; full: boolean; label?: string }) => {
  const on = '#9fd9ff'; const off = 'rgba(255,255,255,.28)';
  const l = half || full ? on : off; const r = full ? on : off;
  return (
    <svg className="d2-fi" viewBox="0 0 26 18" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} data-fi={full ? 'full' : half ? 'half' : 'none'}>
      <circle cx="8" cy="5" r="3.6" fill={l} /><path d="M1.5 17c0-4 2.9-6.5 6.5-6.5s6.5 2.5 6.5 6.5z" fill={l} />
      <circle cx="18" cy="5" r="3.6" fill={r} /><path d="M11.5 17c0-4 2.9-6.5 6.5-6.5s6.5 2.5 6.5 6.5z" fill={r} />
    </svg>
  );
};
/** a line with {icon} replaced by the friend icon */
const withIcon = (s: string, half = true, full = true) => { const [a, b] = s.split('{icon}'); return b === undefined ? s : <>{a}<FriendIcon half={half} full={full} />{b}</>; };
/** card photo, or the first letter when there is none / it fails to load */
const Av = ({ photo, name }: { photo: string | null | undefined; name: string }) => {
  const [bad, setBad] = useState(false);
  return photo && !bad ? <img className="d2-av" src={photo} alt="" loading="lazy" onError={() => setBad(true)} /> : <span className="d2-av d2-avl">{(name || '?').charAt(0).toUpperCase()}</span>;
};

function alertLine(a: D2Alert, t: D2T): [React.ReactNode, React.ReactNode] {
  if (a.kind === 'level') return [t('aLevel', a.name), t('aLevelV')];
  if (a.kind === 'pass') return [t('aPass', a.name), a.gap === 1 ? t('aPass1') : t('aPassV', a.gap)];
  if (a.kind === 'full') return [t('aFull'), withIcon(t('aFullV', a.seat))];
  if (a.kind === 'seat') return [t('aSeat', a.thb), a.gap === 1 ? t('aSeat1') : t('aSeatV', a.gap)];
  return [t('aTop'), t('aTopV')];
}

export function DailyRace(props: { lang: string; myId: string | null; myName: string; ghost?: boolean; data: RaceV2 | null; onBack: () => void; onPerson: (id: string) => void }) {
  const { lang, data } = props; const t = d2Tx(lang);
  const [now, setNow] = useState(Date.now());
  const [how, setHow] = useState(false);
  const [best, setBest] = useState(false);
  useEffect(() => { const k = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(k); }, []);
  const slots = useMemo(() => (data ? seatSlots(data) : []), [data]);
  const top = data ? Math.max(0, ...data.rows.map((r) => r.rings)) : 0;
  const al = data && !props.ghost && props.myId ? alertFor(data) : null;
  const meOut = data?.me && data.me.seat == null && (data.me.rings || 0) > 0 ? data.me : null;
  const close = Date.parse(data?.closes_at || '') || 0;
  const name = (r: { me?: boolean; member?: { name: string | null } }) => (r.me ? t('youName', props.myName || t('you')) : r.member?.name || '·');
  const act = (a: string) => { props.onBack(); window.setTimeout(() => go(a), 0); };
  return (
    <div className="bv7 d2" id="kxRanking" lang={lang} data-d2="1">
      <div className="d2-top">
        <button type="button" className="d2-bk" aria-label={t('back')} onClick={props.onBack}><BackIcon /></button>
        <button type="button" className="d2-how" id="d2HowBtn" onClick={() => setHow(true)}>{t('howWin')}</button>
      </div>
      <div className="d2-hd">
        <div className="d2-badge" aria-hidden="true">{data?.seats ?? 12}</div>
        <div className="d2-hm">
          <h1><D2Rings cls="d2-ri d2-rih" />{t('title')}</h1>
          <p>{t('racing', data?.racing ?? 0)} · <b>{t('prizes', data?.seats ?? 12)}</b></p>
        </div>
        <div className="d2-clock" id="d2Clock" role="timer">{data?.final ? t('final') : close ? toMidnight(close, now) : '—'}{data?.final ? null : <small>{t('toMidnight')}</small>}</div>
      </div>
      <div className="d2-list" id="d2List">
        {!data ? <p className="d2-empty">{t('loading')}</p> : null}
        {data && !data.rows.length ? <p className="d2-empty">{t('empty')}</p> : null}
        {slots.map((s) => {
          const r = s.row; const nm = r ? name(r) : '';
          const row = r ? (
            <button type="button" key={s.seat} className={`d2-b${s.seat <= 3 ? ' t' : ''}${r.me ? ' me' : ''}`} data-seat={s.seat} onClick={() => r.member?.id && props.onPerson(r.member.id)}>
              <b className="d2-n">{s.seat}</b><Av photo={r.member?.photo} name={nm} />
              <span className="d2-mid"><span className="d2-row1"><span className="d2-nm">{nm}{s.needFull ? <FriendIcon half={r.half} full={r.full} label={r.full ? t('iconFull') : r.half ? t('iconHalf') : t('iconNone')} /> : null}</span>
                <span className="d2-g">{r.rings}<D2Rings /></span></span><span className="d2-trk"><i style={{ width: `${trackPct(r.rings, top)}%` }} /></span></span>
              <b className="d2-pz">{baht(s.thb)}</b>
            </button>
          ) : (
            <div key={s.seat} className="d2-b e" data-seat={s.seat}>
              <b className="d2-n">{s.seat}</b><i className="d2-em" />
              <span className="d2-mid"><span className="d2-row1"><span className="d2-nm">{t('freeSeat')}</span><span className="d2-g">{t('takeIt')}</span></span><span className="d2-trk" /></span>
              <b className="d2-pz">{baht(s.thb)}</b>
            </div>
          );
          return <React.Fragment key={s.seat}>{row}{data && s.seat === data.full_seats ? <p className="d2-cut" id="d2Top5">{withIcon(t('top5', data.full_seats))}</p> : null}</React.Fragment>;
        })}
        {data ? <p className="d2-cut pz2" id="d2Line">{t('wins')}</p> : null}
        {meOut ? (
          <div className="d2-b me" data-seat="me">
            <b className="d2-n">{meOut.rank ?? ''}</b><Av photo={null} name={props.myName} />
            <span className="d2-mid"><span className="d2-row1"><span className="d2-nm">{t('youName', props.myName || t('you'))}</span><span className="d2-g">{meOut.rings}<D2Rings /></span></span><span className="d2-trk"><i style={{ width: `${trackPct(meOut.rings, top)}%` }} /></span></span>
            <b className="d2-pz" />
          </div>
        ) : null}
      </div>
      {al && !data?.final ? (() => { const [h, v] = alertLine(al, t); return (
        <div className="d2-toast" id="d2Alert"><span><b>{h}</b> {v}</span>
          <button type="button" className="d2-go" onClick={() => (al.kind === 'full' ? act('invite') : setHow(true))}>{al.kind === 'full' ? t('invite') : t('go')}</button></div>
      ); })() : null}
      {how ? <HowToWin lang={lang} data={data} onClose={() => setHow(false)} onBest={() => { setHow(false); setBest(true); }} act={act} /> : null}
      {best ? <BestPost lang={lang} data={data} onClose={() => setBest(false)} onPerson={props.onPerson} /> : null}
    </div>
  );
}

const IC = {
  daily: <svg viewBox="0 0 24 24"><rect x="4" y="5" width="11" height="15" rx="2" /><path d="M9 3h9a2 2 0 0 1 2 2v12" /></svg>,
  post: <svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M10 9l5 3-5 3z" /></svg>,
  share: <svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="2.6" /><circle cx="6" cy="12" r="2.6" /><circle cx="18" cy="19" r="2.6" /><path d="M8.3 10.8l7.4-4.4M8.3 13.2l7.4 4.4" /></svg>,
  ask: <svg viewBox="0 0 24 24"><path d="M5 18l-1 3 3.5-1.5A9 9 0 1 0 5 18z" /><path d="M10 9.5a2 2 0 1 1 3 1.7c-.7.4-1 .9-1 1.6M12 15.5v.1" /></svg>,
  tot: <svg viewBox="0 0 24 24"><path d="M4 12h7M13 12h7M8 8l-4 4 4 4M16 8l4 4-4 4" /></svg>,
  star: <svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" /></svg>,
  friend: <svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5" /><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M18 8v6M15 11h6" /></svg>,
  wallet: <svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18M16 14.5h2" /></svg>,
};

function Sheet(props: { lang: string; id: string; title: string; onClose: () => void; children: React.ReactNode }) {
  const t = d2Tx(props.lang);
  return createPortal(
    <div className="d2-layer" lang={props.lang}>
      <div className="d2-shade" onClick={props.onClose} />
      <div className="d2-sheet" id={props.id} role="dialog" aria-label={props.title}>
        <div className="d2-grab" /><button type="button" className="d2-x" aria-label={t('close')} onClick={props.onClose}>×</button>
        {props.children}
      </div>
    </div>, document.body);
}

export function HowToWin(props: { lang: string; data: RaceV2 | null; onClose: () => void; onBest: () => void; act: (a: string) => void }) {
  const t = d2Tx(props.lang); const d = props.data;
  const prizes = d?.prizes?.length ? d.prizes : [150, 80, 50, 30, 20, 10, 10, 10, 10, 10, 10, 10];
  const fs = d?.full_seats ?? 5; const rest = prizes.slice(fs);
  const restSame = rest.length > 0 && rest.every((v) => v === rest[0]);
  const rows: [keyof typeof IC, string, string, string, string, () => void, boolean?][] = [
    ['daily', t('tDaily'), t('tDailyV'), '+3', t('go'), () => props.act('tasks')],
    ['post', t('tPost'), t('tPostV'), t('postRw'), t('go'), () => props.act('reel')],
    ['share', t('tShare'), t('tShareV'), '+1', t('share'), () => { props.onClose(); shareReel(); }],
    ['ask', t('tAsk'), t('tAskV'), '+3', t('go'), () => props.act('ask')],
    ['tot', t('tTot'), t('tTotV'), '+1', t('go'), () => props.act('vote')],
    ['star', t('tBest'), t('tBestV'), `+${d?.best?.rings ?? 10}`, t('see'), props.onBest, true],
  ];
  return (
    <Sheet lang={props.lang} id="d2How" title={t('howWin')} onClose={props.onClose}>
      <h2 className="d2-h1">{t('howWin')}</h2><p className="d2-sub">{t('hwSub')}</p>
      <div className="d2-seats">
        {prizes.slice(0, fs).map((v, i) => <div key={i} className="d2-seat f"><small>#{i + 1}</small><b>{baht(v)}</b></div>)}
        {restSame ? <div className="d2-seat"><small>#{fs + 1}–{prizes.length}</small><b>{baht(rest[0])}</b></div>
          : rest.map((v, i) => <div key={i} className="d2-seat"><small>#{fs + i + 1}</small><b>{baht(v)}</b></div>)}
      </div>
      <h3 className="d2-h2">{t('earn')}</h3>
      {rows.map(([ic, a, b, r, btn, fn, quiet]) => (
        <div className="d2-t" key={ic}><span className="d2-ic">{IC[ic]}</span><span><b>{a}</b><small>{b}</small></span>
          <span className="d2-rw">{r}</span><button type="button" className={`d2-go${quiet ? ' q' : ''}`} data-go={ic} onClick={fn}>{btn}</button></div>
      ))}
      <h3 className="d2-h2 mt">{withIcon(t('needFull', fs))}</h3>
      <div className="d2-t fr"><span className="d2-ic">{IC.friend}</span>
        <span><b>{t('friendH')}</b><small><FriendIcon half full={false} /> {t('friendHalf')}<br /><FriendIcon half full /> {t('friendFull', d?.friend_rings ?? 12)}</small></span>
        <span className="d2-rw">+25</span><button type="button" className="d2-go" data-go="invite" onClick={() => props.act('invite')}>{t('invite')}</button></div>
      <p className="d2-pay">{IC.wallet}{t('wallet')}</p>
    </Sheet>
  );
}

function BestPost(props: { lang: string; data: RaceV2 | null; onClose: () => void; onPerson: (id: string) => void }) {
  const t = d2Tx(props.lang); const b = props.data?.best;
  const kind = (k: D2Best['kind']) => t(k === 'answer' ? 'kAnswer' : k === 'question' ? 'kQuestion' : k === 'soi' ? 'kSoi' : 'kReason');
  const card = (x: D2Best, i: number, extra?: React.ReactNode) => (
    <button type="button" key={i} className="d2-bp" onClick={() => x.member?.id && props.onPerson(x.member.id)}>
      <Av photo={x.member?.photo} name={x.member?.name || '·'} />
      <span><b>{x.member?.name || '·'}</b><small>{kind(x.kind)}{typeof x.votes === 'number' ? ` · ${x.votes === 1 ? t('bpVote1') : t('bpVotes', x.votes)}` : ''}</small><q>{x.body || ''}</q></span>{extra}
    </button>
  );
  return (
    <Sheet lang={props.lang} id="d2Best" title={t('tBest')} onClose={props.onClose}>
      <h2 className="d2-h1">{t('tBest')}</h2><p className="d2-sub">{t('bpSub', b?.rings ?? 10)}</p>
      {b?.yesterday ? <><h3 className="d2-h2">{t('bpYesterday')}</h3>{card(b.yesterday, -1, <span className="d2-rw">+{b.yesterday.rings ?? b.rings}</span>)}</> : null}
      <h3 className="d2-h2 mt">{t('bpToday')}</h3>
      {b?.today?.length ? b.today.map((x, i) => card(x, i)) : <p className="d2-sub">{t('bpNone')}</p>}
    </Sheet>
  );
}

type BoardProps = React.ComponentProps<typeof V7Board>;
/** the board entry: the v2 daily race when the server says on, else the board members have today */
export function BoardGate(props: BoardProps) {
  const [on, setOn] = useState<boolean>(() => d2Peek());
  const [data, setData] = useState<RaceV2 | null>(null);
  useEffect(() => {
    let dead = false;
    void A.raceV2().then((r) => { if (dead) return; const ok = !!r && r.v === 2; d2Save(ok); setOn(ok); setData(ok ? r : null); });
    const k = window.setInterval(() => { void A.raceV2().then((r) => { if (!dead && r && r.v === 2) setData(r); }); }, 60_000);
    return () => { dead = true; window.clearInterval(k); };
  }, []);
  return on ? <DailyRace lang={props.lang} myId={props.myId} myName={props.myName} ghost={props.ghost} data={data} onBack={props.onBack} onPerson={props.onPerson} /> : <V7Board {...props} />;
}
