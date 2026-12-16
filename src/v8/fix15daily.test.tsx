/**
 * 15 Dec 2026 fix 3 (may be dropped by the founder): the wallet table is today's race, not the old weekly table.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';

const CFG: Record<string, number> = { daily2_seats: 14, daily2_full_seats: 5 };
[150, 80, 50, 28, 22, 16, 13, 11, 9, 7, 5, 4, 3, 2].forEach((v, i) => { CFG[`daily2_thb_${i + 1}`] = v; });
vi.mock('./V5Conn', async (orig) => ({ ...(await orig<typeof import('./V5Conn')>()), useConn: () => null }));
vi.mock('./v5Kx', async (orig) => ({ ...(await orig<typeof import('./v5Kx')>()), kxRecentClaims: () => new Promise(() => undefined), kxRules: () => Promise.resolve(CFG) }));
import { RewardsPage } from './V5KxRewards';
import { setD2ForTest } from './d2Switch';
import { dailyLadderOf } from './d2Ladder';
import { ProfileBadges } from './badges';

const rw = (o: Record<string, unknown>) => ({ week: 120, rank: 6, lifetime: 900, level: 3, gap: null, ends_at: '2026-12-20T17:00:00Z', member_no: 74, floor: 50, rules: null,
  ladder: [1200, 550, 400, 300, 200, 150, 100, 100], streak: 0, prizes: [], claims: [], ...o }) as never;
const base = { L: (s: string) => s, Lf: (s: string, ...a: (string | undefined)[]) => a.reduce<string>((o, v, i) => o.replace(`{${i}}`, v ?? ''), s), myId: null,
  onBack: vi.fn(), onClaim: vi.fn(), onCode: vi.fn(), onHistory: vi.fn(), onRanking: vi.fn(), onMath: vi.fn() };

describe('fix 3: daily ladder in the wallet', () => {
  afterEach(() => { cleanup(); setD2ForTest(null); });
  it('reads daily2_thb_1..N from the live config; falls back to the locked ladder', () => {
    expect(dailyLadderOf(CFG)).toEqual([150, 80, 50, 28, 22, 16, 13, 11, 9, 7, 5, 4, 3, 2]);
    expect(dailyLadderOf(null)).toHaveLength(14);
    expect(dailyLadderOf({ daily2_seats: 3, daily2_thb_1: 100, daily2_thb_2: 'x' } as never)).toHaveLength(14);
  });
  it('daily rules on: 14 seats from ฿150 to ฿2, "Today’s race", the top-5 friend rule, no weekly amounts, no "me" seat from the weekly rank', async () => {
    setD2ForTest(true);
    const { container } = render(<RewardsPage {...base} lang="en" data={rw({})} />);
    await waitFor(() => expect(container.querySelectorAll('[data-rank]').length).toBe(14));
    const amts = [...container.querySelectorAll('[data-rank]')].map((e) => Number(e.getAttribute('data-amount')));
    expect(amts.slice().sort((a, b) => b - a)).toEqual([150, 80, 50, 28, 22, 16, 13, 11, 9, 7, 5, 4, 3, 2]);
    const t = container.textContent || '';
    expect(t).toContain('Today’s race'); expect(t).toContain('14 prizes'); expect(t).toContain('Top 5 need a full');
    expect(t).not.toMatch(/1,200|3,000|Needs 50 Rings/);
    expect(container.querySelector('[data-rank].me, .me[data-rank]')).toBeNull();
    expect(container.querySelector('#kxSeatNow')).toBeNull();
  });
  it('won prizes and codes stay exactly as they are', async () => {
    setD2ForTest(true);
    const d = rw({ prizes: [{ id: 'p1', kind: 'weekly', week: '2026-12-07', rank: 1, amount: 1200, status: 'claimed', claim_id: 'c1', created_at: '2026-12-13T17:01:00Z' }],
      claims: [{ id: 'c1', brand: 'truemoney', amount: 1200, value: 1200, status: 'assigned', code: null, activation_url: null, used_at: null, created_at: '2026-12-13T17:01:48Z', assigned_at: '2026-12-13T17:01:48Z' }] });
    const { container } = render(<RewardsPage {...base} lang="en" data={d} />);
    expect(container.querySelector('[data-prize-id="p1"] [data-view-code="c1"]')).not.toBeNull();
  });
  it('daily rules off: the weekly table as before', () => {
    setD2ForTest(false);
    const { container } = render(<RewardsPage {...base} lang="en" data={rw({})} />);
    expect(container.querySelector('[data-rank="1"]')!.getAttribute('data-amount')).toBe('1200');
  });
  it('profile: no "Rank 6 · Week 50" pill while the daily race is on', () => {
    setD2ForTest(true);
    const a = render(<ProfileBadges lang="th" badges={['founding_local']} lastWeek={{ rank: 6, week: '2026-12-07', week_no: 50 }} />).container.textContent || '';
    expect(a).not.toContain('สัปดาห์ที่'); expect(a).toContain('รุ่นบุกเบิก');
    cleanup(); setD2ForTest(false);
    const b = render(<ProfileBadges lang="th" badges={[]} lastWeek={{ rank: 6, week: '2026-12-07', week_no: 50 }} />).container.textContent || '';
    expect(b).toContain('อันดับ 6 · สัปดาห์ที่ 50');
  });
});
