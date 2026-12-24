/** The like / save / follow a visitor tapped before joining. Kept on this phone (LINE and Google leave the page), done once after sign-up. */
const KEY = 'kr8_pending_act';
const KEEP_MS = 30 * 60_000;
export type PendingAct = { kind: 'like' | 'save' | 'follow'; id: string; t: number };

export function keepPendingAct(kind: PendingAct['kind'], id: string): void {
  try { localStorage.setItem(KEY, JSON.stringify({ kind, id, t: Date.now() })); } catch { /* private */ }
}
export function peekPendingAct(): PendingAct | null {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || 'null') as PendingAct | null;
    return a && typeof a.id === 'string' && Date.now() - a.t < KEEP_MS ? a : null;
  } catch { return null; }
}
export function clearPendingAct(): void { try { localStorage.removeItem(KEY); } catch { /* private */ } }
