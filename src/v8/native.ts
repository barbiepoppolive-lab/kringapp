// Bundled Android app (Capacitor). Plain-JS bridge via window.Capacitor, no npm imports, so the website build is untouched.
// Origin inside the app is https://localhost, so anything that must be a real kringapp.com link (shares, OAuth returns) uses siteOrigin().
type CapPlugin = { open?: (o: { url: string }) => Promise<void>; close?: () => Promise<void>; exitApp?: () => Promise<void>;
  addListener?: (e: string, cb: (d: { url: string }) => void) => unknown };
type CapGlobal = { isNativePlatform?: () => boolean; Plugins?: Record<string, CapPlugin> };
const cap = (): CapGlobal | undefined => (typeof window === 'undefined' ? undefined : (window as unknown as { Capacitor?: CapGlobal }).Capacitor);
export const isNative = (): boolean => { try { return !!cap()?.isNativePlatform?.(); } catch { return false; } };
/** https://kringapp.com in the app, the page's own origin on the website. */
export const siteOrigin = (): string => (isNative() ? 'https://kringapp.com' : typeof location !== 'undefined' ? location.origin : 'https://kringapp.com');
/** Opens a link in the system browser (Chrome Custom Tab). */
export async function openSystemBrowser(url: string): Promise<boolean> {
  try { await cap()?.Plugins?.Browser?.open?.({ url }); return true; } catch { return false; }
}
let wired = false;
/** App Link / custom-scheme returns: Google (…/app/?code=) and LINE (…/app/line-callback.html?code=&state=) come back here from the browser tab. */
export function initNativeAuthReturn(exchange: (code: string) => Promise<void>): void {
  if (wired || !isNative()) return;
  wired = true;
  try {
    cap()?.Plugins?.App?.addListener?.('appUrlOpen', (d) => {
      let u: URL;
      try { u = new URL(d.url); } catch { return; }
      void cap()?.Plugins?.Browser?.close?.()?.catch?.(() => {});
      if (/\/app\/line-callback\.html$/.test(u.pathname)) { location.replace(`${import.meta.env.BASE_URL}line-callback.html${u.search}`); return; }
      const code = u.searchParams.get('code');
      if (code) void exchange(code).catch(() => {});
    });
  } catch { /* plugin missing: nothing to wire */ }
}

/** 4 Dec (member report: Back closed the whole app). Android Back in the app: onBack() closes the newest layer or goes to the Feed
 *  and returns true; on the Feed with nothing open it returns false → first press shows a hint, a second press within 2 s exits. */
export function initNativeBack(onBack: () => boolean, onExitHint: () => void): () => void {
  if (!isNative()) return () => undefined;
  const app = cap()?.Plugins?.App;
  let last = 0;
  let dead = false;
  let handle: { remove?: () => unknown } | undefined;
  try {
    const r = app?.addListener?.('backButton', () => {
      try { if (onBack()) return; } catch { /* fall through to the exit hint */ }
      const now = Date.now();
      if (now - last < 2000) { void app?.exitApp?.()?.catch?.(() => undefined); return; }
      last = now;
      onExitHint();
    });
    void Promise.resolve(r).then((h) => { handle = h as { remove?: () => unknown } | undefined; if (dead) void handle?.remove?.(); }).catch(() => undefined);
  } catch { /* plugin missing: Android keeps its default */ }
  return () => { dead = true; void handle?.remove?.(); };
}
