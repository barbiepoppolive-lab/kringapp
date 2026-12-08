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
/** which guide the visitor gets (detected, never asked): Thai visitors vs travellers */
export type TourFlowId = 'thai' | 'traveller';
/** the segment we log: an invite visitor, a Thai visitor, a traveller */
export type TourSeg = 'invite' | 'thai' | 'traveller';
export type TourLead = 'kaew' | 'mango';
export type StopId = 'vote' | 'twins' | 'post' | 'prize' | 'askbkk' | 'treasure' | 'people' | 'soi';
/** where the real app has to be for a stop */
export type TourGo = 'ask' | 'soi_thread' | 'soi_qs' | 'deals' | 'people' | null;
export type Logger = (kind: string, code?: string, detail?: string) => void;

export const TOUR_KIND = 'tour';
export const SOFT_ASK_MAX_PER_DAY = 3;
export const TOUR_STEPS = 4;   // at most 4 stops per flow, then the soft ask

/** the stops of each flow (founder 8 Dec). Thai: Kaew-led = vote, twins, post, prize; Mango-led = prize, vote, twins, Ask BKK. Traveller: Treasure, People, Ask BKK, Soi question. No prize stop for travellers. */
export const TOUR_STOPS: Record<string, StopId[]> = {
  'thai:kaew': ['vote', 'twins', 'post', 'prize'],
  'thai:mango': ['prize', 'vote', 'twins', 'askbkk'],
  'traveller:kaew': ['treasure', 'people', 'askbkk', 'soi'],
  'traveller:mango': ['treasure', 'people', 'askbkk', 'soi'],
};
export const tourStops = (flow: TourFlowId, lead: TourLead): StopId[] => TOUR_STOPS[`${flow}:${lead}`];
export const STOP_GO: Record<StopId, TourGo> = { vote: 'ask', twins: 'ask', post: 'soi_thread', prize: null, askbkk: 'ask', treasure: 'deals', people: 'people', soi: 'soi_qs' };

/** every event the tour sends (server: code ^[a-z0-9_]{2,20}$) */
export const TOUR_EVENTS = ['tour_land_view', 'tour_take_look', 'tour_skip', 'tour_step_1', 'tour_step_2', 'tour_step_3', 'tour_step_4', 'tour_step_5', 'tour_vote', 'soft_ask_view', 'join_click', 'later_click', 'tour_segment', 'tour_lead', 'bubble_view'] as const;
export type TourEvent = (typeof TOUR_EVENTS)[number];

const K_VARIANT = 'kr8_tour_v';
const K_SEEN = (key: string) => `kr8_tour_seen:${key}`;
const K_ASK = 'kr8_tour_ask';
const K_LEAD = 'kr8_tour_lead';

let memVariant: TourVariant | null = null;   // private mode: the same variant for the whole page life

/** once-only key per segment: "ref:k00114" for an invite landing, else "thai" / "traveller" */
export const tourKey = (ref: string | null | undefined, flow: TourFlowId = 'thai'): string => (ref ? `ref:${String(ref).toLowerCase()}` : flow);

/** 50/50 for invite visitors, stored on this device so a visitor never flips between A and B. Cold visitors: 'c' (always the tour). */
/** preview links: ?tourv=a|b forces the variant, ?tour=again shows it again (for checking only) */
const qp = (k: string): string | null => { try { return new URLSearchParams(location.search).get(k); } catch { return null; } };
export const tourParam = qp;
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
export function resetTourMemory(): void { memVariant = null; memLead = null; }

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


/**
 * Thai or traveller, from what the phone already says (no question, no gender):
 *  - app language Thai, or the phone's first language Thai -> thai
 *  - the phone's region is TH (e.g. en-TH; stands in for "country TH", the browser has no real country) -> thai
 *  - everything else (non-Thai language and/or a non-TH region) -> traveller
 * Preview: ?tourseg=thai|traveller forces it.
 */
export function detectFlow(lang: string, navLangs?: readonly string[] | null): TourFlowId {
  const f = qp('tourseg'); if (f === 'thai' || f === 'traveller') return f;
  const first = String((navLangs && navLangs[0]) || (typeof navigator !== 'undefined' ? (navigator.languages && navigator.languages[0]) || navigator.language : '') || '').toLowerCase();
  if (lang === 'th' || /^th(\b|-)/.test(first) || /-th$/.test(first)) return 'thai';
  return 'traveller';
}
/** the segment we log (?tourseg=invite only changes the label; the landing still needs a real inviter) */
export const tourSegment = (inviteLanding: boolean, flow: TourFlowId): TourSeg => (inviteLanding || qp('tourseg') === 'invite' ? 'invite' : flow);

/**
 * Which parrot leads. Thai visitors: 50/50, stored on the device so it never flips (read the result by gender after sign-up).
 * Travellers: Kaew (warm and plain for someone new). ?tourlead=kaew|mango forces it.
 */
export function tourLead(flow: TourFlowId, rand: () => number = Math.random): TourLead {
  const f = qp('tourlead'); if (f === 'kaew' || f === 'mango') return f;
  if (flow !== 'thai') return 'kaew';
  try {
    const v = localStorage.getItem(K_LEAD);
    if (v === 'kaew' || v === 'mango') return v;
    const n: TourLead = rand() < 0.5 ? 'kaew' : 'mango';
    localStorage.setItem(K_LEAD, n);
    return n;
  } catch {
    if (!memLead) memLead = rand() < 0.5 ? 'kaew' : 'mango';
    return memLead;
  }
}
let memLead: TourLead | null = null;
