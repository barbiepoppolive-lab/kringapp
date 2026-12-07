/** Daily tasks, Design A "Ring + Next" (founder approved 8 Dec 2026). A progress ring with a small chest at its end, ONE big pink
 *  button for the next task (tap = straight into it), then three groups (Quick · Share · Friends) collapsed by default.
 *  Finished tasks shrink to a small tick line. Same data as before (kr8_tasks_today); the server still decides every Ring. */
import { useEffect, useMemo, useState } from 'react';
import { taskClaim, taskState, type TaskId, type TaskRow } from '../v5Tasks';
import { VoteSheet, tasksRefresh, tasksSet, useTasks } from '../V5Tasks';
import { openPhotoSheet } from '../V5Ret10';
import { groupStats, nextTask, resetsParts, ringStats, type GroupId } from './tasksA';
import { wtt } from './strings';
import './tasksA.css';

const TITLE: Record<string, 'tVote' | 'tWatch' | 'tOpen' | 'tAsk' | 'tPhoto' | 'tPost'> = { vote: 'tVote', watch: 'tWatch', open: 'tOpen', ask: 'tAsk', photo: 'tPhoto', post: 'tPost' };
const IC: Record<string, React.ReactNode> = {
  vote: <path d="M12 3v18M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z" />, watch: <><circle cx="12" cy="12" r="9" /><path d="M10 8.5v7l6-3.5z" /></>,
  open: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2" /></>, ask: <><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9.5h8M8 12.5h5" /></>,
  photo: <><rect x="4" y="5" width="16" height="14" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="M5 17l4.5-4.5 3 3 2.5-2.5L19 17" /></>,
  post: <><path d="M4 8h3l2-2.5h6L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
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

export function TasksSheetA(props: { lang: string; onClose: () => void; onAsk: (q: string | null) => void; onFace: () => void }) {
  const { lang } = props;
  const { data, err } = useTasks();
  const [open, setOpen] = useState<GroupId | null>(null);
  const [vote, setVote] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') props.onClose(); };
    window.addEventListener('keydown', onKey);
    const re = () => { void tasksRefresh(); };
    window.addEventListener('kr8:tasks-refresh', re);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('kr8:tasks-refresh', re); };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const st = useMemo(() => ringStats(data), [data]);
  const nx = useMemo(() => nextTask(data), [data]);
  const groups = useMemo(() => groupStats(data), [data]);
  if (!data?.on || !data.tasks) {
    return (
      <div className="dt-wrap" role="dialog">
        <div className="dt-dim" onClick={props.onClose} />
        <div className="dt-sheet ta-sheet"><div className="dt-grab" /><p className="dt-msg">{err ? '…' : '…'}</p></div>
      </div>
    );
  }
  const claim = async (id: TaskId) => {
    if (!data.verified) { props.onFace(); return; }
    setBusy(true);
    try { tasksSet(await taskClaim(id)); } catch (e) { if ((e as { code?: string }).code === 'TASK_FACE') props.onFace(); } finally { setBusy(false); }
  };
  const act = (t: TaskRow, collect: boolean) => {
    if (collect || t.id === 'open') { void claim(t.id); return; }
    if (t.id === 'ask') { props.onAsk(t.question?.id || null); return; }
    if (t.id === 'vote') { if (t.vote?.kind === 'roast') { props.onAsk(null); return; } setVote(true); return; }
    if (t.id === 'watch') { props.onClose(); return; }
    if (t.id === 'post') { props.onClose(); window.dispatchEvent(new Event('kr8:post')); return; }
    if (t.id === 'photo') { if (!data.verified) { props.onFace(); return; } props.onClose(); openPhotoSheet(); }
  };
  const label = (t: TaskRow) => wtt(lang, TITLE[t.id] || 'tPost');
  const rs = resetsParts(data.resets_at);
  const pct = st.total ? st.done / st.total : 0;
  const R = 62, C = 2 * Math.PI * R;
  // the chest sits on the ring where the arc ends (12 o'clock + progress)
  const ang = -Math.PI / 2 + 2 * Math.PI * Math.max(0.04, pct);
  const cx = 78 + R * Math.cos(ang), cy = 78 + R * Math.sin(ang);
  const L = lang === 'th' ? 'th' : 'en';
  return (
    <div className="dt-wrap" role="dialog" aria-label={wtt(lang, 'today')} lang={L}>
      <div className="dt-dim" onClick={props.onClose} />
      <div className="dt-sheet ta-sheet" id="dtSheet">
        <div className="dt-grab" />
        <div className="ta-ringbox" id="taRing">
          <svg viewBox="0 0 156 156" className="ta-ring" aria-hidden="true">
            <defs><linearGradient id="taG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5B6CFF" /><stop offset="1" stopColor="#FF4FA3" /></linearGradient></defs>
            <circle cx="78" cy="78" r={R} className="tr" />
            <circle cx="78" cy="78" r={R} className="fl" strokeDasharray={`${C * pct} ${C}`} transform="rotate(-90 78 78)" />
          </svg>
          <div className="ta-mid"><b>{st.done}/{st.total}</b><small>{wtt(lang, 'today')}</small></div>
          <span className="ta-chestpos" style={{ left: `${(cx / 156) * 100}%`, top: `${(cy / 156) * 100}%` }}><Chest open={st.all} /></span>
        </div>
        <p className="ta-line" id="taLine">{st.all ? wtt(lang, 'allDone') : `${wtt(lang, 'today')} ${st.done}/${st.total} · ${wtt(lang, 'left', { n: st.ringsLeft })}`}</p>
        {nx ? (
          <button type="button" className="ta-next" id="taNext" disabled={busy} onClick={() => act(nx.task, nx.collect)}>
            {wtt(lang, nx.collect ? 'collect' : 'next', { t: label(nx.task), n: nx.task.rings })}
          </button>
        ) : <div className="ta-next done" id="taNext" aria-live="polite">{wtt(lang, 'seeTomorrow')}</div>}
        <div className="ta-groups">
          {groups.map((g) => {
            const isOpen = open === g.id;
            return (
              <section key={g.id} className={`ta-g${isOpen ? ' open' : ''}`} data-g={g.id}>
                <button type="button" className="ta-gh" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : g.id)}>
                  <b>{wtt(lang, g.id === 'quick' ? 'gQuick' : 'gShare')}</b>
                  <span className="ta-gr">{g.done === g.total ? '✓' : `${g.done}/${g.total} · ${wtt(lang, 'ringsN', { n: g.ringsLeft })}`}</span>
                  <i className="ta-chev" aria-hidden="true" />
                </button>
                <div className="ta-gb"><div className="ta-gi">
                  {g.rows.map((t) => {
                    const s = taskState(t);
                    return s === 'done'
                      ? <p key={t.id} className="ta-ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" /></svg>{wtt(lang, 'doneLine', { t: label(t) })}</p>
                      : (
                        <button key={t.id} type="button" className="ta-row" data-task={t.id} onClick={() => act(t, s === 'claim')}>
                          <Icon id={t.id} /><span className="ta-rt">{label(t)}</span>
                          <span className="ta-rw">{wtt(lang, 'ringsN', { n: t.rings })}</span>
                          <span className={`ta-go${s === 'claim' ? ' claim' : ''}`}>{wtt(lang, s === 'claim' ? 'claim' : 'go')}</span>
                        </button>
                      );
                  })}
                </div></div>
              </section>
            );
          })}
          <section className={`ta-g${open === 'friends' ? ' open' : ''}`} data-g="friends">
            <button type="button" className="ta-gh" aria-expanded={open === 'friends'} onClick={() => setOpen(open === 'friends' ? null : 'friends')}>
              <b>{wtt(lang, 'gFriends')}</b><span className="ta-gr">{wtt(lang, 'ringsN', { n: 25 })}</span><i className="ta-chev" aria-hidden="true" />
            </button>
            <div className="ta-gb"><div className="ta-gi">
              <button type="button" className="ta-row" data-task="invite" onClick={() => { props.onClose(); window.dispatchEvent(new Event('kr8:wave-invite')); }}>
                <Icon id="invite" /><span className="ta-rt">{wtt(lang, 'tInvite')}</span><span className="ta-rw">{wtt(lang, 'ringsN', { n: 25 })}</span><span className="ta-go">{wtt(lang, 'go')}</span>
              </button>
              <button type="button" className="ta-row" data-task="hi" onClick={() => { props.onClose(); window.dispatchEvent(new Event('kr8:wave-people')); }}>
                <Icon id="hi" /><span className="ta-rt">{wtt(lang, 'tHi')}</span><span className="ta-go">{wtt(lang, 'go')}</span>
              </button>
            </div></div>
          </section>
        </div>
        {rs ? <p className="ta-reset">{rs.h > 0 ? wtt(lang, 'resets', { h: rs.h }) : wtt(lang, 'resetsM', { m: rs.m })}</p> : null}
      </div>
      {vote ? <VoteSheet lang={lang} onClose={() => setVote(false)} /> : null}
    </div>
  );
}
