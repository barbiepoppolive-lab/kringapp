/** 16 Dec: analytics + error-report choice for this device. 'no' turns off Cloudflare Insights and Sentry. */
const KEY = 'kr8_consent';
export type Consent = 'ok' | 'no' | null;
export function getConsent(): Consent {
  try { const v = localStorage.getItem(KEY); return v === 'ok' || v === 'no' ? v : null; } catch { return null; }
}
export function setConsent(v: 'ok' | 'no'): void {
  try { localStorage.setItem(KEY, v); } catch { /* private mode: choice lasts until the tab closes */ }
}
/** Stops the Cloudflare Insights beacon (injected by Cloudflare at the edge) from sending and removes its script tag. */
export function blockInsights(): void {
  try {
    const bad = (u: unknown) => /cloudflareinsights\.com|cdn-cgi\/rum/i.test(String(u));
    const sb = navigator.sendBeacon?.bind(navigator);
    if (sb) navigator.sendBeacon = (u: string | URL, d?: BodyInit | null) => (bad(u) ? true : sb(u, d));
    const kill = () => document.querySelectorAll('script[src*="cloudflareinsights.com"]').forEach((s) => s.remove());
    kill();
    new MutationObserver(kill).observe(document.documentElement, { childList: true, subtree: true });
  } catch { /* nothing to block */ }
}
