/**
 * Parrot tour v3 stage (8 Dec 2026): a thin Bangkok power line across the top where Kaew (female, all green) and Mango (male, red neck ring) perch;
 * the guide flies off the wire to the REAL element, lands, points, and flies back; words pop out of the speaking bird's beak a few at a time;
 * Mango's punchlines slap a meme picture on the screen; the Rewards stop shows the real first prize week with fireworks.
 * Art faces RIGHT (mirrored with scaleX(-1) to face left). Colours: black, blue, pink only. No member counts anywhere.
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Fx, PALETTES } from './V5Celebrate';
import type { Beat, BeatId, TourFlowId } from './tourLogic';
import { MEME_CAP, WINNERS, WINNERS_WEEK, breaths, movesOf, wordCount, type MemeId, type Move, type Utt, type Who } from './tourScript';

export type { Who } from './tourScript';

const TX = {
  en: { skip: 'Skip', next: 'Next', join: 'Join', kaew: 'Kaew', mango: 'Mango', label: 'Kring tour' },
  th: { skip: 'ข้าม', next: 'ถัดไป', join: 'สมัคร', kaew: 'แก้ว', mango: 'มะม่วง', label: 'ทัวร์กริ๊ง' },
};
export const tourTx = (lang: string) => (lang === 'th' ? TX.th : TX.en);
const base = () => ((import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL) || '/';

/* ───────────────────────────── art ───────────────────────────── */
type Pose = 'tilt' | 'talk' | 'point' | 'land' | 'up' | 'down';
/**
 * The art, with the point where its FEET touch (ax, ay = native pixels inside that picture) and a scale `s` (x SC) that keeps the bird's head the same size in every pose.
 * Every picture is placed so its feet anchor sits exactly on the bird's anchor (the bottom centre of its box): swapping poses never moves the feet.
 * Kaew = all green, no ring; Mango = red neck ring.
 */
type PA = { w: number; h: number; ax: number; ay: number; s: number };
const POSE_ART: Record<Who, Record<Pose, PA>> = {
  kaew: {
    tilt: { w: 213, h: 240, ax: 146, ay: 181, s: 1 }, talk: { w: 200, h: 240, ax: 144, ay: 183, s: 1 }, point: { w: 400, h: 212, ax: 284, ay: 187, s: 0.77 },
    land: { w: 263, h: 240, ax: 184, ay: 174, s: 1.15 }, up: { w: 244, h: 240, ax: 114, ay: 218, s: 1.08 }, down: { w: 328, h: 240, ax: 200, ay: 135, s: 0.9 },
  },
  mango: {
    tilt: { w: 241, h: 240, ax: 182, ay: 172, s: 1 }, talk: { w: 200, h: 240, ax: 128, ay: 189, s: 1 }, point: { w: 400, h: 227, ax: 275, ay: 219, s: 0.77 },
    land: { w: 288, h: 240, ax: 201, ay: 154, s: 1.15 }, up: { w: 286, h: 240, ax: 150, ay: 237, s: 1.08 }, down: { w: 325, h: 240, ax: 122, ay: 105, s: 0.9 },
  },
};
/** the fly cycle strips (n frames of w x h), the feet anchor inside a frame, shown at FS so the head matches the perched bird */
const FLY: Record<Who, { n: number; w: number; h: number; ax: number; ay: number }> = { kaew: { n: 12, w: 184, h: 200, ax: 96, ay: 166 }, mango: { n: 13, w: 195, h: 200, ax: 96, ay: 158 } };
const SC = 0.27, FS = 0.6, FLY_FPS = 24;
const BW = 140, BH = 92;   // the box a bird stands in (the feet anchor is its bottom centre)
const BIRD_H = 65;         // a standing bird is about this tall
const CONTACT = 2.3;       // the wire is 4.6 thick: the feet rest on its top edge, this far above its centre line
const CROUCH = 120;        // ms of crouch before a take-off
const NAME_COLOR: Record<Who, string> = { kaew: '#6f8cff', mango: '#ff6be1' };
const bird = (who: Who, f: string) => `${base()}media/parrots/${who}_${f}.webp`;
const asset = (p: string) => `${base()}media/parrots/${p}`;
let preloaded = false;
export function preloadParrots(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const w of ['kaew', 'mango'] as Who[]) for (const f of ['fly_cycle', 'tilt', 'talk', 'point', 'land', 'up', 'down']) { const i = new Image(); i.decoding = 'async'; i.src = bird(w, f); }
  for (const m of ['think', 'feet', 'phone', 'taxi', 'pigeon']) { const i = new Image(); i.decoding = 'async'; i.src = asset(`memes/${m}.webp`); }
  for (const w of WINNERS) { const i = new Image(); i.decoding = 'async'; i.src = asset(w.photo); }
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

type Pt = { x: number; y: number };
type Act = 'none' | 'bob' | 'chat' | 'nod' | 'bounce';
/** a point on the flight curve (quadratic bezier, eased) */
const curve = (a: Pt, c: Pt, b: Pt, t: number): Pt => { const u = 1 - t; return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y }; };
/** the control point of a flight that never crosses an obstacle (the lit element, Skip): the plain arc if it is clear, else the shortest clear detour found on a grid */
function routeCtrl(a: Pt, b: Pt, lift: number, avoid: { x: number; y: number; w: number; h: number }[]): Pt {
  const base = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - lift };
  if (!avoid.length) return base;
  const inter = (q: Pt, r: { x: number; y: number; w: number; h: number }) => { const bx = q.x - 38, by = q.y - 80; return bx < r.x + r.w && bx + 76 > r.x && by < r.y + r.h && by + 78 > r.y; };
  const clear = (c: Pt) => {
    const inside = avoid.map((r) => inter(a, r));   // a bird that starts on top of an obstacle may leave it, but never cross it again
    for (let i = 1; i <= 39; i++) {
      const q = curve(a, c, b, i / 40);
      if (Math.hypot(q.x - b.x, q.y - b.y) < 60) break;   // the last stretch is the landing next to the element
      for (let k = 0; k < avoid.length; k++) { const hitNow = inter(q, avoid[k]); if (inside[k]) { if (!hitNow) inside[k] = false; } else if (hitNow) return false; }
    }
    return true;
  };
  if (clear(base)) return base;
  const W = typeof window === 'undefined' ? 390 : window.innerWidth, H = typeof window === 'undefined' ? 844 : window.innerHeight;
  let best: Pt | null = null, bc = Infinity;
  for (let x = -70; x <= W + 70; x += 28) for (let y = -30; y <= H; y += 28) {
    const c = { x: 2 * x - (a.x + b.x) / 2, y: 2 * y - (a.y + b.y) / 2 };
    const cost = Math.hypot(a.x - x, a.y - y) + Math.hypot(b.x - x, b.y - y);
    if (cost < bc && clear(c)) { bc = cost; best = c; }
  }
  return best || base;
}
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/* ───────────────────────────── the power line ───────────────────────────── */
let WIRE_Y = 168; const WIRE_SAG = 7, WIRE_MIN = 168, WIRE_MAX = 330;   // WIRE_Y follows the screen (see pickWireY)
/** where the wire hangs on this screen: the first height (from just under the top tab row, Skip and the sub-tabs) where neither perched bird would cover any text, button or the lit element */
function pickWireY(vw: number, hole: Rect | null): number {
  const rs: Rect[] = [];
  document.querySelectorAll('body *').forEach((e) => {
    if (e.closest('#tourStage')) return;
    const tg = e.tagName;
    if (tg === 'SCRIPT' || tg === 'STYLE' || tg === 'path' || tg === 'svg') return;
    const txt = e.children.length === 0 && (e.textContent || '').trim();
    if (!txt && tg !== 'BUTTON' && tg !== 'INPUT' && tg !== 'TEXTAREA') return;
    const b = e.getBoundingClientRect(); if (b.width < 3 || b.height < 3 || b.height > 120 || b.bottom < 0 || b.top > WIRE_MAX + 20) return;
    rs.push({ x: b.left, y: b.top, w: b.width, h: b.height });
  });
  if (hole) rs.push(hole);
  const sk = document.getElementById('tourSkip'); if (sk) { const b = sk.getBoundingClientRect(); rs.push({ x: b.left, y: b.top, w: b.width, h: b.height }); }
  for (let y = WIRE_MIN; y <= WIRE_MAX; y += 6) {
    const ok = (['kaew', 'mango'] as Who[]).every((w) => { const x = Math.round(vw * (w === 'kaew' ? 0.42 : 0.7)); const bx: Rect = { x: x - 30, y: y - 68, w: 60, h: 74 }; return !rs.some((r) => r.x < bx.x + bx.w - 2 && r.x + r.w > bx.x + 2 && r.y < bx.y + bx.h - 2 && r.y + r.h > bx.y + 2); });
    if (ok) return y;
  }
  return WIRE_MIN;
}   // below the top tab row (Reels / Ask BKK / Soi), the sub-tabs under it (Thread / Questions) and Skip: perched birds (65 tall) never cover a label
/** the width of the screen the line is drawn for (set by the stage) */
let WIRE_VW = 390;
/** the line is the curve M-12 0 Q vw/2 2*SAG vw+12 0 moved down by WIRE_Y: x is linear in t, so the height at x is exact */
const wt = (x: number, vw: number) => Math.max(0, Math.min(1, (x + 12) / (Math.max(1, vw) + 24)));
/** height of the line's centre at x */
export const wireAt = (x: number, vw: number): number => { const t = wt(x, vw); return WIRE_Y + 4 * WIRE_SAG * t * (1 - t); };
/** slope (dy/dx) of the line at x */
export const wireSlope = (x: number, vw: number): number => { const t = wt(x, vw); return (4 * WIRE_SAG * (1 - 2 * t)) / (Math.max(1, vw) + 24); };
/** where a bird at x on the line puts its feet: on the top edge of the line */
export const wireFeet = (x: number, vw: number): number => wireAt(x, vw) - CONTACT;
const perchOf = (who: Who, vw: number): Pt => { const x = Math.round(vw * (who === 'kaew' ? 0.42 : 0.7)); return { x, y: wireFeet(x, vw) }; };

/* ───────────────────────────── one parrot ───────────────────────────── */
export interface BirdH { move: (m: Move) => void; shuffle: (dx: number) => void; tilt: (deg?: number) => void; jolt: () => void; preen: () => void; perched: () => boolean; offset: () => number; dip: (kf: Keyframe[], ms: number) => void }
interface BirdP {
  who: Who; at: Pt | null; face: 1 | -1; pose: Pose; act: Act; from: Pt; delay?: number; reduced: boolean; epoch: string; id: string; quick?: boolean; avoid?: () => { x: number; y: number; w: number; h: number }[];
  onLanded?: (epoch: string) => void; onTake?: () => void; onTouch?: () => void; perch: boolean;
}
/**
 * `at` = where its feet go (null = stay where it is). When `at` changes the bird crouches (the line dips and springs), FLIES there (fly strip facing the way it
 * travels, curved path, ~1 s, moved with transforms), arrives with wings spread (land pose, feet first), settles (squash, the line dips) and then holds `pose` with `act`.
 * Every picture is placed by its feet anchor, so the feet are on `at` in every pose. On the line the bird leans with the line's slope and dips with it.
 * Reduced motion: no flight, it just stands there.
 */
const Bird = forwardRef<BirdH, BirdP>(function Bird(p, hRef) {
  const ref = useRef<HTMLDivElement>(null);
  const shRef = useRef<HTMLDivElement>(null);
  const rtRef = useRef<HTMLDivElement>(null);
  const biRef = useRef<HTMLDivElement>(null);
  const pos = useRef<Pt | null>(null);
  const tgt = useRef<Pt | null>(null);
  const anim = useRef<Animation | null>(null);
  const dipA = useRef<Animation | null>(null);
  const timers = useRef<number[]>([]);
  const ovT = useRef(0);   // the timer that ends a temporary pose: never cancelled by a new flight (a pose must never get stuck)
  const sx = useRef(0);
  const [mode, setMode] = useState<'fly' | 'land' | 'pose'>('pose');
  const [ovr, setOvr] = useState<Pose | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);
  const cb = useRef(p); cb.current = p;
  const lastEpoch = useRef('');
  const modeRef = useRef(mode); modeRef.current = mode;
  const place = (el: HTMLElement, t: Pt) => { el.style.transform = `translate3d(${(t.x - BW / 2).toFixed(2)}px, ${(t.y - BH).toFixed(2)}px, 0)`; };
  /** a few px move (the line itself was re-hung): ease with the same curve and time as the line so the feet never leave it */
  const placeSoft = (el: HTMLElement, t: Pt) => {
    el.style.transition = 'transform .45s ease'; place(el, t);
    timers.current.push(window.setTimeout(() => { el.style.transition = ''; }, 480));
  };
  const ax = p.at ? p.at.x : null, ay = p.at ? p.at.y : null;
  /** y of the line under the feet when the bird has shuffled sideways by dx */
  const lineDy = (dx: number) => { const t = tgt.current; return t ? wireAt(t.x + dx, WIRE_VW) - wireAt(t.x, WIRE_VW) : 0; };
  /** lean with the line (only on the line) */
  const lean = (on: boolean) => {
    const el = rtRef.current, t = tgt.current; if (!el) return;
    const deg = on && t ? (Math.atan(wireSlope(t.x + sx.current, WIRE_VW)) * 180) / Math.PI : 0;
    el.style.transform = deg ? `rotate(${deg.toFixed(2)}deg)` : '';
  };
  const air = (ms: number) => { const el = ref.current; if (!el) return; el.dataset.air = '1'; timers.current.push(window.setTimeout(() => { el.dataset.air = '0'; }, ms)); };
  useImperativeHandle(hRef, () => ({
    /** a punchline or a reaction: its own pose and motion (forward = the way the bird faces); turns about the feet */
    move: (m: Move) => {
      const el = biRef.current; if (!el || typeof el.animate !== 'function') return;
      const A = (fr: Keyframe[], d: number, e = 'ease-in-out') => { el.animate(fr, { duration: d, easing: e }); };
      const P = (po: Pose, ms: number) => { setOvr(po); window.clearTimeout(ovT.current); ovT.current = window.setTimeout(() => setOvr(null), ms); };
      const tf = (t: string): Keyframe => ({ transform: t });
      switch (m) {
        case 'deadpan': A([tf('none'), tf('rotate(-4deg) scale(1.1)'), tf('rotate(-4deg) scale(1.1)'), tf('none')], 1000); break;
        case 'shrug': P('up', 700); air(800); A([tf('translateY(0)'), tf('translateY(-7px) scale(1.06)'), tf('translateY(0)'), tf('translateY(-5px) scale(1.04)'), tf('translateY(0)')], 800); break;
        case 'lean': P('point', 800); A([tf('translateX(0)'), tf('translateX(9px) rotate(5deg)'), tf('translateX(9px) rotate(5deg)'), tf('translateX(0)')], 900); break;
        case 'hopfreeze': air(700); A([tf('translateY(0)'), tf('translateY(-18px)'), tf('translateY(0)'), tf('translateY(0) scale(.96)'), tf('translateY(0) scale(.96)')], 700, 'cubic-bezier(.3,.9,.4,1)'); P('land', 520); break;
        case 'sulk': P('down', 900); A([tf('none'), tf('translateX(-8px) rotate(-9deg)'), tf('translateX(-8px) rotate(-9deg)'), tf('none')], 1000); break;
        case 'sideeye': A([tf('rotate(0)'), tf('rotate(15deg) scale(1.05)'), tf('rotate(15deg) scale(1.05)'), tf('rotate(0)')], 950); break;
        case 'point': P('point', 700); A([tf('none'), tf('translateX(7px)'), tf('translateX(7px)'), tf('none')], 800); break;
        case 'bounce': air(560); A([tf('translateY(0)'), tf('translateY(-11px)'), tf('translateY(0)'), tf('translateY(-8px)'), tf('translateY(0)')], 560, 'ease-out'); break;
        case 'cheer': P('up', 620); air(640); A([tf('translateY(0) rotate(0)'), tf('translateY(-10px) rotate(-4deg)'), tf('translateY(0) rotate(3deg)'), tf('translateY(-6px) rotate(-2deg)'), tf('none')], 640); break;
        case 'hopback': air(900); A([tf('none'), tf('translate(-16px,-9px) rotate(-7deg)'), tf('translate(-14px,0)'), tf('translate(-14px,0)'), tf('none')], 900); break;
        case 'flap': P('land', 560); A([tf('rotate(0)'), tf('rotate(-6deg)'), tf('rotate(6deg)'), tf('rotate(-5deg)'), tf('rotate(0)')], 560, 'linear'); break;
        case 'snap': A([tf('rotate(0)'), tf('rotate(-17deg)'), tf('rotate(-17deg)'), tf('rotate(0)')], 600, 'cubic-bezier(.2,.9,.3,1)'); break;
        case 'startle': P('up', 420); air(420); A([tf('translateY(0) scale(1)'), tf('translateY(-6px) scale(1.12)'), tf('translateY(0) scale(1)')], 420, 'ease-out'); break;
      }
    },
    /** a sideways step along the line: the feet follow its curve and the bird leans to its slope */
    shuffle: (dx: number) => {
      const el = shRef.current; if (!el || typeof el.animate !== 'function') return;
      const a = sx.current, b = sx.current + dx; sx.current = b;
      el.animate([{ transform: `translate3d(${a}px,${lineDy(a)}px,0)` }, { transform: `translate3d(${(a + b) / 2}px,${lineDy((a + b) / 2) - 1.5}px,0)`, offset: 0.5 }, { transform: `translate3d(${b}px,${lineDy(b)}px,0)` }], { duration: 380, easing: 'ease-in-out', fill: 'forwards' });
      lean(true);
    },
    tilt: (deg = -9) => { const el = biRef.current; if (el && typeof el.animate === 'function') el.animate([{ transform: 'rotate(0)' }, { transform: `rotate(${deg}deg)`, offset: 0.25 }, { transform: `rotate(${deg}deg)`, offset: 0.75 }, { transform: 'rotate(0)' }], { duration: 900, easing: 'ease-in-out' }); },
    jolt: () => { const el = shRef.current; if (el && typeof el.animate === 'function') el.animate([{ transform: `translate3d(${sx.current}px,${lineDy(sx.current)}px,0) rotate(0)` }, { transform: `translate3d(${sx.current + 7}px,${lineDy(sx.current + 7)}px,0) rotate(6deg)`, offset: 0.35 }, { transform: `translate3d(${sx.current}px,${lineDy(sx.current)}px,0) rotate(0)` }], { duration: 420, easing: 'ease-out' }); },
    preen: () => { setOvr('down'); window.clearTimeout(ovT.current); ovT.current = window.setTimeout(() => setOvr(null), 1100); },
    perched: () => modeRef.current === 'pose' && !anim.current && cb.current.perch,
    offset: () => sx.current,
    /** the line dips (landing, take-off, a bump): a bird standing on it goes down and up with it */
    dip: (kf: Keyframe[], ms: number) => {
      const el = ref.current; if (!el || typeof el.animate !== 'function' || anim.current || modeRef.current === 'fly' || !cb.current.perch) return;
      dipA.current?.cancel();
      dipA.current = el.animate(kf, { duration: ms, easing: 'ease-out', composite: 'add' });
    },
  }), []);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return undefined;
    if (!pos.current) { pos.current = p.from; place(el, p.from); el.dataset.air = '0'; }   // first time: off screen, ready to fly in
    return undefined;
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || ax === null || ay === null) return undefined;
    const to = { x: ax, y: ay };
    const clear = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };
    const fresh = lastEpoch.current !== p.epoch; lastEpoch.current = p.epoch;
    const ep = p.epoch;
    const onLine = () => cb.current.perch;
    // the same target again within the same beat (a re-measure of a few px): just stay put
    if (!fresh && tgt.current && Math.hypot(tgt.current.x - to.x, tgt.current.y - to.y) < 14 && !anim.current) { tgt.current = to; pos.current = to; placeSoft(el, to); lean(onLine()); el.dataset.line = onLine() ? '1' : '0'; return undefined; }
    clear(); el.dataset.line = '0';
    const wasFlying = !!anim.current;
    let start = pos.current || p.from;
    if (anim.current) { const r = el.getBoundingClientRect(); start = { x: r.left + BW / 2, y: r.bottom }; anim.current.cancel(); anim.current = null; }
    tgt.current = to;
    sx.current = 0; if (shRef.current) { try { shRef.current.getAnimations().forEach((a) => a.cancel()); } catch { /* old webview */ } }
    const dist = Math.hypot(to.x - start.x, to.y - start.y);
    const settle = () => {
      const bi = biRef.current;
      if (bi && typeof bi.animate === 'function') bi.animate([{ transform: 'none' }, { transform: 'scale(1.035, .955)', offset: 0.32 }, { transform: 'scale(.99, 1.015)', offset: 0.68 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
    };
    const land = () => {
      anim.current = null; pos.current = to; place(el, to); modeRef.current = 'land'; setMode('land'); lean(onLine()); el.dataset.fl = '0'; el.dataset.line = onLine() ? '1' : '0';
      if (cb.current.perch) cb.current.onTouch?.();
      settle();
      timers.current.push(window.setTimeout(() => setMode('pose'), 240));
      // on the line the first words may start at once; on a lit element they wait until the wings are folded (the land pose hangs below the feet, where the words go)
      if (onLine()) cb.current.onLanded?.(ep); else timers.current.push(window.setTimeout(() => cb.current.onLanded?.(ep), 200));
    };
    if (p.reduced || dist < 24) {
      pos.current = to; setMode('pose');
      if (dist < 1 || p.reduced) place(el, to); else placeSoft(el, to);
      lean(onLine()); el.dataset.line = onLine() ? '1' : '0';
      window.setTimeout(() => cb.current.onLanded?.(ep), 0);   // after the stage has stored this beat's epoch (a layout effect runs before its parent's)
      return clear;
    }
    if (typeof el.animate !== 'function') { land(); return clear; }
    const face = Math.abs(to.x - start.x) < 8 ? cb.current.face : to.x >= start.x ? 1 : -1;
    const dur = Math.max(700, Math.min(900, 620 + dist * 0.3));
    const lift = Math.min(90, 28 + dist * 0.2);
    const ctrl = routeCtrl(start, to, lift, cb.current.avoid ? cb.current.avoid() : []);
    const frames = Array.from({ length: 21 }, (_, i) => { const q = curve(start, ctrl, to, ease(i / 20)); return { transform: `translate3d(${(q.x - BW / 2).toFixed(2)}px, ${(q.y - BH).toFixed(2)}px, 0)` }; });
    const standing = !wasFlying && start.x > 0 && start.x < window.innerWidth;
    const d0 = p.delay || 0, crouch = standing ? CROUCH : 0;
    const launch = () => {
      dipA.current?.cancel(); dipA.current = null; lean(false); setDir(face); setOvr(null); setMode('fly'); el.dataset.fl = '1';
      const an = el.animate(frames, { duration: dur, easing: 'linear', fill: 'both' });
      anim.current = an;
      an.onfinish = () => { an.cancel(); land(); };
      timers.current.push(window.setTimeout(() => { if (anim.current === an) setMode('land'); }, dur * 0.8));   // wings spread, feet first, for the last stretch
    };
    anim.current = null;
    const go = () => {
      if (standing) {   // crouch; the line dips under the push and springs back as it leaves
        const bi = biRef.current;
        if (bi && typeof bi.animate === 'function') bi.animate([{ transform: 'none' }, { transform: 'scale(1.05, .88)', offset: 0.7 }, { transform: 'scale(1.05, .88)' }], { duration: crouch, easing: 'ease-in' });
        if (Math.abs(start.y - (WIRE_Y + WIRE_SAG)) < 40) cb.current.onTake?.();
      }
      timers.current.push(window.setTimeout(launch, crouch));
    };
    if (d0 > 0) timers.current.push(window.setTimeout(go, d0)); else go();
    return clear;
  }, [ax, ay, p.epoch, p.reduced]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { timers.current.forEach((t) => window.clearTimeout(t)); window.clearTimeout(ovT.current); anim.current?.cancel(); }, []);
  const f = FLY[p.who];
  const fw = f.w * FS, fh = f.h * FS;
  const pose: Pose = mode === 'land' ? 'land' : ovr || p.pose;
  const pa = POSE_ART[p.who][pose], k = SC * pa.s;
  return (
    <div className="tr-bird" ref={ref} data-who={p.who} data-id={p.id} data-mode={mode} data-air="0" data-fl="0" data-line="0" aria-hidden="true" style={{ width: BW, height: BH }}>
      <div className="tr-sh" ref={shRef}>
        <div className="tr-rt" ref={rtRef}>
          <div className="tr-bm" style={{ transform: `scaleX(${mode === 'pose' ? p.face : dir})` }}>
            <div className={`tr-bi${mode === 'pose' && !ovr ? ` tr-${p.act}` : ''}`} ref={biRef}>
              <i className="tr-ft" style={{ left: BW / 2, top: BH }} />
              {mode === 'fly' ? (
                <span className="tr-sp" style={{ width: fw, height: fh, left: BW / 2 - f.ax * FS, top: BH - f.ay * FS }}>
                  <img src={bird(p.who, 'fly_cycle')} alt="" draggable={false} style={{ width: f.n * fw, height: fh, ['--tr-end' as string]: `-${f.n * fw}px`, animation: `tr-strip ${(f.n / FLY_FPS).toFixed(3)}s steps(${f.n}) infinite` }} />
                </span>
              ) : (
                <img className="tr-pose" src={bird(p.who, pose)} alt="" draggable={false} style={{ width: pa.w * k, height: pa.h * k, left: BW / 2 - pa.ax * k, top: BH - pa.ay * k }} />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

/* ───────────────────────────── where each beat points in the real app ───────────────────────────── */
type Tgt = { s: string; up?: string };
export interface BeatUi {
  /** CSS selectors of what to light (their union is the hole) */ t: Tgt[];
  /** hole = the visitor's tap on the real element moves the tour on; vote = the app's own vote handler does; none = look only (Next) */ tap: 'hole' | 'vote' | 'none';
  guide?: Who;
}
export const BEAT_UI: Partial<Record<BeatId, BeatUi>> = {
  vote: { t: [{ s: '#totTease' }], tap: 'vote' },
  twins: { t: [{ s: '#tourResult' }], tap: 'none' },
  post: { t: [{ s: '#soiPin' }], tap: 'hole' },
  join: { t: [{ s: '.jp-row' }], tap: 'hole' },
  treasure: { t: [{ s: '[data-tab=deals]' }], tap: 'hole' },
  people: { t: [{ s: '[data-tab=people]' }], tap: 'hole' },
  ask: { t: [{ s: '.at-sw [role=tab]:nth-child(2)' }], tap: 'hole' },
  soi: { t: [{ s: '#atSoi' }], tap: 'hole', guide: 'mango' },
};
type Rect = { x: number; y: number; w: number; h: number };
const sameRect = (a: Rect | null, b: Rect | null) => (a === b) || (!!a && !!b && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1);
/** the padded union of what a beat lights, or null while it is not on screen yet */
export function readHole(ui: BeatUi, pad: number): Rect | null {
  const vw = window.innerWidth, vh = window.innerHeight;
  let u: Rect | null = null;
  for (const g of ui.t) {
    const e0 = document.querySelector(g.s) as HTMLElement | null; if (!e0) continue;
    const el = (g.up ? e0.closest(g.up) : e0) as HTMLElement | null; if (!el) continue;
    const b = el.getBoundingClientRect(); if (b.width < 4 || b.height < 4 || b.bottom < 0 || b.top > vh) continue;
    const x1 = Math.max(0, b.left), y1 = Math.max(0, b.top), x2 = Math.min(vw, b.right), y2 = Math.min(vh, b.bottom);
    u = u ? { x: Math.min(u.x, x1), y: Math.min(u.y, y1), w: Math.max(u.x + u.w, x2) - Math.min(u.x, x1), h: Math.max(u.y + u.h, y2) - Math.min(u.y, y1) } : { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  if (!u) return null;
  const x = Math.max(4, u.x - pad), y = Math.max(0, u.y - pad);
  return { x, y, w: Math.min(vw - 4, u.x + u.w + pad) - x, h: Math.min(vh, u.y + u.h + pad) - y };
}
const holePath = (r: Rect) => { const k = Math.min(20, r.h / 2, r.w / 2); return `M${r.x + k} ${r.y}h${r.w - 2 * k}a${k} ${k} 0 0 1 ${k} ${k}v${r.h - 2 * k}a${k} ${k} 0 0 1 ${-k} ${k}h${-(r.w - 2 * k)}a${k} ${k} 0 0 1 ${-k} ${-k}v${-(r.h - 2 * k)}a${k} ${k} 0 0 1 ${k} ${-k}z`; };

/** where the guide stands: below the element, above it, or none (no room: it speaks from the wire) */
export type Place = 'down' | 'up' | 'wire';
export function placeFor(r: Rect | null, vh: number, textH = 64): Place {
  if (!r) return 'wire';
  const need = BIRD_H + 10 + textH;
  const lowHalf = r.y + r.h / 2 > vh * 0.55;
  const down = r.y + r.h + need <= vh - 150, up = r.y - need >= WIRE_Y + WIRE_SAG + 30;
  if (lowHalf) return up ? 'up' : down ? 'down' : 'wire';
  return down ? 'down' : up ? 'up' : 'wire';
}
const hit = (a: Rect, b: Rect, pad = 0) => a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
const area = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const domRect = (el: Element | null): Rect | null => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; };

/** the weekly prize counting up (time based, so a slow phone still finishes on time); reduced motion shows the final number at once */
function useCountUp(to: number, run: boolean, reduced: boolean): number {
  const [v, setV] = useState(reduced ? to : 0);
  useEffect(() => {
    if (!run) { setV(reduced ? to : 0); return undefined; }
    if (reduced) { setV(to); return undefined; }
    let raf = 0; const t0 = performance.now() + 150, dur = 1000;
    const step = (t: number) => { const p = Math.max(0, Math.min(1, (t - t0) / dur)); setV(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, run, reduced]);
  return v;
}

/** the lit window glides to the next element (about 0.35 s) instead of jumping; with no element yet it keeps its last place for a moment, so the spotlight arrives with the bird */
function useEasedRect(t: Rect | null, reduced: boolean): Rect | null {
  const [v, setV] = useState<Rect | null>(t);
  const cur = useRef<Rect | null>(t);
  useEffect(() => {
    if (!t) { const x = window.setTimeout(() => { cur.current = null; setV(null); }, 1400); return () => window.clearTimeout(x); }
    if (reduced) { cur.current = t; setV(t); return undefined; }
    const from = cur.current || { x: t.x - 26, y: t.y - 26, w: t.w + 52, h: t.h + 52 };
    const t0 = performance.now(); let raf = 0;
    const step = (now: number) => {
      const q = Math.min(1, (now - t0) / 360), e = 1 - Math.pow(1 - q, 3);
      const r = { x: from.x + (t.x - from.x) * e, y: from.y + (t.y - from.y) * e, w: from.w + (t.w - from.w) * e, h: from.h + (t.h - from.h) * e };
      cur.current = r; setV(r); if (q < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [t?.x, t?.y, t?.w, t?.h, reduced]);   // eslint-disable-line react-hooks/exhaustive-deps
  return v;
}

/** the winners show: bursts behind the rows as each one rises (engine shared with the week-close celebration, real elapsed time) */
function Fireworks(p: { out: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current; if (!c) return undefined;
    let fx: Fx | null = null;
    try { fx = new Fx(c, { quiet: true }); } catch { return undefined; }   // no canvas (old webview): the dim and the rows still tell it
    const f = fx;
    const shots: [number, number, number, number][] = [[60, 0.5, 0.36, 2], [380, 0.2, 0.46, 3], [700, 0.8, 0.4, 0], [1020, 0.34, 0.58, 1], [1340, 0.68, 0.56, 3], [1700, 0.5, 0.42, 2]];
    const t = shots.map(([ms, x, y, p]) => window.setTimeout(() => f.launch(x, y, PALETTES[p % PALETTES.length]), ms));
    return () => { t.forEach((x) => window.clearTimeout(x)); f.stop(); };
  }, []);
  return <canvas className={`tr-fx${p.out ? ' fade' : ''}`} ref={cv} aria-hidden="true" />;
}

const fmt = (n: number) => `฿${n.toLocaleString('en-US')}`;
/** the real first prize week: rank, first name, card photo, prize; the rows rise one by one */
function Winners(p: { lang: string; reduced: boolean; top: number; from: Pt; out: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {   // grows out of the speaking bird's beak; on the way out it shrinks back toward it
    const el = ref.current; if (!el || p.reduced || typeof el.animate !== 'function') return;
    const r = el.getBoundingClientRect();
    el.style.transformOrigin = `${p.from.x - r.left}px ${p.from.y - r.top}px`;
    const fr: Keyframe[] = [{ opacity: 0, transform: 'translateX(-50%) scale(.12)' }, { opacity: 1, transform: 'translateX(-50%) scale(1)' }];
    el.animate(p.out ? [...fr].reverse() : fr, { duration: p.out ? 420 : 460, easing: p.out ? 'ease-in' : 'cubic-bezier(.2,.9,.3,1.1)', fill: 'both' });
  }, [p.out]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="tr-board" id="tourBoard" ref={ref} style={{ top: p.top }} lang={p.lang}>
      <p className="tr-wk">{p.lang === 'th' ? WINNERS_WEEK.th : WINNERS_WEEK.en}</p>
      {WINNERS.map((w, i) => (
        <div className="tr-wr" key={w.rank} data-rank={w.rank} style={{ animationDelay: p.reduced ? '0s' : `${0.08 + i * 0.28}s` }}>
          <b className="tr-wn">{w.rank}</b>
          <img src={asset(w.photo)} alt="" draggable={false} />
          <span className="tr-wm">{p.lang === 'th' ? w.th : w.en}</span>
          <b className="tr-wb">{fmt(w.baht)}</b>
        </div>
      ))}
    </div>
  );
}

/** a meme picture slapped on the screen: pops in, stays about 2 s, drops away */
function Meme(p: { id: MemeId; lang: string; pos: { x: number; y: number; w: number; rot: number; dx: number; dy: number }; reduced: boolean }) {
  const cap = p.lang === 'th' ? MEME_CAP[p.id].th : MEME_CAP[p.id].en;
  return (
    <div className={`tr-meme${p.reduced ? ' still' : ''}`} id="tourMeme" data-meme={p.id} style={{ left: p.pos.x, top: p.pos.y, width: p.pos.w, ['--rot' as string]: `${p.pos.rot}deg`, ['--dx' as string]: `${p.pos.dx}px`, ['--dy' as string]: `${p.pos.dy}px` }}>
      <div className="tr-mi">
        <img src={asset(`memes/${p.id}.webp`)} alt="" draggable={false} />
        {cap ? <span className="tr-mc">{cap}</span> : null}
      </div>
    </div>
  );
}

/* ───────────────────────────── the stage ───────────────────────────── */
const chunkMs = (c: string) => 90 + Math.min(3, wordCount(c)) * 52;
const holdMs = (b: string[]) => Math.max(360, 80 + wordCount(b.join(' ')) * 78);
type Cur = { u: number; b: number; c: number; out: boolean };
type Box = { left?: number; right?: number; top: number; align: 'left' | 'right'; w: number; h: number };

export function TourStage(p: { lang: string; beat: Beat; script: TourFlowId; utts: Utt[]; totalTx: string; totalN: number; onNext: () => void; onSkip: () => void; onHole: () => void; onJoinFallback: () => void; onShown: () => void }) {
  const t = tourTx(p.lang);
  const reduced = useReducedMotion();
  const ui = BEAT_UI[p.beat.id];
  const id = p.beat.id;
  const guide: Who = (ui && ui.guide) || 'kaew';
  const [vw, setVw] = useState(typeof window === 'undefined' ? 390 : window.innerWidth);
  const [vh, setVh] = useState(typeof window === 'undefined' ? 844 : window.innerHeight);
  const [hs, setHs] = useState<{ id: BeatId; r: Rect | null }>({ id, r: null });
  const hole = hs.id === id ? hs.r : null;   // a position measured for another beat is never used
  const [gave, setGave] = useState(false);   // gave up waiting for the element: the guide speaks from the wire and a Next tap shows
  const [late, setLate] = useState(false);   // a Next tap appears for the impatient (or for a tap that never comes)
  const [phs, setPhs] = useState<{ id: BeatId; v: 'ret' | 'go' } | null>(null);
  const [landed, setLanded] = useState(0);   // bumps whenever a bird landed for the current epoch
  const [cur, setCur] = useState<Cur | null>(null);
  const [done, setDone] = useState(false);
  const [fin, setFin] = useState(false);   // the last chunk is out: the guide is already taking off while the words still hang
  const finRef = useRef(false); finRef.current = fin;
  const [boardOut, setBoardOut] = useState(false);   // the winners board is leaving (it shrinks back toward the bird)
  const boardOutT = useRef(0); const boardRef = useRef(false);
  const [talk, setTalk] = useState(false);
  const [board, setBoard] = useState(false);
  boardRef.current = board;
  const [total, setTotal] = useState(false);
  const [meme, setMeme] = useState<{ id: MemeId; key: number; pos: { x: number; y: number; w: number; rot: number; dx: number; dy: number } } | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [wy, setWy] = useState(WIRE_MIN);
  WIRE_Y = wy; WIRE_VW = vw;
  const wireRef = useRef<SVGSVGElement>(null);
  const kRef = useRef<BirdH>(null), mRef = useRef<BirdH>(null);
  const H = (w: Who) => (w === 'kaew' ? kRef : mRef);
  const wordsRef = useRef<HTMLDivElement>(null);
  const memeRef = useRef<{ x: number; y: number; w: number } | null>(null);
  const avoidFn = () => {
    const r: Rect[] = []; const h = holeRef.current; if (h) r.push({ x: h.x - 5, y: h.y - 5, w: h.w + 10, h: h.h + 10 });
    const sk = domRect(document.getElementById('tourSkip')); if (sk) r.push({ x: sk.x - 8, y: sk.y - 8, w: sk.w + 16, h: sk.h + 16 });
    const mm = memeRef.current; if (mm) r.push({ x: mm.x - 4, y: mm.y - 4, w: mm.w + 8, h: mm.w + 14 });
    return r;
  };
  const holeRef = useRef<Rect | null>(null); holeRef.current = hole;
  const cbs = useRef({ shown: p.onShown, hole: p.onHole, next: p.onNext }); cbs.current = { shown: p.onShown, hole: p.onHole, next: p.onNext };
  const timers = useRef<number[]>([]);
  const awayRef = useRef<Record<Who, boolean>>({ kaew: false, mango: false });
  const landedRef = useRef<{ ep: string; s: Set<Who> }>({ ep: '', s: new Set() });
  const awayNow = () => awayRef.current.kaew || awayRef.current.mango;
  const epochRef = useRef('');
  const speakerRef = useRef<Who | null>(null);
  const prevPos = useRef<Record<Who, Pt>>({ kaew: { x: -80, y: 150 }, mango: { x: (typeof window === 'undefined' ? 390 : window.innerWidth) + 80, y: 160 } });
  const startedRef = useRef(false);
  const memeKey = useRef(0);

  // new beat: start over. Birds that are away from the wire first fly back to it, then the beat's own flight starts.
  useLayoutEffect(() => {
    setGave(false); setLate(false); setCur(null); setDone(false); setFin(false); setTalk(false); setTotal(false); setMeme(null); setBox(null);
    if (boardRef.current) { setBoardOut(true); window.clearTimeout(boardOutT.current); boardOutT.current = window.setTimeout(() => setBoardOut(false), 480); }
    setBoard(false);
    startedRef.current = false; speakerRef.current = null;
    timers.current.forEach((x) => window.clearTimeout(x)); timers.current = [];
    setPhs({ id, v: !reduced && awayNow() ? 'ret' : 'go' });
    const wait = ui ? window.setTimeout(() => { if (!holeRef.current) setGave(true); }, id === 'join' ? 5000 : 4500) : 0;
    const lateT = window.setTimeout(() => setLate(true), !ui || ui.tap === 'none' ? 9000 : 7000);
    return () => { window.clearTimeout(wait); window.clearTimeout(lateT); timers.current.forEach((x) => window.clearTimeout(x)); };
  }, [id]);   // eslint-disable-line react-hooks/exhaustive-deps

  // watch the live app: where the element is now (it moves while the screen loads or scrolls)
  useEffect(() => {
    if (!ui) return undefined;
    const read = () => {
      const r = readHole(ui, 6);
      setHs((o) => (o.id === id && sameRect(o.r, r) ? o : { id, r }));
      setVw(window.innerWidth); setVh(window.innerHeight);
    };
    read();
    const iv = window.setInterval(read, 150);
    window.addEventListener('resize', read);
    return () => { window.clearInterval(iv); window.removeEventListener('resize', read); };
  }, [id]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const f = () => { setVw(window.innerWidth); setVh(window.innerHeight); };
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);

  // where the wire hangs: re-checked until the beat starts speaking (the page behind may still be loading), then it stays put
  useEffect(() => {
    const iv = window.setInterval(() => {
      if (startedRef.current || reduced) return;
      const y = pickWireY(window.innerWidth, holeRef.current);
      setWy((o) => (Math.abs(o - y) < 4 ? o : y));
    }, 100);
    return () => window.clearInterval(iv);
  }, [id, reduced]);   // eslint-disable-line react-hooks/exhaustive-deps

  // the visitor's REAL tap on the lit element passes through to the app; then the tour moves on
  useEffect(() => {
    if (!ui || ui.tap !== 'hole') return undefined;
    let tm = 0;
    const h = (e: MouseEvent) => {
      const r = holeRef.current; if (!r) return;
      if (e.clientX >= r.x && e.clientX <= r.x + r.w && e.clientY >= r.y && e.clientY <= r.y + r.h) { window.clearTimeout(tm); tm = window.setTimeout(() => cbs.current.hole(), 320); }
    };
    document.addEventListener('click', h, true);
    return () => { document.removeEventListener('click', h, true); window.clearTimeout(tm); };
  }, [id]);   // eslint-disable-line react-hooks/exhaustive-deps

  const ph: 'ret' | 'go' = phs && phs.id === id ? phs.v : !reduced && awayNow() ? 'ret' : 'go';
  const seeking = !!ui && !hole && !gave;
  const fireworks = id === 'rewards';
  const utts = p.utts;

  const perch = { kaew: perchOf('kaew', vw), mango: perchOf('mango', vw) };
  // a lit element high on the screen (the This or That tile, the post bar) sits where the birds perch: then both stand below it, never over it, and they do not go back to the wire while it is lit
  const perchBlocked = !!hole && (['kaew', 'mango'] as Who[]).some((w) => hit(hole, { x: perch[w].x - 32, y: perch[w].y - BIRD_H - 2, w: 64, h: BIRD_H + 6 }, 4));
  // where the guide stands (feet) and which side its text goes
  const guideAt = useMemo((): { pt: Pt; place: Place; f: 1 | -1 } | null => {
    if (!ui || !hole || ph !== 'go' || (fin && !perchBlocked)) return null;   // done speaking: back to the wire while the visitor taps or the tour moves on
    const place = placeFor(hole, vh);
    if (place === 'wire') return null;
    const gx = Math.max(52, Math.min(vw - 52, hole.x + hole.w / 2));
    const y = place === 'down' ? hole.y + hole.h + 10 + BIRD_H : hole.y - 1;
    return { pt: { x: gx, y }, place, f: gx < vw / 2 ? 1 : -1 };
  }, [ui, hole, vh, vw, ph, fin, perchBlocked]);
  const gEl = !!guideAt;
  const crowded = !!guideAt && perchBlocked;
  /** where each bird stands now: its place on the wire, or beside the element */
  const spotOf = (w: Who): { pt: Pt; place: Place | null; f: 1 | -1 } => {
    if (guideAt && w === guide) return { pt: guideAt.pt, place: guideAt.place, f: guideAt.f };
    if (guideAt && crowded) {
      let x = perch[w].x; if (Math.abs(x - guideAt.pt.x) < 84) x = guideAt.pt.x < vw / 2 ? vw - 60 : 60;
      return { pt: { x, y: guideAt.pt.y }, place: guideAt.place, f: x < guideAt.pt.x ? 1 : -1 };
    }
    return { pt: perch[w], place: null, f: w === 'kaew' ? 1 : -1 };
  };
  const target = (w: Who): Pt => spotOf(w).pt;
  const epoch = `${id}:${ph}:${gEl ? 'el' : 'pr'}${crowded ? 'c' : ''}:${vw}`;
  epochRef.current = epoch;
  const onLanded = (w: Who) => (ep: string) => {
    if (ep !== epochRef.current) return;
    if (landedRef.current.ep !== ep) landedRef.current = { ep, s: new Set() };
    landedRef.current.s.add(w);
    awayRef.current[w] = !!(gEl && (w === guide || crowded));
    setLanded((n) => n + 1);
  };
  // back on the wire: the beat's own flight may start
  useEffect(() => {
    if (ph !== 'ret') return;
    const need = (['kaew', 'mango'] as Who[]).filter((w) => awayRef.current[w]);
    if (!need.length || (landedRef.current.ep === epochRef.current && need.every((w) => landedRef.current.s.has(w)))) setPhs({ id, v: 'go' });
  }, [ph, landed]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ph === 'ret') { const x = window.setTimeout(() => setPhs({ id, v: 'go' }), 1800); return () => window.clearTimeout(x); } return undefined; }, [ph, id]);
  const sway = useCallback(() => {
    const el = wireRef.current; if (!el || reduced || typeof el.animate !== 'function') return;
    // the line and every bird standing on it go down and up together (same keyframes, same time, same easing)
    const kf = (): Keyframe[] => [0, 3.5, -2, 1.2, 0].map((d, i) => ({ transform: `translateY(${d}px)`, offset: [0, 0.2, 0.45, 0.7, 1][i] }));
    el.animate(kf(), { duration: 800, easing: 'ease-out' });
    kRef.current?.dip(kf(), 800); mRef.current?.dip(kf(), 800);
  }, [reduced]);

  const needed: Who[] = id === 'hello' ? ['kaew', 'mango'] : [guide];
  const readyToSpeak = ph === 'go' && !seeking && landedRef.current.ep === epoch && needed.every((w) => landedRef.current.s.has(w)) && landed >= 0;

  // the speaking order: breath by breath, chunk by chunk; the other bird reacts
  useEffect(() => {
    if (!readyToSpeak || startedRef.current || !utts.length) return undefined;
    startedRef.current = true;
    const tm = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
    cbs.current.shown();
    const runU = (u: number) => {
      if (u >= utts.length) { setCur(null); setDone(true); return; }
      const U = utts[u];
      const bs = reduced ? [breaths(U.t).flat()] : breaths(U.t);
      speakerRef.current = U.w;
      const [mvS, mvL] = movesOf(p.script, id, u, U.w), other: Who = U.w === 'kaew' ? 'mango' : 'kaew';
      if (!reduced) { H(U.w === 'kaew' ? 'mango' : 'kaew').current?.tilt(U.w === 'kaew' ? -9 : 9); }
      if (U.ev === 'total') setTotal(true);
      const runB = (b: number) => {
        if (b >= bs.length) {
          const after = () => runU(u + 1);
          tm(after, reduced ? 250 : 0);
          return;
        }
        const ch = bs[b];
        if (U.ev === 'board' && b === bs.length - 1) setBoard(true);   // the real winners rise while the line finishes
        setCur({ u, b, c: reduced ? ch.length : 0, out: false });
        let at = reduced ? 0 : 70;
        ch.forEach((c, i) => {
          if (!reduced && b === bs.length - 1 && i === ch.length - 1) {   // the punch: the speaker's own move, a beat later the other bird reacts
            tm(() => { H(U.w).current?.move(mvS); }, at + 40);
            tm(() => { H(other).current?.move(mvL); }, at + 190);
            if (u === utts.length - 1) tm(() => setFin(true), at + 260);
          }
          if (!reduced) {
            tm(() => { setCur({ u, b, c: i + 1, out: false }); setTalk(true); tm(() => setTalk(false), 230); }, at);
            if (U.meme && i === ch.length - 1 && b === (U.memeBreath ?? bs.length - 1)) tm(() => showMeme(U.meme as MemeId), at + 120);
            at += chunkMs(c);
          } else if (U.meme && i === ch.length - 1 && b === (U.memeBreath ?? bs.length - 1)) tm(() => showMeme(U.meme as MemeId), 100);
        });
        const hold = reduced ? Math.max(1800, 700 + wordCount(ch.join(' ')) * 330) : holdMs(ch);
        const lastB = b === bs.length - 1, ovl = !reduced && lastB && u < utts.length - 1;   // banter: the other bird starts while the last words are still up
        const gap = ovl ? Math.max(340, Math.min(hold, 400)) : hold;   // half a beat of hold on the punch
        tm(() => setCur((o) => (o && o.u === u && o.b === b ? { ...o, out: true } : o)), at + hold);
        tm(() => runB(b + 1), at + gap + (reduced || ovl ? 0 : 60));
      };
      runB(0);
    };
    tm(() => runU(0), reduced ? 100 : id === 'hello' ? 250 : 80);
    return undefined;
  }, [readyToSpeak, utts]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { timers.current.forEach((x) => window.clearTimeout(x)); }, []);

  // idle life on the wire: small sideways shuffles, head tilts, a preen, an occasional bump
  useEffect(() => {
    if (reduced) return undefined;
    let alive = true, tid = 0;
    const go = () => {
      if (!alive) return;
      const who: Who = Math.random() < 0.5 ? 'kaew' : 'mango', o: Who = who === 'kaew' ? 'mango' : 'kaew';
      const a = H(who).current, b = H(o).current;
      const free = !!a && a.perched() && speakerRef.current !== who;
      if (free && a) {
        const r = Math.random(), face = who === 'kaew' ? 1 : -1, off = a.offset();
        if (r < 0.38) { const dx = (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 10); const nx = off + dx; if (nx > -26 && nx < 26) a.shuffle(dx); }
        else if (r < 0.62) a.tilt(Math.random() < 0.5 ? -8 : 8);
        else if (r < 0.8) a.preen();
        else if (b && b.perched() && Math.abs(off) < 4) {   // bump: step toward the other, it gets jostled, step back
          const dx = face * 24; a.shuffle(dx);
          tid = window.setTimeout(() => { b.jolt(); sway(); }, 420);
          window.setTimeout(() => { if (alive) a.shuffle(-dx); }, 1100);
        }
      }
      tid = window.setTimeout(go, 1500 + Math.random() * 1700);
    };
    tid = window.setTimeout(go, 2200);
    return () => { alive = false; window.clearTimeout(tid); };
  }, [reduced, sway]);   // eslint-disable-line react-hooks/exhaustive-deps

  // the speaker's text box: next to the speaker, never on the lit element or the other bird
  const U = cur ? utts[cur.u] : null;
  const spk: Who | null = U ? U.w : null;
  const chs = cur && U ? (reduced ? breaths(U.t).flat() : breaths(U.t)[cur.b] || []) : [];
  const place = guideAt ? guideAt.place : 'wire';
  const layout = useCallback(() => {
    const el = wordsRef.current; if (!el || !spk || finRef.current) { return; }   // once the guide takes off the words stay where they are
    const h = el.offsetHeight, w = Math.min(228, vw - 28);
    const sp = spotOf(spk);
    let b: Box;
    if (sp.place) {
      const left = sp.pt.x < vw / 2;
      const top = sp.place === 'down' ? sp.pt.y + 8 : sp.pt.y - BIRD_H - 8 - h;
      b = left ? { left: Math.min(vw - 14 - w, Math.max(14, sp.pt.x - 40)), top, align: 'left', w, h } : { right: Math.min(vw - 14 - w, Math.max(14, vw - sp.pt.x - 40)), top, align: 'right', w, h };
      // never run into the other bird: the words wrap narrower instead
      const ot = spotOf(spk === 'kaew' ? 'mango' : 'kaew').pt, ob: Rect = { x: ot.x - 38, y: ot.y - BIRD_H - 4, w: 76, h: BIRD_H + 8 };
      const bx = b.align === 'left' ? (b.left as number) : vw - (b.right as number) - b.w;
      if (hit({ x: bx, y: top, w: b.w, h }, ob, 4)) {
        if (b.align === 'left' && ob.x > bx + 70) b = { ...b, w: Math.round(ob.x - 8 - bx) };
        else if (b.align === 'right' && ob.x + ob.w < bx + b.w - 70) { const nl = ob.x + ob.w + 8; b = { ...b, w: Math.round(bx + b.w - nl), right: vw - (bx + b.w) }; }
      }
    } else {
      const left = spk === 'kaew';
      const wireBottom = Math.round(WIRE_Y + 2 * WIRE_SAG) + 12;
      const cands = [wireBottom + 12];
      if (guideAt && spk !== guide) cands.push(guideAt.place === "down" ? guideAt.pt.y + 10 : wireBottom + 12);
      const mid = left ? { x: 14, w } : { x: vw - 14 - w, w };
      let top = cands[0];
      for (const c of cands) {
        const r: Rect = { x: mid.x, y: c, w: mid.w, h };
        const gb: Rect | null = guideAt ? { x: guideAt.pt.x - 36, y: guideAt.pt.y - BIRD_H - 4, w: 72, h: BIRD_H + 8 } : null;
        if (!((hole && hit(r, hole, 8)) || (gb && hit(r, gb, 6)))) { top = c; break; }
      }
      b = left ? { left: 14, top, align: 'left', w, h } : { right: 14, top, align: 'right', w, h };
    }
    setBox((o) => (o && o.top === b.top && o.left === b.left && o.right === b.right && o.w === b.w && o.h === b.h && o.align === b.align ? o : b));
  }, [spk, guide, guideAt, hole, vw, crowded]);   // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { layout(); }, [layout, cur?.u, cur?.b]);

  // each new word of a chunk pops out of the beak, one after the other, and settles beside the bird
  useLayoutEffect(() => {
    if (!cur || !spk || reduced || cur.c < 1 || cur.out) return;
    const ch = wordsRef.current?.querySelector(`[data-ci="${cur.c - 1}"]`) as HTMLElement | null;
    if (!ch) return;
    const sp = spotOf(spk), bp = sp.pt, face = sp.f;
    const bx = bp.x + face * 22, by = bp.y - 56;
    ch.querySelectorAll('.tr-ww').forEach((el0, k) => {
      const el = el0 as HTMLElement; if (typeof el.animate !== 'function') return;
      const r = el.getBoundingClientRect();
      const dx = bx - (r.left + r.width / 2), dy = by - (r.top + r.height / 2);
      el.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(0.2) rotate(${face * -8}deg)`, opacity: 0 },
        { transform: 'translate(0,0) scale(1.1) rotate(2deg)', opacity: 1, offset: 0.62 },
        { transform: 'translate(0,0) scale(1) rotate(0)', opacity: 1 },
      ], { duration: 380, delay: k * 52, easing: 'cubic-bezier(.25,.8,.35,1)', fill: 'both' });
    });
  }, [cur?.u, cur?.b, cur?.c]);   // eslint-disable-line react-hooks/exhaustive-deps

  // a meme lands near Mango on a free spot (never on the lit element, the Skip button, the words or a bird)
  const showMeme = (m: MemeId) => {
    const w = Math.round(window.innerWidth * 0.38), hgt = w + 8, rot = Math.random() < 0.5 ? -5 : 5;
    const avoid: { r: Rect; k: number }[] = [];
    const hl = holeRef.current; if (hl) avoid.push({ r: { x: hl.x - 8, y: hl.y - 8, w: hl.w + 16, h: hl.h + 16 }, k: 400 });
    const sk = domRect(document.getElementById('tourSkip')); if (sk) avoid.push({ r: { x: sk.x - 6, y: sk.y - 6, w: sk.w + 12, h: sk.h + 12 }, k: 400 });
    const wd = domRect(wordsRef.current); if (wd) avoid.push({ r: { x: wd.x - 6, y: wd.y - 6, w: wd.w + 12, h: wd.h + 12 }, k: 120 });
    let anchor: Pt = perch.mango;
    document.querySelectorAll('.tr-bird').forEach((b) => { const r = domRect(b.querySelector('.tr-pose, .tr-sp')); if (r) { avoid.push({ r: { x: r.x - 4, y: r.y - 4, w: r.w + 8, h: r.h + 8 }, k: 80 }); if ((b as HTMLElement).dataset.who === 'mango') anchor = { x: r.x + r.w / 2, y: r.y + r.h / 2 }; } });
    const W = window.innerWidth, Hh = window.innerHeight;
    let best: { x: number; y: number; s: number } | null = null;
    for (let y = WIRE_Y + 34; y <= Hh - 6 - hgt; y += 12) for (let x = 16; x <= W - 16 - w; x += 12) {
      const r: Rect = { x, y, w, h: hgt }; let s = Math.hypot(x + w / 2 - anchor.x, y + hgt / 2 - anchor.y);
      for (const a of avoid) s += area(r, a.r) * a.k;
      if (!best || s < best.s) best = { x, y, s };
    }
    const mx = best ? best.x : 16, my = best ? best.y : WIRE_Y + 34;
    const sp = spotOf(speakerRef.current || 'mango'), beak = { x: sp.pt.x + sp.f * 22, y: sp.pt.y - 56 };   // it grows out of the beak and shrinks back into it
    const pos = { x: mx, y: my, w, rot, dx: Math.round(beak.x - (mx + w / 2)), dy: Math.round(beak.y - (my + w / 2)) };
    memeKey.current += 1; const key = memeKey.current;
    setMeme({ id: m, key, pos }); memeRef.current = pos;
    timers.current.push(window.setTimeout(() => { memeRef.current = null; setMeme((o) => (o && o.key === key ? null : o)); }, reduced ? 2400 : 2300));
  };

  const auto = !ui || ui.tap === 'none';   // nothing to tap: the tour moves on by itself a moment after the last words
  useEffect(() => {
    if (!done || !auto || reduced) return undefined;
    const x = window.setTimeout(() => cbs.current.next(), id === 'rewards' ? 1300 : 750);
    return () => window.clearTimeout(x);
  }, [done, auto, reduced, id]);
  const counted = useCountUp(p.totalN, total, reduced);
  const nextOn = (done && auto && reduced) || late || gave;
  const joinFall = id === 'join' && gave && !hole;
  // the Next button sits bottom-centre, or slides left / right when a bird, the words or the lit element are there
  const nextAt = (() => {
    const bw = 112, bh = 58, rs: Rect[] = [];
    if (hole) rs.push(hole);
    for (const w of ['kaew', 'mango'] as Who[]) { const q = spotOf(w); if (q.place || w === guide) { const bwid = q.place === 'up' && w === guide ? 124 : 80; rs.push({ x: q.pt.x - bwid / 2, y: q.pt.y - BIRD_H - 6, w: bwid, h: BIRD_H + 10 }); } }
    if (box && cur) rs.push({ x: box.left ?? vw - (box.right || 0) - box.w, y: box.top, w: box.w, h: box.h });
    if (meme) rs.push({ x: meme.pos.x, y: meme.pos.y, w: meme.pos.w, h: meme.pos.w + 4 });
    const ys = [vh - 150, ...rs.map((q) => q.y - bh - 8), vh - 150 - 70].filter((y) => y > WIRE_Y + 60 && y < vh - 100);
    const xs = [vw / 2, 14 + bw / 2 + 4, vw - 14 - bw / 2 - 4, vw / 2 - 70, vw / 2 + 70];
    for (const y of ys) for (const x of xs) { const r: Rect = { x: x - bw / 2, y, w: bw, h: bh }; if (!rs.some((q) => hit(r, q, 6))) return { x, y }; }
    return { x: vw / 2, y: vh - 150 };
  })();
  const eh = useEasedRect(hole, reduced);
  const bgOn = id === 'rewards' || id === 'post' || (!!ui && !hole && gave);   // a plain, dark or empty screen behind the birds: the app's own Bangkok night photo instead
  const dim = bgOn ? 0.3 : fireworks ? 0.9 : id === 'hello' ? 0.58 : 0.9;
  const full = `M0 0H${vw}V${vh}H0Z${eh ? holePath(eh) : ''}`;
  const blockers = hole && ui ? (<>
    <i className="tr-dim" style={{ left: 0, right: 0, top: 0, height: hole.y }} />
    <i className="tr-dim" style={{ left: 0, right: 0, top: hole.y + hole.h, bottom: 0 }} />
    <i className="tr-dim" style={{ left: 0, width: hole.x, top: hole.y, height: hole.h }} />
    <i className="tr-dim" style={{ left: hole.x + hole.w, right: 0, top: hole.y, height: hole.h }} />
  </>) : <i className="tr-dim" style={{ inset: 0 }} />;

  // poses: the speaker opens its beak on each chunk; the other bird listens with a turned head
  const poseOf = (w: Who): Pose => {
    if (reduced) return 'tilt';
    const up = w === guide && !!guideAt && guideAt.place === 'up';
    if (fireworks && board) return w === spk && talk ? 'talk' : 'up';   // cheering with wings up, feet planted on the line
    if (w === spk) return talk ? 'talk' : up ? 'point' : 'tilt';
    return up ? 'point' : 'tilt';
  };
  const actOf = (w: Who): Act => { if (reduced) return 'none'; if (fireworks && board) return 'bounce'; if (w === spk && talk) return 'chat'; return w === guide && gEl ? 'bob' : 'nod'; };
  const faceOf = (w: Who): 1 | -1 => {
    if (w === guide && guideAt) return guideAt.f;
    if (crowded && guideAt) return spotOf(w).f;
    const me = perch[w].x, to = spk && spk !== w ? spotOf(spk).pt.x : guideAt && w !== guide ? guideAt.pt.x : perch[w === 'kaew' ? 'mango' : 'kaew'].x;
    return to >= me ? 1 : -1;
  };
  const fromOf = (w: Who): Pt => (id === 'hello' && !prevSeen.current ? (w === 'kaew' ? { x: -90, y: 150 } : { x: vw + 90, y: 160 }) : prevPos.current[w]);
  const prevSeen = useRef(false);
  useEffect(() => { prevPos.current.kaew = target('kaew'); prevPos.current.mango = target('mango'); prevSeen.current = true; });
  const wireMask = eh;
  const nameColor = (w: Who) => NAME_COLOR[w];
  const delayOf = (w: Who) => (w === guide ? 0 : 140);
  const boardTop = WIRE_Y + 2 * WIRE_SAG + 96;
  const sr = U ? U.t : '';
  const mspot = spotOf('mango'), beakNow = { x: mspot.pt.x + mspot.f * 22, y: mspot.pt.y - 56 };

  return (
    <div className="tr-stage" id="tourStage" role="dialog" aria-label={t.label} lang={p.lang} data-beat={id} data-script={p.script} data-wy={wy} data-place={place} data-ph={ph} data-ready={readyToSpeak ? '1' : '0'} data-done={done ? '1' : '0'} data-seeking={seeking ? '1' : '0'} data-u={cur ? cur.u : -1}>
      <div className={`tr-bg${bgOn ? ' on' : ''}`} style={{ clipPath: eh ? `path(evenodd, '${full}')` : undefined, backgroundImage: `linear-gradient(180deg, rgba(6,6,14,.62) 0%, rgba(6,6,14,.18) 34%, rgba(6,6,14,.5) 72%, rgba(6,6,14,.82) 100%), url('${base()}media/board/skyline.jpg')` }} aria-hidden="true" />
      <svg className="tr-svg" width={vw} height={vh} viewBox={`0 0 ${vw} ${vh}`} aria-hidden="true">
        <path d={full} fill="#06060e" fillOpacity={dim} fillRule="evenodd" style={{ transition: 'fill-opacity .38s ease' }} />
        {eh ? <rect x={eh.x} y={eh.y} width={eh.w} height={eh.h} rx={Math.min(20, eh.h / 2)} fill="none" stroke="#FF6FB5" strokeWidth="2" /> : null}
      </svg>
      {blockers}
      {(fireworks && board) || boardOut ? (!reduced ? <Fireworks out={!board} /> : null) : null}
      <svg className="tr-wire" ref={wireRef} width={vw} height={vh} viewBox={`0 0 ${vw} ${vh}`} aria-hidden="true">
        <defs>
          <mask id="trWm" maskUnits="userSpaceOnUse" x="0" y="0" width={vw} height={vh}>
            <rect x="0" y="0" width={vw} height={vh} fill="#fff" />
            {wireMask ? <rect x={wireMask.x - 2} y={wireMask.y - 2} width={wireMask.w + 4} height={wireMask.h + 4} fill="#000" /> : null}
          </mask>
        </defs>
        <g mask="url(#trWm)"><g fill="none" strokeLinecap="round" style={{ transform: `translateY(${wy}px)`, transition: 'transform .45s ease' }}>
          <path d={`M-12 ${11} Q ${vw / 2} ${11 + 2 * 7} ${vw + 12} ${11}`} stroke="#0b0b16" strokeWidth="2.6" />
          <path d={`M-12 ${10} Q ${vw / 2} ${10 + 2 * 7} ${vw + 12} ${10}`} stroke="#cfd3ff" strokeWidth="1" opacity=".8" />
          <path d={`M-12 0 Q ${vw / 2} ${2 * WIRE_SAG} ${vw + 12} 0`} stroke="#0b0b16" strokeWidth="4.6" />
          <path d={`M-12 ${-1.9} Q ${vw / 2} ${-1.9 + 2 * WIRE_SAG} ${vw + 12} ${-1.9}`} stroke="#e4e6ff" strokeWidth="1.5" opacity="1" />
        </g></g>
      </svg>
      {board || boardOut ? <Winners lang={p.lang} reduced={reduced} top={boardTop} from={beakNow} out={!board} /> : null}
      {total ? <p className={`tr-count${board ? '' : ' fade'}`} id="tourCount" aria-label={p.totalTx} style={{ top: boardTop + 22 + WINNERS.length * 46 + 12 }}>฿{counted.toLocaleString('en-US')}</p> : null}
      <button type="button" className="tr-skip" id="tourSkip" onClick={p.onSkip}>{t.skip}</button>
      {cur && spk && box ? (
        <div className={`tr-words${cur.out ? ' out' : ''}`} id="tourWords" data-who={spk} ref={wordsRef} style={{ top: box.top, left: box.left, right: box.right, width: box.w, textAlign: box.align }}>
          {chs.map((c, i) => (
            <span key={`${cur.u}.${cur.b}.${i}`} data-ci={i} className={`tr-w${i < cur.c ? ' on' : ''}`} style={i === 0 && cur.b === 0 ? { color: nameColor(spk) } : undefined}>{c.split(' ').map((w, k) => <span className="tr-ww" key={k}>{w}{' '}</span>)}</span>
          ))}
        </div>
      ) : cur && spk ? (
        <div className="tr-words measure" id="tourWords" data-who={spk} ref={wordsRef} style={{ top: 0, width: Math.min(228, vw - 28) }}>
          {chs.map((c, i) => <span key={i} className="tr-w">{c}{' '}</span>)}
        </div>
      ) : null}
      {meme ? <Meme key={meme.key} id={meme.id} lang={p.lang} pos={meme.pos} reduced={reduced} /> : null}
      <Bird ref={kRef} key="kaew" who="kaew" id="kaew" at={target('kaew')} face={faceOf('kaew')} pose={poseOf('kaew')} act={actOf('kaew')} from={fromOf('kaew')} delay={delayOf('kaew')} reduced={reduced} epoch={epoch} quick={ph === 'ret'} avoid={avoidFn}
        perch={!(gEl && (guide === 'kaew' || crowded))} onLanded={onLanded('kaew')} onTake={sway} onTouch={sway} />
      <Bird ref={mRef} key="mango" who="mango" id="mango" at={target('mango')} face={faceOf('mango')} pose={poseOf('mango')} act={actOf('mango')} from={fromOf('mango')} delay={delayOf('mango')} reduced={reduced} epoch={epoch} quick={ph === 'ret'} avoid={avoidFn}
        perch={!(gEl && (guide === 'mango' || crowded))} onLanded={onLanded('mango')} onTake={sway} onTouch={sway} />
      {nextOn ? <button type="button" className="tr-next" id="tourNext" style={{ left: nextAt.x, top: nextAt.y, bottom: 'auto' }} onClick={joinFall ? p.onJoinFallback : p.onNext}>{joinFall ? t.join : t.next}</button> : null}
      <p className="tr-sr" aria-live="polite">{sr.replace(/\s*[|/]\s*/g, ' ')}</p>
    </div>
  );
}
