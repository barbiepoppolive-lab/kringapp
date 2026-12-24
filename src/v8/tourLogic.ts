/**
 * First-visit tour (8 Dec 2026, founder: "Something which converts"). Pure helpers, no React.
 * Research: /mnt/user-data/outputs/tour_research/TOUR_DECISION.md (3-4 steps, self-started, action first, soft "Join / Later" ask, hard wall later).
 *
 *  - 9 Dec rebuild: REAL-TIME HAND-GUIDING. Kaew and Mango are both on screen for every visitor; the guiding bird flies to the live element (tab, tile, button),
 *    a spotlight lights only that element and the visitor's real tap does the real thing. 5 steps: hello, three guided steps, the real Join button.
 *  - Once only: key per ref for an invite visit ("ref:<code>"), "thai" / "traveller" for the rest. A signed-in member never sees it.
 *  - The hard sign-up wall (post, reply, join the board) is untouched.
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
export type BeatId = 'hello' | 'vote' | 'twins' | 'post' | 'rewards' | 'join' | 'treasure' | 'people' | 'ask' | 'soi' | 'faces';
/** where the real app has to be for a beat (null = stay where it is) */
export type TourGo = 'reels' | 'ask' | 'soi_thread' | 'join' | 'deals' | 'people' | 'me' | null;
/** one beat = one moment of the guide. step = the funnel step it counts for (the vote and its result are both step 2, Ask BKK and Soi both step 4) */
export interface Beat { id: BeatId; step: number; go: TourGo }
export type Logger = (kind: string, code?: string, detail?: string) => void;

export const TOUR_KIND = 'tour';
export const TOUR_STEPS = 4;   // v4.2 (big still birds, banter beats): every v3.1 step is back, plus the face-verified People wall just before the real Join button

/** the beats of each flow (v4.2 = every v3.1 step in its v3.1 order, the new face-verified People wall just before Join). Thai and invited visitors: hello on the Feed, This or that (a real vote), the twins who picked the same, the Soi post bar, the weekly prize board, the face-verified wall, Join. Travellers: hello, Treasure tab, People tab, Ask BKK, the face-verified wall, Join. */
export const BEATS: Record<TourFlowId, Beat[]> = {
  /* 13 Dec (founder): 4 steps, no tab tours. Cold visitor: real faces -> the race (prizes as a bonus) -> This or That (+ twins) -> Join. */
  thai: [
    { id: 'faces', step: 1, go: 'people' }, { id: 'post', step: 2, go: null },
    { id: 'vote', step: 3, go: 'ask' }, { id: 'twins', step: 3, go: null }, { id: 'join', step: 4, go: 'join' },
  ],
  traveller: [
    { id: 'faces', step: 1, go: 'people' }, { id: 'post', step: 2, go: null },
    { id: 'vote', step: 3, go: 'ask' }, { id: 'twins', step: 3, go: null }, { id: 'join', step: 4, go: 'join' },
  ],
};
/** 13 Dec (founder: "the hook of joining with someone's link was the whole plan"): an invited visitor opens on the inviter's own card in the race (face + name + "invited you", the friend seat), then real faces, This or That, Join */
export const INVITE_BEATS: Beat[] = [
  { id: 'post', step: 1, go: null }, { id: 'faces', step: 2, go: 'people' },
  { id: 'vote', step: 3, go: 'ask' }, { id: 'twins', step: 3, go: null }, { id: 'join', step: 4, go: 'join' },
];
/** the beats a visitor actually gets */
export const beatsFor = (script: TourFlowId, kind: TourKind | null): Beat[] => (kind === 'invite' ? INVITE_BEATS : BEATS[script]);
/** the inviter's name as the visitor reads it: the part in the visitor's script (Latin in English mode, Thai in Thai mode), up to 2 words / 12 letters ("Happy Linn Linn แฮปปี้หลินหลิน" -> "Happy Linn") */
export function tourInviteName(name: string, lang: string): string {
  const clean = String(name || '').replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '').replace(/[^\p{L}\p{N}\p{M} .'-]/gu, ' ').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  const isTh = (w: string) => /[\u0E00-\u0E7F]/.test(w);
  const pick = words.filter((w) => (lang === 'th' ? isTh(w) : !isTh(w)));
  const ws = pick.length ? pick : words;
  let out = ws[0] || '';
  if (ws[1] && (out + ' ' + ws[1]).length <= 12) out += ' ' + ws[1];
  return [...out].slice(0, 18).join('');
}
/** which script a visitor gets: invited visitors always get the Thai / invited script (it carries the weekly prize), everyone else by detected flow */
export const tourScript = (seg: TourSeg, flow: TourFlowId): TourFlowId => (seg === 'invite' ? 'thai' : flow);

/** every event the tour sends (server: code ^[a-z0-9_]{2,20}$) */
export const TOUR_EVENTS = ['tour_land_view', 'tour_take_look', 'tour_skip', 'tour_step_1', 'tour_step_2', 'tour_step_3', 'tour_step_4', 'tour_step_5', 'tour_step_6', 'tour_vote', 'soft_ask_view', 'join_click', 'tour_segment', 'bubble_view'] as const;
export type TourEvent = (typeof TOUR_EVENTS)[number];

const K_VARIANT = 'kr8_tour_v';
const K_SEEN = (key: string) => `kr8_tour_seen:${key}`;

let memVariant: TourVariant | null = null;   // private mode: the same variant for the whole page life
/** 13 Dec: the invite A/B test is over (visitor tour events were never logged, so it had no result); every invited visitor gets variant A (the tour) */
export const INVITE_AB_OFF = true;

/** once-only key per segment: "ref:k00114" for an invite landing, else "thai" / "traveller" */
export const tourKey = (ref: string | null | undefined, flow: TourFlowId = 'thai'): string => (ref ? `ref:${String(ref).toLowerCase()}` : flow);

/** 50/50 for invite visitors, stored on this device so a visitor never flips between A and B. Cold visitors: 'c' (always the tour). */
/** preview links: ?tourv=a|b forces the variant, ?tour=again shows it again (for checking only) */
const qp = (k: string): string | null => { try { return new URLSearchParams(location.search).get(k); } catch { return null; } };
export const tourParam = qp;
export function tourVariant(isInvite: boolean, rand: () => number = Math.random): TourVariant {
  if (!isInvite) return 'c';
  if (INVITE_AB_OFF) return qp('tourv') === 'b' ? 'b' : 'a';   // 13 Dec (founder): every invited friend gets the tour; ?tourv=b still previews B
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

/** 10 Dec (founder): a visitor who watched the WHOLE website parrot tour (kringapp.com sets kr_tour_site_done=1 on its last screen, same origin) never gets the in-app tour again */
export const K_SITE_DONE = 'kr_tour_site_done';
export function tourSeen(key: string): boolean { if (qp('tour') === 'again') return false; try { return localStorage.getItem(K_SEEN(key)) === '1' || localStorage.getItem(K_SITE_DONE) === '1'; } catch { return false; } }
export function markTourSeen(key: string): void { try { localStorage.setItem(K_SEEN(key), '1'); } catch { /* private mode: it can show again next visit */ } }

/** Bangkok calendar day (UTC+7) */
export const bkkDay = (now = Date.now()): string => new Date(now + 7 * 3600_000).toISOString().slice(0, 10);

/** 24 Dec: someone who followed kringapp.com/app/today or /app/tools came for that page, so the tour waits for another visit. Read once at load, before the address is tidied. */
export const cameForToday = (() => { try { return !!new URLSearchParams(location.search).get('today') || /^\/app\/(today|tools)\/?$/.test(location.pathname); } catch { return false; } })();
export const startedOnTools = (() => { try { return new URLSearchParams(location.search).get('today') === 'tools' || /^\/app\/tools\/?$/.test(location.pathname); } catch { return false; } })();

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
  try { if (Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Bangkok') return 'thai'; } catch { /* no Intl */ }   // 13 Dec (founder): Thai members in English mode get the Thai tour
  return 'traveller';
}
/** the segment we log (?tourseg=invite only changes the label; the landing still needs a real inviter) */
export const tourSegment = (inviteLanding: boolean, flow: TourFlowId): TourSeg => (inviteLanding || qp('tourseg') === 'invite' ? 'invite' : flow);
