/** Small shared pieces of the v4 admin (8 Dec 2026): avatars, a 7-day line, section titles. No boxes inside boxes: everything sits on ONE surface level. */
import { el, rpc } from './shared';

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
export const photoOf = (id: string): string | null => photoCache.get(id) || null;
/** fetch the card photos of up to 60 members that are not cached yet (read-only kr8_admin_v2_photos), then remember them */
export async function fetchPhotos(ids: string[]): Promise<void> {
  const need = [...new Set(ids)].filter((i) => i && !photoCache.has(i)).slice(0, 60);
  if (!need.length) return;
  const got = await rpc<Record<string, string>>('kr8_admin_v2_photos', { p_users: need }).catch(() => ({} as Record<string, string>));
  for (const [k, v] of Object.entries(got || {})) rememberPhoto(k, v);
}
/** letter circles inside `root` become card photos as soon as the photos arrive (a slow photo call never leaves letters behind) */
export async function paintPhotos(root: HTMLElement): Promise<void> {
  const spans = [...root.querySelectorAll<HTMLElement>('span.k4-av[data-uid]')]; if (!spans.length) return;
  await fetchPhotos(spans.map((x) => x.dataset.uid || ''));
  for (const sp of spans) { const src = photoCache.get(sp.dataset.uid || ''); if (src && sp.isConnected) sp.replaceWith(el('img', { class: sp.className.replace(/\bt[0-3]\b/, '').trim(), src, alt: '' })); }
}
const TINTS = ['t0', 't1', 't2', 't3'];
/** face or, when there is no photo, the first letter on a blue/pink tint (always the same tint for the same person) */
export function avatar(id: string, name: string | null | undefined, no?: number | null, photo?: string | null, cls = ''): HTMLElement {
  const src = photo || photoCache.get(id) || null;
  if (src) return el('img', { class: `k4-av ${cls}`, src, alt: '' });
  const seed = (no ?? 0) + (name || '?').charCodeAt(0);
  return el('span', { class: `k4-av ${TINTS[seed % TINTS.length]} ${cls}`, 'aria-hidden': 'true', 'data-uid': id }, (Array.from((name || '?').trim())[0] || '?').toUpperCase());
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
