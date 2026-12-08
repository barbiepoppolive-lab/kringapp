import { describe, expect, it } from 'vitest';
import { funnel, funnelAfterRpc } from './funnel';
import { WIN_GAP_MS, winDue, winNext, ringsGained } from './winShare';
import { unreadCount, unreadLabel } from './unread';
import { askDraftValid } from './askDraft';
import { buildGroups, nextTask, nextV3, resetsParts, ringStats } from './tasksA';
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
describe('tasks design A', () => {
  const d = day([mk('open', 1, true), mk('vote', 1), mk('watch', 1), mk('ask', 3), mk('photo', 3), mk('post', 3)]);
  it('ring counts the daily tasks only', () => {
    expect(ringStats(d)).toMatchObject({ done: 1, total: 6, ringsLeft: 11, all: false });
  });
  it('next is the cheapest undone task, a finished one first to collect', () => {
    expect(nextTask(d)?.task.id).toBe('vote');
    const r = day([mk('open', 1, false, true), mk('vote', 1)]);
    expect(nextTask(r)).toMatchObject({ collect: true });
    expect(nextTask(day([mk('open', 1, true)]))).toBeNull();
  });
  it('every old task sits in a group with live counts', () => {
    const g = buildGroups(d, {
      set: { done: 2, paid: false, rings: 3 }, streak: { days: 2, next_at: 3, today_counts: false, rings: 3 }, luckDone: false,
      post: { posted: 0, per_day: 2, reel: 5, photo: 2 }, reach: { n: 5, views: 2, rings: 5, done: false }, invite: 20,
      friends: { have: 1, need: 4, rings: 30, pending: 2 },
    });
    const keys = g.flatMap((x) => x.rows.map((r) => r.key));
    expect(keys).toEqual(['set', 'open', 'vote', 'watch', 'streak', 'luck', 'reel', 'qphoto', 'photo', 'ask', 'bring', 'invite', 'friends4', 'hi']);
    expect(g[0]).toMatchObject({ id: 'quick', total: 6 });
    expect(g[2].ringsLeft).toBe(5 + 20 + 30);
  });
  it('Rings v3: done tasks never offer Collect and show no Rings', () => {
    const r = day([mk('open', 1, false, true), mk('vote', 1, false, true), mk('watch', 1, false, true), mk('post', 3), mk('photo', 3)]);
    expect(nextTask(r, true)?.collect).toBe(false);
    expect(nextTask(r, true)?.task.id).toBe('photo');
    expect(nextTask(day([mk('vote', 1, false, true)]), true)).toBeNull();
    expect(ringStats(r, true)).toMatchObject({ done: 3, ringsLeft: 0 });
    const g = buildGroups(r, { v3: true, set: { done: 1, paid: false, rings: 3 }, post: { posted: 0, per_day: 2, reel: 5, photo: 2 } });
    const rows = g.flatMap((x) => x.rows);
    expect(rows.filter((x) => x.task).every((x) => !x.claim && x.rings === 0)).toBe(true);
    expect(rows.find((x) => x.key === 'photo')?.auto).toBe(true);
    expect(nextV3(g)?.key).toBe('set');
    expect(nextV3(buildGroups(r, { v3: true, set: { done: 3, paid: true, rings: 3 }, post: { posted: 0, per_day: 2, reel: 5, photo: 2 } }))?.key).toBe('reel');
  });
  it('resets line', () => {
    expect(resetsParts(new Date(Date.now() + 6.5 * 3600_000).toISOString())?.h).toBe(6);
  });
});
