import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
vi.mock('./boardPhotos', () => ({ boardPhoto: () => null, ensureBoardPhotos: () => Promise.resolve(), useBoardPhotosVer: () => 0 }));
import { LeaderOrb, orbConnFill, orbWeekFill } from './V5Ret10';
import { ConnActivityRow } from './V5Conn';
import type { KxConnMe } from './v5Kx';

// screen 01 D (founder pick): two glowing rings on the orb for every member; 10 D: the friends-joined Activity row
describe('orb rings (01 D)', () => {
  it('weekly fill = Rings over Rings needed for the next place; #1 full; no board = empty track', () => {
    expect(orbWeekFill({ me: { rank: 2, rings: 247 }, gap: { rank: 2, rings: 247, target: { need: 134 } } })).toBeCloseTo(247 / 381);
    expect(orbWeekFill({ me: { rank: 1, rings: 381 }, gap: { rank: 1, rings: 381, target: null } })).toBe(1);
    expect(orbWeekFill(null)).toBe(0);
  });
  it('Connectors fill = active friends over the place above, or the 3-friend minimum', () => {
    expect(orbConnFill({ min_active: 3, me: { rank: 3, n: 4, qualified: true, above: { n: 6 } } })).toBeCloseTo(4 / 6);
    expect(orbConnFill({ min_active: 3, me: { rank: null, n: 1, qualified: false, above: null } })).toBeCloseTo(1 / 3);
    expect(orbConnFill({ min_active: 3, me: { rank: null, n: 0, qualified: false, above: null } })).toBe(0);
  });
  it('an unranked member still gets both glowing tracks and "Post to join"', () => {
    const { container } = render(<LeaderOrb lang="en" rank={null} need={null} nextRank={null} verified onOpen={() => undefined} onFace={() => undefined} />);
    expect(container.querySelectorAll('.r10-orbd .tk').length).toBe(2);
    expect(container.querySelectorAll('.r10-orbd .pg').length).toBe(0);
    expect(container.textContent).toContain('Post to join');
  });
  it('ranked on both boards: gold + pink arcs and "Weekly #2 · Conn. #3", no rank badge inside the orb', () => {
    const { container } = render(<LeaderOrb lang="en" rank={2} connRank={3} wFill={0.6} cFill={0.5} need={134} nextRank={1} verified onOpen={() => undefined} onFace={() => undefined} />);
    expect(container.querySelectorAll('.r10-orbd .pg').length).toBe(2);
    expect(container.querySelector('#meOrbLine')?.textContent).toBe('Weekly #2 · Conn. #3');
    expect(container.querySelector('.r10-orbrk')).toBeNull();
  });
});
describe('friends-joined Activity row (10 D)', () => {
  const d = (friends: KxConnMe['friends'], rank: number | null): KxConnMe => ({ on: true, week_start: '', ends_at: '', prizes: [400, 250, 150, 100], min_active: 3, min_rings: 25,
    task_days: 3, friend_face: 10, friend_post: 10, friend_week_max: 5, rows: [], friends, brought: friends.length,
    me: { rank, n: friends.length, qualified: true, rings: 40, above: rank && rank > 1 ? { rank: rank - 1, n: 5 } : null, friend_rings: 20, paid_partner: false },
    w50: { target: 50, slots: 10, amount: 50, left: 10, mine: false } });
  const f = (name: string, at: string) => ({ user_id: name, pv: null, first_name: name, days: 1, active: false, joined_at: at, this_week: true });
  it('newest friend + place + all faces this week + Say hi', () => {
    const { container } = render(<ConnActivityRow lang="en" d={d([f('Bow', '2026-11-30T01:00:00Z'), f('Fing', '2026-11-30T03:00:00Z'), f('Mai', '2026-11-29T20:00:00Z'), f('Oat', '2026-11-30T02:00:00Z')], 3)}
      onPerson={() => undefined} ago={() => '2 min ago'} />);
    expect(container.textContent).toContain('🎉 Fing joined through you · you’re now #3 Connector, 2 more friends to #2');
    expect(container.textContent).toContain('4 friends · #3 Connector');
    expect(container.textContent).toContain('Say hi');
  });
  it('no friends this week: no row; Thai is Thai only', () => {
    expect(render(<ConnActivityRow lang="en" d={d([], null)} onPerson={() => undefined} ago={() => ''} />).container.textContent).toBe('');
    const { container } = render(<ConnActivityRow lang="th" d={d([f('Fing', '2026-11-30T03:00:00Z')], null)} onPerson={() => undefined} ago={() => '2 นาที'} />);
    expect(container.textContent).toContain('🎉 Fing สมัครผ่านคุณแล้ว');
    expect(container.textContent).not.toMatch(/joined|friends|Say hi/);
  });
});
