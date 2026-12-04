/**
 * Admin Growth = tracking and analysis only (founder 4 Dec 2026: "I just want to track the progress, analysis etc there").
 * Pure helpers for the m300 payload (kr8_admin_growth_track): the funnel with its biggest leak, source names, deltas.
 * No decisions live on this tab; every number opens the list behind it.
 */
export type TrackView = 'today' | '7d' | 'prev7';
export interface TrackHead { visitors: number; robots: number; members: number; face_ok: number; first_act: number }
export interface TrackWho { uid: string; no: number | null; name: string | null }
export interface TrackCohortPerson extends TrackWho { at: string; src: string; face: boolean; act: 'vote' | 'reel' | 'hello' | null; act_at: string | null; back: boolean | null }
export interface TrackSource { key: string; visitors: number; members: number; face: number; act: number; who: TrackWho[]; owner: { no: number; name: string | null } | null }
export interface TrackDay { day: string; visitors: number; members: number; active: number; reels: number; reels_ok: number; votes: number; answers: number; hellos: number; messages: number; rings: number }
export interface TrackCohort { day: string; size: number; d1: number | null; d7: number | null; who: (TrackWho & { d1: boolean | null; d7: boolean | null })[] }
export interface GrowthTrack {
  view: TrackView; today: string; from: string; to: string; now: string;
  head: TrackHead; prev: TrackHead;
  join_sheet: number; join_shown: number; join_direct: number;
  cohort: TrackCohortPerson[];
  sources: TrackSource[];
  hosts: { k: string; n: number }[];
  countries: { c: string; n: number }[];
  robots_by: { k: string; n: number }[];
  face_list: (TrackWho & { at: string })[];
  act_list: (TrackWho & { kind: 'vote' | 'reel' | 'hello'; at: string })[];
  extras: { no: number | null; name: string | null; at: string; why: string }[];
  face_dups: { no: number | null; name: string | null; other_no: number | null; other_name: string | null; at: string }[];
  bans7: { no: number | null; name: string | null; reason: string | null; scope: string | null; at: string }[];
  daily: TrackDay[];
  cohorts: TrackCohort[];
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
export function isGrowthTrack(x: unknown): x is GrowthTrack {
  if (!isObj(x) || !isObj(x.head) || !isObj(x.prev)) return false;
  return typeof x.view === 'string' && Array.isArray(x.cohort) && Array.isArray(x.sources) && Array.isArray(x.daily) && Array.isArray(x.cohorts)
    && typeof (x.head as Record<string, unknown>).visitors === 'number';
}

export const VIEWS: [TrackView, string][] = [['today', 'Today'], ['7d', '7 days'], ['prev7', 'Week before']];
/** what the comparison window is called, for "vs …" lines */
export const VS: Record<TrackView, string> = { today: 'yesterday', '7d': 'week before', prev7: 'week before' };

export const fmtN = (n: number) => n.toLocaleString('en-US');
export const pct = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0);

/** "+21 vs yesterday by this time" · "same as …" · "−3 vs …" */
export function deltaWords(now: number, before: number, view: TrackView): { text: string; tone: 'up' | 'down' | 'flat' } {
  const d = now - before;
  if (d === 0) return { text: `Same as ${VS[view]}`, tone: 'flat' };
  return { text: `${d > 0 ? '+' : '−'}${fmtN(Math.abs(d))} vs ${VS[view]}`, tone: d > 0 ? 'up' : 'down' };
}

export interface FunnelStep { key: 'visits' | 'join' | 'card' | 'face' | 'act' | 'back'; label: string; n: number | null; of: number | null; note: string }
/** visits → join sheet → card → face check → first action → came back next day. n = null: cannot be known yet (Today, next day). */
export function funnelSteps(g: GrowthTrack): FunnelStep[] {
  const c = g.cohort;
  const card = g.head.members;
  // nested: each step counts only people who also passed the step before it
  const face = c.filter((p) => p.face).length;
  const act = c.filter((p) => p.face && p.act).length;
  // the last step follows the people who took a first action and joined before today (the next day has to have come)
  const elig = c.filter((p) => p.face && p.act && p.back !== null);
  const back = elig.filter((p) => p.back).length;
  const anyElig = c.some((p) => p.back !== null);
  return [
    { key: 'visits', label: 'Real visits', n: g.head.visitors, of: null, note: 'new people only: robots, members and our own phones left out' },
    { key: 'join', label: 'Join sheet opened', n: g.join_sheet, of: g.head.visitors, note: 'phones that saw the join sheet or went straight to sign-in' },
    { key: 'card', label: 'Card made', n: card, of: g.join_sheet, note: 'real new members, one per phone' },
    { key: 'face', label: 'Face check passed', n: face, of: card, note: 'of the people who made a card' },
    { key: 'act', label: 'First vote, Reel or hello', n: act, of: face, note: 'of the people who passed the face check' },
    { key: 'back', label: 'Came back next day', n: anyElig ? back : null, of: anyElig ? elig.length : null,
      note: anyElig ? `of the ${fmtN(elig.length)} who acted and joined before today` : 'shows from tomorrow' },
  ];
}

export const MIN_SAMPLE = 5;
/** the step where the biggest share of people stop; only steps with at least MIN_SAMPLE people before them count */
export function biggestLeak(steps: FunnelStep[]): { from: FunnelStep; to: FunnelStep; stop: number } | null {
  let best: { from: FunnelStep; to: FunnelStep; stop: number } | null = null;
  for (let i = 1; i < steps.length; i++) {
    const s = steps[i];
    if (s.n === null || s.of === null || s.of < MIN_SAMPLE) continue;
    const stop = 100 - Math.min(100, pct(s.n, s.of));
    if (!best || stop > best.stop) best = { from: steps[i - 1], to: s, stop };
  }
  return best;
}
const SHORT: Record<FunnelStep['key'], string> = { visits: 'visit', join: 'join sheet', card: 'card', face: 'face check', act: 'first action', back: 'next day' };
export function leakSentence(l: ReturnType<typeof biggestLeak>): string {
  if (!l) return `Too few people in this period to name a leak (each step needs ${MIN_SAMPLE}+ people before it).`;
  return `Biggest leak: ${SHORT[l.from.key]} → ${SHORT[l.to.key]}, ${l.stop}% stop here`;
}

export const HOSTS: Record<string, string> = {
  direct: 'Typed link or app (no site passed on)', google: 'Google', ai: 'AI answer (ChatGPT, Gemini…)', instagram: 'Instagram',
  facebook: 'Facebook', line: 'LINE', tiktok: 'TikTok', search: 'Other search engine', web: 'Another website',
};
/** a source key from m300 in plain English */
export function sourceName(s: Pick<TrackSource, 'key' | 'owner'>): string {
  const k = s.key;
  if (k.startsWith('invite:')) return s.owner ? `Invite · ${s.owner.name || 'Member'} #${s.owner.no}` : `Invite of #${Number(k.replace(/^invite:k0*/, '')) || k.slice(7)}`;
  if (k === 'pich') return 'Pich (recruiter)';
  if (k === 'ask') return 'Ask BKK pages';
  if (k === 'app') return 'Installed app';
  if (k === 'nolink') return 'No link (Google, Facebook, typed…)';
  if (k.startsWith('ref:')) return `Link “${k.slice(4)}”`;
  return k;
}
/** members ÷ visitors as a whole %, or null when it cannot be read (no tracked visit, or more joined than visited) */
export function sourceRate(s: Pick<TrackSource, 'visitors' | 'members'>): number | null {
  if (s.visitors <= 0 || s.members > s.visitors) return null;
  return pct(s.members, s.visitors);
}

export const ACT_NAME: Record<'vote' | 'reel' | 'hello', string> = { vote: 'voted', reel: 'posted a Reel', hello: 'said hello' };

/** day 1 / day 7 return across finished cohorts (people-weighted) */
export function retentionAvg(cs: TrackCohort[], k: 'd1' | 'd7'): { back: number; of: number } {
  let back = 0, of = 0;
  for (const c of cs) { const v = c[k]; if (v === null || !c.size) continue; back += v; of += c.size; }
  return { back, of };
}

/** the days of the daily series that fall inside the selected window */
export function inWindow(day: string, g: Pick<GrowthTrack, 'from' | 'to'>): boolean { return day >= g.from && day <= g.to; }

/** a short day label: "4 Dec" */
export function shortDay(d: string): string {
  const [, m, dd] = d.split('-').map(Number);
  return `${dd} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}`;
}
/** nice round top for a y axis */
export function niceMax(v: number): number {
  if (v <= 5) return 5;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}
