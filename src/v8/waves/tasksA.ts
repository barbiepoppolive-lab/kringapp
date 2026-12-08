/** Daily tasks, Design A (8 Dec 2026): pure logic on top of kr8_tasks_today (no backend change). */
import type { TaskId, TaskRow, TasksToday } from '../v5Tasks';

export type GroupId = 'quick' | 'share' | 'friends';
export const GROUP_OF: Partial<Record<TaskId, GroupId>> = { vote: 'quick', watch: 'quick', open: 'quick', ask: 'share', photo: 'share', post: 'share' };
/** cheapest first: the first tap should take under 5 seconds */
export const NEXT_ORDER: TaskId[] = ['open', 'vote', 'watch', 'ask', 'photo', 'post'];

const isDoable = (t: TaskRow) => !t.soon && t.id !== 'bonus' && t.id !== 'say';
export const doableRows = (d: TasksToday | null | undefined): TaskRow[] => (d?.tasks || []).filter(isDoable);
export const isClaimed = (t: TaskRow) => !!t.claimed;
export const isReady = (t: TaskRow) => !!t.done && !t.claimed;

export interface RingStats { done: number; total: number; ringsLeft: number; all: boolean }
/** Rings v3: the old per-task Rings pay 0 (server drops them), so a finished task is simply done and never "ready to collect". */
const isDone = (t: TaskRow, v3: boolean) => (v3 ? !!t.done || !!t.claimed : isClaimed(t));
export function ringStats(d: TasksToday | null | undefined, v3 = false): RingStats {
  const rows = doableRows(d);
  const left = rows.filter((t) => !isDone(t, v3));
  return { done: rows.length - left.length, total: rows.length, ringsLeft: v3 ? 0 : left.reduce((n, t) => n + Math.max(0, t.rings || 0), 0), all: rows.length > 0 && left.length === 0 };
}
/** The one big button: a finished-but-uncollected task first, then the cheapest undone one. null = everything collected. */
export function nextTask(d: TasksToday | null | undefined, v3 = false): { task: TaskRow; collect: boolean } | null {
  const rows = doableRows(d);
  const rank = (t: TaskRow) => { const i = NEXT_ORDER.indexOf(t.id); return i < 0 ? 99 : i; };
  if (v3) { const g = rows.filter((t) => !isDone(t, true)).sort((a, b) => rank(a) - rank(b))[0]; return g ? { task: g, collect: false } : null; }   // never a dead Collect
  const ready = rows.filter(isReady).sort((a, b) => rank(a) - rank(b))[0];
  if (ready) return { task: ready, collect: true };
  const go = rows.filter((t) => !t.claimed).sort((a, b) => rank(a) - rank(b))[0];
  return go ? { task: go, collect: false } : null;
}
export interface GroupStats { id: GroupId; rows: TaskRow[]; done: number; total: number; ringsLeft: number }
export function groupStats(d: TasksToday | null | undefined): GroupStats[] {
  const rows = doableRows(d);
  return (['quick', 'share'] as GroupId[]).map((id) => {
    const r = rows.filter((t) => GROUP_OF[t.id] === id);
    const left = r.filter((t) => !t.claimed);
    return { id, rows: r, done: r.length - left.length, total: r.length, ringsLeft: left.reduce((n, t) => n + Math.max(0, t.rings || 0), 0) };
  }).filter((g) => g.total > 0);
}
/** Pure: the "Resets in" line (hours, or minutes in the last hour). */
export function resetsParts(iso: string | undefined, now = Date.now()): { h: number; m: number } | null {
  if (!iso) return null;
  const ms = Date.parse(iso) - now;
  if (!Number.isFinite(ms)) return null;
  const mins = Math.max(0, Math.round(ms / 60000));
  return { h: Math.floor(mins / 60), m: mins % 60 };
}

/** One line in a group. `key` decides the label, icon and tap action in the sheet. Every task of the old sheet lives here. */
export type RowKey = 'set' | 'open' | 'vote' | 'watch' | 'streak' | 'luck' | 'reel' | 'qphoto' | 'photo' | 'ask' | 'bring' | 'invite' | 'friends4' | 'hi';
export interface ARow { key: RowKey; done: boolean; rings: number; prog?: string; task?: TaskRow; claim?: boolean; auto?: boolean }
export interface AGroup { id: GroupId; rows: ARow[]; done: number; total: number; ringsLeft: number }
export interface ExtraIn {
  v3?: boolean;
  set?: { done: number; paid: boolean; rings: number } | null;
  streak?: { days: number; next_at: number; today_counts: boolean; rings: number } | null;
  luckDone?: boolean;
  post?: { posted: number; per_day: number; reel: number; photo: number } | null;
  reach?: { n: number; views: number; rings: number; done: boolean } | null;
  invite?: number | null;
  friends?: { have: number; need: number; rings: number; pending: number } | null;
}
export function buildGroups(d: TasksToday | null | undefined, x: ExtraIn): AGroup[] {
  const byId = (id: TaskId): ARow | null => {
    const t = (d?.tasks || []).find((r) => r.id === id);
    if (!t || !isDoable(t)) return null;
    if (x.v3) return { key: id as RowKey, task: t, done: !!t.done || !!t.claimed, rings: 0, claim: false, auto: id === 'post' || id === 'photo' };
    return { key: id as RowKey, task: t, done: !!t.claimed, rings: Math.max(0, t.rings || 0), claim: isReady(t) };
  };
  const nn = <T,>(a: (T | null)[]) => a.filter((v): v is T => v !== null);
  const quick = nn<ARow>([
    x.set ? { key: 'set', done: x.set.paid, rings: x.set.rings, prog: `${x.set.done}/3` } : null,
    byId('open'), byId('vote'), byId('watch'),
    x.streak ? { key: 'streak', done: x.streak.today_counts, rings: x.streak.rings, prog: `${x.streak.days}/${x.streak.next_at}` } : null,
    x.set ? { key: 'luck', done: !!x.luckDone, rings: 0 } : null,
  ]);
  const share = nn<ARow>([
    x.post ? { key: 'reel', done: false, rings: x.post.reel, prog: `${x.post.posted}/${x.post.per_day}` } : null,
    x.post ? { key: 'qphoto', done: false, rings: x.post.photo, prog: `${x.post.posted}/${x.post.per_day}` } : null,
    byId('photo'), byId('ask'),
  ]);
  const friends = nn<ARow>([
    x.reach ? { key: 'bring', done: x.reach.done, rings: x.reach.rings, prog: `${Math.min(x.reach.views, x.reach.n)}/${x.reach.n}` } : null,
    x.invite != null ? { key: 'invite', done: false, rings: x.invite } : null,
    x.friends ? { key: 'friends4', done: x.friends.have >= x.friends.need, rings: x.friends.rings, prog: `${Math.min(x.friends.have, x.friends.need)}/${x.friends.need}` } : null,
    { key: 'hi', done: false, rings: 0 },
  ]);
  return ([['quick', quick], ['share', share], ['friends', friends]] as [GroupId, ARow[]][]).filter(([, r]) => r.length > 0).map(([id, rows]) => {
    const left = rows.filter((r) => !r.done);
    return { id, rows, done: rows.length - left.length, total: rows.length, ringsLeft: left.reduce((n, r) => n + r.rings, 0) };
  });
}

/** Rings v3: the big button points at a real earner: the Daily set first, then a post. null = nothing left that pays. */
export function nextV3(groups: AGroup[]): ARow | null {
  const rows = groups.flatMap((g) => g.rows);
  return rows.find((r) => r.key === 'set' && !r.done) || rows.find((r) => r.key === 'reel' && !r.done) || null;
}
