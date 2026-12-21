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
  if (hit === undefined && d && !args.length) return byTemplate(d, en);
  return fill(hit ?? en, args);
}

/** 22 Dec: words built in code ("5h 12m left", "Hey Ploy, look around") match a key with {0} / {n} holes; the match is kept */
type Tpl = { re: RegExp; to: string; names: string[]; w: number };
/** 22 Dec QA: a hole never swallows a piece of an English sentence ("Your {0}" must not turn an untranslated line into half Chinese) */
const sentence = (x: string): boolean => x.length > 60 || (x.match(/(?:^|\s)[a-z][a-z’']+(?=$|[\s.,:;!?])/g) || []).length >= 3;
let tplFor: Record<string, string> | null = null; let tpls: Tpl[] = []; const memo = new Map<string, string>();
const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function byTemplate(d: Record<string, string>, en: string): string {
  if (tplFor !== d) {
    tplFor = d; memo.clear();
    tpls = Object.keys(d).filter((k) => /\{[0-9a-z]+\}/.test(k) && k.replace(/\{[0-9a-z]+\}/g, '').trim().length >= 4).map((k) => {
      const names: string[] = []; const re = new RegExp('^' + k.split(/(\{[0-9a-z]+\})/).map((p) => (/^\{[0-9a-z]+\}$/.test(p) ? (names.push(p), '(.+?)') : esc(p))).join('') + '$');
      return { re, to: d[k], names, w: k.replace(/\{[0-9a-z]+\}/g, '').length };
    }).sort((x, y) => y.w - x.w);   // the most exact line first ("Say hi to {0}, who invited you" before "Say hi to {0}")
  }
  const m0 = memo.get(en); if (m0 !== undefined) return m0;
  let out = en;
  if (en.length < 400) for (const t of tpls) { const m = t.re.exec(en); if (m && !m.slice(1).some(sentence)) { out = t.names.reduce((o, n, i) => o.split(n).join(m[i + 1]), t.to); break; } }
  if (memo.size > 3000) memo.clear();
  memo.set(en, out); return out;
}

/** 22 Dec: the date / number locale of the app language (Thai keeps th-TH, so Thai mode keeps its Buddhist year as before) */
const LOC: Record<string, string> = { th: 'th-TH', zh: 'zh-CN', hi: 'hi-IN', ja: 'ja-JP', ko: 'ko-KR' };
export const dateLoc = (l: string = cur): string => LOC[l] || 'en-GB';


/** an English word table ({ title: 'Hi', n: (x) => `${x} friends` }) in the app language: words looked up, functions' answers looked up */
const txoMemo = new WeakMap<object, { l: string; v: unknown }>();
function txo(o: Record<string, unknown>): unknown {
  if (cur === 'en' || cur === 'th' || Array.isArray(o)) return Array.isArray(o) && cur !== 'en' && cur !== 'th' ? o.map((x) => (typeof x === 'string' ? tx(x) : x)) : o;
  const m = txoMemo.get(o); if (m && m.l === cur && V5_L[cur]) return m.v;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(o)) {
    const v = o[k];
    out[k] = typeof v === 'string' ? tx(v) : v && typeof v === 'object' && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype) && !('$$typeof' in (v as object)) ? txo(v as Record<string, unknown>) : typeof v === 'function' ? (...a: unknown[]) => { const r = (v as (...x: unknown[]) => unknown)(...a); return typeof r === 'string' ? tx(r) : r; } : v;
  }
  if (V5_L[cur]) txoMemo.set(o, { l: cur, v: out });
  return out;
}
