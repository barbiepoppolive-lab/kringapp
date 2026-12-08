import { describe, it, expect, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { fmtLeft, unitsOf } from './V7Hero';
import { Collapse, friendsOpenDefault, restOpenDefault, howOpenDefault, readOpen } from './V7Collapse';

const H = 3600_000, M = 60_000, S = 1000;
describe('board v4: countdown formatter', () => {
  it('days+hours, then hours+minutes under a day, then minutes+seconds under an hour', () => {
    expect(fmtLeft(5 * 24 * H + 12 * H + 59 * M)).toBe('5d 12h');
    expect(fmtLeft(132 * H + 5 * M + 12 * S)).toBe('5d 12h');
    expect(fmtLeft(24 * H)).toBe('1d 0h');
    expect(fmtLeft(23 * H + 59 * M + 59 * S)).toBe('23h 59m');
    expect(fmtLeft(5 * H + 12 * M)).toBe('5h 12m');
    expect(fmtLeft(H)).toBe('1h 0m');
    expect(fmtLeft(H - S)).toBe('59m 59s');
    expect(fmtLeft(12 * M + 5 * S)).toBe('12m 05s');
    expect(fmtLeft(0)).toBe('0m 00s');
    expect(fmtLeft(-5000)).toBe('0m 00s');
  });
  it('uses the language units (Thai)', () => {
    expect(fmtLeft(2 * 24 * H + 3 * H, unitsOf('th'))).toBe('2 วัน 3 ชม.');
    expect(fmtLeft(12 * M + 5 * S, unitsOf('th'))).toBe('12 นาที 05 วิ');
    for (const l of ['en', 'th', 'zh', 'hi', 'ja', 'ko']) expect(unitsOf(l)).toHaveLength(4);
  });
});

describe('board v4: collapsible rows', () => {
  beforeEach(() => { try { window.localStorage.clear(); } catch { /* */ } });
  it('default states: friends open under the minimum, collapsed at 4+; everyone else and How to get Rings collapsed', () => {
    expect(friendsOpenDefault(0, 4)).toBe(true);
    expect(friendsOpenDefault(3, 4)).toBe(true);
    expect(friendsOpenDefault(4, 4)).toBe(false);
    expect(friendsOpenDefault(7, 4)).toBe(false);
    expect(restOpenDefault).toBe(false);
    expect(howOpenDefault).toBe(false);
  });
  it('a button with aria-expanded toggles on tap and remembers the choice', () => {
    const { container, unmount } = render(<Collapse id="t.one" label="Everyone else" defaultOpen={false}><p>inside</p></Collapse>);
    const b = container.querySelector('button.cv7-h') as HTMLButtonElement;
    expect(b.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('.cv7-body')?.getAttribute('aria-hidden')).toBe('true');
    fireEvent.click(b);
    expect(b.getAttribute('aria-expanded')).toBe('true');
    expect(readOpen('t.one', false)).toBe(true);
    unmount();
    const again = render(<Collapse id="t.one" label="Everyone else" defaultOpen={false}><p>inside</p></Collapse>);
    expect(again.container.querySelector('button.cv7-h')?.getAttribute('aria-expanded')).toBe('true');
  });
  it('a stored choice beats the default; broken storage falls back to the default', () => {
    window.localStorage.setItem('kr_rv7_col_t.two', '0');
    expect(readOpen('t.two', true)).toBe(false);
    const real = window.localStorage;
    Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
    try { expect(readOpen('t.two', true)).toBe(true); const { container } = render(<Collapse id="t.x" label="x" defaultOpen><i /></Collapse>);
      fireEvent.click(container.querySelector('button') as HTMLButtonElement); expect(container.querySelector('button')?.getAttribute('aria-expanded')).toBe('false'); }
    finally { Object.defineProperty(window, 'localStorage', { configurable: true, value: real }); }
  });
});
