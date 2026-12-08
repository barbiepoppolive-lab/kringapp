/**
 * Parrot tour v3 stage (8 Dec 2026): a thin Bangkok power line across the top where Kaew (female, all green) and Mango (male, red neck ring) perch;
 * the guide flies off the wire to the REAL element, lands, points, and flies back; words pop out of the speaking bird's beak a few at a time;
 * Mango's punchlines slap a meme picture on the screen; the Rewards stop shows the real first prize week with fireworks.
 * Art faces RIGHT (mirrored with scaleX(-1) to face left). Colours: black, blue, pink only. No member counts anywhere.
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Fx, PALETTES } from './V5Celebrate';
import type { Beat, BeatId, TourFlowId } from './tourLogic';
import { MEME_CAP, WINNERS, WINNERS_WEEK, breaths, wordCount, type MemeId, type Utt, type Who } from './tourScript';

export type { Who } from './tourScript';

const TX = {
  en: { skip: 'Skip', next: 'Next', join: 'Join', kaew: 'Kaew', mango: 'Mango', label: 'Kring tour' },
  th: { skip: 'ข้าม', next: 'ถัดไป', join: 'สมัคร', kaew: 'แก้ว', mango: 'มะม่วง', label: 'ทัวร์กริ๊ง' },
};
export const tourTx = (lang: string) => (lang === 'th' ? TX.th : TX.en);
const base = () => ((import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL) || '/';

/* ───────────────────────────── art ───────────────────────────── */
type Pose = 'tilt' | 'talk' | 'point' | 'land' | 'up' | 'down';
/** natural sizes of the art (px). Kaew = all green, no ring; Mango = red neck ring. Poses are shown at SC; the fly strips at FLY_H tall. */
const POSE_DIM: Record<Who, Record<Pose, [number, number]>> = {
  kaew: { tilt: [213, 240], talk: [200, 240], point: [400, 212], land: [263, 240], up: [244, 240], down: [328, 240] },
  mango: { tilt: [241, 240], talk: [200, 240], point: [400, 227], land: [288, 240], up: [286, 240], down: [325, 240] },
};
const FLY: Record<Who, { n: number; w: number; h: number }> = { kaew: { n: 12, w: 184, h: 200 }, mango: { n: 13, w: 195, h: 200 } };
const SC = 0.27, FLY_H = 80, FLY_FPS = 24;
const BW = 140, BH = 92;   // the box a bird stands in (feet at the bottom centre)
const BIRD_H = 65;         // a standing bird is about this tall
const NAME_COLOR: Record<Who, string> = { kaew: '#6f8cff', mango: '#ff6be1' };
const bird = (who: Who, f: string) => `${base()}media/parrots/${who}_${f}.webp`;
const asset = (p: string) => `${base()}media/parrots/${p}`;
let preloaded = false;
export function preloadParrots(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const w of ['kaew', 'mango'] as Who[]) for (const f of ['fly_cycle', 'tilt', 'talk', 'point', 'land', 'down']) { const i = new Image(); i.decoding = 'async'; i.src = bird(w, f); }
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
type Act = 'none' | 'bob' | 'hop' | 'nod' | 'bounce';
/** a point on the flight curve (quadratic bezier, eased) */
const curve = (a: Pt, c: Pt, b: Pt, t: number): Pt => { const u = 1 - t; return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y }; };
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/* ───────────────────────────── the power line ───────────────────────────── */
const WIRE_Y = 70, WIRE_SAG = 7;
/** height of the main line at x (a quadratic curve, level ends, sagging in the middle) */
export const wireAt = (x: number, vw: number): number => { const t = Math.max(0, Math.min(1, x / Math.max(1, vw))); return WIRE_Y * (1 - t) * (1 - t) + 2 * t * (1 - t) * (WIRE_Y + 2 * WIRE_SAG) + t * t * WIRE_Y; };
const perchOf = (who: Who, vw: number): Pt => { const x = Math.round(vw * (who === 'kaew' ? 0.3 : 0.64)); return { x, y: Math.round(wireAt(x, vw)) + 1 }; };

/* ───────────────────────────── one parrot ───────────────────────────── */
export interface BirdH { shuffle: (dx: number) => void; tilt: (deg?: number) => void; jolt: () => void; preen: () => void; perched: () => boolean; offset: () => number }
interface BirdP {
  who: Who; at: Pt | null; face: 1 | -1; pose: Pose; act: Act; from: Pt; delay?: number; reduced: boolean; epoch: string; id: string; quick?: boolean;
  onLanded?: (epoch: string) => void; onTake?: () => void; onTouch?: () => void; perch: boolean;
}
/**
 * `at` = where its feet go (null = stay where it is). When `at` changes the bird FLIES there (fly strip, curved path, ~1 s, moved with transforms), lands
 * (land pose 250 ms), then holds `pose` with `act`. Reduced motion: no flight, it just stands there.
 */
const Bird = forwardRef<BirdH, BirdP>(function Bird(p, hRef) {
  const ref = useRef<HTMLDivElement>(null);
  const shRef = useRef<HTMLDivElement>(null);
  const biRef = useRef<HTMLDivElement>(null);
  const pos = useRef<Pt | null>(null);
  const tgt = useRef<Pt | null>(null);
  const anim = useRef<Animation | null>(null);
  const timers = useRef<number[]>([]);
  const sx = useRef(0);
  const [mode, setMode] = useState<'fly' | 'land' | 'pose'>('pose');
  const [ovr, setOvr] = useState<Pose | null>(null);
  const [dir, setDir] = useState<1 | -1>(1);
  const cb = useRef(p); cb.current = p;
  const lastEpoch = useRef('');
  const modeRef = useRef(mode); modeRef.current = mode;
  const place = (el: HTMLElement, t: Pt) => { el.style.transform = `translate3d(${Math.round(t.x - BW / 2)}px, ${Math.round(t.y - BH)}px, 0)`; };
  const ax = p.at ? Math.round(p.at.x) : null, ay = p.at ? Math.round(p.at.y) : null;
  useImperativeHandle(hRef, () => ({
    shuffle: (dx: number) => {
      const el = shRef.current; if (!el || typeof el.animate !== 'function') return;
      const a = sx.current, b = sx.current + dx; sx.current = b;
      el.animate([{ transform: `translate3d(${a}px,0,0)` }, { transform: `translate3d(${(a + b) / 2}px,-7px,0)`, offset: 0.5 }, { transform: `translate3d(${b}px,0,0)` }], { duration: 380, easing: 'ease-in-out', fill: 'forwards' });
    },
    tilt: (deg = -9) => { const el = biRef.current; if (el && typeof el.animate === 'function') el.animate([{ transform: 'rotate(0)' }, { transform: `rotate(${deg}deg)`, offset: 0.25 }, { transform: `rotate(${deg}deg)`, offset: 0.75 }, { transform: 'rotate(0)' }], { duration: 900, easing: 'ease-in-out' }); },
    jolt: () => { const el = shRef.current; if (el && typeof el.animate === 'function') el.animate([{ transform: `translate3d(${sx.current}px,0,0) rotate(0)` }, { transform: `translate3d(${sx.current + 7}px,-2px,0) rotate(6deg)`, offset: 0.35 }, { transform: `translate3d(${sx.current}px,0,0) rotate(0)` }], { duration: 420, easing: 'ease-out' }); },
    preen: () => { setOvr('down'); timers.current.push(window.setTimeout(() => setOvr(null), 1100)); },
    perched: () => modeRef.current === 'pose' && !anim.current && cb.current.perch,
    offset: () => sx.current,
  }), []);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return undefined;
    if (!pos.current) { pos.current = p.from; place(el, p.from); }   // first time: off screen, ready to fly in
    return undefined;
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = ref.current;
    if (!el || ax === null || ay === null) return undefined;
    const to = { x: ax, y: ay };
    const clear = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };
    const fresh = lastEpoch.current !== p.epoch; lastEpoch.current = p.epoch;
    const ep = p.epoch;
    // the same target again within the same beat (a re-measure of a few px): just stay put
    if (!fresh && tgt.current && Math.hypot(tgt.current.x - to.x, tgt.current.y - to.y) < 14 && !anim.current) { tgt.current = to; pos.current = to; place(el, to); return undefined; }
    clear();
    let start = pos.current || p.from;
    if (anim.current) { const r = el.getBoundingClientRect(); start = { x: r.left + BW / 2, y: r.bottom }; anim.current.cancel(); anim.current = null; }
    tgt.current = to;
    sx.current = 0; if (shRef.current) { try { shRef.current.getAnimations().forEach((a) => a.cancel()); } catch { /* old webview */ } }
    const dist = Math.hypot(to.x - start.x, to.y - start.y);
    const land = () => {
      anim.current = null; pos.current = to; place(el, to); setMode('land');
      if (cb.current.perch) cb.current.onTouch?.();
      timers.current.push(window.setTimeout(() => setMode('pose'), 250));
      cb.current.onLanded?.(ep);
    };
    if (p.reduced || dist < 24) { pos.current = to; place(el, to); setMode('pose'); cb.current.onLanded?.(ep); return clear; }
    setDir(Math.abs(to.x - start.x) < 8 ? p.face : to.x >= start.x ? 1 : -1);
    setMode('fly');
    if (Math.abs(start.y - (WIRE_Y + WIRE_SAG)) < 40 && start.x > 0 && start.x < window.innerWidth) cb.current.onTake?.();   // it left the line: the wire sways
    const k = p.quick ? 0.72 : 1;
    const dur = Math.min(1300, 900 + dist * 0.45) * k;
    const lift = Math.min(90, 28 + dist * 0.2);
    const ctrl = { x: (start.x + to.x) / 2, y: Math.min(start.y, to.y) - lift };
    const frames = Array.from({ length: 21 }, (_, i) => { const q = curve(start, ctrl, to, ease(i / 20)); return { transform: `translate3d(${(q.x - BW / 2).toFixed(1)}px, ${(q.y - BH).toFixed(1)}px, 0)` }; });
    if (typeof el.animate !== 'function') { land(); return clear; }
    const an = el.animate(frames, { duration: dur, delay: p.delay || 0, easing: 'linear', fill: 'both' });
    anim.current = an;
    an.onfinish = () => { an.cancel(); land(); };
    return clear;
  }, [ax, ay, p.epoch, p.reduced]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { timers.current.forEach((t) => window.clearTimeout(t)); anim.current?.cancel(); }, []);
  const f = FLY[p.who];
  const fw = Math.round((f.w * FLY_H) / f.h);
  const pose: Pose = mode === 'land' ? 'land' : ovr || p.pose;
  const [pw, ph] = POSE_DIM[p.who][pose];
  return (
    <div className="tr-bird" ref={ref} data-who={p.who} data-id={p.id} data-mode={mode} aria-hidden="true" style={{ width: BW, height: BH }}>
      <div className="tr-sh" ref={shRef}>
        <div className="tr-bm" style={{ transform: `scaleX(${mode === 'fly' ? dir : p.face})` }}>
          <div className={`tr-bi${mode === 'pose' && !ovr ? ` tr-${p.act}` : ''}`} ref={biRef}>
            {mode === 'fly' ? (
              <span className="tr-sp" style={{ width: fw, height: FLY_H }}>
                <img src={bird(p.who, 'fly_cycle')} alt="" draggable={false} style={{ width: f.n * fw, height: FLY_H, ['--tr-end' as string]: `-${f.n * fw}px`, animation: `tr-strip ${(f.n / FLY_FPS).toFixed(3)}s steps(${f.n}) infinite` }} />
              </span>
            ) : (
              <img className="tr-pose" src={bird(p.who, pose)} alt="" draggable={false} style={{ width: Math.round(pw * SC), height: Math.round(ph * SC) }} />
            )}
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
    let raf = 0; const t0 = performance.now() + 250, dur = 1400;
    const step = (t: number) => { const p = Math.max(0, Math.min(1, (t - t0) / dur)); setV(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, run, reduced]);
  return v;
}

/** the winners show: bursts behind the rows as each one rises (engine shared with the week-close celebration, real elapsed time) */
function Fireworks() {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current; if (!c) return undefined;
    let fx: Fx | null = null;
    try { fx = new Fx(c, { quiet: true }); } catch { return undefined; }   // no canvas (old webview): the dim and the rows still tell it
    const f = fx;
    const shots: [number, number, number, number][] = [[120, 0.5, 0.36, 2], [520, 0.2, 0.46, 3], [920, 0.8, 0.4, 0], [1320, 0.34, 0.58, 1], [1720, 0.68, 0.56, 3], [2200, 0.5, 0.42, 2]];
    const t = shots.map(([ms, x, y, p]) => window.setTimeout(() => f.launch(x, y, PALETTES[p % PALETTES.length]), ms));
    return () => { t.forEach((x) => window.clearTimeout(x)); f.stop(); };
  }, []);
  return <canvas className="tr-fx" ref={cv} aria-hidden="true" />;
}

const fmt = (n: number) => `฿${n.toLocaleString('en-US')}`;
/** the real first prize week: rank, first name, card photo, prize; the rows rise one by one */
function Winners(p: { lang: string; reduced: boolean; top: number }) {
  return (
    <div className="tr-board" id="tourBoard" style={{ top: p.top }} lang={p.lang}>
      <p className="tr-wk">{p.lang === 'th' ? WINNERS_WEEK.th : WINNERS_WEEK.en}</p>
      {WINNERS.map((w, i) => (
        <div className="tr-wr" key={w.rank} data-rank={w.rank} style={{ animationDelay: p.reduced ? '0s' : `${0.15 + i * 0.4}s` }}>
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
function Meme(p: { id: MemeId; lang: string; pos: { x: number; y: number; w: number; rot: number }; reduced: boolean }) {
  const cap = p.lang === 'th' ? MEME_CAP[p.id].th : MEME_CAP[p.id].en;
  return (
    <div className={`tr-meme${p.reduced ? ' still' : ''}`} id="tourMeme" data-meme={p.id} style={{ left: p.pos.x, top: p.pos.y, width: p.pos.w, ['--rot' as string]: `${p.pos.rot}deg` }}>
      <div className="tr-mi">
        <img src={asset(`memes/${p.id}.webp`)} alt="" draggable={false} />
        {cap ? <span className="tr-mc">{cap}</span> : null}
      </div>
    </div>
  );
}

/* ───────────────────────────── the stage ───────────────────────────── */
const chunkMs = (c: string) => 200 + Math.min(3, wordCount(c)) * 55;
const holdMs = (b: string[]) => Math.max(820, 300 + wordCount(b.join(' ')) * 165);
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
  const [talk, setTalk] = useState(false);
  const [board, setBoard] = useState(false);
  const [total, setTotal] = useState(false);
  const [meme, setMeme] = useState<{ id: MemeId; key: number; pos: { x: number; y: number; w: number; rot: number } } | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const wireRef = useRef<SVGSVGElement>(null);
  const kRef = useRef<BirdH>(null), mRef = useRef<BirdH>(null);
  const H = (w: Who) => (w === 'kaew' ? kRef : mRef);
  const wordsRef = useRef<HTMLDivElement>(null);
  const holeRef = useRef<Rect | null>(null); holeRef.current = hole;
  const cbs = useRef({ shown: p.onShown, hole: p.onHole }); cbs.current = { shown: p.onShown, hole: p.onHole };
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
    setGave(false); setLate(false); setCur(null); setDone(false); setTalk(false); setBoard(false); setTotal(false); setMeme(null); setBox(null);
    startedRef.current = false; speakerRef.current = null;
    timers.current.forEach((x) => window.clearTimeout(x)); timers.current = [];
    setPhs({ id, v: !reduced && awayNow() ? 'ret' : 'go' });
    const wait = ui ? window.setTimeout(() => setGave(true), id === 'join' ? 5000 : 4500) : 0;
    const lateT = window.setTimeout(() => setLate(true), id === 'hello' ? 2600 : 7000);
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

  // where the guide stands (feet) and which side its text goes
  const guideAt = useMemo((): { pt: Pt; place: Place; f: 1 | -1 } | null => {
    if (!ui || !hole || ph !== 'go') return null;
    const place = placeFor(hole, vh);
    if (place === 'wire') return null;
    const gx = Math.max(52, Math.min(vw - 52, hole.x + hole.w / 2));
    const y = place === 'down' ? hole.y + hole.h + 10 + BIRD_H : hole.y - 6;
    return { pt: { x: gx, y }, place, f: gx < vw / 2 ? 1 : -1 };
  }, [ui, hole, vh, vw, ph]);
  const gEl = !!guideAt;
  const perch = { kaew: perchOf('kaew', vw), mango: perchOf('mango', vw) };
  // a lit element high on the screen (the This or That tile) sits where the birds perch: then both stand below it, never over it
  const crowded = !!guideAt && !!hole && (['kaew', 'mango'] as Who[]).some((w) => hit(hole, { x: perch[w].x - 32, y: perch[w].y - BIRD_H - 2, w: 64, h: BIRD_H + 6 }, 4));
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
    el.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(3.5px)', offset: 0.2 }, { transform: 'translateY(-2px)', offset: 0.45 }, { transform: 'translateY(1.2px)', offset: 0.7 }, { transform: 'translateY(0)' }], { duration: 800, easing: 'ease-out' });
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
      if (!reduced) { H(U.w === 'kaew' ? 'mango' : 'kaew').current?.tilt(U.w === 'kaew' ? -9 : 9); }
      if (U.ev === 'total') setTotal(true);
      const runB = (b: number) => {
        if (b >= bs.length) {
          const after = () => runU(u + 1);
          if (U.ev === 'board') { setBoard(true); setCur(null); tm(after, reduced ? 800 : 2700); } else tm(after, reduced ? 250 : 300);
          return;
        }
        const ch = bs[b];
        setCur({ u, b, c: reduced ? ch.length : 0, out: false });
        let at = reduced ? 0 : 160;
        ch.forEach((c, i) => {
          if (!reduced) {
            tm(() => { setCur({ u, b, c: i + 1, out: false }); setTalk(true); tm(() => setTalk(false), 230); }, at);
            if (U.meme && i === ch.length - 1 && b === (U.memeBreath ?? bs.length - 1)) tm(() => showMeme(U.meme as MemeId), at + 120);
            at += chunkMs(c);
          } else if (U.meme && i === ch.length - 1 && b === (U.memeBreath ?? bs.length - 1)) tm(() => showMeme(U.meme as MemeId), 100);
        });
        const hold = reduced ? Math.max(1800, 700 + wordCount(ch.join(' ')) * 330) : holdMs(ch);
        tm(() => setCur((o) => (o ? { ...o, out: true } : o)), at + hold);
        tm(() => runB(b + 1), at + hold + (reduced ? 0 : 180));
      };
      runB(0);
    };
    tm(() => runU(0), reduced ? 100 : id === 'hello' ? 350 : 150);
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
    const el = wordsRef.current; if (!el || !spk) { return; }
    const h = el.offsetHeight, w = Math.min(228, vw - 28);
    const sp = spotOf(spk);
    let b: Box;
    if (sp.place) {
      const left = sp.pt.x < vw / 2;
      const top = sp.place === 'down' ? sp.pt.y + 8 : sp.pt.y - BIRD_H - 8 - h;
      b = left ? { left: Math.min(vw - 14 - w, Math.max(14, sp.pt.x - 40)), top, align: 'left', w, h } : { right: Math.min(vw - 14 - w, Math.max(14, vw - sp.pt.x - 40)), top, align: 'right', w, h };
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

  // each new chunk pops out of the beak
  useLayoutEffect(() => {
    if (!cur || !spk || reduced || cur.c < 1 || cur.out) return;
    const el = wordsRef.current?.querySelector(`[data-ci="${cur.c - 1}"]`) as HTMLElement | null;
    if (!el || typeof el.animate !== 'function') return;
    const r = el.getBoundingClientRect();
    const sp = spotOf(spk), bp = sp.pt, face = sp.f;
    const bx = bp.x + face * 22, by = bp.y - 56;
    const dx = bx - (r.left + r.width / 2), dy = by - (r.top + r.height / 2);
    el.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(0.2) rotate(${face * -8}deg)`, opacity: 0 },
      { transform: 'translate(0,0) scale(1.18) rotate(2deg)', opacity: 1, offset: 0.62 },
      { transform: 'translate(0,0) scale(1) rotate(0)', opacity: 1 },
    ], { duration: 420, easing: 'cubic-bezier(.25,.8,.35,1)' });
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
    for (let y = WIRE_Y + 34; y <= Hh - 6 - hgt; y += 12) for (let x = 8; x <= W - 8 - w; x += 12) {
      const r: Rect = { x, y, w, h: hgt }; let s = Math.hypot(x + w / 2 - anchor.x, y + hgt / 2 - anchor.y);
      for (const a of avoid) s += area(r, a.r) * a.k;
      if (!best || s < best.s) best = { x, y, s };
    }
    const pos = { x: best ? best.x : 8, y: best ? best.y : WIRE_Y + 34, w, rot };
    memeKey.current += 1; const key = memeKey.current;
    setMeme({ id: m, key, pos });
    timers.current.push(window.setTimeout(() => setMeme((o) => (o && o.key === key ? null : o)), reduced ? 2600 : 2650));
  };

  const counted = useCountUp(p.totalN, total, reduced);
  const nextOn = done || late || gave;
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
  const dim = fireworks ? 0.9 : id === 'hello' ? 0.58 : 0.9;
  const full = `M0 0H${vw}V${vh}H0Z${hole ? holePath(hole) : ''}`;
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
    if (w === spk) return talk ? 'talk' : up ? 'point' : 'tilt';
    return up ? 'point' : 'tilt';
  };
  const actOf = (w: Who): Act => { if (reduced) return 'none'; if (fireworks && board) return 'bounce'; if (w === spk && talk) return 'hop'; return w === guide && gEl ? 'bob' : 'nod'; };
  const faceOf = (w: Who): 1 | -1 => {
    if (w === guide && guideAt) return guideAt.f;
    if (crowded && guideAt) return spotOf(w).f;
    const me = perch[w].x, to = spk && spk !== w ? spotOf(spk).pt.x : guideAt && w !== guide ? guideAt.pt.x : perch[w === 'kaew' ? 'mango' : 'kaew'].x;
    return to >= me ? 1 : -1;
  };
  const fromOf = (w: Who): Pt => (id === 'hello' && !prevSeen.current ? (w === 'kaew' ? { x: -90, y: 150 } : { x: vw + 90, y: 160 }) : prevPos.current[w]);
  const prevSeen = useRef(false);
  useEffect(() => { prevPos.current.kaew = target('kaew'); prevPos.current.mango = target('mango'); prevSeen.current = true; });
  const wireMask = hole ? hole : null;
  const nameColor = (w: Who) => NAME_COLOR[w];
  const delayOf = (w: Who) => (w === guide ? 0 : 140);
  const boardTop = WIRE_Y + 2 * WIRE_SAG + 96;
  const sr = U ? U.t : '';

  return (
    <div className="tr-stage" id="tourStage" role="dialog" aria-label={t.label} lang={p.lang} data-beat={id} data-script={p.script} data-place={place} data-ph={ph} data-ready={readyToSpeak ? '1' : '0'} data-done={done ? '1' : '0'} data-seeking={seeking ? '1' : '0'} data-u={cur ? cur.u : -1}>
      <svg className="tr-svg" width={vw} height={vh} viewBox={`0 0 ${vw} ${vh}`} aria-hidden="true">
        <path d={full} fill={`rgba(6,6,14,${dim})`} fillRule="evenodd" />
        {hole ? <rect x={hole.x} y={hole.y} width={hole.w} height={hole.h} rx={Math.min(20, hole.h / 2)} fill="none" stroke="#FF6FB5" strokeWidth="2" /> : null}
      </svg>
      {blockers}
      {fireworks && board && !reduced ? <Fireworks /> : null}
      <svg className="tr-wire" ref={wireRef} width={vw} height={vh} viewBox={`0 0 ${vw} ${vh}`} aria-hidden="true">
        <defs>
          <mask id="trWm" maskUnits="userSpaceOnUse" x="0" y="0" width={vw} height={vh}>
            <rect x="0" y="0" width={vw} height={vh} fill="#fff" />
            {wireMask ? <rect x={wireMask.x - 2} y={wireMask.y - 2} width={wireMask.w + 4} height={wireMask.h + 4} fill="#000" /> : null}
          </mask>
        </defs>
        <g mask="url(#trWm)" fill="none" strokeLinecap="round">
          <path d={`M-12 ${WIRE_Y + 10} Q ${vw / 2} ${WIRE_Y + 10 + 2 * 7} ${vw + 12} ${WIRE_Y + 10}`} stroke="#07070e" strokeWidth="2" />
          <path d={`M-12 ${WIRE_Y + 9} Q ${vw / 2} ${WIRE_Y + 9 + 2 * 7} ${vw + 12} ${WIRE_Y + 9}`} stroke="#a9acd6" strokeWidth=".9" opacity=".6" />
          <path d={`M-12 ${WIRE_Y} Q ${vw / 2} ${WIRE_Y + 2 * WIRE_SAG} ${vw + 12} ${WIRE_Y}`} stroke="#07070e" strokeWidth="3.4" />
          <path d={`M-12 ${WIRE_Y - 1.4} Q ${vw / 2} ${WIRE_Y - 1.4 + 2 * WIRE_SAG} ${vw + 12} ${WIRE_Y - 1.4}`} stroke="#b7bae3" strokeWidth="1.2" opacity=".85" />
        </g>
      </svg>
      {board ? <Winners lang={p.lang} reduced={reduced} top={boardTop} /> : null}
      {total ? <p className="tr-count" id="tourCount" aria-label={p.totalTx} style={{ top: boardTop + 22 + WINNERS.length * 46 + 12 }}>฿{counted.toLocaleString('en-US')}</p> : null}
      <button type="button" className="tr-skip" id="tourSkip" onClick={p.onSkip}>{t.skip}</button>
      {cur && spk && box ? (
        <div className={`tr-words${cur.out ? ' out' : ''}`} id="tourWords" data-who={spk} ref={wordsRef} style={{ top: box.top, left: box.left, right: box.right, width: box.w, textAlign: box.align }}>
          {chs.map((c, i) => (
            <span key={`${cur.u}.${cur.b}.${i}`} data-ci={i} className={`tr-w${i < cur.c ? ' on' : ''}`} style={i === 0 && cur.b === 0 ? { color: nameColor(spk) } : undefined}>{c}{' '}</span>
          ))}
        </div>
      ) : cur && spk ? (
        <div className="tr-words measure" id="tourWords" data-who={spk} ref={wordsRef} style={{ top: 0, width: Math.min(228, vw - 28) }}>
          {chs.map((c, i) => <span key={i} className="tr-w">{c}{' '}</span>)}
        </div>
      ) : null}
      {meme ? <Meme key={meme.key} id={meme.id} lang={p.lang} pos={meme.pos} reduced={reduced} /> : null}
      <Bird ref={kRef} key="kaew" who="kaew" id="kaew" at={target('kaew')} face={faceOf('kaew')} pose={poseOf('kaew')} act={actOf('kaew')} from={fromOf('kaew')} delay={delayOf('kaew')} reduced={reduced} epoch={epoch} quick={ph === 'ret'}
        perch={!(gEl && (guide === 'kaew' || crowded))} onLanded={onLanded('kaew')} onTake={sway} onTouch={sway} />
      <Bird ref={mRef} key="mango" who="mango" id="mango" at={target('mango')} face={faceOf('mango')} pose={poseOf('mango')} act={actOf('mango')} from={fromOf('mango')} delay={delayOf('mango')} reduced={reduced} epoch={epoch} quick={ph === 'ret'}
        perch={!(gEl && (guide === 'mango' || crowded))} onLanded={onLanded('mango')} onTake={sway} onTouch={sway} />
      {nextOn ? <button type="button" className="tr-next" id="tourNext" style={{ left: nextAt.x, top: nextAt.y, bottom: 'auto' }} onClick={joinFall ? p.onJoinFallback : p.onNext}>{joinFall ? t.join : t.next}</button> : null}
      <p className="tr-sr" aria-live="polite">{sr.replace(/\s*[|/]\s*/g, ' ')}</p>
    </div>
  );
}
