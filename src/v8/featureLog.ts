/**
 * 23 Dec 2026 (guest entry): one counter each time a feature opens, for members and guests: kr8_log_client kind 'feature_open',
 * code = today_board | tool_driver | tool_sign | tool_call | tool_price | tool_wai | treasure_tab.
 * The server keeps a guest's row only once m470 is applied (before that it ignores this kind from signed-out phones). Never throws.
 */
import { v5LogClient } from './v5Live';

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
const once = new Set<string>();
export const COUNT_CODE = /^[a-z0-9_]{2,20}$/;
export const featureOnce = (code: string, detail?: string): void => {
  try {
    if (!COUNT_CODE.test(code)) return;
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
export const msgKindOf = (search: string): string | null => { try { const n = new URLSearchParams(search).get('n') || ''; return /^[a-z_]{2,20}$/.test(n) ? n : null; } catch { return null; } };
