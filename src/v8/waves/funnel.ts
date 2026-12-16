/**
 * Wave 1 funnel events (8 Dec 2026). Every step goes to the existing client events (kr8_log_client, kind 'funnel', code = step).
 * No new table, no new RPC. Pure and import-free so v5Live can call it without a circular import: the caller passes the logger.
 * A step marked `once` is sent once per phone (localStorage), so a funnel row means "the first time this phone did it".
 * Steps (code):
 *   signin_start / signin_ok                      sign-in tapped / member is back signed in (detail = google | line)
 *   card_made                                     member card saved
 *   face_start / face_fail / face_done            face check (face_fail detail = reason: cam_denied, cam_timeout, no_camera, turn_left, same_face, ...)
 *   first_post                                    first Reel / photo / Soi post / Ask BKK question or answer
 *   hello_sent / hello_sent_all                   first hello (once) / every hello
 *   reply_received                                first reply to a hello of mine
 *   push_shown / push_accepted / push_denied      our pre-screen shown / browser prompt allowed / blocked (the older 'push_prompt' rows stay)
 *   share_tap                                     any share tap (detail = where: line, copy, native, win_line, ...)
 */
export type Logger = (kind: string, code?: string, detail?: string) => void;

export const FUNNEL_KIND = 'funnel';

type Step = { step: string; once?: boolean; also?: { step: string; once?: boolean } };
/** RPC name -> funnel step, sent after the RPC succeeded. */
export const FUNNEL_RPC: Record<string, Step> = {
  kr8_save_card: { step: 'card_made', once: true },
  kr8_send_hello: { step: 'hello_sent_all', also: { step: 'hello_sent', once: true } },
  kr8_reel_hello: { step: 'hello_sent_all', also: { step: 'hello_sent', once: true } },
  kr8_twin_hello: { step: 'hello_sent_all', also: { step: 'hello_sent', once: true } },
  kr8_soi_post: { step: 'first_post', once: true },
  kr8_soi_ask: { step: 'first_post', once: true },
  kr8_ask_answer: { step: 'first_post', once: true },
  kr8_create_reel_v2: { step: 'first_post', once: true },
  kr8_create_reel: { step: 'first_post', once: true },
};

const key = (step: string) => 'kr8_wf_' + step;
function seen(step: string): boolean { try { return localStorage.getItem(key(step)) === '1'; } catch { return false; } }
function mark(step: string): void { try { localStorage.setItem(key(step), '1'); } catch { /* private mode: sends again, harmless */ } }

/** Send one funnel step. once = only the first time on this phone. Never throws. */
export function funnel(log: Logger, step: string, detail?: string, once = false): boolean {
  try {
    if (!/^[a-z_]{2,40}$/.test(step)) return false;
    if (once) { if (seen(step)) return false; mark(step); }
    log(FUNNEL_KIND, step, detail);
    return true;
  } catch { return false; }
}

/** Called by v5Live after an RPC succeeded. */
export function funnelAfterRpc(fn: string, log: Logger): void {
  const s = FUNNEL_RPC[fn];
  if (!s) return;
  funnel(log, s.step, undefined, !!s.once);
  if (s.also) funnel(log, s.also.step, undefined, !!s.also.once);
}

/** Sign-in tapped. Visitors may only log under 'join_prompt' (m217), so that is where the start goes; the marker is read after the redirect. */
export function funnelSignInStart(log: Logger, provider: 'google' | 'line' | 'email'): void {
  try { localStorage.setItem('kr8_wf_si', provider); } catch { /* ignore */ }
  try { log('join_prompt', 'signin_' + provider, 'wf'); } catch { /* ignore */ }
}
/** The member is signed in again after a sign-in tap. */
export function funnelSignedIn(log: Logger): void {
  try {
    const p = localStorage.getItem('kr8_wf_si');
    if (!p) return;
    localStorage.removeItem('kr8_wf_si');
    log(FUNNEL_KIND, 'signin_ok', p);
  } catch { /* ignore */ }
}

/** Face-check failure code -> short reason for the funnel. */
export function faceReason(code: string | null | undefined): string {
  const c = String(code || '').toLowerCase();
  if (/notallowed|permission|denied/.test(c)) return 'cam_denied';
  if (/timeout/.test(c)) return 'cam_timeout';
  if (/notfound|devicesnotfound|nodevice/.test(c)) return 'no_camera';
  if (/notreadable|trackstart/.test(c)) return 'cam_busy';
  if (/turn_?left|turn_?right|turn/.test(c)) return 'turn';
  if (/same_?face/.test(c)) return 'same_face';
  if (/no_?face|noface/.test(c)) return 'no_face';
  return c.replace(/[^a-z_]/g, '_').slice(0, 24) || 'unknown';
}

/** Threads I opened (hello sent by me) where the other person wrote back (status 'open' = both sides spoke, or a message from them is loaded). */
export const repliedThreads = (threads: { v5OpenedByMe?: boolean; v5Status?: string; messages?: { sender: string }[] }[]): number =>
  threads.filter((t) => t.v5OpenedByMe && (t.v5Status === 'open' || (t.messages || []).some((m) => m.sender === 'them'))).length;
/** First scan on this phone only records how many replied threads exist (so an old reply never opens a pre-screen on first load).
 *  Later: the count went up = a new reply arrived -> one 'reply_received' (first time only) and true (the caller may offer the notification pre-screen). */
export function funnelReplyScan(log: Logger, threads: { v5OpenedByMe?: boolean; v5Status?: string; messages?: { sender: string }[] }[]): boolean {
  if (!threads.length) return false;
  const n = repliedThreads(threads);
  let base: string | null = null;
  try { base = localStorage.getItem('kr8_wf_rbase'); } catch { /* ignore */ }
  const store = (v: number) => { try { localStorage.setItem('kr8_wf_rbase', String(v)); } catch { /* ignore */ } };
  if (base === null) { store(n); return false; }
  if (n > Number(base)) { store(n); funnel(log, 'reply_received', undefined, true); return true; }
  return false;
}
