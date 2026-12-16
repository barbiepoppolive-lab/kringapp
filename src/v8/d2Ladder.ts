/**
 * 15 Dec (Thai tester): the wallet shows the DAILY race ladder (14 paid seats) instead of the old weekly table once daily rules v2 is on.
 * Amounts come from the live config (kr8_rings_config.daily2_thb_1..N, N = daily2_seats, read through kr8_rings_rules); the locked
 * 13 Dec ladder is only the fallback while the server has not answered. Nothing here decides a prize: the server does (kr8_daily2_settle).
 */
import { useEffect, useState } from 'react';
import { kxRules } from './v5Kx';
import { D2_PRIZES } from './daily2';

/** the daily ladder from a kr8_rings_rules answer; the locked ladder when the answer is missing or broken */
export function dailyLadderOf(r: Record<string, unknown> | null | undefined): number[] {
  const seats = Math.round(Number(r?.daily2_seats));
  if (!r || !(seats >= 1 && seats <= 30)) return D2_PRIZES.slice();
  const out: number[] = [];
  for (let i = 1; i <= seats; i++) {
    const v = Number(r[`daily2_thb_${i}`]);
    if (!Number.isFinite(v) || v < 0) return D2_PRIZES.slice();
    out.push(v);
  }
  return out.filter((x) => x > 0);
}
/** how many of the top seats need a full friend icon (daily2_full_seats, locked 5) */
export const fullSeatsOf = (r: Record<string, unknown> | null | undefined): number => { const n = Math.round(Number(r?.daily2_full_seats)); return n >= 0 && n <= 30 ? n : 5; };

/** the live daily ladder + top-seat count; null while `on` is false */
export function useDailyLadder(on: boolean): { ladder: number[]; full: number } | null {
  const [v, setV] = useState<{ ladder: number[]; full: number }>({ ladder: D2_PRIZES.slice(), full: 5 });
  useEffect(() => {
    if (!on) return undefined;
    let off = false;
    void kxRules().then((r) => { if (!off) setV({ ladder: dailyLadderOf(r), full: fullSeatsOf(r) }); }).catch(() => undefined);
    return () => { off = true; };
  }, [on]);
  return on ? v : null;
}
