/**
 * Luck shop (23 Dec, founder-approved flow): which card a member gets. Pure and tested; nothing stored.
 * The same member sees the same card all day on every phone; friends see different ones; a card never returns within 14 days.
 */
export type Topic = 'love' | 'money' | 'work';
export const TOPICS: Topic[] = ['love', 'money', 'work'];
export type Pair = [string, string];   // [English, Thai]
export interface Reading { s: number; tm: Pair; p: Pair[]; do: Pair; av: Pair; n: number; h: string; m: Pair }
export interface Deck { v: number | string; days: [string, string, string, string][]; cards: ({ t: Pair } & Record<Topic, Reading>)[]; mango: Record<Topic, Pair[]>; kaew: Record<Topic, Pair[]>; ex: Pair[]; hold: string[] }

const N = 28;
export function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
/** hash with a final mix, so ids that differ in one letter still land far apart on a short list */
const mix = (s: string): number => { let h = hash(s); h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b); h ^= h >>> 16; return h >>> 0; };
function rng(seed: number): () => number { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle(arr: number[], seed: number): number[] { const r = rng(seed); const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/** '2026-12-24' → whole days since 1970 */
export const dayNo = (day: string): number => Math.floor(Date.parse(`${day}T00:00:00Z`) / 864e5);

/** the member's card for a day (0..27) */
export function cardOf(uid: string, day: string): number {
  const d = dayNo(day) + (mix(`${uid}|off`) % N); const pos = d % N; const cycle = Math.floor(d / N);
  const base = shuffle([...Array(N).keys()], mix(`${uid}|halves`));
  return shuffle(base.slice(0, 14), mix(`${uid}|A|${cycle}`)).concat(shuffle(base.slice(14), mix(`${uid}|B|${cycle}`)))[pos];
}
/** a reading whose Thai is still being checked is swapped for the member's card two weeks away (never a neighbour day's card) */
export function readingOf(deck: Deck, uid: string, day: string, topic: Topic): { card: number; r: Reading } {
  let c = cardOf(uid, day);
  if (deck.hold.includes(`${c}/${topic}`)) {
    const at = (k: number) => new Date((dayNo(day) + k) * 864e5).toISOString().slice(0, 10);
    for (const k of [14, 13, 15, 12, 16]) { const x = cardOf(uid, at(k)); if (!deck.hold.includes(`${x}/${topic}`)) { c = x; break; } }
  }
  return { card: c, r: deck.cards[c][topic] };
}
export const lineOf = <T,>(list: T[], uid: string, day: string, salt: string): T => list[mix(`${uid}|${day}|${salt}`) % list.length];
/** '21:00-22:00' → '9–10 pm' (English) or '21:00–22:00' (Thai) */
export function hourText(h: string, th: boolean): string {
  if (th) return h.replace('-', '–');
  const [a, b] = h.split('-').map((x) => parseInt(x, 10)); const f = (n: number) => n % 12 || 12; const ap = (n: number) => (n % 24 < 12 ? 'am' : 'pm');
  return ap(a) === ap(b) ? `${f(a)}–${f(b)} ${ap(b)}` : `${f(a)} ${ap(a)}–${f(b)} ${ap(b)}`;
}
/** Mango's note opens at 18:00 Bangkok on the card's own day */
export const sealOpen = (day: string, now = Date.now()): boolean => now >= Date.parse(`${day}T18:00:00+07:00`);
/** goals of the older card (5 choices) → the 3 topics */
export const topicOf = (g: string | null | undefined): Topic | null => (g === 'love' || g === 'charm' ? 'love' : g === 'money' || g === 'luck' ? 'money' : g === 'work' ? 'work' : null);
export const prevDay = (day: string, k = 1): string => new Date((dayNo(day) - k) * 864e5).toISOString().slice(0, 10);

/** this phone's own small record: topic per day and "did it come true?" (the server's answers win where it has them) */
const KEY = 'kr8_luck_rec';
export type Rec = Record<string, { g?: Topic; y?: 0 | 1 }>;
export function readRec(): Rec { try { const x = JSON.parse(localStorage.getItem(KEY) || '{}'); return x && typeof x === 'object' ? x as Rec : {}; } catch { return {}; } }
export function saveRec(day: string, v: { g?: Topic; y?: 0 | 1 }): Rec {
  const r = readRec(); r[day] = { ...r[day], ...v };
  const keep = Object.keys(r).sort().slice(-21); const o: Rec = {}; keep.forEach((k) => { o[k] = r[k]; });
  try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* private mode */ }
  return o;
}
/** [came true, answered] over the last 7 answered days */
export function truth(rec: Rec): [number, number] { const a = Object.keys(rec).sort().filter((k) => rec[k].y !== undefined).slice(-7); return [a.filter((k) => rec[k].y === 1).length, a.length]; }
