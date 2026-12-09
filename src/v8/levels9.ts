/**
 * Lifetime levels (9 Dec, founder-approved): Lv 1 to 50 from the lifetime Rings a member has earned. A level never goes down.
 * The thresholds come from the real distribution (see LEVELS.md). Pure functions only, so they can be tested and reused by the server SQL.
 */
/** LEVEL_FROM[n - 1] = lifetime Rings needed for Lv n. Fast early, slower later: Lv 3 = 10 (the welcome gift), Lv 25 = 700, Lv 50 = 20,000. */
export const LEVEL_FROM: readonly number[] = [
  0, 3, 10, 16, 23, 31, 40, 50, 58, 68,
  80, 93, 110, 125, 150, 175, 200, 235, 275, 320,
  375, 440, 515, 600, 700, 800, 915, 1050, 1200, 1350,
  1550, 1800, 2050, 2350, 2700, 3050, 3500, 4000, 4600, 5250,
  6000, 6850, 7800, 8950, 10250, 11700, 13400, 15300, 17500, 20000,
];
export const MAX_LEVEL = LEVEL_FROM.length;
export type Tier = 1 | 2 | 3 | 4 | 5;
export const TIER_FIRST_LEVEL = [1, 11, 21, 31, 41] as const;
export type LvGender = 'male' | 'female' | 'kathoey' | null | undefined | string;

export const levelOf = (lifetime: number | null | undefined): number => {
  const r = Math.max(0, Math.floor(Number(lifetime) || 0));
  let n = 1;
  for (let i = MAX_LEVEL - 1; i >= 0; i--) if (r >= LEVEL_FROM[i]) { n = i + 1; break; }
  return n;
};
export const tierOf = (lv: number): Tier => (Math.min(5, Math.max(1, Math.ceil(lv / 10))) as Tier);

const EN = ['Soft', 'Fab', 'Aura', 'Main Character', 'The Icon'];
const TH = ['ละมุน', 'เริ่ด', 'ออร่า', 'ตัวเอก'];
/** One language at a time: Thai mode Thai, every other language English. Tier 5: ตัวแม่ for women, ตัวพ่อ for men, ตัวท็อป if unknown. */
export function tierName(lang: string, tier: Tier, gender?: LvGender): string {
  if (lang !== 'th') return EN[tier - 1];
  if (tier < 5) return TH[tier - 1];
  return gender === 'female' ? 'ตัวแม่' : gender === 'male' ? 'ตัวพ่อ' : 'ตัวท็อป';
}

export interface LevelProgress { lv: number; tier: Tier; rings: number; from: number; next: number | null; toNext: number; pct: number }
export function levelProgress(lifetime: number | null | undefined, floorLevel = 1): LevelProgress {
  const rings = Math.max(0, Math.floor(Number(lifetime) || 0));
  const lv = Math.min(MAX_LEVEL, Math.max(levelOf(rings), floorLevel));   // never down: floorLevel is the highest level this phone has shown
  const from = LEVEL_FROM[lv - 1], next = lv < MAX_LEVEL ? LEVEL_FROM[lv] : null;
  return { lv, tier: tierOf(lv), rings, from, next, toNext: next === null ? 0 : Math.max(0, next - rings),
    pct: next === null ? 100 : Math.max(0, Math.min(100, Math.round(((rings - from) * 100) / (next - from)))) };
}

// localStorage, always in try/catch (private windows, blocked storage)
const K_LV = 'kr8_lvl9_max', K_TIER = 'kr8_lvl9_tier';
const rd = (k: string): number => { try { return Math.max(0, parseInt(localStorage.getItem(k) || '0', 10) || 0); } catch { return 0; } };
const wr = (k: string, v: number) => { try { localStorage.setItem(k, String(v)); } catch { /* */ } };
export const lvSeenMax = (): number => rd(K_LV);
export const lvSeenTier = (): number => rd(K_TIER);
export const lvRememberMax = (lv: number) => { if (lv > rd(K_LV)) wr(K_LV, lv); };
export const lvRememberTier = (t: number) => { if (t > rd(K_TIER)) wr(K_TIER, t); };
/** The celebration sheet shows once per tier (Lv 11, 21, 31, 41), never for tier 1. */
export const tierUpDue = (lv: number): Tier | null => { const t = tierOf(lv); return t >= 2 && t > lvSeenTier() ? t : null; };
