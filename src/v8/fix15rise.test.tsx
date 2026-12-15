/**
 * 15 Dec 2026 fix 4: no "Rising 50 · ฿0 prize code" card (Thai tester: a ฿0 prize reads like a bug or a trick).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';

const conn = { current: null as unknown };
vi.mock('./V5Conn', async (orig) => ({ ...(await orig<typeof import('./V5Conn')>()), useConn: () => conn.current }));
vi.mock('./v5Kx', async (orig) => ({ ...(await orig<typeof import('./v5Kx')>()), kxRecentClaims: () => new Promise(() => undefined) }));
import { RewardsPage } from './V5KxRewards';
import { PrizesBlock } from './V5Conn';

const rw = () => ({ week: 0, rank: null, lifetime: 10, level: 1, gap: null, ends_at: '2026-12-20T17:00:00Z', member_no: 74, floor: 50, rules: null,
  ladder: [1200, 550, 400, 300, 200, 150, 100, 100], streak: 0, prizes: [], claims: [] }) as never;
const base = { L: (s: string) => s, Lf: (s: string, ...a: (string | undefined)[]) => a.reduce<string>((o, v, i) => o.replace(`{${i}}`, v ?? ''), s), myId: 'me',
  onBack: vi.fn(), onClaim: vi.fn(), onCode: vi.fn(), onHistory: vi.fn(), onRanking: vi.fn(), onMath: vi.fn() };
const w50 = (amount: number) => ({ prizes: [400, 250, 150, 100], friends: [], me: { n: 0, rank: null, qualified: false }, w50: { target: 50, slots: 10, amount, left: 10, mine: false, new: true } });

describe('fix 4: the Rising card only when its prize is worth something', () => {
  afterEach(() => { cleanup(); conn.current = null; });
  it('amount 0: no card, and the 10 Rising slots are not counted as prizes (EN + TH)', () => {
    conn.current = w50(0);
    const en = render(<RewardsPage {...base} lang="en" data={rw()} />).container;
    expect(en.querySelector('#rw9Rise')).toBeNull();
    expect(en.textContent).not.toMatch(/฿0 prize code/);
    expect(en.textContent).not.toMatch(/18 winners/);
    cleanup();
    const th = render(<RewardsPage {...base} lang="th" data={rw()} />).container;
    expect(th.querySelector('#rw9Rise')).toBeNull();
    expect(th.textContent).not.toContain('โค้ดรางวัล ฿0');
  });
  it('amount 50: no card either (patch13, founder 15 Dec: Rising 50 is over, only daily rewards)', () => {
    conn.current = w50(50);
    const c = render(<RewardsPage {...base} lang="en" data={rw()} />).container;
    expect(c.querySelector('#rw9Rise')).toBeNull();
  });
  it('old page block (PrizesBlock) hides it too', () => {
    const c = render(<PrizesBlock lang="en" d={w50(0) as never} ladder={[1200, 550]} floor={50} myRank={null} />).container;
    expect(c.querySelector('#cnW50')).toBeNull();
    cleanup();
    const d = render(<PrizesBlock lang="en" d={w50(50) as never} ladder={[1200, 550]} floor={50} myRank={null} />).container;
    expect(d.querySelector('#cnW50')).toBeNull();   // patch13: Rising 50 is over
  });
});
