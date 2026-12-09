import { describe, expect, it } from 'vitest';
import { LEVEL_FROM, levelOf, levelProgress, tierName, tierOf } from './levels9';
describe('levels9', () => {
  it('50 strictly increasing thresholds', () => { expect(LEVEL_FROM.length).toBe(50); for (let i = 1; i < 50; i++) expect(LEVEL_FROM[i]).toBeGreaterThan(LEVEL_FROM[i - 1]); });
  it('day one 10 Rings is Lv 3, top real member 763 is Lv 25', () => { expect(levelOf(0)).toBe(1); expect(levelOf(10)).toBe(3); expect(levelOf(763)).toBe(25); expect(levelOf(99999)).toBe(50); });
  it('never goes down', () => { expect(levelProgress(5, 21).lv).toBe(21); });
  it('tiers and names', () => {
    expect([1, 10, 11, 21, 31, 41, 50].map(tierOf)).toEqual([1, 1, 2, 3, 4, 5, 5]);
    expect(tierName('th', 5, 'female')).toBe('ตัวแม่'); expect(tierName('th', 5, 'male')).toBe('ตัวพ่อ'); expect(tierName('th', 5, null)).toBe('ตัวท็อป'); expect(tierName('en', 5, 'female')).toBe('The Icon');
  });
});
