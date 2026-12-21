/**
 * Stale-tab chunk guard (18 Nov, Sentry KRING-WEB-4 / KRING-WEB-2): a tab opened before a deploy asks for a code chunk
 * that the new build no longer has ("Failed to fetch dynamically imported module", Safari "Importing a module script
 * failed"). The fix is a fresh page load. This reloads once, silently, and never loops: at most one reload per 60 s,
 * remembered in sessionStorage (and in memory when storage is blocked). Installed first thing by the app and admin entries.
 * 4 Dec: if it fails again right after that reload, a friendly "Try again" card shows (no second automatic reload, no loop).
 * Sentry drops these errors while a reload is under way (lib/sentry.ts beforeSend) and logs a breadcrumb after it.
 */
export const CHUNK_RELOAD_KEY = 'kr8_chunk_reload_at';
export const CHUNK_RELOAD_GAP_MS = 60_000;
const CHUNK_RE = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|ChunkLoadError|Loading (CSS )?chunk \S+ failed/i;

export function isChunkError(x: unknown): boolean {
  if (!x) return false;
  if (typeof x === 'string') return CHUNK_RE.test(x);
  const e = x as { name?: unknown; message?: unknown };
  return (typeof e.name === 'string' && e.name === 'ChunkLoadError') || (typeof e.message === 'string' && CHUNK_RE.test(e.message));
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;
/** giveUp (4 Dec, founder: "auto-retry so the app reloads by itself if it fails to load"): called once when a chunk fails again
 *  right after the automatic reload, so the member sees a friendly "Try again" instead of a blank or broken screen. */
export interface GuardDeps { now: () => number; store: () => Store | null; reload: () => void; giveUp?: () => void }

/** Pure-ish core so the loop protection can be tested: returns true when it reloaded. */
export function makeReloadOnce(d: GuardDeps) {
  let memAt = 0;
  let reloading = false;
  let gaveUp = false;
  const fn = (): boolean => {
    if (reloading) return true;
    const t = d.now();
    let last = memAt;
    let s: Store | null = null;
    try { s = d.store(); const v = Number(s?.getItem(CHUNK_RELOAD_KEY) || 0); if (v > last) last = v; } catch { s = null; }
    if (last && t - last < CHUNK_RELOAD_GAP_MS) {                // reloaded a moment ago and it failed again: stop, no loop
      if (!gaveUp) { gaveUp = true; try { d.giveUp?.(); } catch { /* never throw from the guard */ } }
      return false;
    }
    memAt = t;
    try { s?.setItem(CHUNK_RELOAD_KEY, String(t)); } catch { /* storage full or blocked: the in-memory flag still guards */ }
    reloading = true;
    d.reload();
    return true;
  };
  fn.reloading = () => reloading;
  return fn;
}

let active: (ReturnType<typeof makeReloadOnce>) | null = null;
/** True while the guard has asked the browser for a fresh load (Sentry drops chunk errors then). */
export const chunkReloadPending = (): boolean => !!active?.reloading();

/** Time of the last guard reload in this tab, if it was within the last 60 s (read once by lib/sentry.ts for a breadcrumb). */
export function recentChunkReload(now = Date.now()): number | null {
  try {
    const v = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
    return v && now - v < CHUNK_RELOAD_GAP_MS ? v : null;
  } catch { return null; }
}

/** The friendly second-failure card (plain DOM, so it works even when React could not render). One language at a time. */
export const CHUNK_RETRY_ID = 'kr8ChunkRetry';
export function showChunkRetry(): void {
  try {
    if (typeof document === 'undefined' || document.getElementById(CHUNK_RETRY_ID)) return;
    let lang = '';
    try { lang = (localStorage.getItem('kr8_lang') || navigator.language || '').slice(0, 2).toLowerCase(); } catch { lang = (navigator.language || '').slice(0, 2).toLowerCase(); }
    const th = lang === 'th';
    const box = document.createElement('div');
    box.id = CHUNK_RETRY_ID;
    box.setAttribute('role', 'alert');
    if (th) box.lang = 'th';
    box.style.cssText = 'position:fixed;left:16px;right:16px;bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:2147483000;max-width:420px;margin:0 auto;'
      + 'background:rgba(16,15,26,.97);color:#fff;border:1px solid rgba(255,255,255,.12);border-radius:18px;padding:16px;box-shadow:0 12px 40px rgba(0,0,0,.45);'
      + 'font:500 14px/1.4 RvInter,"Noto Sans Thai",system-ui,sans-serif;display:flex;align-items:center;gap:12px';
    const msg = document.createElement('div');
    msg.style.cssText = 'flex:1';
    // 22 Dec: plain DOM (React may be down), so the 4 other languages are written here
    const MSG: Record<string, [string, string]> = { zh: ['Kring 没有完全加载。请检查网络后再试一次。', '再试一次'], hi: ['Kring पूरा लोड नहीं हुआ। कनेक्शन जाँचें और फिर कोशिश करें।', 'फिर कोशिश करें'],
      ja: ['Kringを読み込めませんでした。接続を確認してもう一度お試しください。', 'もう一度'], ko: ['Kring을 다 불러오지 못했어요. 연결을 확인하고 다시 해 보세요.', '다시 시도'] };
    const other = MSG[lang];
    msg.textContent = th ? 'โหลดไม่ครบ ลองเช็กอินเทอร์เน็ตแล้วกดลองใหม่' : other ? other[0] : 'Kring didn’t load fully. Check your connection and try again.';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = th ? 'ลองใหม่' : other ? other[1] : 'Try again';
    btn.style.cssText = 'flex:none;border:0;border-radius:999px;padding:10px 18px;background:linear-gradient(135deg,#7381FF,#5B6BFF);color:#fff;font:700 14px system-ui,sans-serif;cursor:pointer';
    btn.onclick = () => { try { sessionStorage.removeItem(CHUNK_RELOAD_KEY); } catch { /* blocked */ } location.reload(); };
    box.appendChild(msg); box.appendChild(btn);
    (document.body || document.documentElement).appendChild(box);
    // 5 Dec (Android QA #3, no signal in the MRT): when the phone is back online (or Kring comes back to the screen online),
    // reload by itself; the Try again button stays for anyone who taps first
    const auto = () => { if (navigator.onLine === false || !document.getElementById(CHUNK_RETRY_ID)) return; try { sessionStorage.removeItem(CHUNK_RELOAD_KEY); } catch { /* blocked */ } location.reload(); };
    window.addEventListener('online', () => setTimeout(auto, 800));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(auto, 800); });
  } catch { /* never throw from the guard */ }
}

/** For code that catches its own import() failure (lazyPart.tsx): reload once, or show the Try again card. True = a chunk error. */
export function handleChunkError(e: unknown): boolean {
  if (!isChunkError(e)) return false;
  installChunkGuard();
  active?.();
  return true;
}

export function installChunkGuard(): void {
  if (typeof window === 'undefined' || active) return;
  const once = makeReloadOnce({
    now: () => Date.now(),
    store: () => window.sessionStorage,
    reload: () => window.location.reload(),
    giveUp: showChunkRetry,
  });
  active = once;
  window.addEventListener('vite:preloadError', (e: Event) => { if (once()) e.preventDefault(); });
  window.addEventListener('unhandledrejection', (e: PromiseRejectionEvent) => { if (isChunkError(e.reason) && once()) e.preventDefault(); });
  window.addEventListener('error', (e: ErrorEvent) => { if ((isChunkError(e.error) || isChunkError(e.message)) && once()) e.preventDefault(); });
}
