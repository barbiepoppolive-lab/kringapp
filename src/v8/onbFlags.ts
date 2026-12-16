/**
 * Onboarding v2 switches (5 Dec 2026, from the Thai-woman user test "Ploy", 24). Every part is OFF until the founder turns it on.
 *
 * Where a switch is read (first match wins):
 *  1. ?onb2=… in the address (team test only, kept for this tab): "all", "off", or a list like "line,reveal,signup".
 *  2. Build value VITE_ONB_V2 (same words). Empty in every build today.
 *  3. Live rules (kr8_rings_config, read through kr8_rings_rules like face_aws_on): key onb_v2_<part> = 1 turns that part on.
 *     No row, 0, or no answer within FLAG_MS = off.
 * The last live answer is kept on this phone, so the second visit paints with it at once.
 *
 * Parts (one switch each, see SUMMARY.md):
 *  line     A · inside LINE: no automatic jump to Chrome / Safari; LINE login runs inside LINE
 *  inapp    B · inside Instagram / Facebook / TikTok browsers: main button "Open in browser" (Android) or email (iPhone), never LINE web login
 *  reveal   C · invite links: the reveal and the first hello are the inviter; other visits: a sentence only, no stranger's face or name
 *  signup   D · sign-up = nickname → one photo + ONE tick → in; gender and the rest later, one at a time, skippable
 *  face     E · face check offered at payoff moments with the 3-line explainer and one PDPA consent sentence
 *  qbank    F · first visit: a light This-or-That from a small bank (no couples, no fights)
 *  msgfrom  · "Who can message me" (needs migration m307 applied first)
 */
import { useEffect, useState } from 'react';
import { kxRules } from './v5Kx';
import { withTimeout } from './camGuard';

export const ONB_PARTS = ['line', 'inapp', 'reveal', 'signup', 'face', 'qbank', 'msgfrom'] as const;
export type OnbPart = (typeof ONB_PARTS)[number];
export type OnbFlags = Record<OnbPart, boolean>;
export const ONB_KEY = (p: OnbPart) => `onb_v2_${p}`;
export const FLAG_MS = 1500;

const OFF: OnbFlags = { line: false, inapp: false, reveal: false, signup: false, face: false, qbank: false, msgfrom: false };
const CACHE = 'kr8_onb2';
const TAB = 'kr8_onb2_tab';

/** "all" / "off" / "line,reveal" → flags (unknown words ignored); null when the text says nothing */
export function parseOnbList(s: string | null | undefined): OnbFlags | null {
  const t = String(s || '').trim().toLowerCase();
  if (!t) return null;
  if (t === 'off' || t === '0' || t === 'none') return { ...OFF };
  if (t === 'all' || t === '1' || t === 'on') return Object.fromEntries(ONB_PARTS.map((p) => [p, true])) as OnbFlags;
  const out = { ...OFF };
  for (const w of t.split(/[\s,+]+/)) if ((ONB_PARTS as readonly string[]).includes(w)) out[w as OnbPart] = true;
  return out;
}
/** live rules → flags: only exactly 1 turns a part on */
export function flagsFromRules(r: Record<string, unknown> | null | undefined): OnbFlags {
  const out = { ...OFF };
  for (const p of ONB_PARTS) out[p] = Number(r?.[ONB_KEY(p)]) === 1;
  return out;
}

const ss = () => { try { return sessionStorage; } catch { return null; } };
const ls = () => { try { return localStorage; } catch { return null; } };
function forced(): OnbFlags | null {
  try {
    if (typeof location !== 'undefined') {
      const q = new URLSearchParams(location.search).get('onb2');
      if (q !== null) { ss()?.setItem(TAB, q); }
    }
    const fromTab = parseOnbList(ss()?.getItem(TAB));
    if (fromTab) return fromTab;
  } catch { /* ignore */ }
  try { return parseOnbList((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_ONB_V2); } catch { return null; }
}
function cached(): OnbFlags | null {
  try { const j = JSON.parse(ls()?.getItem(CACHE) || 'null'); return j && typeof j === 'object' ? { ...OFF, ...j } : null; } catch { return null; }
}

let now: OnbFlags = forced() || cached() || { ...OFF };
let live: Promise<OnbFlags> | null = null;
let known = !!forced();
const subs = new Set<(f: OnbFlags) => void>();

/** sync: what is known right now (forced, else the last live answer on this phone, else all off) */
export const onbFlags = (): OnbFlags => now;
export const onbOn = (p: OnbPart): boolean => !!now[p];
/** true once the live answer (or a forced list) is in */
export const onbKnown = (): boolean => known;

/** reads the live rules once per page (all off when they do not answer within ms) */
export function loadOnbFlags(ms = FLAG_MS): Promise<OnbFlags> {
  const f = forced();
  if (f) { now = f; known = true; return Promise.resolve(f); }
  if (!live) {
    live = withTimeout(kxRules(), ms).then((r) => flagsFromRules(r as Record<string, unknown>), () => cached() || { ...OFF }).then((x) => {
      now = x; known = true;
      try { ls()?.setItem(CACHE, JSON.stringify(x)); } catch { /* private */ }
      subs.forEach((fn) => fn(x));
      return x;
    });
  }
  return live;
}
export function onOnbFlags(fn: (f: OnbFlags) => void): () => void { subs.add(fn); return () => { subs.delete(fn); }; }
/** test aid */
export function setOnbFlagsForTest(f: Partial<OnbFlags> | null): void { now = { ...OFF, ...(f || {}) }; known = true; live = f ? Promise.resolve(now) : null; subs.forEach((fn) => fn(now)); }

/** where the visitor came from, remembered for the steps after sign-in: a member's own invite link, the host landing, or nothing */
const CAME = 'kr8_onb2_came';
export type OnbCame = 'friend' | 'host' | null;
export function setOnbCame(c: OnbCame): void { try { if (c) ls()?.setItem(CAME, JSON.stringify({ c, t: Date.now() })); else ls()?.removeItem(CAME); } catch { /* private */ } }
export function onbCame(): OnbCame { try { const j = JSON.parse(ls()?.getItem(CAME) || 'null'); return j && Date.now() - j.t < 7 * 864e5 && (j.c === 'friend' || j.c === 'host') ? j.c : null; } catch { return null; } }

/** React: the flags, re-rendering when the live answer arrives (starts the read once) */
export function useOnbFlags(): OnbFlags {
  const [f, setF] = useState<OnbFlags>(now);
  useEffect(() => { const off = onOnbFlags(setF); void loadOnbFlags().then(setF); return off; }, []);
  return f;
}
