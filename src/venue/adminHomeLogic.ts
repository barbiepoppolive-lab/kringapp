/** Pure helpers for the admin HOME screen (8 Dec 2026). English only. Tested in adminHomeLogic.test.ts. */
import { visitorSource, countryLabel, type VisitorRow } from './visitorSource';
import type { Series } from './adminV3Charts';

export type Period = 1 | 7 | 30;
export const PERIODS: [Period, string][] = [[1, 'Today'], [7, '7 days'], [30, '30 days']];
export const periodWord = (d: number): string => (d === 1 ? 'today' : `last ${d} days`);

export interface DayPoint { t: string; n: number }
export interface FaceCard {
  id: string; user_id: string; no: number | null; name: string | null; status: string; at: string; selfie_path: string | null; profile_photo?: string | null; live: boolean | null;
  kind: 'pending' | 'same_face'; other_user: string | null; other_no: number | null; other_name: string | null; other_photo?: string | null; sim: number | null; reason: string | null;
}
export interface NewMember { user_id: string; no: number | null; name: string | null; photo?: string | null; joined_at: string; verified: boolean; face: string | null; code: string | null }
export interface HomeData {
  days: Period; unit: 'hour' | 'day'; at: string; since: string;
  visitors: { total: number; truncated: boolean; daily: DayPoint[]; rows: VisitorRow[] };
  members: { new: number; total: number; prev: number; daily: DayPoint[]; latest: NewMember[] };
  activity: { active: number; active_today: number; active_7d: number; active_30d: number; daily: DayPoint[]; posts: number; votes: number; answers: number; chats: number };
  rings: { total: number; earners: number; by_reason: { reason: string; rings: number; n: number }[]; top: { user_id: string; no: number | null; name: string | null; rings: number }[] };
  faces: { pending: number; passed: number; refused: number; cards: FaceCard[] };
}
export function isHome(x: unknown): x is HomeData {
  const h = x as HomeData | null;
  return !!h && !!h.visitors && Array.isArray(h.visitors.rows) && Array.isArray(h.visitors.daily) && !!h.members && Array.isArray(h.members.latest)
    && !!h.activity && !!h.rings && Array.isArray(h.rings.by_reason) && !!h.faces && Array.isArray(h.faces.cards);
}

/** a daily list as the chart component's Series (it reads the "signups" slot) */
export function toSeries(daily: DayPoint[], unit: 'hour' | 'day'): Series {
  return { days: daily.length, unit, buckets: daily.map((p) => ({ t: p.t, signups: p.n, active: 0, reels: 0, reels_hidden: 0, photos: 0, friends: 0, stayed: 0 })) };
}

export interface Bar { key: string; label: string; n: number; code?: string }
const byN = (a: Bar, b: Bar) => b.n - a.n || a.label.localeCompare(b.label);
/** visitors by "From" (Instagram, TikTok ad, Pich's link, member invite, Google, LINE, direct …) */
export function tallySources(rows: VisitorRow[], top = 8): Bar[] {
  const m = new Map<string, Bar>();
  for (const r of rows) {
    const s = visitorSource(r.ref, r.referrer);
    const b = m.get(s.label) || { key: s.label, label: s.label, n: 0 }; b.n++; m.set(s.label, b);   // grouped by name, so "Instagram" from a code and from a referrer is one bar
  }
  const all = [...m.values()].sort(byN);
  if (all.length <= top) return all;
  const rest = all.slice(top - 1).reduce((a, b) => a + b.n, 0);
  return [...all.slice(0, top - 1), { key: '*other', label: 'Other', n: rest }];
}
export const countryCode = (c: string | null | undefined): string => ((/^[A-Za-z]{2}$/.test(c || '') && !/^(xx|t1)$/i.test(c || '')) ? (c as string).toUpperCase() : '??');
export function tallyCountries(rows: VisitorRow[], top = 8): Bar[] {
  const m = new Map<string, Bar>();
  for (const r of rows) {
    const c = countryCode(r.country);
    const b = m.get(c) || { key: c, code: c, label: countryLabel(c === '??' ? null : c), n: 0 }; b.n++; m.set(c, b);
  }
  const all = [...m.values()].sort(byN);
  if (all.length <= top) return all;
  const rest = all.slice(top - 1).reduce((a, b) => a + b.n, 0);
  return [...all.slice(0, top - 1), { key: '*other', label: '🌐 Other countries', n: rest }];
}
/** the visitor list behind a tapped bar. Other = every source / country that is not one of the shown bars */
export function filterVisitors(rows: VisitorRow[], f: { source?: string; country?: string }, shown: { sources: string[]; countries: string[] } = { sources: [], countries: [] }): VisitorRow[] {
  return rows.filter((r) => {
    if (f.source) { const k = visitorSource(r.ref, r.referrer).label; if (f.source === '*other' ? shown.sources.includes(k) : k !== f.source) return false; }
    if (f.country) { const c = countryCode(r.country); if (f.country === '*other' ? shown.countries.includes(c) : c !== f.country) return false; }
    return true;
  });
}
export const barPct = (n: number, max: number): number => (max > 0 ? Math.max(3, Math.round((n / max) * 100)) : 0);

const REASON: Record<string, string> = {
  task: 'Tasks', daily_set: 'Daily set', luck: 'Luck / Lucky Ring', invite: 'Invites', invite_welcome: 'Invite welcome', invite_post: 'Invite first post', invite_bonus: 'Invite bonus',
  daily_top: 'Daily board prize', daily_climb: 'Daily climb', hello_reply: 'Chat replies', twin_reveal: 'Twin reveal', reach_top: 'Reach top', reach_quest: 'Reach quest',
  q_answered: 'Ask BKK answers', answer_back: 'Ask BKK answers', post: 'Posts', reel: 'Reels', heart: 'Hearts', hearts: 'Hearts', like: 'Hearts',
};
export const reasonLabel = (r: string): string => REASON[r] || r.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
/** Rings by reason, same names merged (e.g. two Ask BKK reasons), biggest first, small ones folded into "Other" */
export function ringBars(by: HomeData['rings']['by_reason'], top = 7): Bar[] {
  const m = new Map<string, Bar>();
  for (const r of by) { const l = reasonLabel(r.reason); const b = m.get(l) || { key: l, label: l, n: 0 }; b.n += Number(r.rings) || 0; m.set(l, b); }
  const all = [...m.values()].sort(byN);
  if (all.length <= top) return all;
  return [...all.slice(0, top - 1), { key: '*other', label: 'Other', n: all.slice(top - 1).reduce((a, b) => a + b.n, 0) }];
}

export const FACE_STATE: Record<string, { text: string; cls: 'on' | 'wait' | 'off' | 'none' }> = {
  approved: { text: 'Passed', cls: 'on' }, pending: { text: 'Waiting', cls: 'wait' }, rejected: { text: 'Refused', cls: 'off' },
};
export const faceState = (s: string | null | undefined): { text: string; cls: 'on' | 'wait' | 'off' | 'none' } => (s && FACE_STATE[s]) || { text: 'No face check', cls: 'none' };
export function faceCardTitle(c: FaceCard): string {
  return c.kind === 'same_face' ? `Same face as #${c.other_no ?? '?'} ${c.other_name || ''}`.trim() : c.live === false ? 'Waiting for you · live check failed' : 'Waiting for you';
}
/** sign-up code → short English ("pwa" = installed app, "k00019" = invite from #19 …) */
export function codeLabel(code: string | null | undefined): string {
  if (!code) return 'Direct';
  return visitorSource(code, null).label;
}
export const delta = (n: number, prev: number): { text: string; dir: 'up' | 'down' | 'flat' } => {
  const d = n - prev; return d === 0 ? { text: 'same as before', dir: 'flat' } : d > 0 ? { text: `+${d} vs before`, dir: 'up' } : { text: `${d} vs before`, dir: 'down' };
};

// ── member page: chat summary
export interface ChatSummary { chats: number; sent_total: number; sent_7d: number; last_at: string | null }
export const isChatSummary = (x: unknown): x is ChatSummary => { const s = x as ChatSummary | null; return !!s && typeof s.chats === 'number' && typeof s.sent_7d === 'number'; };
export const chatLine = (s: ChatSummary, ago: (iso: string | null) => string): string =>
  `${s.chats} chat${s.chats === 1 ? '' : 's'} · ${s.sent_7d} message${s.sent_7d === 1 ? '' : 's'} sent in 7 days · last message ${s.last_at ? ago(s.last_at) : 'never'}`;
