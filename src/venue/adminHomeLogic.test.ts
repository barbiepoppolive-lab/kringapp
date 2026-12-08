import { describe, it, expect } from 'vitest';
import { tallySources, tallyCountries, filterVisitors, ringBars, reasonLabel, toSeries, isHome, faceCardTitle, faceState, codeLabel, chatLine, delta, barPct, type FaceCard } from './adminHomeLogic';
import type { VisitorRow } from './visitorSource';

const v = (country: string | null, ref: string | null, referrer: string | null = null): VisitorRow => ({ sid: Math.random().toString(36), at: '2026-12-08T01:00:00Z', country, pages: 1, ref, path: '/', referrer });
const rows = [v('TH', 'pich1'), v('TH', 'pich1'), v('IN', null, 'https://l.instagram.com/x'), v('SG', null), v('US', 'ttads'), v(null, 'k00019'), v('TH', null, 'https://www.google.com/')];

describe('visitor bars', () => {
  it('counts by source, biggest first', () => {
    const s = tallySources(rows);
    expect(s[0]).toMatchObject({ key: "Pich's link", n: 2 });
    expect(s.map((b) => b.n).reduce((a, b) => a + b, 0)).toBe(rows.length);
    expect(s.find((b) => b.label === 'Instagram')?.n).toBe(1);
    expect(tallySources([v('TH', 'ig'), v('TH', null, 'https://l.instagram.com/')]).filter((b) => b.label === 'Instagram')).toHaveLength(1);
  });
  it('counts by country with flags, unknown grouped', () => {
    const c = tallyCountries(rows);
    expect(c[0]).toMatchObject({ code: 'TH', n: 3 });
    expect(c[0].label).toContain('Thailand');
    expect(c.find((b) => b.code === '??')?.label).toContain('Unknown');
  });
  it('folds the tail into Other and the filter finds it again', () => {
    const many = Array.from({ length: 12 }, (_, i) => v(['TH', 'IN', 'US', 'SG', 'JP', 'KR', 'DE', 'FR', 'GB', 'AU', 'CA', 'BR'][i], null));
    const bars = tallyCountries(many, 4);
    expect(bars).toHaveLength(4); expect(bars[3].key).toBe('*other'); expect(bars[3].n).toBe(12 - 3);
    const shown = bars.filter((b) => b.key !== '*other').map((b) => b.key);
    expect(filterVisitors(many, { country: '*other' }, { sources: [], countries: shown })).toHaveLength(9);
  });
  it('filters by source and by country', () => {
    expect(filterVisitors(rows, { source: "Pich's link" })).toHaveLength(2);
    expect(filterVisitors(rows, { country: 'TH' })).toHaveLength(3);
    expect(filterVisitors(rows, { source: "Pich's link", country: 'IN' })).toHaveLength(0);
  });
  it('bar width has a floor so a small bar is still visible', () => { expect(barPct(1, 100)).toBe(3); expect(barPct(50, 100)).toBe(50); expect(barPct(0, 0)).toBe(0); });
});

describe('rings', () => {
  it('names reasons in plain English and merges same names', () => {
    expect(reasonLabel('daily_set')).toBe('Daily set'); expect(reasonLabel('some_new_reason')).toBe('Some new reason');
    const b = ringBars([{ reason: 'q_answered', rings: 4, n: 2 }, { reason: 'answer_back', rings: 2, n: 1 }, { reason: 'task', rings: 100, n: 50 }]);
    expect(b[0]).toMatchObject({ label: 'Tasks', n: 100 }); expect(b[1]).toMatchObject({ label: 'Ask BKK answers', n: 6 });
  });
  it('folds the tail', () => {
    const by = Array.from({ length: 10 }, (_, i) => ({ reason: `r${i}`, rings: 10 - i, n: 1 }));
    const b = ringBars(by, 5); expect(b).toHaveLength(5); expect(b[4]).toMatchObject({ key: '*other', n: 21 });
  });
});

describe('face cards and misc', () => {
  const base: FaceCard = { id: 'a', user_id: 'u', no: 5, name: 'X', status: 'pending', at: 'x', selfie_path: 'p', live: true, kind: 'pending', other_user: null, other_no: null, other_name: null, sim: null, reason: null };
  it('titles', () => {
    expect(faceCardTitle(base)).toBe('Waiting for you');
    expect(faceCardTitle({ ...base, live: false })).toContain('live check failed');
    expect(faceCardTitle({ ...base, kind: 'same_face', other_no: 19, other_name: 'Pp' })).toBe('Same face as #19 Pp');
    expect(faceState('approved').text).toBe('Passed'); expect(faceState(null).cls).toBe('none');
  });
  it('series for the chart', () => { const s = toSeries([{ t: '2026-12-01T17:00:00Z', n: 3 }], 'day'); expect(s.buckets[0].signups).toBe(3); expect(s.days).toBe(1); });
  it('home shape guard', () => { expect(isHome(null)).toBe(false); expect(isHome({ visitors: { rows: [], daily: [] }, members: { latest: [] }, activity: {}, rings: { by_reason: [] }, faces: { cards: [] } })).toBe(true); });
  it('code and chat text', () => {
    expect(codeLabel(null)).toBe('Direct'); expect(codeLabel('pwa')).toBe('Installed app'); expect(codeLabel('k00019')).toBe('Invite from member #19');
    expect(chatLine({ chats: 1, sent_total: 3, sent_7d: 1, last_at: 'x' }, () => '2 h ago')).toBe('1 chat · 1 message sent in 7 days · last message 2 h ago');
    expect(delta(5, 3).dir).toBe('up'); expect(delta(3, 3).dir).toBe('flat');
  });
});
