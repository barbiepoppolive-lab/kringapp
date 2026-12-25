import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('./v5Kx', () => ({ kxActivitySeen: vi.fn(() => Promise.resolve(null)) }));
import { SEEN_KEY, isUnseen, seenLater, seenMark, seenRead } from './activitySeen';

describe('activity "seen" kept on the account (m489)', () => {
  beforeEach(() => { localStorage.clear(); });
  it('compares times, not text: a Z time and a +00:00 time are the same moment', () => {
    expect(isUnseen('2026-12-25T10:00:00.5+00:00', '2026-12-25T10:00:00.500Z')).toBe(false);
    expect(isUnseen('2026-12-25T10:00:01+00:00', '2026-12-25T10:00:00.500Z')).toBe(true);
    expect(isUnseen('2026-12-25T10:00:00Z', '')).toBe(true);
    expect(seenLater('2026-12-25T10:00:00Z', '2026-12-26T01:00:00+00:00')).toBe('2026-12-26T01:00:00+00:00');
    expect(seenLater('', null)).toBe('');
  });
  it('a new phone takes the account copy, so old items are not new again', async () => {
    const seen = await seenRead(() => Promise.resolve('2026-12-25T12:00:00+00:00'));
    expect(seen).toBe('2026-12-25T12:00:00+00:00');
    expect(localStorage.getItem(SEEN_KEY)).toBe('2026-12-25T12:00:00+00:00');
    expect(isUnseen('2026-12-25T11:00:00+00:00', seen)).toBe(false);
  });
  it('keeps the phone copy when it is later, and when the server cannot be reached', async () => {
    localStorage.setItem(SEEN_KEY, '2026-12-25T15:00:00.000Z');
    expect(await seenRead(() => Promise.resolve('2026-12-25T12:00:00+00:00'))).toBe('2026-12-25T15:00:00.000Z');
    expect(await seenRead(() => Promise.reject(new Error('down')))).toBe('2026-12-25T15:00:00.000Z');
  });
  it('marking as seen writes the phone at once and the account in the background', () => {
    const send = vi.fn(() => Promise.reject(new Error('down')));
    seenMark('2026-12-25T16:00:00Z', send);
    expect(localStorage.getItem(SEEN_KEY)).toBe('2026-12-25T16:00:00Z');
    expect(send).toHaveBeenCalledWith('2026-12-25T16:00:00Z');
    seenMark('not a time', send);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
