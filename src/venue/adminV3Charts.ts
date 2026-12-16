/**
 * Tiny inline-SVG charts for the v3 Numbers tab (no chart library). Palette is Kring's own: pink + blue on black, one faint baseline.
 * Zero buckets stay as empty slots; tap a slot for the exact day/hour and value.
 */
import { el } from './shared';

export interface Bucket { t: string; signups: number; active: number; reels: number; reels_hidden: number; photos: number; friends: number; stayed: number }
export interface Series { days: number; unit: 'hour' | 'day'; buckets: Bucket[] }
export const isSeries = (x: unknown): x is Series => { const s = x as Series | null; return !!s && Array.isArray(s.buckets) && s.buckets.length > 0 && typeof s.buckets[0].t === 'string'; };

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Bangkok wall clock of an instant (Thailand has no DST, always UTC+7). */
const bkk = (iso: string): Date => new Date(new Date(iso).getTime() + 7 * 3600e3);
/** "Mon 1 Dec" */
export function dayLabel(iso: string): string { const d = bkk(iso); return `${DOW[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; }
/** "14:00" */
export function hourLabel(iso: string): string { return `${String(bkk(iso).getUTCHours()).padStart(2, '0')}:00`; }
export const bucketLabel = (iso: string, unit: 'hour' | 'day'): string => unit === 'hour' ? `${hourLabel(iso)}–${String((bkk(iso).getUTCHours() + 1) % 24).padStart(2, '0')}:00` : dayLabel(iso);

const NS = 'http://www.w3.org/2000/svg';
function s(tag: string, attrs: Record<string, string | number>, ...kids: (Node | null)[]): SVGElement {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  for (const k of kids) if (k) n.appendChild(k);
  return n as SVGElement;
}

export interface Layer { key: keyof Bucket; color: string; unit: [string, string]; opacity?: number }
export interface ChartOpts {
  id: string; series: Series; kind: 'bars' | 'line'; layers: Layer[];
  /** stacked = layers sit on top of each other; overlay = later layers are drawn narrower inside the first one (invited / stayed) */
  mode?: 'stacked' | 'overlay';
  /** play the grow-in once */
  animate?: boolean;
  /** only for tests: "now" */
  now?: number;
}
const W = 340; const H = 128; const PAD_T = 16; const PAD_B = 20; const GAP = 2;
const plural = (n: number, u: [string, string]) => `${n} ${n === 1 ? u[0] : u[1]}`;

/** Index of the bucket that is still running ("so far"), or -1 when every bucket is complete. */
export function openBucket(series: Series, now = Date.now()): number {
  const bs = series.buckets; const step = series.unit === 'hour' ? 3600e3 : 86400e3;
  for (let i = bs.length - 1; i >= 0; i--) {
    const t = new Date(bs[i].t).getTime();
    if (now >= t && now < t + step) return i;
  }
  return -1;
}
/** Smooth path through points (monotone-ish Catmull-Rom, clamped so it never overshoots below the baseline). */
function smooth(pts: readonly (readonly [number, number])[], yMax: number): string {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : '';
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i]; const p1 = pts[i]; const p2 = pts[i + 1]; const p3 = pts[i + 2] || p2; const k = 0.18;
    const c1y = Math.min(yMax, Math.max(0, p1[1] + (p2[1] - p0[1]) * k)); const c2y = Math.min(yMax, Math.max(0, p2[1] - (p3[1] - p1[1]) * k));
    d += ` C${(p1[0] + (p2[0] - p0[0]) * k).toFixed(1)},${c1y.toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) * k).toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}
/** Rounded-top bar (flat bottom). */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(w / 2, 4, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}
let uid = 0;

export function chart(o: ChartOpts): HTMLElement {
  const bs = o.series.buckets; const n = bs.length; const unit = o.series.unit;
  const wrap = el('div', { class: `a3-ch${o.animate ? ' grow' : ''}`, id: o.id });
  const tip = el('div', { class: 'a3-tip', hidden: '' }); tip.setAttribute('role', 'status');
  const plotH = H - PAD_T - PAD_B; const base = PAD_T + plotH;
  const open = openBucket(o.series, o.now);
  const totals = bs.map((b) => o.mode === 'overlay' ? Number(b[o.layers[0].key]) : o.layers.reduce((a, l) => a + Number(b[l.key] || 0), 0));
  const max = Math.max(1, ...totals);
  const slot = W / n;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'a3-svg', role: 'img', 'aria-label': 'Chart. Tap a bar for the exact value.' });
  const gid = `g${++uid}`;
  if (o.kind === 'line') svg.appendChild(s('defs', {}, (() => { const g = s('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: '0%', 'stop-color': o.layers[0].color, 'stop-opacity': 0.34 }), s('stop', { offset: '100%', 'stop-color': o.layers[0].color, 'stop-opacity': 0 })); return g; })()));
  svg.appendChild(s('rect', { x: 0, y: base, width: W, height: 1, fill: 'rgba(247,243,238,0.14)' }));
  const hy = (v: number) => (v / max) * plotH;
  const marks = s('g', {}); svg.appendChild(marks);
  const slots: SVGElement[][] = [];
  const val = (i: number, y: number, cx: number) => { const t = s('text', { x: cx, y: Math.max(11, y - 5), 'text-anchor': 'middle', class: 'vl' }); t.textContent = String(totals[i]); svg.appendChild(t); };
  const tallest = totals.indexOf(Math.max(...totals));
  if (o.kind === 'bars') {
    const bw = Math.min(20, Math.max(4, slot * 0.54));
    bs.forEach((b, i) => {
      const cx = i * slot + slot / 2; const x = cx - bw / 2; const g: SVGElement[] = []; const isOpen = i === open;
      if (hasFuture(o.series, i, o.now)) { slots.push(g); return; }
      if (totals[i] === 0) g.push(s('circle', { cx, cy: base - 1.5, r: Math.min(2, bw / 2), fill: 'rgba(247,243,238,0.16)', class: 'zero' }));
      let y = base;
      o.layers.forEach((l, li) => {
        const v = Number(b[l.key] || 0); if (v <= 0) return;
        const cls = `l${li}${isOpen ? ' today' : ''}`;
        const fill = l.color; const fo = isOpen ? 0.2 : (l.opacity ?? 1);
        if (o.mode === 'overlay') {
          const ow = li === 0 ? bw : Math.max(3, bw * 0.5); const ox = li === 0 ? x : cx - ow / 2; const h = Math.max(3, hy(v));
          g.push(s('path', { d: barPath(ox, base - h, ow, h), fill, 'fill-opacity': fo, class: cls, style: `--c:${l.color}` }));
        } else {
          const h = Math.max(3, hy(v)); y -= h;
          g.push(s('path', { d: barPath(x, y, bw, h), fill, 'fill-opacity': fo, class: cls, style: `--c:${l.color}` }));
          y -= GAP;
        }
      });
      if (totals[i] > 0 && (i === tallest || isOpen)) val(i, base - hy(totals[i]) - (o.layers.length > 1 && o.mode !== 'overlay' ? GAP : 0), cx);
      slots.push(g); g.forEach((r) => marks.appendChild(r));
    });
  } else {
    const lastDone = open === n - 1 ? n - 2 : n - 1;
    const upto = (i: number) => !hasFuture(o.series, i, o.now);
    const pts = bs.map((_b, i) => [i * slot + slot / 2, base - hy(totals[i])] as const);
    const done = pts.filter((_p, i) => i <= lastDone && upto(i));
    const c0 = o.layers[0].color;
    if (done.length > 1) {
      marks.appendChild(s('path', { d: `${smooth(done, base)} L${done[done.length - 1][0].toFixed(1)},${base} L${done[0][0].toFixed(1)},${base} Z`, fill: `url(#${gid})`, class: 'area' }));
      marks.appendChild(s('path', { d: smooth(done, base), fill: 'none', stroke: c0, 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'ln' }));
    }
    if (open >= 0 && open === lastDone + 1 && lastDone >= 0) marks.appendChild(s('path', { d: `M${pts[lastDone][0].toFixed(1)},${pts[lastDone][1].toFixed(1)} L${pts[open][0].toFixed(1)},${pts[open][1].toFixed(1)}`, fill: 'none', stroke: c0, 'stroke-width': 1.6, 'stroke-dasharray': '3 3', opacity: 0.55, class: 'ln' }));
    const dr = n > 14 ? 1.7 : 2.8;
    bs.forEach((_b, i) => {
      if (!upto(i)) { slots.push([]); return; }
      const hollow = i === open;
      const dot = s('circle', { cx: pts[i][0], cy: pts[i][1], r: hollow ? dr + 1.2 : dr, fill: hollow ? '#07070c' : c0, stroke: hollow ? c0 : 'none', 'stroke-width': hollow ? 1.8 : 0, class: `dot${hollow ? ' today' : ''}` });
      marks.appendChild(dot); slots.push([dot]);
    });
    if (totals[tallest] > 0) val(tallest, pts[tallest][1] - 3, pts[tallest][0]);
    if (open >= 0 && open !== tallest && totals[open] > 0) val(open, pts[open][1] - 4, pts[open][0]);
  }
  const sel = { i: -1 };
  const paintSel = () => {
    marks.setAttribute('class', sel.i >= 0 ? 'has-sel' : '');
    slots.forEach((g, i) => g.forEach((r) => r.classList.toggle('sel', i === sel.i)));
  };
  const show = (i: number) => {
    if (sel.i === i) { sel.i = -1; tip.hidden = true; paintSel(); return; }
    sel.i = i; const b = bs[i];
    const parts = o.layers.map((l) => plural(Number(b[l.key] || 0), l.unit));
    tip.replaceChildren(el('b', {}, `${bucketLabel(b.t, unit)}${i === open ? ' · so far' : ''}`), el('span', {}, parts.join(' · ')));
    tip.hidden = false;
    tip.style.left = `${Math.min(80, Math.max(20, ((i + 0.5) / n) * 100))}%`;
    paintSel();
  };
  bs.forEach((_b, i) => {
    const hit = s('rect', { x: i * slot, y: 0, width: slot, height: H - PAD_B + 6, fill: 'transparent', class: 'hit', 'data-i': i });
    hit.addEventListener('click', (e) => { e.stopPropagation(); show(i); });
    svg.appendChild(hit);
  });
  // x labels: a letter under every day bar for a week; every 5th day (counting back from today) for a month; every 6th hour for Today
  const xl = (i: number, text: string) => { const t = s('text', { x: i * slot + slot / 2, y: H - 4, 'text-anchor': 'middle', class: `xl${i === open ? ' now' : ''}` }); t.textContent = text; svg.appendChild(t); };
  bs.forEach((b, i) => {
    if (unit === 'hour') { if (i % 6 === 0) xl(i, String(bkk(b.t).getUTCHours()).padStart(2, '0')); return; }
    if (n <= 8) { xl(i, DOW[bkk(b.t).getUTCDay()][0]); return; }
    if ((n - 1 - i) % 5 === 0) { const d = bkk(b.t); xl(i, d.getUTCDate() === 1 ? `1 ${MON[d.getUTCMonth()]}` : String(d.getUTCDate())); }
  });
  wrap.append(svg, tip);
  return wrap;
}
/** Hours after the running hour have not happened yet: no bar, no point. Only meaningful for the hourly view. */
function hasFuture(series: Series, i: number, now = Date.now()): boolean {
  if (series.unit !== 'hour') return false;
  return new Date(series.buckets[i].t).getTime() > now;
}

export interface BoardRow { rank: number; rings: number; no: number; name: string }
/** Horizontal bars: rank medal + full-width name, Rings at the right, a thin pink bar underneath. */
export function boardChart(id: string, rows: BoardRow[]): HTMLElement {
  const max = Math.max(1, ...rows.map((r) => r.rings));
  return el('div', { class: 'a3-hb', id }, ...rows.map((r) => el('div', { class: `a3-hb-row r${r.rank}`, 'data-rank': String(r.rank) },
    el('i', { class: 'md' }, String(r.rank)),
    el('span', { class: 'nm' }, el('b', {}, `#${r.no}`), ' ', r.name || ''),
    el('strong', {}, String(r.rings)),
    el('span', { class: 'bar' }, el('u', { style: `width:${Math.max(3, (r.rings / max) * 100).toFixed(1)}%` })))));
}
