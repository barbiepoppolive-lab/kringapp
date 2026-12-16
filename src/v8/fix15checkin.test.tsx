/**
 * 15 Dec 2026 fix 5: the daily check-in sheet ("Day 1 · Claim +1") has a visible Later; closing never claims.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { ClaimSheet } from './Engage9';

const claim = { pos: 1, each: 1, gift: 5 } as never;
describe('fix 5: check-in sheet Later', () => {
  afterEach(cleanup);
  it('shows Later (EN) / ไว้ทีหลัง (TH); tapping it closes without claiming', () => {
    const onClaim = vi.fn(() => Promise.resolve(1)); const onClose = vi.fn();
    const { container } = render(<ClaimSheet lang="en" claim={claim} onClaim={onClaim} onClose={onClose} toast={vi.fn()} />);
    const later = container.querySelector('#e9a2Later') as HTMLButtonElement;
    expect(later.textContent).toBe('Later');
    fireEvent.click(later);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onClaim).not.toHaveBeenCalled();
    cleanup();
    const th = render(<ClaimSheet lang="th" claim={claim} onClaim={onClaim} onClose={onClose} toast={vi.fn()} />).container;
    expect(th.querySelector('#e9a2Later')!.textContent).toBe('ไว้ทีหลัง');
  });
  it('tapping the dark area above still closes without claiming', () => {
    const onClaim = vi.fn(() => Promise.resolve(1)); const onClose = vi.fn();
    const { container } = render(<ClaimSheet lang="en" claim={claim} onClaim={onClaim} onClose={onClose} toast={vi.fn()} />);
    fireEvent.click(container.querySelector('[data-e9="A2"]')!);
    expect(onClose).toHaveBeenCalled(); expect(onClaim).not.toHaveBeenCalled();
  });
});
