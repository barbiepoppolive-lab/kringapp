/**
 * Visitor first-visit flow (8 Dec 2026, conversion revamp). Pure helpers, no React.
 * - Funnel events for signed-out visitors go through kr8_log_client under kind 'join_prompt' (the only kind the server lets visitors log, m217;
 *   code ^[a-z_]{2,20}$, 12 per device per hour). Codes: visitor_view, peek, intent_gate_shown (detail = the action), signin_start (detail = method).
 *   Each code is sent once per tab session (sessionStorage), so a visitor never burns the hourly cap.
 * - The one gate: a visitor meets the sign-up sheet at a moment of intent (like, comment, post, vote, follow, say hi) or after 2 Reels / 25 s.
 *   It never opens twice in a row (GATE_GAP_MS), and the automatic opening happens once per visit.
 */
import { tx } from './tx';
export type Logger = (kind: string, code?: string, detail?: string) => void;
export const VISITOR_KIND = 'join_prompt';
export const AUTO_GATE_MS = 25000;
export const AUTO_GATE_REELS = 2;
export const GATE_GAP_MS = 4000;

export type GateWhy = 'like' | 'comment' | 'post' | 'vote' | 'follow' | 'hello' | 'save' | 'reply' | 'luck' | 'tap' | 'reels' | 'time';

const key = (c: string) => 'kr8_vf_' + c;
/** Send one visitor funnel step (once per tab session unless `every`). Never throws. */
export function visitorLog(log: Logger, code: string, detail?: string, every = false): boolean {
  try {
    if (!/^[a-z_]{2,20}$/.test(code)) return false;
    if (!every) {
      try { if (sessionStorage.getItem(key(code)) === '1') return false; sessionStorage.setItem(key(code), '1'); } catch { /* private mode: sends once per page load at worst */ }
    }
    log(VISITOR_KIND, code, detail);
    return true;
  } catch { return false; }
}

/** "12 min ago" / "3 days ago"; '' when older than a week or the date is unreadable (a stale line is worse than none). */
export function agoLine(lang: string, iso: string | undefined, now = Date.now()): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (!isFinite(t)) return '';
  const m = Math.max(1, Math.round((now - t) / 60000));
  const th = lang === 'th';
  if (m >= 7 * 24 * 60) return '';
  if (m >= 24 * 60) { const d = Math.floor(m / (24 * 60)); return th ? `${d} วันที่แล้ว` : tx("{0} {1} ago", d, d === 1 ? 'day' : 'days'); }
  if (m < 60) return th ? `${m} นาทีที่แล้ว` : tx("{0} min ago", m);
  const h = Math.round(m / 60);
  return th ? `${h} ชม.ที่แล้ว` : tx("{0} h ago", h);
}

/** the member's own face, or '' (a missing face is filled by the Reel's poster or a drawn initial: not a face) */
export const realFace = (f: { av?: string; poster?: string }): string => (f.av && f.av !== f.poster && !f.av.startsWith('data:image/svg') && !/^data:image\/svg/.test(f.av) ? f.av : '');
export interface BestReelSrc { id: string; at?: string; likes?: number; poster?: string; vPath?: string; pPath?: string; name?: string; av?: string; authorId?: string; reelPending?: boolean; v5Kind?: string; video?: string }
/** People strip: this week's best Reels. Last 7 days, a poster and a video, not pending, max 1 per member, likes plus a recency bonus; 6 to 8, or none (<4). */
export function pickBestReels<T extends BestReelSrc>(items: T[], now = Date.now()): T[] {
  const week = 7 * 86400000, seen = new Set<string>();
  const ranked = items
    .filter((f) => f.v5Kind === 'reel' && !f.reelPending && f.vPath && f.pPath && f.poster && f.at && isFinite(Date.parse(f.at)) && now - Date.parse(f.at) <= week && Date.parse(f.at) <= now + 3600000)
    .map((f) => ({ f, s: (f.likes || 0) + 6 * (1 - (now - Date.parse(f.at as string)) / week) }))
    .sort((a, b) => b.s - a.s);
  const out: T[] = [];
  for (const { f } of ranked) {
    // signed-out phones get no author id: a member is name + real face (a Reel's own poster stands in for a missing face, so it never counts)
    const who = f.authorId || `${(f.name || '').trim().toLowerCase()}|${realFace(f) || ''}`;
    if (!who || seen.has(who)) continue;
    seen.add(who); out.push(f);
    if (out.length >= 8) break;
  }
  return out.length >= 4 ? out : [];
}

/** Landing proof: the newest Reel within 7 days, one with a real face first; null (the line is hidden) when none. */
export function pickProofReel<T extends BestReelSrc & { reelPending?: boolean }>(items: T[], now = Date.now()): T | null {
  const ok = items.filter((f) => f.v5Kind === 'reel' && !f.reelPending && f.name && f.at && isFinite(Date.parse(f.at)) && now - Date.parse(f.at) < 7 * 86400000 && Date.parse(f.at) <= now + 3600000)
    .sort((a, b) => Date.parse(b.at as string) - Date.parse(a.at as string));
  return ok.find((f) => realFace(f)) || ok[0] || null;
}
