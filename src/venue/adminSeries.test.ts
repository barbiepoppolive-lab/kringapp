import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { isSeries, change, changeShort, niceAxis, compact, points, isEmptySeries, tipLines, bucketOf, funnelSteps, peopleBehind, sourceBars, countryBars, visitorList, joinStacks, membersInBucket, stuckMembers, reasonRanking, ringStacks, vsWords, totalOf, type SeriesData } from './adminSeries';
import { rangeFor } from './adminRange';

const J = (n: string) => JSON.parse(readFileSync(`${process.cwd()}/src/venue/fixtures/admin3/${n}.json`, 'utf8')) as SeriesData;
const s7 = J('series_7'); const s1 = J('series_today'); const s30 = J('series_30');
const now = Date.parse('2026-12-08T11:03:00Z');
const r7 = rangeFor('7d', now); const r1 = rangeFor('today', now); const r30 = rangeFor('30d', now);

describe('real replies', () => {
  it('are recognised', () => { for (const s of [s1, s7, s30]) expect(isSeries(s)).toBe(true); expect(isSeries({})).toBe(false); expect(isSeries(null)).toBe(false); });
  it('add up: every list matches its daily count', () => {
    for (let i = 0; i < s7.buckets; i++) expect(membersInBucket(s7, i).length).toBe(s7.cur.joined[i]);
    expect(s7.cur.joined.reduce((a, b) => (a ?? 0) + (b ?? 0), 0)).toBe(s7.totals.cur.joined);
    expect(s7.cur.visitors.reduce((a, b) => (a ?? 0) + (b ?? 0), 0)).toBe(s7.totals.cur.visitors);
    expect(s7.cur.rings.reduce((a, b) => (a ?? 0) + (b ?? 0), 0)).toBe(s7.totals.cur.rings);
    expect(s30.cur.visitors.reduce((a, b) => (a ?? 0) + (b ?? 0), 0)).toBe(s30.totals.cur.visitors);
    expect(s30.cur.joined.reduce((a, b) => (a ?? 0) + (b ?? 0), 0)).toBe(s30.totals.cur.joined);
  });
});
describe('changes in words', () => {
  it('up, down, same, and none before', () => {
    expect(change(112, 100)).toMatchObject({ dir: 'up', pct: 12, text: 'up 12%' });
    expect(change(88, 100)).toMatchObject({ dir: 'down', pct: -12, text: 'down 12%' });
    expect(change(5, 5)).toMatchObject({ dir: 'flat', text: 'no change' });
    expect(change(7, 0)).toMatchObject({ dir: 'up', pct: null, text: 'up 7, none before' });
    expect(change(0, 4)).toMatchObject({ dir: 'down', pct: -100 });
    expect(change(1001, 1000).text).toBe('up <1%');
    expect(changeShort(change(112, 100))).toBe('▲ 12%'); expect(changeShort(change(7, 0))).toBe('none before'); expect(changeShort(change(3, 3))).toBe('same');
  });
  it('tile totals compare like with like', () => { expect(totalOf(s7, 'joined')).toEqual({ cur: 44, prev: 72 }); expect(change(44, 72).text).toBe('down 39%'); expect(totalOf(s1, 'visitors')).toEqual({ cur: 15, prev: 14 }); });
});
describe('axis', () => {
  it('rounds the top and keeps small counts whole', () => {
    expect(niceAxis(0)).toEqual({ top: 1, ticks: [0, 1] }); expect(niceAxis(3)).toEqual({ top: 3, ticks: [0, 1, 2, 3] }); expect(niceAxis(90)).toEqual({ top: 100, ticks: [0, 50, 100] });
    expect(niceAxis(598)).toEqual({ top: 1000, ticks: [0, 500, 1000] }); expect(niceAxis(26).top).toBe(50); expect(niceAxis(285).top).toBe(500);
    expect(compact(950)).toBe('950'); expect(compact(1200)).toBe('1.2k'); expect(compact(15000)).toBe('15k');
  });
});
describe('trend points', () => {
  it('keep the period before beside each point, and the hours that have not come yet are empty', () => {
    const p = points(s7, 'visitors', r7); expect(p).toHaveLength(7); expect(p[4]).toMatchObject({ cur: 90, prev: 98, label: 'Sun 6 Dec', prevPhrase: 'on Sun 29 Nov' });
    const h = points(s1, 'visitors', r1); expect(h).toHaveLength(24); expect(h[18].cur).toBe(0); expect(h[19].cur).toBeNull(); expect(h[13]).toMatchObject({ cur: 3, prev: 3, label: '1pm-2pm, 8 Dec' });
  });
  it('tooltip words', () => {
    const p = points(s7, 'joined', r7)[4]; const t = tipLines(p, 'joined');
    expect(t).toEqual({ title: 'Sun 6 Dec', value: '26 new members', vs: 'no change · was 26 on Sun 29 Nov' });
    expect(tipLines({ i: 0, cur: 0, prev: 0, label: 'x', prevPhrase: 'at 3pm yesterday' }, 'visitors').vs).toBe('none at 3pm yesterday either');
    expect(tipLines(points(s1, 'visitors', r1)[14], 'visitors').vs).toBe('up 4 · none at 2pm yesterday');
    expect(tipLines(points(s1, 'visitors', r1)[13], 'visitors').vs).toBe('no change · was 3 at 1pm yesterday');
    expect(vsWords(r1)).toBe('yesterday'); expect(vsWords(r7)).toBe('25 Nov - 1 Dec');
  });
  it('knows when there is nothing to draw', () => {
    const empty = points({ ...s7, cur: { ...s7.cur, visitors: [0, 0, 0, 0, 0, 0, 0] }, prev: { ...s7.prev, visitors: [0, 0, 0, 0, 0, 0, 0] } }, 'visitors', r7);
    expect(isEmptySeries(empty)).toBe(true); expect(isEmptySeries(points(s7, 'visitors', r7))).toBe(false);
    expect(isEmptySeries(points(s30, 'visitors', r30))).toBe(false);   // the period before 9 Nov is empty but this one is not
  });
  it('finds the bucket of an instant by Bangkok time', () => {
    expect(bucketOf(s7, '2026-12-01T16:59:59Z')).toBe(-1); expect(bucketOf(s7, '2026-12-01T17:00:00Z')).toBe(0); expect(bucketOf(s7, '2026-12-08T10:00:00Z')).toBe(6); expect(bucketOf(s7, '2026-12-08T17:00:00Z')).toBe(-1);
    expect(bucketOf(s1, '2026-12-08T05:25:37Z')).toBe(12);
  });
});
describe('funnel', () => {
  it('says what was kept and what dropped off', () => {
    const f = funnelSteps(s7.funnel);
    expect(f.map((x) => x.n)).toEqual([303, 44, 31, 8]); expect(f.map((x) => x.prev)).toEqual([293, 72, 60, 27]);
    expect(f.map((x) => x.kept)).toEqual([null, 15, 70, 26]);
    expect(f[1].drop).toBe('15% kept, 259 people dropped off'); expect(f[2].drop).toBe('70% kept, 13 people dropped off');
  });
  it('handles empty and complete steps', () => {
    const none = funnelSteps({ cur: { visitors: 0, joined: 0, face_passed: 0, first_post: 0 }, prev: { visitors: 0, joined: 0, face_passed: 0, first_post: 0 } });
    expect(none.every((x) => x.drop === null && x.kept === null)).toBe(true);
    const all = funnelSteps({ cur: { visitors: 1, joined: 1, face_passed: 1, first_post: 1 }, prev: { visitors: 0, joined: 0, face_passed: 0, first_post: 0 } });
    expect(all[1].drop).toBe('all 1 visitors joined'); expect(all[3].kept).toBe(100);
    const over = funnelSteps({ cur: { visitors: 5, joined: 9, face_passed: 3, first_post: 4 }, prev: { visitors: 0, joined: 0, face_passed: 0, first_post: 0 } });
    expect(over[1].kept).toBe(100); expect(over[3].kept).toBe(100);   // never above 100%
  });
  it('lists the people behind a step, matching its number', () => {
    expect(peopleBehind(s7, 'joined')).toHaveLength(s7.funnel.cur.joined); expect(peopleBehind(s7, 'face')).toHaveLength(s7.funnel.cur.face_passed); expect(peopleBehind(s7, 'post')).toHaveLength(s7.funnel.cur.first_post);
    expect(peopleBehind(s7, 'visited')).toEqual([]);
  });
});
describe('sources and countries', () => {
  it('count visitors and joiners per source with the share that joined', () => {
    const b = sourceBars(s7); expect(b.bars.length).toBeLessThanOrEqual(8);
    const nut = b.all.find((x) => x.label === 'Invite from member #19')!;
    expect(nut.visitors).toBe(41 + 14 + 8 + 1 + 1); expect(nut.joined).toBe(14); expect(nut.conv).toBe(Math.round((14 / 65) * 1000) / 10);
    expect(b.all.reduce((a, x) => a + x.visitors, 0)).toBe(s7.totals.cur.visitors);
    const total = b.bars.reduce((a, x) => a + x.visitors, 0); expect(total).toBe(s7.totals.cur.visitors);          // "Other sources" folds the rest in
    expect(b.bars[0].visitors).toBeGreaterThanOrEqual(b.bars[1].visitors);
  });
  it('count countries and fold the small ones', () => {
    const c = countryBars(s7); expect(c.bars.reduce((a, x) => a + x.n, 0)).toBe(s7.totals.cur.visitors); expect(c.bars.length).toBeLessThanOrEqual(8);
    expect(c.bars[0].key).toBe('TH'); expect(c.bars.some((x) => x.key === '*other')).toBe(true);
  });
  it('filters the visitor list by a tapped bar', () => {
    const b = sourceBars(s7); const l = visitorList(s7, { source: 'Invite from member #19', country: null }, b.shown, []);
    expect(l.length).toBeGreaterThan(0); expect(l.every((v) => v.ref === 'k00019')).toBe(true);
    expect(visitorList(s7, { source: null, country: 'SG' }, [], ['SG']).every((v) => v.country === 'SG')).toBe(true);
    expect(visitorList(s7, { source: null, country: null }, [], [])).toHaveLength(s7.visitor_rows.length);
  });
});
describe('members', () => {
  it('splits each day by face check; the parts add up', () => {
    const st = joinStacks(s7); st.forEach((x, i) => { expect(x!.passed + x!.wait + x!.refused).toBe(s7.cur.joined[i]); });
    expect(st[4]).toEqual({ passed: 19, refused: 2, wait: 5, total: 26 });
    const h = joinStacks(s1); expect(h[19]).toBeNull(); expect(h[12]!.total).toBe(1);
  });
  it('stuck = joined but not through the face check', () => { expect(stuckMembers(s7).every((m) => m.face !== 'passed')).toBe(true); expect(stuckMembers(s7).length).toBe(44 - 31); });
  it('who invited them is ranked', () => { expect(s7.inviters[0]).toMatchObject({ no: 19, n: 14, passed: 11 }); expect(s30.inviters[0]).toMatchObject({ no: 114, n: 62 }); });
});
describe('Rings', () => {
  it('merges reasons that share a name and ranks them', () => {
    const r = reasonRanking(s7); expect(r[0]).toMatchObject({ label: 'Tasks', rings: 981, prev: 834 });
    expect(r.filter((x) => x.label === 'Ask BKK answers')).toHaveLength(1); expect(r.find((x) => x.label === 'Ask BKK answers')!.rings).toBe(6);
  });
  it('stacks per day add up to the day, with the small reasons folded into Other', () => {
    const st = ringStacks(s7, 4); expect(st.names).toEqual(['Tasks', 'Invites', 'Invite welcome', 'Daily board prize', 'Other']);
    st.perBucket.forEach((p, i) => expect(p.reduce((a, b) => a + b, 0)).toBe(s7.cur.rings[i]));
    const small = ringStacks(s1, 4); small.perBucket.forEach((p, i) => expect(p.reduce((a, b) => a + b, 0)).toBe(s1.cur.rings[i] ?? 0));
  });
});
