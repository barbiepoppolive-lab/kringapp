/**
 * Pure shaping of the kr8_admin_series reply (m333, read only) into what the charts draw. English only. Tested in adminSeries.test.ts.
 * Real members only; test / ghost / team accounts, the founder's own devices, test traffic and robots are already left out by the database.
 */
import { visitorSource, countryLabel, type VisitorRow } from './visitorSource';
import { type Range, bucketLabel, bucketDay, previousRange, rangeLabel, daysIn, addDays, dowName, dayShort } from './adminRange';

export type Metric = 'visitors' | 'joined' | 'active' | 'rings';
export const METRICS: { key: Metric; label: string; short: string; color: 'blue' | 'pink'; zero: string }[] = [
  { key: 'visitors', label: 'Visitors', short: 'visitors', color: 'blue', zero: 'No visitors on these dates' },
  { key: 'joined', label: 'New members', short: 'new members', color: 'pink', zero: 'Nobody joined on these dates' },
  { key: 'active', label: 'Active members', short: 'active members', color: 'blue', zero: 'No members were active on these dates' },
  { key: 'rings', label: 'Rings earned', short: 'Rings', color: 'pink', zero: 'No Rings were earned on these dates' },
];
export const metricInfo = (m: Metric) => METRICS.find((x) => x.key === m)!;

export interface Tot { visitors: number; joined: number; active: number; rings: number; earners: number }
export interface FunnelDay { visitors: number; joined: number; face_passed: number; first_post: number }
export type Face = 'passed' | 'wait' | 'refused';
export interface SMember { user_id: string; no: number | null; name: string | null; joined_at: string; code: string | null; face: Face; fstatus: string | null; posted: boolean; inviter: { user_id: string; no: number | null; name: string | null } | null }
export interface SeriesData {
  at: string; today: string; from: string; to: string; days: number; unit: 'hour' | 'day'; buckets: number; t0: string; elapsed_to: string; running: boolean;
  cur: { visitors: (number | null)[]; joined: (number | null)[]; passed: (number | null)[]; refused: (number | null)[]; active: (number | null)[]; rings: (number | null)[] };
  prev: { visitors: number[]; joined: number[]; active: number[]; rings: number[] };
  totals: { cur: Tot; prev: Tot };
  funnel: { cur: FunnelDay; prev: FunnelDay };
  rings_by_day: { i: number; reason: string; n: number }[];
  rings_reasons: { reason: string; rings: number; prev: number; events: number }[];
  rings_top: { user_id: string; no: number | null; name: string | null; rings: number }[];
  visitor_groups: { country: string | null; ref: string | null; host: string | null; n: number }[];
  visitor_rows: { at: string; country: string | null; ref: string | null; referrer: string | null }[];
  joined_codes: { code: string | null; n: number }[];
  members: SMember[];
  inviters: { user_id: string; no: number | null; name: string | null; n: number; passed: number }[];
}
export function isSeries(x: unknown): x is SeriesData {
  const s = x as SeriesData | null;
  return !!s && typeof s.from === 'string' && Array.isArray(s.cur?.visitors) && Array.isArray(s.prev?.visitors) && !!s.totals?.cur && !!s.funnel?.cur
    && Array.isArray(s.members) && Array.isArray(s.visitor_groups) && Array.isArray(s.rings_by_day) && Array.isArray(s.inviters);
}

// ───────── numbers in words ─────────
export const fmt = (n: number): string => n.toLocaleString('en-US');
/** 1200 -> "1.2k" for axis labels */
export const compact = (n: number): string => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n));
export interface Change { abs: number; pct: number | null; dir: 'up' | 'down' | 'flat'; text: string }
/** "up 12%", "down 3", "new: none before", "no change" */
export function change(cur: number, prev: number): Change {
  const abs = cur - prev;
  if (abs === 0) return { abs, pct: 0, dir: 'flat', text: 'no change' };
  if (prev === 0) return { abs, pct: null, dir: 'up', text: `up ${fmt(abs)}, none before` };
  const pct = Math.round((abs / prev) * 100);
  const p = Math.abs(pct) < 1 ? '<1%' : `${Math.abs(pct)}%`;
  return { abs, pct, dir: abs > 0 ? 'up' : 'down', text: `${abs > 0 ? 'up' : 'down'} ${p}` };
}
/** a short form for tiles: "▲ 12%", "none before" */
export const changeShort = (c: Change): string => (c.dir === 'flat' ? 'same' : c.pct === null ? 'none before' : `${c.dir === 'up' ? '▲' : '▼'} ${Math.abs(c.pct) < 1 ? '<1' : Math.abs(c.pct)}%`);

export const totalOf = (s: SeriesData, m: Metric) => ({ cur: s.totals.cur[m === 'joined' ? 'joined' : m], prev: s.totals.prev[m === 'joined' ? 'joined' : m] });

// ───────── the trend line ─────────
export interface Pt { i: number; cur: number | null; prev: number; label: string; /** where the earlier value came from: "on Sun 29 Nov", "at 3pm yesterday" */ prevPhrase: string }
export function points(s: SeriesData, m: Metric, r: Pick<Range, 'from' | 'to'> & { kind?: Range['kind'] }): Pt[] {
  const cur = s.cur[m]; const prev = s.prev[m]; const n = daysIn(r.from, r.to);
  return cur.map((v, i) => {
    const phrase = n === 1 ? `at ${bucketLabel(r, i)} ${r.kind === 'today' ? 'yesterday' : 'the day before'}` : (() => { const d = addDays(bucketDay(r, i), -n); return `on ${dowName(d)} ${dayShort(d)}`; })();
    return { i, cur: v, prev: prev[i] ?? 0, label: bucketLabel(r, i, true), prevPhrase: phrase };
  });
}
/** a round top for the Y axis, and the tick values: 0 .. max */
export function niceAxis(max: number): { top: number; ticks: number[] } {
  if (max <= 0) return { top: 1, ticks: [0, 1] };
  if (max <= 4) return { top: max, ticks: Array.from({ length: max + 1 }, (_, i) => i) };
  const mag = 10 ** Math.floor(Math.log10(max)); const f = max / mag;
  const nice = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
  const top = Math.round(nice * 100) / 100;
  return { top, ticks: [0, top / 2, top].map((x) => Math.round(x * 100) / 100) };
}
/** nothing to draw: every point is 0 / empty in both the period and the one before */
export const isEmptySeries = (p: Pt[]): boolean => p.every((x) => (x.cur ?? 0) === 0 && x.prev === 0);
/** the second line of a tooltip: "down 12% · was 26 on Sun 29 Nov", "up 4 · none at 2pm yesterday", "none ... either" */
export function vsLine(p: Pt): string {
  const c = p.cur ?? 0;
  if (p.prev === 0 && c === 0) return `none ${p.prevPhrase} either`;
  if (p.prev === 0) return `up ${fmt(c)} · none ${p.prevPhrase}`;
  return `${change(c, p.prev).text} · was ${fmt(p.prev)} ${p.prevPhrase}`;
}
export function tipLines(p: Pt, m: Metric): { title: string; value: string; vs: string } {
  const info = metricInfo(m); const c = p.cur ?? 0;
  return { title: p.label, value: `${fmt(c)} ${c === 1 && m === 'visitors' ? 'visitor' : c === 1 && m === 'joined' ? 'new member' : info.short}`, vs: vsLine(p) };
}
/** the bucket index of an instant, or -1 when outside */
export function bucketOf(s: Pick<SeriesData, 't0' | 'unit' | 'buckets'>, iso: string): number {
  const step = s.unit === 'hour' ? 3600e3 : 86400e3;
  const i = Math.floor((Date.parse(iso) - Date.parse(s.t0)) / step);
  return i >= 0 && i < s.buckets ? i : -1;
}

// ───────── funnel ─────────
export interface FunnelStep { key: 'visited' | 'joined' | 'face' | 'post'; label: string; n: number; prev: number; /** % of the step above that carried on, null for the first */ kept: number | null; drop: string | null }
const pc = (a: number, b: number): number => (b <= 0 ? 0 : Math.round((Math.min(a, b) / b) * 100));
export function funnelSteps(f: SeriesData['funnel']): FunnelStep[] {
  const c = f.cur; const p = f.prev;
  const people = (n: number) => `${fmt(n)} ${n === 1 ? 'person' : 'people'}`;
  const dropWords = (above: number, n: number, aboveWord: string, verb: string): string | null => {
    if (above <= 0) return null;
    const lost = Math.max(0, above - n);
    if (lost === 0) return `all ${fmt(above)} ${aboveWord} ${verb}`;
    return `${pc(n, above)}% kept, ${people(lost)} dropped off`;
  };
  return [
    { key: 'visited', label: 'Visited', n: c.visitors, prev: p.visitors, kept: null, drop: null },
    { key: 'joined', label: 'Joined', n: c.joined, prev: p.joined, kept: c.visitors > 0 ? pc(c.joined, c.visitors) : null, drop: dropWords(c.visitors, c.joined, 'visitors', 'joined') },
    { key: 'face', label: 'Passed face check', n: c.face_passed, prev: p.face_passed, kept: c.joined > 0 ? pc(c.face_passed, c.joined) : null, drop: dropWords(c.joined, c.face_passed, 'new members', 'passed') },
    { key: 'post', label: 'Made a first post', n: c.first_post, prev: p.first_post, kept: c.face_passed > 0 ? pc(c.first_post, c.face_passed) : null, drop: dropWords(c.face_passed, c.first_post, 'members', 'posted') },
  ];
}
/** the people behind a funnel step (members only; "visited" has no names) */
export function peopleBehind(s: SeriesData, step: FunnelStep['key']): SMember[] {
  if (step === 'joined') return s.members;
  if (step === 'face') return s.members.filter((m) => m.face === 'passed');
  if (step === 'post') return s.members.filter((m) => m.posted);
  return [];
}

// ───────── visitors: sources and countries ─────────
export interface SrcBar { key: string; label: string; visitors: number; joined: number; conv: number | null }
const TOP_SRC = 8;
/** visitors per source from the grouped counts, with how many members joined through that link code (a member with no code counts as "Direct / unknown") */
export function sourceBars(s: SeriesData): { bars: SrcBar[]; shown: string[]; all: SrcBar[] } {
  const m = new Map<string, SrcBar>();
  const get = (l: string) => { let e = m.get(l); if (!e) { e = { key: l, label: l, visitors: 0, joined: 0, conv: null }; m.set(l, e); } return e; };
  for (const g of s.visitor_groups) get(visitorSource(g.ref, g.host).label).visitors += g.n;
  for (const j of s.joined_codes) get(visitorSource(j.code, null).label).joined += j.n;
  const all = [...m.values()].filter((b) => b.visitors > 0 || b.joined > 0).sort((a, b) => b.visitors - a.visitors || b.joined - a.joined || a.label.localeCompare(b.label));
  for (const b of all) b.conv = b.visitors > 0 ? Math.round((Math.min(b.joined, b.visitors) / b.visitors) * 1000) / 10 : null;
  if (all.length <= TOP_SRC) return { bars: all, shown: all.map((b) => b.key), all };
  const top = all.slice(0, TOP_SRC - 1); const rest = all.slice(TOP_SRC - 1);
  const v = rest.reduce((a, b) => a + b.visitors, 0); const j = rest.reduce((a, b) => a + b.joined, 0);
  return { bars: [...top, { key: '*other', label: 'Other sources', visitors: v, joined: j, conv: v > 0 ? Math.round((Math.min(j, v) / v) * 1000) / 10 : null }], shown: top.map((b) => b.key), all };
}
export interface CtyBar { key: string; label: string; n: number }
const cc = (c: string | null | undefined): string => (/^[A-Za-z]{2}$/.test(c || '') && !/^(xx|t1)$/i.test(c || '') ? (c as string).toUpperCase() : '??');
export function countryBars(s: SeriesData, top = 8): { bars: CtyBar[]; shown: string[] } {
  const m = new Map<string, CtyBar>();
  for (const g of s.visitor_groups) { const k = cc(g.country); const e = m.get(k) || { key: k, label: countryLabel(k === '??' ? null : k), n: 0 }; e.n += g.n; m.set(k, e); }
  const all = [...m.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
  if (all.length <= top) return { bars: all, shown: all.map((b) => b.key) };
  const t = all.slice(0, top - 1);
  return { bars: [...t, { key: '*other', label: '🌐 Other countries', n: all.slice(top - 1).reduce((a, b) => a + b.n, 0) }], shown: t.map((b) => b.key) };
}
/** the visitor list behind tapped bars (the database sends the newest 400 visitors one by one) */
export function visitorList(s: SeriesData, f: { source: string | null; country: string | null }, shownSources: string[], shownCountries: string[]): VisitorRow[] {
  return s.visitor_rows.map((r) => ({ sid: '', at: r.at, country: r.country, pages: 1, ref: r.ref, path: null, referrer: r.referrer } as VisitorRow)).filter((r) => {
    if (f.source) { const k = visitorSource(r.ref, r.referrer).label; if (f.source === '*other' ? shownSources.includes(k) : k !== f.source) return false; }
    if (f.country) { const c = cc(r.country); if (f.country === '*other' ? shownCountries.includes(c) : c !== f.country) return false; }
    return true;
  });
}

// ───────── members: joined per day by face-check state ─────────
export interface Stack { passed: number; wait: number; refused: number; total: number }
export function joinStacks(s: SeriesData): (Stack | null)[] {
  return s.cur.joined.map((j, i) => {
    if (j === null) return null;
    const passed = s.cur.passed[i] ?? 0; const refused = s.cur.refused[i] ?? 0;
    return { passed, refused, wait: Math.max(0, j - passed - refused), total: j };
  });
}
export const membersInBucket = (s: SeriesData, i: number): SMember[] => s.members.filter((m) => bucketOf(s, m.joined_at) === i);
export const stuckMembers = (s: SeriesData): SMember[] => s.members.filter((m) => m.face !== 'passed');

// ───────── Rings by reason ─────────
export const REASON: Record<string, string> = {
  task: 'Tasks', daily_set: 'Daily set', luck: 'Lucky Ring', invite: 'Invites', invite_welcome: 'Invite welcome', invite_post: 'Invite first post', invite_bonus: 'Invite bonus',
  daily_top: 'Daily board prize', daily_climb: 'Daily climb', hello_reply: 'Chat replies', twin_reveal: 'Twin reveal', reach_top: 'Reach top', reach_quest: 'Reach quest',
  q_answered: 'Ask BKK answers', answer_back: 'Ask BKK answers', post: 'Posts', reel: 'Reels', heart: 'Hearts', hearts: 'Hearts', like: 'Hearts',
};
export const reasonName = (r: string): string => REASON[r] || r.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
export interface ReasonRow { label: string; rings: number; prev: number; events: number }
/** reasons with the same name merged, biggest first */
export function reasonRanking(s: SeriesData): ReasonRow[] {
  const m = new Map<string, ReasonRow>();
  for (const r of s.rings_reasons) { const l = reasonName(r.reason); const e = m.get(l) || { label: l, rings: 0, prev: 0, events: 0 }; e.rings += Number(r.rings); e.prev += Number(r.prev); e.events += Number(r.events); m.set(l, e); }
  return [...m.values()].filter((x) => x.rings > 0 || x.prev > 0).sort((a, b) => b.rings - a.rings || b.prev - a.prev || a.label.localeCompare(b.label));
}
export interface RingStacks { names: string[]; perBucket: number[][] }
/** per bucket, the Rings of the top reasons (columns follow `names`; the last name is "Other" when folded) */
export function ringStacks(s: SeriesData, top = 4): RingStacks {
  const rank = reasonRanking(s).filter((r) => r.rings > 0);
  const names = rank.slice(0, top).map((r) => r.label); const hasOther = rank.length > top;
  const idx = new Map(names.map((n, i) => [n, i] as const));
  const out = Array.from({ length: s.buckets }, () => new Array(names.length + (hasOther ? 1 : 0)).fill(0) as number[]);
  for (const r of s.rings_by_day) { if (r.i < 0 || r.i >= s.buckets) continue; const k = idx.get(reasonName(r.reason)); out[r.i][k ?? names.length] += Number(r.n); }
  return { names: hasOther ? [...names, 'Other'] : names, perBucket: out };
}

// ───────── the words for "the period before" ─────────
/** "yesterday", "the day before", "24-30 Nov" */
export function vsWords(r: Range): string {
  if (daysIn(r.from, r.to) === 1) return r.kind === 'today' ? 'yesterday' : 'the day before';
  const p = previousRange(r);
  return rangeLabel(p.from, p.to);
}
