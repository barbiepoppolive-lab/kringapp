import { describe, expect, it, vi } from 'vitest';
vi.mock('./shared', async () => {
  const el = (tag: string, attrs: Record<string, string> = {}, ...kids: (Node | string)[]) => {
    const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    for (const k of kids) e.append(k); return e;
  };
  return { el, rpc: vi.fn() };
});
import { tapsLines, treasureTapsSection, type TreasureTaps } from './treasureTapsAdmin';

const T: TreasureTaps = { days: 7, total: 12, people: 5, members: 3,
  by_partner: [{ partner: 'Klook', taps: 8 }, { partner: 'Airalo', taps: 4 }],
  by_product: [{ product: 'klook-safari', partner: 'Klook', taps: 8 }, { product: 'airalo-th', partner: 'Airalo', taps: 4 }] };
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('15 Dec admin Growth: Partner taps (7 days)', () => {
  it('lines: one plain English head, partners then top products', () => {
    expect(tapsLines(T)).toEqual({ head: '12 taps · 5 people · 3 by members', partners: [['Klook', 8], ['Airalo', 4]], products: [['klook-safari (Klook)', 8], ['airalo-th (Airalo)', 4]] });
    expect(tapsLines({ ...T, total: 0, by_partner: [], by_product: [] })!.head).toBe('No partner taps yet');
    expect(tapsLines(null)).toBeNull();
  });
  it('section fills from the admin function; hides itself when the function is missing (m423 not applied)', async () => {
    const ok = treasureTapsSection(() => Promise.resolve(T)); document.body.append(ok); await flush();
    expect(ok.querySelector('h2')!.textContent).toBe('Partner taps (7 days)');
    expect(ok.querySelector('#gtTapsHead')!.textContent).toBe('12 taps · 5 people · 3 by members');
    expect(ok.querySelectorAll('#gtTapsPartners .ttp-r').length).toBe(2);
    const bad = treasureTapsSection(() => Promise.reject(new Error('function not found'))); document.body.append(bad); await flush();
    expect(bad.isConnected).toBe(false);
  });
});
