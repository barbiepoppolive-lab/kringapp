/** Wave 2: unread counts for the chat bubble, the Feed tab and the app icon (8 Dec 2026). Pure. */
export interface UnreadThread { unread?: boolean; unreadN?: number }
export function unreadCount(threads: UnreadThread[], requests: number): number {
  let n = Math.max(0, Math.floor(requests || 0));
  for (const t of threads) if (t.unread) n += t.unreadN && t.unreadN > 0 ? Math.floor(t.unreadN) : 1;
  return n;
}
export const unreadLabel = (n: number): string => (n > 9 ? '9+' : String(n));
/** The little number on the phone's home-screen icon (installed app only; ignored where the browser has no badge API). */
export function setIconBadge(n: number): void {
  try {
    const nav = navigator as unknown as { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (n > 0) void nav.setAppBadge?.(n)?.catch?.(() => undefined); else void nav.clearAppBadge?.()?.catch?.(() => undefined);
  } catch { /* not supported */ }
}
