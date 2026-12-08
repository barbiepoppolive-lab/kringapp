import { describe, expect, it } from 'vitest';
import { lockedGoal, LUCKY_SPOTS, luckyNumber, luckySpot, toNextCard, todaysFaces } from './luckCard';

describe('round 7 lucky card helpers', () => {
  it('lucky number: 1..99, stable for a member and day', () => {
    for (const d of ['2026-12-07', '2026-12-08']) for (const u of ['a', 'b', null]) {
      const n = luckyNumber(d, u); expect(n).toBeGreaterThanOrEqual(1); expect(n).toBeLessThanOrEqual(99); expect(luckyNumber(d, u)).toBe(n);
    }
  });
  it('lucky spot: one real place a day, from the list', () => {
    expect(LUCKY_SPOTS).toContain(luckySpot('2026-12-07'));
    expect(luckySpot('2026-12-07')).toBe(luckySpot('2026-12-07'));
  });
  it('time to the next card counts to Bangkok midnight', () => {
    expect(toNextCard(Date.parse('2026-12-07T10:00:00+07:00'))).toEqual([14, 0]);
    expect(toNextCard(Date.parse('2026-12-07T23:59:00+07:00'))).toEqual([0, 1]);
  });
  it('faces: today, members with a photo, distinct, max 5', () => {
    const it = (id: string, day = 'd', photo: string | null = 'p', visitor = false) => ({ author: { id, photo, visitor }, day });
    const f = todaysFaces([it('a'), it('a'), it('b', 'x'), it('c', 'd', null), it('v', 'd', 'p', true), it('e'), it('f'), it('g'), it('h'), it('i')], 'd');
    expect(f.map((x) => x.id)).toEqual(['a', 'e', 'f', 'g', 'h']);
  });
  it('once a day: nothing picked and no draw yet leaves the chips open', () => {
    expect(lockedGoal(null, null, false)).toBeNull();
    expect(lockedGoal('nonsense', undefined, false)).toBeNull();
  });
  it('once a day: a pick on this phone locks the card to that goal, whatever the server says', () => {
    expect(lockedGoal('money', null, false)).toBe('money');
    expect(lockedGoal('money', 'love', true)).toBe('money');
  });
  it('once a day: the server goal locks the card on another device', () => {
    expect(lockedGoal(null, 'charm', true)).toBe('charm');
  });
  it('once a day: a draw with no known goal (cleared storage, server without m330) still locks, never shows the chips again', () => {
    expect(lockedGoal(null, null, true)).toBe('luck');
    expect(lockedGoal('', undefined, true)).toBe('luck');
  });
});
