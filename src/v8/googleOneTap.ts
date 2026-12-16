/**
 * Google One Tap (signin-1tap-5dec, founder 5 Dec): the "Continue as <name>" card from Google Identity Services, so a visitor who
 * is signed in to Google in this browser joins with one tap and never leaves the page (no full-page Google redirect).
 *
 * When it is asked (never on page load; founder: ask at a happy moment):
 *   · on the join sheet (V5SignInSheet), a moment after it opens
 *   · right after the This or That vote, once the join sheet with the pick has settled (TwinJoinSheet)
 * Only for signed-out visitors (both sheets only exist then), only in a real browser: never inside LINE (in-app browser or a LIFF
 * open), Instagram, Facebook, TikTok or other app webviews (Google refuses sign-in there, same rule as the Google button).
 * Cooldowns: Google's own (the g_state cookie / FedCM back-off after a close) are left alone: we never clear them and never
 * re-ask in a loop. On top of that, once the visitor closes the card in this tab, this tab does not ask again.
 *
 * Sign-in: the Google ID token goes to supabase.auth.signInWithIdToken({ provider: 'google', token, nonce }). The nonce is
 * Supabase's documented pattern: Google gets SHA-256(raw) as hex, Supabase gets the raw value and checks the two match.
 * Nothing leaves the page, so ?ref= and kr8_ref (localStorage) are untouched; the app's auth listener takes over exactly as
 * after an email code (card sheet, invite attribution on card save).
 * The "Continue with Google" button stays as the fallback (full redirect).
 */
import { useEffect, useRef } from 'react';
import { inAppBrowser } from './A2HS';
import { isLiffOpen } from './escape';
import { v5Client, v5LogClient } from './v5Live';

/** Public web OAuth client (the same one the Supabase Google provider uses; checked 5 Dec from its authorize redirect). */
export const GOOGLE_WEB_CLIENT_ID = '18981810761-gl0vopv0gitqs4fuqo014g5k81j6ce2f.apps.googleusercontent.com';
export const GIS_SRC = 'https://accounts.google.com/gsi/client';
const TAB_OFF = 'kr8_1tap_off';
const LOAD_MS = 8000;

export type OneTapWhere = 'join' | 'tot';
type Moment = {
  getMomentType?: () => string;
  isDismissedMoment?: () => boolean;
  getDismissedReason?: () => string;
  isSkippedMoment?: () => boolean;
  getSkippedReason?: () => string;
  isNotDisplayed?: () => boolean;
  getNotDisplayedReason?: () => string;
};
export type GisId = {
  initialize(c: Record<string, unknown>): void;
  prompt(cb?: (m: Moment) => void): void;
  cancel(): void;
};
type GoogleWin = { google?: { accounts?: { id?: GisId } } };

export const oneTapClientId = (): string => import.meta.env.VITE_GOOGLE_CLIENT_ID || GOOGLE_WEB_CLIENT_ID;

/** Pure: may One Tap be offered here? googleOn = the build's Google switch (VITE_GOOGLE_ON=1); off = VITE_ONETAP=0 kill switch. */
export function oneTapPlace(o: { googleOn: boolean; off?: boolean; ua: string; search: string }): boolean {
  if (!o.googleOn || o.off) return false;
  if (inAppBrowser(o.ua)) return false;            // LINE / Instagram / Facebook / TikTok / app webviews
  if (isLiffOpen(o.search, o.ua)) return false;    // a LIFF open signs in with LINE, inside LINE
  return true;
}
export function oneTapHere(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return oneTapPlace({ googleOn: import.meta.env.VITE_GOOGLE_ON === '1', off: import.meta.env.VITE_ONETAP === '0', ua: navigator.userAgent, search: window.location.search });
}

const tabOff = (): boolean => { try { return sessionStorage.getItem(TAB_OFF) === '1'; } catch { return false; } };
const setTabOff = () => { try { sessionStorage.setItem(TAB_OFF, '1'); } catch { /* private mode */ } };

function b64url(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** raw goes to Supabase, hashed (hex SHA-256 of raw) goes to Google. */
export async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const raw = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)));
  return { raw, hashed: Array.from(h).map((b) => b.toString(16).padStart(2, '0')).join('') };
}

let gisP: Promise<GisId | null> | null = null;
/** Loads accounts.google.com/gsi/client once (only when a moment asks for it). null = blocked / offline / too slow. */
export function loadGis(): Promise<GisId | null> {
  const w = window as unknown as GoogleWin;
  if (w.google?.accounts?.id) return Promise.resolve(w.google.accounts.id);
  if (gisP) return gisP;
  gisP = new Promise<GisId | null>((ok) => {
    let done = false;
    const end = (v: GisId | null) => { if (done) return; done = true; if (!v) gisP = null; ok(v); };
    const t = window.setTimeout(() => end(null), LOAD_MS);
    let s = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SRC}"]`);
    if (!s) {
      s = document.createElement('script');
      s.src = GIS_SRC;
      s.async = true;
      s.defer = true;
      document.head.appendChild(s);
    }
    s.addEventListener('load', () => { window.clearTimeout(t); end((window as unknown as GoogleWin).google?.accounts?.id ?? null); });
    s.addEventListener('error', () => { window.clearTimeout(t); end(null); });
  });
  return gisP;
}

type Ask = { where: OneTapWhere; before?: () => void; onError?: (code: string) => void };
let cur: Ask | null = null;          // the moment that asked last (the credential belongs to it)
let nonceRaw = '';                   // '' = GIS not initialised with a live nonce
let showing = false;
let selfCancel = false;

async function onCredential(r: { credential?: string } | undefined): Promise<void> {
  showing = false;
  const a = cur;
  const raw = nonceRaw;
  nonceRaw = '';                     // one nonce per token: the next ask initialises again with a fresh one
  if (!r?.credential || !raw) return;
  try { a?.before?.(); } catch { /* never block the sign-in */ }
  v5LogClient('one_tap', 'credential', a?.where);
  try {
    const c = await v5Client();
    const { error } = await c.auth.signInWithIdToken({ provider: 'google', token: r.credential, nonce: raw });
    if (error) throw error;
    v5LogClient('one_tap', 'signed_in', a?.where);   // the app's auth listener does the rest (card sheet, etc.)
  } catch (e) {
    v5LogClient('one_tap', 'fail', `${a?.where || ''}:${String((e as { message?: string })?.message || e).slice(0, 80)}`);
    a?.onError?.('GOOGLE_1TAP');
  }
}

/**
 * Ask Google to show One Tap for this moment. Returns a cancel function (call it when the sheet closes).
 * Does nothing when One Tap is not allowed here, when the visitor already closed it in this tab, or when GIS cannot load.
 */
export function askOneTap(a: Ask): () => void {
  if (!oneTapHere() || tabOff()) return () => undefined;
  let cancelled = false;
  cur = a;
  void (async () => {
    const id = await loadGis();
    if (!id || cancelled || tabOff()) return;
    if (!nonceRaw) {
      const n = await makeNonce();
      if (cancelled) return;
      id.initialize({
        client_id: oneTapClientId(),
        callback: (r: { credential?: string }) => { void onCredential(r); },
        nonce: n.hashed,
        auto_select: false,
        cancel_on_tap_outside: true,
        context: 'signup',
        itp_support: true,             // Safari / iOS: Google's ITP-safe One Tap
        use_fedcm_for_prompt: true,    // Chrome: the browser's own FedCM sheet (Google's current requirement)
      });
      nonceRaw = n.raw;
    }
    if (cancelled || showing) return;
    showing = true;
    selfCancel = false;
    v5LogClient('one_tap', 'ask', a.where);
    id.prompt((m) => {
      try {
        if (m?.isDismissedMoment?.()) {
          showing = false;
          const why = m.getDismissedReason?.() || '';
          if (why === 'credential_returned') return;
          if (!(why === 'cancel_called' && selfCancel)) setTabOff();   // the visitor closed it: no second ask in this tab
          v5LogClient('one_tap', 'dismissed', `${a.where}:${why}`);
        } else if (m?.isSkippedMoment?.() || m?.isNotDisplayed?.()) {
          showing = false;
          setTabOff();                                                     // Google decided not to show (cooldown, no session…)
          v5LogClient('one_tap', 'skipped', `${a.where}:${m.getSkippedReason?.() || m.getNotDisplayedReason?.() || ''}`);
        }
      } catch { /* moment API differs between FedCM and the old prompt */ }
    });
  })();
  return () => {
    cancelled = true;
    if (cur === a) cur = null;
    if (showing) {
      selfCancel = true;
      showing = false;
      try { (window as unknown as GoogleWin).google?.accounts?.id?.cancel(); } catch { /* ignore */ }
    }
  };
}

/**
 * React: ask for One Tap `delayMs` after `on` turns true (the sheet has opened and settled), cancel when it turns false / unmounts.
 * before = runs just before the Google token is exchanged (the same stash the sheet's own Join button makes).
 */
export function useGoogleOneTap(where: OneTapWhere, on: boolean, delayMs: number, before?: () => void, onError?: (code: string) => void): void {
  const b = useRef(before); b.current = before;
  const e = useRef(onError); e.current = onError;
  useEffect(() => {
    if (!on) return;
    let stop: (() => void) | null = null;
    const t = window.setTimeout(() => { stop = askOneTap({ where, before: () => b.current?.(), onError: (c) => e.current?.(c) }); }, delayMs);
    return () => { window.clearTimeout(t); stop?.(); };
  }, [on, where, delayMs]);
}

/** Tests only: forget module state. */
export function _resetOneTap(): void { gisP = null; cur = null; nonceRaw = ''; showing = false; selfCancel = false; }
