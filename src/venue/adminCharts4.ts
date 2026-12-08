/**
 * Hand-built SVG / HTML charts for the admin Home, Visitors and Members (8 Dec 2026). No chart library.
 * Touch: press and drag along a chart to read values (a tooltip follows the finger); tap a point or bar, then "See this day" (or tap it again) for its detail.
 * Colours: blue #6f8cff, pink #ff6be1 and neutral greys only. Motion is quick (about 0.4 s) and switched off for "reduce motion".
 */
import { el } from './shared';
import { type Range, axisTicks, bucketLabel, dayShort, bucketDay } from './adminRange';
import { type Pt, type FunnelStep, niceAxis, compact, fmt, change, changeShort, vsLine } from './adminSeries';

export const PINK = '#ff6be1'; export const BLUE = '#6f8cff'; export const GREY = '#8a889a';
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag: string, attrs: Record<string, string | number> = {}): SVGElement => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
};
export const reducedMotion = (): boolean => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

const W = 334; const H = 196; const L = 34; const R = 8; const T = 10; const B = 26;
const PW = W - L - R; const PH = H - T - B;

/** short label on the bottom axis: hours "6am", up to a week "Mon 2", longer "8 Dec" */
function axisLabel(r: Pick<Range, 'from' | 'to'>, i: number, n: number): string {
  if (r.from === r.to) return bucketLabel(r, i);
  const d = bucketDay(r, i);
  if (n <= 7) return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(`${d}T00:00:00Z`).getUTCDay()]} ${Number(d.slice(8))}`;
  return dayShort(d);
}
const ticksFor = (r: Pick<Range, 'from' | 'to'>, n: number): number[] => (r.from === r.to ? [0, 6, 12, 18].filter((x) => x < n) : n <= 5 ? axisTicks(n, 5) : n <= 7 ? axisTicks(n, 4) : axisTicks(n, 5));

interface Scrub { n: number; xOf: (i: number) => number; onSelect: (i: number | null) => void; onTap: (i: number) => void; current: () => number | null }
/** press-and-drag reading: pointer down selects the nearest bucket, moving follows it, a tap on the already-selected bucket opens it */
function scrub(hit: SVGElement, s: Scrub) {
  const idxAt = (ev: PointerEvent): number => {
    const box = (hit as unknown as SVGGraphicsElement).getBoundingClientRect();
    const x = ((ev.clientX - box.left) / Math.max(1, box.width)) * W;
    let best = 0; let bd = Infinity;
    for (let i = 0; i < s.n; i++) { const d = Math.abs(s.xOf(i) - x); if (d < bd) { bd = d; best = i; } }
    return best;
  };
  let down = false; let moved = false; let sx = 0; let before: number | null = null;
  hit.addEventListener('pointerdown', (ev) => {
    down = true; moved = false; sx = (ev as PointerEvent).clientX; before = s.current();
    try { hit.setPointerCapture((ev as PointerEvent).pointerId); } catch { /* old browsers */ }
    s.onSelect(idxAt(ev as PointerEvent));
  });
  hit.addEventListener('pointermove', (ev) => {
    if (!down) return;
    if (Math.abs((ev as PointerEvent).clientX - sx) > 6) moved = true;
    s.onSelect(idxAt(ev as PointerEvent));
  });
  const up = (ev: Event) => {
    if (!down) return; down = false;
    const i = s.current();
    if (!moved && i !== null && before === i && ev.type === 'pointerup') s.onTap(i);
  };
  hit.addEventListener('pointerup', up); hit.addEventListener('pointercancel', up);
  hit.setAttribute('tabindex', '0');
  hit.addEventListener('keydown', (ev) => {
    const k = (ev as KeyboardEvent).key; const c = s.current();
    if (k === 'ArrowRight' || k === 'ArrowLeft') { ev.preventDefault(); const d = k === 'ArrowRight' ? 1 : -1; s.onSelect(Math.max(0, Math.min(s.n - 1, (c ?? (d > 0 ? -1 : s.n)) + d))); }
    else if (k === 'Enter' && c !== null) s.onTap(c);
    else if (k === 'Escape') s.onSelect(null);
  });
}

interface TipOpts { title: string; value: string; valueColor: string; lines: string[]; go?: { label: string; fn: () => void } }
function makeTip(host: HTMLElement) {
  const tip = el('div', { class: 'k4-tip', role: 'status', 'aria-live': 'polite' }); tip.hidden = true; host.append(tip);
  return {
    show(x: number, o: TipOpts, yFrac = 1) {
      tip.hidden = false;
      const kids: (Node | string)[] = [el('small', {}, o.title), el('b', { style: `color:${o.valueColor}` }, o.value), ...o.lines.map((t) => el('span', {}, t))];
      if (o.go) { const g = el('button', { type: 'button', class: 'k4-tipgo' }, o.go.label); g.onclick = (e) => { e.stopPropagation(); o.go!.fn(); }; g.addEventListener('pointerdown', (e) => e.stopPropagation()); kids.push(g); }
      tip.replaceChildren(...kids);
      const wrapW = host.clientWidth || W; const w = tip.offsetWidth || 170;
      const px = (x / W) * wrapW;
      tip.style.left = `${Math.max(2, Math.min(wrapW - w - 2, px - w / 2))}px`;
      /* keep the note off the line: a high point gets the note low, a low point gets it high */
      if (yFrac < 0.5) { tip.style.top = 'auto'; tip.style.bottom = '30px'; } else { tip.style.top = '0'; tip.style.bottom = 'auto'; }
    },
    hide() { tip.hidden = true; },
  };
}

function yAxis(g: SVGElement, ticks: number[], top: number) {
  for (const t of ticks) {
    const y = T + PH - (t / top) * PH;
    g.append(svgEl('line', { x1: L, x2: W - R, y1: y, y2: y, stroke: 'rgba(247,243,238,.09)', 'stroke-width': 1 }));
    const tx = svgEl('text', { x: L - 6, y: y + 4, 'text-anchor': 'end', class: 'k4-ax' }); tx.textContent = compact(t); g.append(tx);
  }
}
function xAxis(g: SVGElement, r: Pick<Range, 'from' | 'to'>, n: number, xOf: (i: number) => number) {
  const ticks = ticksFor(r, n);
  ticks.forEach((i, k) => {
    const first = k === 0; const last = k === ticks.length - 1 && ticks.length > 1;
    const tx = svgEl('text', { x: xOf(i), y: H - 7, 'text-anchor': first && xOf(i) - 14 < L ? 'start' : last && xOf(i) + 22 > W ? 'end' : 'middle', class: 'k4-ax' });
    tx.textContent = axisLabel(r, i, n); g.append(tx);
  });
}

export interface LineOpts {
  pts: Pt[]; range: Pick<Range, 'from' | 'to'>; color: string; unitWord: string; vsWord: string; zero: string; metricShort: string;
  onOpen: (i: number) => void; openLabel: string;
}
/** the main trend line: this period solid, the period before faint; drag to read, tap twice (or "See this day") to open */
export function lineChart(o: LineOpts): HTMLElement {
  const n = o.pts.length;
  const host = el('div', { class: 'k4-chart', role: 'group', 'aria-label': `${o.metricShort} over time` });
  const empty = o.pts.every((p) => (p.cur ?? 0) === 0 && p.prev === 0);
  if (empty) { host.append(el('div', { class: 'k4-zero' }, el('b', {}, o.zero), el('span', {}, 'Try another date range above.'))); return host; }
  const max = Math.max(1, ...o.pts.map((p) => Math.max(p.cur ?? 0, p.prev)));
  const { top, ticks } = niceAxis(max);
  const xOf = (i: number) => (n === 1 ? L + PW / 2 : L + (i / (n - 1)) * PW);
  const yOf = (v: number) => T + PH - (Math.min(v, top) / top) * PH;
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'k4-svg', preserveAspectRatio: 'xMidYMid meet' });
  const grid = svgEl('g'); yAxis(grid, ticks, top); xAxis(grid, o.range, n, xOf); svg.append(grid);
  const defs = svgEl('defs'); const gid = `lg${Math.random().toString(36).slice(2, 7)}`;
  const lg = svgEl('linearGradient', { id: gid, x1: 0, x2: 0, y1: 0, y2: 1 });
  lg.append(svgEl('stop', { offset: '0', 'stop-color': o.color, 'stop-opacity': '0.32' }), svgEl('stop', { offset: '1', 'stop-color': o.color, 'stop-opacity': '0' })); defs.append(lg); svg.append(defs);
  const curPts = o.pts.filter((p) => p.cur !== null).map((p) => [xOf(p.i), yOf(p.cur as number)] as const);
  const prevPts = o.pts.map((p) => [xOf(p.i), yOf(p.prev)] as const);
  const poly = (pp: readonly (readonly [number, number])[]) => pp.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const hasPrev = o.pts.some((p) => p.prev > 0);
  if (!hasPrev) { /* nothing earlier to compare with: no faint line */ } else if (n > 1) svg.append(svgEl('polyline', { points: poly(prevPts), fill: 'none', stroke: o.color, 'stroke-opacity': 0.38, 'stroke-width': 1.6, 'stroke-linejoin': 'round', 'stroke-dasharray': '3 4', class: 'k4-prev' }));
  else svg.append(svgEl('circle', { cx: prevPts[0][0], cy: prevPts[0][1], r: 4, fill: 'none', stroke: o.color, 'stroke-opacity': 0.5, 'stroke-width': 1.5 }));
  let line: SVGElement | null = null; let area: SVGElement | null = null;
  if (curPts.length > 1) {
    const base = T + PH; const first = curPts[0]; const last = curPts[curPts.length - 1];
    area = svgEl('polygon', { points: `${first[0]},${base} ${poly(curPts)} ${last[0]},${base}`, fill: `url(#${gid})`, class: 'k4-area' });
    line = svgEl('polyline', { points: poly(curPts), fill: 'none', stroke: o.color, 'stroke-width': 2.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', class: 'k4-line' });
    svg.append(area, line);
  }
  const guide = svgEl('line', { y1: T, y2: T + PH, stroke: 'rgba(247,243,238,.35)', 'stroke-width': 1, visibility: 'hidden' });
  const dot = svgEl('circle', { r: 5.5, fill: o.color, stroke: '#121119', 'stroke-width': 2.5, visibility: 'hidden' });
  const pdot = svgEl('circle', { r: 3.5, fill: '#121119', stroke: o.color, 'stroke-opacity': 0.6, 'stroke-width': 1.6, visibility: 'hidden' });
  const lastDot = curPts.length ? svgEl('circle', { cx: curPts[curPts.length - 1][0], cy: curPts[curPts.length - 1][1], r: 3.4, fill: o.color }) : null;
  if (lastDot) svg.append(lastDot);
  svg.append(guide, pdot, dot);
  const hit = svgEl('rect', { x: L - 6, y: 0, width: PW + R + 12, height: H, fill: 'transparent', class: 'k4-hit', role: 'img', 'aria-label': 'Touch and drag to read each point; use the arrow keys too' });
  svg.append(hit); host.append(svg);
  const tip = makeTip(host); let sel: number | null = null;
  const select = (i: number | null) => {
    sel = i;
    if (i === null) { guide.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); pdot.setAttribute('visibility', 'hidden'); tip.hide(); return; }
    const p = o.pts[i]; const x = xOf(i);
    guide.setAttribute('x1', String(x)); guide.setAttribute('x2', String(x)); guide.setAttribute('visibility', 'visible');
    pdot.setAttribute('cx', String(x)); pdot.setAttribute('cy', String(yOf(p.prev))); pdot.setAttribute('visibility', n > 1 && hasPrev ? 'visible' : 'hidden');
    if (p.cur !== null) { dot.setAttribute('cx', String(x)); dot.setAttribute('cy', String(yOf(p.cur))); dot.setAttribute('visibility', 'visible'); } else dot.setAttribute('visibility', 'hidden');
    const c = p.cur ?? 0;
    tip.show(x, {
      title: p.label, valueColor: o.color,
      value: p.cur === null ? 'Not started yet' : `${fmt(c)} ${o.unitWord}`,
      lines: p.cur === null ? [] : [vsLine(p)],
      go: p.cur === null ? undefined : { label: o.openLabel, fn: () => o.onOpen(i) },
    }, p.cur === null ? 1 : yOf(p.cur) / H);
  };
  scrub(hit, { n, xOf, onSelect: select, onTap: (i) => o.onOpen(i), current: () => sel });
  if (!reducedMotion() && line && area) {
    const len = Math.ceil(curPts.reduce((a, p, k) => (k ? a + Math.hypot(p[0] - curPts[k - 1][0], p[1] - curPts[k - 1][1]) : 0), 0)) + 4;
    line.style.strokeDasharray = String(len); line.style.strokeDashoffset = String(len); line.style.transition = 'stroke-dashoffset .45s ease-out';
    area.style.opacity = '0'; area.style.transition = 'opacity .4s ease-out .1s';
    requestAnimationFrame(() => requestAnimationFrame(() => { line!.style.strokeDashoffset = '0'; area!.style.opacity = '1'; }));
  }
  return host;
}

export interface StackOpts {
  n: number; stacks: number[][]; colors: string[]; names: string[]; range: Pick<Range, 'from' | 'to'>; selected: number | null;
  unitWord: string; zero: string; onPick: (i: number | null) => void; titleOf: (i: number) => string; hint?: string;
}
/** bars per day (or hour), split into coloured parts; touch a bar (or drag along them) to read it, release to pick it */
export function stackChart(o: StackOpts): HTMLElement {
  const host = el('div', { class: 'k4-chart', role: 'group', 'aria-label': 'bars per day' });
  const totals = o.stacks.map((s) => s.reduce((a, b) => a + b, 0));
  if (totals.every((t) => t === 0)) { host.append(el('div', { class: 'k4-zero' }, el('b', {}, o.zero), el('span', {}, 'Try another date range above.'))); return host; }
  const max = Math.max(1, ...totals); const { top, ticks } = niceAxis(max);
  const slot = PW / o.n; const bw = Math.max(2, Math.min(26, slot * 0.7));
  const xOf = (i: number) => L + slot * i + slot / 2;
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'k4-svg' });
  const grid = svgEl('g'); yAxis(grid, ticks, top); xAxis(grid, o.range, o.n, xOf); svg.append(grid);
  const rects: SVGElement[][] = [];
  const motion = !reducedMotion();
  o.stacks.forEach((parts, i) => {
    let y = T + PH; const col: SVGElement[] = [];
    parts.forEach((v, k) => {
      if (v <= 0) { col.push(svgEl('rect', { width: 0, height: 0 })); return; }
      const h = Math.max(1.5, (v / top) * PH); y -= h;
      const r = svgEl('rect', { x: xOf(i) - bw / 2, y, width: bw, height: h, rx: Math.min(2, bw / 2), fill: o.colors[k], class: 'k4-bar' });
      if (motion) { (r as SVGElement).style.transformOrigin = `0 ${T + PH}px`; (r as SVGElement).style.animation = `k4grow .42s ease-out ${Math.min(i * 6, 240)}ms both`; }
      svg.append(r); col.push(r);
    });
    rects.push(col);
  });
  const guide = svgEl('line', { y1: T, y2: T + PH, stroke: 'rgba(247,243,238,.3)', 'stroke-width': 1, visibility: 'hidden' });
  svg.append(guide);
  const hit = svgEl('rect', { x: L - 4, y: 0, width: PW + R + 8, height: H, fill: 'transparent', class: 'k4-hit', role: 'img', 'aria-label': 'Touch a bar to see that day' });
  svg.append(hit); host.append(svg);
  const tip = makeTip(host); let sel: number | null = o.selected;
  const paint = (i: number | null, tipToo: boolean) => {
    rects.forEach((col, k) => col.forEach((r) => (r as SVGElement).style.opacity = i === null || i === k ? '1' : '.4'));
    if (i === null) { guide.setAttribute('visibility', 'hidden'); tip.hide(); return; }
    guide.setAttribute('x1', String(xOf(i))); guide.setAttribute('x2', String(xOf(i))); guide.setAttribute('visibility', 'visible');
    if (!tipToo) { tip.hide(); return; }
    const parts = o.stacks[i]; const t = totals[i];
    tip.show(xOf(i), { title: o.titleOf(i), value: `${fmt(t)} ${o.unitWord}`, valueColor: '#f7f3ee', lines: parts.map((v, k) => (v > 0 ? `${fmt(v)} ${o.names[k]}` : '')).filter(Boolean) }, (T + PH * (1 - t / top)) / H);
  };
  paint(sel, false);
  scrub(hit, {
    n: o.n, xOf, current: () => sel,
    onSelect: (i) => { sel = i; paint(i, true); },
    onTap: () => undefined,
  });
  // releasing the finger picks the bar (tap the same bar again to clear)
  let prevSel: number | null = o.selected;
  hit.addEventListener('pointerdown', () => { prevSel = o.selected; });
  hit.addEventListener('pointerup', () => { const i = sel; if (i === null) return; o.onPick(i === prevSel ? null : i); });
  return host;
}

/** the legend line under a chart: coloured dots with names */
export function legend(items: { name: string; color: string }[]): HTMLElement {
  return el('div', { class: 'k4-legend' }, ...items.map((it) => el('span', {}, el('i', { style: `background:${it.color}` }), it.name)));
}

/** the funnel: one bar per step (pink = this period, a blue tick = the period before), the share kept and the drop between steps in words */
export function funnelChart(steps: FunnelStep[], onTap: (s: FunnelStep) => void): HTMLElement {
  const max = Math.max(1, ...steps.flatMap((s) => [s.n, s.prev]));
  const w = (n: number) => (n <= 0 ? 0 : Math.max(2.5, (n / max) * 100));
  const kids: HTMLElement[] = [];
  steps.forEach((s, k) => {
    if (k > 0) {
      const a = w(steps[k - 1].n); const b = w(s.n);
      kids.push(el('div', { class: 'k4-conn', style: `--a:${a}%;--r:${a > 0 ? Math.min(100, (b / a) * 100) : 0}%` }, el('span', { class: 'k4-neck' }), el('small', {}, s.drop ?? (steps[k - 1].n <= 0 ? 'nobody at the step above' : ''))));
    }
    const ch = change(s.n, s.prev);
    const b = el('button', { type: 'button', class: 'k4-fstep', 'data-step': s.key, 'aria-label': `${s.label}: ${s.n}. Tap to see who.` },
      el('span', { class: 'k4-fh' }, el('b', {}, s.label), el('strong', {}, fmt(s.n)), el('em', {}, s.n === 0 && s.prev === 0 ? '' : changeShort(ch))),
      el('span', { class: 'k4-ftrack' }, el('i', { style: `width:${w(s.n)}%` }), s.prev > 0 ? el('u', { style: `left:${w(s.prev)}%` }) : null));
    b.onclick = () => onTap(s); kids.push(b);
  });
  return el('div', { class: 'k4-funnel' }, ...kids);
}
