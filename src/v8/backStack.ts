// 4 Dec (member report: "Back closes the whole app"): one stack of open layers (Reel player, sheets, pages on top of a tab).
// Phone Back (Android app: Capacitor backButton; website: browser Back via one history step per layer) closes the newest layer first.
// No React import here, so it can be unit-tested and reused by any screen through useBackLayer().
import { useEffect, useRef, useState } from 'react';

type Layer = { close: () => void };
const stack: Layer[] = [];
// 24 Dec: ONE place writes history for Back. A layer only joins the stack; sync() then makes the number of history steps match it,
// after the whole React commit. So closing one screen while opening another (same tap) can never race a history.back() against a
// pushState (that left no step behind and the next Back closed the whole app), and ✕ / Back / Forward all end in the same place.
const histDepth = (): number => {
  try { const st = history.state as { kr8?: string; d?: number } | null; return st && st.kr8 === 'layer' ? st.d || 0 : 0; } catch { return 0; }
};
let depth = typeof history !== 'undefined' ? histDepth() : 0;   // our steps under (and including) the current one
let stale = depth > 0;                                           // steps left over from before a reload
let moving = 0;                                                  // timer id while our own history.go() is on its way
let queued = false;

/** Before the first tap the browser would skip a step we add, and a visitor from Google must be able to go straight back. */
const tapped = (): boolean => {
  const ua = typeof navigator === 'undefined' ? undefined : (navigator as { userActivation?: { hasBeenActive: boolean } }).userActivation;
  return !ua || ua.hasBeenActive;
};

function sync(): void {
  queued = false;
  if (moving || typeof history === 'undefined') return;
  const want = stack.length;
  const have = histDepth();
  depth = have;
  try {
    if (want > have && tapped()) {
      for (let d = have + 1; d <= want; d += 1) history.pushState({ kr8: 'layer', d }, '');
      depth = want;
    } else if (want < have) {
      moving = window.setTimeout(() => { moving = 0; }, 1000);
      history.go(want - have);
    }
  } catch { /* no history (embedded) */ }
}
function schedule(): void {
  if (queued) return;
  queued = true;
  queueMicrotask(sync);
}

/** Opens a layer. Returns the function that removes it again (when the layer closes by its own ✕ / swipe). */
export function pushLayer(close: () => void): () => void {
  const layer: Layer = { close };
  stack.push(layer);
  schedule();
  return () => {
    const i = stack.indexOf(layer);
    if (i < 0) return;               // already closed by Back
    stack.splice(i, 1);
    schedule();
  };
}

const shut = (l: Layer | undefined) => { try { l?.close(); } catch { /* ignore */ } };

/** Back pressed in the app: closes the newest layer. false = nothing open. */
export function closeTop(): boolean {
  const top = stack.pop();
  if (!top) return false;
  schedule();
  shut(top);
  return true;
}

export const openLayers = (): number => stack.length;

function onPop() {
  if (moving) { window.clearTimeout(moving); moving = 0; depth = histDepth(); schedule(); return; }
  const now = histDepth();
  const steps = depth - now;
  depth = now;
  let closed = 0;
  while (closed < steps && stack.length) { closed += 1; shut(stack.pop()); }
  // a step left from before a reload closes nothing: go on, so that press is not wasted
  if (!closed && steps > 0 && stale && now === 0) { stale = false; try { history.back(); } catch { /* ignore */ } return; }
  schedule();   // Forward (more steps than screens) goes straight back again
}
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', onPop);
  // the first tap: screens that opened by themselves before it get their Back step now
  for (const ev of ['pointerup', 'keyup'] as const) window.addEventListener(ev, () => { if (stack.length > histDepth()) schedule(); }, true);
}

/** React: while `open` is true this screen is a Back layer; Back calls `close`. */
export function useBackLayer(open: boolean, close: () => void): void {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => {
    if (!open) return undefined;
    return pushLayer(() => ref.current());
  }, [open]);
}

/** As useBackLayer(true, …) for a screen that is only mounted while it is open; waits one commit so the screen under it (opened in
 *  the same tap) is registered first and Back closes this one before it. */
export function useBackLayerOver(open: boolean, close: () => void): void {
  const [armed, setArmed] = useState(false);
  useEffect(() => { setArmed(true); }, []);
  useBackLayer(armed && open, close);
}

/** tests only */
export function _resetBackStack(): void { stack.length = 0; depth = 0; moving = 0; queued = false; stale = false; }
