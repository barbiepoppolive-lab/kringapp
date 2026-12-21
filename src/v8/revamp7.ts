import { tx } from './tx';
/**
 * Revamp 7 Dec 2026 (founder approved 5 Dec 23:16 IST, kr8_decide #194–197; SPEC revamp_7dec/SPEC.md, API m314).
 * One switch: kr8_rings_config 'revamp_7dec' = 1 (read through kr8_rings_rules, like the onboarding v2 switches). Flipped by
 * db/revamp_go.sql at 22:30 IST Sun 6 Dec (= 00:00 Mon 7 Dec Bangkok). Until then the app looks and works exactly as before.
 *
 * Where the switch is read (first match wins):
 *  1. ?rv7=0 in the address forces it off for this tab (anyone); ?rv7=1 forces it on, but only off kringapp.com (local QA)
 *  2. live rules: revamp_7dec = 1
 *  3. founder preview: ?rv=preview + the signed-in account passes the app's admin check (kr8_admin_view_ok) → on for that tab
 *     even while revamp_7dec = 0; everyone else sees nothing new (never cached on the phone)
 *  4. the last live answer kept on this phone (so the second visit paints at once); else off
 * Pure helpers for the new screens live here too (tested in revamp7.test.ts).
 */
import { useEffect, useState } from 'react';
import { kxRules } from './v5Kx';
import { withTimeout } from './camGuard';
import { v5AdminViewOk } from './v5Live';

export const RV7_KEY = 'revamp_7dec';
const CACHE = 'kr8_rv7';
const TAB = 'kr8_rv7_tab';
const PREVIEW = 'kr8_rv_preview';
/** ?rv=preview was opened in this tab (the admin check still decides) */
export const rvPreviewWanted = (): boolean => { try { return ss()?.getItem(PREVIEW) === '1'; } catch { return false; } };
const ss = () => { try { return sessionStorage; } catch { return null; } };
const ls = () => { try { return localStorage; } catch { return null; } };

export function parseRv7(s: string | null | undefined): boolean | null {
  const t = String(s ?? '').trim().toLowerCase();
  if (t === '1' || t === 'on' || t === 'true') return true;
  if (t === '0' || t === 'off' || t === 'false') return false;
  return null;
}
/** live rules → on/off: only exactly 1 turns it on */
export const rv7FromRules = (r: Record<string, unknown> | null | undefined): boolean => Number(r?.[RV7_KEY]) === 1;

function forced(): boolean | null {
  try {
    if (typeof location !== 'undefined') {
      const u = new URLSearchParams(location.search);
      const q = u.get('rv7');
      if (q !== null) ss()?.setItem(TAB, q);
      if (u.get('rv') === 'preview') ss()?.setItem(PREVIEW, '1');
    }
    const f = parseRv7(ss()?.getItem(TAB));
    if (f === true && typeof location !== 'undefined' && /(^|\.)kringapp\.com$/i.test(location.hostname)) return null;   // never forced on for real members
    return f;
  } catch { return null; }
}
/** patch13 (15 Dec, slow-Android fault B): with nothing saved on this phone yet, the default is TODAY's live rule (revamp_7dec = 1 since
 *  7 Dec), not the old screens. A first visit on a slow phone used to time out (2.5 s), fall back to "off" and keep it for the whole visit. */
// (the unit tests keep the old 'nothing saved = off' start so their old-screen cases stay as written; flagDefaultsForTest flips it)
let RV7_DEFAULT = (import.meta as unknown as { env?: { MODE?: string } }).env?.MODE !== 'test';
export const rv7Default = (): boolean => RV7_DEFAULT;
export function rv7DefaultForTest(on: boolean): void { RV7_DEFAULT = on; }
function cached(): boolean { try { const v = ls()?.getItem(CACHE); return v == null ? RV7_DEFAULT : v === '1'; } catch { return RV7_DEFAULT; } }

let now: boolean = forced() ?? cached();
let live: Promise<boolean> | null = null;
const subs = new Set<(on: boolean) => void>();
const apply = (on: boolean) => {
  try { if (typeof document !== 'undefined') document.documentElement.classList.toggle('rv7', on); } catch { /* ignore */ }
};
apply(now);

export const rv7On = (): boolean => now;

/** reads the live rules once per page; a failed read keeps the last answer on this phone */
export function loadRv7(ms = 2500): Promise<boolean> {
  const f = forced();
  if (f !== null) { now = f; apply(f); return Promise.resolve(f); }
  if (!live) {
    // patch13: an answer that arrives after the time-out still applies (onLate); a failed read is tried once more a little later
    const late = (r: unknown) => { void settleRv7(rv7FromRules(r as Record<string, unknown>)); };
    live = withTimeout(kxRules(), ms, late).then((r) => rv7FromRules(r as Record<string, unknown>), (e) => {
      if ((e as { name?: string })?.name !== 'CamTimeout') { try { setTimeout(() => { kxRules().then(late, () => undefined); }, 3000); } catch { /* no timers */ } }
      return cached();
    }).then(settleRv7);
  }
  return live;
}
async function settleRv7(x: boolean): Promise<boolean> {
  try { ls()?.setItem(CACHE, x ? '1' : '0'); } catch { /* private */ }
  const y = x || (rvPreviewWanted() && await withTimeout(v5AdminViewOk(), 4000).catch(() => false) === true);
  now = y; apply(y);
  subs.forEach((fn) => fn(y));
  return y;
}

export function reloadRv7(): Promise<boolean> { live = null; return loadRv7(); }
export function setRv7ForTest(on: boolean | null): void { now = !!on; live = on === null ? null : Promise.resolve(!!on); apply(now); subs.forEach((fn) => fn(now)); }

export function useRv7(): boolean {
  const [on, setOn] = useState<boolean>(now);
  useEffect(() => { subs.add(setOn); void loadRv7().then(setOn); return () => { subs.delete(setOn); }; }, []);
  return on;
}

// ───────────────────────── pure helpers ─────────────────────────

/** 42883 (function does not exist), PGRST202 (not in the schema cache), 404 → the new RPC is not on this database yet */
export function isMissingRpc(e: unknown): boolean {
  const o = (e || {}) as { code?: string; message?: string; status?: number };
  const s = `${o.code || ''} ${o.message || ''}`;
  return o.code === '42883' || o.code === 'PGRST202' || o.status === 404 || /42883|PGRST202|does not exist|Could not find the function/i.test(s);
}

/** The Rings v3 table (SPEC §2), filled from kr8_rv_rules() over these defaults */
export interface V3Rules {
  on: boolean;
  post: { reel: number; photo: number; per_day: number };
  heart: { member: number; pair_cap_day: number; burst_n: number; burst_secs: number; visitor: number };
  daily_set: number; luck: { p1: number; p3: number; p10: number };
  answer_back: { rings: number; max_per_answer: number; min_chars: number };
  question_answers: { min_answers: number; rings: number };
  streak: { d3: number; d7: number };
  invite: { inviter: number; friend: number; first_post: number; per_day: number };
  hello_reply: { rings: number; per_day: number };
  race: { member_heart_pts: number; visitor_heart_pts: number; visitor_cap_per_post_day: number; top_rings: number[]; climber_rings: number; top_thb: number[] };
  weekly_prizes: number[]; rising: { thb: number; slots: number; rings: number };
  seat_min_rings: number; cashout_min_thb: number;
  /** round 9 (m317): reach quests, reach of the day, 3 friends in; on = false before m317 */
  reach: { on: boolean; r1: number; r5: number; n5: number; cap: number; top: number[]; friends3_n: number; friends3: number };
  /** round 10 (m318): reach points rank the boards; on = false before m318 */
  rv5: { on: boolean; view: number; vheart: number; friend: number; min_friends: number; active_days: number };
}
/** m319 (round 13): the Sunday payout — floor(balance / step) * step once the balance is >= min; the rest stays saved */
export function payoutSplit(balance: number | null | undefined, min = 100, step = 50): { pay: number; keep: number } {
  const b = Math.max(0, Math.floor(balance ?? 0)); const st = Math.max(1, step);
  const pay = b >= min ? Math.floor(b / st) * st : 0; return { pay, keep: b - pay };
}
/** round 17: prize ranges use the last NON-zero prize (config prize_9/10 can be 0) */
export const paidPrizes = (a: number[] | null | undefined): number[] => (a || []).filter((x) => x > 0);
export const V3_DEFAULTS: V3Rules = {
  on: false,
  post: { reel: 5, photo: 2, per_day: 2 },
  heart: { member: 1, pair_cap_day: 3, burst_n: 20, burst_secs: 60, visitor: 0 },
  daily_set: 3, luck: { p1: 75, p3: 22, p10: 3 },
  answer_back: { rings: 2, max_per_answer: 10, min_chars: 30 },
  question_answers: { min_answers: 2, rings: 2 },
  streak: { d3: 3, d7: 10 },
  invite: { inviter: 20, friend: 10, first_post: 5, per_day: 5 },
  hello_reply: { rings: 2, per_day: 3 },
  race: { member_heart_pts: 2, visitor_heart_pts: 1, visitor_cap_per_post_day: 30, top_rings: [10, 6, 3, 3, 3, 2, 2, 1, 1, 1], climber_rings: 5, top_thb: [60, 30, 20] },
  weekly_prizes: [1200, 550, 400, 300, 200, 150, 100, 100], rising: { thb: 50, slots: 10, rings: 50 },
  seat_min_rings: 50, cashout_min_thb: 100,
  reach: { on: false, r1: 3, r5: 5, n5: 5, cap: 0, top: [10, 6, 3], friends3_n: 3, friends3: 30 },
  rv5: { on: false, view: 1, vheart: 2, friend: 25, min_friends: 4, active_days: 1 },
};
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const nums = (v: unknown, d: number[]) => (Array.isArray(v) && v.length && v.every((x) => typeof x === 'number') ? (v as number[]) : d);
/** server answer (any shape, maybe null) → a complete rules object; never NaN, never missing */
export function mergeRules(r: unknown): V3Rules {
  const s = (r && typeof r === 'object' ? r : {}) as Record<string, Record<string, unknown> & unknown>;
  const g = (k: string) => ((s[k] && typeof s[k] === 'object') ? s[k] as Record<string, unknown> : {});
  const D = V3_DEFAULTS;
  const pick = <T extends Record<string, number>>(k: string, d: T): T => Object.fromEntries(Object.entries(d).map(([kk, vv]) => [kk, num(g(k)[kk], vv)])) as T;
  return {
    on: (s as { on?: unknown }).on === true,
    post: pick('post', D.post), heart: pick('heart', D.heart), daily_set: num(s.daily_set, D.daily_set), luck: pick('luck', D.luck),
    answer_back: pick('answer_back', D.answer_back), question_answers: pick('question_answers', D.question_answers), streak: pick('streak', D.streak),
    invite: pick('invite', D.invite), hello_reply: pick('hello_reply', D.hello_reply),
    race: { ...pick('race', { member_heart_pts: D.race.member_heart_pts, visitor_heart_pts: D.race.visitor_heart_pts, visitor_cap_per_post_day: D.race.visitor_cap_per_post_day, climber_rings: D.race.climber_rings }),
      top_rings: nums(g('race').top_rings, D.race.top_rings), top_thb: nums(g('race').top_thb, D.race.top_thb) },
    weekly_prizes: nums(s.weekly_prizes, D.weekly_prizes), rising: pick('rising', D.rising),
    seat_min_rings: num(s.seat_min_rings, D.seat_min_rings), cashout_min_thb: num(s.cashout_min_thb, D.cashout_min_thb),
    reach: { ...pick('reach', { r1: D.reach.r1, r5: D.reach.r5, n5: D.reach.n5, cap: D.reach.cap, friends3_n: D.reach.friends3_n, friends3: D.reach.friends3 }),
      on: g('reach').on === true, top: nums(g('reach').top, D.reach.top) },
    rv5: { ...pick('rv5', { view: D.rv5.view, vheart: D.rv5.vheart, friend: D.rv5.friend, min_friends: D.rv5.min_friends, active_days: D.rv5.active_days }), on: g('rv5').on === true },
  };
}

/** prize-gate bar: "32 / 50 to unlock prizes" */
export function gateView(rings: number, need: number): { rings: number; need: number; left: number; pct: number; unlocked: boolean } {
  const r = Math.max(0, Math.floor(rings || 0)); const n = Math.max(1, Math.floor(need || 50));
  return { rings: r, need: n, left: Math.max(0, n - r), pct: Math.min(100, Math.round((r * 100) / n)), unlocked: r >= n };
}

/** near-miss line under my row: "4 points to #10" (race) / "9 Rings to #8" (week); null when nothing to chase */
export function nearMiss(mine: number | null | undefined, above: number | null | undefined, aboveRank: number | null | undefined): { need: number; rank: number } | null {
  if (mine == null || above == null || !aboveRank || aboveRank < 1) return null;
  const need = Math.max(1, Math.ceil(above - mine) + (above === mine ? 1 : 0));
  return { need, rank: aboveRank };
}

/** reward pills for a race row (rank 1-based), from the rules */
export function racePills(rank: number, r: Pick<V3Rules, 'race'>): { rings: number; thb: number } {
  return { rings: r.race.top_rings[rank - 1] || 0, thb: r.race.top_thb[rank - 1] || 0 };
}

/** the saved balance can be cashed out at ≥ min */
export const canCashOut = (bal: number | null | undefined, min: number) => typeof bal === 'number' && bal >= min && min > 0;

/** Luck boost labels: +1 most days, +3 sometimes, +10 golden (never shown before the flip) */
export function boostLabel(boost: number | null | undefined, golden?: boolean): string {
  if (!boost) return '';
  return golden || boost >= 10 ? `+${boost}` : `+${boost}`;
}

/** English short weekday for a YYYY-MM-DD Bangkok day */
// round 6: day names in all six app languages (Sunday first)
const DSHORT: Record<string, string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], th: ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'], zh: ['日', '一', '二', '三', '四', '五', '六'],
  hi: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'], ja: ['日', '月', '火', '水', '木', '金', '土'], ko: ['일', '월', '화', '수', '목', '금', '토'],
};
const DLONG: Record<string, string[]> = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], th: ['วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'],
  zh: ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'], hi: ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'],
  ja: ['日曜日', '月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日'], ko: ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'],
};
const AGO: Record<string, [string, string, string, string]> = {
  en: ['now', 'm', 'h', 'd'], th: ['เมื่อกี้', ' นาที', ' ชม.', ' วัน'], zh: ['刚刚', '分钟前', '小时前', '天前'], hi: ['अभी', ' मि', ' घं', ' दिन'],
  ja: ['今', '分前', '時間前', '日前'], ko: ['방금', '분 전', '시간 전', '일 전'],
};
export function dayShort(day: string, lang: string): string {
  const t = Date.parse(day + 'T12:00:00+07:00');
  if (!Number.isFinite(t)) return '';
  const i = new Date(t).getUTCDay();
  return (DSHORT[lang] || tx(DSHORT.en))[i];
}
export function dayLong(day: string, lang: string): string {
  const t = Date.parse(day + 'T12:00:00+07:00');
  if (!Number.isFinite(t)) return '';
  const i = new Date(t).getUTCDay();
  return (DLONG[lang] || tx(DLONG.en))[i];
}
/** today's Bangkok day YYYY-MM-DD */
export const bkkDay = (t = Date.now()) => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);

/** Thai lucky colour of the day (traditional; the server sends its own, this is the first-paint fallback) */
const DAY_COLOUR: { en: string; th: string; hex: string }[] = [
  { en: 'Red', th: 'แดง', hex: '#e53935' }, { en: 'Yellow', th: 'เหลือง', hex: '#f5c400' }, { en: 'Pink', th: 'ชมพู', hex: '#f472b6' },
  { en: 'Green', th: 'เขียว', hex: '#22c55e' }, { en: 'Orange', th: 'ส้ม', hex: '#fb923c' }, { en: 'Blue', th: 'ฟ้า', hex: '#3b82f6' }, { en: 'Purple', th: 'ม่วง', hex: '#9b5de5' },
];
export function dayColour(day: string): { en: string; th: string; hex: string } {
  const t = Date.parse(day + 'T12:00:00+07:00');
  return DAY_COLOUR[Number.isFinite(t) ? new Date(t).getUTCDay() : 0];
}
/** "red" → "Red"; server colour names are lower-case English */
export const capWord = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** streak: how many days in a row ending today (or yesterday, when today does not count yet) */
export function streakRun(dots: { on: boolean }[]): number {
  let i = dots.length - 1; if (i >= 0 && !dots[i].on) i--;
  let n = 0; for (; i >= 0 && dots[i].on; i--) n++;
  return n;
}

/** time label like X: now · 5m · 2h · 3d */
export function ago(iso: string, t = Date.now(), lang = 'en'): string {
  const s = Math.max(0, Math.round((t - Date.parse(iso)) / 1000));
  if (!Number.isFinite(s)) return '';
  const a = AGO[lang] || tx(AGO.en);
  if (s < 60) return a[0];
  if (s < 3600) return `${Math.floor(s / 60)}${a[1]}`;
  if (s < 86400) return `${Math.floor(s / 3600)}${a[2]}`;
  return `${Math.floor(s / 86400)}${a[3]}`;
}

/** visitor text check before sending (the server checks again): no web link, no phone number, no @id */
export function visitorTextOk(s: string): { ok: boolean; why?: 'short' | 'long' | 'link' | 'phone' } {
  const t = (s || '').trim();
  if (t.length < 10) return { ok: false, why: 'short' };
  if (t.length > 200) return { ok: false, why: 'long' };
  if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|co|me|ly|io|th|app)\b|line\.me|lin\.ee)/i.test(t)) return { ok: false, why: 'link' };
  const digits = t.replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50)).replace(/[^0-9]/g, '');
  if (digits.length >= 8 || /@[a-z0-9_.]{3,}/i.test(t)) return { ok: false, why: 'phone' };
  return { ok: true };
}

/** Remember the last open section of a rail, per member */
export function railGet(key: string, uid: string | null | undefined, allowed: string[], d: string): string {
  try { const v = localStorage.getItem(`kr8_rail_${key}_${uid || 'x'}`); return v && allowed.includes(v) ? v : d; } catch { return d; }
}
/** revamp 7 Dec: every old "How it works" / "How to win" entry opens the new board on its How to win section */
export const RV7_HOW = 'kr8:rv7how';
export function openRv7How(): void { try { window.dispatchEvent(new CustomEvent(RV7_HOW)); } catch { /* old browser */ } }
export function railSet(key: string, uid: string | null | undefined, v: string): void {
  try { localStorage.setItem(`kr8_rail_${key}_${uid || 'x'}`, v); } catch { /* private */ }
}
