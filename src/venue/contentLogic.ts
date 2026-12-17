/**
 * Admin "Content" review gate (15 Dec, m420): pure logic for the cards, kept apart from the DOM so it can be tested.
 * Rows come from kr8_admin_content_list (table kr8_content_queue). English only (admin rule); Thai captions always
 * carry the English meaning directly under them.
 */

export type ContentStatus = 'review' | 'approved' | 'change' | 'dropped' | 'posted' | 'held' | 'failed';
export type MediaItem = { kind: 'video' | 'image'; path: string; role?: string };
export type PostedResult = { ok: boolean; link?: string | null; error?: string | null; at?: string };
export type ContentRow = {
  id: string; day: string; slot: number; slot_time: string; format: 'reel' | 'carousel'; title_en: string;
  caption_th: string; caption_en: string; stage: string | null; why_en: string | null; media: MediaItem[]; cover_path: string | null;
  platforms: string[]; status: ContentStatus; status_reason: string | null; founder_note: string | null; decided_at: string | null;
  posted: Record<string, PostedResult>; created_at: string;
};

export const BUCKET = 'kr8-content';
export const QUICK_CHIPS = ['Hook weak', 'Wrong clip', 'Fix text', 'Not Bangkok'] as const;
export const NOTE_MAX = 500;
export const DAYS_BACK = 7;
export const EMPTY_TEXT = 'No pieces yet for today. They arrive by 09:30 Bangkok.';

const DAY_MS = 86_400_000;
/** Bangkok calendar day (UTC+7, no daylight saving) as YYYY-MM-DD. */
export const bkkDay = (now: number = Date.now()) => new Date(now + 7 * 3600_000).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY_MS).toISOString().slice(0, 10);

/** Tomorrow (first, so the founder can review ahead), then today + the 7 days before it, newest first, with short English labels. */
export function dayOptions(now: number = Date.now()): { day: string; label: string }[] {
  const today = bkkDay(now);
  const back = Array.from({ length: DAYS_BACK + 1 }, (_, i) => {
    const day = addDays(today, -i);
    const label = i === 0 ? 'Today' : i === 1 ? 'Yesterday'
      : new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
    return { day, label };
  });
  return [{ day: addDays(today, 1), label: 'Tomorrow' }, ...back];
}
/** Bangkok date of tomorrow (the day the content machine fills in the evening before). */
export const tomorrowDay = (now: number = Date.now()) => addDays(bkkDay(now), 1);
/** Chip text for a day: "Tomorrow · 3" when pieces wait for review there, else just the label. */
export const dayChipLabel = (label: string, waiting: number | null | undefined) => (waiting && waiting > 0 ? `${label} · ${waiting}` : label);
/** A day from the address bar is used only when it is one of the 9 days shown (tomorrow + today + 7 back). Today stays the default. */
export function pickDay(asked: string | undefined, now: number = Date.now()): string {
  return asked && dayOptions(now).some((d) => d.day === asked) ? asked : bkkDay(now);
}

const hm = (iso: string, tz: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false });
/** "11:00 Bangkok · 09:30 India" */
export function slotLine(iso: string): string {
  if (!iso || Number.isNaN(Date.parse(iso))) return 'No slot time';
  return `${hm(iso, 'Asia/Bangkok')} Bangkok · ${hm(iso, 'Asia/Kolkata')} India`;
}

/**
 * What the founder should see now. The publisher turns review/change rows into 'held' only when it runs; the card
 * shows them as held as soon as the slot time passes, so a piece never looks approvable-on-time when it is not.
 */
export function shownStatus(r: Pick<ContentRow, 'status' | 'slot_time' | 'status_reason'>, now: number = Date.now()): { status: ContentStatus; reason: string | null } {
  if ((r.status === 'review' || r.status === 'change') && Date.parse(r.slot_time) <= now) {
    return { status: 'held', reason: r.status === 'change' ? 'Change asked, new version not approved by slot time' : 'Not approved by slot time' };
  }
  if (r.status === 'held') return { status: 'held', reason: r.status_reason || 'Not approved by slot time' };
  if (r.status === 'failed') return { status: 'failed', reason: r.status_reason || 'Posting failed' };
  return { status: r.status, reason: null };
}

export const CHIP: Record<ContentStatus, { label: string; cls: string }> = {
  review: { label: 'To review', cls: 'p' }, approved: { label: 'Approved', cls: 'g' }, change: { label: 'Change asked', cls: 'a' },
  dropped: { label: 'Dropped', cls: '' }, posted: { label: 'Posted', cls: 'g' }, held: { label: 'Held · not posted', cls: 'r' }, failed: { label: 'Failed', cls: 'r' },
};

/** Which buttons a card shows. Posted pieces are final. A held or failed piece approved now posts on the next publisher run. */
export function actionsFor(status: ContentStatus): ('approve' | 'change' | 'drop')[] {
  switch (status) {
    case 'posted': return [];
    case 'approved': return ['change', 'drop'];
    case 'dropped': return ['approve'];
    case 'change': return ['approve', 'drop'];
    default: return ['approve', 'change', 'drop'];
  }
}
export const approveLabel = (status: ContentStatus) => (status === 'held' || status === 'failed' ? 'Approve · post now' : status === 'dropped' ? 'Bring back · approve' : 'Approve');

/** Same rule as kr8_admin_content_approve_all: still in review and its slot time not passed. */
export const approvable = (rows: ContentRow[], now: number = Date.now()) =>
  rows.filter((r) => r.status === 'review' && Date.parse(r.slot_time) > now);

/** Reel: the video with the cover as poster. Carousel: the slides (images) to swipe; the slideshow video is a fallback. */
export function mediaPlan(r: Pick<ContentRow, 'format' | 'media' | 'cover_path'>):
  { kind: 'video'; video: string; poster: string | null } | { kind: 'slides'; slides: string[]; video: string | null } | { kind: 'none' } {
  const media = Array.isArray(r.media) ? r.media.filter((m) => m && typeof m.path === 'string' && m.path) : [];
  const videos = media.filter((m) => m.kind === 'video');
  const images = media.filter((m) => m.kind === 'image').map((m) => m.path);
  if (r.format === 'carousel') {
    if (images.length) return { kind: 'slides', slides: images, video: videos[0]?.path || null };
    if (videos.length) return { kind: 'video', video: videos[0].path, poster: r.cover_path };
    return { kind: 'none' };
  }
  const main = videos.find((v) => v.role !== 'slideshow') || videos[0];
  if (main) return { kind: 'video', video: main.path, poster: r.cover_path };
  if (images.length) return { kind: 'slides', slides: images, video: null };
  return { kind: 'none' };
}
/** Every storage path one day needs signed (cover + media), without repeats. */
export const pathsToSign = (rows: ContentRow[]) =>
  [...new Set(rows.flatMap((r) => [r.cover_path, ...(Array.isArray(r.media) ? r.media.map((m) => m?.path) : [])]).filter((p): p is string => !!p))];

/**
 * Thai caption with the English meaning directly under it: line by line when both have the same number of lines,
 * otherwise the whole Thai block, then the whole English block.
 */
export function captionPairs(th: string, en: string): { th: string; en: string }[] {
  const split = (s: string) => (s || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const t = split(th); const e = split(en);
  if (!t.length && !e.length) return [];
  if (t.length === e.length) return t.map((x, i) => ({ th: x, en: e[i] }));
  return [{ th: t.join('\n'), en: e.length ? e.join('\n') : '(English meaning missing)' }];
}

const PLATFORM: Record<string, string> = {
  instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube Shorts', x: 'X', facebook: 'Facebook', threads: 'Threads', line: 'LINE', lemon8: 'Lemon8', pantip: 'Pantip',
};
export const platformName = (p: string) => PLATFORM[p] || p;
/** "Instagram ✓ · TikTok ✗" once something was tried, else plain names. */
export function platformLine(r: Pick<ContentRow, 'platforms' | 'posted'>): string {
  const posted = r.posted && typeof r.posted === 'object' ? r.posted : {};
  return (r.platforms || []).map((p) => platformName(p) + (posted[p] ? (posted[p].ok ? ' ✓' : ' ✗') : '')).join(' · ') || 'No platforms set';
}

/** Tapping a quick chip adds it to the note, tapping again takes it out. */
export function toggleChip(note: string, chip: string): string {
  const parts = note.split(/\s*·\s*/).map((x) => x.trim()).filter(Boolean);
  const has = parts.includes(chip);
  const next = has ? parts.filter((x) => x !== chip) : [...parts, chip];
  return next.join(' · ').slice(0, NOTE_MAX);
}
export function noteProblem(note: string): string | null {
  const n = note.trim();
  if (!n) return 'Write a short note or tap a chip';
  if (n.length > NOTE_MAX) return `Keep it under ${NOTE_MAX} characters`;
  return null;
}

const ERR: Record<string, string> = {
  KR8_ADMIN_ONLY: 'This account is not an admin', KR8_CONTENT_BAD_DAY: 'That day is out of range', KR8_CONTENT_NOT_FOUND: 'This piece is gone',
  KR8_CONTENT_BAD_ACTION: 'Unknown action', KR8_CONTENT_NOTE_REQUIRED: 'Write a short note for the change', KR8_CONTENT_NOTE_LONG: 'Note too long (500 max)',
  KR8_CONTENT_ALREADY_POSTED: 'Already posted · cannot change it now',
};
export function contentErr(e: unknown): string {
  const m = String((e as Error)?.message || e);
  if (/unauthenticated/i.test(m)) return 'Signed out · sign in again';
  if (/kr8_admin_content_list|function .* does not exist|PGRST202/i.test(m)) return 'Content review needs database update m420';
  const k = (m.match(/KR8_[A-Z_]+/) || [''])[0];
  return ERR[k] || 'Failed: ' + m;
}

/** Count for the Needs you card: pieces still waiting for a decision before their slot. */
export const waitingCount = (rows: ContentRow[], now: number = Date.now()) => approvable(rows, now).length;
