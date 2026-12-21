/**
 * 22 Dec (founder: every feature in the member's own language): one helper for words that used to be Thai-or-English only.
 * tx('English words') gives the words in the app language: Thai and English screens keep their own text (the Thai side of each
 * line is still written next to it), Chinese, Hindi, Japanese and Korean read the same English-keyed lists the rest of the app
 * uses (strings/v5.<lang>.ts + strings/x.<lang>.ts, downloaded only for that language). A missing line falls back to English.
 * {0} {1} … in the key are filled from the extra arguments.
 */
import { V5_L } from './v5Strings';

let cur = 'en';
/** the app tells this file its language while it draws (same as setAskLang), so a switch is never read late */
export function setTxLang(l: string): void { cur = l || 'en'; }
export function txLang(): string { return cur; }

const fill = (s: string, a: unknown[]): string => (a.length ? s.replace(/\{(\d)\}/g, (_m, i) => (a[+i] === undefined || a[+i] === null ? '' : String(a[+i]))) : s);

export function tx(en: string, ...args: unknown[]): string;
export function tx<T extends string | null | undefined>(en: T): T;
export function tx<T extends object>(table: T): T;
export function tx<T>(x: T): T;
export function tx(en: unknown, ...args: unknown[]): unknown {
  if (en && typeof en === 'object') return '$$typeof' in (en as object) || (Object.getPrototypeOf(en) !== Object.prototype && !Array.isArray(en)) ? en : txo(en as Record<string, unknown>);
  if (en === null || en === undefined || typeof en !== 'string') return en;
  if (cur === 'en' || cur === 'th') return fill(en, args);
  const d = V5_L[cur];
  const hit = d ? (d[en] ?? d[en.trim()]) : undefined;
  return fill(hit ?? en, args);
}

/** an English word table ({ title: 'Hi', n: (x) => `${x} friends` }) in the app language: words looked up, functions' answers looked up */
const txoMemo = new WeakMap<object, { l: string; v: unknown }>();
function txo(o: Record<string, unknown>): unknown {
  if (cur === 'en' || cur === 'th' || Array.isArray(o)) return Array.isArray(o) && cur !== 'en' && cur !== 'th' ? o.map((x) => (typeof x === 'string' ? tx(x) : x)) : o;
  const m = txoMemo.get(o); if (m && m.l === cur && V5_L[cur]) return m.v;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(o)) {
    const v = o[k];
    out[k] = typeof v === 'string' ? tx(v) : typeof v === 'function' ? (...a: unknown[]) => { const r = (v as (...x: unknown[]) => unknown)(...a); return typeof r === 'string' ? tx(r) : r; } : v;
  }
  if (V5_L[cur]) txoMemo.set(o, { l: cur, v: out });
  return out;
}
