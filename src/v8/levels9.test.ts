import { describe, expect, it } from 'vitest';
import { LEVEL_FROM, levelOf, levelProgress, levelUpDue, lvRememberMax, tierName, tierOf } from './levels9';
describe('levels9 (15 Dec ladder: Lv 1 at 200 Rings)', () => {
  it('Lv 0 = 0, Lv 1 = 200, Lv 2 = 1,000, Lv 3 = 2,000, then +1,000 per level to Lv 50 = 49,000', () => {
    expect(LEVEL_FROM.length).toBe(51);
    expect(LEVEL_FROM.slice(0, 5)).toEqual([0, 200, 1000, 2000, 3000]);
    for (let i = 2; i <= 50; i++) expect(LEVEL_FROM[i]).toBe((i - 1) * 1000);
    expect(LEVEL_FROM[50]).toBe(49000);
  });
  it('levelOf follows the ladder, capped at 50 (same values as server kr8_level_from in m439)', () => {
    expect([0, 12, 199, 200, 230, 999, 1000, 1999, 2000, 2640, 48999, 49000, 99999].map(levelOf)).toEqual([0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 49, 50, 50]);
    expect([-5, NaN, null, undefined].map((x) => levelOf(x as number))).toEqual([0, 0, 0, 0]);
  });
  it('Lv 0 progress shows Rings to Lv 1 (200)', () => { const p = levelProgress(12); expect(p.lv).toBe(0); expect(p.toNext).toBe(188); expect(p.next).toBe(200); expect(p.pct).toBe(6); });
  it('Lv 1 runs 200 to 1,000', () => { const p = levelProgress(230); expect(p.lv).toBe(1); expect(p.from).toBe(200); expect(p.next).toBe(1000); expect(p.toNext).toBe(770); expect(p.pct).toBe(4); });
  it('Lv 3 at 2,640 is 64% to Lv 4', () => { const p = levelProgress(2640); expect(p.lv).toBe(3); expect(p.toNext).toBe(360); expect(p.pct).toBe(64); expect(levelProgress(49000).next).toBeNull(); });
  it('never goes down', () => { expect(levelProgress(5, 21).lv).toBe(21); });
  it('tiers and names', () => {
    expect([0, 10, 11, 20, 21, 31, 41, 50].map(tierOf)).toEqual([1, 1, 2, 2, 3, 4, 5, 5]);
    expect(tierName('th', 5, 'female')).toBe('ตัวแม่'); expect(tierName('th', 5, 'male')).toBe('ตัวพ่อ'); expect(tierName('th', 5, null)).toBe('ตัวท็อป'); expect(tierName('en', 5, 'female')).toBe('The Icon');
  });
});
describe('level-up celebration under the new ladder', () => {
  it('a member at 230 Rings (old Lv 0, new Lv 1) celebrates Lv 1 once, then never again', () => {
    try { localStorage.removeItem('kr8_lvl10_max'); } catch { /* */ }
    const lv = levelOf(230);
    expect(levelUpDue(lv)).toBe(true);
    lvRememberMax(lv);
    expect(levelUpDue(lv)).toBe(false);
    expect(levelUpDue(levelOf(999))).toBe(false);
    expect(levelUpDue(levelOf(1000))).toBe(true);
  });
  it('Lv 0 never celebrates', () => { try { localStorage.removeItem('kr8_lvl10_max'); } catch { /* */ } expect(levelUpDue(levelOf(199))).toBe(false); });
});
