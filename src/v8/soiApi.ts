/**
 * Revamp 7 Dec (API m314): calls for Soi, Luck, Daily set, Daily race, Saved balance, Prize gate, Fair play and visitors.
 * Every read answers null when the RPC is missing on this database (42883 / PGRST202) or answers {on:false}, so each new
 * screen shows a quiet empty state before the switch; writes throw an Error whose .code is the KR8_ code (without KR8_).
 */
import { v5Client } from './v5Live';
import { kr8DeviceId } from './deviceId';
import { isMissingRpc } from './revamp7';
import { joinFeeds, mapThread, type RawThread, type ThreadFeed } from './threadLogic';

export class SoiError extends Error { code: string; constructor(code: string) { super(code); this.code = code; } }

const missing = new Set<string>();
async function call<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  if (missing.has(fn)) throw new SoiError('MISSING');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new SoiError('OFFLINE');
  const c = await v5Client();
  let res: { data: unknown; error: unknown };
  try { res = await c.rpc(fn, args); } catch (e) { throw new SoiError(isMissingRpc(e) ? 'MISSING' : 'NETWORK'); }
  if (res.error) {
    if (isMissingRpc(res.error)) { missing.add(fn); throw new SoiError('MISSING'); }
    const msg = String((res.error as { message?: string }).message || '');
    const m = msg.match(/KR8_([A-Z_]+)/);
    throw new SoiError(m ? m[1] : /JWT|not authenticated/i.test(msg) ? 'SIGN_IN' : 'UNKNOWN');
  }
  return res.data as T;
}
/** read: null when missing / off / failed */
async function read<T>(fn: string, args: Record<string, unknown> = {}): Promise<T | null> {
  try {
    const d = await call<T>(fn, args);
    if (d && typeof d === 'object' && (d as { on?: unknown }).on === false) return null;
    return d ?? null;
  } catch { return null; }
}
/** test aid */
export const soiMissingReset = () => missing.clear();

export interface SoiAuthor { id: string; name: string; photo: string | null; visitor: boolean; me: boolean }
export interface LuckDay { day: string; colour: string; colour_hex: string; flipped: boolean; boost: number | null; golden: boolean; paid: boolean }
export interface LuckToday { on: boolean; visitor?: boolean; day: string; colour: string; colour_hex: string; colour_th: string; prompt_th: string; prompt_en: string;
  fortune_th: string; fortune_en: string; flipped: boolean; boost: number | null; golden: boolean; posted: boolean; paid: boolean; week: LuckDay[];
  /** the goal picked today (m-luck-goal migration; absent on a server without it) */ goal?: string | null;
  /** m473: 'midnight' once the Luck day turns over at Bangkok midnight; absent = it still turns with the daily tasks (8 pm) */ resets?: string }
export interface LuckFlip { day: string; boost: number; golden: boolean; colour: string; colour_hex: string; fortune_th: string; fortune_en: string; already: boolean; posted: boolean; paid: boolean }
export interface SoiItem { id: string; kind: string; author: SoiAuthor; body: string; photo: string | null; created_at: string; day: string; colour?: string; hearts: number; liked: boolean; replies: number; top?: boolean }
export interface SoiQ { id: string; author: SoiAuthor; body: string; details: string | null; created_at: string; status: 'approved' | 'pending'; answers: number; backs: number; backed: boolean;
  top_answer: { id: string; author: SoiAuthor; body: string; backs: number; backed: boolean; can_back: boolean } | null }
export interface DailySet { on: boolean; day: string; flip: boolean; vote: boolean; hearts: number; hearts_goal: number; done: boolean; paid: boolean; rings: number; posted_today: boolean; reels_today?: number;
  streak: { days: number; today_counts: boolean; next_at: number; next_rings: number; dots: { day: string; on: boolean }[] } }
export interface RaceMember { id: string; name: string; photo: string | null }
export interface RaceRow { rank: number; member: RaceMember; points: number; member_hearts: number; visitor_hearts: number; rings: number; thb: number; me: boolean; rt?: number }
export interface RaceToday { on: boolean; day: string; closes_at: string; final: boolean; rows: RaceRow[]; climber: { member: RaceMember; points: number; rings: number } | null;
  me: { rank: number; points: number; next_rank: number | null; to_next: number | null; rings: number; thb: number; /** Rings earned today, from the Rings ledger (all reasons) */ rt?: number } | null }
export interface SavedBalance { balance_thb: number; cashout_min_thb: number; can_cash_out: boolean; step_thb?: number; auto?: boolean; next_pay_thb?: number; history: { at: string; kind: string; day?: string; rank?: number; thb: number; prize_id?: string; status?: string }[] }
export interface GateMe { rings_week: number; need: number; left: number; unlocked: boolean; pct: number; friends_week?: number; min_friends?: number; friends_pending?: number; active_days?: number }
export interface FairMe { day: string; counted: number; held: number; held_by: { pair_cap: number; same_phone: number; burst: number; no_face_check: number }; visitor_hearts: number; visitor_held: number; line_en: string; line_th: string }
export interface VisitorMe { signed_in: boolean; member: boolean; visitor: boolean; line: boolean; questions_left_today: number; first_question_held: boolean }

export const v3Rules = () => read<Record<string, unknown>>('kr8_rv_rules');
export const luckToday = () => read<LuckToday>('kr8_luck_today');
export const luckFlip = () => call<LuckFlip>('kr8_luck_flip');
/** best effort: tell the server which goal was picked today (first pick wins; a server without kr8_luck_set_goal just ignores it) */
export const luckGoal = (g: string) => call<unknown>('kr8_luck_set_goal', { p_goal: g }).catch(() => null);
/** m473, best effort: did yesterday's card come true? (the phone keeps its own copy too) */
export const luckTrue = (day: string, yes: boolean) => call<unknown>('kr8_luck_true', { p_day: day, p_yes: yes }).catch(() => null);
export const soiFeed = (before?: string | null) => read<{ items: SoiItem[]; next: string | null }>('kr8_soi_feed', { p_before: before || null, p_limit: 30 });
export const soiPost = (body: string, photo?: string | null) => call<{ id: string; status: string; day: string; luck_paid: number; first_today: boolean }>('kr8_soi_post', { p_body: body, p_photo: photo || null });
export const soiAsk = (body: string) => call<{ id: string; status: 'approved' | 'pending'; left_today: number }>('kr8_soi_ask', { p_body: body, p_details: null });
export const soiQuestions = (before?: string | null) => read<{ items: SoiQ[]; next: string | null }>('kr8_soi_questions', { p_before: before || null, p_limit: 30 });
export const memberHeart = (post: string) => call<{ liked: boolean; likes: number }>('kr8_toggle_like', { p_post: post });
/** round 7: p_watch_ms = how long the visitor watched (a Reel's played time / a Soi post's time on screen); the server needs 3 s for a Ring (m315) */
export const visitorHeart = (post: string, watchMs?: number) => call<{ liked: boolean; hearts: number; visitor: true; counted: boolean }>('kr8_visitor_like',
  { p_post: post, p_did: kr8DeviceId() || 'unknown-device', ...(typeof watchMs === 'number' ? { p_watch_ms: Math.max(0, Math.round(watchMs)) } : {}) });
/** round 7 (m315): visitor hearts on my posts this week (for the Me line); null before m315 */
export const visitorHeartsMe = () => read<{ on: boolean; week: number; today: number; accepted_week: number }>('kr8_visitor_hearts_me');
export const backAnswer = (answer: string, on: boolean) => call<number>('kr8_ask_vote', { p_kind: 'a', p_id: answer, p_value: on ? 1 : 0 });
export const dailySet = () => read<DailySet>('kr8_daily_set');
/** round 23 (m324): this week's NEW friends per member on the board, as circles (stayed = 3 task days) */
export interface FriendCircle { photo: string | null; stayed: boolean }
/** round 25: n = new friends this week (no cap), stayed = of them, who did 3 task days; up to 3 photos */
export interface FriendSum { photos: FriendCircle[]; n: number; stayed: number }
export const boardFriends = () => read<{ rows: { user_id: string; friends: FriendCircle[]; n?: number; stayed?: number }[] }>('kr8_board_friends', {});
/** Daily rules v2 (m400): today's race by Rings, 12 seats; null while the switch is off for this member */
export const raceV2 = (day?: string | null) => read<import('./daily2').RaceV2>('kr8_race_v2', { p_day: day || null });
/** patch13 (15 Dec, tester fault F): ONE "my place today" for every screen. Under daily rules v2 the seat from kr8_race_v2 is the truth
 *  (seats 1-5 need a full friend icon, so the raw race order can say #1 while the board seats her at #6); the Me tab, the board, Rewards
 *  and the Daily set header all read this. Without v2 (switch off / RPC missing) it is the old kr8_race_today rank. */
export const d2PosOf = (me: { seat: number | null; rank: number | null; rings: number } | null | undefined): number | null =>
  (me && me.rings > 0 ? (me.seat ?? me.rank) : null);
export async function myRaceToday(): Promise<{ rank: number | null; rings: number; v2: boolean }> {
  const v = await raceV2().catch(() => null);
  if (v && v.v === 2) return { rank: d2PosOf(v.me), rings: v.me?.rings ?? 0, v2: true };
  const r = await raceToday().catch(() => null);
  return { rank: r?.me?.rank || null, rings: r?.me?.rt ?? r?.me?.rings ?? 0, v2: false };
}
export const raceToday = (day?: string | null) => read<RaceToday>('kr8_race_today', { p_day: day || null });
export const savedBalance = () => read<SavedBalance>('kr8_saved_balance');
export const savedCashout = () => call<{ prize_id: string; amount_thb: number; balance_thb: number }>('kr8_saved_cashout');
export const gateMe = () => read<GateMe>('kr8_gate_me');
/** m334: friends who joined through my link this week, with Daily-set days so far (null before m334 is live) */
export interface GateFriend { name: string | null; photo: string | null; days: number; active: boolean }
export interface GateFriends { friends: GateFriend[]; min_friends?: number; active_days?: number }
export const gateFriendsMe = () => read<GateFriends>('kr8_gate_friends_me');
export const fairMe = () => read<FairMe>('kr8_fair_play_me');
export const visitorMe = () => read<VisitorMe>('kr8_visitor_me');
/** Google Play UGC rule: every Soi post and question can be reported and its author blocked (members and visitors alike).
 *  Report also hides it for the reporter at once (kr8_post_hidden); 3 reporters hide it for everyone until the team checks. */
export type SoiReportReason = 'spam' | 'unsafe';
export const reportPost = (post: string, reason: SoiReportReason) => call<null>('kr8_report_reel', { p_post: post, p_reason: reason, p_note: null });
export const reportQuestion = (q: string, reason: SoiReportReason, kind: 'q' | 'a' = 'q') => call<null>('kr8_ask_report', { p_kind: kind, p_id: q, p_reason: reason });
export const voteQuestion = (q: string, on: boolean) => call<number>('kr8_ask_vote', { p_kind: 'q', p_id: q, p_value: on ? 1 : 0 });
/** 24 Dec (m474): Thread is one open feed (signed out too). An older server: the Soi feed + the questions, joined on the phone. */
export async function threadFeed(who: 'member' | 'visitor' | 'out', before?: string | null): Promise<ThreadFeed | null> {
  const d = await read<RawThread>('kr8_thread_feed', { p_before: before || null, p_limit: 30 });
  if (d) return mapThread(d);
  if (before) return null;
  const [soi, qs] = who === 'out' ? [null, await publicQuestions()] : await Promise.all([soiFeed().then((x) => x?.items || null), soiQuestions().then((x) => x?.items || null)]);
  return joinFeeds(soi, qs);
}
/** m474: one post's photo, when it comes on screen */
export const threadPhoto = (post: string) => read<string>('kr8_thread_photo', { p_id: post });
/** m474, best effort: "Spotted" / "Plan" on my own new post */
export const threadTag = (post: string, tag: 'spotted' | 'plan') => call<unknown>('kr8_thread_tag', { p_post: post, p_tag: tag }).catch(() => null);
export const blockUser = (user: string) => call<null>('kr8_block', { p_user: user });
/** Signed out (no session): the Soi feeds are never anon. Questions are the same public Ask BKK questions, which the anon-readable
 *  kr8_ask_feed already lists, so a signed-out person still sees real questions (backs/hearts need the one-tap sign-in). */
type RawAskA = { id: string; author_id: string; body: string; score: number };
type RawAskQ = { id: string; author_id: string; body: string; details: string | null; score: number; answers: number; created_at: string; top: RawAskA | null };
export async function publicQuestions(): Promise<SoiQ[] | null> {
  try {
    const d = await call<{ items: RawAskQ[]; people: Record<string, { name: string; photo: string | null; official?: boolean }> }>('kr8_ask_feed', { p_before: null, p_limit: 20 });
    const P = d?.people || {};
    const who = (id: string): SoiAuthor => ({ id, name: P[id]?.name || '·', photo: /^https?:\/\//.test(P[id]?.photo || '') ? P[id].photo : null, visitor: false, me: false });
    return (d?.items || []).map((q) => ({ id: q.id, author: who(q.author_id), official: !!P[q.author_id]?.official, body: q.body, details: q.details, created_at: q.created_at, status: 'approved' as const,
      answers: q.answers || 0, backs: q.score || 0, backed: false,
      top_answer: q.top ? { id: q.top.id, author: who(q.top.author_id), body: q.top.body, backs: q.top.score || 0, backed: false, can_back: false } : null }));
  } catch { return null; }
}
/** round 8 (m316): can Kring reach me by phone push or LINE? null before m316 */
export interface ReachMe { member: boolean; push: boolean; line: boolean; line_linked: boolean; male: boolean; need: boolean }
export const reachMe = () => read<ReachMe>('kr8_reach_me');
/** round 9 (m317): my real outside views today + the Reach of the day top 3; null before m317 / when off */
export interface ReachToday { on: boolean; day: string; views: number; reach1: number; reach5: number; reach5_n: number; paid1: boolean; paid5: boolean;
  top: { rk: number; name: string; photo: string | null; views: number; me: boolean; rings: number }[] }
export const reachToday = () => read<ReachToday>('kr8_reach_today');
/** round 9 (m317): this phone's site visit id belongs to a signed-in person (its visits never count as outside views) */
export const vidMe = (vid: string) => read<null>('kr8_vid_me', { p_vid: vid });
/** round 10 (m318): reach points ("people") per member for the weekly / daily board; null before m318 */
export interface Rv5People { on: boolean; scope: 'day' | 'week'; me?: number; rows: { user_id: string; people: number; views: number; vhearts: number; friends: number }[] }
export const rv5People = (scope: 'day' | 'week') => read<Rv5People>('kr8_rv5_people', { p_scope: scope });
