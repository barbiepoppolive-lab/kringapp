import { describe, expect, it } from 'vitest';
import { funnel, funnelAfterRpc } from './funnel';
import { WIN_GAP_MS, winDue, winNext, ringsGained } from './winShare';
import { unreadCount, unreadLabel } from './unread';
import { askDraftValid } from './askDraft';
import { buildMore, doableRows, nextAction, resetsParts, ringStats, type SetIn } from './tasksA';
import type { TasksToday } from '../v5Tasks';

const U = 'a1000000-0000-4000-8000-000000000002';
const mk = (id: string, rings: number, claimed = false, done = claimed) => ({ id, rings, claimed, done }) as never;
const day = (tasks: unknown[]) => ({ on: true, tasks }) as unknown as TasksToday;

describe('funnel', () => {
  it('logs a valid step and rejects bad names', () => {
    const l: string[] = [];
    expect(funnel((k, c) => l.push(`${k}:${c}`), 'card_made')).toBe(true);
    expect(funnel((k, c) => l.push(`${k}:${c}`), 'Bad-Step1')).toBe(false);
    expect(l).toEqual(['funnel:card_made']);
  });
  it('ignores RPCs that are not funnel steps', () => {
    const l: string[] = [];
    funnelAfterRpc('kr8_something_else', (k, c) => l.push(`${k}:${c}`));
    expect(l).toEqual([]);
  });
});
describe('win share', () => {
  it('max 3 a day with a 10 minute gap', () => {
    const t = Date.UTC(2026, 11, 8, 5);
    let m = winNext(null, t);
    expect(winDue(m, t + 60_000)).toBe(false);
    expect(winDue(m, t + WIN_GAP_MS + 1)).toBe(true);
    m = winNext(winNext(m, t + WIN_GAP_MS + 1), t + 2 * WIN_GAP_MS + 2);
    expect(m.n).toBe(3);
    expect(winDue(m, t + 3 * WIN_GAP_MS)).toBe(false);
    expect(winDue(m, t + 30 * 3600_000)).toBe(true);
  });
  it('ringsGained only counts a real rise', () => {
    expect(ringsGained(5, 8)).toBe(3);
    expect(ringsGained(8, 5)).toBe(0);
    expect(ringsGained(null, 5)).toBe(0);
  });
});
describe('unread', () => {
  it('sums threads and requests', () => {
    expect(unreadCount([{ unread: true, unreadN: 3 }, { unread: true }, {}], 2)).toBe(6);
    expect(unreadLabel(12)).toBe('9+');
  });
});
describe('ask draft', () => {
  it('needs a uuid, text, and to be fresh', () => {
    const now = Date.now();
    expect(askDraftValid({ qid: U, text: 'hi', ts: now }, now)).toBe(true);
    expect(askDraftValid({ qid: 'x', text: 'hi' }, now)).toBe(false);
    expect(askDraftValid({ qid: U, text: '  ' }, now)).toBe(false);
    expect(askDraftValid({ qid: U, text: 'hi', ts: now - 49 * 3600_000 }, now)).toBe(false);
  });
});
describe('tasks design A (one-build)', () => {
  const S = (o: Partial<SetIn> = {}): SetIn => ({ flip: false, vote: false, hearts: 0, goal: 3, paid: false, ...o });
  const d = day([mk('open', 1, true), mk('vote', 1), mk('watch', 1), mk('ask', 3), mk('photo', 2), mk('post', 5)]);
  it('ONE number: the Daily set n/3', () => {
    expect(ringStats(S())).toEqual({ done: 0, total: 3, all: false });
    expect(ringStats(S({ flip: true, vote: true, hearts: 3 }))).toEqual({ done: 3, total: 3, all: true });
    expect(ringStats(S({ flip: true, hearts: 2 })).done).toBe(1);
  });
  it('check-in and post are never rows or tasks to do', () => {
    expect(doableRows(d).map((t) => t.id)).toEqual(['vote', 'watch', 'ask', 'photo']);
  });
  it('next: collect first, then the first undone Daily set step, then a bonus task', () => {
    expect(nextAction(d, S())).toMatchObject({ kind: 'step', key: 'flip' });
    expect(nextAction(d, S({ flip: true }))).toMatchObject({ kind: 'step', key: 'vote' });
    expect(nextAction(d, S({ flip: true, vote: true, hearts: 3, paid: true }))?.kind).toBe('task');
    const r = day([mk('watch', 1, false, true), mk('ask', 3)]);
    expect(nextAction(r, S())).toMatchObject({ kind: 'collect' });
    expect(nextAction(day([mk('watch', 1, true)]), S({ paid: true }))).toBeNull();
  });
  it('a done vote is never offered as Collect (it is credited at the vote)', () => {
    const r = day([mk('vote', 1, false, true)]);
    expect(nextAction(r, S({ flip: true, vote: true, hearts: 3, paid: true }))).toBeNull();
  });
  it('more ways to earn: only what the server pays, one post counter, no check-in, no bring-people, no 4 friends', () => {
    const rows = buildMore(d, { post: { posted: 0, per_day: 2, reel: 5, photo: 2 }, streak: { days: 2, next_at: 3, today_counts: false, rings: 3 }, invite: 25 });
    expect(rows.map((r) => r.key)).toEqual(['watch', 'ask', 'photo', 'reel', 'streak', 'invite', 'hi']);
    expect(rows.find((r) => r.key === 'invite')?.rings).toBe(25);
    expect(rows.find((r) => r.key === 'reel')?.rings).toBe(5);
    expect(rows.find((r) => r.key === 'photo')?.rings).toBe(2);
    expect(rows.find((r) => r.key === 'watch')).toMatchObject({ claim: false });
  });
  it('resets line', () => {
    expect(resetsParts(new Date(Date.now() + 6.5 * 3600_000).toISOString())?.h).toBe(6);
  });
});
