/** Daily rules v2 (founder, locked 13 Dec): seats with the full-friend-icon rule, the one rival alert, best post 50/50 score,
 *  the board and How to win in Thai-only / English-only, Go buttons open the real tasks. */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { alertFor, assignSeats, closeHourOf, bestScore, bestWinner, D2_PRIZES, seatItems, seatSlots, toMidnight, trackPct, type D2Row, type RaceV2 } from './daily2';
import { d2CloseAt, d2Map, d2PrizeLine, d2w } from './d2Switch';
import { closeWord, D2_EN, D2_TH, d2Tx } from './daily2Strings';
import { DailyRace, firstWords, HowToWin } from './V8DailyRace';

const ord = (full: boolean[]) => full.map((f, i) => ({ id: `m${i + 1}`, full: f }));
const seatOf = (r: { id: string; seat: number | null }[]) => Object.fromEntries(r.map((x) => [x.id, x.seat]));

describe('assignSeats (mirror of SQL kr8_d2_seats)', () => {
  it('prize ladder is 14 progressive seats ฿150/80/50/28/22/16/13/11/9/7/5/4/3/2 = ฿400 a day', () => {
    expect(D2_PRIZES).toEqual([150, 80, 50, 28, 22, 16, 13, 11, 9, 7, 5, 4, 3, 2]);
    expect(D2_PRIZES.every((v, i) => i === 0 || v < D2_PRIZES[i - 1])).toBe(true);
    expect(D2_PRIZES.reduce((a, b) => a + b, 0)).toBe(400);
  });
  it('everyone with a full icon: plain race order', () => {
    const s = assignSeats(ord(Array(14).fill(true)));
    expect(s.map((x) => x.seat)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(s.map((x) => x.thb)).toEqual(D2_PRIZES);
  });
  it('a top-5 seat passes down to the next member WITH a full icon; the leader without one takes #6', () => {
    const s = seatOf(assignSeats(ord([false, true, false, true, false, false, false])));
    expect(s).toEqual({ m2: 1, m4: 2, m1: 6, m3: 7, m5: 8, m6: 9, m7: 10 });
  });
  it('no full icons at all: #1–#5 stay free, #6–#14 go in race order, the 10th member gets no seat', () => {
    const s = assignSeats(ord(Array(13).fill(false)));
    expect(s.map((x) => x.seat)).toEqual([6, 7, 8, 9, 10, 11, 12, 13, 14, null, null, null, null]);
    expect(s.filter((x) => x.seat).reduce((a, x) => a + x.thb, 0)).toBe(70);
  });
  it('a full-icon member far down the list still climbs into the top 5', () => {
    const s = seatOf(assignSeats(ord([...Array(10).fill(false), true])));
    expect(s.m11).toBe(1);
    expect(s.m10).toBe(null);   // seats 6..14 filled by m1..m9
  });
  it('more than five full icons: the 6th one competes for #6–#12 like everyone else', () => {
    const s = seatOf(assignSeats(ord([true, true, true, true, true, true, false])));
    expect(s).toMatchObject({ m1: 1, m5: 5, m6: 6, m7: 7 });
  });
});

const row = (seat: number | null, rings: number, o: Partial<D2Row> = {}): D2Row => ({ seat, rank: seat, rings, thb: seat ? D2_PRIZES[seat - 1] : 0, half: false, full: false,
  member: { id: `u${seat}`, name: `N${seat}`, photo: null }, ...o });
const race = (rows: D2Row[], me: D2Row | null): RaceV2 => ({ on: true, v: 2, day: '2026-12-14', final: false, closes_at: '2026-12-14T13:00:00Z', close_hour: 20, racing: rows.length, seats: 14, full_seats: 5,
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
    expect(alertFor(d)).toEqual({ kind: 'seat', gap: 1, thb: 13 });
  });
  it('not seated, all 14 taken → Rings to beat seat #14', () => {
    const rows = [1, 2, 3, 4, 5].map((s) => row(s, 20, { full: true })).concat([6, 7, 8, 9, 10, 11, 12, 13, 14].map((s) => row(s, 10)));
    const me = { ...row(null, 4, { me: true }), rank: 15 }; const d = race([...rows, me], me);
    expect(alertFor(d)).toEqual({ kind: 'seat', gap: 7, thb: 2 });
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
  it('14 seat slots, 1–5 need the full icon, free seats null', () => {
    const s = seatSlots(race([row(1, 9, { full: true }), row(6, 3)], null));
    expect(s).toHaveLength(14);
    expect(s.filter((x) => x.needFull)).toHaveLength(5);
    expect(s.filter((x) => x.row).map((x) => x.seat)).toEqual([1, 6]);
  });
  it('countdown and track', () => {
    expect(toMidnight(Date.UTC(2026, 11, 14, 17), Date.UTC(2026, 11, 14, 5, 42))).toEqual({ h: 11, m: 18 });
    expect(d2Tx('en')('left', 8, 34)).toBe('8h 34m left'); expect(d2Tx('th')('left', 8, 34)).toBe('เหลือ 8 ชม. 34 นาที');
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
    expect(container.querySelectorAll('.d2-b:not(.d2-e)').length).toBe(3);   // real racers
    expect(container.querySelectorAll('.d2-e').length).toBe(11);   // every empty seat is its own line (founder 14 Dec): #2–#5 and #8–#14
    expect(container.querySelector('[data-free="2"]')?.textContent).toContain('Free · bring a friend');
    expect(container.querySelector('[data-free="2"]')?.textContent).toContain('฿80');
    expect(container.querySelector('[data-free="5"]')?.textContent).toContain('฿22');
    expect(container.querySelector('[data-free="14"]')?.textContent).toContain('Free · earn Rings');
    expect(container.querySelector('[data-free="14"]')?.textContent).toContain('฿2');
    expect(container.querySelectorAll('.d2-e .d2-go')).toHaveLength(2);   // one button per empty block
    expect(container.querySelectorAll('.d2-e .d2-trk')).toHaveLength(0);   // no empty bars
    expect(container.querySelector('#d2Clock')?.textContent).toMatch(/^\d+h \d+m left$|^—$/);
    expect(container.querySelector('#d2BestRow')?.textContent).toContain('Best post today');
    expect(container.querySelector('.d2-b.t1')).toBeTruthy();
    expect(container.querySelector('#d2Top5')?.textContent).toContain('Top 5 need a full');
    expect(container.querySelector('#d2Line')?.textContent).toBe('Everyone above this line wins at 8 pm');
    expect(container.querySelector('#d2Alert')?.textContent).toContain('M.n is level with you.');
    expect(container.querySelector('[data-seat="1"] [data-fi="full"]')).toBeTruthy();
    expect(container.querySelector('[data-seat="6"] .d2-fi')).toBeNull();   // no new friend = no icon
    expect(container.querySelector('.d2-b.me')?.textContent).toContain('You · Nut');
    expect(container.textContent).not.toMatch(/[\u0E01-\u0E3A\u0E40-\u0E5B]/);   // Thai letters (฿ U+0E3F is fine)
  });
  it('Thai: Thai only', () => {
    const { container } = render(<DailyRace lang="th" myId="me" myName="นัท" data={data} onBack={() => undefined} onPerson={() => undefined} />);
    expect(screen.getByText('แข่งวันนี้')).toBeTruthy();
    expect(container.querySelector('#d2Line')?.textContent).toBe('ทุกคนเหนือเส้นนี้ได้รางวัลตอน 2 ทุ่ม');
    const text = (container.textContent || '').replace(/Jasmines|M\.n|N\d+/g, '');
    expect(text).not.toMatch(/[A-Za-z]{3,}/);
  });
  it('How to win: seats strip, every Go opens its real task', () => {
    const act = vi.fn();
    render(<HowToWin lang="en" data={data} onClose={() => undefined} onBest={() => undefined} act={act} />);
    const sheet = document.getElementById('d2How')!;
    expect(sheet.querySelectorAll('.d2-seat')).toHaveLength(14);   // every seat shows its own prize, two rows of 7
    expect(sheet.textContent).toContain('#14฿2');
    for (const k of ['daily', 'post', 'ask', 'tot', 'friend']) fireEvent.click(sheet.querySelector(`[data-go="${k === 'friend' ? 'invite' : k}"]`)!);
    expect(act.mock.calls.map((c) => c[0])).toEqual(['tasks', 'reel', 'ask', 'vote', 'invite']);
    expect(sheet.textContent).toContain('Most Rings by 8 pm wins. New race every day.');
    expect(sheet.textContent).toContain('Wins land in your Kring wallet. Cash out from ฿100, paid every Sunday.');
    expect(sheet.textContent).toContain('Your best Ask BKK answer, Soi post or This or That reason. Members vote, Kaew & Mango pick. +10 Rings.');
  });
});

describe('13 Dec audit polish', () => {
  it('free seats collapse per block; a real row splits a run', () => {
    const it = seatItems(seatSlots(race([row(1, 9, { full: true }), row(3, 5, { full: true }), row(6, 3)], null)));
    expect(it.map((x) => (x.kind === 'row' ? x.slot.seat : `${x.from}-${x.to}`))).toEqual([1, '2-2', 3, '4-5', 6, '7-14']);
    const f = it.find((x) => x.kind === 'free' && x.from === 4); expect(f).toMatchObject({ top: true, thb: [28, 22] });
  });
  it('half and full friend icons are both drawn and different; no friend = no icon', () => {
    const d = race([row(1, 9, { full: true }), row(6, 4, { half: true }), row(7, 2)], null);
    const { container } = render(<DailyRace lang="en" myId={null} myName="" data={d} onBack={() => undefined} onPerson={() => undefined} />);
    expect(container.querySelector('[data-seat="1"] [data-fi="full"]')).toBeTruthy();
    expect(container.querySelector('[data-seat="6"] [data-fi="half"]')).toBeTruthy();
    expect(container.querySelector('[data-seat="7"] .d2-fi')).toBeNull();
  });
  it('best post row shows the leading post', () => {
    const d = { ...race([row(1, 9, { full: true })], null), best: { rings: 10, yesterday: null, today: [{ kind: 'soi' as const, votes: 3, body: 'Found this tiny rooftop bar in Ari, no sign on the door at all', member: { id: 'z', name: 'Happy', photo: null } }] } };
    const { container } = render(<DailyRace lang="en" myId={null} myName="" data={d} onBack={() => undefined} onPerson={() => undefined} />);
    expect(container.querySelector('#d2BestRow')?.textContent).toContain('Happy: Found this tiny rooftop bar in Ari,');
    expect(firstWords('เจอรูฟท็อปบาร์ลับในอารีย์หน้าร้านไม่มีป้ายเลยจริงๆนะ').endsWith('…')).toBe(true);
  });
  it('weekly prize lines switch to the daily wording only while the switch is on', () => {
    expect(d2w('Join free · win up to ฿1,200 a week + ฿60 a day', false)).toBe('Join free · win up to ฿1,200 a week + ฿60 a day');
    expect(d2w('Join free · win up to ฿1,200 a week + ฿60 a day', true)).toBe('Join free · win up to ฿150 every day');
    expect(d2w('สมัครฟรี · รับสูงสุด ฿1,200/สัปดาห์ + ฿60/วัน', true)).toBe('สมัครฟรี · รับสูงสุด ฿150 ทุกวัน');
    expect(d2Map({ a: 'Win up to ฿1,200 a week + ฿60 a day · free', f: (n: number) => n }, true).a).toBe('Win up to ฿150 every day · free');
    expect(d2PrizeLine('th')).not.toMatch(/ลุ้น/);
  });
});

describe('20:00 Bangkok close (founder 13 Dec)', () => {
  it('close hour from the server, else from closes_at; words in English / Thai', () => {
    expect(closeHourOf({ close_hour: 20 })).toBe(20);
    expect(closeHourOf({ closes_at: '2026-12-14T13:00:00Z' })).toBe(20);
    expect(closeHourOf({ closes_at: '2026-12-14T16:59:59Z' })).toBe(0);   // the old midnight close (close hour 24)
    expect(closeHourOf(null)).toBe(20);
    expect(closeWord(20, 'en')).toBe('8 pm'); expect(closeWord(20, 'th')).toBe('2 ทุ่ม');
    expect(closeWord(24, 'en')).toBe('midnight'); expect(closeWord(0, 'th')).toBe('เที่ยงคืน');
    expect(d2Tx('th')('hwSub', closeWord(20, 'th'))).toBe('ใครได้ริงมากสุดก่อน 2 ทุ่ม ชนะ เริ่มใหม่ทุกวัน');
  });
  it('countdown runs to 8 pm; after 8 pm it runs to tomorrow 8 pm (Rings then count in the next race)', () => {
    const at = (iso: string) => Date.parse(iso);
    expect(new Date(d2CloseAt(at('2026-12-14T05:00:00Z'), 20)).toISOString()).toBe('2026-12-14T13:00:00.000Z');   // 12:00 BKK → 20:00 today
    expect(new Date(d2CloseAt(at('2026-12-14T14:30:00Z'), 20)).toISOString()).toBe('2026-12-15T13:00:00.000Z');   // 21:30 BKK → 20:00 tomorrow
    expect(new Date(d2CloseAt(at('2026-12-14T17:30:00Z'), 20)).toISOString()).toBe('2026-12-15T13:00:00.000Z');   // 00:30 BKK → 20:00 the same day
    expect(toMidnight(at('2026-12-14T13:00:00Z'), at('2026-12-14T10:50:00Z'))).toEqual({ h: 2, m: 10 });   // "2h 10m left"
  });
});

describe('past days (founder 14 Dec): Today / Yesterday / calendar', () => {
  const data = race([row(1, 10, { half: true, full: true, member: { id: 'a', name: 'Jasmines', photo: null } }), row(7, 2, { me: true })], row(7, 2, { me: true }));
  it('Yesterday asks for the day before; the calendar keeps to the last 7 days', () => {
    const onDay = vi.fn();
    const { container } = render(<DailyRace lang="en" myId="me" myName="Nut" data={data} today="2026-12-15" day={null} onDay={onDay} onBack={() => undefined} onPerson={() => undefined} />);
    expect(container.querySelector('#d2DayBtn')?.textContent).toContain('Today');
    expect(container.querySelector('.d2-dmenu')).toBeNull();   // collapsed by default (founder 14 Dec)
    fireEvent.click(container.querySelector('#d2DayBtn')!);
    expect(container.querySelector('.d2-dy.on')?.textContent).toBe('Today');
    fireEvent.click(screen.getByText('Yesterday'));
    expect(container.querySelector('.d2-dmenu')).toBeNull();   // closes after picking
    expect(onDay).toHaveBeenCalledWith('2026-12-14');
    fireEvent.click(container.querySelector('#d2DayBtn')!);
    const inp = container.querySelector('#d2DayIn') as HTMLInputElement;
    expect(inp.min).toBe('2026-12-08'); expect(inp.max).toBe('2026-12-15');
    fireEvent.change(inp, { target: { value: '2026-12-10' } });
    expect(onDay).toHaveBeenLastCalledWith('2026-12-10');
  });
  it('a past day shows its own title, no live alert, and one language only (Thai)', () => {
    const { container } = render(<DailyRace lang="th" myId="me" myName="นัท" data={{ ...data, day: '2026-12-14', final: true }} today="2026-12-15" day="2026-12-14" onDay={() => undefined} onBack={() => undefined} onPerson={() => undefined} />);
    expect(container.querySelector('h1')?.textContent).toContain('แข่งเมื่อวาน'); expect(container.querySelector('.d2-eg')).toBeNull(); expect(container.querySelector('#d2Top5')).toBeNull();
    expect(container.querySelector('#d2Alert')).toBeNull();
    expect(container.querySelector('#d2DayBtn')?.textContent).toContain('เมื่อวาน');
    fireEvent.click(container.querySelector('#d2DayBtn')!);
    expect(container.querySelector('#d2Days')?.textContent).not.toMatch(/Today|Yesterday|Pick/);
  });
  it('a day with no race says so', () => {
    render(<DailyRace lang="en" myId="me" myName="Nut" data={null} none today="2026-12-15" day="2026-12-09" onDay={() => undefined} onBack={() => undefined} onPerson={() => undefined} />);
    expect(screen.getByText('No race results for this day.')).toBeTruthy();
    expect(screen.queryByText('Loading…')).toBeNull();
  });
  it('a past day with nobody racing: no "be the first", no seats, no countdown (phone test 14 Dec)', () => {
    const empty = { ...race([], null), day: '2026-12-12', final: false };
    const { container } = render(<DailyRace lang="en" myId="me" myName="Nut" data={empty} today="2026-12-15" day="2026-12-12" onDay={() => undefined} onBack={() => undefined} onPerson={() => undefined} />);
    expect(screen.getByText('No race results for this day.')).toBeTruthy();
    expect(screen.queryByText('No Rings yet today. Be the first.')).toBeNull();
    expect(container.querySelectorAll('.d2-e').length).toBe(0);
    expect(container.querySelector('#d2Clock')).toBeNull();
  });
});
