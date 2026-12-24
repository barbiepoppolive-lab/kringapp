/**
 * Play Store app bits (10 Dec 2026, Testers Community feedback: rate the app, exit on Back, share the app).
 * The Android app is a Trusted Web Activity (Bubblewrap, android-twa/twa-manifest.json): Chrome shows kringapp.com/app/ full screen.
 * It has no JS bridge, so the native Play In-App Review API and Capacitor's backButton event (native.ts) never run there.
 *   · isTwa(): this tab was opened by the Kring Android app (referrer android-app://com.kringapp.app or ?utm_source=twa, the start URL).
 *     Kept in sessionStorage, NOT localStorage: Chrome shares storage between the TWA and normal Chrome tabs on the same phone.
 *   · Rate: the Play Store page of com.kringapp.app opened from a tap (an intent: link, so Chrome hands it to the Play Store app).
 *     Play's rules: no opinion question before it ("Do you like Kring?"), no reward for it, no forced pop-up, not too often.
 *   · Exit guard: one extra history step under everything, so Back on the Feed shows "Press Back again to exit" first.
 */
export const PLAY_ID = 'com.kringapp.app';
export const PLAY_WEB = `https://play.google.com/store/apps/details?id=${PLAY_ID}`;
/** Chrome on Android opens this in the Play Store app; without the Play Store it falls back to the web page. */
export const PLAY_INTENT = `intent://details?id=${PLAY_ID}#Intent;scheme=market;package=com.android.vending;S.browser_fallback_url=${encodeURIComponent(PLAY_WEB)};end`;

/** 24 Dec: Android shell vc14 adds kv=14 to its start URL and opens Google's own star sheet (Play In-App Review) for this link.
 *  Older shells never get it: they keep the Play Store page. If the shell can't open it, Chrome falls back to the Play web page. */
export const RATE_SHELL_MIN = 14;
export const RATE_INTENT = `intent://rate#Intent;scheme=kringrate;package=${PLAY_ID};S.browser_fallback_url=${encodeURIComponent(PLAY_WEB)};end`;
const KV_KEY = 'kr8_kv';
/** Pure: the shell version in the start URL (?kv=14), 0 when there is none. */
export function kvFromSearch(search: string): number {
  try { const n = parseInt(new URLSearchParams(search || '').get('kv') || '', 10); return n > 0 && n < 1000 ? n : 0; } catch { return 0; }
}
let kvMemo: number | null = null;
export function shellVersion(): number {
  if (kvMemo !== null) return kvMemo;
  let v = 0;
  try { v = parseInt(sessionStorage.getItem(KV_KEY) || '0', 10) || 0; } catch { /* private mode */ }
  if (!v && typeof location !== 'undefined') {
    v = kvFromSearch(location.search);
    if (v) { try { sessionStorage.setItem(KV_KEY, String(v)); } catch { /* private mode */ } }
  }
  kvMemo = v;
  return v;
}
/** tests only */
export function _resetKv(v: number | null = null): void { kvMemo = v; }
const TWA_KEY = 'kr8_twa';
/** Pure: does this launch come from the Android app? */
export function launchedFromTwa(referrer: string, search: string): boolean {
  if (/^android-app:\/\/com\.kringapp\.app\b/i.test(referrer || '')) return true;
  try { return new URLSearchParams(search || '').get('utm_source') === 'twa'; } catch { return false; }
}
let twaMemo: boolean | null = null;
export function isTwa(): boolean {
  if (twaMemo !== null) return twaMemo;
  let on = false;
  try { on = sessionStorage.getItem(TWA_KEY) === '1'; } catch { /* private mode */ }
  if (!on && typeof document !== 'undefined' && typeof location !== 'undefined') {
    on = launchedFromTwa(document.referrer, location.search);
    if (on) { try { sessionStorage.setItem(TWA_KEY, '1'); } catch { /* private mode */ } }
  }
  twaMemo = on;
  return on;
}
/** tests only */
export function _resetTwa(v: boolean | null = null): void { twaMemo = v; }
if (typeof window !== 'undefined') { try { isTwa(); shellVersion(); } catch { /* ignore */ } }   // read the referrer / ?utm_source before anything rewrites the URL

/** Installed Android home-screen app (TWA, or the PWA added to the home screen on Android): Back at the root would close it. */
export function isAndroidApp(ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  if (isTwa()) return true;
  if (!/Android/i.test(ua)) return false;
  try { return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches; } catch { return false; }
}

/** Opens Kring's Play Store page. Call straight from the tap (Chrome launches an app only from a user gesture). */
export function openPlayListing(): void {
  try { location.href = shellVersion() >= RATE_SHELL_MIN ? RATE_INTENT : PLAY_INTENT; } catch { try { window.open(PLAY_WEB, '_blank', 'noopener'); } catch { /* ignore */ } }
}

// ── Rate moment ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Research (RESEARCH.md #2): ask after a happy moment, never at launch or in onboarding (Apple HIG; Apptentive: prompts at launch are
// 50% more likely to end the session), weeks apart, a few times at most, and stop for good once the member taps Rate.
export const RATE_MIN_DAYS = 3;          // used Kring on 3 different days first
export const RATE_CLAIM_MIN_DAYS = 1;    // 24 Dec founder: everyone claiming daily Rings gets the gentle ask (the 30-day gap and 3 asks still hold)
export const RATE_GAP_MS = 30 * 24 * 3600_000;
export const RATE_MAX_ASKS = 3;
export const RATE_EVENT = 'kr8-rate-moment';
export type RateKind = 'liked' | 'board' | 'prize' | 'reply' | 'claim';
export interface RateMemo { days: string[]; asks: number; last: number; done: boolean }
const RATE_KEY = 'kr8_rate';
const bkkDay = (t: number) => new Date(t + 7 * 3600_000).toISOString().slice(0, 10);
export function rateRead(): RateMemo {
  try {
    const v = JSON.parse(localStorage.getItem(RATE_KEY) || 'null');
    if (v && Array.isArray(v.days)) return { days: v.days.filter((d: unknown) => typeof d === 'string').slice(-10), asks: +v.asks || 0, last: +v.last || 0, done: !!v.done };
  } catch { /* private mode */ }
  return { days: [], asks: 0, last: 0, done: false };
}
export function rateWrite(m: RateMemo): void { try { localStorage.setItem(RATE_KEY, JSON.stringify(m)); } catch { /* private mode */ } }
/** Pure: today counted as an active day (max 10 kept). */
export function rateSeenDay(m: RateMemo, now: number): RateMemo {
  const d = bkkDay(now);
  return m.days.includes(d) ? m : { ...m, days: [...m.days, d].slice(-10) };
}
/** Pure: may the rate strip show now? */
export function rateDue(m: RateMemo, now: number, minDays: number = RATE_MIN_DAYS): boolean {
  if (m.done || m.asks >= RATE_MAX_ASKS) return false;
  if (m.days.length < minDays) return false;
  return !m.last || now - m.last >= RATE_GAP_MS;
}
export const rateAsked = (m: RateMemo, now: number): RateMemo => ({ ...m, asks: m.asks + 1, last: now });
export const rateDone = (m: RateMemo): RateMemo => ({ ...m, done: true });
/** Anything in the app can report a happy moment (a reply in chat, a like); the strip decides. Never throws. */
export function rateMoment(kind: RateKind): void { try { window.dispatchEvent(new CustomEvent<RateKind>(RATE_EVENT, { detail: kind })); } catch { /* old browser */ } }

// ── Exit guard (Back on the Feed) ────────────────────────────────────────────────────────────────────────────────────────────
// Research (RESEARCH.md #3): a double-press hint, not a dialog. In a TWA the page cannot see the system Back at the last entry,
// so we keep one "guard" history entry under the app: Back from it lands on the base entry → hint + guard again.
// Chrome's history-manipulation intervention marks a document's entries skippable when it adds one without a new tap, so the
// SECOND Back (no tap in between) skips straight out of the app, which is exactly "press again to exit". Any tap makes the
// entries normal again (the next Back shows the hint again). If a browser does not skip, the second Back within 2 s simply does
// not re-add the guard, so the next Back leaves: the member is never stuck.
export const EXIT_WINDOW_MS = 2000;
const GUARD = 'exitguard';
export interface ExitGuardDeps {
  /** Feed tab, nothing open: Back here would leave the app */
  atRoot: () => boolean;
  /** first Back at the root: show "Press Back again to exit" */
  hint: () => void;
  now?: () => number;
}
let guardOn = false;
export function initExitGuard(d: ExitGuardDeps, enabled: boolean = isAndroidApp()): () => void {
  if (!enabled || guardOn || typeof window === 'undefined') return () => undefined;
  guardOn = true;
  const now = d.now || (() => Date.now());
  let lastHint = 0;
  const st = (): { kr8?: string } | null => { try { return history.state || null; } catch { return null; } };
  const push = () => { try { history.pushState({ kr8: GUARD }, ''); } catch { /* ignore */ } };
  // on (re)load the app may already sit on one of its own steps (tab / sheet / layer / guard): the guard is below those then
  if (!st()?.kr8) push();
  const onPop = () => {
    if (st()?.kr8) return;                     // landed on one of the app's steps (the guard or above): the app handles it
    const t = now();
    if (!d.atRoot()) { push(); return; }       // a screen was still open: the app closes it; keep the guard
    if (t - lastHint < EXIT_WINDOW_MS) { lastHint = 0; return; }   // 2nd press: no guard → the next Back leaves (or Chrome already left)
    lastHint = t;
    d.hint();
    push();
  };
  window.addEventListener('popstate', onPop);
  return () => { window.removeEventListener('popstate', onPop); guardOn = false; };
}
/** tests only */
export function _resetExitGuard(): void { guardOn = false; }
