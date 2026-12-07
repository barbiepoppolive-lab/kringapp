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

export interface Layer { key: keyof Bucket; color: string; unit: [string, string]; note?: string }
export interface ChartOpts {
  id: string; series: Series; kind: 'bars' | 'line'; layers: Layer[];
  /** stacked = layers sit on top of each other; overlay = later layers are drawn narrower inside the first one (invited / stayed) */
  mode?: 'stacked' | 'overlay';
}
const H = 92; const PAD_T = 6; const PAD_B = 18; const GAP = 2;

const plural = (n: number, u: [string, string]) => `${n} ${n === 1 ? u[0] : u[1]}`;

export function chart(o: ChartOpts): HTMLElement {
  const bs = o.series.buckets; const n = bs.length; const unit = o.series.unit;
  const wrap = el('div', { class: 'a3-ch', id: o.id });
  const tip = el('div', { class: 'a3-tip', hidden: '' }); tip.setAttribute('role', 'status');
  const W = 320; const plotH = H - PAD_T - PAD_B; const base = PAD_T + plotH;
  const totals = bs.map((b) => o.mode === 'overlay' ? Number(b[o.layers[0].key]) : o.layers.reduce((a, l) => a + Number(b[l.key] || 0), 0));
  const max = Math.max(1, ...totals);
  const slot = W / n;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'a3-svg', role: 'img', 'aria-label': 'Chart. Tap a bar for the exact value.' });
  svg.appendChild(s('rect', { x: 0, y: base, width: W, height: 1, fill: 'rgba(247,243,238,0.16)' }));
  const hy = (v: number) => (v / max) * plotH;
  const marks = s('g', {}); svg.appendChild(marks);
  const slots: SVGElement[][] = [];
  if (o.kind === 'bars') {
    const bw = Math.max(2, slot - (n > 14 ? GAP : GAP * 2));
    bs.forEach((b, i) => {
      const x = i * slot + (slot - bw) / 2; const g: SVGElement[] = [];
      let y = base;
      if (totals[i] === 0) g.push(s('rect', { x, y: base - 2, width: bw, height: 2, rx: 1, fill: 'rgba(247,243,238,0.14)', class: 'zero' }));
      o.layers.forEach((l, li) => {
        const v = Number(b[l.key] || 0); if (v <= 0) return;
        if (o.mode === 'overlay') {
          const ow = li === 0 ? bw : Math.max(2, bw * 0.5); const ox = li === 0 ? x : x + (bw - ow) / 2; const h = Math.max(2, hy(v));
          g.push(s('rect', { x: ox, y: base - h, width: ow, height: h, rx: Math.min(3, ow / 2), fill: l.color, class: `l${li}` }));
        } else {
          const h = Math.max(2, hy(v)); y -= h;
          g.push(s('rect', { x, y, width: bw, height: h, rx: Math.min(3, bw / 2), fill: l.color, class: `l${li}` }));
          y -= GAP;
        }
      });
      slots.push(g); g.forEach((r) => marks.appendChild(r));
    });
  } else {
    const pts = bs.map((_b, i) => [i * slot + slot / 2, base - hy(totals[i])] as const);
    const l0 = o.layers[0].color;
    marks.appendChild(s('path', { d: `M${pts[0][0]},${base} ${pts.map((p) => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')} L${pts[n - 1][0]},${base} Z`, fill: l0, opacity: 0.14 }));
    marks.appendChild(s('polyline', { points: pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '), fill: 'none', stroke: l0, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }));
    bs.forEach((_, i) => { const dot = s('circle', { cx: pts[i][0], cy: pts[i][1], r: 0, fill: l0, class: 'dot' }); marks.appendChild(dot); slots.push([dot]); });
  }
  // slot targets (wider than the marks)
  const sel = { i: -1 };
  const show = (i: number) => {
    if (sel.i === i) { sel.i = -1; tip.hidden = true; paintSel(); return; }
    sel.i = i; const b = bs[i];
    const parts = o.layers.map((l) => { const v = Number(b[l.key] || 0); return o.layers.length > 1 || o.mode === 'overlay' ? `${plural(v, l.unit)}${l.note ? ` ${l.note}` : ''}` : plural(v, l.unit); });
    tip.replaceChildren(el('b', {}, bucketLabel(b.t, unit)), el('span', {}, parts.join(' · ')));
    tip.hidden = false;
    const pct = ((i + 0.5) / n) * 100; tip.style.left = `${Math.min(78, Math.max(22, pct))}%`;
    paintSel();
  };
  const paintSel = () => {
    marks.setAttribute('class', sel.i >= 0 ? 'has-sel' : '');
    slots.forEach((g, i) => g.forEach((r) => { r.classList.toggle('sel', i === sel.i); if (o.kind === 'line' && r.classList.contains('dot')) r.setAttribute('r', i === sel.i ? '4' : '0'); }));
  };
  bs.forEach((_, i) => {
    const hit = s('rect', { x: i * slot, y: 0, width: slot, height: H - PAD_B + 4, fill: 'transparent', class: 'hit', 'data-i': i });
    hit.addEventListener('click', (e) => { e.stopPropagation(); show(i); });
    svg.appendChild(hit);
  });
  // x labels: first, middle, last
  const lab = (i: number, anchor: 'start' | 'middle' | 'end') => {
    const t = unit === 'hour' ? hourLabel(bs[i].t) : dayLabel(bs[i].t);
    const x = anchor === 'start' ? 0 : anchor === 'end' ? W : i * slot + slot / 2;
    const tx = s('text', { x, y: H - 3, 'text-anchor': anchor, class: 'xl' }); tx.textContent = t; return tx;
  };
  if (unit === 'hour') { svg.appendChild(lab(0, 'start')); svg.appendChild(lab(12, 'middle')); svg.appendChild(lab(23, 'end')); }
  else { svg.appendChild(lab(0, 'start')); if (n > 7) svg.appendChild(lab(Math.floor((n - 1) / 2), 'middle')); svg.appendChild(lab(n - 1, 'end')); }
  const peak = s('text', { x: 0, y: 8, class: 'xl peak' }); peak.textContent = `peak ${max}`; svg.appendChild(peak);
  wrap.append(svg, tip);
  return wrap;
}

export interface BoardRow { rank: number; rings: number; no: number; name: string }
/** Horizontal bars: names left, pink bars, value at the bar end. */
export function boardChart(id: string, rows: BoardRow[]): HTMLElement {
  const max = Math.max(1, ...rows.map((r) => r.rings));
  return el('div', { class: 'a3-hb', id }, ...rows.map((r) => el('div', { class: 'a3-hb-row', 'data-rank': String(r.rank) },
    el('span', { class: 'nm' }, el('i', {}, String(r.rank)), el('b', {}, `#${r.no}`), ' ', r.name || ''),
    el('span', { class: 'bar' }, el('u', { style: `width:${Math.max(3, (r.rings / max) * 100).toFixed(1)}%` })),
    el('strong', {}, String(r.rings)))));
}
