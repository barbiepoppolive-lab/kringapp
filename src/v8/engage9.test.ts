import { beforeEach, describe, expect, it } from 'vitest';
import { EN, TH, POP_ORDER, _resetPopSession, comebackDue, efmt, heartsDelta, lastDay, markPopShown, markToday, mondayDue, mondayOf, pantipPost, passedBy, pickPopup, popShownThisOpen,
  recapRowOn, shownToday, snapOf, facebookShare, type Recap } from './engage9';
import type { KxRanking } from './v5Kx';

// Bangkok = UTC+7. Mon 7 Dec 2026 10:00 Bangkok = 03:00Z
const at = (iso: string) => Date.parse(iso);
const MON = at('2026-12-07T03:00:00Z'), TUE = at('2026-12-08T03:00:00Z'), SUN = at('2026-12-13T09:00:00Z');   // Sunday 16:00 Bangkok, 8h left

describe('frequency guard: one pop-up per app open', () => {
  beforeEach(() => _resetPopSession());
  it('priority order is F1 > G1 > A2 > E1', () => {
    expect(POP_ORDER).toEqual(['F1', 'G1', 'A2', 'E1']);
    expect(pickPopup({ E1: true, A2: true, G1: true, F1: true }, false)).toBe('F1');
    expect(pickPopup({ E1: true, A2: true, G1: true }, false)).toBe('G1');
    expect(pickPopup({ E1: true, A2: true }, false)).toBe('A2');
    expect(pickPopup({ E1: true }, false)).toBe('E1');
    expect(pickPopup({}, false)).toBeNull();
  });
  it('never a second one in the same open', () => {
    expect(pickPopup({ A2: true, E1: true }, true)).toBeNull();
    expect(popShownThisOpen()).toBe(false);
    markPopShown('A2'); markPopShown('E1');
    expect(popShownThisOpen()).toBe(true);
    expect(pickPopup({ A2: true, E1: true, F1: true }, popShownThisOpen())).toBeNull();
  });
  it('a pop-up that lost its turn is not marked shown, so it comes next open', () => {
    const store = new Map<string, string>(); const s = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(shownToday('e1', 'u', MON, s)).toBe(false);
    markToday('a2', 'u', MON, s);
    expect(shownToday('a2', 'u', MON, s)).toBe(true);
    expect(shownToday('e1', 'u', MON, s)).toBe(false);
    expect(shownToday('a2', 'u', TUE, s)).toBe(false);   // new Bangkok day
  });
});

describe('F1 comeback', () => {
  it('3+ Bangkok days away only', () => {
    expect(comebackDue(MON - 2 * 86400_000, MON, '')).toBe(false);
    expect(comebackDue(MON - 3 * 86400_000, MON, '')).toBe(true);
    expect(comebackDue(MON - 9 * 86400_000, MON, '')).toBe(true);
    expect(comebackDue(0, MON, '')).toBe(false);                              // first ever open
    expect(comebackDue(MON - 5 * 86400_000, MON, '2026-12-07')).toBe(false);   // already shown today
  });
});

describe('G1 Monday recap', () => {
  it('Monday (Bangkok) first open, once a week', () => {
    expect(mondayOf(MON)).toBe('2026-12-07');
    expect(mondayOf(SUN)).toBe('2026-12-07');
    expect(mondayDue(MON, '')).toBe(true);
    expect(mondayDue(MON, '2026-12-07')).toBe(false);
    expect(mondayDue(TUE, '')).toBe(false);
    expect(mondayDue(at('2026-12-06T18:30:00Z'), '')).toBe(true);    // Sunday 18:30Z = Monday 01:30 Bangkok
    expect(mondayDue(at('2026-12-07T16:59:00Z'), '')).toBe(true);    // Monday 23:59 Bangkok
    expect(mondayDue(at('2026-12-07T17:01:00Z'), '')).toBe(false);   // Tuesday 00:01 Bangkok
  });
  it('the Me row lasts Monday to Sunday of the week after the recap week', () => {
    const r: Recap = { week: '2026-11-30', rings: 47, rank: 9, hearts: 12, reel: null };
    expect(recapRowOn(r, MON)).toBe(true);
    expect(recapRowOn(r, SUN)).toBe(true);
    expect(recapRowOn(r, SUN + 86400_000)).toBe(false);            // next Monday: a new recap week
    expect(recapRowOn({ ...r, rings: 0 }, MON)).toBe(false);
    expect(recapRowOn(null, MON)).toBe(false);
  });
  it('share texts: Pantip post is Thai with the link, Facebook sharer carries the ref link', () => {
    const r: Recap = { week: '2026-11-30', rings: 47, rank: 9, hearts: 12, reel: null };
    const link = 'https://kringapp.com/app/?ref=K123';
    expect(pantipPost(r, link)).toContain(link);
    expect(pantipPost(r, link)).toMatch(/47 ริง/);
    expect(facebookShare(link)).toBe('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(link));
  });
});

const board = (endsAt: string, me: { all_rank: number; rings: number }, target: { rank: number; need: number; prize: number } | null, paid = 8): KxRanking => ({
  week_start: '2026-12-07', ends_at: endsAt, scope: 'all', area: null, total: 40, paid_ranks: paid, floor: 25, posters: 30, min_posters: 5, payout_on: true, open_seats: 0,
  prizes: [1500, 1000, 700, 500, 300, 200, 150, 100], rows: [], me: { rank: me.all_rank, all_rank: me.all_rank, rings: me.rings, prize: 0, move: null },
  gap: { state: target ? 'chase' : 'top', rank: me.all_rank, rings: me.rings, target } as unknown as KxRanking['gap'], mine: null });
describe('D1b Sunday last day', () => {
  const END = '2026-12-13T17:00:00Z';   // Sunday 24:00 Bangkok
  it('only on Sunday, with the real clock and gap', () => {
    const b = board(END, { all_rank: 11, rings: 60 }, { rank: 8, need: 3, prize: 100 });
    const l = lastDay(b, SUN);
    expect(l).toMatchObject({ h: 8, m: 0, n: 3, seat: 'prize' });
    expect(lastDay(b, at('2026-12-12T09:00:00Z'))).toBeNull();      // Saturday
    expect(lastDay(b, MON)).toBeNull();
    expect(lastDay(b, at('2026-12-13T17:00:01Z'))).toBeNull();      // after the close
  });
  it('already in a seat: Rings to the next place up; nothing to show with no gap', () => {
    expect(lastDay(board(END, { all_rank: 6, rings: 120 }, { rank: 5, need: 4, prize: 300 }), SUN)).toMatchObject({ n: 4, seat: 'rank', rank: 5 });
    expect(lastDay(board(END, { all_rank: 1, rings: 300 }, null), SUN)).toBeNull();
    expect(lastDay(null, SUN)).toBeNull();
  });
});

describe('C1 passed', () => {
  const prev = snapOf('2026-12-07', [{ id: 'me', rank: 9, rings: 40 }, { id: 'a', rank: 10, rings: 38 }, { id: 'b', rank: 11, rings: 30 }, { id: 'c', rank: 8, rings: 44 }], 9);
  it('finds the closest member who was behind me and is ahead now', () => {
    const rows = [{ id: 'c', rank: 8, rings: 44 }, { id: 'a', rank: 8, rings: 51 }, { id: 'me', rank: 10, rings: 48 }, { id: 'b', rank: 9, rings: 49 }];
    expect(passedBy(prev, '2026-12-07', { rank: 10, rings: 48 }, rows, 'me')).toEqual({ id: 'b', gap: 1 });
  });
  it('nobody new above me, a new week, or no earlier board: nothing', () => {
    expect(passedBy(prev, '2026-12-07', { rank: 9, rings: 40 }, [{ id: 'a', rank: 10, rings: 38 }], 'me')).toBeNull();
    expect(passedBy(prev, '2026-12-14', { rank: 12, rings: 5 }, [{ id: 'a', rank: 3, rings: 90 }], 'me')).toBeNull();
    expect(passedBy(null, '2026-12-07', { rank: 12, rings: 5 }, [{ id: 'a', rank: 3, rings: 90 }], 'me')).toBeNull();
  });
});

describe('E1 hearts fallback', () => {
  it('counts only new hearts on Reels seen before', () => {
    expect(heartsDelta({ a: 3, b: 5 }, { a: 7, b: 5, c: 9 })).toBe(4);
    expect(heartsDelta({ a: 3 }, { a: 1 })).toBe(0);
    expect(heartsDelta(null, { a: 3 })).toBe(0);
  });
});

describe('words', () => {
  it('Thai and English have the same keys, no ลุ้น, one language per string', () => {
    expect(Object.keys(TH).sort()).toEqual(Object.keys(EN).sort());
    for (const v of Object.values(TH)) { expect(v).not.toContain('ลุ้น'); }
    for (const [k, v] of Object.entries(EN)) {
      if (k === 'g1Saved') continue;
      expect(/[฀-๿]/.test(v), k).toBe(false);
    }
    for (const [k, v] of Object.entries(TH)) { if (k === 'pushT') continue; expect(/[A-Za-z]{4,}/.test(v.replace(/Instagram|TikTok|Pantip|\{\d\}/g, '')), k).toBe(false); }
  });
  it('fills placeholders', () => { expect(efmt(EN.c1T, 'Ploy')).toBe('Ploy just passed you'); expect(efmt(TH.c1T, 'พลอย')).toBe('พลอย แซงคุณแล้ว'); });
});
