/**
 * Lucky card (8 Dec): the shirt on a hanger, two parrots, the dye reveal. Pure DOM + CSS transforms (no libraries).
 * Ported from the approved wardrobe5 prototype; changes from the founder's audit: no colour roulette (only the true colour is
 * poured from the collar, smooth gradient bloom), the tag shows the goal the moment it is tapped, no blotchy displacement filters.
 */
import { tx as tx8 } from './tx';
export const GOALS = ['money', 'love', 'work', 'luck', 'charm'] as const;
export type Goal = (typeof GOALS)[number];

const C: Record<string, [string, string, string]> = {
  red: ['#ff3b4e', 'Red', 'สีแดง'], grey: ['#9aa3b5', 'Grey', 'สีเทา'], black: ['#3b3b52', 'Black', 'สีดำ'], pink: ['#ff7eb6', 'Pink', 'สีชมพู'],
  orange: ['#ff8a1f', 'Orange', 'สีส้ม'], yellow: ['#ffd23f', 'Yellow', 'สีเหลือง'], blue: ['#2f6bff', 'Blue', 'สีน้ำเงิน'], brown: ['#b0703f', 'Brown', 'สีน้ำตาล'],
  white: ['#f2f2fa', 'White', 'สีขาว'], green: ['#2fc46b', 'Green', 'สีเขียว'], sky: ['#5cc8ff', 'Light blue', 'สีฟ้า'], purple: ['#9b5cff', 'Purple', 'สีม่วง'], beige: ['#e8d5b0', 'Beige', 'สีเบจ'],
};
// [work, money, luck, love, charm, avoid]  (Thai weekday colours, weekly pattern; index = getUTCDay of the Bangkok date)
const D: string[][] = [
  ['pink', 'black', 'purple', 'green', 'red', 'blue'],      // sun
  ['blue', 'orange', 'brown', 'pink', 'yellow', 'red'],     // mon
  ['red', 'grey', 'black', 'orange', 'pink', 'yellow'],     // tue
  ['beige', 'sky', 'blue', 'green', 'white', 'pink'],       // wed
  ['orange', 'beige', 'yellow', 'grey', 'sky', 'black'],    // thu
  ['blue', 'green', 'pink', 'white', 'brown', 'grey'],      // fri
  ['yellow', 'red', 'white', 'blue', 'black', 'green'],     // sat
];
const GI: Record<Goal, number> = { work: 0, money: 1, luck: 2, love: 3, charm: 4 };
export interface Pick { hex: string; en: string; th: string }
const pk = (k: string): Pick => ({ hex: C[k][0], en: C[k][1], th: C[k][2] });
export function wdIndex(day: string): number {
  const t = Date.parse(day + 'T12:00:00+07:00'); return Number.isFinite(t) ? new Date(t).getUTCDay() : 0;
}
export const goalColour = (day: string, g: Goal): Pick => pk(D[wdIndex(day)][GI[g]]);
export const avoidColour = (day: string): Pick => pk(D[wdIndex(day)][5]);

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const outC = (t: number) => 1 - Math.pow(1 - clamp(t), 3);

const NS = 'http://www.w3.org/2000/svg';
const E = (n: string, a: Record<string, string | number>, p?: Element) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, String(a[k])); if (p) p.appendChild(e); return e; };
const mix = (h: string, k: number) => { const n = parseInt(h.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = k < 0 ? 0 : 255, a = Math.abs(k);
  r = Math.round(r + (f - r) * a); g = Math.round(g + (f - g) * a); b = Math.round(b + (f - b) * a); return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join(''); };
let UID = 0;
const HEM = 210;
const body = (hem: number) => `M78 16 C62 22 44 30 28 42 C20 60 12 82 6 98 L42 114 C45 105 47 98 49 92 C47 130 46 ${hem - 40} 50 ${hem} C70 ${hem + 6} 130 ${hem + 6} 150 ${hem} C154 ${hem - 40} 153 130 151 92 C153 98 155 105 158 114 L194 98 C188 82 180 60 172 42 C156 30 138 22 122 16 C112 30 88 30 78 16Z`;
const SHIRT_D = body(HEM);
const VB = '-20 -60 260 296';   // local x -20..240, y -60..236 (hook above, soft wall shadow below)

function svgRoot(cls: string) {
  const s = E('svg', { viewBox: VB, class: cls, 'aria-hidden': 'true' }) as SVGSVGElement; const defs = E('defs', {}, s); return { s, defs };
}
function blur(defs: Element, id: string, sd: number) { const f = E('filter', { id, x: '-40%', y: '-40%', width: '180%', height: '180%' }, defs); E('feGaussianBlur', { stdDeviation: sd }, f); }

function drawShirt(g: Element, defs: Element, hx: string, shadow: boolean) {
  const id = 'lw' + ++UID; const D2 = SHIRT_D;
  blur(defs, id + 'b1', 1.2); blur(defs, id + 'b3', 3); blur(defs, id + 'b14', 14);
  const pt = E('pattern', { id: id + 'pq', width: 3.4, height: 3.4, patternUnits: 'userSpaceOnUse' }, defs);
  pt.innerHTML = '<circle cx="1.7" cy="1.7" r=".95" fill="#000" fill-opacity=".14"/><circle cx="1.7" cy="1.55" r=".45" fill="#fff" fill-opacity=".12"/>';
  const lg = E('linearGradient', { id: id + 'a', gradientUnits: 'userSpaceOnUse', x1: 20, y1: 20, x2: 170, y2: 230 }, defs);
  ([[0, mix(hx, .26)], [.35, mix(hx, .04)], [.7, mix(hx, -.14)], [1, mix(hx, -.38)]] as [number, string][]).forEach(([o, c]) => E('stop', { offset: o, 'stop-color': c }, lg));
  const sd = E('linearGradient', { id: id + 's', x1: 0, x2: 1, y1: 0, y2: 0 }, defs);
  ([[0, .5], [.12, .1], [.3, 0], [.62, 0], [.88, .16], [1, .58]] as [number, number][]).forEach(([o, a]) => E('stop', { offset: o, 'stop-color': '#000', 'stop-opacity': a }, sd));
  const hl = E('radialGradient', { id: id + 'h', cx: .22, cy: .16, r: .55 }, defs);
  E('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': .34 }, hl); E('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, hl);
  const hg = E('linearGradient', { id: id + 'hm', x1: 0, x2: 0, y1: 0, y2: 1 }, defs);
  E('stop', { offset: 0, 'stop-color': '#000', 'stop-opacity': 0 }, hg); E('stop', { offset: 1, 'stop-color': '#000', 'stop-opacity': .38 }, hg);
  const cp = E('clipPath', { id: id + 'c' }, defs); E('path', { d: D2 }, cp);
  if (shadow) E('path', { d: D2, fill: '#000', opacity: .55, filter: `url(#${id}b14)`, transform: 'translate(20 16)' }, g);
  E('path', { d: D2, fill: `url(#${id}a)` }, g);
  const c = E('g', { 'clip-path': `url(#${id}c)` }, g);
  const R = { x: 0, y: 0, width: 200, height: 240 };
  E('rect', { ...R, fill: `url(#${id}pq)` }, c); E('rect', { ...R, fill: `url(#${id}s)` }, c); E('rect', { ...R, fill: `url(#${id}h)` }, c);
  E('rect', { x: 0, y: 150, width: 200, height: 90, fill: `url(#${id}hm)` }, c);
  E('path', { d: 'M28 42 C20 60 12 82 6 98 L42 114 C45 105 47 98 49 92 L49 52Z', fill: '#000', opacity: .1 }, c);
  E('path', { d: 'M172 42 C180 60 188 82 194 98 L158 114 C155 105 153 98 151 92 L151 52Z', fill: '#000', opacity: .22 }, c);
  const fo = E('g', { filter: `url(#${id}b3)` }, c);
  ([['M34 46 C50 72 56 100 53 132', .2, 7], ['M166 46 C150 72 144 100 147 132', .26, 7], ['M72 128 C84 160 78 190 74 214', .14, 8], ['M130 122 C122 160 128 190 132 214', .17, 8], ['M56 74 C74 84 88 82 98 92', .15, 5], ['M146 76 C130 84 114 82 102 92', .13, 5], ['M20 56 C26 74 22 90 14 102', .2, 4], ['M180 56 C174 74 178 90 186 102', .26, 4], ['M44 98 C60 110 60 128 54 148', .18, 6], ['M156 98 C142 110 142 128 148 148', .2, 6]] as [string, number, number][])
    .forEach(([d, o, w]) => E('path', { d, stroke: '#000', 'stroke-opacity': o, 'stroke-width': w, fill: 'none', 'stroke-linecap': 'round' }, fo));
  const fl = E('g', { filter: `url(#${id}b3)` }, c);
  ([['M80 40 C74 90 74 150 80 208', .17, 6], ['M104 104 C116 138 114 176 108 212', .1, 7], ['M40 56 C40 72 34 86 30 98', .2, 4], ['M60 98 C64 140 62 176 66 208', .11, 5], ['M90 20 C70 28 50 38 36 50', .25, 3]] as [string, number, number][])
    .forEach(([d, o, w]) => E('path', { d, stroke: '#fff', 'stroke-opacity': o, 'stroke-width': w, fill: 'none', 'stroke-linecap': 'round' }, fl));
  const st = { stroke: '#fff', 'stroke-opacity': .3, 'stroke-width': .9, 'stroke-dasharray': '2.6 2', fill: 'none' };
  E('path', { d: `M52 ${HEM - 8} C80 ${HEM - 3} 120 ${HEM - 3} 148 ${HEM - 8}`, ...st }, g);
  E('path', { d: 'M9 94 L44 109', ...st }, g); E('path', { d: 'M191 94 L156 109', ...st }, g);
  const btn = (x: number, y: number) => { E('circle', { cx: x + .7, cy: y + 1, r: 3.6, fill: '#000', opacity: .3, filter: `url(#${id}b1)` }, g); E('circle', { cx: x, cy: y, r: 3.4, fill: '#efe9da' }, g); E('circle', { cx: x, cy: y, r: 2.4, fill: 'none', stroke: '#cfc6b0', 'stroke-width': .6 }, g); };
  const flap = (d: string, tone: number) => { E('path', { d, fill: '#000', opacity: .35, filter: `url(#${id}b3)`, transform: 'translate(1.5 3)' }, g); E('path', { d, fill: mix(hx, tone), stroke: mix(hx, -.3), 'stroke-opacity': .5, 'stroke-width': .8, 'stroke-linejoin': 'round' }, g); };
  E('path', { d: 'M78 16 C88 30 112 30 122 16 C114 8 86 8 78 16Z', fill: '#07070d', opacity: .82 }, g);
  E('path', { d: 'M94 30 L94 88 L106 88 L106 30Z', fill: mix(hx, -.08), stroke: mix(hx, -.3), 'stroke-opacity': .5, 'stroke-width': .8 }, g);
  btn(100, 48); btn(100, 68);
  flap('M78 14 L52 30 L72 52 L98 36 L92 22Z', .06); flap('M122 14 L148 30 L128 52 L102 36 L108 22Z', -.02);
  E('path', { d: 'M78 14 C90 24 110 24 122 14', stroke: mix(hx, -.2), 'stroke-width': 5, fill: 'none', 'stroke-linecap': 'round' }, g);
  E('path', { d: 'M6 98 L42 114 L36 124 L1 108Z', fill: mix(hx, -.2), opacity: .55, transform: 'translate(2.5 -3)' }, g);
  E('path', { d: 'M194 98 L158 114 L164 124 L199 108Z', fill: mix(hx, -.28), opacity: .6, transform: 'translate(-2.5 -3)' }, g);
}

function drawHanger(g: Element, defs: Element) {
  const id = 'lwh' + ++UID; const w = E('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  E('stop', { offset: 0, 'stop-color': '#c58c58' }, w); E('stop', { offset: .45, 'stop-color': '#8a5a34' }, w); E('stop', { offset: 1, 'stop-color': '#4a2e1a' }, w);
  E('path', { d: 'M100 -14 C80 -2 50 14 26 28 Q18 33 28 36 L172 36 Q182 33 174 28 C150 14 120 -2 100 -14Z', fill: `url(#${id})` }, g);
  E('path', { d: 'M32 29 C60 18 84 4 100 -8', stroke: '#f0c590', 'stroke-opacity': .55, 'stroke-width': 1.4, fill: 'none', 'stroke-linecap': 'round' }, g);
}
function drawHook(g: Element, defs: Element) {
  const id = 'lwm' + ++UID; const m = E('linearGradient', { id, x1: 0, x2: 1, y1: 0, y2: 0 }, defs);
  E('stop', { offset: 0, 'stop-color': '#6f5c30' }, m); E('stop', { offset: .45, 'stop-color': '#fff1b8' }, m); E('stop', { offset: 1, 'stop-color': '#7d6838' }, m);
  E('path', { d: 'M100 -4 L100 -20 C100 -28 112 -30 112 -40 C112 -50 94 -52 92 -41', fill: 'none', stroke: `url(#${id})`, 'stroke-width': 3.4, 'stroke-linecap': 'round' }, g);
}

/* ───────── parrots ───────── */
type Anim = 'fly_in' | 'fly_cycle' | 'land' | 'idle_turn' | 'idle_look';
const SHEET: Record<Anim, { n: number; w: number; h: number }> = {
  fly_in: { n: 18, w: 136, h: 136 }, fly_cycle: { n: 27, w: 136, h: 136 }, land: { n: 17, w: 136, h: 136 }, idle_turn: { n: 60, w: 80, h: 104 }, idle_look: { n: 60, w: 80, h: 104 },
};
/** sprite sheets that have finished loading: a bird (and its speech bubble) only shows once its strip is there */
const LOADED = new Set<string>();
const spriteUrl = (base: string, b: string, a: string) => `${base}luck/${b}_${a}.webp`;
export function preloadLuck(base: string, ms = 4000): Promise<void> {
  const urls: string[] = [];
  (['kaew', 'mango'] as const).forEach((b) => (Object.keys(SHEET) as Anim[]).forEach((a) => urls.push(spriteUrl(base, b, a))));
  const first = urls.filter((u) => /_(fly_in|idle_turn)\.webp$/.test(u));
  const load = (u: string) => new Promise<void>((res) => { if (LOADED.has(u)) { res(); return; } const im = new Image(); im.onerror = () => res(); im.src = u; const ok = () => { LOADED.add(u); res(); }; if (im.decode) im.decode().then(ok, () => res()); else im.onload = ok; });
  urls.filter((u) => !first.includes(u)).forEach((u) => { void load(u); });
  return Promise.race([Promise.all(first.map(load)).then(() => undefined), new Promise<void>((r) => setTimeout(r, ms))]);
}
const PERCH = { kaew: [154, 15], mango: [46, 15] } as const;
type Bird = 'kaew' | 'mango';
const SPEC = { kaew: { fromX: 1, t0: .45, tl: 1.25, flyFlip: true, idleFlip: false }, mango: { fromX: -1, t0: .8, tl: 1.6, flyFlip: false, idleFlip: true } };
const LAND_T = 34 / 30;

export interface Bubble { who: Bird; t0: number; t1: number; text: string }
export interface RevealInfo { goalLabel: string; colourName: string; hex: string; bubbles: { m1: string; k: string; m2: string } }
export interface StageOpts { reduced: boolean; th: boolean; base: string; skipIntro: boolean; onPhase: (p: 'done') => void; onTag: (x: number, y: number) => void }

export const T_DYE0 = .9, T_DD = 3.0, T_END = T_DYE0 + T_DD, T_SHRINK = T_END + .25, T_DONE = T_END + .35;

/** The stage: builds the layers, then animates with one rAF loop (paused off screen / hidden). */
export class LuckStage {
  private el: HTMLElement; private o: StageOpts; private W = 358;
  private wrap!: HTMLDivElement; private dye: HTMLDivElement | null = null; private rim!: HTMLDivElement; private spot!: HTMLDivElement;
  private sheen!: SVGElement; private sparks: SVGElement[] = []; private tagFlip!: SVGElement; private tagT: SVGTextElement[] = []; private tagBody!: SVGElement;
  private birds: Record<Bird, HTMLDivElement> = {} as never; private bubEls: HTMLDivElement[] = []; private bubs: Bubble[] = [];
  private raf = 0; private vis = true; private t0 = performance.now(); private tr: number | null = null; private resetAt: number | null = null;
  private kicks: [number, number][] = [[.15, 6]]; private info: RevealInfo | null = null; private doneSent = false; private ro?: ResizeObserver; private io?: IntersectionObserver;
  private lastDraw = 0; private onVis = () => this.kick();
  private pivot = { x: 120, y: 20 };
  constructor(el: HTMLElement, o: StageOpts) { this.el = el; this.o = o; this.build(); if (o.skipIntro) this.t0 -= 20 * 1000; this.kick(); }

  private now() { return (performance.now() - this.t0) / 1000; }
  private build() {
    const el = this.el; el.innerHTML = '';
    this.spot = (el.closest('.lw')?.querySelector('.lw-spot') as HTMLDivElement) || document.createElement('div');
    this.wrap = document.createElement('div'); this.wrap.className = 'lw-sh'; el.appendChild(this.wrap);
    const base = svgRoot('lw-l'); drawHanger(base.s, base.defs); drawShirt(base.s, base.defs, '#23232d', true); this.wrap.appendChild(base.s);
    this.rim = document.createElement('div'); this.rim.className = 'lw-l lw-rim'; const rs = svgRoot('lw-l'); E('path', { d: SHIRT_D, fill: '#000' }, rs.s); this.rim.appendChild(rs.s); this.wrap.appendChild(this.rim);
    // fx layer: sheen (clipped to the shirt), hook, tag, sparkles
    const fx = svgRoot('lw-l lw-fx');
    const cp = E('clipPath', { id: 'lwclip' }, fx.defs); E('path', { d: SHIRT_D }, cp);
    const g = E('linearGradient', { id: 'lwshn', x1: 0, x2: 1, y1: 0, y2: 0 }, fx.defs);
    ([[0, 0], [.5, .38], [1, 0]] as [number, number][]).forEach(([o, a]) => E('stop', { offset: o, 'stop-color': '#fff', 'stop-opacity': a }, g));
    const sg = E('g', { 'clip-path': 'url(#lwclip)' }, fx.s); this.sheen = E('rect', { x: -40, y: -30, width: 46, height: 320, fill: 'url(#lwshn)', opacity: 0 }, sg);
    drawHook(fx.s, fx.defs);
    const tg = E('g', {}, fx.s); const TX = 122, TY = 96;
    E('path', { d: `M100 14 Q${(100 + TX) / 2 - 6} ${(14 + TY) / 2 + 10} ${TX} ${TY}`, fill: 'none', stroke: '#e6d6a8', 'stroke-width': 1.3 }, tg);
    this.tagFlip = E('g', { transform: `translate(${TX} ${TY})` }, tg);
    const w = this.o.th ? 76 : 64, h = 40; this.tagBody = E('g', {}, this.tagFlip);
    E('path', { d: `M${-w / 2 + 8} 1 L${w / 2 - 8} 1 L${w / 2} 9 L${w / 2} ${h - 5} Q${w / 2} ${h} ${w / 2 - 5} ${h} L${-w / 2 + 5} ${h} Q${-w / 2} ${h} ${-w / 2} ${h - 5} L${-w / 2} 9Z`, fill: '#000', opacity: .4, transform: 'translate(2 4)' }, this.tagBody);
    E('path', { d: `M${-w / 2 + 8} 0 L${w / 2 - 8} 0 L${w / 2} 8 L${w / 2} ${h - 5} Q${w / 2} ${h} ${w / 2 - 5} ${h} L${-w / 2 + 5} ${h} Q${-w / 2} ${h} ${-w / 2} ${h - 5} L${-w / 2} 8Z`, fill: '#f3ead6' }, this.tagBody);
    E('circle', { cx: 0, cy: 5, r: 2.2, fill: '#0b0b14', opacity: .55 }, this.tagBody);
    const tx = (y: number, s: number, wt: number, op: number) => { const t = E('text', { x: 0, y, 'text-anchor': 'middle', fill: '#14122b', 'fill-opacity': op, 'font-family': "Inter,'Noto Sans Thai',sans-serif", 'font-size': s, 'font-weight': wt }, this.tagBody) as SVGTextElement; return t; };
    this.tagT = [tx(22, 13, 800, 1), tx(35, 11, 700, .75)];
    this.tagT[0].textContent = '?'; this.tagT[1].textContent = this.o.th ? 'เลือกเป้าหมาย' : tx8('Pick a goal');
    const star = (s: number) => `M0 ${-9 * s} C1 ${-2 * s} 2 ${-1 * s} ${9 * s} 0 C2 ${1 * s} 1 ${2 * s} 0 ${9 * s} C-1 ${2 * s} -2 ${1 * s} ${-9 * s} 0 C-2 ${-1 * s} -1 ${-2 * s} 0 ${-9 * s}Z`;
    [[44, 70, 1], [160, 64, .8], [120, 150, 1.1], [70, 170, .7], [148, 110, .9], [96, 60, .8]].forEach((p) => { const s = E('path', { d: star(p[2]), fill: '#fff6dc', opacity: 0 }, fx.s); (s as unknown as { _p: number[] })._p = p; this.sparks.push(s); });
    this.wrap.appendChild(fx.s);
    // birds
    (['kaew', 'mango'] as Bird[]).forEach((b) => { const d = document.createElement('div'); d.className = 'lw-bird'; d.style.display = 'none'; el.appendChild(d); this.birds[b] = d; });
    this.measure();
    this.ro = new ResizeObserver(() => { this.measure(); this.kick(); }); this.ro.observe(el);
    this.io = new IntersectionObserver((e) => { this.vis = !!e[0]?.isIntersecting; this.kick(); }); this.io.observe(el);
    document.addEventListener('visibilitychange', this.onVis);
  }
  private measure() { this.W = this.el.clientWidth || 358; }

  /** the shirt already in the lucky colour (restored goal, or reduced motion) */
  setDyed(info: RevealInfo, instant = true) {
    this.info = info; this.makeDye(info.hex); this.tr = instant ? -100 : this.now();
    this.tagT[0].textContent = info.goalLabel; this.tagT[1].textContent = info.colourName; this.resetAt = null; this.doneSent = true; this.bubs = []; this.kick();
  }
  private warmed = new Map<string, HTMLDivElement>();
  private buildDye(hex: string) { const d = document.createElement('div'); d.className = 'lw-l lw-dye'; const s = svgRoot('lw-l'); drawShirt(s.s, s.defs, hex, false); d.appendChild(s.s); return d; }
  private makeDye(hex: string) {
    this.dye?.remove();
    const w = this.warmed.get(hex); this.warmed.delete(hex);
    this.warmed.forEach((x) => x.remove()); this.warmed.clear();   // removing a layer is cheap; painting a new one at the tap is not
    const d = w || this.buildDye(hex); d.style.opacity = ''; d.style.willChange = '';
    if (!w) this.wrap.insertBefore(d, this.rim);
    this.dye = d;
  }
  /** 8 Dec QA (first pour at ~10 fps): the colour layers are built, painted once (at 0.4% opacity) and promoted while the chips are still waiting,
   *  so the tap only reveals a layer that is already rasterised. Resolves after two frames. */
  warm(hexes: string[]): Promise<void> {
    return new Promise((res) => {
      if (this.o.skipIntro || this.o.reduced) { res(); return; }
      let i = 0;
      const step = () => {
        if (i < hexes.length) { const hx = hexes[i++]; if (!this.warmed.has(hx) && !this.dye) { const d = this.buildDye(hx); d.style.opacity = '.004'; d.style.willChange = 'opacity'; this.wrap.insertBefore(d, this.rim); this.warmed.set(hx, d); } setTimeout(step, 30); return; }
        requestAnimationFrame(() => requestAnimationFrame(() => res()));
      };
      step();
    });
  }
  reveal(info: RevealInfo) {
    this.info = info; this.makeDye(info.hex); this.tr = this.now(); this.resetAt = null; this.doneSent = false;
    const dy = this.dye;
    if (dy && !this.o.reduced) {
      dy.style.willChange = 'clip-path, opacity'; dy.style.clipPath = 'inset(0 0 100% 0)';
      try {
        const an = dy.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 -2% 0)' }], { duration: T_DD * 1000, delay: T_DYE0 * 1000, fill: 'both', easing: 'cubic-bezier(.45,.05,.4,1)' });
        an.onfinish = () => { dy.style.willChange = ''; dy.style.clipPath = 'none'; };
      } catch { dy.style.clipPath = 'none'; dy.style.willChange = ''; }
    }
    const tr = this.tr; this.kicks.push([tr + .05, 3], [tr + T_END + .4, 5]);
    this.tagT[0].textContent = info.goalLabel; this.tagT[1].textContent = '';   // the goal shows at once; the colour name lands with the dye
    this.bubs = [{ who: 'mango', t0: tr + 1.5, t1: tr + 3.2, text: info.bubbles.m1 }, { who: 'kaew', t0: tr + T_END + .5, t1: tr + T_END + 2.6, text: info.bubbles.k }, { who: 'mango', t0: tr + T_END + 2.7, t1: tr + T_END + 4.8, text: info.bubbles.m2 }];
    this.mkBubs(); this.kick();
  }
  private mkBubs() { this.bubEls.forEach((b) => b.remove()); this.bubEls = this.bubs.map((b) => { const d = document.createElement('div'); d.className = 'lw-bub'; d.innerHTML = '<span></span><i></i>'; (d.firstChild as HTMLElement).textContent = b.text; this.el.appendChild(d); return d; }); }
  reset() {
    this.resetAt = this.now(); this.bubs = []; this.mkBubs(); this.doneSent = false; this.tagT[0].textContent = '?'; this.tagT[1].textContent = this.o.th ? 'เลือกเป้าหมาย' : tx8('Pick a goal'); this.kick();
  }
  destroy() { this.warmed.clear(); cancelAnimationFrame(this.raf); this.ro?.disconnect(); this.io?.disconnect(); document.removeEventListener('visibilitychange', this.onVis); }

  private kick() { if (!this.raf && this.vis && !document.hidden) this.raf = requestAnimationFrame(this.loop); }
  private loop = () => {
    this.raf = 0; if (!this.vis || document.hidden) return;
    const t = this.now(); const busy = this.busy(t);
    if (busy || t - this.lastDraw >= 1 / 15) { this.lastDraw = t; this.draw(t); }
    if (busy || !this.o.reduced) this.raf = requestAnimationFrame(this.loop);
  };
  private busy(t: number) { const intro = t < 2.9 && !this.o.reduced; const rev = this.tr != null && t - this.tr < T_END + 6 && !this.o.reduced; const rs = this.resetAt != null && t - this.resetAt < .8; const rd = this.o.reduced && this.tr != null && !this.doneSent; return intro || rev || rs || rd; }

  private geom(t: number, rt: number) {
    const red = this.o.reduced; const ph = this.resetAt != null ? 1 - sm((t - this.resetAt) / .5) : (this.tr != null ? (red ? sm(rt / .3) : sm((rt - T_SHRINK) / .65)) : 0);
    const vh = typeof innerHeight === 'number' ? innerHeight : 800; const S1 = vh < 700 ? .66 : vh < 780 ? .76 : .86, S2 = vh < 700 ? .5 : .62, P1 = vh < 700 ? 70 : 84, P2 = P1; const lift = red ? 0 : 10 * sm(rt / .4) * (1 - sm((rt - T_DYE0) / .6));
    const drop = red ? 0 : (1 - outC((t - .1) / .7)) * 70;
    let th = 0; this.kicks.forEach(([t0, A]) => { const u = t - t0; if (u > 0) th += A * Math.exp(-.62 * u) * Math.sin(4.6 * u); });
    th += .35 * Math.sin(t * 1.3) * clamp((t - 1) / 1); if (red) th = 0;
    const pz = rt - .5; if (!red && this.tr != null && pz > 0 && pz < .4) th += 1.1 * Math.sin(t * 72) * Math.sin(Math.PI * pz / .4);
    return { ph, s: lerp(S1, S2, ph), px: this.W / 2, py: lerp(P1, P2, ph) - drop - (this.tr != null && this.resetAt == null ? lift : 0), th };
  }
  private anchor(lx: number, ly: number, g: { s: number; px: number; py: number; th: number }) {
    const c = Math.cos(g.th * Math.PI / 180), sn = Math.sin(g.th * Math.PI / 180), dx = (lx - 100) * g.s, dy = (ly + 40) * g.s; return { x: g.px + dx * c - dy * sn, y: g.py + dx * sn + dy * c };
  }

  private draw(t: number) {
    const red = this.o.reduced; const rt = this.tr == null ? -1 : t - this.tr; const g = this.geom(t, rt);
    // shirt
    this.wrap.style.transform = `translate(${g.px - this.pivot.x}px,${g.py - this.pivot.y}px) rotate(${g.th}deg) scale(${g.s})`;
    this.wrap.style.opacity = String(clamp((t - .05) / .35));
    this.el.style.height = `${Math.round(g.py + 262 * g.s + 4)}px`;
    // dye bloom (smooth gradient mask poured from the collar)
    let p = 0; let fade = 1;
    if (this.resetAt != null) { p = 1; fade = 1 - sm((t - this.resetAt) / .4); if (fade <= 0 && this.dye) { this.dye.remove(); this.dye = null; this.tr = null; this.resetAt = null; this.kicks = []; } }
    else if (this.tr != null) p = red ? 1 : clamp((rt - T_DYE0) / T_DD);
    void p;
    if (this.dye) {
      // 8 Dec QA (pour at 12 fps): the pour is a clip-path reveal run by the browser (Web Animations), not a mask repainted every frame
      this.dye.style.opacity = String(red ? (this.tr != null ? 1 : 0) : fade);
      this.rim.style.opacity = '0';
    }
    // spotlight
    const sp = red || this.tr == null ? 0 : sm(rt / .5) * (1 - sm((rt - (T_END + .2)) / .7)); this.spot.style.opacity = String(sp * (this.resetAt != null ? fade : 1));
    // sheen + sparkles at the end of the pour
    const sv = red || this.tr == null ? -1 : clamp((rt - (T_END - .2)) / .55);
    if (sv > 0 && sv < 1) { this.sheen.setAttribute('transform', `translate(${-20 + sv * 260} 0) rotate(18 100 100)`); this.sheen.setAttribute('opacity', String(Math.sin(Math.PI * sv) * .9)); } else this.sheen.setAttribute('opacity', '0');
    this.sparks.forEach((s, i) => { const pp = (s as unknown as { _p: number[] })._p; const u = (rt - (T_END - .1 + i * .06)) / .6; const on = !red && this.tr != null && u > 0 && u < 1; const sc = on ? Math.sin(Math.PI * u) : 0;
      s.setAttribute('opacity', on ? String(.85 * sc) : '0'); s.setAttribute('transform', `translate(${pp[0]} ${pp[1]}) scale(${.4 + sc * .9}) rotate(${u * 40})`); });
    // tag: flips to the goal right at the tap; the colour name fades in with the dye
    const f = this.tr == null ? 0 : red ? 1 : sm(rt / .45);
    let face = f < .5 ? 0 : 1; const sx = Math.max(.04, Math.abs(Math.cos(Math.PI * f)));
    if (this.tr != null && this.info && this.resetAt == null) { this.tagT[0].textContent = face ? this.info.goalLabel : (this.resetAt != null ? '?' : this.tagT[0].textContent); }
    if (this.tr != null && this.info && this.resetAt == null) this.tagT[1].textContent = rt > T_END - .1 || red ? this.info.colourName : '';
    this.tagFlip.setAttribute('transform', `translate(122 ${96 - (red ? 0 : 3 * sm(rt / .4) * (1 - sm((rt - T_DYE0) / .5)))}) rotate(${-g.th * .5 + Math.sin(t * 3.1) * 1.2}) scale(${sx * (1 + .5 * g.ph)} ${1 + .5 * g.ph})`);
    // birds
    (['kaew', 'mango'] as Bird[]).forEach((b) => this.drawBird(b, t, rt, g));
    // bubbles
    this.bubs.forEach((b, i) => { const e = this.bubEls[i]; if (!e) return; const a = clamp((t - b.t0) / .2) * (1 - clamp((t - (b.t1 - .25)) / .25)); e.style.opacity = String(a); if (a <= 0) return;
      const o = this.birdState(b.who, t, rt, g); if (!o) return; if (!LOADED.has(spriteUrl(this.o.base, b.who, o.anim))) { e.style.opacity = '0'; return; } const w = e.offsetWidth, h = e.offsetHeight; const hx = o.x + (o.flip ? -9 : 9), hy = o.y - 58;
      let L = hx - w / 2; L = Math.max(10, Math.min(this.W - 10 - w, L)); // 8 Dec: never over the card title (the stage can overlap the head area): keep >= 16px below the head block
      let minTop = 16; const hd = this.el.parentElement?.parentElement?.querySelector('.lw-head') as HTMLElement | null;
      if (hd) { const c = hd.getBoundingClientRect().bottom - this.el.getBoundingClientRect().top + 16; if (c > minTop) minTop = c; }
      const top = Math.max(minTop, hy - h - 8 + (1 - a) * 6);
      e.style.left = `${L}px`; e.style.top = `${top}px`; (e.lastChild as HTMLElement).style.left = `${hx - L - 5.5}px`; });
    // end of reveal: hand over to the result layout
    if (!this.doneSent && this.tr != null && this.resetAt == null && rt >= (this.o.reduced ? .35 : T_DONE)) { this.doneSent = true; this.o.onPhase('done'); }
    if (this.tr != null && this.resetAt == null) { const a = this.anchor(252, 60, g); this.o.onTag(a.x, a.y); }
  }

  private birdState(b: Bird, t: number, rt: number, g: { s: number; px: number; py: number; th: number }) {
    const sp = SPEC[b]; const red = this.o.reduced; let pf: readonly number[] = PERCH[b]; let hopA = 0; let peer = false;
    const ti0 = t; // intro clock
    const revActive = this.tr != null && this.resetAt == null;
    if (!red && revActive) { const w = sm(rt / .5) * (1 - sm((rt - T_END) / .45)); if (b === 'kaew') { pf = [lerp(PERCH.kaew[0], 122, w), lerp(PERCH.kaew[1], -2, w)]; const ua = rt / .5, uc = (rt - T_END) / .45; if (ua > 0 && ua < 1) hopA = 24 * Math.sin(Math.PI * ua); if (uc > 0 && uc < 1) hopA = 20 * Math.sin(Math.PI * uc); }
      peer = rt > .3 && rt < T_END + .1; }
    const P = this.anchor(pf[0], pf[1], g);
    const from = { x: sp.fromX > 0 ? this.W + 50 : -50, y: 150 }; const flyDur = sp.tl - sp.t0;
    const ap = { x: P.x + (b === 'kaew' ? 46 : -46), y: P.y - 74 };
    const o = { anim: 'idle_turn' as Anim, frame: 0, x: 0, y: 0, flip: sp.flyFlip, w: 68, h: 68, ox: 34, oy: 34, pop: 1 };
    if (red) { o.anim = 'idle_turn'; o.frame = 0; o.flip = sp.idleFlip; o.w = 40; o.h = 52; o.ox = 20; o.oy = 50; o.x = P.x; o.y = P.y; return o; }
    if (ti0 < sp.t0) return null;
    if (ti0 < sp.tl) { const u = (ti0 - sp.t0) / flyDur, e = outC(u); const fi = Math.floor((ti0 - sp.t0) * 30);
      if (fi < 18) { o.anim = 'fly_in'; o.frame = fi; } else { o.anim = 'fly_cycle'; const k = Math.floor((fi - 18) / 2) % 54; o.frame = k < 27 ? k : 53 - k; }
      o.x = lerp(from.x, ap.x, e); o.y = lerp(from.y, ap.y, sm(u)) + Math.sin(u * Math.PI * 2) * 16 * (1 - u); return o; }
    if (ti0 < sp.tl + LAND_T) { const u = (ti0 - sp.tl) / LAND_T, e = sm(u); o.anim = 'land'; o.frame = Math.min(16, Math.floor(u * 17)); o.x = lerp(ap.x, P.x, e); o.y = lerp(ap.y, P.y - 30, e); return o; }
    const ti = ti0 - (sp.tl + LAND_T); const cyc = Math.floor(ti / 4) % 2;
    o.anim = cyc ? 'idle_look' : 'idle_turn'; o.frame = Math.floor(ti * 15) % 60; o.flip = sp.idleFlip; o.w = 40; o.h = 52; o.ox = 20; o.oy = 50; o.x = P.x; o.y = P.y - hopA; o.pop = clamp(ti / .15);
    if (peer) { o.flip = !sp.idleFlip; o.x += b === 'kaew' ? -4 : 4; }
    return o;
  }
  private drawBird(b: Bird, t: number, rt: number, g: { s: number; px: number; py: number; th: number }) {
    const d = this.birds[b]; const o = this.birdState(b, t, rt, g); if (!o) { d.style.display = 'none'; return; }
    const S = SHEET[o.anim]; if (!LOADED.has(spriteUrl(this.o.base, b, o.anim))) { d.style.display = 'none'; return; } d.style.display = 'block';
    d.style.width = `${o.w}px`; d.style.height = `${o.h}px`; d.style.backgroundImage = `url(${spriteUrl(this.o.base, b, o.anim)})`;
    d.style.backgroundSize = `${o.w * S.n}px ${o.h}px`; d.style.backgroundPosition = `${-o.frame * o.w}px 0`;
    d.style.transformOrigin = `${o.ox}px ${o.oy}px`; d.style.transform = `translate(${o.x - o.ox}px,${o.y - o.oy}px) scaleX(${o.flip ? -1 : 1})`; d.style.opacity = String(.55 + .45 * o.pop);
  }
}
