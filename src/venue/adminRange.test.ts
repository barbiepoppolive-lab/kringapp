import { describe, expect, it, beforeEach } from 'vitest';
import { bkkToday, addDays, daysIn, mondayOf, rangeFor, previousRange, checkCustom, rangeLabel, rangeWords, prevWords, unitFor, bucketCount, bucketDay, bucketLabel, axisTicks, bucketStartIso, getRange, setRange, resetRangeForTests, MAX_DAYS } from './adminRange';

const T = (iso: string) => Date.parse(iso);
describe('Bangkok day boundaries', () => {
  it('the day turns at 17:00 UTC', () => {
    expect(bkkToday(T('2026-12-07T16:59:59Z'))).toBe('2026-12-07');
    expect(bkkToday(T('2026-12-07T17:00:00Z'))).toBe('2026-12-08');
    expect(bkkToday(T('2026-12-31T17:00:00Z'))).toBe('2027-01-01');
  });
  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02'); expect(addDays('2026-03-01', -1)).toBe('2026-02-28'); expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });
  it('counts both ends', () => { expect(daysIn('2026-12-01', '2026-12-07')).toBe(7); expect(daysIn('2026-12-08', '2026-12-08')).toBe(1); expect(daysIn('2026-11-09', '2026-12-08')).toBe(30); });
});
describe('quick ranges', () => {
  const now = T('2026-12-08T11:00:00Z'); // Tuesday 8 Dec, 18:00 in Bangkok
  it('today, yesterday, 7 days, 30 days', () => {
    expect(rangeFor('today', now)).toEqual({ kind: 'today', from: '2026-12-08', to: '2026-12-08' });
    expect(rangeFor('yesterday', now)).toEqual({ kind: 'yesterday', from: '2026-12-07', to: '2026-12-07' });
    expect(rangeFor('7d', now)).toEqual({ kind: '7d', from: '2026-12-02', to: '2026-12-08' });
    expect(rangeFor('30d', now)).toEqual({ kind: '30d', from: '2026-11-09', to: '2026-12-08' });
  });
  it('this week runs Monday to Sunday in Bangkok', () => {
    expect(rangeFor('week', now)).toEqual({ kind: 'week', from: '2026-12-07', to: '2026-12-13' });
    expect(mondayOf('2026-12-13')).toBe('2026-12-07');                                   // Sunday belongs to the week that began on Monday
    expect(rangeFor('week', T('2026-12-13T16:59:59Z')).from).toBe('2026-12-07');         // Sunday 23:59:59 Bangkok
    expect(rangeFor('week', T('2026-12-13T17:00:00Z'))).toMatchObject({ from: '2026-12-14', to: '2026-12-20' });   // Monday 00:00 Bangkok
    expect(rangeFor('week', T('2026-12-06T17:00:00Z')).from).toBe('2026-12-07');         // Monday 00:00 Bangkok is the new week
    expect(rangeFor('week', T('2026-12-06T16:59:59Z')).from).toBe('2026-11-30');         // one second earlier is still the old week
  });
});
describe('the period before', () => {
  it('has the same length and ends the day before', () => {
    expect(previousRange({ from: '2026-12-01', to: '2026-12-07' })).toEqual({ from: '2026-11-24', to: '2026-11-30' });
    expect(previousRange({ from: '2026-12-08', to: '2026-12-08' })).toEqual({ from: '2026-12-07', to: '2026-12-07' });
    expect(previousRange({ from: '2027-01-01', to: '2027-01-03' })).toEqual({ from: '2026-12-29', to: '2026-12-31' });
    const r = { from: '2026-11-09', to: '2026-12-08' }; const p = previousRange(r);
    expect(daysIn(p.from, p.to)).toBe(daysIn(r.from, r.to));
  });
});
describe('picked dates', () => {
  const now = T('2026-12-08T11:00:00Z');
  it('accepts a normal range', () => { expect(checkCustom('2026-12-01', '2026-12-07', now)).toEqual({ range: { kind: 'custom', from: '2026-12-01', to: '2026-12-07' }, note: null }); });
  it('swaps dates given the wrong way round', () => { const c = checkCustom('2026-12-07', '2026-12-01', now)!; expect(c.range.from).toBe('2026-12-01'); expect(c.note).toMatch(/swapped/); });
  it('does not look into the future', () => { const c = checkCustom('2026-12-05', '2026-12-20', now)!; expect(c.range.to).toBe('2026-12-08'); expect(c.note).toMatch(/future/); });
  it('allows at most 90 days, keeping the end day', () => {
    const c = checkCustom('2026-01-01', '2026-12-08', now)!;
    expect(daysIn(c.range.from, c.range.to)).toBe(MAX_DAYS); expect(c.range.to).toBe('2026-12-08'); expect(c.range.from).toBe('2026-09-10'); expect(c.note).toMatch(/90 days/);
    expect(checkCustom('2026-09-10', '2026-12-08', now)!.note).toBeNull();            // exactly 90 days is fine
  });
  it('rejects empty or odd input', () => { expect(checkCustom('', '2026-12-08', now)).toBeNull(); expect(checkCustom('08/12/2026', '2026-12-08', now)).toBeNull(); });
});
describe('range in words', () => {
  it('labels', () => {
    expect(rangeLabel('2026-12-08', '2026-12-08')).toBe('8 Dec');
    expect(rangeLabel('2026-12-01', '2026-12-07')).toBe('1-7 Dec');
    expect(rangeLabel('2026-11-28', '2026-12-04')).toBe('28 Nov - 4 Dec');
    expect(rangeLabel('2026-12-30', '2027-01-05')).toBe('30 Dec 2026 - 5 Jan 2027');
  });
  it('says the active range and what it is compared with', () => {
    const now = T('2026-12-08T11:00:00Z');
    expect(rangeWords(rangeFor('today', now), now)).toBe('Today, 8 Dec');
    expect(rangeWords(rangeFor('7d', now), now)).toBe('2-8 Dec');
    expect(rangeWords(rangeFor('week', now), now)).toBe('This week, 7-13 Dec');
    expect(rangeWords({ kind: 'custom', from: '2026-12-08', to: '2026-12-08' }, now)).toBe('Today, 8 Dec');
    expect(prevWords(rangeFor('7d', now))).toBe('the 7 days before (25 Nov - 1 Dec)');
    expect(prevWords(rangeFor('today', now))).toBe('yesterday');
  });
});
describe('buckets', () => {
  it('one day is 24 hours, otherwise one point per day', () => {
    const one = { from: '2026-12-08', to: '2026-12-08' }; const wk = { from: '2026-12-02', to: '2026-12-08' };
    expect(unitFor(one)).toBe('hour'); expect(bucketCount(one)).toBe(24); expect(unitFor(wk)).toBe('day'); expect(bucketCount(wk)).toBe(7);
    expect(bucketDay(wk, 3)).toBe('2026-12-05'); expect(bucketLabel(wk, 3, true)).toBe('Sat 5 Dec');
    expect(bucketLabel(one, 15)).toBe('3pm'); expect(bucketLabel(one, 0)).toBe('12am'); expect(bucketLabel(one, 12, true)).toBe('12pm-1pm, 8 Dec'); expect(bucketLabel(one, 23, true)).toBe('11pm-12am, 8 Dec');
    expect(bucketStartIso(one, 5)).toBe('2026-12-08T05:00:00+07:00'); expect(bucketStartIso(wk, 0)).toBe('2026-12-02T00:00:00+07:00');
  });
  it('picks about five labels for the bottom axis', () => {
    expect(axisTicks(3)).toEqual([0, 1, 2]); expect(axisTicks(30)).toEqual([0, 8, 16, 24]); expect(axisTicks(90).length).toBeLessThanOrEqual(6); expect(axisTicks(0)).toEqual([]);
  });
});
describe('remembered range', () => {
  beforeEach(() => { resetRangeForTests(); try { sessionStorage.clear(); } catch { /* none */ } });
  it('starts on 7 days and keeps the choice', () => {
    const now = T('2026-12-08T11:00:00Z'); expect(getRange(now).kind).toBe('7d');
    setRange(rangeFor('30d', now)); expect(getRange(now).kind).toBe('30d');
  });
  it('a quick chip follows the clock, a picked range stays', () => {
    const d1 = T('2026-12-08T11:00:00Z'); const d2 = T('2026-12-09T11:00:00Z');
    setRange(rangeFor('today', d1)); expect(getRange(d2).from).toBe('2026-12-09');
    setRange({ kind: 'custom', from: '2026-12-01', to: '2026-12-03' }); expect(getRange(d2)).toMatchObject({ from: '2026-12-01', to: '2026-12-03' });
  });
});
