import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
vi.mock('./boardPhotos', () => ({ boardPhoto: () => null, ensureBoardPhotos: () => Promise.resolve(), useBoardPhotosVer: () => 0 }));
import { ConnBoard, RISING_NAME, Rising50Board, risePin } from './V5Conn';
import type { KxConnMe, KxRising50 } from './v5Kx';

const rise = (n: number, me = 32): KxRising50 => ({ on: true, ends_at: '', target: 50, slots: 10, amount: 50, filled: n, full: n >= 10,
  seats: Array.from({ length: n }, (_, i) => ({ rank: i + 1, user_id: `u${i}`, first_name: `M${i}`, pv: null, rings: 60 - i, is_me: false })),
  racers: [{ user_id: 'me', first_name: 'Ploy', pv: null, rings: me, is_me: true }, { user_id: 'x', first_name: 'Joy', pv: null, rings: 12, is_me: false }],
  me: { rings: me, won: false, on_board: true } });
const conn = (rows: KxConnMe['rows']): KxConnMe => ({ on: true, week_start: '', ends_at: '', prizes: [400, 250, 150, 100], min_active: 3, min_rings: 25, task_days: 3,
  friend_face: 10, friend_post: 10, friend_week_max: 5, rows, me: { rank: null, n: 0, qualified: false, rings: 0, above: null, friend_rings: 0, paid_partner: false },
  friends: [], brought: 0, w50: { target: 50, slots: 10, amount: 50, left: 10, mine: false } });

describe('Rising 50 board (30 Nov)', () => {
  it('one name constant, Thai and English', () => { expect(RISING_NAME).toEqual({ th: 'ล่า 50 ริง', en: 'Rising 50' }); });
  it('3 winners: 3 seats taken in crossing order, 7 open "Your spot?" seats with ฿50 Grab, racers below by Rings', () => {
    const { container } = render(<Rising50Board lang="en" d={rise(3)} onPerson={() => undefined} onPost={() => undefined} />);
    expect(container.querySelectorAll('[data-seat="won"]').length).toBe(3);
    expect(container.querySelectorAll('[data-seat="open"]').length).toBe(7);
    expect(container.textContent).toContain('Your spot?');
    expect(container.textContent).toContain('฿50 Grab');
    expect(container.textContent).toContain('7 of 10 seats left');
    expect([...container.querySelectorAll('[data-rings]')].map((e) => e.getAttribute('data-rings'))).toEqual(['32', '12']);
  });
  it('all 10 seats filled: says so', () => {
    const { container } = render(<Rising50Board lang="en" d={rise(10)} onPerson={() => undefined} onPost={() => undefined} />);
    expect(container.textContent).toContain('New members only · all 10 seats taken this week');
    expect(container.querySelectorAll('[data-seat="open"]').length).toBe(0);
  });
  it('Thai mode is Thai only', () => {
    const { container } = render(<Rising50Board lang="th" d={rise(2)} onPerson={() => undefined} onPost={() => undefined} />);
    expect(container.textContent).toContain('ที่ของคุณ?');
    expect(container.textContent).not.toMatch(/Your spot|seats left|Racing/);
  });
  it('own progress line: 32/50 · 18 to go', () => { expect(risePin('en', rise(1))).toBe('32/50 · 18 to go'); });
  // m267 (founder 30 Nov 03:08 IST): Rising 50 is for members who joined this board week only
  const newOnly = (isNew: boolean): KxRising50 => ({ ...rise(3), new_only: true, me: { rings: 32, won: false, on_board: true, is_new: isNew } });
  it('new member: own progress, "Your spot?" seats, "New members only" subtitle', () => {
    expect(risePin('en', newOnly(true))).toBe('32/50 · 18 to go');
    const { container } = render(<Rising50Board lang="en" d={newOnly(true)} onPerson={() => undefined} onPost={() => undefined} />);
    expect(container.textContent).toContain('New members only · 7 of 10 seats left');
    expect(container.textContent).toContain('Your spot?');
  });
  it('older member: friendly line instead of progress, seats say "Open seat", taps invite', () => {
    expect(risePin('en', newOnly(false))).toBe('For members who joined this week · invite a friend to race');
    expect(risePin('th', newOnly(false))).toBe('สมัครสัปดาห์นี้แล้วเก็บครบ 50 ริง รับโค้ดรางวัล ฿50 ทันที (จำกัด 10 คนแรก)');
    let invited = 0;
    const { container } = render(<Rising50Board lang="en" d={newOnly(false)} onPerson={() => undefined} onPost={() => { invited++; }} />);
    expect(container.textContent).toContain('Open seat');
    expect(container.textContent).not.toContain('Your spot?');
    (container.querySelector('[data-seat="open"]') as HTMLButtonElement).click();
    expect(invited).toBe(1);
  });
  it('before m267 is live (no new_only flag) nothing changes for anyone', () => {
    expect(risePin('en', { ...rise(1), me: { rings: 32, won: false, on_board: true, is_new: false } })).toBe('32/50 · 18 to go');
  });
});
describe('Connectors prize seats (30 Nov)', () => {
  it('nobody qualified: the 4 prize seats still show ฿400 / ฿250 / ฿150 / ฿100 with Your spot?', () => {
    const { container } = render(<ConnBoard lang="en" d={conn([])} onPerson={() => undefined} onInvite={() => undefined} />);
    const t = container.textContent || '';
    for (const a of ['฿400', '฿250', '฿150', '฿100']) expect(t).toContain(a);
    expect(t).toContain('Your spot?');
    expect(t).toContain('Active friend = joined via your link');
  });
});
