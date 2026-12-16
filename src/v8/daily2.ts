/**
 * Daily rules v2 (founder, locked 13 Dec 2026 · live Mon 14 Dec 00:00 Bangkok). Server: m400 (kr8_race_v2, kr8_daily2_settle,
 * kr8_best_post_*), switch kr8_rings_config.daily_rules_v2. The server decides every seat and prize; this file only shapes the answer
 * for the board (12 seat rows + my row + the one rival alert). seatRows/assignSeats mirror the SQL kr8_d2_seats for tests and the demo.
 */
export interface D2Member { id: string; name: string | null; photo: string | null }
export interface D2Row { seat: number | null; rank: number | null; rings: number; thb: number; half: boolean; full: boolean; me?: boolean; member?: D2Member }
export interface D2Best { kind: 'answer' | 'question' | 'soi' | 'reason'; votes?: number; body: string | null; member: D2Member | null }
export interface RaceV2 {
  on: true; v: 2; day: string; final: boolean; closes_at: string; racing: number; seats: number; full_seats: number; prizes: number[];
  friend_rings: number; rows: D2Row[]; me: D2Row | null; cashout_min?: number; close_hour?: number;
  best: { rings: number; today: D2Best[]; yesterday: (D2Best & { rings?: number }) | null };
}

export const D2_PRIZES = [150, 80, 50, 28, 22, 16, 13, 11, 9, 7, 5, 4, 3, 2];

/** the SQL rule (kr8_d2_seats): race order in; seats 1..fullSeats to the first members WITH a full icon, the rest (in order) fill
 *  fullSeats+1..seats; unfilled top seats stay free; members past the last seat get null */
export function assignSeats<T extends { full: boolean }>(ordered: T[], seats = 14, fullSeats = 5, prizes = D2_PRIZES): (T & { seat: number | null; thb: number })[] {
  let top = 0; let rest = 0;
  return ordered.map((r) => {
    let seat: number | null = null;
    if (r.full && top < fullSeats) seat = ++top;
    else if (fullSeats + rest < seats) seat = fullSeats + ++rest;
    return { ...r, seat, thb: seat ? Math.max(prizes[seat - 1] || 0, 0) : 0 };
  });
}

export type SeatSlot = { seat: number; thb: number; needFull: boolean; row: D2Row | null };
/** the board's 12 seat lines in order (free seats included) */
export function seatSlots(d: Pick<RaceV2, 'rows' | 'seats' | 'full_seats' | 'prizes'>): SeatSlot[] {
  const out: SeatSlot[] = [];
  for (let s = 1; s <= d.seats; s++) out.push({ seat: s, thb: d.prizes[s - 1] || 0, needFull: s <= d.full_seats, row: d.rows.find((r) => r.seat === s) || null });
  return out;
}

/** 13 Dec audit: a run of free seats in one block (1–5, or 6–12) collapses into ONE compact line, so real racers reach the first screen */
export type SeatItem = { kind: 'row'; slot: SeatSlot } | { kind: 'free'; from: number; to: number; thb: number[]; top: boolean };
export function seatItems(slots: SeatSlot[]): SeatItem[] {
  const out: SeatItem[] = [];
  for (const s of slots) {
    const last = out[out.length - 1];
    if (s.row) { out.push({ kind: 'row', slot: s }); continue; }
    if (last && last.kind === 'free' && last.top === s.needFull && last.to === s.seat - 1) { last.to = s.seat; last.thb.push(s.thb); continue; }
    out.push({ kind: 'free', from: s.seat, to: s.seat, thb: [s.thb], top: s.needFull });
  }
  return out;
}

export type D2Alert =
  | { kind: 'level'; name: string; id: string }            // "M.n is level with you. 1 Ring to pass."
  | { kind: 'pass'; name: string; id: string; gap: number } // "M.n is 3 Rings ahead. 4 Rings to pass."
  | { kind: 'full'; seat: number }                          // more Rings than the seat above, held back by the friend icon
  | { kind: 'seat'; gap: number; thb: number }              // not seated yet: N Rings to take the last seat / a free seat
  | { kind: 'top' };                                        // seat 1: hold it
/** ONE alert row: the member just above me on the board (seated rows by seat, then the rest by race order) */
export function alertFor(d: Pick<RaceV2, 'rows' | 'seats' | 'full_seats' | 'prizes' | 'me'>, minRings = 1): D2Alert | null {
  const me = d.me; if (!me) return null;
  const list = [...d.rows].sort((a, b) => (a.seat ?? 999) - (b.seat ?? 999) || (a.rank ?? 999) - (b.rank ?? 999));
  const i = list.findIndex((r) => r.me);
  if (i < 0 || me.seat == null) {
    // not seated: is there a free seat I can take (6..12 are open to everyone)?
    const taken = new Set(list.filter((r) => r.seat != null).map((r) => r.seat));
    let free = 0; for (let s = d.full_seats + 1; s <= d.seats; s++) if (!taken.has(s)) { free = s; break; }
    if (free) return { kind: 'seat', gap: Math.max(1, minRings - (me.rings || 0)), thb: d.prizes[free - 1] || 0 };
    const last = list.filter((r) => r.seat != null && r.seat > d.full_seats).sort((a, b) => (b.seat || 0) - (a.seat || 0))[0];
    if (!last) return null;
    return { kind: 'seat', gap: Math.max(1, last.rings - (me.rings || 0) + 1), thb: d.prizes[(last.seat || 1) - 1] || 0 };
  }
  if (i === 0) return me.seat === 1 ? { kind: 'top' } : null;
  const above = list[i - 1];
  if (above.rings < me.rings) return !me.full && me.seat > d.full_seats ? { kind: 'full', seat: d.full_seats } : null;
  const name = above.member?.name || '·'; const id = above.member?.id || '';
  if (above.rings === me.rings) return { kind: 'level', name, id };
  return { kind: 'pass', name, id, gap: above.rings - me.rings + 1 };
}

/** 50% member votes (share of the day's top vote count) + 50% the Kaew & Mango pick — mirrors kr8_best_post_cands */
export function bestScore(votes: number, maxVotes: number, picked: boolean): number {
  return Math.round((0.5 * (maxVotes > 0 ? votes / maxVotes : 0) + (picked ? 0.5 : 0)) * 1e4) / 1e4;
}
export function bestWinner<T extends { votes: number; picked: boolean; at: string }>(c: T[], minVotes = 1): T | null {
  const mx = Math.max(0, ...c.map((x) => x.votes));
  const s = c.map((x) => ({ x, s: bestScore(x.votes, mx, x.picked) })).filter((y) => y.s > 0 && (y.x.picked || y.x.votes >= minVotes));
  s.sort((a, b) => b.s - a.s || b.x.votes - a.x.votes || (a.x.at < b.x.at ? -1 : 1));
  return s[0]?.x ?? null;
}

/** hours and minutes left until the race closes (20:00 Bangkok since 13 Dec; shown as "8h 34m left", never like a clock time) */
export function toMidnight(closesAt: number, now: number): { h: number; m: number } {
  const m = Math.max(0, Math.floor((closesAt - now) / 60000));
  return { h: Math.floor(m / 60), m: m % 60 };
}
/** the close hour of a race: the server's close_hour, else the Bangkok hour of closes_at (0 = midnight), else 20 */
export function closeHourOf(d: { close_hour?: number; closes_at?: string } | null | undefined): number {
  if (d && typeof d.close_hour === 'number' && d.close_hour >= 1 && d.close_hour <= 24) return d.close_hour % 24;
  const t = Date.parse(d?.closes_at || ''); if (!t) return 20;
  return new Date(t + 1000 + 7 * 3600e3).getUTCHours();
}
/** slim progress track: share of the leader's Rings (5% floor so a 1-Ring row still shows) */
export const trackPct = (rings: number, top: number) => (rings <= 0 || top <= 0 ? 0 : Math.max(5, Math.min(100, Math.round((rings / top) * 100))));

/** the switch as last seen on this phone, so Monday's board never flashes the old one */
const KEY = 'kr8_d2_on';
export const d2Peek = (): boolean => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
/** 15 Dec (Thai tester): this phone has never heard the server's answer (a first visit, e.g. a friend's invite link) */
export const d2Unknown = (): boolean => { try { return localStorage.getItem(KEY) === null; } catch { return true; } };
export const d2Save = (on: boolean) => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private */ } };
