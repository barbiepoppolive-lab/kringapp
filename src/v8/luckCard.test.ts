import { describe, expect, it } from 'vitest';
import { LUCKY_SPOTS, luckyNumber, luckySpot, toNextCard, todaysFaces } from './luckCard';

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
});
