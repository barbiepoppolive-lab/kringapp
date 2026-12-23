/**
 * Parrot tour v4 stage (8 Dec 2026): BIG, STILL, expressive birds (Duolingo-owl style), no flying at all. Kaew (female, all green, no neck ring) and Mango (male, red neck ring)
 * sit side by side on a short piece of Bangkok power line, directly under the lit element (when it is in the top half of the screen) or directly above it (bottom half).
 * Every step is a two-beat exchange (one tap = next beat): one bird's line, then the other bird's comeback. Plain bold white words, key words in pink, rising above the speaker; the listener reacts with a pose.
 * Mango's punchlines pop a meme card in beside him (tilted, behind him, never over the lit element, the words or a face).
 * Motion: pop-in with a small squash-and-settle, a pose swap with a tiny bounce, a very slow 2 px breathing, words that fade and rise. prefers-reduced-motion: none of it.
 * Tap anywhere = next beat (the Join step lights the real Join buttons instead). Skip is always there. Colours: black, blue, pink (plus the green birds). No member counts anywhere.
 */
import { tx } from './tx';
import { LangPick } from './LangPick';   // 22 Dec: a guest picks the app language on the first screen
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Fx, PALETTES } from './V5Celebrate';
import { TOUR_STEPS, type Beat, type BeatId, type TourFlowId } from './tourLogic';
import { loadWall, wallGeometry, type Wall } from './tourWall';
import { Slide2Scene } from './Slide2Scene';
import { K_POSES, M_POSES, MEME_CAP, WINNERS, WINNERS_WEEK, plain, stepOf, wordsOf, type MemeId, type Utt, type Who } from './tourScript';

export type { Who } from './tourScript';

const TX = {
  en: { skip: 'Skip', next: 'Next', step: 'Step', join: 'Join', kaew: 'Kaew', mango: 'Mango', label: 'Kring tour', every: 'every week', day: 'every day', today: 'Today’s board', fr: '👥 = 1 new friend today' },
  th: { skip: 'ข้าม', next: 'ถัดไป', step: 'ขั้นที่', join: 'สมัคร', kaew: 'แก้ว', mango: 'มะม่วง', label: 'ทัวร์กริ๊ง', every: 'ทุกสัปดาห์' , day: 'ทุกวัน', today: 'บอร์ดวันนี้', fr: '👥 = เพื่อนใหม่ 1 คนวันนี้' },
};
/** the second line of a step follows the first by itself after this long (short in the unit tests) */
const AUTO_MS = (import.meta as unknown as { env?: Record<string, string> }).env?.MODE === 'test' ? 600 : 2700;
export const tourTx = (lang: string) => (lang === 'th' ? TX.th : tx(TX.en));
const base = () => ((import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL) || '/';
const asset = (p: string) => `${base()}media/parrots/${p}`;

/* ───────────────────────────── art ───────────────────────────── */
/** the cut-outs (public/media/parrots/big/*.webp): every pose of a bird shares one canvas, feet pinned to the same spot (fx = feet x, wy = the line's height in the canvas, both in image px) */
export const ART = {
  kaew: { w: 335, h: 360, fx: 168, wy: 352, poses: K_POSES as string[], pre: 'k_' },
  mango: { w: 389, h: 341, fx: 195, wy: 336, poses: M_POSES as string[], pre: 'm_' },
};
/** image px -> CSS px: a bird is about 156 px tall at any phone width */
export const SC = 0.433;
const pose = (who: Who, p: string) => asset(`big/${ART[who].pre}${p}.webp`);
let preloaded = false;
export function preloadParrots(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const w of ['kaew', 'mango'] as Who[]) for (const p of ART[w].poses) { const i = new Image(); i.decoding = 'async'; i.src = pose(w, p); i.decode?.().catch(() => {}); }
  for (const m of ['meme_01_toastie', 'meme_02_sunset', 'meme_03_mustache', 'meme_04_vote', 'meme_05_translate', 'meme_06_mango', 'meme_07_coconut', 'meme_08_balcony', 'meme_09_join', 'meme_10_love', 'meme_11_price', 'meme_12_paid', 'meme_13_city']) { const i = new Image(); i.decoding = 'async'; i.src = asset(`memes/${m}.webp`); i.decode?.().catch(() => {}); }
  for (const w of WINNERS) if (w.photo) { const i = new Image(); i.decoding = 'async'; i.src = asset(w.photo); }
}

export function useReducedMotion(): boolean {
  const [r, setR] = useState(() => { try { return !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch { return false; } });
  useEffect(() => {
    let mq: MediaQueryList | null = null;
    try { mq = window.matchMedia('(prefers-reduced-motion: reduce)'); } catch { return undefined; }
    const f = () => setR(!!mq?.matches);
    mq.addEventListener?.('change', f);
    return () => mq?.removeEventListener?.('change', f);
  }, []);
  return r;
}

/** 13 Dec (founder): the daily prize seats (฿400 a day: 150 · 80 · 50 · 30 · 20 · 10 x 7); the top 5 need 1 new friend that day */
export const DAILY_SEATS: { rank: string; en: string; th: string; baht: string; fr: boolean }[] = [
  { rank: '1', en: '1st place', th: 'ที่ 1', baht: '฿150', fr: true }, { rank: '2', en: '2nd place', th: 'ที่ 2', baht: '฿80', fr: true },
  { rank: '3', en: '3rd place', th: 'ที่ 3', baht: '฿50', fr: true }, { rank: '4-5', en: '4th · 5th', th: 'ที่ 4 · 5', baht: '฿30 · ฿20', fr: true },
  { rank: '6-12', en: '6th to 12th', th: 'ที่ 6 ถึง 12', baht: '฿10', fr: false },
];
export const DAILY_TOTAL = 400;

/* ───────────────────────────── where each beat points in the real app ───────────────────────────── */
/** s = what to light (n = how many of the matches, the first ones; alt = what to light instead when s matches nothing on screen) */
type Tgt = { s: string; up?: string; n?: number; alt?: string[] };
export interface BeatUi {
  /** CSS selectors of what to light (their union is the hole) */ t: Tgt[];
  /** next = a tap anywhere moves on; hole = the real element is tapped (the Join step); vote = a tap beside the card moves on, a tap on the card's two sides is the visitor's REAL vote (the app's own handler moves the tour to the twins) */ tap: 'next' | 'hole' | 'vote';
  /** the lit thing is the winners board the stage draws itself */ board?: boolean;
  /** the step deals a fan of real, face-checked member cards (tourFaces.ts) instead of lighting part of the app; the birds sit low, under the fan */ cards?: boolean;
  /** the part of the lit area that a real tap goes to (the Join step: the sign-in buttons, not the heading; the vote: the two sides of the card) */ tapSel?: string; tapN?: number;
  /** the words never start above this height (the Feed's own chips sit under the tab row) */ minTop?: number;
  /** the lit thing sits near the top and the app under it is empty: the pair and words settle half way down the free space, so the dark gap under them is no bigger than on the other steps */ settle?: boolean;
  /** how dark the app under the lit element is (a real page opening behind the birds stays readable); default 0.8 */ dim?: number;
  /** the real page under the birds stays visible (no night-photo backdrop): the tab the tour opened is the point of the step */ page?: boolean;
}
export const BEAT_UI: Partial<Record<BeatId, BeatUi>> = {
  hello: { t: [{ s: '.at-sw' }], tap: 'next', minTop: 96 },
  vote: { t: [{ s: '#totTease' }], dim: 0.82, tap: 'vote', tapSel: '#totTease .t2-side', tapN: 2 },
  /* 9 Dec (tour5): the real tab is open under the birds; the spotlight sits on the part of it that is being explained */
  /* the face reveal after the visitor's real vote: the voted card's result block (who picked the same) */
  twins: { t: [{ s: '#tourResult' }], tap: 'next', dim: 0.74 },
  /* the Soi thread's post bar ("Show something pink from your day") */
  /* 13 Dec: slide 2 is the daily board the stage draws itself (seats and prizes, the subtle top-5 friend line) */
  post: { t: [], tap: 'next', board: true },   // night backdrop: the Soi page behind would compete with the scene
  rewards: { t: [], tap: 'next', board: true, page: true },
  join: { t: [{ s: '.jp-h' }, { s: '.jp-s' }, { s: '.jp-row' }], tap: 'hole', tapSel: '.jp-row' },
  treasure: { t: [{ s: '.tvx7-hero' }, { s: '.tvx7-li' }], tap: 'next', dim: 0.6, page: true },
  people: { t: [{ s: '#pplGrid .pcard', n: 2 }], tap: 'next', dim: 0.6, page: true },
  ask: { t: [{ s: '.at-tw', n: 1 }], tap: 'next', dim: 0.6, page: true },
  /* real, face-checked people: a fan of member cards the stage deals itself (nothing of the app is lit) */
  faces: { t: [], tap: 'next', cards: true, page: true },
};
/** 9 Dec (tour8): ONE short instruction per step, next to the thing to tap (max 8 words, one language). *word* = pink. A step without a lit element points at the big Next button. */
export const TOUR_HINT: Record<BeatId, { en: string; th: string }> = {
  hello: { en: 'Tap *here* to start', th: 'แตะ *ตรงนี้* เพื่อเริ่ม' },
  post: { en: 'Top 14 win every day. Tap *Next*', th: 'ท็อป 14 ชนะทุกวัน แตะ *ถัดไป*' },
  faces: { en: 'Real faces. Tap *Next*', th: 'หน้าจริงทุกคน แตะ *ถัดไป*' },
  vote: { en: 'Tap *your pick*', th: 'แตะ *ตัวเลือกของคุณ*' },
  twins: { en: 'They picked like you. Tap to go on', th: 'เลือกเหมือนคุณ แตะเพื่อไปต่อ' },
  rewards: { en: 'Post, say hi, earn. Tap *Next*', th: 'โพสต์ ทักทาย สะสม แตะ *ถัดไป*' },
  join: { en: 'Tap a *sign-in button* to join', th: 'แตะ *ปุ่มเข้าสู่ระบบ* เพื่อสมัคร' },
  treasure: { en: 'Tap to see local *deals*', th: 'แตะดู *ดีล* คนท้องถิ่น' },
  people: { en: 'Tap to meet real *people*', th: 'แตะเจอ *คนจริง ๆ*' },
  ask: { en: 'Tap to *ask Bangkok*', th: 'แตะเพื่อ *ถามกรุงเทพฯ*' },
  soi: { en: 'Tap *Next*', th: 'แตะ *ถัดไป*' },
};
/** 9 Dec QA fix: step 1 points at the tab the NEXT screen really opens (Thai flow: Soi; traveller flow: Treasure), and says so */
export const HELLO_HINT: Record<TourFlowId, { en: string; th: string }> = {
  thai: { en: 'Tap *Next* to start', th: 'แตะ *ถัดไป* เพื่อเริ่ม' },
  traveller: { en: 'Tap *Next* to start', th: 'แตะ *ถัดไป* เพื่อเริ่ม' },
};
export function beatUi(id: BeatId, script: TourFlowId, vh = 844): BeatUi | undefined {
  if (id === 'treasure' && vh < 700) return { ...BEAT_UI.treasure!, t: [BEAT_UI.treasure!.t[0]] };   // short phones: light the hero card only, so the pair and Next fit below it
  if (id !== 'hello') return BEAT_UI[id];
  if (script) return { ...BEAT_UI.hello!, t: [] };   // 13 Dec: the hello is the invite greeting; it points at Next, not at a tab
  const t: Tgt = script === 'traveller' ? { s: '.dock button[data-tab="deals"]', alt: ['.at-sw'] } : { s: '#atSoi', alt: ['.at-sw'] };
  return { ...BEAT_UI.hello!, t: [t] };
}
export type Rect = { x: number; y: number; w: number; h: number };
const sameRect = (a: Rect | null, b: Rect | null) => (a === b) || (!!a && !!b && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1);
/** the padded union of what a beat lights, or null while it is not on screen yet */
export function readHole(ui: BeatUi, pad: number): Rect | null {
  const vw = window.innerWidth, vh = window.innerHeight;
  let u: Rect | null = null;
  for (const g of ui.t) {
    let els: HTMLElement[] = [];
    for (const q of [g.s, ...(g.alt || [])]) {
      els = Array.from(document.querySelectorAll(q)).map((e0) => (g.up ? (e0 as HTMLElement).closest(g.up) : e0) as HTMLElement | null).filter((e): e is HTMLElement => {
        if (!e) return false; const b = e.getBoundingClientRect(); return b.width >= 4 && b.height >= 4 && b.bottom > 0 && b.top < vh;
      }).slice(0, g.n || 1);
      if (els.length) break;
    }
    for (const el of els) {
      const b = el.getBoundingClientRect();
      const x1 = Math.max(0, b.left), y1 = Math.max(0, b.top), x2 = Math.min(vw, b.right), y2 = Math.min(vh, b.bottom);
      u = u ? { x: Math.min(u.x, x1), y: Math.min(u.y, y1), w: Math.max(u.x + u.w, x2) - Math.min(u.x, x1), h: Math.max(u.y + u.h, y2) - Math.min(u.y, y1) } : { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    }
  }
  if (!u) return null;
  const x = Math.max(4, u.x - pad), y = Math.max(0, u.y - pad);
  return { x, y, w: Math.min(vw - 4, u.x + u.w + pad) - x, h: Math.min(vh, u.y + u.h + pad) - y };
}

/* ───────────────────────────── layout ───────────────────────────── */
/** where the pair stands: under a lit element in the top half, above one in the bottom half */
export type Place = 'down' | 'up' | 'mid';
export const placeFor = (r: Rect | null, vh: number): Place => (!r ? 'mid' : r.y + r.h / 2 < vh * 0.5 ? 'down' : 'up');
const T_UP = Math.max(ART.kaew.wy, ART.mango.wy) * SC;                              // head to the line
const T_DN = Math.max(ART.kaew.h - ART.kaew.wy, ART.mango.h - ART.mango.wy) * SC;   // the tail below the line
const K_L = ART.kaew.fx * SC, K_R = (ART.kaew.w - ART.kaew.fx) * SC, M_L = ART.mango.fx * SC, M_R = (ART.mango.w - ART.mango.fx) * SC;
const GAP = 10, MARGIN = 18;
export interface Lay { place: Place; wire: number; xk: number; xm: number; wordsTop: number; wordsW: number; s: number }
/** all positions of one step. hole = the lit element (null = nothing found); wh = the height of the words block.
 *  limit (9 Dec QA fix) = the lowest y the birds' tails may reach (the top of the Next button block): when the pair does not fit above it, the other side of the lit element is tried, then the birds shrink (s < 1). */
export function layoutFor(hole: Rect | null, vw: number, vh: number, wh: number, minTop = 0, low = false, settle = false, limit?: number): Lay {
  const wordsW = Math.min(vw - 2 * MARGIN, 330);
  const geo = (s: number) => { const dx = (K_R + M_L) * s + GAP, span = K_L * s + dx + M_R * s; const xk = Math.round((vw - span) / 2 + K_L * s); return { xk, xm: Math.round(xk + dx) }; };
  if (limit != null) {
    const S = [1, 0.9, 0.8, 0.7, 0.6];
    const pref = placeFor(hole, vh);
    const fin = (place: Place, wire: number, wordsTop: number, s: number): Lay => ({ place, wire, ...geo(s), wordsTop: Math.max(46, wordsTop), wordsW, s });
    if (!hole) {
      for (const s of S) {
        const tUp = T_UP * s, tDn = T_DN * s;
        const wire = Math.min(low ? Math.round(vh - 156 - tDn) : Math.round(vh * 0.64), Math.round(limit - tDn));
        const wordsTop = Math.round(wire - tUp - 6 - wh);
        if (wordsTop >= 52 || s === S[S.length - 1]) return fin('mid', wire, wordsTop, s);
      }
    } else {
      const h = hole;
      const down = (s: number) => { const wordsTop = Math.max(minTop, h.y + h.h + 12); return { wordsTop, wire: Math.round(wordsTop + wh + 6 + T_UP * s) }; };
      const up = (s: number) => { const wire = Math.round(h.y - 10 - T_DN * s); return { wire, wordsTop: Math.round(wire - T_UP * s - 6 - wh) }; };
      const order: ('down' | 'up')[] = pref === 'up' ? ['up', 'down'] : ['down', 'up'];
      for (const s of S) {
        for (const pl of order) {
          let L = pl === 'down' ? down(s) : up(s);
          if (pl === 'down' && settle && s === 1) { const spare = limit - (L.wire + T_DN * s); if (spare > 120) { const sh = Math.min(170, Math.round(spare / 2)); L = { wire: L.wire + sh, wordsTop: L.wordsTop + sh }; } }
          const ok = L.wire + T_DN * s <= limit && (pl === 'down' || L.wordsTop >= 52);
          if (ok) return fin(pl, L.wire, L.wordsTop, s);
        }
      }
      const s = S[S.length - 1], L = down(s), wire = Math.min(L.wire, Math.round(limit - T_DN * s));
      return fin('down', wire, wire - T_UP * s - 6 - wh, s);
    }
  }
  const dx = K_R + M_L + GAP, span = K_L + dx + M_R;
  const xk = Math.round((vw - span) / 2 + K_L), xm = Math.round(xk + dx);
  let place = placeFor(hole, vh);
  const down = (h: Rect) => { const wordsTop = Math.max(minTop, h.y + h.h + 12); return { wordsTop, wire: Math.round(wordsTop + wh + 6 + T_UP) }; };
  const up = (h: Rect) => { const wire = Math.round(h.y - 10 - T_DN); return { wire, wordsTop: Math.round(wire - T_UP - 6 - wh) }; };
  let L: { wire: number; wordsTop: number };
  if (!hole) { const wire = low ? Math.round(vh - 156 - T_DN) : Math.round(vh * 0.64); L = { wire, wordsTop: Math.round(wire - T_UP - 6 - wh) }; }
  else {
    L = place === 'down' ? down(hole) : up(hole);
    if (settle && place === 'down') { const spare = (vh - 70) - (L.wire + T_DN); if (spare > 120) { const sh = Math.min(170, Math.round(spare / 2)); L = { wire: L.wire + sh, wordsTop: L.wordsTop + sh }; } }
    if (place === 'down' && L.wire + T_DN > vh - 70) { const u = up(hole); if (u.wordsTop >= 52) { L = u; place = 'up'; } }
    if (place === 'up' && L.wordsTop < 52) { const d = down(hole); if (d.wire + T_DN <= vh - 70) { L = d; place = 'down'; } }
  }
  return { place, wire: L.wire, xk, xm, wordsTop: Math.max(46, L.wordsTop), wordsW, s: 1 };
}
const fmt = (n: number) => `฿${n.toLocaleString('en-US')}`;

/** where the cards of the fan lie: rows of up to 4 spread over the area, each card a little tilted and nudged (fixed by its number, so it never shuffles) */
export interface FanCard { x: number; y: number; w: number; h: number; rot: number }
const jit = (i: number, k: number) => { const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
export function fanLayout(count: number, vw: number, top: number, bottom: number): FanCard[] {
  if (count <= 0) return [];
  const perRow = count > 12 ? 4 : count > 6 ? 4 : 3;
  const rows = Math.ceil(count / perRow);
  const sizes: number[] = []; for (let r = 0; r < rows; r++) sizes.push(Math.floor(count / rows) + (r < count % rows ? 1 : 0));
  const avail = Math.max(120, bottom - top);
  const h = Math.min(118, Math.round(avail / (rows * 0.84 + 0.16))), w = h;
  const rowStep = rows > 1 ? Math.min(h * 0.9, (avail - h) / (rows - 1)) : 0;
  const lift = Math.max(0, Math.min(24, (avail - h - rowStep * (rows - 1)) / 2));   // a short fan sits a little lower, a full one fills the space
  const side = 20, out: FanCard[] = [];
  let k = 0;
  for (let r = 0; r < rows; r++) {
    const m = sizes[r], step = m > 1 ? Math.min(w * 0.92, (vw - 2 * side - w) / (m - 1)) : 0, x0 = (vw - (w + step * (m - 1))) / 2;
    for (let c = 0; c < m; c++, k++) {
      out.push({ x: Math.round(x0 + c * step + (jit(k, 1) - 0.5) * 8), y: Math.round(top + lift + r * rowStep + (jit(k, 2) - 0.5) * 8 + (c % 2 ? 6 : 0)), w, h, rot: Math.round(((jit(k, 3) - 0.5) * 12) * 10) / 10 });
    }
  }
  return out;
}

/* ───────────────────────────── one parrot ───────────────────────────── */
/** 10 Dec: the flight between two steps. Keyframes sampled along a quadratic curve that lifts above both perches (a hop), transform only, ease-out. */
const FLY_MS = 420;
const FLY_EASE = 'cubic-bezier(.22,.61,.36,1)';
export function flightFrames(sx: number, sy: number, ex: number, ey: number, n = 12): Keyframe[] {
  const dist = Math.hypot(ex - sx, ey - sy), lift = Math.min(90, 24 + dist * 0.22);
  const cx = (sx + ex) / 2, cy = Math.min(sy, ey) - lift, out: Keyframe[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const x = u * u * sx + 2 * u * t * cx + t * t * ex, y = u * u * sy + 2 * u * t * cy + t * t * ey;
    out.push({ offset: t, transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)` });
  }
  return out;
}
/** all poses are stacked in one box (so a swap never flickers); only the current one shows. The box's origin is the bird's feet.
 *  10 Dec: the box is placed with a transform (never left/top), so a new step moves it without layout: it flies there along a curve. */
function Bird(p: { who: Who; x: number; wire: number; cur: string; popped: boolean; reduced: boolean; bounce: number; delay: number; s?: number }) {
  const a = ART[p.who];
  const w = Math.round(a.w * SC), h = Math.round(a.h * SC), fx = a.fx * SC, wy = a.wy * SC;
  const L = Math.round(p.x - fx), T = Math.round(p.wire - wy);
  const ref = useRef<HTMLDivElement>(null);
  const at = useRef<{ x: number; y: number } | null>(null);
  const fl = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const el = ref.current, prev = at.current;
    at.current = { x: L, y: T };
    if (!el || !prev || !p.popped || p.reduced || typeof el.animate !== 'function' || (prev.x === L && prev.y === T)) return;
    let sx = prev.x, sy = prev.y;
    if (fl.current && fl.current.playState === 'running') {   // a new step while still flying: leave from where the bird is right now
      try { const m = new DOMMatrixReadOnly(getComputedStyle(el).transform); sx = m.m41; sy = m.m42; } catch { /* keep prev */ }
      fl.current.cancel();
    }
    try { fl.current = el.animate(flightFrames(sx, sy, L, T), { duration: FLY_MS, easing: FLY_EASE, delay: p.delay > 0 ? 50 : 0, fill: 'backwards' }); } catch { /* no WAAPI: it simply lands */ }
  }, [L, T]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} className={`tr-bird${p.popped ? ' in' : ''}`} data-who={p.who} data-pose={p.cur} aria-hidden="true" style={{ left: 0, top: 0, transform: `translate3d(${L}px, ${T}px, 0)`, width: w, height: h, visibility: p.popped ? 'visible' : 'hidden' }}>
      <div className="tr-bp" style={{ transformOrigin: `${fx}px ${wy}px`, animationDelay: p.reduced ? undefined : `${p.delay}ms` }}>
        <div className="tr-bs" style={{ transformOrigin: `${fx}px ${wy}px`, transform: p.s && p.s < 1 ? `scale(${p.s})` : undefined }}>
          <div className={`tr-bn${p.bounce && !p.reduced ? ' bn' : ''}`} key={p.bounce} style={{ transformOrigin: `${fx}px ${wy}px` }}>
            <div className="tr-br" style={{ transformOrigin: `${fx}px ${wy}px` }}>
              {a.poses.map((q) => <img key={q} className={`tr-pose${q === p.cur ? ' on' : ''}`} src={pose(p.who, q)} alt="" draggable={false} width={w} height={h} decoding="async" />)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 10 Dec: the spotlight (the hole in the dim and its pink frame) morphs from the old target to the new one: FLIP with a transform only (the element gets its new
 *  box once, then a transform takes it from where it was seen to identity). A hole that appears grows in from 86 %; the SVG stroke never scales (vector-effect). */
function useFlipRect(ref: { current: SVGElement | null }, r: Rect | null, reduced: boolean) {
  const prev = useRef<Rect | null>(null);
  const an = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const el = ref.current, p0 = prev.current;
    prev.current = r;
    if (!el || !r || reduced || typeof el.animate !== 'function' || r.w < 1 || r.h < 1) return;
    if (p0 && sameRect(p0, r)) return;
    let from = p0;
    if (p0 && an.current && an.current.playState === 'running') {   // re-target mid-morph: start from what is on screen now
      try { const m = new DOMMatrixReadOnly(getComputedStyle(el).transform); from = { x: m.a * p0.x + m.e, y: m.d * p0.y + m.f, w: m.a * p0.w, h: m.d * p0.h }; } catch { /* keep p0 */ }
    }
    an.current?.cancel();
    try {
      if (from) {
        const sx = from.w / r.w, sy = from.h / r.h;
        an.current = el.animate([{ transform: `matrix(${sx}, 0, 0, ${sy}, ${from.x - sx * r.x}, ${from.y - sy * r.y})` }, { transform: 'matrix(1, 0, 0, 1, 0, 0)' }], { duration: 400, easing: FLY_EASE });
      } else {
        const k = 0.86, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        an.current = el.animate([{ transform: `matrix(${k}, 0, 0, ${k}, ${cx * (1 - k)}, ${cy * (1 - k)})`, opacity: 0 }, { transform: 'matrix(1, 0, 0, 1, 0, 0)', opacity: 1 }], { duration: 300, easing: 'ease-out' });
      }
    } catch { /* no WAAPI */ }
  }, [r?.x, r?.y, r?.w, r?.h, reduced]);   // eslint-disable-line react-hooks/exhaustive-deps
}
/** 10 Dec: the old line, meme and power line leave as a copy that fades and slides up while the new ones come in (a crossfade, never a blank frame) */
function leaveCopy(box: HTMLElement | null): void {
  const st = document.getElementById('tourStage');
  if (!box || !st) return;
  st.querySelectorAll<HTMLElement>('#tourWords, #tourMeme, .tr-wire').forEach((el) => {
    if (el.id === 'tourWords' && !el.classList.contains('on')) return;
    const c = el.cloneNode(true) as HTMLElement;
    c.removeAttribute('id'); c.classList.remove('out', 'gone'); c.classList.add('tr-ghost'); c.setAttribute('aria-hidden', 'true');
    box.appendChild(c);
    const done = () => { if (c.parentNode) c.parentNode.removeChild(c); };
    c.addEventListener('animationend', done); window.setTimeout(done, 700);
  });
}

/** the winners show (v3.1): a few quiet bursts behind the rows as the board opens (engine shared with the week-close celebration); none with reduced motion */
function Fireworks() {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current; if (!c) return undefined;
    let fx: Fx | null = null;
    try { if (!c.getContext('2d')) return undefined; fx = new Fx(c, { quiet: true }); } catch { return undefined; }   // no canvas (old webview): the dim and the rows still tell it
    const f = fx;
    const shots: [number, number, number, number][] = [[60, 0.5, 0.2, 2], [380, 0.2, 0.28, 3], [700, 0.8, 0.24, 0], [1020, 0.34, 0.34, 1], [1340, 0.68, 0.32, 3], [1700, 0.5, 0.26, 2]];
    const t = shots.map(([ms, x, y, q]) => window.setTimeout(() => f.launch(x, y, PALETTES[q % PALETTES.length]), ms));
    return () => { t.forEach((x) => window.clearTimeout(x)); f.stop(); };
  }, []);
  return <canvas className="tr-fx" ref={cv} aria-hidden="true" />;
}
/** the weekly total counts up to its number (v3.1) */
function useCountUp(to: number, run: boolean, reduced: boolean): number {
  const [v, setV] = useState(reduced ? to : 0);
  useEffect(() => {
    if (!run) { setV(reduced ? to : 0); return undefined; }
    if (reduced) { setV(to); return undefined; }
    let raf = 0; const t0 = performance.now() + 150, dur = 1000;
    const step = (t: number) => { const q = Math.max(0, Math.min(1, (t - t0) / dur)); setV(Math.round(to * (1 - Math.pow(1 - q, 3)))); if (q < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, run, reduced]);
  return v;
}

/** the tapping finger (translate / scale / opacity only). x, y = the fingertip; nx = anchored on the Next button instead */
function Hand(p: { x?: number; y?: number; nx?: boolean; reduced: boolean }) {
  return (
    <span className={`tr-hand${p.nx ? ' tr-hand-nx' : ''}${p.reduced ? ' still' : ''}`} aria-hidden="true" style={p.nx ? undefined : { left: p.x, top: p.y }}>
      <i className="tr-rip" />
      <svg className="tr-fg" width="46" height="58" viewBox="0 0 46 58"><path d="M15 3.5c-3 0-5 2.2-5 5V30l-3.2-3.4c-2-2-5-1.6-6.4.5-1 1.6-.7 3.3.6 4.8L12 49c2.2 3.6 5.6 5.5 10 5.5h8.5c7.4 0 12.5-5 12.5-12.5V27c0-2.7-2-4.6-4.4-4.6-1.2 0-2.3.4-3 1.2-.6-2-2.3-3.1-4.2-3.1-1.4 0-2.6.5-3.4 1.4-.7-1.7-2.3-2.8-4.2-2.8-.7 0-1.4.2-2 .5V8.5c0-2.8-2.2-5-5-5z" transform="translate(2 0)" fill="#fff" stroke="#0b0b16" strokeWidth="2.4" strokeLinejoin="round" /></svg>
    </span>
  );
}

/* ───────────────────────────── the stage ───────────────────────────── */
export function TourStage(p: { lang: string; beat: Beat; script: TourFlowId; utts: Utt[]; totalTx: string; totalN: number; inviteName?: string; invitePhoto?: string | null; onNext: () => void; onSkip: () => void; onHole: () => void; onJoinFallback: () => void; onShown: () => void }) {
  const t = tourTx(p.lang);
  const reduced = useReducedMotion();
  const id = p.beat.id;
  const st = stepOf(p.script, id);
  const nb = st ? st.length : 2;
  const [vw, setVw] = useState(typeof window === 'undefined' ? 390 : window.innerWidth);
  const [vh, setVh] = useState(typeof window === 'undefined' ? 844 : window.innerHeight);
  const ui = beatUi(id, p.script, vh);
  const [hs, setHs] = useState<{ id: BeatId; r: Rect | null; tr: Rect | null }>({ id, r: null, tr: null });   // r = the lit area, tr = the part of it a real tap goes to
  const [gave, setGave] = useState(false);   // gave up waiting for the element: the birds stand mid-screen and the Join step shows a plain Join button
  const [step, setStep] = useState<{ id: BeatId; n: number }>({ id, n: 0 });   // 0 waiting, 1 birds popped in, 2 speaker talks (line in), 3 the other bird reacts
  const [wh, setWh] = useState(64);
  const [sab, setSab] = useState(0);   // the bottom safe-area inset (iPhone home bar), read once from CSS env()
  useLayoutEffect(() => {
    try { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none'; document.body.appendChild(d); const h = d.offsetHeight; d.remove(); setSab(h || 0); } catch { /* no env(): 0 */ }
  }, []);
  const [sb, setSb] = useState<{ id: BeatId; i: number }>({ id, i: 0 });   // which beat of the step (0 = the first line, 1 = the comeback, 2 = the last line of a three-beat step)
  const [nudge, setNudge] = useState(0);   // the vote step's last beat: a tap beside the card pulses the frame instead of moving on
  const [sh, setSh] = useState(0);   // a tap on the dim area: the hint shakes
  const [out, setOut] = useState(false);   // the line (and meme) of the beat that is ending fades first
  const busy = useRef(false);
  const [perched, setPerched] = useState(false);   // 10 Dec: the birds have landed once; from then on they fly from step to step instead of popping in again
  const [holdNx, setHoldNx] = useState(false);   // 10 Dec: the Next button stays put while the next step gets ready (no blink)
  const ghostRef = useRef<HTMLDivElement>(null);
  const [bn, setBn] = useState<{ k: number; m: number }>({ k: 0, m: 0 });
  const measRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const cbs = useRef({ shown: p.onShown, hole: p.onHole, next: p.onNext }); cbs.current = { shown: p.onShown, hole: p.onHole, next: p.onNext };
  const board = !!ui?.board;
  const cards = !!ui?.cards;
  const [wall, setWall] = useState<Wall | null | undefined>(undefined);   // the sprite of real members (undefined = still loading, null = not available)
  useEffect(() => { let on = true; if (cards) void loadWall().then((w) => { if (on) setWall(w); }); return () => { on = false; }; }, [cards]);
  const rowH = vh < 700 ? 38 : 46;   // short phones: the winners rows get a little tighter so the pair and Next fit under the board
  const rewardsRect: Rect = (() => { const bw = Math.min(330, vw - 40); return { x: Math.round((vw - bw) / 2 - 14), y: 56, w: bw + 28, h: 22 + WINNERS.length * rowH + 14 + 46 }; })();
  const hole: Rect | null = board ? rewardsRect : hs.id === id ? hs.r : null;   // a position measured for another beat is never used
  const n = step.id === id ? step.n : 0;
  const bi = sb.id === id ? sb.i : 0;
  const daily = id === 'post';   // 13 Dec: slide 2 = the daily board (seats, not names)
  const counted = useCountUp(daily ? DAILY_TOTAL : p.totalN, board && bi >= 0, reduced);
  const u = p.utts[Math.min(bi, p.utts.length - 1)];

  // new beat: start over
  useLayoutEffect(() => {
    setGave(false); setStep({ id, n: 0 }); setBn({ k: 0, m: 0 }); setSb({ id, i: 0 }); setOut(false); busy.current = false;
    timers.current.forEach((x) => window.clearTimeout(x)); timers.current = [];
    const g = window.setTimeout(() => setGave(true), id === 'join' ? 5000 : 3500);
    return () => { window.clearTimeout(g); timers.current.forEach((x) => window.clearTimeout(x)); };
  }, [id]);

  // watch the live app: where the element is now (it moves while the screen loads)
  useEffect(() => {
    const read = () => {
      if (ui && !ui.board) {
        const r = readHole(ui, 7), tr = ui.tapSel ? readHole({ t: [{ s: ui.tapSel, n: ui.tapN }], tap: 'hole' }, 4) : r;
        setHs((o) => (o.id === id && sameRect(o.r, r) && sameRect(o.tr, tr) ? o : { id, r, tr }));
      }
      setVw(window.innerWidth); setVh(window.innerHeight);
    };
    read();
    const iv = window.setInterval(read, 150);
    window.addEventListener('resize', read);
    return () => { window.clearInterval(iv); window.removeEventListener('resize', read); };
  }, [id]);   // eslint-disable-line react-hooks/exhaustive-deps

  const ready = board || (cards && (wall !== undefined || gave)) || !!hole || gave;
  const b0 = st ? st[0] : null;
  // beat 0: the birds pop in once the lit element is known; the speaker talks a beat later, the other bird reacts a beat after that
  useEffect(() => {
    if (!ready || n > 0) return undefined;
    const tm = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
    if (reduced) { setStep({ id, n: 3 }); cbs.current.shown(); return undefined; }
    setStep({ id, n: 1 });
    const fly = perched;   // already on screen: the words rise while the pair is still flying (overlaps the old line's fade)
    tm(() => { setStep({ id, n: 2 }); setBn((o) => ({ ...o, k: b0 && b0.who === 'kaew' ? o.k + 1 : o.k, m: b0 && b0.who === 'mango' ? o.m + 1 : o.m })); cbs.current.shown(); }, fly ? 170 : 520);
    tm(() => { setStep({ id, n: 3 }); setBn((o) => ({ ...o, k: b0 && b0.who === 'mango' ? o.k + 1 : o.k, m: b0 && b0.who === 'kaew' ? o.m + 1 : o.m })); }, fly ? 640 : 1000);
    return undefined;
  }, [ready, id]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (n >= 1 && !perched) setPerched(true); if (n >= 2 && holdNx) setHoldNx(false); }, [n]);   // eslint-disable-line react-hooks/exhaustive-deps
  // beat 1, 2 (the comeback): the next bird answers at once, the one before reacts half a second later
  useEffect(() => {
    const b1 = st && bi >= 1 ? st[Math.min(bi, st.length - 1)] : null;
    if (bi < 1 || sb.id !== id || !b1) return undefined;
    const tm = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
    if (reduced) { setStep({ id, n: 3 }); return undefined; }
    setStep({ id, n: 2 }); setBn((o) => ({ ...o, k: b1 && b1.who === 'kaew' ? o.k + 1 : o.k, m: b1 && b1.who === 'mango' ? o.m + 1 : o.m }));
    tm(() => { setStep({ id, n: 3 }); setBn((o) => ({ ...o, k: b1 && b1.who === 'mango' ? o.k + 1 : o.k, m: b1 && b1.who === 'kaew' ? o.m + 1 : o.m })); }, 480);
    return undefined;
  }, [bi, id]);   // eslint-disable-line react-hooks/exhaustive-deps
  // one tap = next beat: the line (and meme) fade first, then the next line pops (the second beat of a step ends the step)
  const advance = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    const go = () => { busy.current = false; setOut(false); if (bi < nb - 1) { setSb({ id, i: bi + 1 }); if (!reduced) setStep({ id, n: 2 }); } else { setHoldNx(true); cbs.current.next(); } };
    if (reduced) go(); else { leaveCopy(ghostRef.current); go(); }
  }, [bi, id, reduced, nb]);   // eslint-disable-line react-hooks/exhaustive-deps
  // the Join step: a tap on the real buttons goes through to the app, so its first line gives way to the comeback by itself (or on a tap anywhere else)
  useEffect(() => {
    if (!ui || ui.tap !== 'hole' || bi >= nb - 1 || n < 3) return undefined;
    const x = window.setTimeout(() => advance(), 2600);
    return () => window.clearTimeout(x);
  }, [id, bi, n]);   // eslint-disable-line react-hooks/exhaustive-deps

  // the last step: the real Join button glows (soft pink pulse; a still glow with reduced motion, see tour.css)
  useEffect(() => {
    if (id !== 'join') return undefined;
    document.body.classList.add('tr-joinglow');
    return () => document.body.classList.remove('tr-joinglow');
  }, [id]);

  // the visitor's REAL tap on the lit element (the Join step): it passes through to the app, then the tour ends
  useEffect(() => {
    if (!ui || ui.tap !== 'hole') return undefined;
    let tm = 0;
    const h = (e: MouseEvent) => {
      const r = hs.id === id ? hs.tr : null; if (!r) return;
      if (e.clientX >= r.x && e.clientX <= r.x + r.w && e.clientY >= r.y && e.clientY <= r.y + r.h) { window.clearTimeout(tm); tm = window.setTimeout(() => cbs.current.hole(), 320); }
    };
    document.addEventListener('click', h, true);
    return () => { document.removeEventListener('click', h, true); window.clearTimeout(tm); };
  }, [id, hs]);   // eslint-disable-line react-hooks/exhaustive-deps

  // the words block's height = the taller of the two lines of the step (it wraps differently in Thai and English), measured once the text is in the page, so the birds never jump between beats
  useLayoutEffect(() => {
    const el = measRef.current; if (!el) return;
    let h = 0; Array.from(el.children).forEach((c) => { h = Math.max(h, Math.ceil(c.getBoundingClientRect().height)); });
    if (h > 0 && Math.abs(h - wh) > 1) setWh(h);
  }, [p.utts.map((x) => x.t).join('|'), vw, p.lang, id]);   // eslint-disable-line react-hooks/exhaustive-deps

  // the instruction pill sits on the side of the lit element that the birds are NOT on; when that side has no room, the birds move over to make room
  const PH = 46, HAND = 50;   // PH = height the pill needs; HAND = the finger hangs this far below its tip (a pill under the element starts below the finger)
  const litHole = !!hole && !board && !cards;
  const place0 = placeFor(hole, vh);
  const pillBelow = litHole && hole ? (place0 === 'down' ? hole.y < 92 : vh - (hole.y + hole.h) >= 70 + HAND) : false;
  const layHole: Rect | null = litHole && hole ? (place0 === 'down' && pillBelow ? { ...hole, h: hole.h + PH + HAND } : place0 === 'up' && !pillBelow ? { ...hole, y: hole.y - PH, h: hole.h + PH } : hole) : hole;
  const tapR = hs.id === id ? hs.tr : null;   // only the real buttons are open; everything else is blocked (the card's close button, the feed behind)
  const tapMode: 'next' | 'hole' | 'vote' = !ui ? 'next' : ui.tap === 'vote' && !tapR && gave ? 'next' : ui.tap;   // no vote card on this screen (it did not load): the Next button moves on
  const openR: Rect | null = tapMode === 'next' ? (litHole ? hole : null) : tapR;
  // the Next button's own zone (safe-area aware): the birds, words and pill stay above it, and it hides itself when the lit element sits in that zone (the bottom tab bar)
  const hint = id === 'hello' ? HELLO_HINT[p.script] : (TOUR_HINT[id] || TOUR_HINT.soi);
  const hintWords = wordsOf(p.lang === 'th' ? hint.th : tx(hint.en));
  const short = vh <= 720;
  const NXB = (short ? 12 : 40) + sab, NXH = short ? 46 : 52;
  const nxBtn: Rect = { x: Math.round((vw - 236) / 2), y: vh - NXB - NXH, w: 236, h: NXH };
  const hideNx = litHole && !!hole && tapMode === 'next' && hole.x < nxBtn.x + nxBtn.w && hole.x + hole.w > nxBtn.x && hole.y < nxBtn.y + nxBtn.h + 8 && hole.y + hole.h > nxBtn.y - 8;
  const hintChars = hintWords.reduce((a, w) => a + w.s.length + 1, 0), pillInner = Math.min(vw - 32, 300) - 32;
  const pillLines = Math.max(1, Math.ceil(hintChars * (p.lang === 'th' ? 9.6 : 8.8) / pillInner));
  const nxPillH = openR ? 0 : (short ? 12 : 18) + pillLines * (short ? 19 : 20) + (short ? 6 : 10);
  const limit = (hideNx ? vh : nxBtn.y - nxPillH) - 8;
  const lay0 = layoutFor(layHole, vw, vh, wh, ui?.minTop || 0, cards, !!ui?.settle, limit);
  const heldLay = useRef<Lay | null>(null);
  if (ready) heldLay.current = lay0;
  const lay = ready || !heldLay.current ? lay0 : heldLay.current;   // the next step is still loading: everything stays where it was (no jump, no blank)
  const cb = st ? st[Math.min(bi, nb - 1)] : null;
  const who: Who = cb ? cb.who : 'kaew';
  const prevPose = (w: Who): string => { const q = st && bi > 0 ? st[Math.min(bi, nb) - 1] : null; return !q ? 'neutral' : w === 'kaew' ? q.k : q.m; };
  const curPose = (w: Who): string => {
    if (!cb) return 'neutral';
    const mine = w === 'kaew' ? cb.k : cb.m;
    if (w === who) return n >= 2 ? mine : prevPose(w);
    return n >= 3 ? mine : prevPose(w);
  };
  /** 9 Dec QA fix: a tap on the lit area or on Next moves to the NEXT STEP at once (the second line of the banter plays by itself a moment after the first). Only the vote step keeps beat-by-beat taps. */
  const skipStep = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    const go = () => { busy.current = false; setOut(false); setHoldNx(true); cbs.current.next(); };
    if (reduced) go(); else { leaveCopy(ghostRef.current); go(); }
  }, [reduced]);
  const tapNext = useCallback(() => { if (n >= 1) { if (ui?.tap === 'vote') advance(); else skipStep(); } }, [n, advance, skipStep, ui]);
  // the second line follows the first by itself (a step is two lines; nobody has to tap to hear the comeback)
  useEffect(() => {
    if (!ui || ui.tap === 'hole' || ui.tap === 'vote' || bi >= nb - 1 || n < 3 || reduced) return undefined;
    const x = window.setTimeout(() => advance(), AUTO_MS);
    return () => window.clearTimeout(x);
  }, [id, bi, n, reduced]);   // eslint-disable-line react-hooks/exhaustive-deps
  const heldHole = useRef<Rect | null>(null);
  if (!board && hole) heldHole.current = hole; else if (ready) heldHole.current = null;
  const dimHole = board ? null : hole || (!ready ? heldHole.current : null);
  const holeEl = useRef<SVGRectElement>(null), frameEl = useRef<SVGRectElement>(null);
  useFlipRect(holeEl, dimHole, reduced);
  useFlipRect(frameEl, dimHole, reduced);
  // a step with nothing lit (the winners board, the faces): the old hole closes to its centre instead of vanishing
  const lastHole = useRef<Rect | null>(null);
  const [closing, setClosing] = useState<Rect | null>(null);
  useEffect(() => {
    if (dimHole) { lastHole.current = dimHole; if (closing) setClosing(null); return undefined; }
    const lh = lastHole.current; lastHole.current = null;
    if (!lh || reduced) return undefined;
    setClosing(lh);
    const t = window.setTimeout(() => setClosing(null), 380);
    return () => window.clearTimeout(t);
  }, [!!dimHole]);   // eslint-disable-line react-hooks/exhaustive-deps
  const spot = dimHole || closing;
  const frame = spot;
  const bgOn = (board || cards || (!hole && gave)) && !ui?.page;   // a plain, dark or empty screen behind the birds: the app's own Bangkok night photo instead
  const dim = board ? 0.9 : cards ? 0.6 : ui?.dim != null ? ui.dim : id === 'hello' ? 0.55 : id === 'twins' || id === 'post' ? 0.9 : 0.8;
  const joinFall = id === 'join' && gave && !hs.r;
  /** tour8: a tap on the dim area never does nothing: the instruction shakes (and the line never moves on by accident) */
  const blockTap = () => { setSh((x) => x + 1); setNudge((x) => x + 1); };
  /** the open area: the lit element itself (Next mode: a tap on it moves on; hole / vote mode: the tap goes through to the real app) */
  const blockers = openR ? (<>
    <i className="tr-dim" onClick={blockTap} style={{ left: 0, right: 0, top: 0, height: openR.y }} />
    <i className="tr-dim" onClick={blockTap} style={{ left: 0, right: 0, top: openR.y + openR.h, bottom: 0 }} />
    <i className="tr-dim" onClick={blockTap} style={{ left: 0, width: openR.x, top: openR.y, height: openR.h }} />
    <i className="tr-dim" onClick={blockTap} style={{ left: openR.x + openR.w, right: 0, top: openR.y, height: openR.h }} />
    {tapMode === 'next' ? <button type="button" className="tr-hole" aria-label={t.next} onClick={tapNext} style={{ left: openR.x, top: openR.y, width: openR.w, height: openR.h }} /> : null}
  </>) : <i className="tr-dim" onClick={blockTap} style={{ inset: 0 }} />;
  const showNx = (ready && n >= 2 && (tapMode !== 'hole' || joinFall) && !hideNx) || (holdNx && !reduced && !(ready && (tapMode === 'hole' && !joinFall || hideNx)));
  /** where the finger and the pulsing ring go: the real element to tap, else the big Next button (nx) */
  const tgt: Rect | null = openR && ready && n >= 1 ? openR : null;
  const fx0 = tgt ? Math.round(tgt.x + tgt.w * (ui?.tapN === 2 ? 0.27 : 0.5)) : 0;
  const fy0 = tgt ? Math.round(pillBelow ? tgt.y + tgt.h - 8 : Math.min(tgt.y + tgt.h - 14, Math.max(tgt.y + 14, tgt.y + tgt.h * 0.55))) : 0;
  const pillW = Math.min(vw - 32, 300);
  const pillL = tgt && hole ? Math.round(Math.max(16, Math.min(vw - 16 - pillW, hole.x + hole.w / 2 - pillW / 2))) : 0;
  const pill = tgt && hole && id !== 'vote' ? (pillBelow ? { top: Math.round(hole.y + hole.h + 8 + HAND) } : { bottom: Math.round(vh - hole.y + 8) }) : null;
  const lead = cards && wall && n >= 1 ? Math.min(wall.lead, 10) : 0;
  const fan = lead ? fanLayout(lead, vw, 58, Math.min(lay.wordsTop - 12, Math.round(vh * 0.5))) : [];
  const wg = cards && wall && n >= 1 ? wallGeometry(wall, vw, vh) : null;
  const ws = u ? wordsOf(u.t) : [];
  const memeId: MemeId | undefined = u?.meme;
  const meme = memeId ? { id: memeId, cap: p.lang === 'th' ? MEME_CAP[memeId].th : tx(MEME_CAP[memeId].en) } : null;
  // the words rise above the speaker: centred on its beak, never closer than 18 px to an edge
  const beakX = who === 'kaew' ? lay.xk + K_R * 0.55 : lay.xm - M_L * 0.55;
  const wLeft = Math.max(MARGIN, Math.min(vw - MARGIN - lay.wordsW, Math.round(beakX - lay.wordsW / 2)));
  const wx0 = Math.max(6, lay.xk - K_L * 0.8), wx1 = Math.min(vw - 6, lay.xm + M_R * 0.7);

  return (
    <div className="tr-stage" id="tourStage" role="dialog" aria-label={t.label} lang={p.lang} data-beat={id} data-script={p.script} data-place={lay.place} data-n={n} data-who={who} data-ready={ready ? '1' : '0'} data-reduced={reduced ? '1' : '0'}>
      <div className={`tr-bg${bgOn ? ' on' : ''}`} style={{ backgroundImage: `linear-gradient(180deg, rgba(6,6,14,.62) 0%, rgba(6,6,14,.18) 34%, rgba(6,6,14,.5) 72%, rgba(6,6,14,.82) 100%), url('${base()}media/board/skyline.jpg')` }} aria-hidden="true" />
      <svg className="tr-svg" width={vw} height={vh} viewBox={`0 0 ${vw} ${vh}`} aria-hidden="true">
        <defs><mask id="trHoleMask" maskUnits="userSpaceOnUse" x="0" y="0" width={vw} height={vh}>
          <rect x="0" y="0" width={vw} height={vh} fill="#fff" />
          {spot ? <rect ref={holeEl} className={`tr-spot-hole${dimHole ? '' : ' cl'}`} x={spot.x} y={spot.y} width={spot.w} height={spot.h} rx={Math.min(20, spot.h / 2, spot.w / 2)} fill="#000" /> : null}
        </mask></defs>
        <rect className="tr-dimr" x="0" y="0" width={vw} height={vh} fill="#06060e" style={{ opacity: dim }} mask="url(#trHoleMask)" />
        {frame ? <rect ref={frameEl} key={nudge} className={`tr-frame${nudge && !reduced ? ' nd' : ''}${dimHole ? '' : ' cl'}`} x={frame.x} y={frame.y} width={frame.w} height={frame.h} rx={Math.min(20, frame.h / 2)} fill="none" stroke="#FF6FB5" strokeWidth="2" vectorEffect="non-scaling-stroke" /> : null}
      </svg>
      {tx(blockers)}
      {wg && wall ? (
        <>
          <div className={`tr-wall${reduced ? ' still' : ''}`} id="tourWall" data-count={wall.n} aria-hidden="true" style={{ ['--y0' as string]: `${wg.y0}px`, ['--y1' as string]: `${wg.y1}px`, ['--wu' as string]: `url('${wall.url}')`, ['--ws' as string]: `${wg.bgW}px ${wg.bgH}px`, width: vw, height: wg.H }}>
            <div className="tr-wd" style={{ left: wg.x0, width: wg.tw * wg.cols }}>
              {Array.from({ length: wall.n }, (_, i) => {
                const r = Math.floor(i / wg.cols), c = i % wg.cols;
                return <i key={i} className="tr-wt" style={{ width: wg.tw, height: wg.tw, left: c * wg.tw, top: r * wg.tw, backgroundPosition: `${-(i % wall.cols) * wg.tw}px ${-Math.floor(i / wall.cols) * wg.tw}px`, ['--d' as string]: `${1500 + r * 55 + (c % 3) * 12}ms` }} />;
              })}
            </div>
          </div>
          <div className="tr-wshade" aria-hidden="true" />
        </>
      ) : null}
      {fan.length && wall ? (
        <div className={`tr-fan${reduced ? ' still' : ''}`} id="tourFan" data-count={fan.length} aria-hidden="true">
          {fan.map((c, i) => (
            <div className="tr-fc" key={i} style={{ left: c.x, top: c.y, width: c.w, height: c.h, zIndex: 1 + i, ['--rot' as string]: `${c.rot}deg`, ['--dl' as string]: `${i * 70}ms` }}>
              <div className="tr-fi" style={{ animationDelay: `${(i * 0.37) % 2}s`, backgroundImage: `url('${wall.url}')`, backgroundSize: `${wall.cols * c.w}px auto`, backgroundPosition: `${-(i % wall.cols) * c.w}px ${-Math.floor(i / wall.cols) * c.w}px` }}>
                <i className="tr-ft" style={{ ['--dl' as string]: `${i * 70 + 300}ms` }}>✓</i>
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {board && n >= 1 && !reduced && !daily ? <Fireworks /> : null}
      {daily && n >= 1 ? <Slide2Scene lang={p.lang} bi={bi} name={p.inviteName || ''} photo={p.invitePhoto || null} asset={asset} reduced={reduced} h={rewardsRect.h - 8} top={rewardsRect.y + 12} w={Math.min(330, vw - 40)} /> : null}
      {board && !daily && n >= 1 ? (
        <div className="tr-board" id="tourBoard" style={{ top: rewardsRect.y + 12, width: Math.min(330, vw - 40), ['--rh' as string]: `${rowH}px` }} lang={p.lang}>
          {daily ? <p className="tr-wk">{tx(t.today)} <small style={{ opacity: 0.6, fontWeight: 600 }}>· {tx(t.fr)}</small></p> : <p className="tr-wk">{p.lang === 'th' ? WINNERS_WEEK.th : tx(WINNERS_WEEK.en)}</p>}
          {daily ? DAILY_SEATS.map((w) => (
            <div className="tr-wr" key={w.rank} data-rank={w.rank}>
              <b className="tr-wn" style={w.rank.length > 1 ? { fontSize: 10.5, whiteSpace: 'nowrap', letterSpacing: -0.3 } : undefined}>{w.rank.replace('-', '–')}</b>
              <span className="tr-wm">{p.lang === 'th' ? w.th : tx(w.en)}{w.fr ? <small style={{ marginLeft: 6, opacity: 0.75 }}>👥</small> : null}</span>
              <b className="tr-wb">{tx(w.baht)}</b>
            </div>
          )) : WINNERS.map((w) => (
            <div className="tr-wr" key={w.rank} data-rank={w.rank}>
              <b className="tr-wn">{tx(w.rank)}</b>
              {w.photo ? <img src={asset(w.photo)} alt="" draggable={false} /> : <i className="tr-wi" aria-hidden="true">{(p.lang === 'th' ? w.th : tx(w.en)).slice(0, 1).toUpperCase()}</i>}
              <span className="tr-wm">{p.lang === 'th' ? w.th : tx(w.en)}</span>
              <b className="tr-wb">{fmt(w.baht)}</b>
            </div>
          ))}
        </div>
      ) : null}
      {board && !daily && n >= 1 ? <p className="tr-count" id="tourCount" aria-label={p.totalTx} style={{ top: rewardsRect.y + 12 + 22 + WINNERS.length * rowH + 6 }}>{fmt(counted)} <span>{daily ? t.day : t.every}</span></p> : null}
      {ready && ui?.page && !board ? <i className="tr-wfade" aria-hidden="true" style={{ top: Math.max(0, lay.wordsTop - 40), height: Math.min(vh, lay.wire + T_DN + 24) - Math.max(0, lay.wordsTop - 40) }} /> : null}
      {ready || perched ? (
        <svg className={`tr-wire${perched ? ' tr-wire2' : ''}`} key={`${lay.wire}.${lay.xk}`} width={vw} height={vh} viewBox={`0 0 ${vw} ${vh}`} aria-hidden="true">
          <defs><linearGradient id="trWg" gradientUnits="userSpaceOnUse" x1={wx0} x2={wx1} y1="0" y2="0"><stop offset="0" stopColor="#0b0b16" stopOpacity="0" /><stop offset=".16" stopColor="#0b0b16" /><stop offset=".84" stopColor="#0b0b16" /><stop offset="1" stopColor="#0b0b16" stopOpacity="0" /></linearGradient>
            <linearGradient id="trWh" gradientUnits="userSpaceOnUse" x1={wx0} x2={wx1} y1="0" y2="0"><stop offset="0" stopColor="#e4e6ff" stopOpacity="0" /><stop offset=".2" stopColor="#e4e6ff" stopOpacity=".85" /><stop offset=".8" stopColor="#e4e6ff" stopOpacity=".85" /><stop offset="1" stopColor="#e4e6ff" stopOpacity="0" /></linearGradient></defs>
          <g fill="none" strokeLinecap="round">
            <path d={`M${wx0} ${lay.wire + 12} L${wx1} ${lay.wire + 12}`} stroke="url(#trWg)" strokeWidth="2.2" opacity=".7" />
            <path d={`M${wx0} ${lay.wire + 0.5} L${wx1} ${lay.wire + 0.5}`} stroke="url(#trWg)" strokeWidth="4.6" />
            <path d={`M${wx0} ${lay.wire - 1.4} L${wx1} ${lay.wire - 1.4}`} stroke="url(#trWh)" strokeWidth="1.4" />
          </g>
        </svg>
      ) : null}
      <button type="button" className="tr-skip" id="tourSkip" onClick={p.onSkip}>{tx(t.skip)}</button>
      {/* 23 Dec (founder: one language control everywhere for guests): on every step, not only the first */}
      <LangPick lang={p.lang} kind="tour" id="tourLang" mini={p.beat.step > 1} />
      <p className="tr-ctr" id="tourCtr" aria-label={`${t.step} ${p.beat.step} / ${TOUR_STEPS}`}>{tx(p.beat.step)} / {tx(TOUR_STEPS)}</p>
      {tgt ? (
        <>
          <i className={`tr-ring${reduced ? ' still' : ''}`} aria-hidden="true" style={{ left: tgt.x - 3, top: tgt.y - 3, width: tgt.w + 6, height: tgt.h + 6, borderRadius: Math.min(22, tgt.h / 2 + 3) }} />
          {pill ? <div key={`pl-${id}`} className="tr-pill tr-pill-wait" id="tourHint" style={{ left: pillL, width: pillW, ...pill }}><span key={sh} className={sh ? 'sh' : ''}>{hintWords.map((w, i) => <Fragment key={i}><b className={w.pink ? 'pk' : ''}>{tx(w.s)}</b>{i < hintWords.length - 1 ? ' ' : ''}</Fragment>)}</span></div> : null}
          <Hand x={fx0} y={fy0} reduced={reduced} />
        </>
      ) : null}
      {showNx ? (
        <div className="tr-nx" id="tourNx">
          {!tgt || id === 'vote' ? <div key={`pn-${id}`} className="tr-pill tr-pill-nx tr-pill-wait" id="tourHint"><span key={`${id}.${sh}`} className={sh ? 'sh' : 'fi'}>{hintWords.map((w, i) => <Fragment key={i}><b className={w.pink ? 'pk' : ''}>{tx(w.s)}</b>{i < hintWords.length - 1 ? ' ' : ''}</Fragment>)}</span></div> : null}
          <div className="tr-nb">
            <button type="button" className="tr-next" id="tourNext" onClick={joinFall ? p.onJoinFallback : tapNext}>{joinFall ? t.join : t.next}</button>
            {!tgt ? <><i className={`tr-ring tr-ring-nx${reduced ? ' still' : ''}`} aria-hidden="true" /><Hand nx reduced={reduced} /></> : null}
          </div>
        </div>
      ) : null}
      {st ? (
        <div className="tr-meas" ref={measRef} aria-hidden="true" style={{ width: lay.wordsW }}>
          {p.utts.map((x, k) => <div key={k} className="tr-words tr-m">{wordsOf(x.t).map((w, i) => <span key={i} className="tr-ww">{tx(w.s)}{' '}</span>)}</div>)}
        </div>
      ) : null}
      {u ? (
        <div className={`tr-words${n >= 2 ? ' on' : ''}${out ? ' out' : ''}${reduced ? ' still' : ''}`} id="tourWords" data-who={who} data-beat={bi} data-place={lay.place} style={{ top: lay.wordsTop, left: wLeft, width: lay.wordsW, height: wh, justifyContent: lay.place === 'up' ? 'flex-end' : 'flex-start', visibility: ready ? 'visible' : 'hidden' }}>
          <div>{ws.map((w, i) => <span key={`${id}.${bi}.${i}`} className={`tr-ww${w.pink ? ' pk' : ''}`} style={{ animationDelay: reduced ? undefined : `${i * 70}ms` }}>{tx(w.s)}{' '}</span>)}</div>
        </div>
      ) : null}
      {meme && n >= 3 ? (() => {
        const mw = 132, mh = 74, tilt = ({ think: -5, phone: 5, taxi: -4, feet: -3, pigeon: 4 } as Partial<Record<MemeId, number>>)[meme.id] ?? (who === 'kaew' ? -3 : 3);
        const cx = Math.max(mw / 2 + 6, Math.min(vw - 6 - mw / 2, (lay.xk + lay.xm) / 2)), cy = lay.wire - 62;
        return (
          <div className={`tr-meme${out ? ' gone' : ''}${reduced ? ' still' : ''}`} id="tourMeme" data-meme={meme.id} key={`${id}.${bi}`} style={{ left: Math.round(cx - mw / 2), top: Math.round(cy - mh / 2), width: mw, ['--rot' as string]: `${tilt}deg` }}>
            <img src={asset(`memes/${meme.id}.webp`)} alt="" draggable={false} width={mw} height={mh} />
            {meme.cap ? <span className="tr-mc">{tx(meme.cap)}</span> : null}
          </div>
        );
      })() : null}
      {ready || perched ? (
        <>
          <Bird s={lay.s} who="kaew" x={lay.xk} wire={lay.wire} cur={curPose('kaew')} popped={n >= 1 || perched} reduced={reduced} bounce={bn.k} delay={who === 'kaew' ? 0 : 90} />
          <Bird s={lay.s} who="mango" x={lay.xm} wire={lay.wire} cur={curPose('mango')} popped={n >= 1 || perched} reduced={reduced} bounce={bn.m} delay={who === 'mango' ? 0 : 90} />
        </>
      ) : null}
      <div className="tr-ghosts" ref={ghostRef} aria-hidden="true" />
      <p className="tr-sr" aria-live="polite">{u ? plain(u.t) : ''}</p>
    </div>
  );
}
