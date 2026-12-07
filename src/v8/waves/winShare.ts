/** Wave 1 "Send to LINE" after a win (8 Dec 2026): pure bits. The strip itself is WinShare.tsx. */
export type WinKind = 'ring' | 'prize' | 'board' | 'liked';
export interface WinEvent { kind: WinKind; n?: number }
export const WIN_EVENT = 'kr8-win';
export const WIN_MAX_PER_DAY = 3;
export const WIN_GAP_MS = 10 * 60_000;

/** Anything in the app can announce a win; the host decides whether to show it. Never throws. */
export function winEmit(e: WinEvent): void { try { window.dispatchEvent(new CustomEvent<WinEvent>(WIN_EVENT, { detail: e })); } catch { /* old browser */ } }

const KEY = 'kr8_wf_win';
export interface WinMemo { day: string; n: number; last: number }
const bkkDay = (t: number) => new Date(t + 7 * 3600_000).toISOString().slice(0, 10);
export function winRead(): WinMemo | null { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v.n === 'number' ? v : null; } catch { return null; } }
export function winWrite(m: WinMemo): void { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* private mode */ } }
/** Pure: show at most 3 strips a day and not within 10 minutes of the last one. */
export function winDue(m: WinMemo | null, now: number): boolean {
  if (!m) return true;
  if (now - m.last < WIN_GAP_MS) return false;
  return m.day !== bkkDay(now) || m.n < WIN_MAX_PER_DAY;
}
export function winNext(m: WinMemo | null, now: number): WinMemo {
  const day = bkkDay(now);
  return { day, n: m && m.day === day ? m.n + 1 : 1, last: now };
}
/** Pure: rings went up inside this session (never on the first read after the app opened). */
export function ringsGained(prev: number | null | undefined, cur: number | null | undefined): number {
  if (typeof prev !== 'number' || typeof cur !== 'number') return 0;
  return cur > prev && cur - prev <= 200 ? cur - prev : 0;
}
/** Pure: the board place got better (a smaller number) inside this session. */
export function rankImproved(prev: number | null | undefined, cur: number | null | undefined): boolean {
  return typeof prev === 'number' && typeof cur === 'number' && prev > 0 && cur > 0 && cur < prev;
}
