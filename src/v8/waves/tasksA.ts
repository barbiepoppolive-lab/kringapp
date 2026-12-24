/** Daily tasks, Design A (8 Dec 2026), one-build revision: pure logic on top of kr8_tasks_today (no backend change).
 *  ONE progress number everywhere = the Daily set (flip · vote · heart 3 = n/3). Everything else is a plain "more ways to earn" list.
 *  Only things the server really pays are listed: no check-in row, no "bring people" views, no "bring 4 friends". */
import type { TaskId, TaskRow, TasksToday } from '../v5Tasks';

/** order of the bonus tasks (the Daily set steps always come first) */
export const NEXT_ORDER: TaskId[] = ['watch', 'ask', 'photo'];

/** the task ids that pay 0 through kr8_task_claim under Rings v3 (open = old check-in, post = pays on approval through the post path) */
export const deadV3 = (t: TaskRow, v3: boolean) => v3 && (t.id === 'open' || t.id === 'post' || t.id === 'photo');   // 9 Dec: a photo post is paid by its own post row (rvpost), kr8_task_claim('photo') pays 0
const isDoable = (t: TaskRow) => !t.soon && t.id !== 'bonus' && t.id !== 'say' && t.id !== 'open' && t.id !== 'post';
export const doableRows = (d: TasksToday | null | undefined): TaskRow[] => (d?.tasks || []).filter(isDoable);
export const isClaimed = (t: TaskRow) => !!t.claimed;
export const isReady = (t: TaskRow) => !!t.done && !t.claimed;

export type StepKey = 'flip' | 'vote' | 'hearts';
export interface SetIn { flip: boolean; vote: boolean; hearts: number; goal: number; paid: boolean }
export interface SetStep { key: StepKey; done: boolean; prog?: string }
export const setSteps = (s: SetIn): SetStep[] => [
  { key: 'flip', done: !!s.flip }, { key: 'vote', done: !!s.vote },
  { key: 'hearts', done: s.hearts >= s.goal, prog: `${Math.min(s.hearts, s.goal)}/${s.goal}` },
];
export const setDoneN = (s: SetIn | null): number => (s ? setSteps(s).filter((x) => x.done).length : 0);

export interface RingStats { done: number; total: number; all: boolean }
/** the ring in the sheet, the orb and the Me card all read this: Daily set n/3 (fallback when the server has no Daily set: the vote row) */
export function ringStats(s: SetIn | null): RingStats {
  const n = setDoneN(s);
  return { done: n, total: 3, all: n === 3 };
}

export type Next = { kind: 'collect'; task: TaskRow } | { kind: 'step'; key: StepKey } | { kind: 'task'; task: TaskRow };
/** The one big button: a finished-but-uncollected task, then the first undone Daily set step, then the next bonus task. null = all done. */
export function nextAction(d: TasksToday | null | undefined, s: SetIn | null, v3 = false): Next | null {
  const rows = doableRows(d);
  const rank = (t: TaskRow) => { const i = NEXT_ORDER.indexOf(t.id); return i < 0 ? 99 : i; };
  const ready = rows.filter((t) => isReady(t) && t.id !== 'vote' && !deadV3(t, v3)).sort((a, b) => rank(a) - rank(b))[0];
  if (ready) return { kind: 'collect', task: ready };
  if (s && !s.paid) { const st = setSteps(s).find((x) => !x.done); if (st) return { kind: 'step', key: st.key }; }
  const go = rows.filter((t) => !isClaimed(t) && t.id !== 'vote').sort((a, b) => rank(a) - rank(b))[0];
  return go ? { kind: 'task', task: go } : null;
}

/** Pure: the "Resets in" line (hours, or minutes in the last hour). */
export function resetsParts(iso: string | undefined, now = Date.now()): { h: number; m: number } | null {
  if (!iso) return null;
  const ms = Date.parse(iso) - now;
  if (!Number.isFinite(ms)) return null;
  const mins = Math.max(0, Math.round(ms / 60000));
  return { h: Math.floor(mins / 60), m: mins % 60 };
}

/** One line in "More ways to earn". `key` decides the label, icon and tap action in the sheet. */
export type RowKey = 'watch' | 'ask' | 'photo' | 'reel' | 'streak' | 'invite' | 'hi';
export interface ARow { key: RowKey; done: boolean; rings: number; prog?: string; task?: TaskRow; claim?: boolean }
export interface ExtraIn {
  v3?: boolean;
  streak?: { days: number; next_at: number; today_counts: boolean; rings: number } | null;
  /** post counter: ONE shared limit of paying posts a day (Reel and photo share it) */
  post?: { posted: number; per_day: number; reel: number; photo: number } | null;
  /** invite: what a friend who joins pays */
  invite?: number | null;
  /** live numbers for the rows the server sends without a clear amount */
  watch?: number; ask?: number; photo?: number;
}
/** 3 and 7 days in a row pay: Done only on the day the run reaches 3 (or 7 and longer), 1/3 · 2/3 before it */
function streakRow(s: NonNullable<ExtraIn['streak']>): ARow {
  const done = s.today_counts && (s.days === 3 || s.days >= 7);
  const goal = done ? (s.days === 3 ? 3 : 7) : s.next_at || 7;
  return { key: 'streak', done, rings: s.rings, prog: `${Math.min(s.days, goal)}/${goal}` };
}
export function buildMore(d: TasksToday | null | undefined, x: ExtraIn): ARow[] {
  const byId = (id: 'watch' | 'ask' | 'photo'): ARow | null => {
    const t = (d?.tasks || []).find((r) => r.id === id);
    if (!t || !isDoable(t)) return null;
    const paidByPost = !!x.v3 && id === 'photo';   // 9 Dec: Paid ✓ once the photo is posted, never a dead Collect
    return { key: id, task: t, done: !!t.claimed || (paidByPost && !!t.done), rings: Math.max(0, t.rings || x[id] || 0), claim: paidByPost ? false : isReady(t),
      prog: id === 'watch' && !t.claimed && (t.progress ?? 0) > 0 ? `${t.progress}/${t.goal ?? 3}` : undefined };
  };
  const nn = <T,>(a: (T | null)[]) => a.filter((v): v is T => v !== null);
  return nn<ARow>([
    byId('watch'), byId('ask'), byId('photo'),
    x.post ? { key: 'reel', done: false, rings: x.post.reel, prog: `${x.post.posted}/${x.post.per_day}` } : null,
    x.streak ? streakRow(x.streak) : null,
    x.invite != null ? { key: 'invite', done: false, rings: x.invite } : null,
    { key: 'hi', done: false, rings: 0 },
  ]);
}
