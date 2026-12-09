/**
 * Parrot tour v4 stage (8 Dec 2026): BIG, STILL, expressive birds (Duolingo-owl style), no flying at all. Kaew (female, all green, no neck ring) and Mango (male, red neck ring)
 * sit side by side on a short piece of Bangkok power line, directly under the lit element (when it is in the top half of the screen) or directly above it (bottom half).
 * Every step is a two-beat exchange (one tap = next beat): one bird's line, then the other bird's comeback. Plain bold white words, key words in pink, rising above the speaker; the listener reacts with a pose.
 * Mango's punchlines pop a meme card in beside him (tilted, behind him, never over the lit element, the words or a face).
 * Motion: pop-in with a small squash-and-settle, a pose swap with a tiny bounce, a very slow 2 px breathing, words that fade and rise. prefers-reduced-motion: none of it.
 * Tap anywhere = next beat (the Join step lights the real Join buttons instead). Skip is always there. Colours: black, blue, pink (plus the green birds). No member counts anywhere.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Fx, PALETTES } from './V5Celebrate';
import type { Beat, BeatId, TourFlowId } from './tourLogic';
import { loadWall, wallGeometry, type Wall } from './tourWall';
import { K_POSES, M_POSES, MEME_CAP, WINNERS, WINNERS_WEEK, plain, stepOf, wordsOf, type MemeId, type Utt, type Who } from './tourScript';

export type { Who } from './tourScript';

const TX = {
  en: { skip: 'Skip', next: 'Next', join: 'Join', kaew: 'Kaew', mango: 'Mango', label: 'Kring tour', every: 'every week' },
  th: { skip: 'ข้าม', next: 'ถัดไป', join: 'สมัคร', kaew: 'แก้ว', mango: 'มะม่วง', label: 'ทัวร์กริ๊ง', every: 'ทุกสัปดาห์' },
};
export const tourTx = (lang: string) => (lang === 'th' ? TX.th : TX.en);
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
  for (const w of ['kaew', 'mango'] as Who[]) for (const p of ART[w].poses) { const i = new Image(); i.decoding = 'async'; i.src = pose(w, p); }
  for (const m of ['meme_01_toastie', 'meme_02_sunset', 'meme_03_mustache', 'meme_04_vote', 'meme_05_translate', 'meme_06_mango', 'meme_07_coconut', 'meme_08_balcony', 'meme_09_join']) { const i = new Image(); i.decoding = 'async'; i.src = asset(`memes/${m}.webp`); }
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
  vote: { t: [{ s: '#totTease' }], dim: 0.64, tap: 'vote', tapSel: '#totTease .t2-side', tapN: 2 },
  /* 9 Dec (tour5): the real tab is open under the birds; the spotlight sits on the part of it that is being explained */
  /* the face reveal after the visitor's real vote: the voted card's result block (who picked the same) */
  twins: { t: [{ s: '#tourResult' }], tap: 'next', dim: 0.74 },
  /* the Soi thread's post bar ("Show something pink from your day") */
  post: { t: [{ s: '#soiPin' }], tap: 'next', settle: true, dim: 0.74 },
  rewards: { t: [], tap: 'next', board: true, page: true },
  join: { t: [{ s: '.jp-h' }, { s: '.jp-s' }, { s: '.jp-row' }], tap: 'hole', tapSel: '.jp-row' },
  treasure: { t: [{ s: '.tvx7-hero' }, { s: '.tvx7-li' }], tap: 'next', dim: 0.6, page: true },
  people: { t: [{ s: '#pplGrid .pcard', n: 2 }], tap: 'next', dim: 0.6, page: true },
  ask: { t: [{ s: '.at-tw', n: 1 }], tap: 'next', dim: 0.6, page: true },
  /* real, face-checked people: a fan of member cards the stage deals itself (nothing of the app is lit) */
  faces: { t: [], tap: 'next', cards: true, page: true },
};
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
const holePath = (r: Rect) => { const k = Math.min(20, r.h / 2, r.w / 2); return `M${r.x + k} ${r.y}h${r.w - 2 * k}a${k} ${k} 0 0 1 ${k} ${k}v${r.h - 2 * k}a${k} ${k} 0 0 1 ${-k} ${k}h${-(r.w - 2 * k)}a${k} ${k} 0 0 1 ${-k} ${-k}v${-(r.h - 2 * k)}a${k} ${k} 0 0 1 ${k} ${-k}z`; };

/* ───────────────────────────── layout ───────────────────────────── */
/** where the pair stands: under a lit element in the top half, above one in the bottom half */
export type Place = 'down' | 'up' | 'mid';
export const placeFor = (r: Rect | null, vh: number): Place => (!r ? 'mid' : r.y + r.h / 2 < vh * 0.5 ? 'down' : 'up');
const T_UP = Math.max(ART.kaew.wy, ART.mango.wy) * SC;                              // head to the line
const T_DN = Math.max(ART.kaew.h - ART.kaew.wy, ART.mango.h - ART.mango.wy) * SC;   // the tail below the line
const K_L = ART.kaew.fx * SC, K_R = (ART.kaew.w - ART.kaew.fx) * SC, M_L = ART.mango.fx * SC, M_R = (ART.mango.w - ART.mango.fx) * SC;
const GAP = 10, MARGIN = 18;
export interface Lay { place: Place; wire: number; xk: number; xm: number; wordsTop: number; wordsW: number }
/** all positions of one step. hole = the lit element (null = nothing found); wh = the height of the words block */
export function layoutFor(hole: Rect | null, vw: number, vh: number, wh: number, minTop = 0, low = false, settle = false): Lay {
  const dx = K_R + M_L + GAP, span = K_L + dx + M_R;
  const xk = Math.round((vw - span) / 2 + K_L), xm = Math.round(xk + dx);
  const wordsW = Math.min(vw - 2 * MARGIN, 330);
  let place = placeFor(hole, vh);
  const down = (h: Rect) => { const wordsTop = Math.max(minTop, h.y + h.h + 12); return { wordsTop, wire: Math.round(wordsTop + wh + 6 + T_UP) }; };
  const up = (h: Rect) => { const wire = Math.round(h.y - 10 - T_DN); return { wire, wordsTop: Math.round(wire - T_UP - 6 - wh) }; };
  let L: { wire: number; wordsTop: number };
  if (!hole) { const wire = low ? Math.round(vh - 36 - T_DN) : Math.round(vh * 0.64); L = { wire, wordsTop: Math.round(wire - T_UP - 6 - wh) }; }
  else {
    L = place === 'down' ? down(hole) : up(hole);
    if (settle && place === 'down') { const spare = (vh - 70) - (L.wire + T_DN); if (spare > 120) { const sh = Math.min(170, Math.round(spare / 2)); L = { wire: L.wire + sh, wordsTop: L.wordsTop + sh }; } }
    if (place === 'down' && L.wire + T_DN > vh - 70) { const u = up(hole); if (u.wordsTop >= 52) { L = u; place = 'up'; } }
    if (place === 'up' && L.wordsTop < 52) { const d = down(hole); if (d.wire + T_DN <= vh - 70) { L = d; place = 'down'; } }
  }
  return { place, wire: L.wire, xk, xm, wordsTop: Math.max(46, L.wordsTop), wordsW };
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
/** all poses are stacked in one box (so a swap never flickers); only the current one shows. The box's origin is the bird's feet. */
function Bird(p: { who: Who; x: number; wire: number; cur: string; popped: boolean; reduced: boolean; bounce: number; delay: number }) {
  const a = ART[p.who];
  const w = Math.round(a.w * SC), h = Math.round(a.h * SC), fx = a.fx * SC, wy = a.wy * SC;
  return (
    <div className={`tr-bird${p.popped ? ' in' : ''}`} data-who={p.who} data-pose={p.cur} aria-hidden="true" style={{ left: Math.round(p.x - fx), top: Math.round(p.wire - wy), width: w, height: h, transformOrigin: `${fx}px ${wy}px`, animationDelay: p.reduced ? undefined : `${p.delay}ms`, visibility: p.popped ? 'visible' : 'hidden' }}>
      <div className={`tr-bn${p.bounce && !p.reduced ? ' bn' : ''}`} key={p.bounce} style={{ transformOrigin: `${fx}px ${wy}px` }}>
        <div className="tr-br" style={{ transformOrigin: `${fx}px ${wy}px` }}>
          {a.poses.map((q) => <img key={q} className={`tr-pose${q === p.cur ? ' on' : ''}`} src={pose(p.who, q)} alt="" draggable={false} width={w} height={h} />)}
        </div>
      </div>
    </div>
  );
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

/* ───────────────────────────── the stage ───────────────────────────── */
export function TourStage(p: { lang: string; beat: Beat; script: TourFlowId; utts: Utt[]; totalTx: string; totalN: number; onNext: () => void; onSkip: () => void; onHole: () => void; onJoinFallback: () => void; onShown: () => void }) {
  const t = tourTx(p.lang);
  const reduced = useReducedMotion();
  const id = p.beat.id;
  const ui = BEAT_UI[id];
  const st = stepOf(p.script, id);
  const nb = st ? st.length : 2;
  const [vw, setVw] = useState(typeof window === 'undefined' ? 390 : window.innerWidth);
  const [vh, setVh] = useState(typeof window === 'undefined' ? 844 : window.innerHeight);
  const [hs, setHs] = useState<{ id: BeatId; r: Rect | null; tr: Rect | null }>({ id, r: null, tr: null });   // r = the lit area, tr = the part of it a real tap goes to
  const [gave, setGave] = useState(false);   // gave up waiting for the element: the birds stand mid-screen and the Join step shows a plain Join button
  const [step, setStep] = useState<{ id: BeatId; n: number }>({ id, n: 0 });   // 0 waiting, 1 birds popped in, 2 speaker talks (line in), 3 the other bird reacts
  const [wh, setWh] = useState(64);
  const [sb, setSb] = useState<{ id: BeatId; i: number }>({ id, i: 0 });   // which beat of the step (0 = the first line, 1 = the comeback, 2 = the last line of a three-beat step)
  const [nudge, setNudge] = useState(0);   // the vote step's last beat: a tap beside the card pulses the frame instead of moving on
  const [out, setOut] = useState(false);   // the line (and meme) of the beat that is ending fades first
  const busy = useRef(false);
  const [bn, setBn] = useState<{ k: number; m: number }>({ k: 0, m: 0 });
  const measRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const cbs = useRef({ shown: p.onShown, hole: p.onHole, next: p.onNext }); cbs.current = { shown: p.onShown, hole: p.onHole, next: p.onNext };
  const board = !!ui?.board;
  const cards = !!ui?.cards;
  const [wall, setWall] = useState<Wall | null | undefined>(undefined);   // the sprite of real members (undefined = still loading, null = not available)
  useEffect(() => { let on = true; if (cards) void loadWall().then((w) => { if (on) setWall(w); }); return () => { on = false; }; }, [cards]);
  const rewardsRect: Rect = (() => { const bw = Math.min(330, vw - 40); return { x: Math.round((vw - bw) / 2 - 14), y: 56, w: bw + 28, h: 22 + WINNERS.length * 46 + 14 + 46 }; })();
  const hole: Rect | null = board ? rewardsRect : hs.id === id ? hs.r : null;   // a position measured for another beat is never used
  const n = step.id === id ? step.n : 0;
  const bi = sb.id === id ? sb.i : 0;
  const counted = useCountUp(p.totalN, board && bi >= 0, reduced);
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
    tm(() => { setStep({ id, n: 2 }); setBn((o) => ({ ...o, k: b0 && b0.who === 'kaew' ? o.k + 1 : o.k, m: b0 && b0.who === 'mango' ? o.m + 1 : o.m })); cbs.current.shown(); }, 520);
    tm(() => { setStep({ id, n: 3 }); setBn((o) => ({ ...o, k: b0 && b0.who === 'mango' ? o.k + 1 : o.k, m: b0 && b0.who === 'kaew' ? o.m + 1 : o.m })); }, 1000);
    return undefined;
  }, [ready, id]);   // eslint-disable-line react-hooks/exhaustive-deps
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
    busy.current = true; setOut(true);
    const go = () => { busy.current = false; setOut(false); if (bi < nb - 1) { setSb({ id, i: bi + 1 }); if (!reduced) setStep({ id, n: 2 }); } else cbs.current.next(); };
    if (reduced) go(); else timers.current.push(window.setTimeout(go, 190));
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

  const lay = layoutFor(hole, vw, vh, wh, ui?.minTop || 0, cards, !!ui?.settle);
  const cb = st ? st[Math.min(bi, nb - 1)] : null;
  const who: Who = cb ? cb.who : 'kaew';
  const prevPose = (w: Who): string => { const q = st && bi > 0 ? st[Math.min(bi, nb) - 1] : null; return !q ? 'neutral' : w === 'kaew' ? q.k : q.m; };
  const curPose = (w: Who): string => {
    if (!cb) return 'neutral';
    const mine = w === 'kaew' ? cb.k : cb.m;
    if (w === who) return n >= 2 ? mine : prevPose(w);
    return n >= 3 ? mine : prevPose(w);
  };
  const tapNext = useCallback(() => { if (n >= 2 || (n >= 1 && reduced)) advance(); }, [n, advance, reduced]);
  const dimHole = board ? null : hole;
  const full = `M0 0H${vw}V${vh}H0Z${dimHole ? holePath(dimHole) : ''}`;
  const frame = hole;
  const bgOn = (board || cards || (!hole && gave)) && !ui?.page;   // a plain, dark or empty screen behind the birds: the app's own Bangkok night photo instead
  const dim = board ? 0.8 : cards ? 0.6 : ui?.dim != null ? ui.dim : id === 'hello' ? 0.55 : id === 'twins' || id === 'post' ? 0.9 : 0.8;
  const joinFall = id === 'join' && gave && !hs.r;
  const tapR = hs.id === id ? hs.tr : null;   // only the real buttons are open; everything else is blocked (the card's close button, the feed behind)
  const tapMode: 'next' | 'hole' | 'vote' = !ui ? 'next' : ui.tap === 'vote' && !tapR && gave ? 'next' : ui.tap;   // no vote card on this screen (it did not load): a tap anywhere moves on
  const blockTap = () => { if (n < 3) return; if (bi < nb - 1) advance(); else if (ui?.tap === 'vote') setNudge((x) => x + 1); };   // a tap beside the real buttons brings the next line (the vote's last line waits for the vote)
  const blockers = tapMode === 'hole' || tapMode === 'vote' ? (tapR ? (<>
    <i className="tr-dim" onClick={blockTap} style={{ left: 0, right: 0, top: 0, height: tapR.y }} />
    <i className="tr-dim" onClick={blockTap} style={{ left: 0, right: 0, top: tapR.y + tapR.h, bottom: 0 }} />
    <i className="tr-dim" onClick={blockTap} style={{ left: 0, width: tapR.x, top: tapR.y, height: tapR.h }} />
    <i className="tr-dim" onClick={blockTap} style={{ left: tapR.x + tapR.w, right: 0, top: tapR.y, height: tapR.h }} />
  </>) : <i className="tr-dim" onClick={blockTap} style={{ inset: 0 }} />) : null;
  const lead = cards && wall && n >= 1 ? Math.min(wall.lead, 10) : 0;
  const fan = lead ? fanLayout(lead, vw, 58, Math.min(lay.wordsTop - 12, Math.round(vh * 0.5))) : [];
  const wg = cards && wall && n >= 1 ? wallGeometry(wall, vw, vh) : null;
  const ws = u ? wordsOf(u.t) : [];
  const memeId: MemeId | undefined = u?.meme;
  const meme = memeId ? { id: memeId, cap: p.lang === 'th' ? MEME_CAP[memeId].th : MEME_CAP[memeId].en } : null;
  // the words rise above the speaker: centred on its beak, never closer than 18 px to an edge
  const beakX = who === 'kaew' ? lay.xk + K_R * 0.55 : lay.xm - M_L * 0.55;
  const wLeft = Math.max(MARGIN, Math.min(vw - MARGIN - lay.wordsW, Math.round(beakX - lay.wordsW / 2)));
  const wx0 = Math.max(6, lay.xk - K_L * 0.8), wx1 = Math.min(vw - 6, lay.xm + M_R * 0.7);

  return (
    <div className="tr-stage" id="tourStage" role="dialog" aria-label={t.label} lang={p.lang} data-beat={id} data-script={p.script} data-place={lay.place} data-n={n} data-who={who} data-ready={ready ? '1' : '0'} data-reduced={reduced ? '1' : '0'}>
      <div className={`tr-bg${bgOn ? ' on' : ''}`} style={{ backgroundImage: `linear-gradient(180deg, rgba(6,6,14,.62) 0%, rgba(6,6,14,.18) 34%, rgba(6,6,14,.5) 72%, rgba(6,6,14,.82) 100%), url('${base()}media/board/skyline.jpg')` }} aria-hidden="true" />
      <svg className="tr-svg" width={vw} height={vh} viewBox={`0 0 ${vw} ${vh}`} aria-hidden="true">
        <path d={full} fill="#06060e" fillOpacity={dim} fillRule="evenodd" />
        {frame ? <rect key={nudge} className={`tr-frame${nudge && !reduced ? ' nd' : ''}`} x={frame.x} y={frame.y} width={frame.w} height={frame.h} rx={Math.min(20, frame.h / 2)} fill="none" stroke="#FF6FB5" strokeWidth="2" /> : null}
      </svg>
      {tapMode === 'next' ? <button type="button" className="tr-tap" aria-label={t.next} onClick={tapNext} /> : blockers}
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
      {board && n >= 1 && !reduced ? <Fireworks /> : null}
      {board && n >= 1 ? (
        <div className="tr-board" id="tourBoard" style={{ top: rewardsRect.y + 12, width: Math.min(330, vw - 40) }} lang={p.lang}>
          <p className="tr-wk">{p.lang === 'th' ? WINNERS_WEEK.th : WINNERS_WEEK.en}</p>
          {WINNERS.map((w) => (
            <div className="tr-wr" key={w.rank} data-rank={w.rank}>
              <b className="tr-wn">{w.rank}</b>
              {w.photo ? <img src={asset(w.photo)} alt="" draggable={false} /> : <i className="tr-wi" aria-hidden="true">{(p.lang === 'th' ? w.th : w.en).slice(0, 1).toUpperCase()}</i>}
              <span className="tr-wm">{p.lang === 'th' ? w.th : w.en}</span>
              <b className="tr-wb">{fmt(w.baht)}</b>
            </div>
          ))}
        </div>
      ) : null}
      {board && n >= 1 ? <p className="tr-count" id="tourCount" aria-label={p.totalTx} style={{ top: rewardsRect.y + 12 + 22 + WINNERS.length * 46 + 6 }}>{fmt(counted)} <span>{t.every}</span></p> : null}
      {ready && ui?.page && !board ? <i className="tr-wfade" aria-hidden="true" style={{ top: Math.max(0, lay.wordsTop - 40), height: Math.min(vh, lay.wire + T_DN + 24) - Math.max(0, lay.wordsTop - 40) }} /> : null}
      {ready ? (
        <svg className="tr-wire" width={vw} height={vh} viewBox={`0 0 ${vw} ${vh}`} aria-hidden="true">
          <defs><linearGradient id="trWg" gradientUnits="userSpaceOnUse" x1={wx0} x2={wx1} y1="0" y2="0"><stop offset="0" stopColor="#0b0b16" stopOpacity="0" /><stop offset=".16" stopColor="#0b0b16" /><stop offset=".84" stopColor="#0b0b16" /><stop offset="1" stopColor="#0b0b16" stopOpacity="0" /></linearGradient>
            <linearGradient id="trWh" gradientUnits="userSpaceOnUse" x1={wx0} x2={wx1} y1="0" y2="0"><stop offset="0" stopColor="#e4e6ff" stopOpacity="0" /><stop offset=".2" stopColor="#e4e6ff" stopOpacity=".85" /><stop offset=".8" stopColor="#e4e6ff" stopOpacity=".85" /><stop offset="1" stopColor="#e4e6ff" stopOpacity="0" /></linearGradient></defs>
          <g fill="none" strokeLinecap="round">
            <path d={`M${wx0} ${lay.wire + 12} L${wx1} ${lay.wire + 12}`} stroke="url(#trWg)" strokeWidth="2.2" opacity=".7" />
            <path d={`M${wx0} ${lay.wire + 0.5} L${wx1} ${lay.wire + 0.5}`} stroke="url(#trWg)" strokeWidth="4.6" />
            <path d={`M${wx0} ${lay.wire - 1.4} L${wx1} ${lay.wire - 1.4}`} stroke="url(#trWh)" strokeWidth="1.4" />
          </g>
        </svg>
      ) : null}
      <button type="button" className="tr-skip" id="tourSkip" onClick={p.onSkip}>{t.skip}</button>
      {st ? (
        <div className="tr-meas" ref={measRef} aria-hidden="true" style={{ width: lay.wordsW }}>
          {p.utts.map((x, k) => <div key={k} className="tr-words tr-m">{wordsOf(x.t).map((w, i) => <span key={i} className="tr-ww">{w.s}{' '}</span>)}</div>)}
        </div>
      ) : null}
      {u ? (
        <div className={`tr-words${n >= 2 ? ' on' : ''}${out ? ' out' : ''}${reduced ? ' still' : ''}`} id="tourWords" data-who={who} data-beat={bi} data-place={lay.place} style={{ top: lay.wordsTop, left: wLeft, width: lay.wordsW, height: wh, justifyContent: lay.place === 'up' ? 'flex-end' : 'flex-start', visibility: ready ? 'visible' : 'hidden' }}>
          <div>{ws.map((w, i) => <span key={`${id}.${bi}.${i}`} className={`tr-ww${w.pink ? ' pk' : ''}`} style={{ animationDelay: reduced ? undefined : `${i * 70}ms` }}>{w.s}{' '}</span>)}</div>
        </div>
      ) : null}
      {meme && n >= 3 ? (() => {
        const mw = 132, mh = 74, tilt = ({ think: -5, phone: 5, taxi: -4, feet: -3, pigeon: 4 } as Partial<Record<MemeId, number>>)[meme.id] ?? (who === 'kaew' ? -3 : 3);
        const cx = Math.max(mw / 2 + 6, Math.min(vw - 6 - mw / 2, (lay.xk + lay.xm) / 2)), cy = lay.wire - 62;
        return (
          <div className={`tr-meme${out ? ' gone' : ''}${reduced ? ' still' : ''}`} id="tourMeme" data-meme={meme.id} key={`${id}.${bi}`} style={{ left: Math.round(cx - mw / 2), top: Math.round(cy - mh / 2), width: mw, ['--rot' as string]: `${tilt}deg` }}>
            <img src={asset(`memes/${meme.id}.webp`)} alt="" draggable={false} width={mw} height={mh} />
            {meme.cap ? <span className="tr-mc">{meme.cap}</span> : null}
          </div>
        );
      })() : null}
      {ready ? (
        <>
          <Bird who="kaew" x={lay.xk} wire={lay.wire} cur={curPose('kaew')} popped={n >= 1} reduced={reduced} bounce={bn.k} delay={who === 'kaew' ? 0 : 90} />
          <Bird who="mango" x={lay.xm} wire={lay.wire} cur={curPose('mango')} popped={n >= 1} reduced={reduced} bounce={bn.m} delay={who === 'mango' ? 0 : 90} />
        </>
      ) : null}
      {joinFall ? <button type="button" className="tr-next" id="tourNext" onClick={p.onJoinFallback}>{t.join}</button> : null}
      <p className="tr-sr" aria-live="polite">{u ? plain(u.t) : ''}</p>
    </div>
  );
}
