/**
 * Pure logic for the admin v4 Home / Visitors / Members (8 Dec 2026). English only. Tested in adminOverview.test.ts.
 * Data comes from kr8_admin_overview (m333, read only) plus the existing kr8_admin_home. Real members only; test / ghost / team accounts are already left out by the database.
 */
import { visitorSource, type VisitorRow } from './visitorSource';
import type { HomeData } from './adminHomeLogic';

export interface FunnelDay { visitors: number; joined: number; face_passed: number; first_post: number }
export interface Inviter { user_id: string; no: number | null; name: string | null }
export interface RecentMember {
  user_id: string; no: number | null; name: string | null; joined_at: string; code: string | null; verified: boolean;
  face: string | null; posted: boolean; inviter: Inviter | null;
}
export interface PrizeRow { user_id: string; no: number | null; name: string | null; rank: number; rings: number; friends: number }
export interface Overview {
  at: string; today: string; week_start: string;
  funnel: { today: FunnelDay; yesterday: FunnelDay };
  rings_daily: { t: string; n: number }[];
  recent_members: RecentMember[];
  prize_watch: { min_friends: number; places: number; rows: PrizeRow[] };
}
export function isOverview(x: unknown): x is Overview {
  const o = x as Overview | null;
  return !!o && !!o.funnel && !!o.funnel.today && !!o.funnel.yesterday && Array.isArray(o.rings_daily) && Array.isArray(o.recent_members) && !!o.prize_watch && Array.isArray(o.prize_watch.rows);
}

// ───────── Bangkok days ─────────
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** "2026-12-08": the Bangkok calendar day of an instant (Thailand is always UTC+7) */
export const bkkDay = (iso: string | number | Date): string => new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 10);
export const bkkHour = (now: number): number => new Date(now + 7 * 3600e3).getUTCHours();
/** "today", "yesterday" or "on Sunday" */
export function dayWord(day: string, today: string): string {
  if (day === today) return 'today';
  const t = Date.parse(`${today}T00:00:00Z`); const d = Date.parse(`${day}T00:00:00Z`);
  const diff = Math.round((t - d) / 86400e3);
  if (diff === 1) return 'yesterday';
  return `on ${DOW[new Date(d).getUTCDay()]}`;
}

// ───────── funnel ─────────
export interface FunnelStep { key: 'visited' | 'joined' | 'face' | 'post'; label: string; today: number; yesterday: number; caption: string }
const people = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** the four steps with the drop between steps said in plain words */
export function funnelSteps(f: Overview['funnel']): FunnelStep[] {
  const t = f.today; const y = f.yesterday;
  return [
    { key: 'visited', label: 'Visited', today: t.visitors, yesterday: y.visitors, caption: 'new visitors, not yet members' },
    { key: 'joined', label: 'Joined', today: t.joined, yesterday: y.joined, caption: t.visitors <= 0 ? 'no visitors yet' : t.joined >= t.visitors ? `all ${t.visitors} visitors joined` : `${t.visitors - t.joined} of ${t.visitors} visitors left without joining` },
    { key: 'face', label: 'Passed face check', today: t.face_passed, yesterday: y.face_passed, caption: t.joined <= 0 ? 'nobody joined yet' : t.face_passed >= t.joined ? `all ${people(t.joined, 'new member', 'new members')} through` : `${t.joined - t.face_passed} of ${t.joined} new members not through yet` },
    { key: 'post', label: 'Made a first post', today: t.first_post, yesterday: y.first_post, caption: t.joined <= 0 ? 'nobody joined yet' : t.first_post >= t.joined ? `all ${people(t.joined, 'new member', 'new members')} posted` : `${t.joined - t.first_post} of ${t.joined} new members have not posted` },
  ];
}

// ───────── visitor sources by day ─────────
export interface SrcDay { label: string; today: number; avg: number; days: number }
/** per source: visits today vs the average of the 6 days before (rows come from kr8_admin_home(7)) */
export function sourceDays(rows: VisitorRow[], today: string): SrcDay[] {
  const m = new Map<string, { today: number; before: number }>();
  for (const r of rows) {
    const d = bkkDay(r.at); if (d > today) continue;
    const label = visitorSource(r.ref, r.referrer).label;
    const e = m.get(label) || { today: 0, before: 0 };
    if (d === today) e.today++; else e.before++;
    m.set(label, e);
  }
  return [...m.entries()].map(([label, e]) => ({ label, today: e.today, avg: e.before / 6, days: 6 }));
}

// ───────── alerts ─────────
export interface DraftSpec { member: { user_id: string; no: number | null; name: string | null }; th: string; en: string }
export interface Alert {
  id: string; weight: number; text: string;
  action: { label: string; href?: string; draft?: DraftSpec };
}
export interface AlertInput {
  ov: Overview; visitorRows: VisitorRow[]; inboxOpen: number | null; inboxByKind?: Partial<Record<string, number>>; now: number;
}
/** the Thai thank-you the Kring Team draft carries, and its English (he reads English only; the member gets Thai) */
export function thankYouDraft(m: { user_id: string; no: number | null; name: string | null }, n: number): DraftSpec {
  return {
    member: m,
    th: `สวัสดีครับ ทีมกริ๊งเองครับ! ขอบคุณที่ชวนเพื่อน ๆ มาร่วมกริ๊งเยอะมากเลยครับ ตอนนี้มี ${n} คนเข้ามาผ่านลิงก์ของคุณ ชุมชนของเราคึกคักขึ้นเยอะเพราะคุณ ขอบคุณจริง ๆ ครับ 🙏`,
    en: `Hi, Kring Team here! Thank you for inviting so many friends to Kring. ${n} people have joined through your link, and our community is livelier because of you. Thank you so much.`,
  };
}

export const INVITE_MIN = 3;       // one member brought this many people in one day
export const SPIKE_X = 3;          // a source is this many times its normal day
export const SPIKE_MIN = 5;        // ... and has at least this many visits today
export const DIED_MIN_AVG = 8;     // a source normally brings at least this many a day ...
export const DIED_AFTER_HOUR = 18; // ... and has brought (almost) none by this Bangkok hour
export const FACE_MIN_JOINED = 5;  // enough people joined to judge ...
export const FACE_MAX_RATE = 0.5;  // ... and fewer than half passed the face check
export const WINDOW_DAYS = 3;      // invite and face-check rules look at today + the 2 days before

const passed = (m: RecentMember) => m.face === 'approved' || m.verified;

/** rule 1: one member invited 3+ people in one day (looks at the last 3 Bangkok days, newest day first) */
export function inviteAlerts(ov: Overview): Alert[] {
  const days = new Set<string>(); for (let i = 0; i < WINDOW_DAYS; i++) days.add(bkkDay(Date.parse(`${ov.today}T12:00:00Z`) - i * 86400e3));
  const by = new Map<string, { inv: Inviter; day: string; list: RecentMember[] }>();
  for (const m of ov.recent_members) {
    if (!m.inviter) continue;
    const d = bkkDay(m.joined_at); if (!days.has(d)) continue;
    const k = `${m.inviter.no}|${d}`;
    const e = by.get(k) || { inv: m.inviter, day: d, list: [] }; e.list.push(m); by.set(k, e);
  }
  return [...by.values()].filter((e) => e.list.length >= INVITE_MIN).sort((a, b) => b.day.localeCompare(a.day) || b.list.length - a.list.length).map((e) => {
    const ok = e.list.filter(passed).length;
    const who = `#${e.inv.no ?? '?'}${e.inv.name ? ` ${e.inv.name}` : ''}`;
    return {
      id: `invite:${e.inv.no}:${e.day}`, weight: 90 + Math.min(e.list.length, 20) / 100,
      text: `${who} brought ${e.list.length} people ${dayWord(e.day, ov.today)}, ${ok} passed the face check`,
      action: { label: 'Send thank-you', draft: thankYouDraft(e.inv, e.list.length) },
    };
  });
}

/** rule 2: a visitor source spiked (3x its normal day) or died (a regular source brought almost nothing today) */
export function sourceAlerts(rows: VisitorRow[], ov: Overview, now: number): Alert[] {
  const out: Alert[] = [];
  for (const s of sourceDays(rows, ov.today)) {
    if (s.today >= SPIKE_MIN && s.avg > 0 && s.today >= SPIKE_X * s.avg && !/^Direct/.test(s.label)) {
      out.push({ id: `spike:${s.label}`, weight: 70 + s.today / 1000, text: `${s.label} brought ${s.today} visitors today, ${Math.round(s.today / s.avg)}× its normal day`, action: { label: 'See visitors', href: '#visitors' } });
    } else if (s.today >= SPIKE_MIN && s.avg === 0 && !/^Direct/.test(s.label)) {
      out.push({ id: `new:${s.label}`, weight: 65 + s.today / 1000, text: `${s.label} is new today: ${s.today} visitors, none on the days before`, action: { label: 'See visitors', href: '#visitors' } });
    } else if (s.avg >= DIED_MIN_AVG && s.today <= s.avg * 0.1 && bkkHour(now) >= DIED_AFTER_HOUR) {
      out.push({ id: `died:${s.label}`, weight: 60, text: `${s.label} went quiet: ${s.today} today, normally about ${Math.round(s.avg)} a day`, action: { label: 'See visitors', href: '#visitors' } });
    }
  }
  return out.sort((a, b) => b.weight - a.weight);
}

/** rule 3: many joined but few passed the face check (last 3 Bangkok days) */
export function faceAlert(ov: Overview): Alert | null {
  const days = new Set<string>(); for (let i = 0; i < WINDOW_DAYS; i++) days.add(bkkDay(Date.parse(`${ov.today}T12:00:00Z`) - i * 86400e3));
  const list = ov.recent_members.filter((m) => days.has(bkkDay(m.joined_at)));
  const ok = list.filter(passed).length;
  if (list.length < FACE_MIN_JOINED || ok / list.length >= FACE_MAX_RATE) return null;
  return { id: 'facegap', weight: 80, text: `${list.length} joined in 3 days, only ${ok} passed the face check`, action: { label: 'See who is stuck', href: '#members/stuck' } };
}

/** rule 4: a top-3 member this week has fewer active friends than the prize needs */
export function prizeAlert(ov: Overview, now: number): Alert | null {
  const need = ov.prize_watch.min_friends;
  const top = ov.prize_watch.rows.filter((r) => r.rank <= 3 && r.friends < need);
  if (!top.length) return null;
  const left = Math.max(0, Math.ceil((Date.parse(ov.week_start) + 7 * 86400e3 - now) / 86400e3));
  const first = top[0];
  const text = top.length === 1
    ? `#${first.no} ${first.name || ''} leads the board with ${first.rings} Rings but has ${first.friends} of ${need} active friends`.replace('  ', ' ')
    : `${top.length} of the top 3 have fewer than ${need} active friends, so they get no prize as things stand`;
  return { id: 'prizegate', weight: 75, text: `${text} · ${left} day${left === 1 ? '' : 's'} left`, action: { label: 'Open prizes', href: '#prizes/board' } };
}

/** rule 5: cases waiting in the Inbox (paused accounts, same-phone cases, held prizes, Reels to look at) */
export function inboxAlert(open: number | null, byKind?: Partial<Record<string, number>>): Alert | null {
  if (!open) return null;
  const ph = byKind?.phone || 0;
  if (ph > 0) return { id: 'inbox', weight: 88, text: `${ph} ${ph === 1 ? 'phone has' : 'phones have'} many accounts${open > ph ? ` · ${open - ph} other case${open - ph === 1 ? '' : 's'} waiting` : ''}`, action: { label: 'Open Inbox', href: '#inbox/phone' } };
  return { id: 'inbox', weight: 85, text: `${open} ${open === 1 ? 'case is' : 'cases are'} waiting in the Inbox`, action: { label: 'Open Inbox', href: '#inbox' } };
}

/** 2 to 4 lines, strongest first, never two of the same kind except the first two invite cases */
export function worthKnowing(i: AlertInput): Alert[] {
  const all: Alert[] = [...inviteAlerts(i.ov).slice(0, 2), ...sourceAlerts(i.visitorRows, i.ov, i.now).slice(0, 2)];
  const f = faceAlert(i.ov); if (f) all.push(f);
  const p = prizeAlert(i.ov, i.now); if (p) all.push(p);
  const b = inboxAlert(i.inboxOpen, i.inboxByKind); if (b) all.push(b);
  return all.sort((a, b2) => b2.weight - a.weight).slice(0, 4);
}

// ───────── visitors by source with how many joined ─────────
export interface SourceRow { label: string; visitors: number; joined: number }
/** each source with its visitors and how many members signed up through that link code (a member with no code counts as Direct) */
export function sourceConversion(rows: VisitorRow[], joined: RecentMember[], sinceDay: string | null): SourceRow[] {
  const m = new Map<string, SourceRow>();
  const get = (l: string) => { let e = m.get(l); if (!e) { e = { label: l, visitors: 0, joined: 0 }; m.set(l, e); } return e; };
  for (const r of rows) { if (sinceDay && bkkDay(r.at) < sinceDay) continue; get(visitorSource(r.ref, r.referrer).label).visitors++; }
  for (const j of joined) { if (sinceDay && bkkDay(j.joined_at) < sinceDay) continue; get(visitorSource(j.code, null).label).joined++; }
  return [...m.values()].sort((a, b) => b.visitors - a.visitors || b.joined - a.joined || a.label.localeCompare(b.label));
}
export const pct = (n: number, of: number): string => (of > 0 ? `${Math.round((n / of) * 100)}%` : '–');

/** "who invited them" in plain words */
export function invitedBy(m: Pick<RecentMember, 'code' | 'inviter'>): string {
  if (m.inviter) return `invited by #${m.inviter.no}${m.inviter.name ? ` ${m.inviter.name}` : ''}`;
  if (!m.code) return 'came on their own';
  const l = visitorSource(m.code, null).label;
  return /^Invite from member/.test(l) ? l.toLowerCase() : `from ${l}`;
}
export const isStuck = (m: Pick<RecentMember, 'face' | 'verified'>): boolean => m.face !== 'approved' && !m.verified;

export type { HomeData };
