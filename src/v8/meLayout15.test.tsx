import { describe, expect, it } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { MeIconRow, type MeSection } from './MeLayout15';

const secs = (): MeSection[] => [
  { key: 'wallet', label: 'Wallet', icon: null, summary: '฿90', body: <p>wallet body</p> },
  { key: 'today', label: 'Today', icon: null, body: <p>today body</p> },
  { key: 'more', label: 'More', icon: null, body: <p>more body</p> },
];
describe('Me icon row (15 Dec, founder picked V2)', () => {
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
