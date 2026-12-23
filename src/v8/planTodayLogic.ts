/**
 * 17 Dec 2026 (founder yes 23:05, m461): "A · Plan chip" + "#4 Today near you". Pure logic + the RPC calls, kept apart from the screens
 * so it can be tested. A plan = a member-created go-together event linked to her Reel (kind 'plan'); joining reuses kr8_go_join and the
 * group screen. One language at a time: every label takes `th`.
 */
import { tx, dateLoc } from './tx';
export interface PlanFace { user_id: string; first_name: string; photo: string | null; clear?: boolean }
export interface PlanCard {
  slug: string; post_id: string | null; pick_id: string | null; at: string; spots: number; women_only: boolean; place_en: string; place_th: string;
  mine: boolean; joined: boolean; going: number; host: PlanFace | null; faces: PlanFace[];
}
export interface TodayPick {
  id: string; area: string; title_th: string; title_en: string; venue_th: string; venue_en: string; lat: number | null; lng: number | null; maps_url: string | null;
  start_time: string | null; end_time: string | null; time_th: string | null; time_en: string | null; price_th: string | null; price_en: string | null;
  tip_by: 'kaew' | 'mango'; tip_th: string; tip_en: string; photo_path: string | null; plan: PlanCard | null;
}
export interface TodayList { day: string; area: string; picks: TodayPick[]; plans: { n: number; faces: PlanFace[] } | null }
export type PlanWhen = 'tonight' | 'tomorrow' | 'day' | 'pick';
export interface PlanPickRef { id: string; venue_en: string; venue_th: string }
export interface PlanDraft { on: boolean; when: PlanWhen; at: string; spots: number; women: boolean; pick: PlanPickRef | null }

export const SPOTS_MIN = 2;
export const SPOTS_MAX = 10;
export const clampSpots = (n: number) => Math.min(SPOTS_MAX, Math.max(SPOTS_MIN, Math.round(Number.isFinite(n) ? n : 3)));
const H = 3600_000;
const BKK = 7 * H;
const SUPA = (((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_SUPABASE_URL) || 'https://pedxoxpammnyfnizljyj.supabase.co').replace(/\/$/, '');

/** Bangkok calendar date (YYYY-MM-DD) and the parts of a moment. */
export const bkkDate = (ms: number) => new Date(ms + BKK).toISOString().slice(0, 10);
const bkkHour = (ms: number) => new Date(ms + BKK).getUTCHours() + new Date(ms + BKK).getUTCMinutes() / 60;
const bkkDow = (ms: number) => new Date(ms + BKK).getUTCDay();
/** A Bangkok wall-clock time on a Bangkok date, as an ISO instant. */
export const atBkk = (day: string, hh: number, mm = 0) => new Date(Date.parse(`${day}T00:00:00Z`) + (hh * 60 + mm) * 60_000 - BKK).toISOString();
const addDay = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 24 * H).toISOString().slice(0, 10);

/** The coming weekend day for the "a day" chip: Saturday, or Sunday when today is Saturday (never today). */
export function weekendDay(now: number = Date.now()): string {
  const dow = bkkDow(now); const today = bkkDate(now);
  const ahead = dow === 6 ? 1 : (6 - dow + 7) % 7 || 7;
  return addDay(today, ahead);
}
/** Default time for each When chip. Tonight = 7 pm (or the next half hour when it is already evening). */
export function whenAt(w: Exclude<PlanWhen, 'pick'>, now: number = Date.now()): string {
  const today = bkkDate(now);
  if (w === 'tonight') {
    if (bkkHour(now) < 18.5) return atBkk(today, 19);
    const next = Math.ceil((now + 45 * 60_000) / (30 * 60_000)) * 30 * 60_000;
    return bkkDate(next) === today ? new Date(next).toISOString() : atBkk(today, 23, 30);
  }
  if (w === 'tomorrow') return atBkk(addDay(today, 1), 19);
  return atBkk(weekendDay(now), 10);
}
const clock = (iso: string, th: boolean) => {
  const d = new Date(Date.parse(iso) + BKK); const h = d.getUTCHours(); const m = d.getUTCMinutes();
  if (th) return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  const h12 = h % 12 || 12; return `${h12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}`;
};
const DOW_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DOW_TH = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
/** "Tonight 7 pm" / "Tomorrow 7 pm" / "Sat 6 am" (Thai: "คืนนี้ 19:00" / "พรุ่งนี้ 19:00" / "ส. 06:00"). */
export function planWhenLabel(th: boolean, iso: string, now: number = Date.now()): string {
  const t = Date.parse(iso); if (!Number.isFinite(t)) return '';
  const d = bkkDate(t); const today = bkkDate(now);
  const day = d === today ? (bkkHour(t) >= 17 ? (th ? 'คืนนี้' : tx('Tonight')) : (th ? 'วันนี้' : tx('Today')))
    : d === addDay(today, 1) ? (th ? 'พรุ่งนี้' : tx('Tomorrow')) : (th ? DOW_TH : tx(DOW_EN))[bkkDow(t)];
  return `${day} ${clock(iso, th)}`;
}
/** Chip label for the 3rd When chip ("Sat"). */
export const dayChipLabel = (th: boolean, now: number = Date.now()) => (th ? DOW_TH : tx(DOW_EN))[bkkDow(Date.parse(weekendDay(now) + 'T05:00:00Z'))];
/** datetime-local value (Bangkok wall clock) <-> ISO */
export const toLocalInput = (iso: string) => new Date(Date.parse(iso) + BKK).toISOString().slice(0, 16);
export const fromLocalInput = (v: string) => { if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return ''; const t = Date.parse(`${v}:00Z`); return Number.isFinite(t) ? new Date(t - BKK).toISOString() : ''; };
/** What the server accepts: from 30 min ago to 7 days ahead. */
export const planTimeOk = (iso: string, now: number = Date.now()) => { const t = Date.parse(iso); return Number.isFinite(t) && t > now - 30 * 60_000 && t < now + 7 * 24 * H; };

export function newPlanDraft(now: number = Date.now()): PlanDraft { return { on: false, when: 'tonight', at: whenAt('tonight', now), spots: 3, women: false, pick: null }; }
/** "Make it a plan" from a Today pick: place + its start time (today), Plan chip on. */
export function draftFromPick(p: TodayPick, now: number = Date.now()): PlanDraft {
  const today = bkkDate(now);
  const [hh, mm] = (p.start_time || '19:00').split(':').map((x) => parseInt(x, 10));
  let at = atBkk(today, Number.isFinite(hh) ? hh : 19, Number.isFinite(mm) ? mm : 0);
  // already started: meet in the next half hour instead (still inside the event)
  if (Date.parse(at) < now) at = new Date(Math.ceil((now + 30 * 60_000) / (30 * 60_000)) * 30 * 60_000).toISOString();
  return { on: true, when: 'pick', at, spots: 3, women: false, pick: { id: p.id, venue_en: p.venue_en, venue_th: p.venue_th } };
}

export const spotsLeft = (c: PlanCard) => Math.max(0, (c.spots || 0) - (c.going || 0));
/** "📍 Lumpini Park · Sat 6 am" */
export const planLineText = (th: boolean, c: PlanCard, now: number = Date.now()) => `${th ? c.place_th || c.place_en : c.place_en} · ${planWhenLabel(th, c.at, now)}`;
/** "June is going · 2 spots" */
export function pickPlanText(th: boolean, c: PlanCard): string {
  const n = spotsLeft(c); const nm = c.host?.first_name || (th ? 'สมาชิก' : tx('A member'));
  if (c.mine) return th ? `แผนของคุณ · ว่างอีก ${n} ที่` : tx("Your plan · {0} spot{1} left", n, n === 1 ? '' : 's');
  return th ? `${nm} จะไป · ว่างอีก ${n} ที่` : tx("{0} is going · {1} spot{2}", nm, n, n === 1 ? '' : 's');
}
export function photoSrc(path: string | null | undefined): string {
  if (!path) return '/assets/hoods/bangkok.webp';
  if (path.startsWith('/') || /^https:\/\//.test(path)) return path;
  return `${SUPA}/storage/v1/object/public/kr8-venue-photos/${path.split('/').map(encodeURIComponent).join('/')}`;
}
/** Google Maps directions to the pick (the stored link, else lat/lng, else the venue name). */
export function mapsDir(p: Pick<TodayPick, 'maps_url' | 'lat' | 'lng' | 'venue_en'>): string {
  if (p.maps_url && /^https:\/\//.test(p.maps_url)) return p.maps_url;
  const dest = p.lat != null && p.lng != null ? `${p.lat},${p.lng}` : `${p.venue_en}, Bangkok`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}
export const AREA_LABEL: Record<string, { en: string; th: string }> = {
  siam: { en: 'Siam', th: 'สยาม' }, riverside: { en: 'Riverside', th: 'ริมแม่น้ำ' }, chinatown: { en: 'Chinatown', th: 'เยาวราช' }, sukhumvit: { en: 'Sukhumvit', th: 'สุขุมวิท' },
};
export const areaLabel = (th: boolean, a: string) => (AREA_LABEL[a] ? (th ? AREA_LABEL[a].th : tx(AREA_LABEL[a].en)) : (th ? 'กรุงเทพฯ' : tx('Bangkok')));
/** "Fri 18 Dec · 3 picks" */
export function todaySub(th: boolean, day: string, n: number): string {
  const d = new Date(`${day}T05:00:00Z`);
  const ds = new Intl.DateTimeFormat((th ? 'th-TH' : dateLoc()), { timeZone: 'Asia/Bangkok', weekday: 'short', day: 'numeric', month: 'short' }).format(d);
  if (!n) return ds;
  return th ? `${ds} · ${n} ที่น่าไป` : tx("{0} · {1} pick{2}", ds, n, n === 1 ? '' : 's');
}

const ERR: Record<string, [string, string]> = {
  KR8_NEED_FACE: ['Do the quick face check first.', 'สแกนหน้าแป๊บเดียวก่อนนะ'],
  KR8_WOMEN_ONLY_NA: ['This plan is for women only.', 'แผนนี้สำหรับผู้หญิงเท่านั้น'],
  KR8_PLAN_FULL: ['This plan is full.', 'แผนนี้เต็มแล้ว'],
  KR8_PLAN_ONE_A_DAY: ['One plan a day. Your Reel is posted without a plan.', 'ลงแผนได้วันละ 1 แผน คลิปของคุณโพสต์แล้วแบบไม่มีแผน'],
  KR8_PLAN_PLACE: ['Pick a public place for your plan.', 'เลือกสถานที่สาธารณะสำหรับแผนก่อน'],
  KR8_PLAN_TIME: ['Pick a time in the next 7 days.', 'เลือกเวลาภายใน 7 วันข้างหน้า'],
  KR8_PLAN_SPOTS: ['Spots: 2 to 10.', 'จำนวนคน 2 ถึง 10'],
  KR8_PLAN_NO_TOURS: ['Plans are meet-ups, not guided tours.', 'แผนคือการนัดเจอกัน ไม่ใช่ทัวร์นำเที่ยว'],
  KR8_NO_EVENT: ['This plan has ended.', 'แผนนี้จบไปแล้ว'],
};
export function planErr(th: boolean, e: unknown): string {
  const m = String((e as { message?: string })?.message || e || '');
  for (const k of Object.keys(ERR)) if (m.includes(k)) return ERR[k][th ? 1 : 0];
  return th ? 'ยังทำไม่ได้ ลองใหม่อีกครั้งนะ' : tx('That didn’t work. Try again.');
}

// ───────── RPC (lazy client, same as PeopleStories) ─────────
const lib = () => import('./v5Live');
async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const c = await (await lib()).v5Client();
  const r = await c.rpc(fn, args);
  if (r.error) throw r.error;
  return r.data as T;
}
/** 21 Dec (speed fix 6): the last Today list is kept on the phone, so with no signal Today (and Tools behind it) still opens with
 *  the last picks the member saw; online it is always the fresh list. Only the all-Bangkok list is kept. */
const TODAY_KEY = 'kr8.today.last';
export const todayList = (area?: string | null) => rpc<TodayList>('kr8_today_list', { p_area: area || null })
  .then((r) => {
    const ok = r && Array.isArray(r.picks) ? r : null;
    if (ok && !area) { try { localStorage.setItem(TODAY_KEY, JSON.stringify(ok)); } catch { /* full or private */ } }
    return ok;
  })
  .catch((e) => {
    if (!area && typeof navigator !== 'undefined' && navigator.onLine === false) {
      try { const k = JSON.parse(localStorage.getItem(TODAY_KEY) || 'null') as TodayList | null; if (k && Array.isArray(k.picks)) return k; } catch { /* bad copy */ }
    }
    throw e;
  });
/** 23 Dec (guest entry, m471): the day's picks for a signed-out guest. The server sends no member plans, names or faces, and nothing is
 *  kept on the phone. Throws while the function is not on the database; the board then opens without the events tile. */
export const todayListGuest = () => rpc<TodayList>('kr8_today_list_guest', { p_area: null }).then((r) => (r && Array.isArray(r.picks) ? r : null));
export const plansForPosts = (ids: string[]) => rpc<PlanCard[]>('kr8_plan_for_posts', { p_ids: ids.slice(0, 60) }).then((r) => (Array.isArray(r) ? r : []));
export const planCreate = (post: string, d: PlanDraft, placeId: string | null) => rpc<{ slug: string }>('kr8_plan_create', {
  p_post: post, p_place: d.pick ? null : placeId, p_pick: d.pick ? d.pick.id : null, p_at: d.at, p_spots: clampSpots(d.spots), p_women_only: !!d.women,
});
export const planJoin = (c: PlanCard) => rpc<unknown>('kr8_go_join', { p_slug: c.slug, p_tags: [], p_women_only: !!c.women_only, p_home: false });
