/** "Your rank" card B (founder 3 Dec): the rank line on all 3 boards, English and Thai, the 3 states (a / b / c). */
import { describe, expect, it } from 'vitest';
import { coinTone, connLine, partsText, riseLine, weeklyLine, type RankLine } from './rankLine';
import type { KxConnMe, KxGap, KxRising50 } from './v5Kx';

const txt = (l: RankLine | null) => (l ? [partsText(l.l1), partsText(l.l2)] : null);
const gold = (l: RankLine | null) => (l ? [...l.l1, ...l.l2].filter((p) => typeof p !== 'string').map((p) => (p as { pz: string }).pz) : []);
const THAI = /[\u0E01-\u0E3A\u0E40-\u0E5B]/;   // Thai letters (not the ฿ sign, which sits in the same block)
const LATIN_WORD = /\b(You|Rings?|spot|friends?|board|Not|Seat|code|won|Racing|to)\b/;

const gap = (g: Partial<KxGap>): KxGap => ({ state: 'board', rank: 9, rings: 38, floor: 25, prize_now: 0, target: { rank: 8, need: 4, prize: 100, open: false }, above: null, behind: null, top10_need: null, ...g });
const mine = { pending: 0, live: 0, no_place: 0 };

describe('Weekly rank line', () => {
  it('(a) in a prize spot: "You’re #2 · ฿550 spot" + the gap to #1 with the prize in gold, blue coin', () => {
    const l = weeklyLine('en', gap({ state: 'paid', rank: 2, rings: 60, prize_now: 550, target: { rank: 1, need: 10, prize: 1200, open: false } }), mine);
    expect(txt(l)).toEqual(['You’re #2 · ฿550 spot', '10 Rings to #1 · ฿1,200']);
    expect(gold(l)).toEqual(['฿550', '฿1,200']);
    expect(l.state).toBe('a'); expect(l.coin).toBe(2); expect(l.tone).toBe('blue');
    expect(l.pct).toBe(Math.round(6000 / 70));
  });
  it('(a) Thai', () => {
    const l = weeklyLine('th', gap({ state: 'paid', rank: 2, rings: 60, prize_now: 550, target: { rank: 1, need: 10, prize: 1200, open: false } }), mine);
    expect(txt(l)).toEqual(['คุณอยู่อันดับ 2 · ที่นั่ง ฿550', 'อีก 10 ริงถึงอันดับ 1 · ฿1,200']);
  });
  it('(a) #1: gold coin, lead over #2, full gold bar', () => {
    const l = weeklyLine('en', gap({ state: 'top', rank: 1, rings: 120, prize_now: 1200, target: null, behind: { rank: 2, diff: 54 } }), mine);
    expect(txt(l)).toEqual(['You’re #1 · ฿1,200 spot', '54 Rings ahead of #2']);
    expect(l.tone).toBe('gold'); expect(l.pct).toBe(100); expect(l.gold).toBe(true);
    expect(txt(weeklyLine('th', gap({ state: 'top', rank: 1, rings: 120, prize_now: 1200, target: null, behind: { rank: 2, diff: 54 } }), mine))).toEqual(['คุณอยู่อันดับ 1 · ที่นั่ง ฿1,200', 'นำอันดับ 2 อยู่ 54 ริง']);
  });
  it('(a) in a prize rank but under the 25-Ring minimum: Rings + "n Rings to a ฿X spot", rose coin for #3', () => {
    const l = weeklyLine('en', gap({ state: 'floor', rank: 3, rings: 6, target: { rank: 3, need: 19, prize: 400, open: false } }), mine);
    expect(txt(l)).toEqual(['You’re #3 · 6 Rings', '19 Rings to a ฿400 spot']);
    expect(l.tone).toBe('rose'); expect(l.pct).toBe(24);
    expect(txt(weeklyLine('th', gap({ state: 'floor', rank: 3, rings: 6, target: { rank: 3, need: 19, prize: 400, open: false } }), mine))).toEqual(['คุณอยู่อันดับ 3 · 6 ริง', 'อีก 19 ริงถึงที่นั่ง ฿400']);
  });
  it('(b) ranked below the prizes: gap to the lowest prize seat, purple coin', () => {
    const l = weeklyLine('en', gap({}), mine);
    expect(txt(l)).toEqual(['You’re #9 · 38 Rings', '4 Rings to #8 · ฿100']);
    expect(l.state).toBe('b'); expect(l.coin).toBe(9); expect(l.tone).toBe('mid'); expect(gold(l)).toEqual(['฿100']);
    expect(txt(weeklyLine('th', gap({}), mine))).toEqual(['คุณอยู่อันดับ 9 · 38 ริง', 'อีก 4 ริงถึงอันดับ 8 · ฿100']);
    expect(txt(weeklyLine('en', gap({ rings: 1, target: { rank: 8, need: 1, prize: 100, open: false } }), mine))).toEqual(['You’re #9 · 1 Ring', '1 Ring to #8 · ฿100']);
  });
  it('(c) not on the board: Reel / first Ring / in review, no coin, no bar', () => {
    const c = weeklyLine('en', gap({ state: 'off', rank: null, rings: 0 }), mine, 1200);
    expect(txt(c)).toEqual(['Not on the board yet', 'Your first Reel gets you in · up to ฿1,200']);
    expect(gold(c)).toEqual(['฿1,200']);   // founder rule: the prize always shows, from the live settings
    expect(txt(weeklyLine('en', null, mine))).toEqual(['Not on the board yet', 'Your first Reel gets you in']);   // no prize known → no amount
    expect(c.coin).toBeNull(); expect(c.pct).toBeNull(); expect(c.state).toBe('c');
    expect(txt(weeklyLine('en', null, { ...mine, live: 1 }, 1500))).toEqual(['Not on the board yet', 'Your first Ring gets you in · up to ฿1,500']);
    expect(weeklyLine('en', null, { ...mine, pending: 1 }).key).toBe('review');
    expect(txt(weeklyLine('th', null, mine, 1200))).toEqual(['ยังไม่ติดบอร์ด', 'โพสต์คลิปแรกก็ติดบอร์ดแล้ว · ลุ้นสูงสุด ฿1,200']);
  });
});

const conn = (me: Partial<KxConnMe['me']>, rows: KxConnMe['rows'] = []): KxConnMe => ({ on: true, week_start: '', ends_at: '', prizes: [400, 250, 150, 100], min_active: 3, min_rings: 25, task_days: 3,
  friend_face: 10, friend_post: 10, friend_week_max: 5, rows, me: { rank: null, n: 0, qualified: false, rings: 0, above: null, friend_rings: 0, paid_partner: false, ...me },
  friends: [], brought: 0, w50: { target: 50, slots: 10, amount: 50, left: 10, mine: false } });
const crow = (rank: number, n: number, qualified = true, is_me = false) => ({ rank, user_id: `c${rank}`, first_name: `C${rank}`, pv: null, n, rings: 40, qualified, is_me, prize: 0, needs: null, faces: null, faces_n: 0 });
const FULL4 = [crow(1, 6), crow(2, 5), crow(3, 4), crow(4, 3)];

describe('Connectors rank line', () => {
  it('(a) #2 in a prize spot: "1 more active friend to #1 · ฿400"', () => {
    const d = conn({ rank: 2, n: 4, qualified: true, rings: 30, above: { rank: 1, n: 4 } }, [crow(1, 4), crow(2, 4, true, true)]);
    const l = connLine('en', d);
    expect(txt(l)).toEqual(['You’re #2 · ฿250 spot', '1 more active friend to #1 · ฿400']);
    expect(l.tone).toBe('blue');
    expect(txt(connLine('th', d))).toEqual(['คุณอยู่อันดับ 2 · ที่นั่ง ฿250', 'อีก 1 เพื่อนถึงอันดับ 1 · ฿400']);
  });
  it('(b) ranked, seats full: "2 more friends to a ฿100 spot"', () => {
    const d = conn({ rank: 6, n: 1, rings: 30 }, [...FULL4, crow(5, 2, false), crow(6, 1, false, true)]);
    expect(txt(connLine('en', d))).toEqual(['You’re #6 · 1 active friend', '3 more friends to a ฿100 spot']);
    const d2 = conn({ rank: 6, n: 2, rings: 30 }, [crow(1, 6), crow(2, 5), crow(3, 4), crow(4, 3), crow(5, 2, false), crow(6, 2, false, true)]);
    expect(txt(connLine('en', d2))).toEqual(['You’re #6 · 2 active friends', '2 more friends to a ฿100 spot']);
    expect(txt(connLine('th', d2))).toEqual(['คุณอยู่อันดับ 6 · เพื่อนใช้งานจริง 2 คน', 'อีก 2 เพื่อนถึงที่นั่ง ฿100']);
  });
  it('(b) seats open: the gap is to the first open seat; enough friends but short on own Rings → Rings', () => {
    expect(txt(connLine('en', conn({ rank: 1, n: 1, rings: 5 }, [crow(1, 1, false, true)])))).toEqual(['You’re #1 · 1 active friend', '2 more friends to a ฿400 spot']);
    expect(txt(connLine('en', conn({ rank: 1, n: 3, rings: 20 }, [crow(1, 3, false, true)])))).toEqual(['You’re #1 · 3 active friends', '5 Rings to a ฿400 spot']);
  });
  it('(c) not on the board: "1 active friend gets you in"', () => {
    const l = connLine('en', conn({}));
    expect(txt(l)).toEqual(['Not on the board yet', '1 active friend gets you in · up to ฿400']);
    expect(gold(l)).toEqual(['฿400']);
    expect(l.coin).toBeNull();
    expect(txt(connLine('th', conn({})))).toEqual(['ยังไม่ติดบอร์ด', 'เพื่อนใช้งานจริง 1 คนก็ติดบอร์ดแล้ว · ลุ้นสูงสุด ฿400']);
    expect(txt(connLine('en', null))).toEqual(['Not on the board yet', '1 active friend gets you in']);
  });
});

const rise = (me: Partial<KxRising50['me']>, extra: Partial<KxRising50> = {}): KxRising50 => ({ on: true, new_only: true, ends_at: '', target: 50, slots: 10, amount: 50, filled: 1, full: false,
  seats: [{ rank: 1, user_id: 's1', first_name: 'S', pv: null, rings: 51, is_me: false }],
  racers: [{ user_id: 'x', first_name: 'Joy', pv: null, rings: 30, is_me: false }, { user_id: 'me', first_name: 'Ploy', pv: null, rings: 18, is_me: true }],
  me: { rings: 18, won: false, on_board: true, is_new: true, ...me }, ...extra });

describe('Rising 50 rank line', () => {
  it('(a) seat won: "Seat #1 · ฿50 prize code won", gold bar', () => {
    const d = rise({ won: true, rings: 52 }, { seats: [{ rank: 1, user_id: 'me', first_name: 'Ploy', pv: null, rings: 52, is_me: true }] });
    const l = riseLine('en', d);
    expect(txt(l)).toEqual(['Seat #1 · ฿50 prize code won', 'You reached 50 Rings']);
    expect(gold(l)).toEqual(['฿50 prize']); expect(l!.gold).toBe(true); expect(l!.coin).toBe(1);
    expect(txt(riseLine('th', d))).toEqual(['ได้ที่นั่ง 1 · โค้ดรางวัล ฿50', 'ถึง 50 ริงแล้ว']);
  });
  it('(b) racing: "You’re #2 racing · 18/50 Rings" + "32 Rings to a ฿50 prize code"', () => {
    const l = riseLine('en', rise({}));
    expect(txt(l)).toEqual(['You’re #2 racing · 18/50 Rings', '32 Rings to a ฿50 prize code']);
    expect(l!.coin).toBe(2); expect(l!.tone).toBe('mid'); expect(l!.pct).toBe(36);
    expect(txt(riseLine('th', rise({})))).toEqual(['คุณอยู่อันดับ 2 · 18/50 ริง', 'อีก 32 ริงรับ โค้ดรางวัล ฿50']);
  });
  it('(b) not in the 60-row list: the racing count without a rank; all seats taken', () => {
    expect(txt(riseLine('en', rise({}, { racers: [] })))).toEqual(['Racing · 18/50 Rings', '32 Rings to a ฿50 prize code']);
    expect(riseLine('en', rise({}, { racers: [] }))!.coin).toBeNull();
    expect(txt(riseLine('en', rise({}, { full: true })))).toEqual(['You’re #2 racing · 18/50 Rings', 'All seats taken this week']);
  });
  it('(c) not racing: first Reel, or not a new member', () => {
    expect(txt(riseLine('en', rise({ rings: 0 }, { racers: [] })))).toEqual(['Not racing yet', 'Your first Reel gets you in · ฿50 prize code']);
    expect(txt(riseLine('th', rise({ rings: 0 }, { racers: [] })))).toEqual(['ยังไม่ได้เริ่มล่า', 'โพสต์คลิปแรกก็เริ่มได้เลย · โค้ดรางวัล ฿50']);
    expect(txt(riseLine('en', rise({ is_new: false, rings: 6 })))).toEqual(['Not racing yet', 'New members only · ฿50 prize code']);
    expect(txt(riseLine('th', rise({ is_new: false, rings: 6 })))).toEqual(['ยังไม่ได้เริ่มล่า', 'สำหรับสมาชิกใหม่ · โค้ดรางวัล ฿50']);
    expect(gold(riseLine('en', rise({ is_new: false, rings: 6, amount: 80 } as never, { amount: 80 })))).toEqual(['฿80 prize']);   // amount from kr8_rising50, not hard-coded
    expect(riseLine('en', null)).toBeNull();
  });
});

describe('one language at a time + coin colours', () => {
  it('Thai lines carry no English words; English lines carry no Thai', () => {
    const th = [weeklyLine('th', gap({}), mine), weeklyLine('th', null, mine), connLine('th', conn({})), riseLine('th', rise({}))!, riseLine('th', rise({ rings: 0 }, { racers: [] }))!];
    for (const l of th) { const s = txt(l)!.join(' '); expect(s).toMatch(THAI); expect(s.replace(/Grab/g, '')).not.toMatch(LATIN_WORD); }
    const en = [weeklyLine('en', gap({}), mine), weeklyLine('en', null, mine), connLine('en', conn({})), riseLine('en', rise({}))!];
    for (const l of en) expect(txt(l)!.join(' ')).not.toMatch(THAI);
  });
  it('podium colours: #1 gold, #2 blue, #3 rose, others purple', () => {
    expect([1, 2, 3, 4, 9, null].map(coinTone)).toEqual(['gold', 'blue', 'rose', 'mid', 'mid', 'mid']);
  });
});
