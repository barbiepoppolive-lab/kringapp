import { tx } from './tx';
/**
 * Daily rules v2 switch for the screens OUTSIDE the race board (13 Dec audit fix 12): kr8_rings_config.daily_rules_v2 = 1, read through
 * kr8_rings_rules (granted to anon, so signed-out screens see it too). Until the switch is on every old weekly line stays exactly as it is.
 * The last answer is kept on this phone (same key the board uses), so the second visit paints with it at once.
 * Also the one cash-out minimum every screen shows: the server's rv_cashout_min (kr8_rv_rules.cashout_min_thb); ฿100 until it answers.
 */
import { useEffect, useState } from 'react';
import { kxRules } from './v5Kx';
import { withTimeout } from './camGuard';
import { d2Peek, d2Save, d2Unknown } from './daily2';
import { v3Rules } from './soiApi';

export const D2_KEY = 'daily_rules_v2';
// patch13 (15 Dec, slow-Android fault B): nothing saved yet = today's live rule (daily rules v2 on since 14 Dec), never the old weekly lines
let D2_DEFAULT = (import.meta as unknown as { env?: { MODE?: string } }).env?.MODE !== 'test';   // unit tests keep the old start
export function d2DefaultForTest(on: boolean): void { D2_DEFAULT = on; }
const unknownOn = (): boolean => D2_DEFAULT && d2Unknown();
let now: boolean = d2Peek() || unknownOn();
let live: Promise<boolean> | null = null;
const subs = new Set<(on: boolean) => void>();

export const d2On = (): boolean => now;
/** 15 Dec (Thai tester, invite link): the join screens speak the daily race until the server says otherwise. A first visit has no saved
 *  answer yet, so the sign-up sheet must not open on the old weekly prize; once the server answers, its value wins (off = weekly again). */
let heard = false;
export const d2JoinOn = (): boolean => now || (!heard && d2Unknown());
/** the race close hour Bangkok (kr8_rings_config.daily2_close_hour, founder 13 Dec: 20 = 8 pm; 24 = midnight) */
let closeH = 20;
export const d2CloseHour = (): number => closeH;
/** the next race close after `t` (20:00 Bangkok by default) */
export function d2CloseAt(t: number, hour: number = closeH): number {
  const d = new Date(t + 7 * 3600e3);
  const today = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hour) - 7 * 3600e3;
  return today > t ? today : today + 864e5;
}
/** the board learned the switch from kr8_race_v2: tell every screen */
export function d2Set(on: boolean): void { heard = true; d2Save(on); if (now !== on) { now = on; subs.forEach((f) => f(on)); } }
export function loadD2(ms = 2500): Promise<boolean> {
  if (!live) {
    const take = (r: unknown) => {
      const h = Number((r as Record<string, unknown> | null)?.daily2_close_hour); if (h >= 1 && h <= 24) closeH = h;
      return Number((r as Record<string, unknown> | null)?.[D2_KEY]) === 1;
    };
    // patch13: a late answer (slow phone) still applies; a failed read is tried once more a little later
    const late = (r: unknown) => { if (r && typeof r === 'object') d2Set(take(r)); };
    live = withTimeout(kxRules(), ms, late).then(take, (e) => {
      if ((e as { name?: string })?.name !== 'CamTimeout') { try { setTimeout(() => { kxRules().then(late, () => undefined); }, 3000); } catch { /* no timers */ } }
      return d2Peek() || unknownOn();
    })
      .then((x) => { d2Set(x); return x; }, () => now);
  }
  return live;
}
export function setD2ForTest(on: boolean | null): void { now = !!on; heard = on !== null; live = on === null ? null : Promise.resolve(!!on); subs.forEach((f) => f(now)); }
export function useD2(): boolean {
  const [on, setOn] = useState<boolean>(now);
  useEffect(() => { subs.add(setOn); void loadD2().then(setOn).catch(() => undefined); return () => { subs.delete(setOn); }; }, []);
  return on;
}

/** cash-out minimum fallback while the server has not answered (founder 18 Dec: ฿100) */
export const cashMinDefault = (): number => 100;
let cashMin: number | null = null;
/** the server's cash-out minimum, asked once per app open */
export function useCashMin(): number {
  const [v, setV] = useState(cashMin);
  useEffect(() => {
    if (cashMin !== null) return undefined;
    let off = false;
    void v3Rules().then((r) => { const n = Number(r?.cashout_min_thb); if (n > 0) { cashMin = n; if (!off) setV(n); } }).catch(() => undefined);
    return () => { off = true; };
  }, []);
  return v ?? cashMinDefault();
}

/** the one "what you can win" line, daily wording (biggest daily prize ฿150, 14 prizes every day) */
const PRIZE: Record<string, string> = {
  en: 'Win up to ฿150 every day · 14 prizes daily', th: 'รับสูงสุด ฿150 ทุกวัน · 14 รางวัลทุกวัน',
  zh: '每天最高赢 ฿150 · 每天 14 个奖', ja: '毎日最大 ฿150 · 毎日14人に賞金', ko: '매일 최대 ฿150 · 매일 14명 상금', hi: 'रोज़ ฿150 तक जीतें · रोज़ 14 इनाम',
};
export const d2PrizeLine = (lang: string): string => PRIZE[lang] || tx(PRIZE.en);
/** same line with " · free" (sign-up screens) */
const FREE: Record<string, string> = { en: 'free', th: 'ฟรี', zh: '免费', ja: '無料', ko: '무료', hi: 'मुफ़्त' };
export const d2PrizeFree = (lang: string): string => `${(PRIZE[lang] || tx(PRIZE.en)).split(' · ')[0]} · ${FREE[lang] || tx(FREE.en)}`;

/** the weekly prize phrases in every language → the daily race wording (only while the switch is on) */
const SWAP: [RegExp, string][] = [
  [/Win up to ฿1,200 a week \+ ฿60 a day/g, 'Win up to ฿150 every day'], [/win up to ฿1,200 a week \+ ฿60 a day/g, 'win up to ฿150 every day'],
  [/Win prizes every week\./g, 'Win prizes every day.'],
  [/Travellers’ likes and saves count ×2 on the weekly board\./g, 'Travellers’ hearts count on today’s race.'],
  [/รับสูงสุด ฿1,200 ต่อสัปดาห์ \+ ฿60 ต่อวัน/g, 'รับสูงสุด ฿150 ทุกวัน'], [/รับสูงสุด ฿1,200\/สัปดาห์ \+ ฿60\/วัน/g, 'รับสูงสุด ฿150 ทุกวัน'],
  [/รับรางวัลทุกสัปดาห์/g, 'รับรางวัลทุกวัน'], [/ไลก์และเซฟของนักท่องเที่ยวนับ ×2 บนบอร์ดประจำสัปดาห์/g, 'หัวใจจากนักท่องเที่ยวนับในการแข่งวันนี้'],
  [/แต่จะรับ ฿1,200 ต้องมีชื่อก่อนนะ/g, 'แต่จะรับรางวัลต้องมีชื่อก่อนนะ'],
  [/最高每周 ฿1,200 \+ 每天 ฿60/g, '每天最高 ฿150'], [/每周最高可?赢 ฿1,200/g, '每天最高赢 ฿150'], [/在每周榜单上算 ×2/g, '计入今日比赛'],
  [/最大 週฿1,200 \+ 1日฿60/g, '毎日最大 ฿150'], [/毎週最大 ฿1,200/g, '毎日最大 ฿150'], [/は週間ボードで ×2/g, 'は今日のレースに入ります'],
  [/최대 주 ฿1,200 \+ 하루 ฿60/g, '매일 최대 ฿150'], [/매주 최대 ฿1,200/g, '매일 최대 ฿150'], [/는 주간 보드에서 ×2로 계산돼요/g, '는 오늘의 레이스에 들어가요'],
  [/हफ़्ते में ฿1,200 \+ रोज़ ฿60 तक जीतें/g, 'रोज़ ฿150 तक जीतें'], [/हर हफ़्ते ฿1,200 तक जीतें/g, 'रोज़ ฿150 तक जीतें'], [/साप्ताहिक बोर्ड पर ×2 गिने जाते हैं/g, 'आज की रेस में गिने जाते हैं'],
];
/** one line in the daily wording (unchanged while the switch is off) */
export function d2w(s: string, on: boolean = now): string {
  if (!on || typeof s !== 'string') return s;
  return SWAP.reduce((o, [re, to]) => o.replace(re, to), s);
}
/** a whole strings table in the daily wording (functions and non-strings untouched) */
export function d2Map<T>(o: T, on: boolean = now): T {
  if (!on || !o || typeof o !== 'object') return o;
  const out: Record<string, unknown> = Array.isArray(o) ? ([] as unknown as Record<string, unknown>) : {};
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) out[k] = typeof v === 'string' ? d2w(v, true) : v;
  return out as T;
}

/** an old "How to win" entry (Me, Earn, banners) asked for the board: the daily race opens straight on its How to win sheet */
const HOW = 'kr8_d2_how';
export function d2HowNext(): void { if (!now) return; try { sessionStorage.setItem(HOW, '1'); } catch { /* private */ } }
export function d2HowTake(): boolean { try { const v = sessionStorage.getItem(HOW) === '1'; sessionStorage.removeItem(HOW); return v; } catch { return false; } }
