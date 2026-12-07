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
export function ringStats(d: TasksToday | null | undefined): RingStats {
  const rows = doableRows(d);
  const left = rows.filter((t) => !t.claimed);
  return { done: rows.length - left.length, total: rows.length, ringsLeft: left.reduce((n, t) => n + Math.max(0, t.rings || 0), 0), all: rows.length > 0 && left.length === 0 };
}
/** The one big button: a finished-but-uncollected task first, then the cheapest undone one. null = everything collected. */
export function nextTask(d: TasksToday | null | undefined): { task: TaskRow; collect: boolean } | null {
  const rows = doableRows(d);
  const rank = (t: TaskRow) => { const i = NEXT_ORDER.indexOf(t.id); return i < 0 ? 99 : i; };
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
