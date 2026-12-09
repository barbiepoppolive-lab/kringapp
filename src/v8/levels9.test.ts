import { describe, expect, it } from 'vitest';
import { LEVEL_FROM, levelOf, levelProgress, tierName, tierOf } from './levels9';
describe('levels9', () => {
  it('Lv 0 to 50, one level per 1000 Rings', () => { expect(LEVEL_FROM.length).toBe(51); for (let i = 1; i <= 50; i++) expect(LEVEL_FROM[i]).toBe(i * 1000); });
  it('level = floor(Rings / 1000) capped at 50', () => { expect([0, 763, 999, 1000, 1999, 2000, 49999, 50000, 99999].map(levelOf)).toEqual([0, 0, 0, 1, 1, 2, 49, 50, 50]); });
  it('Lv 0 progress shows Rings to Lv 1', () => { const p = levelProgress(763); expect(p.lv).toBe(0); expect(p.toNext).toBe(237); expect(p.next).toBe(1000); expect(p.pct).toBe(76); expect(levelProgress(50000).next).toBeNull(); });
  it('never goes down', () => { expect(levelProgress(5, 21).lv).toBe(21); });
  it('tiers and names', () => {
    expect([0, 10, 11, 20, 21, 31, 41, 50].map(tierOf)).toEqual([1, 1, 2, 2, 3, 4, 5, 5]);
    expect(tierName('th', 5, 'female')).toBe('ตัวแม่'); expect(tierName('th', 5, 'male')).toBe('ตัวพ่อ'); expect(tierName('th', 5, null)).toBe('ตัวท็อป'); expect(tierName('en', 5, 'female')).toBe('The Icon');
  });
});
