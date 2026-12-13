/** Daily rules v2 (founder, locked 13 Dec): seats with the full-friend-icon rule, the one rival alert, best post 50/50 score,
 *  the board and How to win in Thai-only / English-only, Go buttons open the real tasks. */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { alertFor, assignSeats, bestScore, bestWinner, D2_PRIZES, seatSlots, toMidnight, trackPct, type D2Row, type RaceV2 } from './daily2';
import { D2_EN, D2_TH, d2Tx } from './daily2Strings';
import { DailyRace, HowToWin } from './V8DailyRace';

const ord = (full: boolean[]) => full.map((f, i) => ({ id: `m${i + 1}`, full: f }));
const seatOf = (r: { id: string; seat: number | null }[]) => Object.fromEntries(r.map((x) => [x.id, x.seat]));

describe('assignSeats (mirror of SQL kr8_d2_seats)', () => {
  it('prize ladder is ฿150/80/50/30/20 + 7 × ฿10 = ฿400 a day', () => {
    expect(D2_PRIZES).toHaveLength(12);
    expect(D2_PRIZES.reduce((a, b) => a + b, 0)).toBe(400);
  });
  it('everyone with a full icon: plain race order', () => {
    const s = assignSeats(ord(Array(12).fill(true)));
    expect(s.map((x) => x.seat)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(s.map((x) => x.thb)).toEqual(D2_PRIZES);
  });
  it('a top-5 seat passes down to the next member WITH a full icon; the leader without one takes #6', () => {
    const s = seatOf(assignSeats(ord([false, true, false, true, false, false, false])));
    expect(s).toEqual({ m2: 1, m4: 2, m1: 6, m3: 7, m5: 8, m6: 9, m7: 10 });
  });
  it('no full icons at all: #1–#5 stay free, #6–#12 go in race order, the 13th member gets no seat', () => {
    const s = assignSeats(ord(Array(13).fill(false)));
    expect(s.map((x) => x.seat)).toEqual([6, 7, 8, 9, 10, 11, 12, null, null, null, null, null, null]);
    expect(s.filter((x) => x.seat).reduce((a, x) => a + x.thb, 0)).toBe(70);
  });
  it('a full-icon member far down the list still climbs into the top 5', () => {
    const s = seatOf(assignSeats(ord([...Array(10).fill(false), true])));
    expect(s.m11).toBe(1);
    expect(s.m8).toBe(null);   // seats 6..12 filled by m1..m7
  });
  it('more than five full icons: the 6th one competes for #6–#12 like everyone else', () => {
    const s = seatOf(assignSeats(ord([true, true, true, true, true, true, false])));
    expect(s).toMatchObject({ m1: 1, m5: 5, m6: 6, m7: 7 });
  });
});

const row = (seat: number | null, rings: number, o: Partial<D2Row> = {}): D2Row => ({ seat, rank: seat, rings, thb: seat ? D2_PRIZES[seat - 1] : 0, half: false, full: false,
  member: { id: `u${seat}`, name: `N${seat}`, photo: null }, ...o });
const race = (rows: D2Row[], me: D2Row | null): RaceV2 => ({ on: true, v: 2, day: '2026-12-14', final: false, closes_at: '2026-12-14T16:59:59Z', racing: rows.length, seats: 12, full_seats: 5,
  prizes: D2_PRIZES, friend_rings: 12, rows, me, best: { rings: 10, today: [], yesterday: null } });

describe('alertFor: one rival line', () => {
  it('level with the member just above', () => {
    const me = row(7, 2, { me: true }); const d = race([row(6, 2, { member: { id: 'x', name: 'M.n', photo: null } }), me], me);
    expect(alertFor(d)).toEqual({ kind: 'level', name: 'M.n', id: 'x' });
  });
  it('behind: gap + 1 Rings to pass', () => {
    const me = row(7, 2, { me: true }); const d = race([row(6, 5), me], me);
    expect(alertFor(d)).toMatchObject({ kind: 'pass', gap: 4 });
  });
  it('more Rings than #5 but no full icon → bring a friend', () => {
    const me = row(6, 9, { me: true }); const d = race([row(1, 3, { full: true }), me], me);
    expect(alertFor(d)).toEqual({ kind: 'full', seat: 5 });
  });
  it('not seated with a free seat left → take it', () => {
    const me: D2Row = { seat: null, rank: null, rings: 0, thb: 0, half: false, full: false }; const d = race([row(6, 3)], me);
    expect(alertFor(d)).toEqual({ kind: 'seat', gap: 1, thb: 10 });
  });
  it('not seated, all 12 taken → Rings to beat seat #12', () => {
    const rows = [1, 2, 3, 4, 5].map((s) => row(s, 20, { full: true })).concat([6, 7, 8, 9, 10, 11, 12].map((s) => row(s, 10)));
    const me = { ...row(null, 4, { me: true }), rank: 13 }; const d = race([...rows, me], me);
    expect(alertFor(d)).toEqual({ kind: 'seat', gap: 7, thb: 10 });
  });
  it('#1 holds it', () => {
    const me = row(1, 9, { me: true, full: true }); expect(alertFor(race([me], me))).toEqual({ kind: 'top' });
  });
});

describe('best post: 50% member votes + 50% Kaew & Mango pick', () => {
  it('score', () => {
    expect(bestScore(3, 3, false)).toBe(0.5);
    expect(bestScore(1, 3, true)).toBe(0.6667);
    expect(bestScore(0, 0, true)).toBe(0.5);
  });
  it('the pick wins when it has at least one vote; the vote leader wins a 0-vote pick tie; nobody wins without votes or a pick', () => {
    const c = (votes: number, picked: boolean, at: string) => ({ votes, picked, at });
    expect(bestWinner([c(5, false, '1'), c(1, true, '2')])).toEqual(c(1, true, '2'));
    expect(bestWinner([c(5, false, '1'), c(0, true, '2')])).toEqual(c(5, false, '1'));
    expect(bestWinner([c(0, false, '1')])).toBe(null);
    expect(bestWinner([c(0, true, '1')])).toEqual(c(0, true, '1'));
    expect(bestWinner([c(2, false, '2'), c(2, false, '1')])).toEqual(c(2, false, '1'));
  });
});

describe('board helpers', () => {
  it('12 seat slots, 1–5 need the full icon, free seats null', () => {
    const s = seatSlots(race([row(1, 9, { full: true }), row(6, 3)], null));
    expect(s).toHaveLength(12);
    expect(s.filter((x) => x.needFull)).toHaveLength(5);
    expect(s.filter((x) => x.row).map((x) => x.seat)).toEqual([1, 6]);
  });
  it('countdown and track', () => {
    expect(toMidnight(Date.UTC(2026, 11, 14, 17), Date.UTC(2026, 11, 14, 5, 42))).toBe('11:18');
    expect(trackPct(1, 40)).toBe(5); expect(trackPct(0, 40)).toBe(0); expect(trackPct(40, 40)).toBe(100);
  });
});

describe('strings: one language at a time', () => {
  it('every English line has a Thai line, and the Thai lines are Thai', () => {
    expect(Object.keys(D2_TH).sort()).toEqual(Object.keys(D2_EN).sort());
    const allowed = /^(?:This or That|Ask BKK|Kring|BKK|Daily|Reel)$/;
    for (const [k, v] of Object.entries(D2_TH)) {
      const latin = (v.replace(/\{icon\}/g, '').match(/[A-Za-z][A-Za-z ]*[A-Za-z]|[A-Za-z]/g) || []).map((w) => w.trim()).filter((w) => !allowed.test(w));
      expect([k, latin]).toEqual([k, []]);
    }
  });
  it('fills numbers', () => { expect(d2Tx('en')('aPassV', 4)).toBe('4 Rings to pass.'); expect(d2Tx('th')('aSeatV', 3)).toBe('อีก 3 ริงก็ได้ที่นั่ง'); });
});

describe('DailyRace + How to win', () => {
  const data = race([row(1, 10, { half: true, full: true, member: { id: 'a', name: 'Jasmines', photo: null } }), row(6, 2, { member: { id: 'b', name: 'M.n', photo: null } }), row(7, 2, { me: true })], row(7, 2, { me: true }));
  it('English: header, seats, free seats, the top-5 line, the prize line and the rival alert', () => {
    const { container } = render(<DailyRace lang="en" myId="me" myName="Nut" data={data} onBack={() => undefined} onPerson={() => undefined} />);
    expect(screen.getByText('Today’s race')).toBeTruthy();
    expect(container.querySelectorAll('.d2-b').length).toBe(12);
    expect(container.querySelectorAll('.d2-b.e').length).toBe(9);
    expect(container.querySelector('#d2Top5')?.textContent).toContain('Top 5 need a full');
    expect(container.querySelector('#d2Line')?.textContent).toBe('Everyone above this line wins at midnight');
    expect(container.querySelector('#d2Alert')?.textContent).toContain('M.n is level with you.');
    expect(container.querySelector('[data-seat="1"] [data-fi="full"]')).toBeTruthy();
    expect(container.querySelector('[data-seat="6"] .d2-fi')).toBeNull();   // the icon is on seats 1–5 only
    expect(container.querySelector('.d2-b.me')?.textContent).toContain('You · Nut');
    expect(container.textContent).not.toMatch(/[\u0E01-\u0E3A\u0E40-\u0E5B]/);   // Thai letters (฿ U+0E3F is fine)
  });
  it('Thai: Thai only', () => {
    const { container } = render(<DailyRace lang="th" myId="me" myName="นัท" data={data} onBack={() => undefined} onPerson={() => undefined} />);
    expect(screen.getByText('แข่งวันนี้')).toBeTruthy();
    expect(container.querySelector('#d2Line')?.textContent).toBe('ทุกคนเหนือเส้นนี้ได้รางวัลตอนเที่ยงคืน');
    const text = (container.textContent || '').replace(/Jasmines|M\.n|N\d+/g, '');
    expect(text).not.toMatch(/[A-Za-z]{3,}/);
  });
  it('How to win: seats strip, every Go opens its real task', () => {
    const act = vi.fn();
    render(<HowToWin lang="en" data={data} onClose={() => undefined} onBest={() => undefined} act={act} />);
    const sheet = document.getElementById('d2How')!;
    expect(sheet.querySelectorAll('.d2-seat')).toHaveLength(6);
    expect(sheet.textContent).toContain('#6–12');
    for (const k of ['daily', 'post', 'ask', 'tot', 'friend']) fireEvent.click(sheet.querySelector(`[data-go="${k === 'friend' ? 'invite' : k}"]`)!);
    expect(act.mock.calls.map((c) => c[0])).toEqual(['tasks', 'reel', 'ask', 'vote', 'invite']);
    expect(sheet.textContent).toContain('Wins land in your Kring wallet. Paid every Sunday.');
  });
});
