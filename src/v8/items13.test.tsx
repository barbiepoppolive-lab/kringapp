// 13 Dec items: This or That side reasons + Kaew/Mango lines, Ask BKK chat order, best-post line behind daily_rules_v2, Me wallet line.
import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { parrotLines, sideReasons, TotSides } from './totSides';
import { chatOrder } from './askThai';
import { BestPostLine, bestLineText } from './bestLine';
import { setD2ForTest } from './d2Switch';
import { MeWallet, walletLine } from './meWallet';
import type { VoteReason } from './v5Tasks';
import type { AskAnswer } from './askThai';

const lab = (k: 'a' | 'b') => (k === 'a' ? 'ตลาดนัด' : 'ห้าง');
const R = (id: string, pick: 'a' | 'b', ups: number, extra: Partial<VoteReason> = {}): VoteReason =>
  ({ id, pick, key: null, th: 'เหตุผล ' + id, en: 'Reason ' + id, own_words: true, ups, mine: false, upvoted: false, name: 'N' + id, photo: 'https://x/' + id + '.jpg', ...extra });

describe('This or That sides', () => {
  it('Kaew and Mango back different sides; Kaew ends ค่ะ/คะ, Mango ends ครับ; same pair all day', () => {
    for (const day of ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16']) {
      const p = parrotLines(day, lab);
      expect(p.kaew.pick).not.toBe(p.mango.pick);
      expect(p.kaew.th).toMatch(/(ค่ะ|คะ)/);
      expect(p.kaew.th).not.toMatch(/ครับ/);
      expect(p.mango.th).toMatch(/ครับ$/);
      expect(p.kaew.th).toContain(lab(p.kaew.pick));
      expect(p.mango.th).toContain(lab(p.mango.pick));
      expect(p.kaew.en + p.mango.en).not.toContain('{x}');
      expect(parrotLines(day, lab)).toEqual(p);
    }
  });
  it('server lines win when complete', () => {
    const s = { kaew: { pick: 'a' as const, th: 'ก ค่ะ', en: 'K' }, mango: null };
    const p = parrotLines('2026-12-13', lab, s);
    expect(p.kaew).toEqual(s.kaew);
    expect(p.mango.th).toMatch(/ครับ/);
  });
  it('up to five reasons per side, most agreed first', () => {
    const all = [R('1', 'a', 1), R('2', 'a', 5), R('3', 'a', 3), R('6', 'a', 0), R('7', 'a', 0), R('8', 'a', 0), R('4', 'b', 0), R('5', 'b', 0, { th: '', en: '' })];
    expect(sideReasons(all, 'a').map((r) => r.id)).toEqual(['2', '3', '1', '6', '7']);
    expect(sideReasons(all, 'b').map((r) => r.id)).toEqual(['4']);
    expect(sideReasons(null, 'a')).toEqual([]);
  });
  it('founder rule: after voting I see ONLY my own side (reasons + that side\'s one parrot), never the other side', () => {
    const reasons = [R('1', 'a', 2), R('9', 'a', 0), R('2', 'b', 1, { mine: true }), R('3', 'b', 4)];
    for (const mine of ['a', 'b'] as const) {
      const { container, unmount } = render(<TotSides th day="2026-12-13" lab={lab} imgs={{ a: 'a.jpg', b: 'b.jpg' }} reasons={reasons} mine={mine} you="คุณ" />);
      const other = mine === 'a' ? 'b' : 'a';
      expect(container.querySelectorAll(`[data-side="${other}"]`).length).toBe(0);
      const ids = [...container.querySelectorAll('[data-reason]')].map((e) => e.getAttribute('data-reason'));
      expect(ids.every((id) => reasons.find((r) => r.id === id)!.pick === mine)).toBe(true);
      expect(container.textContent).not.toContain(lab(other));
      // exactly one parrot, the one backing my side
      const birds = container.querySelectorAll('[data-parrot]');
      expect(birds.length).toBe(1);
      const par = parrotLines('2026-12-13', lab);
      const w = birds[0].getAttribute('data-parrot') as 'kaew' | 'mango';
      expect(par[w].pick).toBe(mine);
      unmount();
    }
  });
  it('founder rule: other members\' photos are blurred; my own is not', () => {
    const { container } = render(<TotSides th={false} day="2026-12-13" lab={(k) => (k === 'a' ? 'Market' : 'Mall')} imgs={{ a: 'a.jpg', b: 'b.jpg' }}
      reasons={[R('2', 'b', 1, { mine: true }), R('3', 'b', 4)]} mine="b" you="You" />);
    const other = container.querySelector('[data-reason="3"] .tos-av')!;
    const mineAv = container.querySelector('[data-reason="2"] .tos-av')!;
    expect(other.classList.contains('blur')).toBe(true);
    expect(other.getAttribute('data-blur')).toBe('1');
    expect(mineAv.classList.contains('blur')).toBe(false);
  });
  it('nothing before the vote or for a third choice', () => {
    const r = render(<TotSides th={false} day="2026-12-13" lab={(k) => (k === 'a' ? 'Market' : 'Mall')} imgs={{ a: 'a.jpg', b: 'b.jpg' }} reasons={[R('1', 'a', 0)]} mine={null} you="You" />);
    expect(r.container.querySelector('#totSides')).toBeNull();
  });
  it('renders one language at a time', () => {
    const { container, unmount } = render(<TotSides th day="2026-12-13" lab={lab} imgs={{ a: 'a.jpg', b: 'b.jpg' }} reasons={[R('1', 'b', 2), R('2', 'b', 1, { mine: true })]} mine="b" you="คุณ" />);
    expect(container.textContent).toContain('เหตุผล 1');
    expect(container.textContent).not.toContain('Reason 1');
    expect(container.textContent).toContain('คุณ');
    unmount();
    const en = render(<TotSides th={false} day="2026-12-13" lab={(k) => (k === 'a' ? 'Market' : 'Mall')} imgs={{ a: 'a.jpg', b: 'b.jpg' }} reasons={[R('1', 'a', 0)]} mine="a" you="You" />);
    expect(en.container.textContent).not.toMatch(/[\u0E00-\u0E7F]/);
    expect(en.container.textContent).toMatch(/Kaew|Mango/);
  });
});

describe('Ask BKK chat order', () => {
  it('oldest first, replies by time, best flag kept', () => {
    const A = (id: string, at: string, parentId: string | null = null, best = false) => ({ id, at, parentId, best } as unknown as AskAnswer);
    const out = chatOrder([A('top', '2026-12-13T05:00:00Z', null, true), A('r1', '2026-12-13T06:00:00Z', 'top'), A('old', '2026-12-13T01:00:00Z')]);
    expect(out.map((a) => a.id)).toEqual(['old', 'top', 'r1']);
    expect(out[1].best).toBe(true);
  });
});

describe('best post line', () => {
  it('only while daily_rules_v2 is on, one language', () => {
    act(() => setD2ForTest(false));
    const off = render(<BestPostLine lang="en" id="b1" />);
    expect(off.container.textContent).toBe('');
    act(() => setD2ForTest(true));
    expect(off.container.textContent).toBe('Best post of the day wins +10 Rings');
    off.unmount();
    render(<BestPostLine lang="th" id="b2" />);
    expect(screen.getByText('โพสต์ที่ดีที่สุดของวันได้ +10 ริง')).toBeTruthy();
    expect(bestLineText('zh')).toBe('Best post of the day wins +10 Rings');
    act(() => setD2ForTest(null));
  });
});

describe('Me wallet', () => {
  it('balance + cash-out line, tap opens Rewards, hidden without data', () => {
    expect(walletLine('en', 300)).toBe('Pays out at ฿300+, every Sunday');
    expect(walletLine('th', 300)).toBe('จ่ายออกเมื่อยอดถึง ฿300 ขึ้นไป ทุกวันอาทิตย์');
    const open = vi.fn();
    const r = render(<MeWallet lang="en" onOpen={open} saved={{ balance_thb: 180, cashout_min_thb: 300, can_cash_out: false, history: [] }} />);
    expect(r.container.textContent).toContain('฿180');
    expect(r.container.textContent).toContain('Pays out at ฿300+, every Sunday');
    (r.container.querySelector('#meWallet') as HTMLButtonElement).click();
    expect(open).toHaveBeenCalled();
    r.unmount();
    expect(render(<MeWallet lang="en" saved={null} />).container.textContent).toBe('');
  });
});
