import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
vi.mock('./v5Live', () => ({ v5VoteTwins: vi.fn(async () => ({ ok: true, voted: true, need_gender: false, can_chat: true, day: '2026-12-08', pick: 'a', choice_en: 'x', choice_th: 'x', total: 0, twins: [] })) }));
vi.mock('./v5Kx', () => ({ kxSetGender: vi.fn() }));
vi.mock('./soiApi', () => ({ dailySet: vi.fn(async () => ({ on: true, flip: false, vote: true })) }));
import { bfTx } from './boardFix';
import { ReachBoard, type ReachRow } from './V7ReachBoard';
import { TotStreak, OWN_MIN } from './totReasons';
import { TX } from './v5Tasks';
import { VoteTwinsRow } from './VoteTwins';
import { mergeRules } from './revamp7';
import type { VoteStreak } from './v5Tasks';

describe('8 Dec board trust fixes', () => {
  it('new strings: every language has every key, Thai has no gendered particles and never ลุ้น', () => {
    const keys = ['ptsCap', 'needF', 'needFOne', 'ofN', 'badge', 'twinWait', 'twinNextFlip', 'twinNextAsk'] as const;
    for (const l of ['en', 'th', 'zh', 'hi', 'ja', 'ko']) for (const k of keys) expect(bfTx(l)(k, 4, 4).length).toBeGreaterThan(1);
    for (const k of keys) { const s = bfTx('th')(k, 4, 4); expect(s).not.toMatch(/ครับ|ค่ะ|นะคะ|ลุ้น/); }
    expect(bfTx('en')('needF', 4)).toBe('You need 4 friends to win');
    expect(bfTx('en')('ofN', 0, 4)).toBe('0 of 4');
  });

  const row = (i: number, o: Partial<ReachRow> = {}): ReachRow => ({ id: 'u' + i, rank: i, name: 'N' + i, photo: null, people: 20 - i, thb: i <= 3 ? [60, 30, 20][i - 1] : 0, rings: 0, me: false, wr: 20 - i, ...o });
  const base = { lang: 'en', paid: 8, lineLabel: '', onPerson: () => {}, emptyText: '', onShare: () => {}, need: 50, rules: mergeRules(null), myFriends: { have: 0, need: 4 } };
  it('weekly board: no padlock anywhere, other members show a plain filled prize, only my own unfinished row is the quiet outline', () => {
    const rows = [1, 2, 3, 4, 5, 6].map((i) => row(i, { thb: [1200, 550, 400, 300, 200, 150][i - 1], me: i === 5, fc: { photos: [], n: 0, stayed: 0 }, needs: true }));
    const { container } = render(<ReachBoard {...base} rows={rows} me={rows[4]} week scope="week" visibleTo={8} />);
    expect(container.querySelector('.rb7-lock')).toBeNull();
    expect(container.querySelectorAll('.lb8-amt.dim').length).toBe(0);   // podium: nobody dimmed (I am rank 5, not on the podium)
    const chips = [...container.querySelectorAll('.lb8-row .rb7-pill')];
    expect(chips.length).toBe(3);
    const mine = container.querySelector('.lb8-row.me .rb7-pill')!;
    expect(mine.className).toContain('out');
    expect(chips.filter((c) => c !== mine).every((c) => c.className.includes('fill'))).toBe(true);
  });
  it('daily board: the number is points (own mark + caption with the tie rule), never the Rings icon', () => {
    const rows = [1, 2, 3, 4, 5].map((i) => row(i, { me: i === 4 }));
    const { container } = render(<ReachBoard {...base} rows={rows} me={rows[3]} scope="day" paid={3} visibleTo={10} />);
    expect(container.querySelectorAll('.lb8-pt .pt8-ic').length).toBe(2);
    expect(container.querySelector('.lb8-pt .rg7-ic')).toBeNull();
    expect(container.querySelector('.lb8-yp .pt8-ic')).toBeTruthy();
    expect(container.querySelector('#bv7PtsCap')!.textContent).toMatch(/Points = .*Equal points: more Rings today ranks higher/);
  });
  it('weekly board keeps the Rings icon (that number really is Rings)', () => {
    const rows = [1, 2, 3, 4].map((i) => row(i));
    const { container } = render(<ReachBoard {...base} rows={rows} me={null} week scope="week" />);
    expect(container.querySelector('.lb8-pt .rg7-ic')).toBeTruthy();
    expect(container.querySelector('.pt8-ic')).toBeNull();
    expect(container.querySelector('#bv7PtsCap')).toBeNull();
  });

  const tx = TX.en;
  const day = (i: number, o: Partial<{ hit: boolean; mine: 'a' | null }> = {}) => ({ day: `2026-11-${10 + i}`, hit: false, mine: null as 'a' | null, majority: 'a' as const, ...o });
  it('vote streak: a first-day member never sees "right 0 of 18 days"; her own days only, and only from 3 of them', () => {
    const fresh: VoteStreak = { current: 0, best: 0, days: 18, hits: 0, through: '2026-12-07', last: [1, 2, 3, 4, 5, 6, 7].map((i) => day(i)) };
    const { container, rerender } = render(<TotStreak tx={tx} s={fresh} />);
    expect(container.textContent).toContain(tx.streakNew); expect(container.textContent).not.toMatch(/0 of 18|18/); expect(container.querySelector('.tor-dots')).toBeNull();
    const two: VoteStreak = { ...fresh, last: [1, 2, 3].map((i) => day(i, { mine: 'a' })).slice(0, OWN_MIN - 1).concat([day(4), day(5)]) };
    rerender(<TotStreak tx={tx} s={two} />); expect(container.textContent).toContain(tx.streakNew);
    const three: VoteStreak = { ...fresh, last: [day(1, { mine: 'a', hit: true }), day(2, { mine: 'a' }), day(3, { mine: 'a' }), day(4), day(5)] };
    rerender(<TotStreak tx={tx} s={three} />); expect(container.textContent).toContain('Right 1 of 3 days'); expect(container.querySelector('.tor-dots')).toBeTruthy();
    const run: VoteStreak = { ...fresh, current: 2, hits: 2, last: [day(1, { mine: 'a', hit: true }), day(2, { mine: 'a', hit: true })] };
    rerender(<TotStreak tx={tx} s={run} />); expect(container.textContent).toContain('Right 2 days in a row');
  });

  it('vote result with no twin yet: a plain line and a next step (luck card first), never a dead end', async () => {
    render(<VoteTwinsRow lang="en" L={(s) => s} area={(a) => a} onHi={() => {}} toast={() => {}} />);
    await screen.findByText(/Your twin shows up when someone votes like you/);
    const b = await screen.findByRole('button', { name: 'Flip today’s luck card' });
    const seen: string[] = []; window.addEventListener('kr8:soi', ((e: Event) => seen.push((e as CustomEvent).detail)) as EventListener);
    b.click(); expect(seen).toEqual(['luck']);
  });
});
