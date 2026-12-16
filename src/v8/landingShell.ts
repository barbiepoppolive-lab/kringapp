/**
 * The plain-HTML landing in index.html (#kr-shell, 4 Dec, visual audit bug 2): shown at once to a signed-out first-time visitor on a slow
 * phone, then handed over to the app's own landing (V5InviteWelcome). A tap on the plain page before the app was ready is kept in
 * window.__kr8ShellTap and done by the app here.
 */
export type ShellTap = 'line' | 'google' | 'email' | 'peek';
type W = { __kr8ShellTap?: string | null; __kr8ShellDone?: () => void };
const w = (): W => (typeof window === 'undefined' ? {} : (window as unknown as W));

/** the plain landing is on screen (not yet handed over) */
export function shellUp(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.getElementById('kr-shell');
  return !!el && !el.hidden && !el.classList.contains('ks-out');
}
/** what the visitor tapped on the plain landing (read once) */
export function takeShellTap(): ShellTap | null {
  const t = w().__kr8ShellTap;
  if (t) w().__kr8ShellTap = 'done';
  return t === 'line' || t === 'google' || t === 'email' || t === 'peek' ? t : null;
}
/** fade the plain landing out (the app's own screen is underneath) */
export function shellDone(): void { try { w().__kr8ShellDone?.(); } catch { /* ignore */ } }

/** 15 Dec (Thai tester): the plain landing already asked kr8_ref_card for this invite code (to show the friend's name at once).
 *  The app reuses that answer instead of asking again; null when the plain landing did not ask for this code. */
export function takeShellRefCard<T>(code: string): Promise<T> | null {
  const r = (w() as W & { __kr8RefCard?: { code: string; p: Promise<T> } | null }).__kr8RefCard;
  if (!r || !code || r.code !== code.trim().toLowerCase()) return null;
  (w() as W & { __kr8RefCard?: unknown }).__kr8RefCard = null;
  return r.p;
}
