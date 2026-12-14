/**
 * Daily rules v2 board (founder-approved design 13 Dec, mockups lb3/w8.html + how5.html): "Today's race" with 12 seats, the friend icon
 * on seats 1–5, free seats, the prize line, one rival alert; the How to win sheet with Go buttons that open each real task; the Best post
 * sheet. Data: kr8_race_v2 (m400). With the switch off the server answers {on:false} and the old board (V7Board) shows instead.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { V7Board } from './V7Board';
import * as A from './soiApi';
import { alertFor, closeHourOf, d2Peek, seatSlots, toMidnight, trackPct, type D2Alert, type D2Best, type D2Row, type RaceV2 } from './daily2';
import { closeWord, d2Tx, type D2T } from './daily2Strings';
import { BackIcon } from './BoardArt';
import { d2HowTake, d2Set } from './d2Switch';
import './daily2.css';

const baht = (n: number) => `฿${Math.round(n).toLocaleString('en-US')}`;
const go = (a: string) => { try { window.dispatchEvent(new CustomEvent('kr8:htwgo', { detail: a })); } catch { /* old browser */ } };
const shareReel = () => { try { window.dispatchEvent(new Event('kr8:sharereel')); } catch { /* old browser */ } };

/** Kring Rings logo: two interlocked rings, blue + pink */
export const D2Rings = ({ cls = 'd2-ri' }: { cls?: string }) => (
  <svg className={cls} viewBox="0 0 34 22" aria-hidden="true"><circle cx="11" cy="11" r="8" fill="none" stroke="#5B6CFF" strokeWidth="3" /><circle cx="23" cy="11" r="8" fill="none" stroke="#FF4FA3" strokeWidth="3" /></svg>
);
/** two-person friend icon (13 Dec audit): HALF = a friend joined with your link and passed the face check — left person filled blue,
 *  right person an outline only; FULL = that friend finished today's Daily set or earned the Rings — both people filled pink.
 *  Members with no new friend show no icon at all. */
export const FriendIcon = ({ half, full, label }: { half: boolean; full: boolean; label?: string }) => {
  const st = full ? 'full' : half ? 'half' : 'none';
  const l = full ? '#FF4FA3' : '#8F9BFF'; const r = full ? '#FF4FA3' : 'none'; const rs = full ? 'none' : '#8F9BFF';
  return (
    <svg className={`d2-fi ${st}`} viewBox="0 0 26 18" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} data-fi={st}>
      <circle cx="18" cy="5" r="3.4" fill={r} stroke={rs} strokeWidth="1.4" /><path d="M11.9 16.6c0-3.8 2.7-6 6.1-6s6.1 2.2 6.1 6z" fill={r} stroke={rs} strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="8" cy="5" r="3.6" fill={l} /><path d="M1.5 17c0-4 2.9-6.5 6.5-6.5s6.5 2.5 6.5 6.5z" fill={l} />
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

function alertLine(a: D2Alert, t: D2T, cw: string): [React.ReactNode, React.ReactNode] {
  if (a.kind === 'level') return [t('aLevel', a.name), t('aLevelV')];
  if (a.kind === 'pass') return [t('aPass', a.name), a.gap === 1 ? t('aPass1') : t('aPassV', a.gap)];
  if (a.kind === 'full') return [t('aFull'), withIcon(t('aFullV', a.seat))];
  if (a.kind === 'seat') return [t('aSeat', a.thb), a.gap === 1 ? t('aSeat1') : t('aSeatV', a.gap)];
  return [t('aTop'), t('aTopV', cw)];
}

/** YYYY-MM-DD plus n days (UTC date maths, no time zone drift) */
export const addDay = (d: string, n: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dayLabel = (d: string, lang: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
/** Past days (founder 14 Dec): one small chip in the top bar ("Today ▾"); tapping opens Today / Yesterday / Pick a day.
 *  Collapsed by default so it never competes with the board. The server keeps 7 days. */
function DayPick(props: { t: ReturnType<typeof d2Tx>; lang: string; today: string; day: string | null; onDay: (d: string | null) => void }) {
  const { t, today } = props; const sel = props.day || today; const y = addDay(today, -1);
  const [open, setOpen] = useState(false);
  const label = sel === today ? t('dToday') : sel === y ? t('dYest') : dayLabel(sel, props.lang);
  const pick = (d: string | null) => { setOpen(false); props.onDay(d); };
  return (
    <div className={`d2-days${open ? ' open' : ''}`} id="d2Days">
      <button type="button" className={`d2-dchip${sel !== today ? ' past' : ''}`} id="d2DayBtn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 20 20" width="13" height="13" aria-hidden="true"><rect x="2.5" y="4" width="15" height="13.5" rx="3" fill="none" stroke="currentColor" strokeWidth="1.9" /><path d="M2.5 8.5h15M6.5 2.2v3.6M13.5 2.2v3.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" /></svg>
        {label}<span className="d2-dcar" aria-hidden="true">▾</span>
      </button>
      {open ? (
        <div className="d2-dmenu" role="menu">
          <button type="button" role="menuitem" className={`d2-dy${sel === today ? ' on' : ''}`} onClick={() => pick(null)}>{t('dToday')}</button>
          <button type="button" role="menuitem" className={`d2-dy${sel === y ? ' on' : ''}`} data-day={y} onClick={() => pick(y)}>{t('dYest')}</button>
          <label role="menuitem" className={`d2-dy d2-cal${sel !== today && sel !== y ? ' on' : ''}`}>{t('dPick')}
            <input type="date" id="d2DayIn" min={addDay(today, -7)} max={today} value={sel} onChange={(e) => { const v = e.target.value; if (v) pick(v >= today ? null : v); }} />
          </label>
        </div>
      ) : null}
    </div>
  );
}

export function DailyRace(props: { lang: string; myId: string | null; myName: string; ghost?: boolean; data: RaceV2 | null; onBack: () => void; onPerson: (id: string) => void;
  today?: string | null; day?: string | null; onDay?: (d: string | null) => void; none?: boolean }) {
  const { lang, data } = props; const t = d2Tx(lang);
  const [now, setNow] = useState(Date.now());
  const [how, setHow] = useState(() => d2HowTake());
  const [best, setBest] = useState(false);
  useEffect(() => { const k = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(k); }, []);
  const slots = useMemo(() => (data ? seatSlots(data) : []), [data]);
  const top = data ? Math.max(0, ...data.rows.map((r) => r.rings)) : 0;
  const al = data && !props.ghost && props.myId ? alertFor(data) : null;
  const meOut = data?.me && data.me.seat == null && (data.me.rings || 0) > 0 ? data.me : null;
  const close = Date.parse(data?.closes_at || '') || 0;
  const name = (r: { me?: boolean; member?: { name: string | null } }) => (r.me ? t('youName', props.myName || t('you')) : r.member?.name || '·');
  const act = (a: string) => { props.onBack(); window.setTimeout(() => go(a), 0); };
  const left = close ? toMidnight(close, now) : null;
  const fs = data?.full_seats ?? 5;
  const lead = data?.best?.today?.[0] || null;
  const cw = closeWord(closeHourOf(data), lang);
  const past = !!props.day;
  const toast = al && !data?.final && !past ? alertLine(al, t, cw) : null;
  const icon = (r: D2Row) => (r.half || r.full ? <FriendIcon half={r.half} full={r.full} label={r.full ? t('iconFull') : t('iconHalf')} /> : null);
  return (
    <div className={`bv7 d2${toast ? ' has-toast' : ''}`} id="kxRanking" lang={lang} data-d2="1">
      <div className="d2-top">
        <button type="button" className="d2-bk" aria-label={t('back')} onClick={props.onBack}><BackIcon /></button>
        {props.today && props.onDay ? <DayPick t={t} lang={lang} today={props.today} day={props.day ?? null} onDay={props.onDay} /> : null}
        <button type="button" className="d2-how" id="d2HowBtn" onClick={() => setHow(true)}>{t('howWin')}</button>
      </div>
      <div className="d2-hd">
        <div className="d2-badge" aria-hidden="true">{data?.seats ?? 12}</div>
        <div className="d2-hm">
          <h1><D2Rings cls="d2-ri d2-rih" />{past && props.day ? (props.today && props.day === addDay(props.today, -1) ? t('dYestT') : t('dPast', dayLabel(props.day, lang))) : t('title')}</h1>
          <p>{past ? <>{t('final')} · </> : null}{t('racing', data?.racing ?? 0)} · <b>{t('prizes', data?.seats ?? 12)}</b></p>
        </div>
        {past ? null : <div className="d2-clock" id="d2Clock" role="timer">{data?.final ? t('final') : left ? t('left', left.h, left.m) : '—'}</div>}
      </div>
      <div className="d2-list" id="d2List">
        {props.none || (past && data && !data.rows.length) ? <p className="d2-empty" id="d2None">{t('dNone')}</p> : null}
        {!data && !props.none ? <p className="d2-empty">{t('loading')}</p> : null}
        {data && !data.rows.length && !past ? <p className="d2-empty">{t('empty')}</p> : null}
        {data && !past ? <p className="d2-cap" id="d2Top5">{withIcon(t('top5', fs), false, true)}</p> : null}
        {(past && data && !data.rows.length ? [] : slots).map((s, i) => {
          const endTop = s.seat === fs; const r = s.row;
          let el: React.ReactNode;
          if (r) {
            const nm = name(r); const medal = s.seat <= 3;
            el = (
              <button type="button" className={`d2-b${medal ? ` t t${s.seat}` : ''}${r.me ? ' me' : ''}`} data-seat={s.seat} onClick={() => r.member?.id && props.onPerson(r.member.id)}>
                <b className="d2-n">{s.seat}</b><Av photo={r.member?.photo} name={nm} />
                <span className="d2-mid"><span className="d2-row1"><span className="d2-nm"><span className="d2-nmt">{nm}</span>{icon(r)}</span>
                  <span className="d2-g">{r.rings}<D2Rings /></span></span><span className="d2-trk"><i style={{ width: `${trackPct(r.rings, top)}%` }} /></span></span>
                <b className="d2-pz">{baht(s.thb)}</b>
              </button>
            );
          } else {
            // every empty seat is its own line (founder 14 Dec); the first empty line of each block carries the one button
            const first = i === 0 || !!slots[i - 1].row || slots[i - 1].needFull !== s.needFull;
            el = (
              <button type="button" className={`d2-b d2-e${s.needFull ? ' top' : ''}${past ? ' past' : ''}`} data-seat={s.seat} data-free={s.seat} disabled={past} onClick={() => (s.needFull ? act('invite') : setHow(true))}>
                <b className="d2-n">{s.seat}</b><span className="d2-av d2-ev" aria-hidden="true" />
                <span className="d2-mid"><span className="d2-el">{past ? t('dEmpty') : s.needFull ? t('seatTop') : t('seatRest')}</span></span>
                {first && !past ? <span className="d2-go d2-eg">{s.needFull ? t('invite') : t('go')}</span> : null}
                <b className="d2-pz">{baht(s.thb)}</b>
              </button>
            );
          }
          return <React.Fragment key={s.seat}>{el}{data && endTop ? <i className="d2-cut5" aria-hidden="true" /> : null}</React.Fragment>;
        })}
        {data && !past ? <p className="d2-cut pz2" id="d2Line">{t('wins', cw)}</p> : null}
        {meOut ? (
          <div className="d2-b me" data-seat="me">
            <b className="d2-n">{meOut.rank ?? ''}</b><Av photo={meOut.member?.photo ?? null} name={props.myName} />
            <span className="d2-mid"><span className="d2-row1"><span className="d2-nm"><span className="d2-nmt">{t('youName', props.myName || t('you'))}</span></span><span className="d2-g">{meOut.rings}<D2Rings /></span></span><span className="d2-trk"><i style={{ width: `${trackPct(meOut.rings, top)}%` }} /></span></span>
            <b className="d2-pz" />
          </div>
        ) : null}
        {data && !past ? (
          <button type="button" className="d2-bt" id="d2BestRow" onClick={() => setBest(true)}>
            <span className="d2-bti">{IC.star}</span>
            {lead ? <Av photo={lead.member?.photo} name={lead.member?.name || '·'} /> : null}
            <span className="d2-btm"><b>{t('bestToday')} · +{data.best?.rings ?? 10}<D2Rings /></b><small>{lead ? `${lead.member?.name || '·'}: ${firstWords(lead.body)}` : t('bestOpen', data.best?.rings ?? 10)}</small></span>
            <span className="d2-chev" aria-hidden="true">›</span>
          </button>
        ) : null}
      </div>
      {toast ? (
        <div className="d2-dock"><div className="d2-toast" id="d2Alert"><span><b>{toast[0]}</b> {toast[1]}</span>
          <button type="button" className="d2-go" onClick={() => (al!.kind === 'full' ? act('invite') : setHow(true))}>{al!.kind === 'full' ? t('invite') : t('go')}</button></div></div>
      ) : null}
      {how ? <HowToWin lang={lang} data={data} onClose={() => setHow(false)} onBest={() => { setHow(false); setBest(true); }} act={act} /> : null}
      {best ? <BestPost lang={lang} data={data} onClose={() => setBest(false)} onPerson={props.onPerson} /> : null}
    </div>
  );
}
/** the first few words of a post for the one-line Best post row */
export function firstWords(s: string | null | undefined, n = 7): string {
  const w = String(s || '').trim().split(/\s+/).filter(Boolean);
  if (w.length <= 1) { const c = String(s || '').trim(); return c.length > 34 ? `${c.slice(0, 32)}…` : c; }   // Thai has no spaces
  const out = w.slice(0, n).join(' ');
  if (out.length > 40) return `${out.slice(0, 40).replace(/\s+\S*$/, '')}…`;
  return w.length > n ? `${out}…` : out;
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
  const prizes = d?.prizes?.length ? d.prizes : [150, 80, 50, 28, 22, 16, 13, 11, 9, 7, 5, 4, 3, 2];
  const fs = d?.full_seats ?? 5; const rest = prizes.slice(fs);
  const restSame = rest.length > 0 && rest.every((v) => v === rest[0]);
  const rows: [keyof typeof IC, string, string, string, string, () => void, boolean?][] = [
    ['daily', t('tDaily'), t('tDailyV'), '+3', t('go'), () => props.act('tasks')],
    ['post', t('tPost'), t('tPostV'), t('postRw'), t('go'), () => props.act('reel')],
    ['share', t('tShare'), t('tShareV'), '+1', t('share'), () => { props.onClose(); shareReel(); }],
    ['ask', t('tAsk'), t('tAskV'), '+3', t('go'), () => props.act('ask')],
    ['tot', t('tTot'), t('tTotV'), '+1', t('go'), () => props.act('vote')],
    ['star', t('tBest'), t('tBestV', d?.best?.rings ?? 10), '', t('see'), props.onBest, true],   // the +10 is in the line itself
  ];
  return (
    <Sheet lang={props.lang} id="d2How" title={t('howWin')} onClose={props.onClose}>
      <h2 className="d2-h1">{t('howWin')}</h2><p className="d2-sub">{t('hwSub', closeWord(closeHourOf(d), props.lang))}</p>
      <div className="d2-seats">
        {prizes.slice(0, fs).map((v, i) => <div key={i} className="d2-seat f"><small>#{i + 1}</small><b>{baht(v)}</b></div>)}
        {restSame ? <div className="d2-seat"><small>#{fs + 1}–{prizes.length}</small><b>{baht(rest[0])}</b></div>
          : rest.map((v, i) => <div key={i} className="d2-seat"><small>#{fs + i + 1}</small><b>{baht(v)}</b></div>)}
      </div>
      <h3 className="d2-h2">{t('earn')}</h3>
      {rows.map(([ic, a, b, r, btn, fn, quiet]) => (
        <div className="d2-t" key={ic}><span className="d2-ic">{IC[ic]}</span><span><b>{a}</b><small>{b}</small></span>
          {r ? <span className="d2-rw">{r}</span> : <span />}<button type="button" className={`d2-go${quiet ? ' q' : ''}`} data-go={ic} onClick={fn}>{btn}</button></div>
      ))}
      <h3 className="d2-h2 mt">{withIcon(t('needFull', fs))}</h3>
      <div className="d2-t fr"><span className="d2-ic">{IC.friend}</span>
        <span><b>{t('friendH')}</b><small><FriendIcon half full={false} /> {t('friendHalf')}<br /><FriendIcon half full /> {t('friendFull', d?.friend_rings ?? 12)}</small></span>
        <span className="d2-rw">+25</span><button type="button" className="d2-go" data-go="invite" onClick={() => props.act('invite')}>{t('invite')}</button></div>
      <p className="d2-pay" id="d2Pay">{IC.wallet}{t('wallet', (d?.cashout_min || 300).toLocaleString('en-US'))}</p>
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
      <h2 className="d2-h1">{t('tBest')}</h2><p className="d2-sub d2-bps">{t('bpSub', b?.rings ?? 10)}</p><p className="d2-sub">{t('bpHow', closeWord(closeHourOf(props.data), props.lang))}</p>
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
  const [today, setToday] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [past, setPast] = useState<RaceV2 | null>(null);
  const [none, setNone] = useState(false);
  useEffect(() => {
    let dead = false;
    void A.raceV2().then((r) => { if (dead) return; const ok = !!r && r.v === 2; d2Set(ok); setOn(ok); setData(ok ? r : null); if (ok && r) setToday(r.day); });
    const k = window.setInterval(() => { if (document.hidden) return; void A.raceV2().then((r) => { if (!dead && r && r.v === 2) { setData(r); setToday(r.day); } }); }, 60_000);
    return () => { dead = true; window.clearInterval(k); };
  }, []);
  useEffect(() => {
    if (!day) { setPast(null); setNone(false); return; }
    let dead = false; setPast(null); setNone(false);
    void A.raceV2(day).then((r) => { if (dead) return; if (r && r.v === 2) setPast(r); else setNone(true); }).catch(() => { if (!dead) setNone(true); });
    return () => { dead = true; };
  }, [day]);
  return on ? <DailyRace lang={props.lang} myId={props.myId} myName={props.myName} ghost={props.ghost} data={day ? past : data} onBack={props.onBack} onPerson={props.onPerson}
    today={today} day={day} onDay={setDay} none={!!day && none} /> : <V7Board {...props} />;
}
