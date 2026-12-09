import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { ClaimSheet, E9Banner, RecapRow, HeartsRecap } from './Engage9';

describe('engage9 screens', () => {
  it('A2: 7-day strip, today highlighted, gift on day 7, Claim button pays each (+gift on day 7)', async () => {
    const onClaim = vi.fn().mockResolvedValue(1);
    const { container, getByText } = render(<ClaimSheet lang="en" claim={{ on: true, pos: 3, each: 1, gift: 5 }} onClaim={onClaim} onClose={() => undefined} toast={() => undefined} />);
    expect(container.querySelectorAll('.e9-d')).toHaveLength(7);
    expect(container.querySelector('.e9-d.now')?.textContent).toContain('+1');
    expect(container.querySelectorAll('.e9-d.done')).toHaveLength(2);
    expect(container.querySelector('.e9-d.gift')).toBeTruthy();
    expect(getByText('Day 7 · +5')).toBeTruthy();
    fireEvent.click(getByText('Claim +1'));
    expect(onClaim).toHaveBeenCalledTimes(1);
  });
  it('A2 day 7 button says +6 (1 + gift 5)', () => {
    const { getByText } = render(<ClaimSheet lang="en" claim={{ on: true, pos: 7, each: 1, gift: 5 }} onClaim={async () => 6} onClose={() => undefined} toast={() => undefined} />);
    expect(getByText('Claim +6')).toBeTruthy();
  });
  it('A2 in Thai is Thai only', () => {
    const { container } = render(<ClaimSheet lang="th" claim={{ on: true, pos: 2 }} onClaim={async () => 1} onClose={() => undefined} toast={() => undefined} />);
    expect(container.textContent).toContain('วันที่ 2');
    expect(/[A-Za-z]{3,}/.test(container.textContent || '')).toBe(false);
  });
  it('C1 / D1b banners read the real numbers and Post now fires', () => {
    const post = vi.fn();
    const a = render(<E9Banner lang="en" kind="C1" passed={{ id: 'x', name: 'Ploy', photo: null, gap: 2 }} last={null} me={null} onPost={post} onHide={() => undefined} />);
    expect(a.getByText('Ploy just passed you')).toBeTruthy(); expect(a.getByText('2 Rings behind')).toBeTruthy();
    fireEvent.click(a.getByText('Post now')); expect(post).toHaveBeenCalled(); a.unmount();
    const b = render(<E9Banner lang="en" kind="D1b" passed={null} last={{ h: 6, m: 10, n: 3, seat: 'prize', rank: 8 }} me={null} onPost={post} onHide={() => undefined} />);
    expect(b.getByText('Last day · 6h left')).toBeTruthy(); expect(b.getByText('3 Rings to a prize seat')).toBeTruthy();
  });
  it('E1 and the Me row', () => {
    const thanks = vi.fn();
    const e = render(<HeartsRecap lang="en" h={{ n: 12, photos: ['', ''], thanksTo: 'u1', poster: null }} onThanks={thanks} onClose={() => undefined} />);
    expect(e.getByText('12 people hearted your Reel')).toBeTruthy(); fireEvent.click(e.getByText('Say thanks')); expect(thanks).toHaveBeenCalled(); e.unmount();
    const open = vi.fn();
    const r = render(<RecapRow lang="en" recap={{ week: '2026-11-30', rings: 47, rank: 9, hearts: 12, reel: null }} onOpen={open} />);
    expect(r.getByText('47 Rings · #9')).toBeTruthy(); fireEvent.click(r.getByText('Your week recap')); expect(open).toHaveBeenCalled();
  });
});
