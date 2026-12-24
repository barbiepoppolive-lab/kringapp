/** Daily tasks, Design A "Ring + Next" (founder approved 8 Dec 2026). A progress ring with a small chest at its end, ONE big pink
 *  button for the next task (tap = straight into it), then three groups (Quick · Share · Friends) collapsed by default.
 *  Finished tasks shrink to a small tick line. Same data as before (kr8_tasks_today); the server still decides every Ring. */
import { tx } from '../tx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { v8sfx } from '../v8sfx';
import { taskClaim, type TaskId, type TaskRow } from '../v5Tasks';
import { Rings, VoteSheet, tasksRefresh, tasksSet, useTasks } from '../V5Tasks';
import { openPhotoSheet } from '../V5Ret10';
import { buildMore, nextAction, resetsParts, ringStats, setSteps, type ARow, type SetIn, type StepKey } from './tasksA';
import * as A from '../soiApi';
import { mergeRules, useRv7, type V3Rules } from '../revamp7';
import { useD2 } from '../d2Switch';
import { ringsOf } from '../V7Earn';
import { RingsMark } from '../IconRail';
import { useBackLayer } from '../backStack';
import { rv7Tx } from '../rv7Strings';
import { openHelp } from '../helpOpen';
import { openQuest, openSoi, shareMyLink } from '../V7DailySet';
import { wtt } from './strings';
import './tasksA.css';

const IC: Record<string, React.ReactNode> = {
  vote: <path d="M12 3v18M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z" />, watch: <><circle cx="12" cy="12" r="9" /><path d="M10 8.5v7l6-3.5z" /></>,
  open: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2" /></>, ask: <><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9.5h8M8 12.5h5" /></>,
  photo: <><rect x="4" y="5" width="16" height="14" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="M5 17l4.5-4.5 3 3 2.5-2.5L19 17" /></>,
  post: <><path d="M4 8h3l2-2.5h6L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  fire: <path d="M12 21c-3.9 0-7-2.8-7-6.6 0-3.1 2-5.2 3.6-7 .4 1.7 1.4 2.7 2.4 3.1C11 7 12.5 4.6 15 3c-.3 2.7.8 4.6 2.2 6.2C18.4 10.6 19 12.2 19 14.4 19 18.2 15.9 21 12 21z" />, set: <><circle cx="12" cy="12" r="8" /><path d="M8.5 12.2l2.4 2.4 4.6-5" /></>, luck: <><rect x="5" y="4" width="14" height="16" rx="3" /><path d="M12 8.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z" /></>, reel: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M10 9l5 3-5 3z" /></>, bring: <><circle cx="9" cy="8.5" r="3.2" /><circle cx="16.5" cy="9.5" r="2.6" /><path d="M3.5 19c0-3.2 2.5-5.5 5.5-5.5s5.5 2.3 5.5 5.5M14.5 14c3 0 5.5 1.8 5.5 5" /></>,
  hi2: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />, invite: <><circle cx="9" cy="8" r="3.2" /><path d="M3 19c.6-3 3-4.8 6-4.8s5.4 1.8 6 4.8M18 8v6M15 11h6" /></>, hi: <path d="M7 11V6.5a1.5 1.5 0 0 1 3 0V11m0-5a1.5 1.5 0 0 1 3 0v5m0-4a1.5 1.5 0 0 1 3 0v6c0 4-2.5 6-5.5 6S6 17.5 5 14.5L4 12" />,
};
const Icon = ({ id }: { id: string }) => <svg viewBox="0 0 24 24" className="ta-ic" aria-hidden="true">{IC[id]}</svg>;
const Chest = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 40 40" className={`ta-chest${open ? ' open' : ''}`} aria-hidden="true">
    <path className="base" d="M6 18h28v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" />
    <path className="lid" d="M6 18v-3a8 8 0 0 1 8-8h12a8 8 0 0 1 8 8v3z" />
    <rect className="lock" x="17.5" y="16" width="5" height="8" rx="1.6" />
    {open ? <path className="spark" d="M20 0l1.6 3.4L25 5l-3.4 1.6L20 10l-1.6-3.4L15 5l3.4-1.6z" /> : null}
  </svg>
);

/** number that counts up to its new value (quick fade-free jump when the phone asks for reduced motion) */
function useCountUp(target: number): number {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const a = from.current;
    let reduced = false; try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* old browser */ }
    if (a === target || reduced || target < a) { from.current = target; setV(target); return; }
    const t0 = performance.now(); let raf = 0;
    const step = (t: number) => { const k = Math.min(1, (t - t0) / 700); setV(Math.round(a + (target - a) * k)); if (k < 1) raf = requestAnimationFrame(step); else from.current = target; };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}

/** text with ◎ → the Kring rings icon (the word "Rings" is never spelled out in this sheet) */
const RI = ({ s }: { s: string }) => <>{s.split('◎').map((part, i, a) => <span key={i}>{part}{i < a.length - 1 ? <Rings s={14} cls="ta-rg" /> : null}</span>)}</>;
/** a read that came back empty (race, cold start, failed fetch) is tried again twice, so the rows do not stay missing */
const retry = async <T,>(fn: () => Promise<T | null | undefined>): Promise<T | null> => {
  for (let i = 0; i < 3; i++) { const x = await fn().catch(() => null); if (x) return x; if (i < 2) await new Promise((r) => window.setTimeout(r, 1200)); }
  return null;
};

export function TasksSheetA(props: { lang: string; onClose: () => void; onAsk: (q: string | null) => void; onFace: () => void }) {
  useBackLayer(true, props.onClose);   // 8 Dec (new-build audit): phone Back closes the sheet, never the whole app
  const { lang } = props;
  const L = lang === 'th' ? 'th' : 'en';
  const t7 = rv7Tx(L);
  const { data, err } = useTasks();
  const [more, setMore] = useState(false);
  const [vote, setVote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [noPay, setNoPay] = useState(false);
  const [d, setD] = useState<A.DailySet | null>(null);
  const [rules, setRules] = useState<V3Rules>(() => mergeRules(null));
  const [luck, setLuck] = useState<A.LuckToday | null>(null);
  const [gate, setGate] = useState<A.GateMe | null>(null);
  const [race, setRace] = useState<{ rank: number | null; rt: number }>({ rank: null, rt: 0 });   // 8 Dec: rt = Rings earned today (ledger), NOT the reach points the race ranks by
  const [burst, setBurst] = useState(0);
  const prevPay = useRef<{ paid: boolean; day: boolean } | null>(null);
  const load = () => {
    void retry(() => A.dailySet()).then((x) => setD(x || null)); void retry(() => A.luckToday()).then((x) => setLuck(x && x.on !== false ? x : null)); void A.v3Rules().then((r) => { if (r) setRules(mergeRules(r)); });
    void A.gateMe().then((x) => setGate(x || null));
    // patch13: Rings today from the ledger (kr8_race_today rt); the place from the one shared source (kr8_race_v2 seat under daily rules v2)
    void Promise.all([A.raceToday().catch(() => null), A.myRaceToday().catch(() => null)]).then(([r, p]) => setRace({ rank: p ? p.rank : r?.me?.rank || null, rt: r?.me?.rt ?? 0 }));
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') props.onClose(); };
    window.addEventListener('keydown', onKey);
    const re = () => { void tasksRefresh(); load(); };
    window.addEventListener('kr8:tasks-refresh', re);
    const voted = () => props.onClose();   // 8 Dec one-build: a vote anywhere closes the sheet; the app moves on to the twin row
    window.addEventListener('kr8:voted', voted);
    load();
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('kr8:tasks-refresh', re); window.removeEventListener('kr8:voted', voted); };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  // the old Kring ring animation, only when Rings really land: Daily set paid, streak day counted, or a real claim
  useEffect(() => {
    if (!d) return;
    const cur = { paid: !!d.paid, day: !!d.streak?.today_counts };
    const p = prevPay.current; prevPay.current = cur;
    if (p && ((!p.paid && cur.paid) || (!p.day && cur.day))) { setBurst((n) => n + 1); window.setTimeout(() => { void A.gateMe().then((x) => setGate(x || null)); }, 500); }
  }, [d]);
  useEffect(() => {
    const on = () => setBurst((n) => n + 1);
    window.addEventListener('kr8:rings-landed', on);
    return () => window.removeEventListener('kr8:rings-landed', on);
  }, []);
  const rv7 = useRv7();
  const d2 = useD2();
  const v3 = rv7 && d?.on !== false;
  const voteTask = (data?.tasks || []).find((t) => t.id === 'vote');
  // ONE progress number: the Daily set (flip, vote, heart 3). Without a Daily set answer, the same three from what we know.
  const set: SetIn = d && d.on !== false
    ? { flip: !!d.flip, vote: !!d.vote, hearts: d.hearts ?? 0, goal: d.hearts_goal || 3, paid: !!d.paid }
    : { flip: !!luck?.flipped, vote: !!(voteTask && (voteTask.done || voteTask.claimed)), hearts: 0, goal: 3, paid: false };
  const st = useMemo(() => ringStats(set), [set.flip, set.vote, set.hearts, set.goal, set.paid]);   // eslint-disable-line react-hooks/exhaustive-deps
  const nx = useMemo(() => nextAction(data, set, v3), [data, set.flip, set.vote, set.hearts, set.goal, set.paid, v3]);   // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => buildMore(data, {
    v3,
    streak: d?.streak ? { days: d.streak.days, next_at: d.streak.next_at, today_counts: !!d.streak.today_counts, rings: d.streak.today_counts && d.streak.days === 3 ? rules.streak.d3 : d.streak.next_rings || (d.streak.days >= 7 ? rules.streak.d7 : rules.streak.d3) } : null,
    post: d ? { posted: Math.min(rules.post.per_day, d.reels_today ?? (d.posted_today ? 1 : 0)), per_day:
      rules.post.per_day, reel: rules.post.reel, photo: rules.post.photo } : null,   // reels only (m479; older server: any post)
    invite: rules.rv5.friend,
  }), [data, d, rules, v3]);
  // 8 Dec (audit: "0 Rings today" right after a +1 vote): "today" used to print reach POINTS under the word Rings. Now: Rings earned today from the ledger
  // (daily race row, or the task counter, whichever is higher); the week can never read lower than today
  const todayRings = Math.max(race.rt, typeof data?.rings_today === 'number' ? data.rings_today : 0);
  const tk = ringsOf(Math.max(gate ? gate.rings_week : 0, todayRings) || (gate ? gate.rings_week : null), rules.seat_min_rings || 50);
  const shown = useCountUp(tk.have);
  if (!data?.on || !data.tasks) {
    return (
      <div className="dt-wrap ta-wrap" role="dialog">
        <div className="dt-dim" onClick={props.onClose} />
        <div className="dt-sheet ta-sheet"><div className="dt-grab" /><p className="dt-msg">{err ? '…' : '…'}</p></div>
      </div>
    );
  }
  const claim = async (id: TaskId) => {
    if (!data.verified) { props.onFace(); return; }
    setBusy(true); setNoPay(false);
    try { const before = data.rings_today || 0; const nd = await taskClaim(id); tasksSet(nd); if ((nd.rings_today || 0) > before) { setBurst((n) => n + 1); v8sfx('confirm'); } else setNoPay(true); } catch (e) { if ((e as { code?: string }).code === 'TASK_FACE') props.onFace(); } finally { setBusy(false); }
  };
  const go = (fn: () => void) => { props.onClose(); fn(); };
  const doStep = (k: StepKey) => {
    if (k === 'flip') go(() => openSoi('luck'));
    else if (k === 'vote') setVote(true);
    else go(() => openSoi('thread'));
  };
  const doTask = (t: TaskRow, collect: boolean) => {
    if (collect) { void claim(t.id); return; }
    if (t.id === 'ask') { props.onAsk(t.question?.id || null); return; }
    if (t.id === 'watch') { props.onClose(); window.dispatchEvent(new Event('kr8:watch-go')); return; }
    if (t.id === 'photo') { if (!data.verified) { props.onFace(); return; } props.onClose(); openPhotoSheet(); }
  };
  const actRow = (r: ARow) => {
    if (r.task) { doTask(r.task, !!r.claim); return; }
    switch (r.key) {
      case 'streak': go(() => openSoi('thread')); break;
      case 'reel': go(() => openQuest('reel')); break;
      case 'invite': go(shareMyLink); break;
      case 'hi': go(() => window.dispatchEvent(new Event('kr8:wave-people'))); break;
    }
  };
  const stepLabel = (k: StepKey) => wtt(lang, k === 'flip' ? 'sFlip' : k === 'vote' ? 'sVote' : 'sHearts');
  const rowLabel = (r: ARow): string => ({ watch: wtt(lang, 'tWatch'), ask: wtt(lang, 'tAsk'), photo: wtt(lang, 'tPhoto'), reel: wtt(lang, 'tReel'), streak: wtt(lang, 'tStreak'), invite: wtt(lang, 'tInvite'), hi: wtt(lang, 'tHi') } as Record<string, string>)[r.key];
  const rowIcon = (r: ARow): string => ({ streak: 'fire', invite: 'invite', hi: 'hi', reel: 'reel' } as Record<string, string>)[r.key] || r.key;
  const top = rows.slice(0, 4), rest = rows.slice(4);   // 9 Dec balanced
  const rs = resetsParts(data.resets_at);
  const pct = st.done / 3;
  const R = 62, C = 2 * Math.PI * R;
  const ang = -Math.PI / 2 + 2 * Math.PI * Math.max(0.04, pct);
  const cx = 78 + R * Math.cos(ang), cy = 78 + R * Math.sin(ang);
  const ico = (s: string) => s.replace(/ ?(Rings|ริง)/g, ' ◎');
  // patch13 (founder 15 Dec): the weekly prize is over, so under daily rules v2 the header drops "N this week" (today's Rings + seat only)
  const todayPart = ico(race.rank ? t7('tkPeopleL', todayRings, race.rank) : t7('tkPeopleL0', todayRings));
  const sumLine = d2 ? todayPart : `${t7('tkFull', shown)} · ${todayPart}`;
  const nextText = (): string => {
    if (!nx) return '';
    if (nx.kind === 'step') return nx.key === 'flip' ? wtt(lang, 'nextUp', { t: stepLabel('flip'), n: rules.luck.p10 > 0 ? 10 : 3 }) : nx.key === 'vote' ? wtt(lang, 'nextN', { t: stepLabel('vote'), n: 1 }) : wtt(lang, 'next', { t: stepLabel('hearts') });
    const n = Math.max(0, nx.task.rings || 0);
    const t = rowLabel({ key: nx.task.id as ARow['key'], done: false, rings: n });
    return nx.kind === 'collect' ? wtt(lang, 'collect', { t, n }) : n > 0 ? wtt(lang, 'nextN', { t, n }) : wtt(lang, 'next', { t });
  };
  const onNext = () => { if (!nx) return; if (nx.kind === 'step') doStep(nx.key); else doTask(nx.task, nx.kind === 'collect'); };
  const stepRow = (k: StepKey, done: boolean, prog?: string) => {
    const rw = k === 'flip' ? <RI s={`${t7('tkUpTo', 10)} ◎`} /> : k === 'vote' ? <RI s="+1 ◎" /> : null;
    return (
      <div key={k}>
        {done
          ? <p className="ta-ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" /></svg>{wtt(lang, 'doneLine', { t: stepLabel(k) })}</p>
          : (
            <button type="button" className="ta-row" data-task={k} onClick={() => doStep(k)}>
              <Icon id={k === 'flip' ? 'luck' : k === 'vote' ? 'vote' : 'hi2'} /><span className="ta-rt">{stepLabel(k)}</span>
              {prog ? <span className="ta-pg">{prog}</span> : null}
              {rw ? <span className="ta-rw">{rw}</span> : null}
              <span className="ta-go">{wtt(lang, 'go')}</span>
            </button>
          )}
      </div>
    );
  };
  return (
    <div className="dt-wrap ta-wrap" role="dialog" aria-label={wtt(lang, 'today')} lang={L}>
      <div className="dt-dim" onClick={props.onClose} />
      <div className="dt-sheet ta-sheet" id="dtSheet">
        <div className="dt-grab" />
        {noPay ? <p className="dt-msg err" role="alert">{wtt(lang, 'noPay')}</p> : null}
        {burst > 0 ? <span key={burst} className="ta-burst" aria-hidden="true"><Rings s={22} /><Rings s={16} /><Rings s={12} /><Rings s={18} /><Rings s={13} /></span> : null}
        <button type="button" className="ta-x" id="taClose" aria-label={L === 'th' ? 'ปิด' : tx('Close')} onClick={props.onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        <div className="ta-sum" id="taSum">
          <span className="ta-st"><RingsMark /><span><RI s={sumLine} /></span></span>
          <button type="button" className="ta-share" id="taShare" onClick={() => go(shareMyLink)}>{wtt(lang, 'share')}</button>
        </div>
        <div className="ta-ringbox" id="taRing">
          <svg viewBox="0 0 156 156" className="ta-ring" aria-hidden="true">
            <defs><linearGradient id="taG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5B6CFF" /><stop offset="1" stopColor="#FF4FA3" /></linearGradient></defs>
            <circle cx="78" cy="78" r={R} className="tr" />
            <circle cx="78" cy="78" r={R} className="fl" strokeDasharray={`${C * pct} ${C}`} transform="rotate(-90 78 78)" />
          </svg>
          <div className="ta-mid"><b>{st.done}/3</b><small>{wtt(lang, 'daily')}</small></div>
          <span className="ta-chestpos" style={{ left: `${(cx / 156) * 100}%`, top: `${(cy / 156) * 100}%` }}><Chest open={st.all} /></span>
        </div>
        <p className="ta-line" id="taLine"><RI s={set.paid ? wtt(lang, 'setPaid', { n: rules.daily_set }) : wtt(lang, 'setLine', { n: rules.daily_set })} /></p>
        {nx ? (
          <button type="button" className="ta-next" id="taNext" disabled={busy} onClick={onNext}><RI s={nextText()} /></button>
        ) : <div className="ta-next done" id="taNext" aria-live="polite">{wtt(lang, 'seeTomorrow')}</div>}
        {/* patch13 (tester fix 06): a visible way out, like the check-in sheet; closing never claims anything */}
        <button type="button" className="ta-later" id="taLater" onClick={props.onClose}>{L === 'th' ? 'ไว้ทีหลัง' : tx('Later')}</button>
        <p className="ta-bh" id="taSetH">{wtt(lang, 'setH')}</p>
        <div className="ta-set" id="taSet">{setSteps(set).map((x) => stepRow(x.key, x.done, x.prog))}</div>
        {/* 9 Dec balanced: the top 4 ways to earn are shown straight away (Saturday had every task on one screen); the rest stay under the button */}
        <p className="ta-bh" id="taTopH">{wtt(lang, 'topH')}</p>
        <div className="ta-top" id="taTop">
          {top.map((r) => (
              <div key={r.key}>
                {r.done
                  ? <p className="ta-ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" /></svg>{wtt(lang, 'doneLine', { t: rowLabel(r) })}</p>
                  : (
                    <button type="button" className="ta-row" data-task={r.key} onClick={() => actRow(r)}>
                      <Icon id={rowIcon(r)} /><span className="ta-rt">{rowLabel(r)}</span>
                      {r.prog ? <span className="ta-pg">{r.prog}</span> : null}
                      {r.rings > 0 ? <span className="ta-rw"><RI s={wtt(lang, 'ringsN', { n: r.rings })} /></span> : null}
                      <span className={`ta-go${r.claim ? ' claim' : ''}`}>{wtt(lang, r.claim ? 'claim' : 'go')}</span>
                    </button>
                  )}
              </div>
          ))}
        </div>
        {rest.length ? (
        <section className={`ta-g${more ? ' open' : ''}`} data-g="more">
          <button type="button" className="ta-gh" id="taMore" aria-expanded={more} onClick={() => setMore(!more)}>
            <b>{wtt(lang, 'moreH')}</b><i className="ta-chev" aria-hidden="true" />
          </button>
          <div className="ta-gb"><div className="ta-gi">
            {rest.map((r) => (
              <div key={r.key}>
                {r.done
                  ? <p className="ta-ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" /></svg>{wtt(lang, 'doneLine', { t: rowLabel(r) })}</p>
                  : (
                    <button type="button" className="ta-row" data-task={r.key} onClick={() => actRow(r)}>
                      <Icon id={rowIcon(r)} /><span className="ta-rt">{rowLabel(r)}</span>
                      {r.prog ? <span className="ta-pg">{r.prog}</span> : null}
                      {r.rings > 0 ? <span className="ta-rw"><RI s={wtt(lang, 'ringsN', { n: r.rings })} /></span> : null}
                      <span className={`ta-go${r.claim ? ' claim' : ''}`}>{wtt(lang, r.claim ? 'claim' : 'go')}</span>
                    </button>
                  )}
              </div>
            ))}
          </div></div>
        </section>
        ) : null}
        {rs ? <p className="ta-reset">{rs.h > 0 ? wtt(lang, 'resets', { h: rs.h }) : wtt(lang, 'resetsM', { m: rs.m })}</p> : null}
        <button type="button" className="ta-help" id="taHelp" onClick={() => go(openHelp)}>{wtt(lang, 'help')}</button>
      </div>
      {vote ? <VoteSheet lang={lang} onClose={() => { setVote(false); void tasksRefresh(); load(); }} /> : null}
    </div>
  );
}
