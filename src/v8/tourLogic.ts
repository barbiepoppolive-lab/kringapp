/**
 * First-visit tour (8 Dec 2026, founder: "Something which converts"). Pure helpers, no React.
 * Research: /mnt/user-data/outputs/tour_research/TOUR_DECISION.md (3-4 steps, self-started, action first, soft "Join / Later" ask, hard wall later).
 *
 *  - Landing: invite visitors see the inviter's face + first name over a Bangkok photo; cold visitors see 3 real member faces. Same prize line.
 *  - Guide: max 3 stops (This or That vote, Rings / prize, soft ask), progress dots, Skip on each.
 *  - Once only: key per ref for an invite landing ("ref:<code>"), "cold" for the rest. A signed-in member never sees it.
 *  - Soft ask: at most 3 times a Bangkok day. The hard sign-up wall (post, reply, join the board) is untouched.
 *  - A/B: invite visitors only, 50/50, stored on the device. A = this tour, B = today's app. Cold visitors always get the tour (variant 'c').
 *  - Events: kr8_log_client kind 'tour' (m329), code = event name, detail = "v=<a|b|c>;ref=<code|->;n=<step>".
 */
import { fmtBaht, ringsRules, weeklyLadder } from './rewardsConfig';

export type TourVariant = 'a' | 'b' | 'c';
export type TourKind = 'invite' | 'cold';
export type Logger = (kind: string, code?: string, detail?: string) => void;

export const TOUR_KIND = 'tour';
export const SOFT_ASK_MAX_PER_DAY = 3;
export const TOUR_STEPS = 3;

/** every event the tour sends (server: code ^[a-z0-9_]{2,20}$) */
export const TOUR_EVENTS = ['tour_land_view', 'tour_take_look', 'tour_skip', 'tour_step_1', 'tour_step_2', 'tour_step_3', 'tour_vote', 'soft_ask_view', 'join_click', 'later_click'] as const;
export type TourEvent = (typeof TOUR_EVENTS)[number];

const K_VARIANT = 'kr8_tour_v';
const K_SEEN = (key: string) => `kr8_tour_seen:${key}`;
const K_ASK = 'kr8_tour_ask';

let memVariant: TourVariant | null = null;   // private mode: the same variant for the whole page life

/** "ref:k00114" for an invite landing, "cold" otherwise */
export const tourKey = (ref: string | null | undefined): string => (ref ? `ref:${String(ref).toLowerCase()}` : 'cold');

/** 50/50 for invite visitors, stored on this device so a visitor never flips between A and B. Cold visitors: 'c' (always the tour). */
/** preview links: ?tourv=a|b forces the variant, ?tour=again shows it again (for checking only) */
const qp = (k: string): string | null => { try { return new URLSearchParams(location.search).get(k); } catch { return null; } };
export function tourVariant(isInvite: boolean, rand: () => number = Math.random): TourVariant {
  if (!isInvite) return 'c';
  const f = qp('tourv'); if (f === 'a' || f === 'b') return f;
  try {
    const v = localStorage.getItem(K_VARIANT);
    if (v === 'a' || v === 'b') return v;
    const n: TourVariant = rand() < 0.5 ? 'a' : 'b';
    localStorage.setItem(K_VARIANT, n);
    return n;
  } catch {
    if (!memVariant) memVariant = rand() < 0.5 ? 'a' : 'b';
    return memVariant;
  }
}
/** test helper */
export function resetTourMemory(): void { memVariant = null; }

export function tourSeen(key: string): boolean { if (qp('tour') === 'again') return false; try { return localStorage.getItem(K_SEEN(key)) === '1'; } catch { return false; } }
export function markTourSeen(key: string): void { try { localStorage.setItem(K_SEEN(key), '1'); } catch { /* private mode: it can show again next visit */ } }

/** Bangkok calendar day (UTC+7) */
export const bkkDay = (now = Date.now()): string => new Date(now + 7 * 3600_000).toISOString().slice(0, 10);

export function softAskCount(now = Date.now()): number {
  try { const o = JSON.parse(localStorage.getItem(K_ASK) || 'null'); return o && o.d === bkkDay(now) ? Math.max(0, Number(o.n) || 0) : 0; } catch { return 0; }
}
export const softAskDue = (now = Date.now()): boolean => softAskCount(now) < SOFT_ASK_MAX_PER_DAY;
export function noteSoftAsk(now = Date.now()): number {
  const n = softAskCount(now) + 1;
  try { localStorage.setItem(K_ASK, JSON.stringify({ d: bkkDay(now), n })); } catch { /* private mode */ }
  return n;
}

export interface TourGate { signedIn: boolean; hasSession: boolean; ref: string; inviterOk: boolean; variant: TourVariant; seen: boolean; blocked?: boolean }
/**
 * What this visit gets: 'invite' (inviter resolved, variant A), 'cold' (no ref, or the inviter could not be resolved, or a cold visitor),
 * or null (member, already seen, variant B, or something else owns the screen).
 */
export function tourPlan(g: TourGate): TourKind | null {
  if (g.signedIn || g.hasSession || g.blocked || g.seen) return null;
  if (g.variant === 'b') return null;
  if (g.ref && g.inviterOk) return 'invite';
  return 'cold';
}

/** one funnel event; detail carries variant + ref (+ step). Never throws. */
export function tourLog(log: Logger, ev: TourEvent, ctx: { v: TourVariant; ref?: string | null; n?: number; extra?: string }): void {
  try {
    const ref = (ctx.ref || '-').replace(/[^a-z0-9_-]/gi, '').slice(0, 24) || '-';
    const d = `v=${ctx.v};ref=${ref}${ctx.n ? `;n=${ctx.n}` : ''}${ctx.extra ? `;${ctx.extra}` : ''}`.slice(0, 120);
    log(TOUR_KIND, ev, d);
  } catch { /* never block the visitor */ }
}

/** the prize numbers, always from the live rules (server over defaults): {total: ฿3,000, top: ฿1,200} */
export function tourPrize(server?: Record<string, number> | null): { total: number; top: number; totalTx: string; topTx: string } {
  const lad = weeklyLadder(ringsRules(server));
  const total = lad.reduce((s, n) => s + n, 0), top = lad[0] || 0;
  return { total, top, totalTx: fmtBaht(total), topTx: fmtBaht(top) };
}

/** first name for the landing: first word, no emoji, at most 18 characters (same rule as the invite card) */
export function tourFirstName(name: string): string {
  const t = String(name || '').replace(/\p{Extended_Pictographic}|️|‍/gu, '').replace(/[^\p{L}\p{N}\p{M} .'-]/gu, '').trim().split(/\s+/)[0] || '';
  return [...t].slice(0, 18).join('');
}
