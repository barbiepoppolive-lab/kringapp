/**
 * Engagement picks (9 Dec 2026): A2 daily claim sheet, C1 "you got passed" banner, D1b Sunday last-day banner, E1 hearts recap,
 * F1 comeback gift, G1 Monday recap story. This file is only logic and words (pure, tested); the screens are in Engage9.tsx.
 * No money path of its own: A2 calls kr8_daily_claim (engage9/claim.sql, not applied: the sheet stays hidden until the server says on),
 * F1 opens the existing Luck card (kr8_luck_flip), everything else is read-only.
 * One language at a time: Thai for Thai, English for everyone else.
 */
import { tx } from './tx';
import { _resetOpenSlot, openSlotFree, takeOpenSlot } from './openGate';
import type { KxRanking } from './v5Kx';
import { bkkDate, bkkDow, pickPrize, weekIn } from './prizeRace';

// ───────── one pop-up per app open ─────────
export type PopId = 'F1' | 'G1' | 'A2' | 'E1';
/** founder order 9 Dec: comeback > Monday recap > daily claim > hearts. C1 (passed) and D1b (last day) are in-line banners and never count. */
export const POP_ORDER: readonly PopId[] = ['F1', 'G1', 'A2', 'E1'];
export function pickPopup(ready: Partial<Record<PopId, boolean>>, shownThisOpen: boolean): PopId | null {
  if (shownThisOpen) return null;
  return POP_ORDER.find((id) => !!ready[id]) ?? null;
}
/** the pop-up already shown in this app open (module memory: a new page load / app open starts empty) */
// 15 Dec: this is now the app-wide one-popup-per-open slot (openGate.ts): a tip, the photo intro or a coach mark that already showed
// this open also counts, and an Engage9 pop-up that showed keeps every other popup waiting for the next open
export const popShownThisOpen = (): boolean => !openSlotFree();
export const markPopShown = (id: PopId): void => { takeOpenSlot(`e9:${id}`); };
/** tests only */
export const _resetPopSession = (): void => { _resetOpenSlot(); };

// ───────── Bangkok days ─────────
export { bkkDate, bkkDow };
/** Monday (YYYY-MM-DD) of the Bangkok week that `now` is in */
export const mondayOf = (now: number): string => bkkDate(now - bkkDow(now) * 86400_000);
export const daysBetween = (a: string, b: string): number => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400_000);

// ───────── tiny per-member storage (all fail soft) ─────────
type Store = Pick<Storage, 'getItem' | 'setItem'> | null;
const ls = (): Store => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
export const kget = (k: string, s: Store = ls()): string => { try { return s?.getItem(k) || ''; } catch { return ''; } };
export const kset = (k: string, v: string, s: Store = ls()): void => { try { s?.setItem(k, v); } catch { /* private mode */ } };
export const key = (what: string, uid: string): string => `kr8_e9_${what}_${uid || 'guest'}`;

/** at most once per Bangkok day (C1, E1, A2) */
export const shownToday = (what: string, uid: string, now: number, s: Store = ls()): boolean => kget(key(what, uid), s) === bkkDate(now);
export const markToday = (what: string, uid: string, now: number, s: Store = ls()): void => kset(key(what, uid), bkkDate(now), s);

// ───────── F1 comeback: back after 3+ Bangkok days away ─────────
export const COMEBACK_DAYS = 3;
/** prevOpen = the last time this phone opened the app (ms, 0 = never); shownDay = the Bangkok day F1 was last shown */
export function comebackDue(prevOpen: number, now: number, shownDay: string): boolean {
  if (!prevOpen || !Number.isFinite(prevOpen)) return false;           // a brand-new member is not "coming back"
  if (shownDay === bkkDate(now)) return false;
  return daysBetween(bkkDate(prevOpen), bkkDate(now)) >= COMEBACK_DAYS;
}

// ───────── G1 Monday recap ─────────
/** first open on a Monday (Bangkok) and not shown yet this week */
export function mondayDue(now: number, shownWeek: string): boolean {
  return bkkDow(now) === 0 && shownWeek !== mondayOf(now);
}
export interface Recap { week: string; rings: number; rank: number; hearts: number; reel: { id: string | null; poster: string | null; hearts: number } | null }
/** the recap only exists for a member who earned Rings last week */
export const recapOk = (r: Recap | null | undefined): r is Recap => !!r && r.rings > 0 && r.rank > 0;
/** the Me row shows Monday to Sunday of the same week the recap belongs to (the recap's week is the week that just closed) */
export const recapRowOn = (r: Recap | null | undefined, now: number): boolean => recapOk(r) && daysBetween(r.week, mondayOf(now)) === 7;

// ───────── D1b Sunday last day ─────────
export interface LastDay { h: number; m: number; n: number; seat: 'prize' | 'rank'; rank: number }
/** Sunday (Bangkok) only, with the real clock and the real Rings gap from the weekly board. null when there is no gap to show. */
export function lastDay(r: KxRanking | null | undefined, now: number): LastDay | null {
  if (!r || bkkDow(now) !== 6) return null;
  const w = weekIn(r, now);
  if (now >= w.endsAt) return null;
  const p = pickPrize(w, now);
  if (!p || (p.kind !== 'C' && p.kind !== 'C25') || p.vals.n <= 0) return null;
  const ms = w.endsAt - now;
  const inSeat = p.kind === 'C' && w.rank != null && w.rank <= w.paid;
  return { h: Math.floor(ms / 3600_000), m: Math.floor((ms % 3600_000) / 60_000), n: p.vals.n, seat: inSeat ? 'rank' : 'prize', rank: p.vals.rank };
}

// ───────── C1 "you got passed" ─────────
export interface BoardRow { id: string; rank: number; rings: number }
export interface BoardSnap { week: string; me: number | null; rows: Record<string, number> }
export const snapOf = (week: string, rows: BoardRow[], me: number | null): BoardSnap => ({ week, me, rows: Object.fromEntries(rows.map((x) => [x.id, x.rank])) });
export interface Passer { id: string; gap: number }
/** Someone who was behind me at my last open and is ahead of me now (the one closest above me). gap = Rings they lead by (at least 1). */
export function passedBy(prev: BoardSnap | null, week: string, me: { rank: number; rings: number } | null, rows: BoardRow[], myId = ''): Passer | null {
  if (!prev || prev.week !== week || !prev.me || !me || !me.rank) return null;
  const hit = rows.filter((x) => x.id !== myId && prev.rows[x.id] != null && prev.rows[x.id] > prev.me! && x.rank < me.rank);
  if (!hit.length) return null;
  hit.sort((a, b) => b.rank - a.rank);   // the closest one above me
  return { id: hit[0].id, gap: Math.max(1, hit[0].rings - me.rings) };
}

// ───────── E1 hearts since the last visit (fallback: like counts of my own Reels on this phone) ─────────
export function heartsDelta(prev: Record<string, number> | null, now: Record<string, number>): number {
  if (!prev) return 0;
  return Object.keys(now).reduce((n, id) => n + (prev[id] != null ? Math.max(0, now[id] - prev[id]) : 0), 0);
}

// ───────── words ─────────
export type ELang = 'th' | 'en';
export const eLang = (lang: string): ELang => (lang === 'th' ? 'th' : 'en');
export const EN = {
  // A2
  a2Day: 'Day {0}', a2Sub: 'Come back tomorrow to keep going', a2Claim: 'Claim +{0}', a2Got: 'Claimed +{0}', a2Gift: 'Day 7 · +{0}', a2Err: 'Couldn’t claim. Try again.', a2Later: 'Later',
  // C1
  c1T: '{0} just passed you', c1S1: '1 Ring behind', c1S: '{0} Rings behind', c1Go: 'Post now',
  // D1b
  d1T: 'Last day · {0} left', d1S: '{0} Rings to a prize seat', d1S1: '1 Ring to a prize seat', d1R: '{0} Rings to #{1}', d1R1: '1 Ring to #{0}', d1Go: 'Post now', hLeft: '{0}h', mLeft: '{0}m',
  // E1
  e1T: '{0} people hearted your Reel', e1T1: 'Someone hearted your Reel', e1Thanks: 'Say thanks', e1Later: 'Later',
  // F1
  f1T: 'We saved you a lucky card', f1S: 'Good to see you again, {0}', f1S0: 'Good to see you again', f1Open: 'Open',
  // G1
  g1Week: '{0}’s week', g1Week0: 'Your week', g1Rings: 'Rings this week', g1Rank: '#{0} this week', g1Hearts: '{0} hearts', g1Top: 'Your top Reel', g1Share: 'Share your week',
  g1Close: 'Close', g1Row: 'Your week recap', g1RowS: '{0} Rings · #{1}', g1Saved: 'Saved. Open {0} and add it to your story', g1Pantip: 'Text copied, image saved. Paste into Pantip',
  g1Fail: 'Couldn’t make the picture. Try again.', g1Make: 'Making your card…',
  // push (C2c). Sent by the server (engage9/push.sql); kept here so the words are tested and reviewed in one place.
  pushT: 'Mango & Kaew', pushB: '{0} passed you. Mango laughed. Kaew didn’t. Fix it?',
};
export type ETx = typeof EN;
export const TH: ETx = {
  a2Day: 'วันที่ {0}', a2Sub: 'พรุ่งนี้มารับต่อนะ', a2Claim: 'รับ +{0}', a2Got: 'รับแล้ว +{0}', a2Gift: 'วันที่ 7 · +{0}', a2Err: 'รับไม่ได้ ลองอีกครั้งนะ', a2Later: 'ไว้ทีหลัง',
  c1T: '{0} แซงคุณแล้ว', c1S1: 'ตามอยู่ 1 ริง', c1S: 'ตามอยู่ {0} ริง', c1Go: 'โพสต์เลย',
  d1T: 'วันสุดท้าย · เหลือ {0}', d1S: 'อีก {0} ริงถึงที่นั่งรางวัล', d1S1: 'อีก 1 ริงถึงที่นั่งรางวัล', d1R: 'อีก {0} ริงถึงอันดับ {1}', d1R1: 'อีก 1 ริงถึงอันดับ {0}', d1Go: 'โพสต์เลย', hLeft: '{0} ชม.', mLeft: '{0} นาที',
  e1T: '{0} คนกดหัวใจรีลของคุณ', e1T1: 'มีคนกดหัวใจรีลของคุณ', e1Thanks: 'บอกขอบคุณ', e1Later: 'ไว้ก่อน',
  f1T: 'เก็บการ์ดดวงไว้ให้คุณแล้ว', f1S: 'ดีใจที่คุณกลับมานะ {0}', f1S0: 'ดีใจที่คุณกลับมานะ', f1Open: 'เปิดเลย',
  g1Week: 'สัปดาห์ของ{0}', g1Week0: 'สัปดาห์ของคุณ', g1Rings: 'ริงสัปดาห์นี้', g1Rank: 'อันดับ {0} สัปดาห์นี้', g1Hearts: '{0} หัวใจ', g1Top: 'รีลเด่นของคุณ', g1Share: 'แชร์สัปดาห์ของคุณ',
  g1Close: 'ปิด', g1Row: 'สรุปสัปดาห์ของคุณ', g1RowS: '{0} ริง · อันดับ {1}', g1Saved: 'เซฟรูปแล้ว เปิด {0} แล้วเพิ่มลงสตอรี่ได้เลย', g1Pantip: 'คัดลอกข้อความและเซฟรูปแล้ว วางในพันทิปได้เลย',
  g1Fail: 'ทำรูปไม่สำเร็จ ลองอีกครั้งนะ', g1Make: 'กำลังทำการ์ดให้…',
  pushT: 'มะม่วงกับแก้ว', pushB: '{0} แซงคุณแล้ว มะม่วงขำใหญ่ แก้วไม่ขำด้วย ไปโพสต์แก้หน่อยไหม',
};
/** 22 Dec QA: every language except Thai reads the English list through tx() (English stays English; zh/hi/ja/ko get their words) */
export const ETX: Record<ELang, ETx> = { get en() { return tx(EN); }, th: TH };
export const efmt = (s: string, ...a: Array<string | number>): string => a.reduce<string>((x, v, i) => x.split(`{${i}}`).join(String(v)), s);

/** "6h" / "45m" for the last-day clock */
export function leftWord(tx: ETx, h: number, m: number): string { return h >= 1 ? efmt(tx.hLeft, h) : efmt(tx.mLeft, Math.max(1, m)); }

// ───────── G1 share texts (Pantip is Thai by nature, so its post is always Thai) ─────────
export function pantipPost(r: Recap, link: string): string {
  return `สัปดาห์นี้ได้ ${r.rings} ริงบนกริ๊ง! ติดอันดับ ${r.rank} ในกรุงเทพ มีคนกดหัวใจให้ ${r.hearts} ครั้ง ใครชอบเที่ยวกรุงเทพมาลองเล่นด้วยกันนะ มีรางวัลทุกสัปดาห์ ${link}`;
}
export const PANTIP_NEW = 'https://pantip.com/forum/new_topic';
export const facebookShare = (link: string): string => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`;
