/** Daily tasks, Design A "Ring + Next" (founder approved 8 Dec 2026). A progress ring with a small chest at its end, ONE big pink
 *  button for the next task (tap = straight into it), then three groups (Quick · Share · Friends) collapsed by default.
 *  Finished tasks shrink to a small tick line. Same data as before (kr8_tasks_today); the server still decides every Ring. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { taskClaim, type TaskId, type TaskRow } from '../v5Tasks';
import { Rings, VoteSheet, tasksRefresh, tasksSet, useTasks } from '../V5Tasks';
import { openPhotoSheet } from '../V5Ret10';
import { buildGroups, deadV3, nextTask, resetsParts, ringStats, type ARow, type GroupId } from './tasksA';
import * as A from '../soiApi';
import { mergeRules, useRv7, type V3Rules } from '../revamp7';
import { ringsOf } from '../V7Earn';
import { RingsMark } from '../IconRail';
import { useBackLayer } from '../backStack';
import { rv7Tx } from '../rv7Strings';
import { openQuest, openSoi, shareMyLink } from '../V7DailySet';
import { wtt } from './strings';
import './tasksA.css';

const TITLE: Record<string, 'tVote' | 'tWatch' | 'tOpen' | 'tAsk' | 'tPhoto' | 'tPost'> = { vote: 'tVote', watch: 'tWatch', open: 'tOpen', ask: 'tAsk', photo: 'tPhoto', post: 'tPost' };
const IC: Record<string, React.ReactNode> = {
  vote: <path d="M12 3v18M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z" />, watch: <><circle cx="12" cy="12" r="9" /><path d="M10 8.5v7l6-3.5z" /></>,
  open: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2" /></>, ask: <><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9.5h8M8 12.5h5" /></>,
  photo: <><rect x="4" y="5" width="16" height="14" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="M5 17l4.5-4.5 3 3 2.5-2.5L19 17" /></>,
  post: <><path d="M4 8h3l2-2.5h6L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  fire: <path d="M12 21c-3.9 0-7-2.8-7-6.6 0-3.1 2-5.2 3.6-7 .4 1.7 1.4 2.7 2.4 3.1C11 7 12.5 4.6 15 3c-.3 2.7.8 4.6 2.2 6.2C18.4 10.6 19 12.2 19 14.4 19 18.2 15.9 21 12 21z" />, set: <><circle cx="12" cy="12" r="8" /><path d="M8.5 12.2l2.4 2.4 4.6-5" /></>, luck: <><rect x="5" y="4" width="14" height="16" rx="3" /><path d="M12 8.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z" /></>, reel: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M10 9l5 3-5 3z" /></>, bring: <><circle cx="9" cy="8.5" r="3.2" /><circle cx="16.5" cy="9.5" r="2.6" /><path d="M3.5 19c0-3.2 2.5-5.5 5.5-5.5s5.5 2.3 5.5 5.5M14.5 14c3 0 5.5 1.8 5.5 5" /></>,
  invite: <><circle cx="9" cy="8" r="3.2" /><path d="M3 19c.6-3 3-4.8 6-4.8s5.4 1.8 6 4.8M18 8v6M15 11h6" /></>, hi: <path d="M7 11V6.5a1.5 1.5 0 0 1 3 0V11m0-5a1.5 1.5 0 0 1 3 0v5m0-4a1.5 1.5 0 0 1 3 0v6c0 4-2.5 6-5.5 6S6 17.5 5 14.5L4 12" />,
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
  const [open, setOpen] = useState<GroupId | null>(null);
  const [vote, setVote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [d, setD] = useState<A.DailySet | null>(null);
  const [rules, setRules] = useState<V3Rules>(() => mergeRules(null));
  const [luck, setLuck] = useState<A.LuckToday | null>(null);
  const [reach, setReach] = useState<A.ReachToday | null>(null);
  const [gate, setGate] = useState<A.GateMe | null>(null);
  const [race, setRace] = useState<{ rank: number | null; pts: number }>({ rank: null, pts: 0 });
  const [burst, setBurst] = useState(0);
  const prevPay = useRef<{ paid: boolean; day: boolean } | null>(null);
  const load = () => {
    void retry(() => A.dailySet()).then((x) => setD(x || null)); void retry(() => A.luckToday()).then((x) => setLuck(x && x.on !== false ? x : null)); void A.v3Rules().then((r) => { if (r) setRules(mergeRules(r)); });
    void A.reachToday().then((x) => setReach(x || null)); void A.gateMe().then((x) => setGate(x || null));
    void A.raceToday().then((r) => setRace({ rank: r?.me?.rank || null, pts: r?.me?.points ?? 0 }));
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') props.onClose(); };
    window.addEventListener('keydown', onKey);
    const re = () => { void tasksRefresh(); load(); };
    window.addEventListener('kr8:tasks-refresh', re);
    load();
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('kr8:tasks-refresh', re); };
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
  const v3 = rv7 && d?.on !== false;   // Rings v3: the old per-task Rings pay 0, so no Collect and no +N on those rows
  const st = useMemo(() => ringStats(data, v3), [data, v3]);
  const nx = useMemo(() => nextTask(data, v3), [data, v3]);
  const minF = rules.rv5.min_friends || 4;
  const groups = useMemo(() => buildGroups(data, {
    v3,
    set: d && d.on !== false ? { done: [!!d.flip, !!d.vote, (d.hearts ?? 0) >= (d.hearts_goal || 3)].filter(Boolean).length, paid: !!d.paid, rings: rules.daily_set }
      : v3 ? { done: [!!luck?.flipped, !!(data?.tasks || []).find((t) => t.id === 'vote' && (t.done || t.claimed))].filter(Boolean).length, paid: false, rings: rules.daily_set } : null,   // no kr8_daily_set answer: show the row from what we know
    streak: d?.streak ? { days: d.streak.days, next_at: d.streak.next_at, today_counts: !!d.streak.today_counts, rings: d.streak.next_rings || rules.streak.d3 } : null,
    luckDone: luck ? !!luck.flipped && !!luck.posted : !!d?.flip && !!d?.posted_today,
    luck: luck ? { done: !!luck.flipped && !!luck.posted } : d && d.on !== false ? { done: !!d.flip && !!d.posted_today } : null,
    post: d ? { posted: d.posted_today ? 1 : 0, per_day: rules.post.per_day, reel: rules.post.reel, photo: rules.post.photo } : null,
    reach: reach?.on ? (!reach.paid1 ? { n: 1, views: reach.views, rings: reach.reach1, done: false } : { n: reach.reach5_n, views: reach.views, rings: reach.reach5, done: !!reach.paid5 }) : null,
    invite: rules.invite.inviter,
    friends: gate && typeof gate.friends_week === 'number' ? { have: gate.friends_week, need: minF, rings: rules.reach.friends3, pending: gate.friends_pending || 0 } : null,
  }), [data, d, luck, rules, reach, gate, minF, v3]);   // eslint-disable-line react-hooks/exhaustive-deps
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
    setBusy(true);
    try { const before = data.rings_today || 0; const nd = await taskClaim(id); tasksSet(nd); if ((nd.rings_today || 0) > before) setBurst((n) => n + 1); } catch (e) { if ((e as { code?: string }).code === 'TASK_FACE') props.onFace(); } finally { setBusy(false); }
  };
  const act = (t: TaskRow, collect: boolean) => {
    if (deadV3(t, v3)) { if (t.id === 'post') { props.onClose(); window.dispatchEvent(new Event('kr8:post')); } return; }   // Rings v3: open/post never claim
    if (collect || t.id === 'open') { void claim(t.id); return; }
    if (t.id === 'ask') { props.onAsk(t.question?.id || null); return; }
    if (t.id === 'vote') { if (t.vote?.kind === 'roast') { props.onAsk(null); return; } setVote(true); return; }
    if (t.id === 'watch') { props.onClose(); return; }
    if (t.id === 'post') { props.onClose(); window.dispatchEvent(new Event('kr8:post')); return; }
    if (t.id === 'photo') { if (!data.verified) { props.onFace(); return; } props.onClose(); openPhotoSheet(); }
  };
  const go = (fn: () => void) => { props.onClose(); fn(); };
  const actRow = (r: ARow) => {
    if (r.task) { act(r.task, !!r.claim); return; }
    switch (r.key) {
      case 'set': if (!d?.flip) go(() => openSoi('luck')); else if (!d?.vote) setVote(true); else go(() => openSoi('thread')); break;
      case 'streak': go(() => openSoi('thread')); break;
      case 'luck': go(() => openSoi('luck')); break;
      case 'reel': go(() => openQuest('reel')); break;
      case 'qphoto': go(() => openQuest('photo')); break;
      case 'invite': go(() => openQuest('invite')); break;
      case 'bring': case 'friends4': go(shareMyLink); break;
      case 'hi': go(() => window.dispatchEvent(new Event('kr8:wave-people'))); break;
    }
  };
  const label = (t: TaskRow) => wtt(lang, TITLE[t.id] || 'tPost');
  const rowLabel = (r: ARow): string => {
    if (r.task) return label(r.task);
    switch (r.key) {
      case 'set': return t7('qxSet'); case 'streak': return t7('qxStreak'); case 'luck': return t7('hwLuck');
      case 'reel': return t7('qxReel'); case 'qphoto': return t7('qxPhoto'); case 'invite': return t7('qxInvite');
      case 'bring': return t7('tkBring'); case 'friends4': return t7('tkFr4', minF); default: return wtt(lang, 'tHi');
    }
  };
  const rowIcon = (r: ARow): string => ({ set: 'set', streak: 'fire', luck: 'luck', reel: 'reel', qphoto: 'photo', invite: 'invite', bring: 'bring', friends4: 'invite', hi: 'hi' } as Record<string, string>)[r.key] || r.key;
  const rs = resetsParts(data.resets_at);
  const pct = st.total ? st.done / st.total : 0;
  const R = 62, C = 2 * Math.PI * R;
  const ang = -Math.PI / 2 + 2 * Math.PI * Math.max(0.04, pct);
  const cx = 78 + R * Math.cos(ang), cy = 78 + R * Math.sin(ang);
  const tk = ringsOf(gate ? gate.rings_week : null, rules.seat_min_rings || 50);
  const shown = useCountUp(tk.have);
  const ico = (s: string) => s.replace(/ ?(Rings|ริง)/g, ' ◎');
  const sumLine = `${t7('tkFull', shown)} · ${ico(race.rank ? t7('tkPeopleL', race.pts, race.rank) : t7('tkPeopleL0', race.pts))}`;
  const frSub = `${t7('tkFrSub', rules.rv5.active_days || 3)}${gate && (gate.friends_pending || 0) > 0 ? ` · ${t7('tkOnWay', gate.friends_pending || 0)}` : ''}`;
  return (
    <div className="dt-wrap ta-wrap" role="dialog" aria-label={wtt(lang, 'today')} lang={L}>
      <div className="dt-dim" onClick={props.onClose} />
      <div className="dt-sheet ta-sheet" id="dtSheet">
        <div className="dt-grab" />
        {burst > 0 ? <span key={burst} className="ta-burst" aria-hidden="true"><Rings s={22} /><Rings s={16} /><Rings s={12} /><Rings s={18} /><Rings s={13} /></span> : null}
        <button type="button" className="ta-x" id="taClose" aria-label={L === 'th' ? 'ปิด' : 'Close'} onClick={props.onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        <div className="ta-sum" id="taSum">
          <span className="ta-st"><RingsMark /><span><RI s={sumLine} /></span></span>
          <button type="button" className="ta-share" id="taShare" onClick={() => go(shareMyLink)}>{t7('bdShare')}</button>
        </div>
        <div className="ta-ringbox" id="taRing">
          <svg viewBox="0 0 156 156" className="ta-ring" aria-hidden="true">
            <defs><linearGradient id="taG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5B6CFF" /><stop offset="1" stopColor="#FF4FA3" /></linearGradient></defs>
            <circle cx="78" cy="78" r={R} className="tr" />
            <circle cx="78" cy="78" r={R} className="fl" strokeDasharray={`${C * pct} ${C}`} transform="rotate(-90 78 78)" />
          </svg>
          <div className="ta-mid"><b>{st.done}/{st.total}</b><small>{wtt(lang, 'daily')}</small></div>
          <span className="ta-chestpos" style={{ left: `${(cx / 156) * 100}%`, top: `${(cy / 156) * 100}%` }}><Chest open={st.all} /></span>
        </div>
        <p className="ta-line" id="taLine">{st.all ? wtt(lang, 'dailyDone').replace('6/6', `${st.done}/${st.total}`) : <RI s={wtt(lang, 'left', { n: st.ringsLeft })} />}</p>
        {nx ? (
          <button type="button" className="ta-next" id="taNext" disabled={busy} onClick={() => act(nx.task, nx.collect)}>
            <RI s={wtt(lang, nx.collect ? 'collect' : 'next', { t: label(nx.task), n: nx.task.rings })} />
          </button>
        ) : <div className="ta-next done" id="taNext" aria-live="polite">{wtt(lang, 'seeTomorrow')}</div>}
        <p className="ta-bh" id="taBonus">{wtt(lang, 'bonus')}</p>
        <div className="ta-groups">
          {groups.map((g) => {
            const isOpen = open === g.id;
            return (
              <section key={g.id} className={`ta-g${isOpen ? ' open' : ''}`} data-g={g.id}>
                <button type="button" className="ta-gh" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : g.id)}>
                  <b>{wtt(lang, g.id === 'quick' ? 'gQuick' : g.id === 'share' ? 'gShare' : 'gFriends')}</b>
                  <span className="ta-gr">{g.done === g.total ? '✓' : <>{g.done}/{g.total}{g.ringsLeft > 0 ? <> · <RI s={wtt(lang, 'ringsN', { n: g.ringsLeft })} /></> : null}</>}</span>
                  <i className="ta-chev" aria-hidden="true" />
                </button>
                <div className="ta-gb"><div className="ta-gi">
                  {g.rows.map((r) => (
                    <div key={r.key}>
                      {r.done
                        ? <p className="ta-ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" /></svg>{wtt(lang, 'doneLine', { t: rowLabel(r) })}</p>
                        : (
                          <button type="button" className="ta-row" data-task={r.key} onClick={() => actRow(r)}>
                            <Icon id={rowIcon(r)} /><span className="ta-rt">{rowLabel(r)}</span>
                            {r.prog ? <span className="ta-pg">{r.prog}</span> : null}
                            {r.key === 'luck' ? <span className="ta-rw"><RI s={`${t7('tkUpTo', 10)} ◎`} /></span> : r.rings > 0 ? <span className="ta-rw"><RI s={wtt(lang, 'ringsN', { n: r.rings })} /></span> : null}
                            <span className={`ta-go${r.claim ? ' claim' : ''}`}>{wtt(lang, r.claim ? 'claim' : 'go')}</span>
                          </button>
                        )}
                      {r.auto && !r.done ? <p className="ta-sub">{wtt(lang, 'autoPost')}</p> : null}
                      {r.key === 'friends4' && !r.done ? <p className="ta-sub" id="taFrSub">{frSub}</p> : null}
                    </div>
                  ))}
                </div></div>
              </section>
            );
          })}
        </div>
        {rs ? <p className="ta-reset">{rs.h > 0 ? wtt(lang, 'resets', { h: rs.h }) : wtt(lang, 'resetsM', { m: rs.m })}</p> : null}
      </div>
      {vote ? <VoteSheet lang={lang} onClose={() => { setVote(false); load(); }} /> : null}
    </div>
  );
}
