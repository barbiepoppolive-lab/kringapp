import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { raceFromDailyTop } from './raceFallback';
import { ReachBoard, type ReachRow } from './V7ReachBoard';
import type { DailyTop } from './ret10';

const PH = 'data:image/png;base64,iVBORw0KGgo=';
/** shape of kr8_daily_top on 10 Dec 2026 (rv day, state live), names/ids shortened */
const CACHE: DailyTop = {
  on: true, rv: true, day: '2026-12-10', min: 10, state: 'live', bonus: [10, 6, 3], climb: 5, climber: null,
  top: [
    { rank: 1, member_id: 'a', rings: 20, points: 20, bonus: 10, thb: 60 },
    { rank: 2, member_id: 'b', rings: 19, points: 19, bonus: 6, thb: 30 },
    { rank: 3, member_id: 'c', rings: 14, points: 14, bonus: 3, thb: 20 },
    { rank: 4, member_id: 'd', rings: 13, points: 13, bonus: 3, thb: 0 },
  ],
  who: { a: { first_name: 'Jasmine', photo: PH, me: false }, b: { first_name: 'Linn', photo: PH, me: false }, c: { first_name: 'Em', photo: null, me: false }, d: { first_name: 'Nut', photo: PH, me: true } },
};
const toReach = (r: NonNullable<ReturnType<typeof raceFromDailyTop>>): ReachRow[] =>
  r.rows.map((x) => ({ id: x.member.id, rank: x.rank, name: x.member.name, photo: x.member.photo, people: x.points, thb: x.thb, rings: x.rings, me: x.me } as ReachRow));

describe('Daily board falls back to the kr8_daily_top cache when kr8_race_today fails', () => {
  it('maps top[] + who into race rows with names, photos, points and baht', () => {
    const r = raceFromDailyTop(CACHE)!;
    expect(r.rows.map((x) => [x.rank, x.member.name, x.points, x.thb, x.rings])).toEqual([[1, 'Jasmine', 20, 60, 10], [2, 'Linn', 19, 30, 6], [3, 'Em', 14, 20, 3], [4, 'Nut', 13, 0, 3]]);
    expect(r.rows[0].member.photo).toBe(PH);
    expect(r.rows[2].member.photo).toBeNull();
    expect(r.me).toMatchObject({ rank: 4, points: 13 });
  });
  it('returns null when the cache is off, not a revamp day, or has no names', () => {
    expect(raceFromDailyTop(null)).toBeNull();
    expect(raceFromDailyTop({ on: false })).toBeNull();
    expect(raceFromDailyTop({ ...CACHE, rv: false })).toBeNull();
    expect(raceFromDailyTop({ ...CACHE, who: {} })).toBeNull();
  });
  it('the podium shows the three names and photos, never "—"', () => {
    const rows = toReach(raceFromDailyTop(CACHE)!);
    const { container } = render(<ReachBoard lang="en" rows={rows} paid={3} visibleTo={10} scope="day" lineLabel="x" onPerson={() => undefined}
      me={null} emptyText="" onShare={() => undefined} need={50} seatThb={[60, 30, 20]} />);
    const pod = container.querySelector('#bv7Podium')!;
    const names = [...pod.querySelectorAll('.lb8-pn')].map((e) => e.textContent);
    expect(names).toEqual(['Linn', 'Jasmine', 'Em']);
    expect(pod.textContent).not.toContain('—');
    expect(pod.querySelectorAll('.lb8-pc.open')).toHaveLength(0);
    expect((pod.querySelector('.p1 .lb8-ph') as HTMLElement).style.backgroundImage).toContain('data:image/png');
  });
});
