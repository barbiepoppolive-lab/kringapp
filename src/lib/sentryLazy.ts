/**
 * K-006 (18 Nov): the member app loads Sentry (about 80 KB gzip) after the first screen instead of in the eager vendor chunk.
 * Same rule as lib/sentry.ts: errors are only sent from the live site. Errors that happen before Sentry has loaded are kept
 * here and sent as soon as it is ready, so nothing from the first seconds is lost.
 */
import { chunkReloadPending, isChunkError } from './chunkGuard';

const onLive = typeof location !== 'undefined' && /(^|\.)kringapp\.com$/.test(location.hostname);

const slowLine = (): boolean => {
  try {
    const c = (navigator as unknown as { connection?: { effectiveType?: string; saveData?: boolean } }).connection;
    return !c || !c.effectiveType || /(^|-)(2g|3g)$/.test(c.effectiveType) || !!c.saveData || performance.now() > 8000;
  } catch { return true; }
};

/** 21 Dec (speed fix 5b): Settings "Analytics & error reports" OFF. If Sentry already loaded, close it; if not, it never starts
 *  (lib/sentry.ts reads the same consent before init). The member app no longer imports lib/sentry directly for this, which had
 *  pulled the 151 KB Sentry chunk into the start-up downloads. */
let loaded: Promise<{ Sentry: { close: (t?: number) => PromiseLike<boolean> } }> | null = null;
export function stopSentry(): void {
  if (loaded) void loaded.then(({ Sentry }) => Sentry.close(0)).catch(() => undefined);
}

export function startSentryLater(): void {
  if (!onLive || typeof window === 'undefined') return;
  const early: unknown[] = [];
  const keep = (x: unknown) => !(chunkReloadPending() && isChunkError(x));
  const onError = (e: ErrorEvent) => { if (early.length < 20 && keep(e.error ?? e.message)) early.push(e.error ?? e.message); };
  const onReject = (e: PromiseRejectionEvent) => { if (early.length < 20 && keep(e.reason)) early.push(e.reason); };
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onReject);
  const load = () => {
    loaded = import('./sentry');
    loaded
      .then(({ Sentry }) => {
        window.removeEventListener('error', onError);
        window.removeEventListener('unhandledrejection', onReject);
        for (const x of early.splice(0)) if (keep(x)) Sentry.captureException(x);
      })
      .catch(() => undefined);
  };
  const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  // 16 Dec (slow data): Sentry is 155 KB. On Slow 3G it used to download right after the app code, in front of the first Reels.
  // It now waits until the first screen has had ~12 s of quiet (or 3 s on a fast line), then loads when the phone is idle.
  const later = () => { window.setTimeout(() => { if (w.requestIdleCallback) w.requestIdleCallback(load, { timeout: 4000 }); else load(); }, slowLine() ? 12000 : 3000); };
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
}
