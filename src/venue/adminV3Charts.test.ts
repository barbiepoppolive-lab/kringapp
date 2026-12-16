import { describe, expect, it } from 'vitest';
import { bucketLabel, dayLabel, hourLabel, isSeries, chart } from './adminV3Charts';
describe('admin v3 charts', () => {
  it('labels days and hours in Bangkok time, English', () => {
    expect(dayLabel('2026-11-30T17:00:00+00:00')).toBe('Tue 1 Dec');
    expect(dayLabel('2026-12-06T17:00:00+00:00')).toBe('Mon 7 Dec');
    expect(hourLabel('2026-12-06T17:00:00+00:00')).toBe('00:00');
    expect(bucketLabel('2026-12-07T16:00:00+00:00', 'hour')).toBe('23:00–00:00');
  });
  it('keeps zero buckets as empty slots and opens a tooltip on tap', () => {
    const buckets = Array.from({ length: 7 }, (_, i) => ({ t: new Date(Date.UTC(2026, 11, 1 + i, 17)).toISOString(), signups: i === 2 ? 5 : 0, active: 0, reels: 0, reels_hidden: 0, photos: 0, friends: 0, stayed: 0 }));
    const s = { days: 7, unit: 'day' as const, buckets };
    expect(isSeries(s)).toBe(true); expect(isSeries({})).toBe(false);
    const c = chart({ id: 'x', series: s, kind: 'bars', layers: [{ key: 'signups', color: '#f0a', unit: ['sign-up', 'sign-ups'] }] });
    expect(c.querySelectorAll('.hit').length).toBe(7); expect(c.querySelectorAll('.zero').length).toBe(6); expect(c.querySelectorAll('text.xl').length).toBe(7);
    (c.querySelectorAll('.hit')[2] as unknown as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(c.querySelector('.a3-tip')!.textContent).toContain('5 sign-ups');
  });
});
