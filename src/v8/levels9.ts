/**
 * Lifetime levels (9 Dec, founder-approved): Lv 1 to 50 from the lifetime Rings a member has earned. A level never goes down.
 * The thresholds come from the real distribution (see LEVELS.md). Pure functions only, so they can be tested and reused by the server SQL.
 */
/**
 * LEVEL_FROM[n] = lifetime Rings needed for Lv n. 15 Dec (founder: "Make level as 200 for level 1"): Lv 0 = 0-199, Lv 1 = 200,
 * Lv 2 = 1,000, Lv 3 = 2,000, then +1,000 per level, Lv 50 = 49,000. Server twin: kr8_level_from (m439).
 */
export const LV1_FROM = 200;
export const LEVEL_FROM: readonly number[] = Array.from({ length: 51 }, (_, i) => (i === 0 ? 0 : i === 1 ? LV1_FROM : (i - 1) * 1000));
export const MAX_LEVEL = 50;
export type Tier = 1 | 2 | 3 | 4 | 5;
/** Soft Lv 0-10, Fab 11-20, Aura 21-30, Main Character 31-40, The Icon 41-50 */
export const TIER_FIRST_LEVEL = [0, 11, 21, 31, 41] as const;
export type LvGender = 'male' | 'female' | 'kathoey' | null | undefined | string;

export const levelOf = (lifetime: number | null | undefined): number => {
  const r = Math.max(0, Math.floor(Number(lifetime) || 0));
  if (r < LV1_FROM) return 0;
  return r < 1000 ? 1 : Math.min(MAX_LEVEL, Math.floor(r / 1000) + 1);
};
export const tierOf = (lv: number): Tier => (lv <= 10 ? 1 : (Math.min(5, Math.ceil(lv / 10)) as Tier));

import { tx } from './tx';
const EN = ['Soft', 'Fab', 'Aura', 'Main Character', 'The Icon'];
const TH = ['ละมุน', 'เริ่ด', 'ออร่า', 'ตัวเอก'];
/** One language at a time: Thai mode Thai, every other language English. Tier 5: ตัวแม่ for women, ตัวพ่อ for men, ตัวท็อป if unknown. */
export function tierName(lang: string, tier: Tier, gender?: LvGender): string {
  if (lang !== 'th') return tx(EN[tier - 1]);
  if (tier < 5) return TH[tier - 1];
  return gender === 'female' ? 'ตัวแม่' : gender === 'male' ? 'ตัวพ่อ' : 'ตัวท็อป';
}

export interface LevelProgress { lv: number; tier: Tier; rings: number; from: number; next: number | null; toNext: number; pct: number }
export function levelProgress(lifetime: number | null | undefined, floorLevel = 0): LevelProgress {
  const rings = Math.max(0, Math.floor(Number(lifetime) || 0));
  const lv = Math.min(MAX_LEVEL, Math.max(levelOf(rings), floorLevel));   // never down: floorLevel is the highest level this phone has shown
  const from = LEVEL_FROM[lv], next = lv < MAX_LEVEL ? LEVEL_FROM[lv + 1] : null;
  return { lv, tier: tierOf(lv), rings, from, next, toNext: next === null ? 0 : Math.max(0, next - rings),
    pct: next === null ? 100 : Math.max(0, Math.min(100, Math.round(((rings - from) * 100) / (next - from)))) };
}

// localStorage, always in try/catch (private windows, blocked storage)
const K_LV = 'kr8_lvl10_max';
const rd = (k: string): number => { try { return Math.max(0, parseInt(localStorage.getItem(k) || '0', 10) || 0); } catch { return 0; } };
const wr = (k: string, v: number) => { try { localStorage.setItem(k, String(v)); } catch { /* */ } };
export const lvSeenMax = (): number => rd(K_LV);
export const lvRememberMax = (lv: number) => { if (lv > rd(K_LV)) wr(K_LV, lv); };
/** The celebration sheet shows once per level (Lv 1, 2, 3...), never for Lv 0. */
export const levelUpDue = (lv: number): boolean => lv >= 1 && lv > lvSeenMax();
