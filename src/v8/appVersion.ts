/**
 * J1 (15 Nov): an installed app left open for days keeps running old code. The build writes /app/version.json
 * (served no-cache); this compares it with the version baked into the bundle when the app comes back to the screen
 * and every 30 minutes. Coming back from the background with nothing in progress → reload at once (nobody is mid-action);
 * while the member is using the app → a small "อัปเดตใหม่ · แตะเพื่อรีเฟรช" chip instead.
 * A code chunk from an old build failing to load is handled by lib/chunkGuard.ts (installed by the entry, before React).
 */
declare const __KR8_RELEASE__: string;
export const APP_RELEASE = typeof __KR8_RELEASE__ === 'string' ? __KR8_RELEASE__ : 'dev';

export async function latestRelease(base: string, f: typeof fetch = fetch): Promise<string | null> {
  try {
    const r = await f(`${base}version.json?t=${Date.now()}`, { cache: 'no-store', credentials: 'omit' });
    if (!r.ok) return null;
    const j = (await r.json()) as { v?: unknown };
    return typeof j.v === 'string' ? j.v : null;
  } catch { return null; }
}
/** Pure: what to do with a version we just read. */
export function versionAction(current: string, latest: string | null, resumed: boolean, busy: boolean): 'none' | 'reload' | 'chip' {
  if (!latest || current === 'dev' || latest === current) return 'none';
  return resumed && !busy ? 'reload' : 'chip';
}
const typing = () => { const a = document.activeElement as HTMLElement | null; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); };

/** round 21b: the running bundle (main-*.js) and the one /app/ serves now */
export const runningMain = (): string | null => {
  const s = Array.from(document.querySelectorAll('script[src]')).map((x) => (x as HTMLScriptElement).src).find((u) => /\/assets\/main-[A-Za-z0-9_-]+\.js/.test(u));
  return s ? (s.match(/main-[A-Za-z0-9_-]+\.js/) || [null])[0] : null;
};
export async function latestMain(base: string, f: typeof fetch = fetch): Promise<string | null> {
  try {
    const r = await f(`${base}?v=${Date.now()}`, { cache: 'no-store', credentials: 'omit' });
    if (!r.ok) return null;
    return ((await r.text()).match(/main-[A-Za-z0-9_-]+\.js/) || [null])[0];
  } catch { return null; }
}
/** Pure (round 21b): newer build found → reload when the member is on a list screen, else the chip. Never loops: a build we
 *  already reloaded into once (sessionStorage) only gets the chip. */
export function updateAction(cur: { rel: string; main: string | null }, got: { rel: string | null; main: string | null }, busy: boolean, tried: string | null): { a: 'none' | 'reload' | 'chip'; to: string | null } {
  const byMain = !!got.main && !!cur.main && got.main !== cur.main;
  const byRel = !!got.rel && cur.rel !== 'dev' && got.rel !== cur.rel;
  if (!byMain && !byRel) return { a: 'none', to: null };
  const to = (byMain ? got.main : got.rel) as string;
  if (tried === to) return { a: 'chip', to };
  return { a: busy ? 'chip' : 'reload', to };
}
/** a list screen: nothing typed, no camera (face check), no open sheet / dialog (post, chat, claim, vote) */
export const onListScreen = (): boolean => !typing() && !document.querySelector('.lw.lw-busy') && !document.querySelector('[role="dialog"], [aria-modal="true"], video[autoplay][playsinline]:not([src])')
  && !Array.from(document.querySelectorAll('textarea, input[type="text"], input:not([type])')).some((x) => !!(x as HTMLInputElement).value?.trim());

export function installVersionWatch(base: string, isBusy: () => boolean, onChip: () => void, log?: (code: string, detail: string) => void): () => void {
  let dead = false; let pend: string | null = null; let chipShown = false;
  const KEY = 'kr8_upd_tried';
  const tried = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
  const busy = () => isBusy() || !onListScreen();
  const go = (to: string, how: string) => {
    try { sessionStorage.setItem(KEY, to); } catch { /* private mode: still reload once */ }
    try { log?.('app_update', `${runningMain() || APP_RELEASE} -> ${to} (${how})`); } catch { /* never block */ }
    setTimeout(() => location.reload(), 150);
  };
  const check = async () => {
    const [rel, main] = await Promise.all([latestRelease(base), latestMain(base)]);
    if (dead) return;
    const r = updateAction({ rel: APP_RELEASE, main: runningMain() }, { rel, main }, busy(), tried());
    if (r.a === 'reload' && r.to) go(r.to, 'auto');
    else if (r.a === 'chip') { pend = r.to; if (!chipShown) { chipShown = true; onChip(); try { log?.('app_update_chip', String(r.to)); } catch { /* */ } } }
  };
  let last = 0;
  const vis = () => { if (document.visibilityState === 'visible' && Date.now() - last > 20_000) { last = Date.now(); void check(); } };
  document.addEventListener('visibilitychange', vis);
  window.addEventListener('focus', vis);
  window.addEventListener('pageshow', vis);
  const t = setInterval(() => { if (document.visibilityState === 'visible') void check(); }, 5 * 60_000);
  // a newer build is waiting while the member is busy: reload as soon as they are back on a list screen (once)
  const w = setInterval(() => { if (pend && pend !== tried() && document.visibilityState === 'visible' && !busy()) { const to = pend; pend = null; go(to, 'idle'); } }, 15_000);
  const first = setTimeout(() => void check(), 20_000);
  return () => { dead = true; document.removeEventListener('visibilitychange', vis); window.removeEventListener('focus', vis); window.removeEventListener('pageshow', vis); clearInterval(t); clearInterval(w); clearTimeout(first); };
}
