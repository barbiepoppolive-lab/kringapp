import { describe, expect, it } from 'vitest';
import { ago, bkkDay, canCashOut, dayColour, dayShort, gateView, isMissingRpc, mergeRules, nearMiss, parseRv7, racePills, rv7FromRules, streakRun, V3_DEFAULTS, visitorTextOk } from './revamp7';
import { RV7_EN, RV7_TH, rv7Tx } from './rv7Strings';

describe('revamp 7 Dec switch', () => {
  it('only exactly 1 turns it on', () => {
    expect(rv7FromRules({ revamp_7dec: 1 })).toBe(true);
    expect(rv7FromRules({ revamp_7dec: 0 })).toBe(false);
    expect(rv7FromRules({})).toBe(false);
    expect(rv7FromRules(null)).toBe(false);
    expect(rv7FromRules({ revamp_7dec: '1' })).toBe(true);
    expect(rv7FromRules({ revamp_7dec: 2 })).toBe(false);
  });
  it('?rv7= words', () => {
    expect(parseRv7('1')).toBe(true); expect(parseRv7('on')).toBe(true);
    expect(parseRv7('0')).toBe(false); expect(parseRv7('off')).toBe(false);
    expect(parseRv7('')).toBeNull(); expect(parseRv7(null)).toBeNull(); expect(parseRv7('maybe')).toBeNull();
  });
  it('a missing RPC (before m314) is recognised, a real error is not', () => {
    expect(isMissingRpc({ code: '42883', message: 'function public.kr8_luck_today() does not exist' })).toBe(true);
    expect(isMissingRpc({ code: 'PGRST202', message: 'Could not find the function public.kr8_soi_feed' })).toBe(true);
    expect(isMissingRpc({ message: 'KR8_DAY_LIMIT' })).toBe(false);
    expect(isMissingRpc(null)).toBe(false);
  });
});

describe('Rings v3 rules (SPEC §2–3)', () => {
  it('defaults match the spec table', () => {
    const r = mergeRules(null);
    expect(r.post).toEqual({ reel: 5, photo: 3, per_day: 2 });
    expect(r.heart.member).toBe(1); expect(r.heart.pair_cap_day).toBe(3); expect(r.heart.burst_n).toBe(20); expect(r.heart.visitor).toBe(0);
    expect(r.daily_set).toBe(5); expect(r.luck).toEqual({ p1: 75, p3: 22, p10: 3 });
    expect(r.answer_back).toEqual({ rings: 2, max_per_answer: 10, min_chars: 30 });
    expect(r.streak).toEqual({ d3: 3, d7: 10 });
    expect(r.invite).toEqual({ inviter: 20, friend: 10, first_post: 5, per_day: 5 });
    expect(r.race.top_rings).toEqual([10, 6, 3, 3, 3, 2, 2, 1, 1, 1]); expect(r.race.top_thb).toEqual([60, 30, 20]); expect(r.race.climber_rings).toBe(5);
    expect(r.weekly_prizes.reduce((a, b) => a + b, 0)).toBe(3000);
    expect(r.seat_min_rings).toBe(50); expect(r.cashout_min_thb).toBe(100);
    expect(r.on).toBe(false);
  });
  it('server numbers win; junk falls back to the defaults', () => {
    const r = mergeRules({ on: true, post: { reel: 6, photo: 'x' }, race: { top_thb: [70, 40, 20], top_rings: 'bad' }, seat_min_rings: 60 });
    expect(r.on).toBe(true); expect(r.post.reel).toBe(6); expect(r.post.photo).toBe(3);
    expect(r.race.top_thb).toEqual([70, 40, 20]); expect(r.race.top_rings).toEqual(V3_DEFAULTS.race.top_rings);
    expect(r.seat_min_rings).toBe(60);
  });
  it('luck odds add up to 100', () => { const l = mergeRules(null).luck; expect(l.p1 + l.p3 + l.p10).toBe(100); });
  it('race pills: top 3 get ฿ + Rings, 4–10 Rings only, 11+ nothing', () => {
    const r = mergeRules(null);
    expect(racePills(1, r)).toEqual({ rings: 10, thb: 60 });
    expect(racePills(3, r)).toEqual({ rings: 3, thb: 20 });
    expect(racePills(4, r)).toEqual({ rings: 3, thb: 0 });
    expect(racePills(10, r)).toEqual({ rings: 1, thb: 0 });
    expect(racePills(11, r)).toEqual({ rings: 0, thb: 0 });
  });
});

describe('prize gate, near miss, saved balance, streak', () => {
  it('gate bar "32 / 50"', () => {
    expect(gateView(32, 50)).toEqual({ rings: 32, need: 50, left: 18, pct: 64, unlocked: false });
    expect(gateView(50, 50).unlocked).toBe(true);
    expect(gateView(80, 50).pct).toBe(100);
    expect(gateView(-3, 0)).toEqual({ rings: 0, need: 50, left: 50, pct: 0, unlocked: false });   // no number from the server → the spec gate 50
  });
  it('near miss: points / Rings to the rank above', () => {
    expect(nearMiss(33, 42, 8)).toEqual({ need: 9, rank: 8 });
    expect(nearMiss(10, 10, 7)).toEqual({ need: 1, rank: 7 });
    expect(nearMiss(null, 10, 7)).toBeNull();
    expect(nearMiss(5, 9, 0)).toBeNull();
  });
  it('cash out from ฿100', () => {
    expect(canCashOut(90, 100)).toBe(false); expect(canCashOut(100, 100)).toBe(true); expect(canCashOut(null, 100)).toBe(false);
  });
  it('streak run counts back from today (or yesterday when today is not done yet)', () => {
    const d = (a: number[]) => a.map((x) => ({ on: !!x }));
    expect(streakRun(d([0, 0, 1, 1, 1]))).toBe(3);
    expect(streakRun(d([0, 1, 1, 1, 0]))).toBe(3);
    expect(streakRun(d([1, 0, 1, 0, 0]))).toBe(0);
    expect(streakRun([])).toBe(0);
  });
});

describe('days, colours, time, visitor text', () => {
  it('Bangkok day', () => {
    expect(bkkDay(Date.parse('2026-12-06T17:00:00Z'))).toBe('2026-12-07');   // 00:00 Mon 7 Dec Bangkok = switch time
    expect(bkkDay(Date.parse('2026-12-06T16:59:00Z'))).toBe('2026-12-06');
  });
  it('day names one language at a time', () => {
    expect(dayShort('2026-12-07', 'en')).toBe('Mon'); expect(dayShort('2026-12-07', 'th')).toBe('จ');
    expect(dayColour('2026-12-07').en).toBe('Yellow'); expect(dayColour('2026-12-06').th).toBe('แดง');
  });
  it('ago', () => {
    const t = Date.parse('2026-12-07T10:00:00Z');
    expect(ago('2026-12-07T09:59:30Z', t)).toBe('now');
    expect(ago('2026-12-07T08:00:00Z', t)).toBe('2h');
    expect(ago('2026-12-07T08:00:00Z', t, 'th')).toBe('2 ชม.');
  });
  it('visitor questions: no links, no phone numbers (Thai digits too), 10–200 chars', () => {
    expect(visitorTextOk('Is the river ferry running at night?').ok).toBe(true);
    expect(visitorTextOk('short').why).toBe('short');
    expect(visitorTextOk('Look at https://example.com for the answer').why).toBe('link');
    expect(visitorTextOk('Add me on line.me/ti/p/abc please ok').why).toBe('link');
    expect(visitorTextOk('Call me 081 234 5678 for a tour').why).toBe('phone');
    expect(visitorTextOk('โทรมา ๐๘๑๒๓๔๕๖๗๘ ได้เลยนะ').why).toBe('phone');
    expect(visitorTextOk('x'.repeat(201)).why).toBe('long');
  });
});

describe('new strings', () => {
  it('every English line has a Thai line, Thai has no English words left', () => {
    for (const k of Object.keys(RV7_EN) as (keyof typeof RV7_EN)[]) {
      expect(RV7_TH[k], k).toBeTruthy();
      expect(/\b(Rings?|members?|visitor|post|heart)\b/i.test(RV7_TH[k]), `${k}: ${RV7_TH[k]}`).toBe(false);
    }
  });
  it('placeholders fill', () => {
    expect(rv7Tx('en')('gate', 32, 50)).toBe('32 / 50 to unlock prizes');
    expect(rv7Tx('th')('ptsTo', 4, 10)).toBe('อีก 4 แต้มถึงอันดับ 10');
  });
  it('never: girls, wallet, dating words, member counts', () => {
    const all = [...Object.values(RV7_EN), ...Object.values(RV7_TH)].join(' ');
    expect(/\b(girls|wallet|dating|date|hookup)\b/i.test(all)).toBe(false);
  });
});
