/** Small shared pieces of the v4 admin (8 Dec 2026): avatars, a 7-day line, section titles. No boxes inside boxes: everything sits on ONE surface level. */
import { el } from './shared';

export type Kid = Node | string | null | undefined | false;
export interface Ctx4 {
  screen: (...kids: Kid[]) => HTMLElement;
  head: (title: string, sub?: Kid, right?: Kid) => HTMLElement;
  loading: () => HTMLElement;
  failBox: (e: unknown, retry: () => void) => HTMLElement;
  ago: (iso: string | null | undefined) => string;
  chevron: () => SVGSVGElement;
  toast: (text: string, opts?: { undo?: () => void | Promise<void>; ms?: number }) => void;
  badge?: (n: number) => void;
}
const photoCache = new Map<string, string>();
export const rememberPhoto = (id: string, src: string | null | undefined) => { if (id && src) photoCache.set(id, src); };
const TINTS = ['t0', 't1', 't2', 't3'];
/** face or, when there is no photo, the first letter on a blue/pink tint (always the same tint for the same person) */
export function avatar(id: string, name: string | null | undefined, no?: number | null, photo?: string | null, cls = ''): HTMLElement {
  const src = photo || photoCache.get(id) || null;
  if (src) return el('img', { class: `k4-av ${cls}`, src, alt: '' });
  const seed = (no ?? 0) + (name || '?').charCodeAt(0);
  return el('span', { class: `k4-av ${TINTS[seed % TINTS.length]} ${cls}`, 'aria-hidden': 'true' }, (Array.from((name || '?').trim())[0] || '?').toUpperCase());
}
const NS = 'http://www.w3.org/2000/svg';
/** a 7-day line: values oldest to newest, the last point (today, still running) is a dot */
export function spark(values: number[], color: string, id: string): SVGElement {
  const W = 150, H = 34, P = 4;
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'k4-spark'); svg.setAttribute('aria-hidden', 'true'); svg.id = id;
  const max = Math.max(1, ...values); const n = values.length;
  const pts = values.map((v, i) => [P + (n === 1 ? (W - 2 * P) / 2 : (i * (W - 2 * P)) / (n - 1)), H - P - (v / max) * (H - 2 * P)] as const);
  const line = document.createElementNS(NS, 'polyline');
  line.setAttribute('points', pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')); line.setAttribute('fill', 'none'); line.setAttribute('stroke', color);
  line.setAttribute('stroke-width', '2.2'); line.setAttribute('stroke-linejoin', 'round'); line.setAttribute('stroke-linecap', 'round');
  const last = pts[pts.length - 1]; const dot = document.createElementNS(NS, 'circle');
  dot.setAttribute('cx', String(last[0])); dot.setAttribute('cy', String(last[1])); dot.setAttribute('r', '3'); dot.setAttribute('fill', color); dot.setAttribute('stroke', 'none');
  svg.append(line, dot); return svg;
}
export const num = (n: number): string => n.toLocaleString('en-US');
export const plural = (n: number, one: string, many = `${one}s`): string => `${num(n)} ${n === 1 ? one : many}`;
