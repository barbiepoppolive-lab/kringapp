// 4 Dec (member report: "Back closes the whole app"): one stack of open layers (Reel player, sheets, pages on top of a tab).
// Phone Back (Android app: Capacitor backButton; website: browser Back via one history step per layer) closes the newest layer first.
// No React import here, so it can be unit-tested and reused by any screen through useBackLayer().
import { useEffect, useRef } from 'react';

type Layer = { lid: number; close: () => void; hist: boolean };
const stack: Layer[] = [];
let seq = 0;
let ignore = 0;
const handled = new WeakSet<Event>();

const histState = (): { kr8?: string; lid?: number } | null => {
  try { return (typeof history !== 'undefined' && history.state) || null; } catch { return null; }
};

/** Opens a layer. Returns the function that removes it again (when the layer closes by its own ✕ / swipe). */
export function pushLayer(close: () => void, opts: { history?: boolean } = {}): () => void {
  const layer: Layer = { lid: ++seq, close, hist: opts.history !== false };
  stack.push(layer);
  if (layer.hist) { try { history.pushState({ kr8: 'layer', lid: layer.lid }, ''); } catch { layer.hist = false; } }
  return () => {
    const i = stack.indexOf(layer);
    if (i < 0) return;               // already closed by Back
    stack.splice(i, 1);
    if (layer.hist && histState()?.lid === layer.lid) {
      ignore += 1;
      try { history.back(); } catch { ignore -= 1; }
    }
  };
}

/** Back pressed in the app: closes the newest layer. false = nothing open. */
export function closeTop(): boolean {
  const top = stack.pop();
  if (!top) return false;
  if (top.hist && histState()?.lid === top.lid) {
    ignore += 1;
    try { history.back(); } catch { ignore -= 1; }
  }
  try { top.close(); } catch { /* ignore */ }
  return true;
}

export const openLayers = (): number => stack.length;
/** popstate listeners elsewhere skip an event this module already used */
export const popHandled = (e: Event): boolean => handled.has(e);

function onPop(e: PopStateEvent) {
  if (ignore > 0) { ignore -= 1; handled.add(e); return; }
  // the browser left the newest layer's history step (landed below it): close that layer
  let top: Layer | undefined;
  for (let i = stack.length - 1; i >= 0; i -= 1) if (stack[i].hist) { top = stack[i]; break; }
  if (!top) return;
  const st = histState();
  if (st && st.kr8 === 'layer' && st.lid === top.lid) return;   // a step above it (a sheet) was popped: not ours
  if (st && st.kr8 !== 'layer' && st.kr8) {
    // landed on a sheet/tab step: it is ours only if that step is older than the layer, i.e. the layer was the newest entry.
    // Sheets opened after the layer are layers too (useBackLayer with history:false), so the newest stack entry decides.
    const newest = stack[stack.length - 1];
    if (newest !== top) return;
  }
  stack.splice(stack.indexOf(top), 1);
  handled.add(e);
  try { top.close(); } catch { /* ignore */ }
}
if (typeof window !== 'undefined') window.addEventListener('popstate', onPop);

/** React: while `open` is true this screen is a Back layer; Back calls `close`. */
export function useBackLayer(open: boolean, close: () => void, opts: { history?: boolean } = {}): void {
  const ref = useRef(close);
  ref.current = close;
  const hist = opts.history !== false;
  useEffect(() => {
    if (!open) return undefined;
    return pushLayer(() => ref.current(), { history: hist });
  }, [open, hist]);
}

/** tests only */
export function _resetBackStack(): void { stack.length = 0; ignore = 0; seq = 0; }
