/**
 * 16 Dec: notices when Kring's server (Supabase) cannot be reached. Imported first in main.tsx so the Supabase client
 * picks up this fetch. Two failed calls in a row (network error or gateway 5xx) = down; any good reply = up again.
 * Components listen to the 'kr8:api' window event (detail: true = down).
 */
let fails = 0;
let down = false;
const set = (d: boolean) => {
  if (d === down) return;
  down = d;
  try { window.dispatchEvent(new CustomEvent('kr8:api', { detail: d })); } catch { /* old webview */ }
};
export const apiIsDown = () => down;
if (typeof window !== 'undefined' && typeof window.fetch === 'function' && !(window as unknown as { __kr8ApiWatch?: boolean }).__kr8ApiWatch) {
  (window as unknown as { __kr8ApiWatch?: boolean }).__kr8ApiWatch = true;
  const orig = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    let sb = false;
    try {
      const u = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;
      sb = /\.supabase\.co$/i.test(new URL(u, location.href).hostname);
    } catch { /* not a URL */ }
    if (!sb) return orig(input, init);
    try {
      const r = await orig(input, init);
      if (r.status === 502 || r.status === 503 || r.status === 504 || r.status >= 520) { if (++fails >= 2) set(true); } else { fails = 0; set(false); }
      return r;
    } catch (e) {
      if (!(e && (e as { name?: string }).name === 'AbortError') && ++fails >= 2) set(true);
      throw e;
    }
  };
}
