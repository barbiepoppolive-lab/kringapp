/**
 * 23 Dec 2026 (guest entry): one counter each time a feature opens, for members and guests: kr8_log_client kind 'feature_open',
 * code = today_board | tool_driver | tool_sign | tool_call | tool_price | tool_wai | treasure_tab.
 * The server keeps a guest's row only once m470 is applied (before that it ignores this kind from signed-out phones). Never throws.
 */
import { v5LogClient } from './v5Live';

export const FEATURE_KIND = 'feature_open';
export type FeatureCode = 'today_board' | 'tool_driver' | 'tool_sign' | 'tool_call' | 'tool_price' | 'tool_wai' | 'treasure_tab';
export const featureOpen = (code: FeatureCode): void => { try { v5LogClient(FEATURE_KIND, code); } catch { /* never block the screen */ } };
