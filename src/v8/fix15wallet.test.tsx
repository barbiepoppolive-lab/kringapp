/**
 * 15 Dec 2026 — wallet fixes from the Thai woman live test (AUDIT_15DEC/23_thai_user_test.md).
 */
import { describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';

vi.mock('./V5Conn', async (orig) => ({ ...(await orig<typeof import('./V5Conn')>()), useConn: () => null }));
vi.mock('./v5Kx', async (orig) => ({ ...(await orig<typeof import('./v5Kx')>()), kxRecentClaims: () => new Promise(() => undefined) }));
import { RewardsPage } from './V5KxRewards';

const rw = (o: Record<string, unknown>) => ({ week: 0, rank: null, lifetime: 10, level: 1, gap: null, ends_at: '2026-12-20T17:00:00Z', member_no: 74, floor: 50, rules: null,
  ladder: [1200, 550, 400, 300, 200, 150, 100, 100], streak: 0, prizes: [], claims: [], ...o }) as never;
const base = { L: (s: string) => s, Lf: (s: string, ...a: (string | undefined)[]) => a.reduce<string>((o, v, i) => o.replace(`{${i}}`, v ?? ''), s), myId: null,
  onBack: vi.fn(), onClaim: vi.fn(), onCode: vi.fn(), onHistory: vi.fn(), onRanking: vi.fn(), onMath: vi.fn() };

describe('fix 2: the wallet main screen says when it pays out', () => {
  it('a member with ฿0 and no prizes sees the payout line (EN, TH, one language at a time)', () => {
    const en = render(<RewardsPage {...base} lang="en" data={rw({})} />);
    expect(en.container.querySelector('#kxPayLine')!.textContent).toBe('Pays out at ฿100+, every Sunday');
    cleanup();
    const th = render(<RewardsPage {...base} lang="th" data={rw({})} />);
    expect(th.container.querySelector('#kxPayLine')!.textContent).toBe('จ่ายออกเมื่อยอดถึง ฿100 ขึ้นไป ทุกวันอาทิตย์');
    cleanup();
  });
  it('also before the rewards answer arrives', () => {
    const r = render(<RewardsPage {...base} lang="en" data={null} />);
    expect(r.container.querySelector('#kxPayLine')).not.toBeNull();
    cleanup();
  });
});
