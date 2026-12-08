import { describe, expect, it, vi } from 'vitest';
import { agoLine, pickBestReels, pickProofReel, visitorLog } from './visitorFlow';

const NOW = Date.parse('2026-12-08T12:00:00Z');
const mk = (id: string, name: string, likes: number, ageH: number, o: Record<string, unknown> = {}) => ({
  id, name, av: `https://x/${name}.jpg`, likes, v5Kind: 'reel', vPath: `v/${id}`, pPath: `p/${id}`, poster: `https://x/p${id}.jpg`, at: new Date(NOW - ageH * 3600000).toISOString(), ...o });

describe('pickBestReels', () => {
  it('keeps one Reel per member, last 7 days only, no pending, ranks likes plus recency', () => {
    const items = [mk('1', 'Ann', 3, 5), mk('2', 'Ann', 9, 6), mk('3', 'Bo', 1, 2), mk('4', 'Cy', 0, 200), mk('5', 'Di', 2, 3, { reelPending: true }),
      mk('6', 'Ed', 4, 10), mk('7', 'Fa', 2, 20), mk('8', 'Gi', 1, 30)];
    const out = pickBestReels(items, NOW);
    expect(out.map((x) => x.id)).toEqual(['2', '6', '7', '3', '8']);
  });
  it('a missing face (poster stands in) does not make one member look like many', () => {
    const items = ['1', '2', '3', '4', '5'].map((i) => mk(i, 'Nut', 1, 3, { av: `https://x/p${i}.jpg` }));
    expect(pickBestReels(items, NOW)).toEqual([]);   // one member = one Reel = fewer than 4 → no strip
  });
  it('hides the strip with fewer than 4', () => { expect(pickBestReels([mk('1', 'A', 1, 1), mk('2', 'B', 1, 1)], NOW)).toEqual([]); });
  it('never more than 8', () => { expect(pickBestReels(Array.from({ length: 20 }, (_, i) => mk(String(i), 'M' + i, i, 3)), NOW).length).toBe(8); });
});

describe('agoLine', () => {
  it('minutes, hours, hidden after a day, one language', () => {
    expect(agoLine('en', new Date(NOW - 12 * 60000).toISOString(), NOW)).toBe('12 min ago');
    expect(agoLine('th', new Date(NOW - 12 * 60000).toISOString(), NOW)).toBe('12 นาทีที่แล้ว');
    expect(agoLine('en', new Date(NOW - 3 * 3600000).toISOString(), NOW)).toBe('3 h ago');
    expect(agoLine('en', new Date(NOW - 30 * 3600000).toISOString(), NOW)).toBe('1 day ago');
    expect(agoLine('th', new Date(NOW - 3 * 86400000).toISOString(), NOW)).toBe('3 วันที่แล้ว');
    expect(agoLine('en', new Date(NOW - 8 * 86400000).toISOString(), NOW)).toBe('');
    expect(agoLine('en', undefined, NOW)).toBe('');
  });
});

describe('visitorLog', () => {
  it('logs under join_prompt, once per session unless every', () => {
    const log = vi.fn();
    expect(visitorLog(log, 'peek', 'card')).toBe(true);
    expect(visitorLog(log, 'peek', 'card')).toBe(false);
    expect(visitorLog(log, 'intent_gate_shown', 'like', true)).toBe(true);
    expect(visitorLog(log, 'intent_gate_shown', 'follow', true)).toBe(true);
    expect(log.mock.calls.map((c) => c[0])).toEqual(['join_prompt', 'join_prompt', 'join_prompt']);
    expect(visitorLog(log, 'Bad-Code')).toBe(false);
  });
});

describe('pickProofReel', () => {
  it('newest within a week, a real face first, none when stale', () => {
    expect(pickProofReel([mk('1', 'A', 0, 30, { av: 'https://x/p1.jpg', poster: 'https://x/p1.jpg' }), mk('2', 'B', 0, 50)], NOW)?.id).toBe('2');
    expect(pickProofReel([mk('1', 'A', 0, 200)], NOW)).toBeNull();
  });
});
