import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
const tap = vi.fn();
vi.mock('./treasureTap', () => ({ treasureTap: (...a: unknown[]) => tap(...a) }));
import { TreasureWallet } from './TreasureWallet';
import { BUILT, walletOf } from './treasureData';

describe('15 Dec: Treasure wallet Book logs a partner tap and still opens the partner link', () => {
  it('Book on a lifted card calls treasureTap(product, partner, "wallet") and keeps the real partner href', () => {
    const cards = walletOf(BUILT, 'visit').filter((c) => !c.items);
    expect(cards.length).toBeGreaterThan(0);
    const c = cards[0];
    const { container } = render(<TreasureWallet th={false} sub="k00001" img={(p) => p} cards={cards} head={{ en: 'Treasure', th: 'ขุมทรัพย์' }} lifted={c.id} />);
    const btn = Array.from(container.querySelectorAll('button')).find((b) => (b.getAttribute('aria-label') || b.textContent || '').includes(c.title.en))!;
    fireEvent.click(btn);
    const a = container.querySelector('a.tvx-book') as HTMLAnchorElement;
    expect(a).toBeTruthy();
    expect(a.getAttribute('href')).toMatch(/^https:\/\//);
    expect(a.getAttribute('target')).toBe('_blank');
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
    a.addEventListener('click', (e) => e.preventDefault());   // jsdom cannot navigate; the app never calls preventDefault itself
    fireEvent(a, ev);
    expect(tap).toHaveBeenCalledWith(c.id, c.partner, 'wallet');
  });
});
