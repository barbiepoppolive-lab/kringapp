import { describe, expect, it } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { MeDrawers, MeIconRow, meLayoutPreview, type MeSection } from './MeLayout15';

const secs = (): MeSection[] => [
  { key: 'wallet', label: 'Wallet', icon: null, summary: '฿90', body: <p>wallet body</p> },
  { key: 'today', label: 'Today', icon: null, body: <p>today body</p> },
  { key: 'more', label: 'More', icon: null, body: <p>more body</p> },
];
describe('Me less-clutter preview (15 Dec)', () => {
  it('is off for members (no preview switch set)', () => { expect(meLayoutPreview()).toBeNull(); });
  it('V1: Today opens by default while the Daily set is unfinished; a tap flips aria-expanded and is remembered per member', () => {
    try { localStorage.clear(); } catch { /* */ }
    const a = render(<MeDrawers uid="u1" sections={secs()} todayOpen />);
    expect(a.container.querySelector('#meDr_today')!.getAttribute('aria-expanded')).toBe('true');
    expect(a.container.querySelector('#meDr_wallet')!.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(a.container.querySelector('#meDr_wallet')!);
    expect(a.container.querySelector('#meDr_wallet')!.getAttribute('aria-expanded')).toBe('true');
    a.unmount();
    const b = render(<MeDrawers uid="u1" sections={secs()} todayOpen={false} />);
    expect(b.container.querySelector('#meDr_wallet')!.getAttribute('aria-expanded')).toBe('true');
    b.unmount();
  });
  it('V2: one panel at a time; a section with onTap opens its page instead', () => {
    let saved = 0;
    const s = [...secs(), { key: 'saved' as const, label: 'Saved', icon: null, onTap: () => { saved++; } }];
    const r = render(<MeIconRow sections={s} />);
    fireEvent.click(r.container.querySelector('#meIc_today')!);
    expect(r.container.querySelector('#meIc_today')!.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(r.container.querySelector('#meIc_wallet')!);
    expect(r.container.querySelector('#meIc_today')!.getAttribute('aria-expanded')).toBe('false');
    expect(r.container.querySelector('#meIc_wallet')!.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(r.container.querySelector('#meIc_saved')!);
    expect(saved).toBe(1);
  });
});
