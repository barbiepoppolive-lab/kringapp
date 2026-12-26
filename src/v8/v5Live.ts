/**
 * Kring V5 live layer: real Supabase sign-in (Google + email code), member cards, hellos + chat, posts, treats, block/report, PDPA.
 * Everything goes through the kr8_* SECURITY DEFINER RPCs from supabase/migrations/0022 — no direct table writes.
 * Off unless VITE_AUTH_LIVE=1, so the current "Sign-in opens on 1 Dec · join the waitlist" sheet stays the default.
 * supabase-js is lazy-loaded, so the waitlist build never downloads it.
 */
import { clearCardDraft } from './cardDraft';
import { tx } from './tx';
import type { V5LastWeek } from './badges';
import { refAlias } from './refAlias';
import { photoFirst } from './peopleSort';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { initialAvatar, NEUTRAL_IMG } from './v8Data';
import { demoPostAvatar } from './v5DemoAvatars';
import { appBase, lineChannel } from './lineEnv';
import { adminViewActive, adminViewBlocks, guardClient, mirrorActive } from './adminView';
import { mountTestBadge, TEST_AUTH_KEY, testWorldActive } from './testWorld';
import { sharedRead } from './rpcShare';
import { funnelAfterRpc, funnelSignInStart } from './waves/funnel';
import { deviceSeenDue, kr8DeviceId } from './deviceId';
import type { ReelRef, V8ChatMessage, V8ChatThread, V8Deal, V8FeedItem, V8HelloRequest, V8Person } from './v8Data';
import type { TravellerState } from './travellerLogic';
import { postAgo } from './postTime';

const ENV = ((import.meta as unknown as { env?: Record<string, string | undefined> }).env || {}) as Record<string, string | undefined>;
export const V5_AUTH_LIVE = ENV.VITE_AUTH_LIVE === '1';
const SUPA_URL = ENV.VITE_SUPABASE_URL || 'https://pedxoxpammnyfnizljyj.supabase.co';
// Public publishable key (already shipped in v8Data); never a service key.
const SUPA_KEY = ENV.VITE_SUPABASE_ANON_KEY || 'sb_publishable_SaAf7mILfPPpCeAEvj79bA_Vz8JnCBN';

/**
 * Admin Undo (audit P3-11): the last delayed tap is sent when the page closes. supabase-js cannot mark a request keepalive, so this
 * posts the same RPC straight to PostgREST with keepalive: true (the browser finishes it even after the tab is gone).
 */
export async function v5RpcKeepalive(fn: string, args: Record<string, unknown>): Promise<void> {
  if (adminViewBlocks(fn)) return;
  const c = await v5Client();
  const tok = (await c.auth.getSession()).data.session?.access_token;
  await fetch(`${SUPA_URL.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, {
    method: 'POST', keepalive: true,
    headers: { apikey: SUPA_KEY, Authorization: `Bearer ${tok || SUPA_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(args),
  });
}

/** Areas the database accepts (kr8_area_ok). People and posts are shown by area only, never exact location. */
export const V5_AREAS = ['Bangkok', 'Ari', 'Siam', 'Thonglor', 'Ekkamai', 'Phrom Phong', 'Sukhumvit', 'Silom', 'Sathorn', 'Bang Rak',
  'Riverside', 'Talad Noi', 'Yaowarat', 'Chinatown', 'Old Town', 'Ratchada', 'Chatuchak'] as const;
export const V5_LANGS = ['TH', 'EN', 'ZH', 'HI', 'JA', 'KO', 'FR', 'DE', 'ES', 'RU', 'MS', 'ID', 'VI', 'AR'] as const;
export function v5Area(a?: string | null): string {
  return a && (V5_AREAS as readonly string[]).includes(a) ? a : 'Bangkok';
}

/** Plain brand backdrop for a plan posted without a photo (no stock photo pretending to be the member's). */
export const V5_PLAN_BG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='400' height='700'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#2A2A8C'/><stop offset='1' stop-color='#15131F'/></linearGradient></defs><rect width='400' height='700' fill='url(#g)'/><circle cx='330' cy='120' r='90' fill='#5B6CFF' opacity='0.35'/><circle cx='70' cy='560' r='120' fill='#FF5A6B' opacity='0.18'/></svg>");

/** Where the sign-in is kept. The View-as-member frame (?mirror=1) uses its own key, so its lock and cross-tab channel never
 *  meet the admin page's own sign-in (same site, same browser). */
export const MIRROR_AUTH_KEY = 'kr8-mirror-auth';
export function v5AuthKey(): string { return mirrorActive() ? MIRROR_AUTH_KEY : testWorldActive() ? TEST_AUTH_KEY : 'kr8-v5-auth'; }

/**
 * Admin "View as member": signs a mirror account in WITHOUT storing anything (a throwaway client, no storage, no auto refresh)
 * and returns the session exactly as supabase-js keeps it, for the phone frame's own in-memory storage. The e-mail and the
 * one-time password come from kr8_admin_mirror_signin (admins only, 0110); nothing secret is in the app.
 */
export async function v5MirrorSession(email: string, password: string): Promise<string> {
  const m = await import('@supabase/supabase-js');
  const mod = (typeof m?.createClient === 'function' ? m : (m as unknown as { default?: typeof m })?.default) as typeof m;
  const c = mod.createClient(SUPA_URL, SUPA_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'kr8-mirror-mint' } });
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new Error(error?.message || 'NO_SESSION');
  return JSON.stringify(data.session);
}

/**
 * 20 Nov (founder could not see the preview signed in on his laptop): ONLY in the /app-preview/ build, a one-time sign-in
 * link `/app-preview/?pk=<token_hash>` (made by Kring for the founder, single use, expires in 1 hour) signs that browser in
 * with verifyOtp, then the parameter is removed from the address bar. The live /app/ build ignores it.
 */
async function previewLinkSignIn(cl: SupabaseClient): Promise<void> {
  try {
    const base = (import.meta.env.BASE_URL || '/');
    if (typeof window === 'undefined' || !/app-preview/.test(base)) return;
    const u = new URL(window.location.href);
    const th = u.searchParams.get('pk');
    if (!th || !/^[A-Za-z0-9_-]{20,128}$/.test(th)) return;
    u.searchParams.delete('pk');
    window.history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
    await cl.auth.verifyOtp({ token_hash: th, type: 'magiclink' });
  } catch { /* an expired or used link just leaves the visitor signed out */ }
}

let clientP: Promise<SupabaseClient> | null = null;
export function v5Client(): Promise<SupabaseClient> {
  if (!clientP) {
    // T-301 (T301-003, iPhone WebKit "undefined is not an object (evaluating 'e.createClient')"): the lazy chunk can come back as
    // a wrapper whose real exports sit on .default (interop / a stale cached chunk). Take createClient from either place, and
    // never cache a failed load, so the next call (inbox, feed, …) loads it again instead of failing for the whole visit.
    const p = import('@supabase/supabase-js').then((m) => {
      const mod = (typeof m?.createClient === 'function' ? m : (m as unknown as { default?: typeof m })?.default) as typeof m | undefined;
      if (!mod || typeof mod.createClient !== 'function') throw new V5Error('NETWORK');
      // 17 Nov admin view: the client refuses every write / log call while the admin view is on (adminView.ts)
      const cl = mod.createClient(SUPA_URL, SUPA_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: !mirrorActive(), flowType: 'pkce', storageKey: v5AuthKey() },
      });
      return previewLinkSignIn(cl).then(() => guardClient(cl));
    });
    clientP = p;
    p.catch(() => { if (clientP === p) clientP = null; });
  }
  return clientP;
}

/** Public storage object link (Ask BKK photos and GIFs live in the public kr8-ask bucket, 0057). */
export function v5PublicObjectUrl(bucket: string, path: string): string {
  return viaEdgeUrls(`${SUPA_URL.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`);
}
/** Error codes the UI turns into friendly 6-language messages. */
export class V5Error extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
    // 0093: a new member tried to post / chat before the face check → the app opens the 3-second check
    if (code === 'VERIFY_FIRST' && typeof window !== 'undefined') { try { window.dispatchEvent(new CustomEvent('kr8-verify-first')); } catch { /* ignore */ } }
  }
}
function codeOf(e: unknown): string {
  const msg = String((e as { message?: string })?.message ?? e ?? '');
  const m = msg.match(/KR8_([A-Z_]+)/);
  if (m) return m[1];
  if (/failed to fetch|network|load failed|fetch failed|timeout|ERR_INTERNET/i.test(msg)) return 'NETWORK';
  if (/JWT|jwt expired|not authenticated|permission denied/i.test(msg)) return 'SIGN_IN';
  return 'UNKNOWN';
}
/** m214: a like / Reel post may finish a first-visit step, so the steps card re-reads itself (see onboard.ts) */
const ONB_POKE = new Set(['kr8_toggle_like', 'kr8_like', 'kr8_create_reel_v2', 'kr8_create_reel']);
function onbPokeAfter(fn: string) {
  if (!ONB_POKE.has(fn) || typeof window === 'undefined') return;
  try { window.dispatchEvent(new CustomEvent('kr8-onb-poke', { detail: fn })); } catch { /* old browser */ }
}
function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  return sharedRead(fn, args, () => rpcRaw<T>(fn, args));   // K-006: identical reads a few seconds apart share one request
}
async function rpcRaw<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new V5Error('OFFLINE');
  const c = await v5Client();
  let res;
  try {
    res = await c.rpc(fn, args);
  } catch (e) {
    throw new V5Error(codeOf(e));
  }
  if (res.error) throw new V5Error(codeOf(res.error));
  onbPokeAfter(fn);
  funnelAfterRpc(fn, v5LogClient);   // 8 Dec waves: funnel steps ride on the existing client events
  return viaEdgeUrls(res.data) as T;
}
/** Public bucket photos (partner/venue pictures) are shown through kringapp.com/media/pub/ (Cloudflare cache), never straight
 *  from Supabase storage (16 Nov egress fix). Only on kringapp.com / preview hosts, where that route exists. */
const PUB_PREFIX = `${SUPA_URL.replace(/\/$/, '')}/storage/v1/object/public/`;
const EDGE_HOST = typeof location !== 'undefined' && /(^|\.)kringapp\.com$|\.pages\.dev$/.test(location.hostname);
export function viaEdgeUrls<T>(v: T): T {
  if (!EDGE_HOST || v == null) return v;
  if (typeof v === 'string') return (v.startsWith(PUB_PREFIX) && /^kr8-venue-photos\//.test(v.slice(PUB_PREFIX.length)) ? `/media/pub/${v.slice(PUB_PREFIX.length)}` : v) as T;
  if (Array.isArray(v)) return v.map((x) => viaEdgeUrls(x)) as T;
  if (typeof v === 'object') { const o: Record<string, unknown> = {}; for (const [k, x] of Object.entries(v as Record<string, unknown>)) o[k] = typeof x === 'string' && x.length > 300 ? x : viaEdgeUrls(x); return o as T; }
  return v;
}
/**
 * Supabase egress (16 Nov): member photos are stored inline (data: images up to ~110 KB each) and came back inside every feed,
 * People and inbox response, again on every refresh (the inbox every 5-30 s). Now a photo is downloaded once per phone visit:
 * repeat calls ask PostgREST for every column except the photo ones (?select=...) and reuse the photo already here. A row from
 * someone new, an error, or 15 minutes passing → one normal full call (so a changed photo still shows up).
 */
type PhotoSpec = { id: string; photo: string };
const photoCache = new Map<string, string | null>();
const lastFull: Record<string, number> = {};
const FULL_EVERY_MS = 15 * 60_000;
function rpcLite<T>(fn: string, args: Record<string, unknown>, cols: string[], specs: PhotoSpec[]): Promise<T[]> {
  return sharedRead(fn, args, () => rpcLiteRaw<T>(fn, args, cols, specs));   // K-006: one request for identical reads at once
}
async function rpcLiteRaw<T>(fn: string, args: Record<string, unknown>, cols: string[], specs: PhotoSpec[]): Promise<T[]> {
  const key = (sp: PhotoSpec, r: Record<string, unknown>) => `${fn}:${sp.photo}:${String(r[sp.id] ?? '')}`;
  if (Date.now() - (lastFull[fn] || 0) < FULL_EVERY_MS && !(typeof navigator !== 'undefined' && navigator.onLine === false)) {
    try {
      const c = await v5Client();
      const res = await c.rpc(fn, args).select(cols.filter((x) => !specs.some((sp) => sp.photo === x)).join(','));
      const rows = viaEdgeUrls(res.data || null) as Record<string, unknown>[] | null;
      if (!res.error && Array.isArray(rows) && rows.every((r) => specs.every((sp) => !r[sp.id] || photoCache.has(key(sp, r))))) {
        return rows.map((r) => { const o = { ...r }; for (const sp of specs) o[sp.photo] = r[sp.id] ? photoCache.get(key(sp, r)) ?? null : null; return o as T; });
      }
    } catch { /* fall back to the full call */ }
  }
  const rows = await rpcRaw<T[]>(fn, args);
  lastFull[fn] = Date.now();
  for (const r of (rows || []) as Record<string, unknown>[]) for (const sp of specs) if (r[sp.id]) photoCache.set(key(sp, r), (r[sp.photo] as string | null) ?? null);
  return rows || [];
}
export function v5ErrCode(e: unknown): string {
  return e instanceof V5Error ? e.code : codeOf(e);
}

// ─────────────── auth ───────────────
export async function v5Session(): Promise<Session | null> {
  const c = await v5Client();
  const { data } = await c.auth.getSession();
  return data.session;
}
export async function v5OnAuth(cb: (s: Session | null) => void): Promise<() => void> {
  const c = await v5Client();
  const { data } = c.auth.onAuthStateChange((_ev, s) => cb(s));
  return () => data.subscription.unsubscribe();
}
/** True only when the Supabase project has the Google provider switched on. */
export async function v5GoogleEnabled(): Promise<boolean> {
  try {
    const r = await fetch(`${SUPA_URL}/auth/v1/settings`, { headers: { apikey: SUPA_KEY } });
    if (!r.ok) return false;
    const j = (await r.json()) as { external?: { google?: boolean } };
    return j?.external?.google === true;
  } catch {
    return false;
  }
}
function returnUrl(): string {
  return typeof window === 'undefined' ? '' : window.location.origin + window.location.pathname;
}
/** 'redirect' = browser is leaving for Google; 'GOOGLE_OFF' = provider not switched on yet (use the email code). */
export async function v5SignInGoogle(backTo?: string): Promise<'redirect' | 'GOOGLE_OFF' | 'NETWORK'> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'NETWORK';
  if (!(await v5GoogleEnabled())) return 'GOOGLE_OFF';
  funnelSignInStart(v5LogClient, 'google');
  const c = await v5Client();
  const { error } = await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: backTo || returnUrl(), queryParams: { prompt: 'select_account' } } });
  if (error) return /not enabled|unsupported provider|provider is not/i.test(error.message) ? 'GOOGLE_OFF' : 'NETWORK';
  return 'redirect';
}
/** If Google sent the user back with an error (e.g. provider still off), read it once and clean the URL. */
export function v5TakeOAuthError(): string | null {
  if (typeof window === 'undefined') return null;
  const all = new URLSearchParams(window.location.search + '&' + window.location.hash.replace(/^#/, ''));
  const desc = all.get('error_description') || all.get('error');
  if (!desc) return null;
  try {
    window.history.replaceState(null, '', returnUrl());
  } catch {
    // ignore
  }
  return /not enabled|unsupported provider/i.test(desc) ? (/line/i.test(desc) ? 'LINE_OFF' : 'GOOGLE_OFF') : 'OAUTH';
}
export async function v5SendCode(email: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new V5Error('OFFLINE');
  const c = await v5Client();
  const { error } = await c.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true, emailRedirectTo: returnUrl() } });
  if (error) throw new V5Error(error.status === 429 ? 'RATE' : /fetch|network/i.test(error.message) ? 'NETWORK' : 'OTP_SEND');
}
export async function v5VerifyCode(email: string, code: string): Promise<void> {
  const c = await v5Client();
  const { error } = await c.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
  // Supabase answers "otp_expired" for both a wrong and an old code, so the message covers both
  if (error) throw new V5Error(error.status === 429 ? 'RATE' : /fetch|network/i.test(error.message) ? 'NETWORK' : 'BAD_CODE');
}
// ─────────────── LINE Login (T-205) ───────────────
// LINE web login with PKCE + state + nonce → /app/line-callback.html → Edge Function `line-auth` checks the LINE token
// and returns a one-time token_hash → verifyOtp gives a normal Supabase session. Only shown when the build has
// VITE_LINE_CHANNEL_ID (public; the channel secret lives only in the function).
export const v5LineOn = (): boolean => /^\d{6,12}$/.test(lineChannel());
const LINE_KEY = 'kr8_line_login';
export const LINE_PREFILL_KEY = 'kr8_line_prefill';
export function v5LineCallbackUrl(): string {
  return `${window.location.origin}${appBase()}line-callback.html`;
}
function b64url(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const randomToken = (n: number) => b64url(crypto.getRandomValues(new Uint8Array(n)));
/** 'redirect' = the browser is leaving for LINE; 'LINE_OFF' = this build has no LINE channel (use the email code). */
/** link = true (0066): add LINE to the account that is signed in now (no new account; refused if that LINE is another account). */
let lineStarting: Promise<'redirect' | 'LINE_OFF' | 'NETWORK'> | null = null;
/** how long the sign-in waits for the server to keep the attempt (m477) before it simply goes on */
export const LINE_START_MS = 1500;
export function v5SignInLine(link = false, backTo?: string): Promise<'redirect' | 'LINE_OFF' | 'NETWORK'> {
  // a second tap while the first is still on its way must not make a second attempt
  if (!lineStarting) lineStarting = startLine(link, backTo).finally(() => { lineStarting = null; });
  return lineStarting;
}
async function startLine(link: boolean, backTo?: string): Promise<'redirect' | 'LINE_OFF' | 'NETWORK'> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'NETWORK';
  if (!v5LineOn()) return 'LINE_OFF';
  if (!link) funnelSignInStart(v5LogClient, 'line');
  // the recruiter code rides in `state` too ("<random>.<ref>"), so it survives a hand-over to another browser (13 Nov funnel fix)
  let ref = '';
  try { ref = localStorage.getItem('kr8_ref') || ''; } catch { /* private mode */ }
  const state = randomToken(24) + (/^[a-z0-9_-]{3,40}$/.test(ref) ? '.' + ref : ''), nonce = randomToken(24), verifier = randomToken(48);
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  // localStorage, not sessionStorage: LINE may hand back to a new tab of the same browser
  localStorage.setItem(LINE_KEY, JSON.stringify({ state, nonce, verifier, back: backTo ?? window.location.pathname + window.location.search, t: Date.now(), ...(link ? { link: true } : {}) }));
  // m477: LINE often comes back in another browser, which has none of this, so the server keeps it too (10 minutes, one use).
  // Old database, offline or slow → sign-in goes on exactly as before (same browser only).
  if (!link) {
    await Promise.race([
      rpcRaw<boolean>('kr8_line_start', { p_state: state, p_nonce: nonce, p_verifier: verifier }).catch(() => false),
      new Promise((ok) => setTimeout(ok, LINE_START_MS)),
    ]);
  }
  const q = new URLSearchParams({ response_type: 'code', client_id: lineChannel(), redirect_uri: v5LineCallbackUrl(), state, scope: 'openid profile email',
    nonce, code_challenge: challenge, code_challenge_method: 'S256',
    // 16 Nov dings: LINE offers "add Kring as a friend" on the sign-in screen (needs the OA linked to this Login channel),
    // so LINE members can get their dings as LINE messages
    bot_prompt: 'normal' });   // 3 Dec (funnel audit fix 2): the add-friend choice sits inside the consent screen, one screen fewer
  window.location.assign(`https://access.line.me/oauth2/v2.1/authorize?${q.toString()}`);
  return 'redirect';
}
/** m477: the sign-in came back in another browser: the person says it is them before anything is signed in */
export interface LineConfirm { tokenHash: string; name: string; picture: string | null; back: string }
/** what went wrong, for the callback page: `old` = the same browser, but too late; `link` = adding LINE to an account */
export type LineError = Error & { code?: string; old?: boolean; link?: boolean };
const lineErr = (code: string, more: { old?: boolean; link?: boolean } = {}) => Object.assign(new V5Error(code), more);
async function lineSession(tokenHash: string, name: string, picture: string | null): Promise<void> {
  const c = await v5Client();
  const v = await c.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
  if (v.error) throw new V5Error('LINE_FAIL');
  try { localStorage.setItem(LINE_PREFILL_KEY, JSON.stringify({ name, picture })); } catch { /* private mode */ }
}
/** "Continue as <name>?" → Continue */
export async function v5LineContinue(c: LineConfirm): Promise<string> {
  await lineSession(c.tokenHash, c.name, c.picture);
  return c.back;
}
/** On /app/line-callback.html: checks state, asks `line-auth`, signs in. Returns where to go next, or (another browser)
 *  what to confirm first. Throws V5Error codes. */
export async function v5FinishLine(search: string): Promise<string | LineConfirm> {
  const q = new URLSearchParams(search);
  let saved: { state?: string; nonce?: string; verifier?: string; back?: string; t?: number; link?: boolean } = {};
  try { saved = JSON.parse(localStorage.getItem(LINE_KEY) || '{}'); } catch { saved = {}; }
  localStorage.removeItem(LINE_KEY);   // one use
  const back = saved.back && saved.back.startsWith(appBase()) ? saved.back : appBase();
  const ref = v5RefFromLineState(q.get('state'));   // keep the recruiter code on this phone whatever happens next
  if (q.get('error')) throw lineErr('LINE_CANCEL', { link: !!saved.link });
  const code = q.get('code') || '', state = q.get('state') || '';
  const known = !!saved.state && state === saved.state;
  if (known && code && (!saved.t || Date.now() - saved.t > 10 * 60_000)) throw lineErr('LINE_STATE', { old: true, link: !!saved.link });
  // a state this browser does not know: the server may (m477). Only ever for a state shaped like ours.
  if (code && !known && /^[A-Za-z0-9_-]{32}(\.[a-z0-9_-]{3,40})?$/.test(state)) {
    const cl = await v5Client();
    const { data, error } = await cl.functions.invoke('line-auth', { body: { code, redirect_uri: v5LineCallbackUrl(), state } });
    const r = data as { token_hash?: string; name?: string; picture?: string | null } | null;
    if (error || !r?.token_hash) {
      const ctx = (error as { context?: Response } | null)?.context;
      const body = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) as { error?: string } | null : null;
      // LINE_BAD_REQUEST = a function from before m477 (it wants the verifier): the old "expired" answer
      throw lineErr(body?.error === 'LINE_STATE' || body?.error === 'LINE_BAD_REQUEST' ? 'LINE_STATE' : 'LINE_FAIL');
    }
    return { tokenHash: r.token_hash, name: (r.name || '').slice(0, 100), picture: r.picture || null, back: ref ? `${appBase()}?ref=${encodeURIComponent(ref)}` : appBase() };
  }
  if (!code || !known) throw lineErr('LINE_STATE');
  const c = await v5Client();
  if (saved.link) {   // 0066: add LINE to the signed-in account; the function reads who is signed in from the session token
    const { data: s } = await c.auth.getSession();
    if (!s.session) throw new V5Error('SIGN_IN');
    const { data, error } = await c.functions.invoke('line-auth', { body: { link: true, code, redirect_uri: v5LineCallbackUrl(), code_verifier: saved.verifier, nonce: saved.nonce } });
    const r = data as { linked?: boolean; error?: string } | null;
    if (error || !r?.linked) {
      const ctx = (error as { context?: Response } | null)?.context;
      const body = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) as { error?: string } | null : null;
      throw lineErr(body?.error === 'LINE_TAKEN' ? 'LINE_TAKEN' : body?.error === 'LINE_OTHER' ? 'LINE_OTHER' : 'LINE_FAIL', { link: true });
    }
    return back;
  }
  const { data, error } = await c.functions.invoke('line-auth', { body: { code, redirect_uri: v5LineCallbackUrl(), code_verifier: saved.verifier, nonce: saved.nonce } });
  const r = data as { token_hash?: string; name?: string; picture?: string | null } | null;
  if (error || !r?.token_hash) throw new V5Error('LINE_FAIL');
  await lineSession(r.token_hash, r.name || '', r.picture || null);
  return back;
}
/** "<random>.<ref>" → ref; also stores it as this phone's recruiter code if none is stored yet. */
export function v5RefFromLineState(state: string | null): string {
  const m = /\.([a-z0-9_-]{3,40})$/.exec(state || '');
  if (!m) return '';
  try { if (!localStorage.getItem('kr8_ref')) localStorage.setItem('kr8_ref', m[1]); } catch { /* private mode */ }
  return m[1];
}
/** Recruiter code this phone arrived with (?ref=), or ''. */
export function v5StoredRef(): string {
  try { return localStorage.getItem('kr8_ref') || ''; } catch { return ''; }
}
/** Name + picture from LINE for a new member card (read once). */
export function v5TakeLinePrefill(): { name: string; picture: string | null } | null {
  try {
    const raw = localStorage.getItem(LINE_PREFILL_KEY);
    if (!raw) return null;
    localStorage.removeItem(LINE_PREFILL_KEY);
    const j = JSON.parse(raw) as { name?: string; picture?: string | null };
    return { name: (j.name || '').slice(0, 30), picture: j.picture && /^https:\/\//.test(j.picture) ? j.picture : null };
  } catch {
    return null;
  }
}
// ─────────────── phone dings (push, 0059) ───────────────
/** Stores this phone's push subscription for the signed-in member (kr8_push_subscribe: own rows only, push services only). */
export async function v5PushSubscribe(endpoint: string, p256dh: string, auth: string, ua: string): Promise<void> {
  if (testWorldActive()) return;   // Kring Test: this phone's dings stay with the real account (the server refuses too, m341)
  await rpc('kr8_push_subscribe', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth, p_ua: ua.slice(0, 160) });
}
/** Forgets this phone for the signed-in member (kr8_push_unsubscribe deletes only the member's own row). */
export async function v5PushUnsubscribe(endpoint: string): Promise<void> {
  await rpc('kr8_push_unsubscribe', { p_endpoint: endpoint });
}

// ─────────────── sign-in hand-off to the phone's real browser (0059, /api/handoff) ───────────────
/** A one-time code (3 min, one use) that signs this member in on the page opened in Chrome / Safari. null when signed out. */
export async function v5HandoffCreate(): Promise<string | null> {
  if (!(await v5Session().catch(() => null))) return null;
  const code = await rpc<string>('kr8_handoff_create').catch(() => null);
  return code && /^[0-9a-f]{64}$/.test(code) ? code : null;
}
/** On start: ?ho=<code> (arrived from an in-app browser) → signed in here. The code leaves the address bar at once.
 *  'signed-in' | 'had-session' | 'none' | 'failed' (expired / used: the member just signs in as usual). */
export async function v5HandoffBoot(f: typeof fetch = fetch): Promise<'signed-in' | 'had-session' | 'none' | 'failed'> {
  if (typeof window === 'undefined') return 'none';
  const u = new URL(window.location.href);
  const code = u.searchParams.get('ho');
  if (!code) return 'none';
  u.searchParams.delete('ho');
  u.searchParams.delete('kr_esc');
  try { window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash); } catch { /* ignore */ }
  if (!/^[0-9a-f]{64}$/.test(code)) return 'failed';
  if (await v5Session().catch(() => null)) return 'had-session';
  try {
    const r = await f('/api/handoff', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
    const j = (await r.json().catch(() => null)) as { token_hash?: string } | null;
    if (!r.ok || !j?.token_hash) return 'failed';
    const v = await (await v5Client()).auth.verifyOtp({ token_hash: j.token_hash, type: 'email' });
    return v.error ? 'failed' : 'signed-in';
  } catch {
    return 'failed';
  }
}

/** 0077 admin view: true only when the signed-in account is an admin (decided on the server). Never throws. */
export const v5AdminViewOk = () => rpc<boolean>('kr8_admin_view_ok').then((v) => v === true).catch(() => false);
export interface V5PendingReel { id: string; author_id: string; author_name: string; body: string | null; video_path: string; poster_path: string; created_at: string }
/** Admin view: Reels waiting for review (kr8_admin_reels, admin-only on the server). */
export const v5AdminPendingReels = async () => (await rpc<V5PendingReel[]>('kr8_admin_reels', { p_status: 'pending', p_limit: 100 })) || [];

export async function v5SignOut(): Promise<void> {
  clearCardDraft();   // what was typed on the card step goes with the account
  const c = await v5Client();
  await c.auth.signOut().catch(() => undefined);
}

// ─────────────── member card ───────────────
export interface V5Card {
  first_name: string;
  photo: string | null;
  /** m477: the owner's card photo that others can't see until the face check (only kr8_me sends it) */
  photo_wait?: string | null;
  photo_wait_reason?: string | null;
  /** the waiting photo was checked and not published: ask once for a new one */
  photo_redo?: boolean;
  langs: string[];
  bio: string;
  area: string;
  who: 'local' | 'traveller';
  here_until: string | null;
  verified: boolean;
  ig_handle?: string | null;
  terms_accepted_at?: string | null;
  terms_version?: string | null;
  interests?: string[];
  /** optional, the member's own choice; show_gender = on their card for others */
  gender?: string | null;
  show_gender?: boolean | null;
  /** 0090: Instagram / TikTok on my card for others (default on); while off the handles are kept in *_hidden */
  show_socials?: boolean | null;
  ig_handle_hidden?: string | null;
  tiktok_handle_hidden?: string | null;
  /** m256: what the member is open to ('friends' | 'chat' | 'more'); null = never answered */
  open_to?: string[] | null;
}
export interface V5Me {
  card: V5Card | null;
  hellos_today: number;
  posts: number;
  answers_today: number;
  blocked: string[];
}
export const v5Me = () => rpc<V5Me>('kr8_me');
// Recruiter link kringapp.com/app/?ref=<code> and channel link ?src=<code> (hostel stand cards, ads). The first code seen
// on this phone is kept (localStorage survives the email-code sign-in) and saved on the member card once.
const ATTR = [
  { q: 'ref', key: 'kr8_ref', re: /^[A-Za-z0-9_-]{3,40}$/, fn: 'kr8_set_ref' },
  { q: 'src', key: 'kr8_src', re: /^[A-Za-z0-9_-]{2,40}$/, fn: 'kr8_set_src' },
] as const;
export function v5CaptureAttribution(search: string) {
  try {
    const qs = new URLSearchParams(search);
    for (const a of ATTR) {
      const v0 = qs.get(a.q);
      const v = a.q === 'ref' && v0 ? refAlias(v0) : v0;   // ?ref=oc -> otop_oc (refAlias.ts)
      if (v && a.re.test(v) && (!localStorage.getItem(a.key) || (a.q === 'ref' && /^host-/.test(localStorage.getItem(a.key) || '') && !/^host-/.test(v)))) localStorage.setItem(a.key, v.toLowerCase());   // a real friend's link beats a host-of-the-week code
    }
  } catch { /* private mode */ }
}
v5CaptureAttribution(typeof location === 'undefined' ? '' : location.search);
export const v5SetRef = (code: string) => rpc<string>('kr8_set_ref', { p_code: code });
/** Sends stored codes once the member has a card; the server keeps the first one. Never blocks sign-in or the card. */
export async function v5SyncAttribution() {
  for (const a of ATTR) {
    try {
      const v = localStorage.getItem(a.key);
      if (!v || localStorage.getItem(a.key + '_sent') === v) continue;
      await rpc<string | null>(a.fn, { p_code: v });
      localStorage.setItem(a.key + '_sent', v);
    } catch { /* not signed in / no card yet: try again next time */ }
  }
}
export const v5SaveCard = async (c: { first_name: string; langs: string[]; bio: string; area: string; who: 'local' | 'traveller'; photo?: string | null; age_ok: boolean }) => {
  const me = await rpc<V5Me>('kr8_save_card', { p_first_name: c.first_name, p_langs: c.langs, p_bio: c.bio, p_area: v5Area(c.area), p_who: c.who, p_photo: c.photo || null, p_age_ok: c.age_ok });
  await v5SyncAttribution();
  return me;
};
/** Locals-board rewards start (kr8_settings.reward_start_at, D-11NOV-G). Internal date; read once per session. */
export const V5_REWARD_START_FALLBACK = Date.parse('2026-11-17T00:00:00+07:00');   // Q: matches kr8_settings.reward_start_at (17 Nov 2026)
let rewardStartP: Promise<number> | null = null;
export function v5RewardStart(): Promise<number> {
  if (!rewardStartP) {
    rewardStartP = rpc<string>('kr8_reward_start')
      .then((v) => { const t = Date.parse(v); return Number.isFinite(t) ? t : V5_REWARD_START_FALLBACK; })
      .catch(() => { rewardStartP = null; return V5_REWARD_START_FALLBACK; });
  }
  return rewardStartP;
}
export const v5SetHere = (on: boolean) => rpc<void>('kr8_set_here', { p_on: on });

// ─────────────── people / feed / treats ───────────────
interface PersonRow { user_id: string; first_name: string; photo: string | null; langs: string[]; bio: string; area: string; who: 'local' | 'traveller'; here: boolean; verified: boolean }
export async function v5People(): Promise<V8Person[]> {
  const rows = await rpcLite<PersonRow>('kr8_people', { p_limit: adminViewActive() ? 200 : 60 }, ['user_id', 'first_name', 'photo', 'langs', 'bio', 'area', 'who', 'here', 'verified'], [{ id: 'user_id', photo: 'photo' }]);
  const list: V8Person[] = photoFirst((rows || []).map((r) => ({
    id: r.user_id,
    name: r.first_name,
    langs: (r.langs || []).join(' · '),
    langCodes: r.langs || [],
    who: r.who,
    online: r.here === true,
    verified: r.verified === true, // only ever true when the team set it
    img: r.photo || NEUTRAL_IMG,
    hook: r.bio || '',
    tags: '',
    area: r.area,
    here: r.here === true,
  })));
  // 0170 (revamp Phase 1): interest tags + Reel counts for the cards; additive, the list still shows if this call fails
  for (const p of list) if (p.img && p.img !== NEUTRAL_IMG) pplPhotos.set(p.id, p.img);
  // m256 (People tab Variant B): the same one call also brings gender, Open to, "new this week" and "active now"; falls back to the old call
  try {
    const ids = list.map((p) => p.id).filter((id) => /^[0-9a-f-]{36}$/.test(id)).slice(0, 200);
    if (ids.length) {
      type Ex = { user_id: string; interests: string[] | null; reels: number | null; badges?: string[] | null; last_rank?: number | null;
        gender?: string | null; open_to?: string[] | null; is_new?: boolean | null; active?: boolean | null };
      const ex = await rpcRaw<Ex[] | null>('kr8_people_extras2', { p_ids: ids })
        .catch(() => rpcRaw<Ex[] | null>('kr8_people_extras', { p_ids: ids }));
      const by = new Map((ex || []).map((e) => [e.user_id, e] as const));
      for (const p of list) {
        const e = by.get(p.id);
        if (e) {
          p.interests = e.interests || []; p.reels = e.reels ?? 0; p.badges = e.badges || []; p.lastRank = e.last_rank ?? null;
          p.gender = e.gender ?? null; p.openTo = e.open_to || []; p.isNew = e.is_new === true;
          if (e.active === true) p.online = true;
        }
      }
    }
  } catch { /* the cards simply show without tags */ }
  return list;
}
/** m257 (People tab Variant B, founder fix 2): every People filter runs on the server over ALL listable members, 60 a page.
 *  A photo is sent only for someone this phone has not shown yet (p_have), so a filter change stays small. */
const pplPhotos = new Map<string, string>();
export interface PeopleFind {
  show?: string; online?: boolean; more?: boolean; isNew?: boolean; clips?: boolean; near?: boolean;
  lang?: string; int?: string; q?: string; qInts?: string[]; who?: string;
}
type FindRow = PersonRow & { interests: string[] | null; reels: number | null; badges: string[] | null; last_rank: number | null;
  gender: string | null; open_to: string[] | null; is_new: boolean | null; active: boolean | null; total: number | null };
/** m304 (5 Dec): the People filters a signed-out visitor can use (kr8_people_peek). The rest are sign-in only. */
export const PEEK_FILTERS = ['who', 'lang', 'int', 'isNew', 'q'] as const;
type PeekRow = { user_id: string; first_name: string; photo: string | null; area: string | null; langs: string[] | null; who: 'local' | 'traveller';
  verified: boolean | null; interests: string[] | null; gender: string | null; is_new: boolean | null };
/** m304 (5 Dec live bug): People for signed-OUT visitors. kr8_people_find2 is members-only (401 for a visitor, so the tab stayed on
 *  "Loading people…"); kr8_people_peek returns public card fields only (no bio, no online, no totals), face-checked members only. */
export async function v5PeoplePeek(f: PeopleFind, offset = 0, limit = 60): Promise<{ list: V8Person[]; total: number }> {
  const have = [...pplPhotos.keys()].slice(0, 400);
  const rows = (await rpcRaw<PeekRow[] | null>('kr8_people_peek', {
    p_who: f.who || null, p_lang: f.lang || null, p_int: f.int || null, p_new: !!f.isNew,
    p_q: f.q || null, p_q_ints: f.qInts && f.qInts.length ? f.qInts.slice(0, 20) : null,
    p_limit: Math.min(60, limit), p_offset: Math.min(600, Math.max(0, offset)), p_have: have,
  })) || [];
  for (const r of rows) if (r.photo) pplPhotos.set(r.user_id, r.photo);
  const list: V8Person[] = rows.map((r) => ({
    id: r.user_id, name: r.first_name, langs: (r.langs || []).join(' · '), langCodes: r.langs || [], who: r.who,
    online: false, verified: r.verified === true, img: r.photo || pplPhotos.get(r.user_id) || NEUTRAL_IMG,
    hook: '', tags: '', area: r.area || '', here: false, interests: r.interests || [], reels: 0,
    badges: [], lastRank: null, gender: r.gender ?? null, openTo: [], isNew: r.is_new === true,
  }));
  // no totals for visitors: a full page means "there may be more" (the next page is asked for on scroll; offset is capped at 600)
  return { list, total: offset + list.length + (list.length >= Math.min(60, limit) && offset + list.length < 660 ? 1 : 0) };
}
export async function v5PeopleFind(f: PeopleFind, offset = 0, limit = 60, only?: string[]): Promise<{ list: V8Person[]; total: number }> {
  if (!(await v5Session().catch(() => null))) return v5PeoplePeek(f, offset, limit);   // m304: signed-out visitor
  const have = [...pplPhotos.keys()].slice(0, 400);
  // m276 (30 Nov): kr8_people_find2 = same filters, face-checked first, stable paging order; falls back to the old call
  const args = {
    p_show: f.show || null, p_online: !!f.online, p_more: !!f.more, p_new: !!f.isNew, p_clips: !!f.clips, p_near: !!f.near,
    p_lang: f.lang || null, p_int: f.int || null, p_q: f.q || null, p_q_ints: f.qInts && f.qInts.length ? f.qInts : null, p_who: f.who || null,
    p_have: have, p_limit: limit, p_offset: offset,
    ...(only ? { p_only: only } : {}),
  };
  const rows = (await rpcRaw<FindRow[] | null>('kr8_people_find2', args).catch(() => rpcRaw<FindRow[] | null>('kr8_people_find', args))) || [];
  for (const r of rows) if (r.photo) pplPhotos.set(r.user_id, r.photo);
  const list: V8Person[] = rows.map((r) => ({
    id: r.user_id, name: r.first_name, langs: (r.langs || []).join(' · '), langCodes: r.langs || [], who: r.who,
    online: r.here === true || r.active === true, verified: r.verified === true, img: r.photo || pplPhotos.get(r.user_id) || NEUTRAL_IMG,
    hook: r.bio || '', tags: '', area: r.area, here: r.here === true, interests: r.interests || [], reels: r.reels ?? 0,
    badges: r.badges || [], lastRank: r.last_rank ?? null, gender: r.gender ?? null, openTo: r.open_to || [], isNew: r.is_new === true,
  }));
  return { list, total: rows.length ? Number(rows[0].total || rows.length) : 0 };
}
/** m277 (30 Nov): the order is frozen when the list first loads — the whole ordered id list once (no photos), then pages of it,
 *  so slow scrolling never skips or repeats anyone. null when the server is older (the caller then pages by offset). */
export async function v5PeopleIds(f: PeopleFind): Promise<string[] | null> {
  if (!(await v5Session().catch(() => null))) return null;   // m304: a visitor pages kr8_people_peek by offset (no frozen id list)
  const args = {
    p_show: f.show || null, p_online: !!f.online, p_more: !!f.more, p_new: !!f.isNew, p_clips: !!f.clips, p_near: !!f.near,
    p_lang: f.lang || null, p_int: f.int || null, p_q: f.q || null, p_q_ints: f.qInts && f.qInts.length ? f.qInts : null, p_who: f.who || null,
    p_ids_only: true,
  };
  try { const rows = await rpcRaw<{ user_id: string }[] | null>('kr8_people_find2', args); return (rows || []).map((r) => r.user_id); } catch { return null; }
}
export interface FeedRow { id: string; kind: 'photo' | 'plan' | 'ask' | 'reel'; area: string; body: string; photo: string | null; event_id: string | null; here: boolean; created_at: string;
  video_path?: string | null; poster_path?: string | null; reel_status?: 'pending' | 'approved' | null;
  author_id: string | null; author_name: string; author_photo: string | null; author_langs: string[]; author_who: string; mine: boolean | null;
  answers: { id: string; body: string; name: string; who: string; photo: string | null }[]
  likes?: number | null; liked?: boolean | null; saved?: boolean | null; views?: number | null; ig_handle?: string | null;
  venue_id?: string | null; venue_name?: string | null; venue_name_th?: string | null; deal_id?: string | null; deal_en?: string | null; deal_th?: string | null }
const FEED_COLS = ['id', 'kind', 'area', 'body', 'photo', 'event_id', 'here', 'created_at', 'video_path', 'poster_path', 'reel_status', 'author_id', 'author_name',
  'author_photo', 'author_langs', 'author_who', 'mine', 'answers', 'likes', 'liked', 'saved', 'views', 'ig_handle', 'venue_id', 'venue_name', 'venue_name_th', 'deal_id',
  'deal_en', 'deal_th'];
export type V5FeedItem = V8FeedItem & { authorId?: string; mine?: boolean; v5Kind?: 'photo' | 'plan' | 'ask' | 'reel'; eventId?: string };
/** 16 Nov perf: two callers at start-up asked for the feed at the same moment (two feed calls, two signing calls); they now share one. */
let feedInFlight: Promise<V5FeedItem[]> | null = null;
export function v5Feed(): Promise<V5FeedItem[]> {
  if (!feedInFlight) feedInFlight = v5FeedOnce().finally(() => { setTimeout(() => { feedInFlight = null; }, 0); });
  return feedInFlight;
}
/** index.html asks for the feed the moment the page starts (16 Nov perf 2): on kringapp.com it is /feed0, the visitor feed with
 *  every Reel link already signed, from the Cloudflare edge. Elsewhere (local) it is the plain kr8_feed call for signed-out phones. */
type EarlyFeed = { rows: FeedRow[]; signed: Record<string, string> | null; at?: number; ttl?: number } | null;
let earlyP: Promise<EarlyFeed> | null | undefined;
let earlyUsed = false;
function early(): Promise<EarlyFeed> | null {
  if (earlyP === undefined) {
    if (typeof window === 'undefined') return (earlyP = null);
    const w = window as unknown as { __kr8Feed0?: Promise<EarlyFeed> | null };
    earlyP = w.__kr8Feed0 || null;
    w.__kr8Feed0 = null;
    if (earlyP) earlyP = earlyP.then((d) => (d && Array.isArray(d.rows) ? d : null)).catch(() => null);
  }
  return earlyP;
}
/** A session can only exist when one is stored on this phone or a sign-in is just coming back in the address. Checking this
 *  first means a visitor's feed never waits for the Supabase library (59 KB) to download and start. */
function maybeSignedIn(): boolean {
  try {
    return !!localStorage.getItem(v5AuthKey()) || /[?&#](code|access_token|error_description)=/.test(location.search + location.hash);
  } catch {
    return true;
  }
}
async function hasSession(): Promise<boolean> {
  if (!maybeSignedIn()) return false;
  const c = await v5Client();
  const { data } = await c.auth.getSession();
  return !!data.session;
}
/** Links signed by the edge are reused for the member's own feed too, so the Reel on screen does not reload when it arrives. */
async function signedFor(rows: FeedRow[], pre: Record<string, string> | null, at?: number, ttl?: number): Promise<Record<string, string>> {
  const m = await import('./v5Reel');
  if (pre) m.primeSigned(pre, (at || Date.now()) + (ttl || 3600) * 1000);
  const reelPaths = (rows || []).flatMap((r) => (r.kind === 'reel' ? [r.video_path || '', r.poster_path || ''] : []));
  return reelPaths.length ? m.signReelPaths(reelPaths).catch(() => ({} as Record<string, string>)) : {};
}
/** The visitor feed index.html already fetched (or null). A signed-in member sees this first while their own feed loads. */
export async function v5FeedPeek(): Promise<V5FeedItem[] | null> {
  const p = early();
  const d = p ? await p : null;
  if (!d || !d.signed) return null;
  return mapFeed(d.rows, await signedFor(d.rows, d.signed, d.at, d.ttl));
}
async function v5FeedOnce(): Promise<V5FeedItem[]> {
  const p = earlyUsed ? null : early();
  earlyUsed = true;
  if (p && !(await hasSession())) {   // a signed-in member gets their own feed (likes, saves, own Reels)
    const d = await p;
    if (d) return mapFeed(d.rows, await signedFor(d.rows, d.signed, d.at, d.ttl));
  }
  const all = await v5FeedRows();
  return mapFeed(all || [], await signedFor(all || [], null));
}
/** 0085 ranked feed (17 Nov): one seed per app session, so the order stays put while scrolling and paging, and a new visit
 *  gets a slightly different mix. Kept in sessionStorage (per tab); without it, one seed for this page load. */
let seedMem: string | null = null;
export function v5FeedSeed(): string {
  if (seedMem) return seedMem;
  try {
    const old = sessionStorage.getItem('kr8-feed-seed');
    if (old && /^[a-z0-9]{6,32}$/.test(old)) return (seedMem = old);
  } catch { /* private mode: page-load seed */ }
  seedMem = Math.random().toString(36).slice(2, 12).padEnd(8, '0');
  try { sessionStorage.setItem('kr8-feed-seed', seedMem); } catch { /* ignore */ }
  return seedMem;
}
/** for tests */ export const _resetFeedSeed = () => { seedMem = null; };
const FEED_PHOTOS: PhotoSpec[] = [{ id: 'author_id', photo: 'author_photo' }, { id: 'id', photo: 'photo' }];
/** Ranked order from kr8_feed_ranked; the old newest-first kr8_feed if that call is missing or fails (e.g. before 0085 is applied). */
export async function v5FeedRows(): Promise<FeedRow[]> {
  try {
    return await rpcLite<FeedRow>('kr8_feed_ranked', { p_area: null, p_limit: 60, p_offset: 0, p_seed: v5FeedSeed() }, FEED_COLS, FEED_PHOTOS);
  } catch (e) {
    if (v5ErrCode(e) === 'OFFLINE') throw e;
    return rpcLite<FeedRow>('kr8_feed', { p_area: null, p_limit: 60 }, FEED_COLS, FEED_PHOTOS);
  }
}
function mapFeed(all: FeedRow[], signed: Record<string, string>): V5FeedItem[] {
  // Reels-only feed (founder 9 Nov): photo posts are no longer made; old ones still show. Reels need signed links.
  const rows = (all || []).filter((r) => r.kind !== 'reel' || (r.video_path && signed[r.video_path]));
  return rows.map((r) =>
    r.kind === 'ask'
      ? { id: r.id, type: 'ask', q: r.body, asker: r.author_name, area: r.area, av: r.author_photo || initialAvatar(r.author_name), authorId: r.author_id || undefined, mine: !!r.mine, v5Kind: 'ask',
          answers: (r.answers || []).map((a) => ({ who: a.name, av: a.photo || initialAvatar(a.name), txt: a.body })) }
      : { id: r.id, type: 'photo', img: r.photo || V5_PLAN_BG, av: r.author_photo || demoPostAvatar(r.id) || (r.kind === 'reel' && signed[r.poster_path || '']) || initialAvatar(r.author_name), name: r.author_name, langs: (r.author_langs || []).join(' · '),
          area: r.area, here: r.here, cap: r.body, hiCount: 0, at: r.created_at || undefined, authorId: r.author_id || undefined, mine: !!r.mine, v5Kind: r.kind, eventId: r.event_id || undefined,
          ...(r.kind === 'reel' ? { vPath: r.video_path || undefined, pPath: r.poster_path || undefined, video: signed[r.video_path || ''], poster: signed[r.poster_path || ''] || undefined, img: signed[r.poster_path || ''] || V5_PLAN_BG,
            reelPending: r.reel_status === 'pending', likes: r.likes || 0, liked: !!r.liked, views: r.views ?? undefined,
            ig: r.ig_handle || undefined,
            place: r.venue_id ? { venueId: r.venue_id, name: r.venue_name || '', nameTh: r.venue_name_th || undefined, dealId: r.deal_id || undefined,
              dealEn: r.deal_en || undefined, dealTh: r.deal_th || undefined } : undefined } : {}),
          ...(r.kind === 'photo' ? { likes: r.likes || 0, liked: !!r.liked } : {}),   // m338: photos with music sit in the feed like Reels
          saved: !!r.saved }
  );
}
interface TreatRow { id: string; venue: string; area: string; cat: V8Deal['cat']; tag: string; title: string; price_now: number; price_was: number; total: number; claimed: number; left_count: number; valid_window: string; img: string; mine_code: string | null;
  deal_en?: string | null; deal_th?: string | null; hours_en?: string | null; hours_th?: string | null; maps_url?: string | null; photos?: string[] | null; venue_th?: string | null; mine_expires_at?: string | null }
export async function v5Treats(): Promise<V8Deal[]> {
  const rows = await rpc<TreatRow[]>('kr8_treats_live');
  return (rows || []).map((r) => ({ id: r.id, cat: r.cat, tag: r.tag, title: r.title, venue: r.venue, area: r.area, now: r.price_now, was: r.price_was,
    claimed: r.claimed, leftCount: r.left_count, validWindow: r.valid_window, img: r.img || NEUTRAL_IMG, code: r.mine_code || '',
    dealEn: r.deal_en || undefined, dealTh: r.deal_th || undefined, hoursEn: r.hours_en || undefined, hoursTh: r.hours_th || undefined,
    mapsUrl: r.maps_url && /^https:\/\//.test(r.maps_url) ? r.maps_url : undefined, photos: r.photos || undefined, venueTh: r.venue_th || undefined,
    expiresAt: r.mine_expires_at || undefined }));
}
/** Deals for travellers (m288): current free codes per service. Fails soft (empty) until m288 is applied. */
export interface V5Coupon { id: string; service_key: string; provider: string; code: string | null; deal_en: string; deal_th: string; saving_text_en: string; conditions_en: string; source_url: string | null; verified_at: string | null; expires_on: string | null }
export async function v5Coupons(): Promise<V5Coupon[]> {
  try { const r = await rpc<V5Coupon[]>('kr8_coupons_active'); return Array.isArray(r) ? r : []; } catch { return []; }
}
export async function v5TripDatesGet(): Promise<{ arrive: string; depart: string } | null> {
  try { const r = await rpc<{ arrive?: string; depart?: string } | null>('kr8_trip_dates_get'); return r && r.arrive && r.depart ? { arrive: r.arrive, depart: r.depart } : null; } catch { return null; }
}
export async function v5TripDatesSet(arrive: string, depart: string): Promise<boolean> {
  try { await rpc('kr8_trip_dates_set', { p_arrive: arrive, p_depart: depart }); return true; } catch { return false; }
}
export async function v5TripDatesClear(): Promise<void> { try { await rpc('kr8_trip_dates_clear'); } catch { /* not applied yet */ } }
/** The QR a guest shows: opens the venue counter page with the code filled in (staff still enter their PIN). */
export function v5StaffUrl(code: string): string {
  const base = ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.BASE_URL || '/').replace(/\/?$/, '/');
  return `${location.origin}${base}staff.html#c=${encodeURIComponent(code)}`;
}
export const v5Claim = (treatId: string) => rpc<string>('kr8_claim_treat', { p_treat: treatId });

// ─────────────── posts ───────────────
export const v5CreatePost = (p: { kind: 'photo' | 'plan' | 'ask'; area?: string | null; body: string; photo?: string | null; eventId?: string | null; here?: boolean }) =>
  rpc<string>('kr8_create_post', { p_kind: p.kind, p_area: v5Area(p.area), p_body: p.body, p_photo: p.photo || null, p_event_id: p.eventId || null, p_here: !!p.here });
export const v5Answer = (postId: string, body: string) => rpc<string>('kr8_answer', { p_post: postId, p_body: body });

// ─────────────── hellos + chat ───────────────
export const v5Hello = (to: string, body: string) => rpc<string>('kr8_send_hello', { p_to: to, p_body: body });
/** m300 (4 Dec): one-tap "Ask a local" about a deal's price: the question goes to 3 Thai locals as normal hellos. Not cached (a write). */
export const v5AskLocalPrice = (deal: string, text: string) => rpcRaw<import('./askLocal').AskRes>('kr8_ask_local_price', { p_deal: deal, p_text: text });
// ── 3 Dec (m285, founder variant C): "Reply to this Reel" ──
export interface ReelReplyInfoRow { ok: boolean; reason?: string; replies_on?: boolean; left?: number; limit?: number; thread?: string | null; thread_mine?: boolean | null }
/** before the sheet opens: replies on/off, new chats left today, an existing chat with the poster */
export const v5ReelReplyInfo = (post: string) => rpc<ReelReplyInfoRow>('kr8_reel_reply_info', { p_post: post });
/** send: one sticker code (+ an optional line); every hello rule is the server's */
export const v5ReelHello = (post: string, sticker: string, line: string) => rpc<string>('kr8_reel_hello', { p_post: post, p_sticker: sticker, p_body: line.trim() || null });
interface ReelReplyRow { thread_id: string; post_id: string; sticker: string | null; poster_path: string | null; caption: string | null; post_at: string; mine_reel: boolean; place_en: string | null; place_th: string | null }
/** my chats that started from a Reel (both sides); [] before m285 is on the server */
export const v5ReelReplies = (): Promise<Map<string, ReelRef>> => rpc<ReelReplyRow[]>('kr8_reel_replies').then((rows) => new Map((rows || []).map((r) => [r.thread_id, {
  postId: r.post_id, sticker: r.sticker, posterPath: r.poster_path, caption: r.caption || '', postAt: r.post_at, mine: !!r.mine_reel, placeEn: r.place_en, placeTh: r.place_th } as ReelRef] as const)))
  .catch(() => new Map<string, ReelRef>());
/** the "Replies on my Reels" setting (server enforced); null = unknown (before m285) */
export const v5ReelRepliesOn = () => rpc<boolean>('kr8_reel_replies_on').then((v) => v !== false).catch(() => null);
export const v5SetReelReplies = (on: boolean) => rpc<boolean>('kr8_set_reel_replies', { p_on: on });
/** m311 (onboarding v2): who can message me. Throws before m311 is applied (the settings row then stays hidden). */
export type MsgFrom = 'everyone' | 'verified' | 'women_verified';
export const v5MsgFromMe = () => rpcRaw<MsgFrom>('kr8_msg_from_me');
export const v5SetMsgFrom = (v: MsgFrom) => rpcRaw<MsgFrom>('kr8_set_msg_from', { p: v });
export const v5SendMessage = (thread: string, body: string) => rpc<number>('kr8_send_message', { p_thread: thread, p_body: body });
/** 0097 Kring Helper: open (or reopen) my chat with the Kring Team; the first message is "[Help] <question>". Works before the face check. */
export const v5HelpOpen = (question: string) => rpc<string>('kr8_help_open', { p_question: (question || '').slice(0, 480) });
/** 0097: FAQ usage (shown / 👍 / not quite / talk to the team / no match); never blocks the UI */
export const v5HelpEvent = (kind: string, faq: string | null, query: string | null, lang: string) =>
  rpc<null>('kr8_help_event', { p_kind: kind, p_faq: faq, p_query: query ? query.slice(0, 200) : null, p_lang: lang.slice(0, 2) }).catch(() => null);
/** 0090: a refused chat link is logged for the trust score (the refusal itself rolls back, so the app reports it). */
export const v5LinkTry = () => rpc<null>('kr8_link_try', { p_place: 'chat' }).catch(() => null);
/** 0090: show or hide my Instagram / TikTok on my card for everyone else. */
/** 0092: delete my face code and face-check photos (withdraw consent); the ✓ goes until a new check. */
export const v5ForgetMyFace = () => rpc<{ forgotten: boolean; codes: number }>('kr8_forget_my_face');
export const v5SetSocialsShown = (show: boolean) => rpc<{ show_socials: boolean; ig_handle: string | null; tiktok_handle: string | null }>('kr8_set_socials_shown', { p_show: show });
export type V5Thread = V8ChatThread & { v5Status: 'pending' | 'open'; v5OpenedByMe: boolean; area?: string; /** m271: the last message is mine */ lastMine?: boolean; /** m285 */ reel?: ReelRef;
  /** m282: a vote-twin secret chat (kr8_twin_threads); while !twin.revealed the person is never named */ twin?: TwinThread };
/** m271 (30 Nov): the other person's last message, already translated into the reader's language (stored translations only) */
export const v5InboxLastTr = (target: string) => rpc<{ thread_id: string; text: string }[]>('kr8_inbox_last_tr', { p_target: target }).then((r) => Object.fromEntries((r || []).map((x) => [x.thread_id, x.text]))).catch(() => ({} as Record<string, string>));
interface InboxRow { thread_id: string; status: 'pending' | 'open'; opened_by_me: boolean; other_id: string; other_name: string; other_photo: string | null; other_langs: string[];
  other_verified: boolean; other_area: string; last_body: string; last_sender_me: boolean; last_at: string; unread: number }
/** 21 Nov: the one short post time (now · 5m · 3h · 2d · 21 Nov; Thai forms in Thai mode) */
export function v5TimeLabel(iso: string): string {
  return postAgo(iso);
}
/** 0073: the Kring Team account(s): official, sender only. Fetched once per app run; [] before 0073 is applied. */
export const KRING_TEAM_NAME = 'Kring Team';
export const kringTeamLogo = () => `${import.meta.env.BASE_URL}icon-192.png`;
let teamIdsP: Promise<string[]> | null = null;
export function v5TeamIds(): Promise<string[]> {
  if (!teamIdsP) teamIdsP = rpc<string[] | null>('kr8_team_ids').then((r) => (Array.isArray(r) ? r : [])).catch(() => { teamIdsP = null; return []; });
  return teamIdsP;
}
/** for tests */ export const _resetTeamIds = () => { teamIdsP = null; };
/** 0173 (20 Nov): Kring Team messages are written in Thai; members reading in any other language get the English version. */
function readingThai(): boolean { try { return (localStorage.getItem('kr8_lang') || 'en') === 'th'; } catch { return false; } }
async function teamEnglish(): Promise<{ byMsg: Map<string, string>; lastByThread: Map<string, string> }> {
  const byMsg = new Map<string, string>(); const lastByThread = new Map<string, string>();
  if (readingThai()) return { byMsg, lastByThread };
  try {
    const rows = await rpc<{ thread_id: string; message_id: number; body_en: string; is_last: boolean }[]>('kr8_my_team_en', {});
    for (const r of rows || []) { byMsg.set(String(r.message_id), r.body_en); if (r.is_last) lastByThread.set(r.thread_id, r.body_en); }
  } catch { /* before 0173 or offline: keep the original text */ }
  return { byMsg, lastByThread };
}
export async function v5Inbox(): Promise<{ threads: V5Thread[]; requests: V8HelloRequest[] }> {
  const teamP = v5TeamIds();
  const twinP = v5TwinThreads();   // m282
  const reelP = v5ReelReplies();   // m285
  const rows = await rpcLite<InboxRow>('kr8_inbox', {}, ['thread_id', 'status', 'opened_by_me', 'other_id', 'other_name', 'other_photo', 'other_langs', 'other_verified',
    'other_area', 'last_body', 'last_sender_me', 'last_at', 'unread'], [{ id: 'other_id', photo: 'other_photo' }]);
  const team = new Set(await teamP);
  const en = team.size ? await teamEnglish() : null;
  const twins = new Map((await twinP).map((t) => [t.thread_id, t] as const));
  const reels = await reelP;
  const threads: V5Thread[] = [];
  const requests: V8HelloRequest[] = [];
  for (const r0 of rows || []) {
    const official = team.has(r0.other_id);
    const offLabel = readingThai() ? 'ทางการ' : tx('Official');
    const lastEn = official && !r0.last_sender_me ? en?.lastByThread.get(r0.thread_id) : undefined;
    const r = official ? { ...r0, other_name: KRING_TEAM_NAME, other_photo: kringTeamLogo(), other_area: offLabel, other_langs: [] as string[], last_body: lastEn || r0.last_body } : r0;
    const twin = twins.get(r.thread_id);
    // m282: an unrevealed secret chat is never a "said hi" review card (that card is all photo + name)
    if (r.status === 'pending' && !r.opened_by_me && !(twin && !twin.revealed)) {
      requests.push({ id: r.thread_id, name: r.other_name, meta: `${r.other_area} · ${(r.other_langs || []).join(' · ')}`, img: r.other_photo || initialAvatar(r.other_name), msg: r.last_body || '', verified: r.other_verified === true, personId: r.other_id, area: r.other_area, langCodes: r.other_langs || [], ...(reels.has(r.thread_id) ? { reel: reels.get(r.thread_id) } : {}), ...(official ? { meta: offLabel, official: true } : {}) });
    }
    threads.push({ id: r.thread_id, personId: r.other_id, name: r.other_name, avatar: r.other_photo || initialAvatar(r.other_name), langs: (r.other_langs || []).join(' · '), verified: r.other_verified === true,
      lastPreview: r.last_body || '', lastMine: !!r.last_sender_me, timeLabel: v5TimeLabel(r.last_at), unread: r.unread > 0, unreadN: r.unread, messages: [], v5Status: r.status, v5OpenedByMe: r.opened_by_me, area: r.other_area, ...(official ? { official: true } : {}), ...(reels.has(r.thread_id) ? { reel: reels.get(r.thread_id) } : {}),
      ...(twin ? { twin, ...(twin.revealed ? {} : { personId: '', avatar: twin.thumb || '' }) } : {}) });
  }
  return { threads, requests };
}
interface MsgRow { id: number; mine: boolean; body: string; created_at: string }
/** 0160 (20 Nov): the member opened this thread, so its unread dot stays off after a reload (server-side read marker). */
export const v5MarkThreadRead = (thread: string) => rpcRaw<void>('kr8_mark_thread_read', { p_thread: thread }).catch(() => undefined);
export async function v5Messages(thread: string): Promise<V8ChatMessage[]> {
  const [rows, en, imgs] = await Promise.all([rpc<MsgRow[]>('kr8_thread_messages', { p_thread: thread, p_after: 0 }), teamEnglish(), v5ThreadShots(thread)]);
  return (rows || []).map((m) => ({ id: String(m.id), sender: m.mine ? 'me' : 'them', text: (!m.mine && en.byMsg.get(String(m.id))) || m.body, createdAt: v5TimeLabel(m.created_at), at: m.created_at,
    ...(imgs.has(String(m.id)) ? { image: imgs.get(String(m.id)) } : {}) }));
}
/** m337 (9 Dec): photos in the Kring Team help chat. Private bucket kr8-help-shots, signed links, 5 a day (server), resized to 1600 px, EXIF dropped. */
export const HELP_SHOT_MAX_PX = 1600;
export const HELP_SHOT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
/** scale to <= 1600 px and re-encode as JPEG through a canvas: the camera EXIF (GPS, device) never leaves the phone */
export async function v5PrepareShot(file: Blob): Promise<Blob> {
  if (!HELP_SHOT_TYPES.includes(file.type)) throw new V5Error('BAD_PHOTO');
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions).catch(() => createImageBitmap(file));
  const k = Math.min(1, HELP_SHOT_MAX_PX / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d'); if (!cx) throw new V5Error('BAD_PHOTO');
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(bmp, 0, 0, w, h);
  try { bmp.close(); } catch { /* old browser */ }
  const out = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/jpeg', 0.85));
  if (!out || out.size > 5 * 1024 * 1024) throw new V5Error('BAD_PHOTO');
  return out;
}
/** upload into my own folder, then send it as a message in the Kring Team thread; returns the message id */
export async function v5SendHelpShot(thread: string, blob: Blob, caption?: string): Promise<number> {
  const ses = await v5Session(); const uid = ses?.user?.id;
  if (!uid) throw new V5Error('SIGN_IN');
  const c = await v5Client();
  const path = `${uid}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.jpg`;
  const up = await c.storage.from('kr8-help-shots').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (up.error) throw new V5Error('BAD_PHOTO');
  return rpc<number>('kr8_send_help_image', { p_thread: thread, p_path: path, p_body: caption || null });
}
/** message id -> signed link (1 h) for the photos of this thread; empty before m337 or in a normal chat */
export async function v5ThreadShots(thread: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  try {
    const rows = await rpc<{ id: number; image_path: string }[]>('kr8_thread_images', { p_thread: thread, p_after: 0 });
    if (!rows || !rows.length) return out;
    const { data } = await (await v5Client()).storage.from('kr8-help-shots').createSignedUrls(rows.map((r) => r.image_path), 3600);
    (data || []).forEach((d, i) => { if (d && d.signedUrl && rows[i]) out.set(String(rows[i].id), d.signedUrl); });
  } catch { /* the text still shows */ }
  return out;
}
/**
 * Live updates: Supabase Realtime on kr8_messages / kr8_threads (RLS limits rows to my own threads).
 * If the socket is not subscribed (offline, local stack without Realtime, corporate proxy), poll every 5 s instead.
 */
export async function v5Subscribe(onChange: () => void): Promise<() => void> {
  const c = await v5Client();
  let live = false;
  let t: ReturnType<typeof setTimeout> | null = null;
  const fire = () => { if (!t) t = setTimeout(() => { t = null; onChange(); }, 800); };
  const ch = c
    .channel('kr8-me')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'kr8_messages' }, () => fire())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'kr8_threads' }, () => fire())
    .subscribe((status) => {
      live = status === 'SUBSCRIBED';
      // a just-started Realtime tenant can miss events for a few seconds while it creates its replication slot
      if (live) setTimeout(() => onChange(), 6000);
    });
  const visible = () => typeof document === 'undefined' || document.visibilityState === 'visible';
  // 16 Nov egress: fallback poll 5 s → 15 s, safety poll with Realtime up 30 s → 120 s, and a burst of events = one refresh
  const fast = setInterval(() => { if (!live && visible() && navigator.onLine !== false) fire(); }, 15000);
  const slow = setInterval(() => { if (live && visible()) fire(); }, 120000);
  return () => {
    clearInterval(fast);
    clearInterval(slow);
    if (t) clearTimeout(t);
    c.removeChannel(ch).catch(() => undefined);
  };
}

// ─────────────── safety + PDPA ───────────────
export const v5Block = (user: string) => rpc<void>('kr8_block', { p_user: user });
export const v5Report = (r: { user?: string | null; reason: string; thread?: string | null; post?: string | null }) =>
  rpc<void>('kr8_report', { p_user: r.user || null, p_reason: r.reason, p_thread: r.thread || null, p_post: r.post || null });
// ─────────────── Reel social (0026) ───────────────
export const v5ToggleLike = (post: string) => rpc<{ liked: boolean; likes: number }>('kr8_toggle_like', { p_post: post });
export const v5ToggleSave = (post: string) => rpc<boolean>('kr8_toggle_save', { p_post: post });
export const v5MergeSaves = (posts: string[]) => rpc<number>('kr8_merge_saves', { p_posts: posts });
export const v5MySaves = () => rpc<string[]>('kr8_my_saves');
export const v5NotInterested = (post: string) => rpc<void>('kr8_not_interested', { p_post: post });
export type V5ReportReason = 'spam' | 'unsafe' | 'stolen' | 'wrong_place' | 'block';
export const v5ReportReel = (post: string, reason: V5ReportReason) => rpc<void>('kr8_report_reel', { p_post: post, p_reason: reason, p_note: null });
// ─────────────── Reel comments (0189) ───────────────
export interface V5Comment { id: string; author_id: string; name: string | null; photo: string | null; official: boolean; body: string; at: string; mine: boolean;
  /** 0191 replies: a reply has parent_id (its top comment) and to_name (the person it answers); a top comment carries its replies */
  parent_id?: string | null; to_id?: string | null; to_name?: string | null; replies?: V5Comment[]; nrep?: number }
/** can: 'ok' or why this viewer can't comment ('signin' | 'no_card' | 'verify' | 'banned' | 'off' | 'no_reel') */
export interface V5Comments { post_id: string; n: number; off: boolean; can: string; creator: boolean; items: V5Comment[] }
export type V5CommentAdd = { ok: true; n: number; comment: V5Comment } | { ok: false; reason: string };
/** never shared with another identical read: the list must be fresh right after a post / delete */
export const v5ReelComments = (post: string) => rpcRaw<V5Comments>('kr8_reel_comments', { p_post: post, p_limit: 60 });
export const v5CommentCounts = (posts: string[]) =>
  (posts.length ? rpcRaw<{ post_id: string; n: number; off: boolean }[]>('kr8_comment_counts', { p_posts: posts.slice(0, 100) }) : Promise.resolve([]));
export const v5CommentAdd = (post: string, body: string) => rpcRaw<V5CommentAdd>('kr8_comment_add', { p_post: post, p_body: body });
/** 0191: reply to a comment or to a reply (it joins the same top comment); same answers as v5CommentAdd plus reason 'gone' */
export const v5CommentReply = (comment: string, body: string) => rpcRaw<V5CommentAdd>('kr8_comment_reply', { p_comment: comment, p_body: body });
export const v5CommentDelete = (id: string) => rpcRaw<{ ok: boolean }>('kr8_comment_delete', { p_comment: id });
export const v5CommentReport = (id: string, reason: 'rude' | 'spam' | 'unsafe' | 'other') =>
  rpcRaw<{ ok: boolean; hidden: boolean }>('kr8_comment_report', { p_comment: id, p_reason: reason });
export const v5CommentsSetOff = (post: string, off: boolean) => rpcRaw<{ ok: boolean; off: boolean }>('kr8_comments_set_off', { p_post: post, p_off: off });
/** 0183: save just the bio (server checks: max 80, no phone numbers / links / LINE IDs) */
export const v5SetBio = (bio: string) => rpc<string>('kr8_set_bio', { p_bio: bio });
export const v5SetIgHandle = (h: string) => rpc<string | null>('kr8_set_ig_handle', { p_handle: h });
export interface V5TagPlace { venue_id: string; name: string; name_th: string | null; area: string; deal_id: string | null; deal_en: string | null; deal_th: string | null }
export const v5TagPlaces = () => rpc<V5TagPlace[]>('kr8_tag_places');
export const v5SetReelPlace = (post: string, venue: string | null) => rpc<void>('kr8_set_reel_place', { p_post: post, p_venue: venue });
/** A random id this phone keeps, so signed-out views count once a day (0124: the same id as 'kr8_did', see deviceId.ts). */
function deviceId(): string { return kr8DeviceId(); }
export const v5LogView = (post: string) => rpc<boolean>('kr8_log_reel_view', { p_post: post, p_device: deviceId() || null }).catch(() => false);
export const v5LogShare = (post: string, channel: 'line' | 'copy' | 'native') => rpc<boolean>('kr8_log_reel_share', { p_post: post, p_channel: channel }).catch(() => false);
/** The link people share. kringapp.com/app/?reel=<id> opens the feed on that Reel (the website adds the preview card). */
export function v5ReelLink(id: string): string {
  const base = ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.BASE_URL || '/').replace(/\/?$/, '/');
  return `${location.origin}${base}?reel=${encodeURIComponent(id)}`;
}
export const v5Export = () => rpc<Record<string, unknown>>('kr8_export_me');
// ─────────────── Me tab (0030): follow, levels, Top 10, activity ───────────────
export type V5Level = 'anchan' | 'tea' | 'pandan';
export interface V5LevelInfo { level: V5Level; posts: number; visits: number; points: number; next: V5Level | null; need_points: number; pct: number }
export interface V5Profile {
  user_id: string; first_name: string; photo: string | null; langs: string[]; bio: string; area: string; who: 'local' | 'traveller';
  verified: boolean; ig_handle: string | null; interests: string[]; member_no: string; online: boolean; here: boolean; mine: boolean;
  level: V5LevelInfo; followers: number; following: number; likes: number; gifts: number; i_follow: boolean; follows_me: boolean;
  reels: { id: string; poster_path: string; likes: number; status: string }[];
  /** 0184: the member shows the followers / following lists to nobody (the counts stay) */
  lists_private?: boolean;
  /** 0251: profile builder step 6, the question key and the member's answer */
  qa_q?: string | null; qa_answer?: string | null;
  /** m211: team-granted badges (e.g. 'founding_local') and last closed week's board place (1-8 only) */
  badges?: string[] | null; last_week?: V5LastWeek | null;
  /** m214: consecutive Bangkok days with an Ask BKK answer or a This-or-That vote (the tag shows from 2) */
  streak?: number | null;
  /** m256: Open to keys */
  open_to?: string[] | null;
}
/** m256: save what I'm open to ('friends' | 'chat' | 'more'); returns the saved list */
export const v5SetOpenTo = (keys: string[]) => rpc<string[]>('kr8_set_open_to', { p_open: keys });
/** 0251: save the step-6 answer (max 140, checked like the bio; empty clears it) */
export const v5SetQa = (q: string, answer: string) => rpc<{ qa_q: string | null; qa_answer: string | null }>('kr8_set_qa', { p_q: q, p_answer: answer });
export const v5Profile = (user?: string | null) => rpc<V5Profile>('kr8_profile', { p_user: user || null });
/** m308 (5 Dec, iPhone QA #9): the author of one visible Reel, for a signed-out visitor who taps the name (null before m308 / on error) */
export const v5ReelAuthor = (post: string) => rpc<string | null>('kr8_reel_author', { p_post: post })
  .then((x) => (typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x) ? x : null)).catch(() => null);
/** 0184: Settings → Privacy → "Who can see my followers & following" (true = Only me) */
export const v5SetListsPrivate = (on: boolean) => rpc<boolean>('kr8_set_lists_private', { p_private: on });
export const v5Follow = (user: string) => rpc<boolean>('kr8_follow', { p_user: user });
export const v5Unfollow = (user: string) => rpc<boolean>('kr8_unfollow', { p_user: user });
export interface V5FollowRow { user_id: string; first_name: string; photo: string | null; ig_handle: string | null; who: string; verified: boolean; i_follow: boolean; follows_me: boolean }
export const v5FollowList = (user: string, kind: 'followers' | 'following') => rpc<V5FollowRow[]>('kr8_follow_list', { p_user: user, p_kind: kind });
export type V5TopPeriod = 'today' | 'week' | 'area';
export interface V5TopRow { rank: number; reel_id: string; user_id: string; first_name: string; photo: string | null; area: string; body: string; venue_name: string | null; poster_path: string; points: number; prize: string | null; is_me: boolean | null }
export const v5Top10 = (period: V5TopPeriod, area?: string | null) => rpc<V5TopRow[]>('kr8_top10', { p_period: period, p_area: area || null });
export interface V5Activity { kind: 'follow' | 'like' | 'comment' | 'gift' | 'approved' | 'hidden' | 'friend_verify' | 'ask_reply'; at: string; actor_id: string | null; actor_name: string | null; actor_photo: string | null;
  post_id: string | null; poster_path: string | null; n: number; rank: number | null; prize: string | null; i_follow: boolean | null }
export const v5Activity = () => rpc<V5Activity[]>('kr8_my_activity', { p_limit: 50 });
export const V5_INTERESTS = ['coffee', 'street_food', 'desserts', 'markets', 'running', 'yoga', 'film_photos', 'art', 'music', 'books',
  'language_exchange', 'board_games', 'cooking', 'sunsets', 'parks', 'shopping', 'gaming', 'fitness', 'cycling', 'volunteering'] as const;
export const v5SetInterests = (list: string[]) => rpc<string[]>('kr8_set_interests', { p_interests: list });
export const v5Touch = () => rpc<void>('kr8_touch').catch(() => undefined);
/** 0061 ghost mode: true only for the admin's own ghost card (nobody can ask about anyone else). Before 0061 is live: false. */
export const v5MyGhost = () => rpc<boolean>('kr8_my_ghost').then((v) => v === true).catch(() => false);
/** Link that opens someone's profile: kringapp.com/app/?u=<id> */
export function v5ProfileLink(id: string): string {
  const base = ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.BASE_URL || '/').replace(/\/?$/, '/');
  return `${location.origin}${base}?u=${encodeURIComponent(id)}`;
}
// ─────────────── face verification (0031) ───────────────
export interface V5Verification { status: 'pending' | 'approved' | 'rejected'; created_at: string; reviewed_at: string | null; reject_reason: string | null }
/** m208 (25 Nov open onboarding): my own numbers before the face check, for the likes prompt. null when the call fails. */
export interface V5UnvStats { gated: boolean; verified: boolean; views: number; likes: number; saves: number; prompt_at: number }
export const v5UnvStats = () => rpc<V5UnvStats>('kr8_my_unv_stats').then((r) => (r && typeof r === 'object' ? {
  gated: r.gated === true, verified: r.verified === true, views: Number(r.views) || 0, likes: Number(r.likes) || 0, saves: Number(r.saves) || 0,
  prompt_at: Math.max(1, Number(r.prompt_at) || 5) } : null)).catch(() => null);
export const v5MyVerification = async () => ((await rpc<V5Verification[]>('kr8_my_verification')) || [])[0] || null;
/** Uploads the one selfie frame (private bucket, team-only) and sends the check results. */
export async function v5RequestVerification(selfie: Blob, check: { straight: boolean; left: boolean; right: boolean; blink: boolean; blink_fallback?: boolean; match: number | null; device: string }, consent: string): Promise<string> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new V5Error('OFFLINE');
  if (adminViewActive()) throw new V5Error('ADMIN_VIEW');
  const c = await v5Client();
  const { data } = await c.auth.getSession();
  const uid = data.session?.user?.id;
  if (!uid) throw new V5Error('SIGN_IN');
  const path = `${uid}/${crypto.randomUUID()}.jpg`;
  const up = await fetch(`${SUPA_URL.replace(/\/$/, '')}/storage/v1/object/kr8-verify/${path}`, {
    method: 'POST', headers: { authorization: `Bearer ${data.session!.access_token}`, apikey: SUPA_KEY, 'content-type': 'image/jpeg', 'x-upsert': 'false' }, body: selfie,
  }).catch(() => null);
  if (!up || !up.ok) throw new V5Error('UPLOAD');
  return rpc<string>('kr8_request_verification', { p_selfie_path: path, p_consent_version: consent, p_check: check });
}
/** 0081 instant face check: what the server decided. */
export interface V5FaceDecision { result: 'pass' | 'review' | 'block' | 'fail'; reasons?: string[]; verified?: boolean; tries_left?: number; again?: boolean }
/** 0081: uploads the frontal selfie (only when the live check passed on the phone; a fail sends no photo) with its SFace embedding
 *  and the card photo's SFace embedding, and asks the server to decide. Falls back to the 0031 queue (kr8_request_verification + face code) when the server has no 0081 yet → "review". */
export async function v5VerifyInstant(selfie: Blob | null, check: Record<string, unknown>, emb: ArrayLike<number> | null, cardEmb: ArrayLike<number> | null, consent: string,
  /** T-392 (PDPA): awaited right before the one selfie is uploaded on need_photo, so the screen can tell the member first */
  beforeUpload?: () => Promise<void> | void): Promise<V5FaceDecision> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new V5Error('OFFLINE');
  if (adminViewActive()) throw new V5Error('ADMIN_VIEW');
  const c = await v5Client();
  const { data } = await c.auth.getSession();
  const uid = data.session?.user?.id;
  if (!uid) throw new V5Error('SIGN_IN');
  let path: string | null = null;
  // 0092: the photo is uploaded ONLY when the server says the case is unclear (need_photo); a pass or a block is decided from
  // the face code alone, so the selfie never leaves the phone for them
  const upload = async () => {
    if (!selfie) return null;
    const p = `${uid}/${crypto.randomUUID()}.jpg`;
    const up = await fetch(`${SUPA_URL.replace(/\/$/, '')}/storage/v1/object/kr8-verify/${p}`, {
      method: 'POST', headers: { authorization: `Bearer ${data.session!.access_token}`, apikey: SUPA_KEY, 'content-type': 'image/jpeg', 'x-upsert': 'false' }, body: selfie,
    }).catch(() => null);
    if (!up || !up.ok) throw new V5Error('UPLOAD');
    return p;
  };
  const vec = (v: ArrayLike<number> | null) => (v && v.length === 128 ? Array.from(v, (x) => Math.round(x * 1e6) / 1e6) : null);
  try {
    const args = { p_consent_version: consent, p_check: check, p_emb: vec(emb), p_card_emb: vec(cardEmb) };
    const first = await rpc<{ result: string }>('kr8_verify_instant', { p_selfie_path: null, ...args });
    if (first.result !== 'need_photo') return first as unknown as V5FaceDecision;
    if (selfie) await beforeUpload?.();
    path = await upload();
    if (!path) return { result: 'fail', reasons: ['no_photo'] };
    return await rpc<V5FaceDecision>('kr8_verify_instant', { p_selfie_path: path, ...args });
  } catch (e) {
    if (v5ErrCode(e) !== 'UNKNOWN') throw e;   // a known refusal (SLOW_DOWN, CONSENT_REQUIRED, …) stays as it is
    // server without 0081: the old queue (the team approves by hand)
    if (!path) path = await upload().catch(() => null);
    if (!path) return { result: 'fail', reasons: [String(check.fail || 'timeout')] };
    await rpc<string>('kr8_request_verification', { p_selfie_path: path, p_consent_version: consent,
      p_check: { straight: true, left: true, right: true, blink: true, match: check.match ?? null, device: check.device ?? '' } });
    return { result: 'review', reasons: ['old_server'] };   // the face-api code is saved by the caller in the background
  }
}
/** 0125 server face check (AWS Rekognition, edge function face-check-aws): what the server answered. */
/** m255 (29 Nov): how a live account with the same face signs in, masked (b•••@gmail.com); LINE never shows an address */
export interface V5FaceLogin { method: 'line' | 'google' | 'email'; hint?: string | null }
/** m255: 'active' = this face already has a live Kring account ("Welcome back", sign in that way); 'blocked' = one person, one account */
export interface V5FaceRefusal { kind: 'active' | 'blocked'; login?: V5FaceLogin | null }
export interface V5FaceAwsResult { result: 'pass' | 'review' | 'retry' | 'refused'; why?: string; reasons?: string[]; verified?: boolean; tries_left?: number; again?: boolean;
  kind?: 'active' | 'blocked'; login?: V5FaceLogin | null;
  /** m477: the card has no visible photo and this selfie may be used, on the member's tap; `selfie_data` = exactly what to save */
  selfie_ok?: boolean; selfie_data?: string }
/** m255: the signed-in member's standing same-face refusal (null = none). The face check shows it instead of the camera. */
export async function v5FaceRefusalMe(timeoutMs = 3000): Promise<V5FaceRefusal | null> {
  try {
    const r = await Promise.race([rpcRaw<V5FaceRefusal | null>('kr8_face_refusal_me', {}), new Promise<null>((ok) => setTimeout(() => ok(null), timeoutMs))]);
    return r && (r.kind === 'active' || r.kind === 'blocked') ? r : null;
  } catch { return null; }   // older database / offline: the normal check runs (the server refuses again if needed)
}
const blobB64 = (b: Blob) => new Promise<string>((ok, bad) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, ''));
  r.onerror = () => bad(new V5Error('FRAME'));
  r.readAsDataURL(b);
});
/** 0125: the 3 frames (straight · left · right, small JPEGs) → the server decides in 1–2 s. Errors are V5Error codes
 *  (SLOW_DOWN, CONSENT_REQUIRED, FACE_AWS_OFF, SIGN_IN, NETWORK…). */
export async function v5FaceAwsCheck(frames: { straight: Blob; left: Blob; right: Blob; straight2?: Blob; left2?: Blob; right2?: Blob }, consent: string, device: string, timeoutMs = 25000): Promise<V5FaceAwsResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new V5Error('OFFLINE');
  if (adminViewActive()) throw new V5Error('ADMIN_VIEW');
  const c = await v5Client();
  const { data } = await c.auth.getSession();
  if (!data.session) throw new V5Error('SIGN_IN');
  const [straight, left, right] = await Promise.all([blobB64(frames.straight), blobB64(frames.left), blobB64(frames.right)]);
  // 20 Nov: optional extra photos (a 2nd straight one for the eyes, an earlier one of each turn); older servers ignore them
  const more: Record<string, string> = {};
  for (const k of ['straight2', 'left2', 'right2'] as const) { const b = frames[k]; if (b) { try { more[k] = await blobB64(b); } catch { /* skip */ } } }
  let mock: string | undefined;
  try { mock = localStorage.getItem('kr8_face_aws_mock') || undefined; } catch { /* private mode */ }   // test aid (server FACE_AWS_MOCK=1 only)
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  let r: Response | null;
  try {
    r = await fetch(`${SUPA_URL.replace(/\/$/, '')}/functions/v1/face-check-aws`, {
      method: 'POST', signal: ctl.signal,
      headers: { authorization: `Bearer ${data.session.access_token}`, apikey: SUPA_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ consent, device, frames: { straight, left, right, ...more }, mock }),
    }).catch(() => null);
  } finally { clearTimeout(t); }
  if (!r) throw new V5Error('NETWORK');
  const j = await r.json().catch(() => null) as (V5FaceAwsResult & { error?: string }) | null;
  if (!r.ok || !j || j.error) throw new V5Error(j?.error || (r.status === 401 ? 'SIGN_IN' : 'UNKNOWN'));
  return j.selfie_ok ? { ...j, selfie_data: `data:image/jpeg;base64,${straight}` } : j;
}
/** 0171 (20 Nov): after a "same face as another account" refusal, the member's one tap "Ask Kring to check my account"
 *  (optional short note). 'SENT' · 'ALREADY_SENT' (one open request at a time) · 'NOTHING_TO_CHECK'. */
export async function v5AccountCheckRequest(note?: string): Promise<'SENT' | 'ALREADY_SENT' | 'NOTHING_TO_CHECK'> {
  if (adminViewActive()) throw new V5Error('ADMIN_VIEW');
  const r = await rpcRaw<{ ok?: boolean; code?: string } | null>('kr8_account_check_request', { p_note: (note || '').trim() || null });
  const code = r?.code;
  return code === 'ALREADY_SENT' || code === 'NOTHING_TO_CHECK' ? code : 'SENT';
}
/** 19 Nov fix5: the card photo → face-check-aws action "photo" (AWS DetectFaces, nothing stored). 'error' when it can't answer. */
export async function v5CardPhotoCheck(dataUrl: string, timeoutMs = 8000, o: { auto?: boolean; onWait?: (never: boolean) => void } = {}): Promise<'ok' | 'none' | 'small' | 'group' | 'text' | 'child' | 'error'> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'error';
  if (!/^data:image\/jpe?g;base64,/i.test(dataUrl)) return 'error';
  const c = await v5Client();
  const { data } = await c.auth.getSession();
  if (!data.session) return 'error';
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(`${SUPA_URL.replace(/\/$/, '')}/functions/v1/face-check-aws`, {
      method: 'POST', signal: ctl.signal,
      headers: { authorization: `Bearer ${data.session.access_token}`, apikey: SUPA_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'photo', image: dataUrl, ...(o.auto ? { auto: true } : {}) }),
    });
    const j = await r.json().catch(() => null) as { verdict?: string; wait?: boolean; never?: boolean } | null;
    const v = j?.verdict;
    if (j?.wait === true) o.onWait?.(j.never === true);   // m477: the 2nd refused photo may be used, hidden, until the face check
    return v === 'ok' || v === 'none' || v === 'small' || v === 'group' || v === 'text' || v === 'child' ? v : 'error';
  } catch { return 'error'; } finally { clearTimeout(t); }
}
/** m242: the daily photo → face-check-aws "daily_photo" (a bit of the member in it). The server only takes a photo that passed here. */
export async function v5DailyPhotoCheck(dataUrl: string, timeoutMs = 15000): Promise<'ok' | 'noperson' | 'text' | 'child' | 'notyou' | 'other' | 'error'> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'error';
  const c = await v5Client();
  const { data } = await c.auth.getSession();
  if (!data.session) return 'error';
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(`${SUPA_URL.replace(/\/$/, '')}/functions/v1/face-check-aws`, {
      method: 'POST', signal: ctl.signal,
      headers: { authorization: `Bearer ${data.session.access_token}`, apikey: SUPA_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'daily_photo', image: dataUrl }),
    });
    const v = ((await r.json().catch(() => null)) as { verdict?: string } | null)?.verdict;
    return v === 'ok' || v === 'noperson' || v === 'text' || v === 'child' || v === 'notyou' || v === 'other' ? v : 'error';
  } catch { return 'error'; } finally { clearTimeout(t); }
}
/** 24 Dec (Thread → Spotted): a street photo with nobody in it → kr8-spot-check (no nudity, violence, children up close, posters). */
export async function v5SpotCheck(dataUrl: string): Promise<'ok' | 'no' | 'text' | 'child' | 'error'> {
  try {
    const c = await v5Client(); const { data } = await c.auth.getSession(); if (!data.session) return 'error';
    const r = await fetch(`${SUPA_URL.replace(/\/$/, '')}/functions/v1/kr8-spot-check`, { method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { authorization: `Bearer ${data.session.access_token}`, apikey: SUPA_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ image: dataUrl }) });
    const v = ((await r.json().catch(() => null)) as { verdict?: string } | null)?.verdict;
    return v === 'ok' || v === 'no' || v === 'text' || v === 'child' ? v : 'error';
  } catch { return 'error'; }
}
/** 0082: the simple path when the face engine can't run on this phone: ONE selfie → the founder's Face checks queue. */
export async function v5VerifySimple(selfie: Blob, check: { why: string; device: string }, consent: string): Promise<V5FaceDecision> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new V5Error('OFFLINE');
  if (adminViewActive()) throw new V5Error('ADMIN_VIEW');
  const c = await v5Client();
  const { data } = await c.auth.getSession();
  const uid = data.session?.user?.id;
  if (!uid) throw new V5Error('SIGN_IN');
  const path = `${uid}/${crypto.randomUUID()}.jpg`;
  const up = await fetch(`${SUPA_URL.replace(/\/$/, '')}/storage/v1/object/kr8-verify/${path}`, {
    method: 'POST', headers: { authorization: `Bearer ${data.session!.access_token}`, apikey: SUPA_KEY, 'content-type': 'image/jpeg', 'x-upsert': 'false' }, body: selfie,
  }).catch(() => null);
  if (!up || !up.ok) throw new V5Error('UPLOAD');
  return rpc<V5FaceDecision>('kr8_verify_simple', { p_selfie_path: path, p_consent_version: consent, p_check: check });
}
/** 0081: does this member still need the new 3-second check? null = not signed in / no card / server without 0081 */
export interface V5FaceStatus { verified: boolean; new_check: boolean; pending: boolean; blocked: boolean; tries_left: number }
export async function v5MyFaceStatus(): Promise<V5FaceStatus | null> {
  try { return (await rpc<V5FaceStatus | null>('kr8_my_face_status')) || null; } catch { return null; }
}
/** 0075: uploads the claim photo frame (private kr8-verify bucket, team-only) and returns its path; null on any failure
 *  (the claim still goes ahead and simply waits for the founder). Never throws. */
export async function v5UploadClaimPhoto(photo: Blob | null | undefined): Promise<string | null> {
  try {
    if (!photo || !photo.size || photo.size > 5_000_000 || adminViewActive()) return null;
    const c = await v5Client();
    const { data } = await c.auth.getSession();
    const uid = data.session?.user?.id;
    if (!uid) return null;
    const path = `${uid}/${crypto.randomUUID()}.jpg`;
    const up = await fetch(`${SUPA_URL.replace(/\/$/, '')}/storage/v1/object/kr8-verify/${path}`, {
      method: 'POST', headers: { authorization: `Bearer ${data.session!.access_token}`, apikey: SUPA_KEY, 'content-type': 'image/jpeg', 'x-upsert': 'false' }, body: photo,
    }).catch(() => null);
    return up && up.ok ? path : null;
  } catch { return null; }
}
// ─────────────── traveller tag: passport check by the team (0138) ───────────────
/** The member's traveller state, or null when signed out / the server has no 0138 yet. Never throws. */
export async function v5MyTraveller(): Promise<TravellerState | null> {
  try { return (await rpcRaw<TravellerState | null>('kr8_my_traveller')) || null; } catch { return null; }
}
/** A picked passport photo → a ~1200 px JPEG (same shrink as other uploads). */
export async function v5PassportJpeg(file: File | string): Promise<Blob> {
  const d = await v5CompressImage(file, 1200, 900_000);
  const bin = atob(d.slice(d.indexOf(',') + 1));
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Blob([u8], { type: 'image/jpeg' });
}
/** Uploads the passport photo page to the PRIVATE kr8-passport bucket (team-only) and files the request.
 *  Nothing about the passport (no number, no name) is logged or sent anywhere else. */
export async function v5RequestTraveller(photo: Blob): Promise<TravellerState> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new V5Error('OFFLINE');
  if (adminViewActive()) throw new V5Error('ADMIN_VIEW');
  if (!photo || !photo.size || photo.size > 3_000_000) throw new V5Error('BAD_PHOTO');
  const c = await v5Client();
  const { data } = await c.auth.getSession();
  const uid = data.session?.user?.id;
  if (!uid) throw new V5Error('SIGN_IN');
  const path = `${uid}/${crypto.randomUUID()}.jpg`;
  const up = await fetch(`${SUPA_URL.replace(/\/$/, '')}/storage/v1/object/kr8-passport/${path}`, {
    method: 'POST', headers: { authorization: `Bearer ${data.session!.access_token}`, apikey: SUPA_KEY, 'content-type': 'image/jpeg', 'x-upsert': 'false' }, body: photo,
  }).catch(() => null);
  if (!up || !up.ok) throw new V5Error('UPLOAD');
  return rpcRaw<TravellerState>('kr8_request_traveller', { p_path: path });
}
// ─────────────── m296 (3 Dec, founder): free traveller check — boarding pass barcode or TDAC screenshot ───────────────
/** The boarding-pass barcode text, read on the phone. The server parses it again, keeps only the airport, the flight date and a
 *  one-way hash (never the barcode, the name or the booking reference) and decides at once. */
export async function v5TravellerBcbp(raw: string): Promise<import('./travellerLogic').TravellerState2> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new V5Error('OFFLINE');
  if (adminViewActive()) throw new V5Error('ADMIN_VIEW');
  return rpcRaw('kr8_traveller_bcbp', { p_raw: String(raw || '').slice(0, 1200) });
}
/** TDAC screenshot → the PRIVATE bucket (team-only, deleted at the decision), the departure date the member gave, and the QR text
 *  when the phone could read one (the server auto-approves only on a name match and a future departure date). */
export async function v5TravellerTdac(photo: Blob, depart: string, qr: string | null): Promise<import('./travellerLogic').TravellerState2> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new V5Error('OFFLINE');
  if (adminViewActive()) throw new V5Error('ADMIN_VIEW');
  if (!photo || !photo.size || photo.size > 3_000_000) throw new V5Error('BAD_PHOTO');
  const c = await v5Client();
  const { data } = await c.auth.getSession();
  const uid = data.session?.user?.id;
  if (!uid) throw new V5Error('SIGN_IN');
  const path = `${uid}/${crypto.randomUUID()}.jpg`;
  const up = await fetch(`${SUPA_URL.replace(/\/$/, '')}/storage/v1/object/kr8-passport/${path}`, {
    method: 'POST', headers: { authorization: `Bearer ${data.session!.access_token}`, apikey: SUPA_KEY, 'content-type': 'image/jpeg', 'x-upsert': 'false' }, body: photo,
  }).catch(() => null);
  if (!up || !up.ok) throw new V5Error('UPLOAD');
  return rpcRaw('kr8_traveller_tdac', { p_path: path, p_depart: depart, p_qr: qr ? qr.slice(0, 1200) : null });
}
/** 0066: the face code (128 numbers, not a photo) from the face check; team-only on the server. Never throws. */
export async function v5SaveFacePrint(desc: Float32Array | null): Promise<boolean> {
  if (!desc || desc.length !== 128) return false;
  return rpc<boolean>('kr8_save_face_print', { p_desc: Array.from(desc, (x) => Math.round(x * 1e6) / 1e6) }).then((v) => v === true).catch(() => false);
}
/** 0076: the face code of the member's CURRENT card photo (one per member, team-only; only ever a "looks alike" flag).
 *  Resolves true when stored, false when the server has it switched off; throws on errors (the caller retries later). */
/** 17 Nov: card-photo face codes only for members who agreed to consent face-2026-11-17c (false on any error / older server) */
export async function v5CardPrintOk(): Promise<boolean> {
  try { return (await rpc<boolean>('kr8_card_print_ok')) === true; } catch { return false; }
}
export async function v5SaveCardPrint(desc: Float32Array): Promise<boolean> {
  if (desc.length !== 128) throw new V5Error('BAD_FACE');
  return (await rpc<boolean>('kr8_save_card_print', { p_desc: Array.from(desc, (x) => Math.round(x * 1e6) / 1e6) })) === true;
}
/** 16 Nov: phone-side failures (Reel pick / upload, face check) go to kr8_client_events so the team can see them. Never throws.
 *  0124: also sends this phone's id (p_did, localStorage 'kr8_did'); a database without 0124 refuses p_did, so it retries without. */
export function v5LogClient(kind: string, code?: string, detail?: string): Promise<void> {
  try {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const base = { p_kind: kind, p_code: code || null, p_detail: detail || null, p_ua: ua };
    const did = kr8DeviceId();
    const send = (args: Record<string, unknown>) => rpc<void>('kr8_log_client', args);
    return (did ? send({ ...base, p_did: did }).catch(() => send(base)) : send(base)).catch(() => undefined);
  } catch { return Promise.resolve(); /* never block the member */ }
}
/** 0124: once a Bangkok day per member on this phone, so the Fake Finder knows which phone each active member uses. Never throws. */
export function v5DeviceSeen(uid: string): void {
  try {
    if (!deviceSeenDue(uid)) return;
    v5LogClient('device_seen');
    // 0194: once a day the app also tells the server this phone's visit id; it is only kept for admin / team / test-QA accounts,
    // so their phones never count in Growth (for every member it does nothing)
    const vid = localStorage.getItem('kr_vid');
    if (vid && /^[a-z0-9]{4,40}$/.test(vid)) void rpc<boolean>('kr8_staff_device', { p_vid: vid }).catch(() => undefined);
  } catch { /* never block the member */ }
}
/** Terms + Privacy notice version the member agreed to. Bump when terms.html / privacy.html change.
 *  0079 (17 Nov): Terms §4 now lets Kring feature members' posts in its own promotion, so existing members agree again. */
export const V5_TERMS_VERSION = 'member-2026-11-17';
/** 0079: records the agreement (member, version, time, where) in kr8_terms_log and turns "Kring may feature my posts" on unless the
 *  member already turned it off. Falls back to the older kr8_accept_terms while 0079 is not on the database yet. */
export async function v5AcceptTerms(source: 'signup' | 'update' | 'settings' = 'signup'): Promise<string> {
  try { return await rpc<string>('kr8_agree_terms', { p_version: V5_TERMS_VERSION, p_source: source }); }
  catch (e) {
    if (e instanceof V5Error && (e.code === 'SIGN_IN' || e.code === 'NO_CARD' || e.code === 'OFFLINE')) throw e;
    return rpc<string>('kr8_accept_terms', { p_version: V5_TERMS_VERSION });
  }
}
/** 0079: "Kring may feature my posts in promotion" (Settings). on: null = never agreed (= off). */
export interface V5Promo { on: boolean | null; terms_version: string | null }
export const v5PromoGet = () => rpc<V5Promo | null>('kr8_promo_get');
export const v5SetPromo = (on: boolean) => rpc<boolean>('kr8_set_promo', { p_on: on });
export interface V5Blocked { user_id: string; first_name: string; photo: string | null; blocked_at: string }
export const v5MyBlocks = () => rpc<V5Blocked[]>('kr8_my_blocks');
export const v5Unblock = (user: string) => rpc<void>('kr8_unblock', { p_user: user });
/** Deletes my card and content. An admin / staff / Kring Team sign-in is kept (audit P0-3): then keptSignIn is true. */
export async function v5DeleteMe(): Promise<{ keptSignIn: boolean }> {
  // Reel videos + posters first (Storage API), then the account and everything linked to it
  try {
    const files = await rpc<string[]>('kr8_my_reel_files');
    if (files && files.length) {
      const c = await v5Client();
      for (let i = 0; i < files.length; i += 100) await c.storage.from('kr8-reels').remove(files.slice(i, i + 100));
    }
    const selfies = await rpc<string[]>('kr8_my_verify_files').catch(() => [] as string[]);
    if (selfies && selfies.length) await (await v5Client()).storage.from('kr8-verify').remove(selfies);
  } catch {
    // never block deletion on file clean-up
  }
  let keptSignIn = false;
  try {
    const r = await rpc<{ kept_sign_in?: boolean }>('kr8_delete_me2');
    keptSignIn = r?.kept_sign_in === true;
  } catch (e) {
    // a database without 0070 yet: the old call (which deletes the whole sign-in)
    if (v5ErrCode(e) !== 'UNKNOWN') throw e;
    await rpc<void>('kr8_delete_me');
  }
  await v5SignOut();
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('kr8')) localStorage.removeItem(k);
  } catch {
    // ignore
  }
  return { keptSignIn };
}

// ─────────────── photos ───────────────
/** Shrinks a picked photo to a small JPEG data URL (card ~384 px, post ~1080 px) so it fits the database caps. */
export async function v5CompressImage(file: File | string, maxSide: number, maxChars: number): Promise<string> {
  const url = typeof file === 'string' ? file : URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => {
      const i = new Image();
      // onboarding v2: the LINE picture is on another domain; without CORS the canvas is tainted and the prefill silently failed
      if (typeof file === 'string' && /^https?:\/\//.test(file)) i.crossOrigin = 'anonymous';
      i.onload = () => ok(i);
      i.onerror = () => bad(new V5Error('BAD_PHOTO'));
      i.src = url;
    });
    let side = maxSide;
    for (let attempt = 0; attempt < 6; attempt++) {
      const k = Math.min(1, side / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round((img.naturalWidth || 1) * k));
      cv.height = Math.max(1, Math.round((img.naturalHeight || 1) * k));
      const ctx = cv.getContext('2d');
      if (!ctx) throw new V5Error('BAD_PHOTO');
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      for (const q of [0.82, 0.7, 0.58]) {
        const out = cv.toDataURL('image/jpeg', q);
        if (out.startsWith('data:image/jpeg') && out.length <= maxChars) return out;
      }
      side = Math.round(side * 0.75);
    }
    throw new V5Error('BAD_PHOTO');
  } finally {
    if (typeof file !== 'string') URL.revokeObjectURL(url);
  }
}

// ─────────────── STAFF SWIPE: stand QR → live ticket → staff slide (0032, D-10NOV-C) ───────────────
export interface V5StandInfo { id: string; name: string; name_th: string | null; area: string; practice: boolean; deal_en: string | null; deal_th: string | null; treat_id: string | null }
export interface V5Ticket { status: 'ready' | 'used'; code: string; expires_at: string; used_at: string | null; again?: boolean; venue?: V5StandInfo; given_at?: string | null; name?: string | null; photo?: string | null }
/** OPTION A (D-10NOV-E): "I'm here" → live pass; opening it is the use. venue = venue slug or a treat id. confirm = guest said "use it anyway" after KR8_FAR. */
export const v5HerePass = (venue: string, lat: number | null, lng: number | null, confirm = false) =>
  rpc<V5Ticket>('kr8_here_pass', { p_venue: venue, p_lat: lat, p_lng: lng, p_confirm: confirm });
export const v5PassGiven = (code: string) => rpc<{ given_at: string }>('kr8_pass_given', { p_code: code });
export const v5StandInfo = (venue: string) => rpc<V5StandInfo | null>('kr8_stand_info', { p_venue: venue });
export const v5StandTicket = (venue: string, src: string) => rpc<V5Ticket>('kr8_stand_ticket', { p_venue: venue, p_src: src === 'stand' ? 'stand' : 'link' });
export const v5TicketUse = (code: string) => {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const dev = /iPhone|iPad/.test(ua) ? 'ios' : /Android/.test(ua) ? 'android' : 'web';
  return rpc<V5Ticket>('kr8_ticket_use', { p_code: code, p_device: dev });
};

// ─────────────── Stay / Do listings (T-209, 0041) ───────────────
/** A partner stay or "do" (workshop). The partner sets member_price_thb; Kring only shows it. Members only. */
export interface V5Listing { id: string; kind: 'stay' | 'do'; name: string; name_th: string | null; area: string; blurb_en: string | null; blurb_th: string | null;
  photos: string[]; member_price_thb: number; price_unit_en: string | null; price_unit_th: string | null; saving_thb: number | null;
  booking_kind: 'line_oa' | 'line' | 'ig' | 'url'; booking_contact: string; my_code: string }
export const v5Listings = () => rpc<V5Listing[]>('kr8_listings_live');
/** Logs one "Book direct" tap (the proof shown to partners). Fire and forget. */
export const v5ListingTap = (id: string) => rpc<boolean>('kr8_listing_tap', { p_id: id });

// ─────────────── m282 (2 Dec): vote twins + secret chat + aura ───────────────
export type TwinGender = 'female' | 'male' | 'kathoey';
/** one twin card: never a name, photo or member id — `k` is an opaque token, `thumb` a 12x16 px server-made blur */
export interface VoteTwin { k: string; gender: TwinGender; area: string | null; who: string | null; interests: string[]; online: boolean; chat: boolean; thumb: string | null }
export interface VoteTwins { ok: boolean; voted?: boolean; need_gender?: boolean; can_chat?: boolean; day?: string; pick?: string;
  choice_en?: string | null; choice_th?: string | null; total?: number; twins?: VoteTwin[] }
export const v5VoteTwins = (limit = 3) => rpcRaw<VoteTwins>('kr8_vote_twins', { p_limit: limit });
/** body null = only look up an open secret chat with this twin (thread or null) */
export const v5TwinHello = (token: string, body: string | null) => rpcRaw<{ thread: string | null }>('kr8_twin_hello', { p_token: token, p_body: body });
export interface TwinThread { thread_id: string; revealed: boolean; reveal_new: boolean; day: string | null; opened_by_me: boolean; started: string;
  choice_en: string | null; choice_th: string | null; gender: string | null; who: string | null; area: string | null; thumb: string | null;
  mine: number; theirs: number; name: string | null; other_id: string | null; photo: string | null; my_photo: string | null }
export const v5TwinThreads = () => rpcRaw<TwinThread[] | null>('kr8_twin_threads', {}).then((r) => (Array.isArray(r) ? r : [])).catch(() => [] as TwinThread[]);
export const v5TwinSeen = (thread: string) => rpcRaw<void>('kr8_twin_seen', { p_thread: thread }).catch(() => undefined);
export const v5BlockThread = (thread: string) => rpcRaw<void>('kr8_block_thread', { p_thread: thread });
export interface MyAura { face: boolean; photo: boolean; bio: boolean; vote: boolean; reel: boolean; away: number; level: number }
export const v5MyAura = () => rpcRaw<MyAura | null>('kr8_my_aura', {});
export interface V5Pick { post_id: string; first_name: string; caption: string; place_en: string; poster_path: string | null }
/** Deals tab "Locals' pick" (m290, not applied yet): real approved Reels with a place. Empty until the migration is applied or when signed out. */
export async function v5LocalsPicks(): Promise<V5Pick[]> {
  try { const r = await rpc<V5Pick[]>('kr8_locals_picks'); return Array.isArray(r) ? r : []; } catch { return []; }
}

/** m310 (Treasure Locals' picks, 5 Dec): for the curated Ask BKK answer ids, which are still public, and the answerer's card photo
 *  (only for face-checked, promo-ok members; otherwise null → the initial shows). Works signed out. null = m310 not applied yet. */
/** 21 Dec (speed fix 5): Treasure asked twice on every open (two identical 114 KB answers). One answer per list of ids is kept for
 *  5 minutes on this phone; a failed call is not kept. */
const picksMemo = new Map<string, { at: number; p: Promise<Record<string, string | null> | null> }>();
export function v5TreasurePicks(ids: string[]): Promise<Record<string, string | null> | null> {
  const key = ids.slice(0, 8).join(',');
  const hit = picksMemo.get(key);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.p;
  const p = treasurePicksOnce(ids).then((r) => { if (r === null && picksMemo.get(key)?.p === p) picksMemo.delete(key); return r; });
  picksMemo.set(key, { at: Date.now(), p });
  return p;
}
async function treasurePicksOnce(ids: string[]): Promise<Record<string, string | null> | null> {
  try {
    const r = await rpcRaw<{ id: string; photo: string | null }[] | null>('kr8_treasure_picks', { p_ids: ids.slice(0, 8) });
    if (!Array.isArray(r)) return null;
    const o: Record<string, string | null> = {};
    for (const x of r) if (x && typeof x.id === 'string') o[x.id] = typeof x.photo === 'string' && /^(data:image\/|https:\/\/)/.test(x.photo) ? x.photo : null;
    return o;
  } catch { return null; }
}

/** Rings the member earned from friends' confirmed Trip Kit bookings (m294, decision 148). Fails soft to 0 until m294 is applied. */
export async function v5TripRings(): Promise<number> {
  try { const r = await rpc<number>('kr8_my_trip_rings'); return Number(r) || 0; } catch { return 0; }
}

/* ---- Deals traveller tools (m295, FILE ONLY until the founder says go). All fail soft: no rows until m295 is applied. ---- */
export interface V5Going { event_id: string; n: number; names: string[]; me: boolean }
export async function v5EventGoing(ids: string[]): Promise<V5Going[]> {
  // 4 Dec (app audit): "Going" is switched off on kringapp.com until m295 is applied (DealsHome toolsOn = test site), so live never asks
  // for kr8_event_going_list (it answered 404 on every load). The test site still calls it. Remove this line together with toolsOn.
  try { if (/(^|\.)kringapp\.com$/.test(location.hostname)) return []; } catch { /* no window */ }
  try { const r = await rpc<V5Going[]>('kr8_event_going_list', { p_ids: ids }); return Array.isArray(r) ? r : []; } catch { return []; }
}
export async function v5EventGoingSet(id: string, on: boolean): Promise<boolean> {
  try { await rpcRaw('kr8_event_going_set', { p_event: id, p_on: on }); return true; } catch { return false; }
}
export interface V5PriceCheck { id: string; kind: string; what: string; thb: number; fair: number; high: number; created_at: string }
export async function v5PriceChecks(): Promise<V5PriceCheck[]> {
  try { const r = await rpc<V5PriceCheck[]>('kr8_price_checks_recent'); return Array.isArray(r) ? r : []; } catch { return []; }
}
export async function v5PriceCheckAsk(kind: string, what: string, thb: number, photoPath: string | null): Promise<string | null> {
  try { return await rpcRaw<string>('kr8_price_check_ask', { p_kind: kind, p_what: what, p_thb: thb, p_photo: photoPath }); } catch { return null; }
}
export interface V5Scam { id: string; what: string; place: string; created_at: string; confirms: number }
export async function v5ScamReports(): Promise<V5Scam[]> {
  try { const r = await rpc<V5Scam[]>('kr8_scam_reports_live'); return Array.isArray(r) ? r : []; } catch { return []; }
}
export async function v5ScamReport(what: string, place: string): Promise<boolean> {
  try { await rpcRaw('kr8_scam_report', { p_what: what, p_place: place }); return true; } catch { return false; }
}
export async function v5ScamConfirm(id: string): Promise<boolean> {
  try { await rpcRaw('kr8_scam_confirm', { p_id: id }); return true; } catch { return false; }
}

/** Duo streak (m291, not applied yet). touch = start/count today; mine = my duo; asInviter = rows for the notifications list. All fail soft. */
export interface V5Duo { inviter: string; inviter_name: string; inviter_photo: string | null; days: number; today_done: boolean; done: boolean; rings: number; open: boolean;
  /** m482: false = joined with no link and was given a host of the week: never name that stranger */ friend?: boolean }
export const v5DuoTouch = async (): Promise<V5Duo | null> => { try { return (await rpc<V5Duo | null>('kr8_duo_touch')) || null; } catch { return null; } };
export const v5DuoMine = async (): Promise<V5Duo | null> => { try { return (await rpc<V5Duo | null>('kr8_duo_mine')) || null; } catch { return null; } };
export interface V5DuoRow { name: string; user_id: string; days: number; done: boolean; at: string }
export const v5DuoAsInviter = async (): Promise<V5DuoRow[]> => { try { const r = await rpc<V5DuoRow[]>('kr8_duo_as_inviter'); return Array.isArray(r) ? r : []; } catch { return []; } };
/** Onboarding v2 (m296): who a brand-new member says hi to first — the friend who invited them, else this week's host.
 *  Before m296: the duo row (invited members only). Null when nobody fits. Never throws. */
export async function v5FirstHelloTarget(): Promise<{ id: string; name: string; photo: string | null } | null> {
  try {
    const r = await rpc<{ id: string; name: string; photo: string | null } | null>('kr8_first_hello_target');
    if (r && r.id && r.name) return r;
  } catch { /* before m296 */ }
  const d = await v5DuoMine();
  return d && d.inviter && d.inviter_name ? { id: d.inviter, name: d.inviter_name, photo: d.inviter_photo || null } : null;
}
/** m303: after sign-up, the member revealed on the landing (token from kr8_tot_reveal) if they are still eligible; null otherwise
 *  (then the twins list). Never throws. */
export async function v5TotHelloTarget(k: string): Promise<{ id: string; name: string; photo: string | null } | null> {
  if (!/^[0-9a-f]{32}$/.test(k)) return null;
  try { const r = await rpc<{ id: string; name: string; photo: string | null } | null>('kr8_tot_hello_target', { p_k: k }); return r && r.id && r.name ? r : null; } catch { return null; }
}
/** m306 (visitor Me, 5 Dec): this week's top 3 for a signed-out visitor: rank, Rings, the seat's prize, and first name + photo only for
 *  members who may appear publicly (else null = a locked seat). Before m306 is applied: the prizes + week end from the anon board
 *  (never names), so the orb still shows the prize and the countdown. Never throws; null = nothing at all. */
export type BoardPeekRow = { rank: number; rings: number | null; prize: number; name: string | null; photo: string | null };
export type BoardPeek = { ends_at: string | null; top: BoardPeekRow[]; faces: boolean };
export async function v5BoardPeek(): Promise<BoardPeek | null> {
  try {
    const r = await rpcRaw<{ ends_at: string; top: BoardPeekRow[] } | null>('kr8_board_peek', {});
    if (r && Array.isArray(r.top)) return { ends_at: r.ends_at || null, top: r.top.slice(0, 3).map((x) => ({ rank: Number(x.rank) || 0, rings: x.rings ?? null, prize: Number(x.prize) || 0, name: x.name || null, photo: x.photo && /^data:image\/|^https:\/\//.test(x.photo) ? x.photo : null })), faces: true };
  } catch { /* before m306 */ }
  try {
    const r = await rpcRaw<{ ends_at?: string; prizes?: number[] } | null>('kr8_weekly_ranking_lite', { p_scope: 'all' });
    if (r && Array.isArray(r.prizes)) return { ends_at: r.ends_at || null, top: r.prizes.slice(0, 3).map((p, i) => ({ rank: i + 1, rings: null, prize: Number(p) || 0, name: null, photo: null })), faces: false };
  } catch { /* offline */ }
  return null;
}
/** m303 → m297: today's This or That for anyone (signed out too): the question, a live count and server blurs only. Test site without m297:
 *  a clearly fake demo question. Never throws. */
export async function v5TotPublic(): Promise<import('./tot2').TotPublic | null> {
  // m303: the same card plus real members to reveal (or another recent question that has them); null = no pair question at all.
  // 15 Dec (audit): kr8_tot_reveal is granted to signed-out visitors only (m303), so a signed-in member skips it (it always failed
  // with a permission error and fell through to kr8_tot_public anyway).
  let member = false;
  try { member = !!(await (await v5Client()).auth.getSession()).data.session; } catch { member = false; }
  if (!member) try { const r = await rpcRaw<import('./tot2').TotPublic | null>('kr8_tot_reveal', {}); if (r === null) return null; if (r && r.q_en) return { ...r, a_blur: r.a_blur || [], b_blur: r.b_blur || [] }; } catch { /* before m303 */ }
  try { const r = await rpcRaw<import('./tot2').TotPublic | null>('kr8_tot_public', {}); if (r && r.q_en) return { ...r, a_blur: r.a_blur || [], b_blur: r.b_blur || [] }; } catch { /* before m297 */ }
  try { if (!/(^|\.)kringapp\.com$/.test(location.hostname)) return (await import('./tot2')).TOT_DEMO; } catch { /* no window */ }
  return null;
}

/** 26 Dec (first open, m491): the visitor's first screen. Real vote numbers, twins active in the last 2 days (blur, area and an
 *  opaque token only), today's Ask BKK post. null before m491 is applied or when it fails: the screen then shows less, never invents. */
export async function v5FirstOpen(): Promise<import('./firstOpen').FoData | null> {
  try { const r = await rpcRaw<import('./firstOpen').FoData | null>('kr8_first_open', {}); return r && r.q_en ? { ...r, a_blur: r.a_blur || [], b_blur: r.b_blur || [] } : null; } catch { return null; }
}
/** m491: that twin's own answer to today's Ask BKK question (text only), or null */
export async function v5FirstOpenTwin(k: string): Promise<{ id: string; post: string; body: string; at: string } | null> {
  if (!/^[0-9a-f]{32}$/.test(k || '')) return null;
  try { const r = await rpcRaw<{ id: string; post: string; body: string; at: string } | null>('kr8_first_open_twin', { p_k: k }); return r && r.body ? r : null; } catch { return null; }
}

/** Kring Test (m341): the TEST badge and its reset menu, only in the test app (/app/?test=1). */
export function v5TestWorldBoot(): void {
  if (!testWorldActive()) return;
  mountTestBadge({
    reset: (newMember) => rpc('kr8_test_reset', { p_new_member: newMember }),
    signIn: async (email, password) => {
      const { error } = await (await v5Client()).auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
    },
    reload: () => { location.replace(location.pathname + '?test=1'); },
  });
}
