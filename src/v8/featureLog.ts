/**
 * 23 Dec 2026 (guest entry): one counter each time a feature opens, for members and guests: kr8_log_client kind 'feature_open',
 * code = today_board | tool_driver | tool_sign | tool_call | tool_price | tool_wai | treasure_tab.
 * The server keeps a guest's row only once m470 is applied (before that it ignores this kind from signed-out phones). Never throws.
 */
import { v5LogClient } from './v5Live';
import { testWorldActive } from './testWorld';
import { isNative } from './native';

export const FEATURE_KIND = 'feature_open';
export type FeatureCode = 'today_board' | 'tool_driver' | 'tool_sign' | 'tool_call' | 'tool_price' | 'tool_wai' | 'treasure_tab';
export const featureOpen = (code: FeatureCode): void => { try { v5LogClient(FEATURE_KIND, code); } catch { /* never block the screen */ } };

/**
 * 26 Dec 2026 (audit release 1, counting only): one row the first time each thing opens in a visit, so the app can tell
 * what members use: tabs (tab_*), feed modes (feed_*), sheets (sheet_*), Soi signs (soi_*), Kaew and Mango hints shown and
 * tapped (hint_show_* / hint_tap_*), a Treasure offer looked at (offer_view, detail = offer id) and an outside message that
 * was tapped (msg_open, detail = the message kind). Once per code per visit keeps a member far under the hourly log cap.
 * Signed-out phones: the server keeps only the codes it lists, the rest are dropped there. Never throws.
 */
/**
 * 26 Dec (founder: "make sure you aren't counting Claude on testers link"): our own checks are never counted. A browser driven by
 * a script (navigator.webdriver, a Headless / Playwright / Puppeteer agent), the Kring Test world, and any copy of the app that is
 * not the real site (preview *.pages.dev, localhost) send nothing. The server drops the same again, plus team and admin accounts.
 */
export interface OwnEnv { host: string; ua: string; webdriver: boolean; testWorld: boolean }
export const isOwnTraffic = (e: OwnEnv): boolean =>
  e.testWorld || e.webdriver || /headless|playwright|puppeteer/i.test(e.ua) || /(\.pages\.dev|^localhost|^127\.|^0\.0\.0\.0|^192\.168\.|^10\.)/i.test(e.host) || e.host === '';
const envNow = (): OwnEnv => ({
  host: isNative() ? 'kringapp.com' : typeof location !== 'undefined' ? location.hostname : '',   // the installed app's own page is https://localhost: that is a real member
  ua: typeof navigator !== 'undefined' ? navigator.userAgent : '',
  webdriver: typeof navigator !== 'undefined' && !!(navigator as Navigator & { webdriver?: boolean }).webdriver,
  testWorld: testWorldActive(),
});
let ownCheck: () => boolean = () => isOwnTraffic(envNow());
/** test only */
export const featureOwnCheck = (f: (() => boolean) | null): void => { ownCheck = f || (() => isOwnTraffic(envNow())); };
const msgKindOfRaw = (search: string): string | null => { try { const n = new URLSearchParams(search).get('n') || ''; return /^[a-z_]{2,20}$/.test(n) ? n : null; } catch { return null; } };
const once = new Set<string>();
export const COUNT_CODE = /^[a-z0-9_]{2,20}$/;
export const featureOnce = (code: string, detail?: string): void => {
  try {
    if (!COUNT_CODE.test(code) || ownCheck()) return;
    const d = detail ? String(detail).slice(0, 64) : '';
    const k = `${code}|${d}`;
    if (once.has(k)) return;
    once.add(k);
    void v5LogClient(FEATURE_KIND, code, d || undefined);
  } catch { /* never block the screen */ }
};
/** test only */
export const featureOnceReset = (): void => { once.clear(); };
/** ?n=<kind> on a link from a LINE, push or email message: which message brought this visit (letters and _ only). */
/** read once when the app file loads, before any screen tidies the address */
export const BOOT_MSG: string | null = (() => { try { return typeof location !== 'undefined' ? msgKindOfRaw(location.search) : null; } catch { return null; } })();
export const msgKindOf = (search: string): string | null => { try { const n = new URLSearchParams(search).get('n') || ''; return /^[a-z_]{2,20}$/.test(n) ? n : null; } catch { return null; } };
