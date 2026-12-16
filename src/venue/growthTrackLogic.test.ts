import { describe, expect, it } from 'vitest';
import { areaPath, biggestLeak, deltaWords, funnelSteps, hasSeries, heatAlpha, isGrowthTrack, lastDays, leakSentence, linePath, niceMax, pickIndex, retentionAvg, sourceName, sourceRate, stepRate, yTop, type GrowthTrack, type TrackDay } from './growthTrackLogic';

const P = (o: Partial<GrowthTrack['cohort'][number]>) => ({ uid: 'u', no: 1, name: 'A', at: '04 Dec 10:00', src: 'nolink', face: false, act: null, act_at: null, back: null, ...o });
const base: GrowthTrack = {
  view: '7d', today: '2026-12-04', from: '2026-11-28', to: '2026-12-04', now: '13:07',
  head: { visitors: 100, robots: 40, members: 10, face_ok: 6, first_act: 3 }, prev: { visitors: 80, robots: 5, members: 12, face_ok: 6, first_act: 3 },
  join_sheet: 50, join_shown: 45, join_direct: 5,
  cohort: [
    ...Array.from({ length: 6 }, (_, i) => P({ uid: `f${i}`, face: true, act: i < 3 ? 'vote' : null, back: i < 2 ? true : i < 3 ? false : null })),
    ...Array.from({ length: 4 }, (_, i) => P({ uid: `n${i}` })),
  ],
  sources: [], hosts: [], countries: [], robots_by: [], face_list: [], act_list: [], extras: [], face_dups: [], bans7: [], daily: [], cohorts: [],
};

describe('Growth tracking (m300)', () => {
  it('accepts the payload shape and refuses anything else', () => {
    expect(isGrowthTrack(base)).toBe(true);
    expect(isGrowthTrack({ view: 'today' })).toBe(false);
    expect(isGrowthTrack(null)).toBe(false);
  });
  it('funnel steps are nested: each step counts only people who passed the one before', () => {
    const s = funnelSteps(base);
    expect(s.map((x) => x.n)).toEqual([100, 50, 10, 6, 3, 2]);
    expect(s.map((x) => x.of)).toEqual([null, 100, 50, 10, 6, 3]);
  });
  it('names the biggest leak in plain words, ignoring steps with too few people', () => {
    const l = biggestLeak(funnelSteps(base));
    expect(l?.to.key).toBe('card');
    expect(leakSentence(l)).toBe('Biggest leak: join sheet → card, 80% stop here');
    const tiny = { ...base, head: { ...base.head, visitors: 3, members: 1 }, join_sheet: 2, cohort: [P({})] };
    expect(biggestLeak(funnelSteps(tiny))).toBeNull();
    expect(leakSentence(null)).toContain('Too few people');
  });
  it('Today: the next-day step waits for tomorrow', () => {
    const t = { ...base, view: 'today' as const, cohort: [P({ face: true, act: 'reel' })] };
    const last = funnelSteps(t)[5];
    expect(last.n).toBeNull();
    expect(last.note).toBe('shows from tomorrow');
  });
  it('deltas compare with the same stretch of time before', () => {
    expect(deltaWords(43, 22, 'today')).toEqual({ text: '+21 vs yesterday', tone: 'up' });
    expect(deltaWords(4, 6, '7d')).toEqual({ text: '−2 vs week before', tone: 'down' });
    expect(deltaWords(5, 5, 'prev7').tone).toBe('flat');
  });
  it('source names and conversion', () => {
    expect(sourceName({ key: 'invite:k00114', owner: { no: 114, name: 'Mint' } })).toBe('Invite · Mint #114');
    expect(sourceName({ key: 'nolink', owner: null })).toContain('No link');
    expect(sourceName({ key: 'ref:otop_oc', owner: null })).toBe('Link “otop_oc”');
    expect(sourceRate({ visitors: 75, members: 31 })).toBe(41);
    expect(sourceRate({ visitors: 0, members: 2 })).toBeNull();
    expect(sourceRate({ visitors: 1, members: 2 })).toBeNull();
  });
  it('retention averages only finished days, weighted by people', () => {
    const cs = [{ day: 'a', size: 10, d1: 4, d7: null, who: [] }, { day: 'b', size: 0, d1: 0, d7: 0, who: [] }, { day: 'c', size: 30, d1: 6, d7: 3, who: [] }];
    expect(retentionAvg(cs, 'd1')).toEqual({ back: 10, of: 40 });
    expect(retentionAvg(cs, 'd7')).toEqual({ back: 3, of: 30 });
  });
  it('round axis tops', () => { expect(niceMax(3)).toBe(5); expect(niceMax(56)).toBe(100); expect(niceMax(23)).toBe(25); });

  // v2 charts (founder 4 Dec 16:02: "customised charts … where I can tap and see the values")
  const D = (day: string, o: Partial<TrackDay> = {}): TrackDay => ({ day, visitors: 0, members: 0, active: 0, reels: 0, reels_ok: 0, votes: 0, answers: 0, hellos: 0, messages: 0, rings: 0, ...o });
  it('charts: m301 rows have no face / first per day, so those sparklines stay off instead of drawing false zeros', () => {
    const old = [D('2026-12-03', { members: 2 }), D('2026-12-04', { members: 1 })];
    expect(hasSeries(old, 'members')).toBe(true);
    expect(hasSeries(old, 'face')).toBe(false);
    expect(hasSeries([D('2026-12-04', { face: 0 })], 'face')).toBe(true);
  });
  it('charts: the y top follows only the lines that are switched on', () => {
    const ds = [D('2026-12-03', { visitors: 153, members: 41, active: 70 }), D('2026-12-04', { visitors: 60, members: 1, active: 17 })];
    expect(yTop(ds, ['visitors', 'members'])).toBe(200);
    expect(yTop(ds, ['members', 'active'])).toBe(100);
    expect(yTop(ds, ['members'])).toBe(50);
    expect(yTop(ds, [])).toBe(5);
    expect(lastDays(Array.from({ length: 30 }, (_, i) => D(`d${i}`)), 7).map((d) => d.day)).toEqual(['d23', 'd24', 'd25', 'd26', 'd27', 'd28', 'd29']);
  });
  it('charts: a finger maps to the nearest day, clamped to the ends', () => {
    expect(pickIndex(30, 30, 300, 14)).toBe(0);
    expect(pickIndex(330, 30, 300, 14)).toBe(13);
    expect(pickIndex(-50, 30, 300, 14)).toBe(0);
    expect(pickIndex(999, 30, 300, 14)).toBe(13);
    expect(pickIndex(30 + 300 * (6 / 13) + 4, 30, 300, 14)).toBe(6);
    expect(pickIndex(100, 30, 300, 1)).toBe(0);
  });
  it('charts: a missing value breaks the line; the area closes on the baseline', () => {
    const x = (i: number) => i * 10, y = (v: number) => 100 - v;
    expect(linePath([1, 2, null, 4], x, y)).toBe('M0.0,99.0L10.0,98.0M30.0,96.0');
    expect(areaPath([5, 10], x, y, 100)).toBe('M0.0,100.0L0.0,95.0L10.0,90.0L10.0,100.0Z');
  });
  it('charts: % between funnel steps, and the heat ramp stays inside 0.08–0.9', () => {
    const s = funnelSteps(base);
    expect(s.map(stepRate)).toEqual(['', '50%', '20%', '60%', '50%', '67%']);
    expect(heatAlpha(0)).toBe(0.08);
    expect(heatAlpha(100)).toBe(0.9);
    expect(heatAlpha(250)).toBe(0.9);
  });
});
