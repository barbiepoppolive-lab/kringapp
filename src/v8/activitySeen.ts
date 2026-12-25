/**
 * 26 Dec 2026 (audit release 1, point 52): "seen" for the activity list is kept on the account as well as on this phone
 * (kr8_activity_seen, m489), so a member on a new phone or browser does not see old items as new. The phone copy stays as
 * the fast first answer and as the fallback when the server cannot be reached. Never throws.
 */
import { kxActivitySeen } from './v5Kx';

export const SEEN_KEY = 'kr8_activity_seen';
const ms = (s: string | null | undefined): number => { const n = s ? Date.parse(s) : NaN; return Number.isFinite(n) ? n : 0; };
/** the later of two times, as the string that was given ('' when neither is a time) */
export const seenLater = (a: string | null | undefined, b: string | null | undefined): string => (ms(b) > ms(a) ? b || '' : ms(a) ? a || '' : '');
/** is this row newer than what the member has seen */
export const isUnseen = (at: string | null | undefined, seen: string | null | undefined): boolean => ms(at) > ms(seen);
const localRead = (): string => { try { return localStorage.getItem(SEEN_KEY) || ''; } catch { return ''; } };
const localWrite = (v: string): void => { try { localStorage.setItem(SEEN_KEY, v); } catch { /* private mode */ } };

/** what the member has seen: the later of this phone's copy and the account's copy; the phone copy is brought up to date */
export async function seenRead(fetchSrv: () => Promise<string | null> = () => kxActivitySeen()): Promise<string> {
  const local = localRead();
  let srv: string | null = null;
  try { srv = await fetchSrv(); } catch { srv = null; }
  const seen = seenLater(local, srv);
  if (seen && seen !== local) localWrite(seen);
  return seen;
}
/** mark as seen up to this time, on the phone at once and on the account in the background */
export function seenMark(at: string, send: (at: string) => Promise<string | null> = (x) => kxActivitySeen(x)): void {
  if (!ms(at)) return;
  localWrite(at);
  try { void send(at).catch(() => undefined); } catch { /* never block the screen */ }
}
