/**
 * Date range for the admin charts (8 Dec 2026): one choice shared by Home, Visitors and Members.
 * Pure maths, tested in adminRange.test.ts. Everything is a BANGKOK calendar day ("2026-12-08"); Thailand is always UTC+7, so there are no clock changes to handle.
 * "This week" is Monday to Sunday in Bangkok, the same week the prizes use.
 */
export type RangeKind = 'today' | 'yesterday' | '7d' | '30d' | 'week' | 'custom';
export interface Range { kind: RangeKind; from: string; to: string }
export const MAX_DAYS = 90;
export const CHIPS: [Exclude<RangeKind, 'custom'>, string][] = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', '7 days'], ['30d', '30 days'], ['week', 'This week']];

const DAY = 86400e3;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOWS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const utc = (day: string): number => Date.parse(`${day}T00:00:00Z`);
const iso = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** the Bangkok calendar day of an instant */
export const bkkToday = (now: number): string => iso(now + 7 * 3600e3);
export const addDays = (day: string, n: number): string => iso(utc(day) + n * DAY);
/** days from a to b, counting both ends: 1 Dec to 7 Dec = 7 */
export const daysIn = (from: string, to: string): number => Math.round((utc(to) - utc(from)) / DAY) + 1;
/** 0 = Monday ... 6 = Sunday */
export const weekdayMon0 = (day: string): number => (new Date(utc(day)).getUTCDay() + 6) % 7;
export const mondayOf = (day: string): string => addDays(day, -weekdayMon0(day));
export const dowName = (day: string): string => DOWS[new Date(utc(day)).getUTCDay()];

export function rangeFor(kind: Exclude<RangeKind, 'custom'>, now: number): Range {
  const t = bkkToday(now);
  switch (kind) {
    case 'today': return { kind, from: t, to: t };
    case 'yesterday': { const y = addDays(t, -1); return { kind, from: y, to: y }; }
    case '7d': return { kind, from: addDays(t, -6), to: t };
    case '30d': return { kind, from: addDays(t, -29), to: t };
    case 'week': { const m = mondayOf(t); return { kind, from: m, to: addDays(m, 6) }; }
  }
}
/** the same length straight before: 1-7 Dec -> 24-30 Nov */
export function previousRange(r: Pick<Range, 'from' | 'to'>): { from: string; to: string } {
  const n = daysIn(r.from, r.to);
  return { from: addDays(r.from, -n), to: addDays(r.from, -1) };
}
export interface Checked { range: Range; note: string | null }
/** a hand-picked range made safe: from not after to, to not after today, at most 90 days (the end day wins) */
export function checkCustom(from: string, to: string, now: number): Checked | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return null;
  const t = bkkToday(now); let note: string | null = null;
  let f = from; let e = to;
  if (e > t) { e = t; note = 'The end date cannot be in the future, so it was set to today.'; }
  if (f > e) { const x = f; f = e; e = x; if (!note) note = 'The dates were the wrong way round, so they were swapped.'; }
  if (daysIn(f, e) > MAX_DAYS) { f = addDays(e, -(MAX_DAYS - 1)); note = `You can look at up to ${MAX_DAYS} days at a time, so the start was moved to ${dayShort(f)}.`; }
  return { range: { kind: 'custom', from: f, to: e }, note };
}
export const dayShort = (d: string): string => `${Number(d.slice(8))} ${MON[Number(d.slice(5, 7)) - 1]}`;
/** "8 Dec" · "1-7 Dec" · "28 Nov - 4 Dec" · "30 Dec 2026 - 5 Jan 2027" */
export function rangeLabel(from: string, to: string): string {
  if (from === to) return dayShort(from);
  const fy = from.slice(0, 4); const ty = to.slice(0, 4);
  if (fy !== ty) return `${dayShort(from)} ${fy} - ${dayShort(to)} ${ty}`;
  if (from.slice(0, 7) === to.slice(0, 7)) return `${Number(from.slice(8))}-${dayShort(to)}`;
  return `${dayShort(from)} - ${dayShort(to)}`;
}
/** the active range said in words for the top of a page: "Today, 8 Dec", "1-7 Dec" */
export function rangeWords(r: Range, now: number): string {
  const t = bkkToday(now);
  if (r.kind === 'today' || (r.from === t && r.to === t)) return `Today, ${dayShort(t)}`;
  if (r.kind === 'yesterday') return `Yesterday, ${dayShort(r.from)}`;
  const l = rangeLabel(r.from, r.to);
  return r.kind === 'week' ? `This week, ${l}` : l;
}
/** what the comparison line calls the earlier period */
export function prevWords(r: Range): string {
  if (daysIn(r.from, r.to) === 1) return r.kind === 'yesterday' ? 'the day before' : r.kind === 'today' ? 'yesterday' : 'the day before';
  const p = previousRange(r);
  return `the ${daysIn(r.from, r.to)} days before (${rangeLabel(p.from, p.to)})`;
}

// ───────── buckets: hours for one day, days otherwise ─────────
export type Unit = 'hour' | 'day';
export const unitFor = (r: Pick<Range, 'from' | 'to'>): Unit => (r.from === r.to ? 'hour' : 'day');
export const bucketCount = (r: Pick<Range, 'from' | 'to'>): number => (r.from === r.to ? 24 : daysIn(r.from, r.to));
/** the day of the i-th bucket (for hours, always the single day) */
export const bucketDay = (r: Pick<Range, 'from' | 'to'>, i: number): string => (r.from === r.to ? r.from : addDays(r.from, i));
const hour12 = (h: number): string => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? 'am' : 'pm'}`;
/** "3pm", "Mon 8 Dec" */
export function bucketLabel(r: Pick<Range, 'from' | 'to'>, i: number, long = false): string {
  if (r.from === r.to) return long ? `${hour12(i)}-${hour12((i + 1) % 24)}, ${dayShort(r.from)}` : hour12(i);
  const d = bucketDay(r, i); return long ? `${dowName(d)} ${dayShort(d)}` : String(Number(d.slice(8)));
}
/** which bucket indexes get a label on the bottom axis: about 5 labels, always the first */
export function axisTicks(n: number, max = 5): number[] {
  if (n <= 0) return [];
  if (n <= max) return Array.from({ length: n }, (_, i) => i);
  const step = Math.ceil((n - 1) / (max - 1)); const out: number[] = [];
  for (let i = 0; i < n; i += step) out.push(i);
  return out;
}
/** the hour a tapped bucket starts in (Bangkok), as an ISO instant for building links */
export const bucketStartIso = (r: Pick<Range, 'from' | 'to'>, i: number): string => (r.from === r.to ? `${r.from}T${String(i).padStart(2, '0')}:00:00+07:00` : `${bucketDay(r, i)}T00:00:00+07:00`);

// ───────── remembered while the admin is open ─────────
let current: Range | null = null;
const KEY = 'kr8-a4-range';
export function getRange(now: number): Range {
  if (!current) {
    try { const raw = sessionStorage.getItem(KEY); if (raw) { const r = JSON.parse(raw) as Range; if (r && /^(today|yesterday|7d|30d|week|custom)$/.test(r.kind)) current = r; } } catch { /* private mode */ }
  }
  if (!current) current = rangeFor('7d', now);
  // a quick chip follows the clock: "Today" opened yesterday must not stay on yesterday
  if (current.kind !== 'custom') current = rangeFor(current.kind, now);
  return current;
}
export function setRange(r: Range): void { current = r; try { sessionStorage.setItem(KEY, JSON.stringify(r)); } catch { /* private mode */ } }
export function resetRangeForTests(): void { current = null; }
