/* 21 Dec (speed fix 6): Today and Tools open instantly and work offline. Once the feed is up and the phone is idle, the app asks
 * its service worker (public/sw.js, message 'kr8-warm') to keep the Today / Tools pictures and the Thai font on the phone.
 * Never on Data Saver or 2G, never before the first screen, one picture at a time. */
export function warmOffline(): void {
  try {
    if (typeof navigator === 'undefined' || !navigator.serviceWorker) return;
    const c = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return;
    const go = () => { void navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ type: 'kr8-warm' })).catch(() => undefined); };
    const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 10000 }); else window.setTimeout(go, 3000);
  } catch { /* old browser: nothing kept, everything still works online */ }
}
