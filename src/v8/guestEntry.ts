/**
 * 23 Dec 2026 (guest entry). A visitor who opens the app without an invite code lands straight on content: no join sheet, tour or
 * timed prompt by itself. The ask comes at a gated action, plus once per phone right after their first This or That pick.
 * A visit with an invite code (?ref=) keeps the old flow in full.
 */
import { bkkDate, type TodayList } from './planTodayLogic';

/** Read once at boot, before the app tidies the address. An invite can also arrive inside LINE's ?liff.state=. */
export function openedWithoutInvite(search = typeof location === 'undefined' ? '' : location.search): boolean {
  try {
    const q = new URLSearchParams(search);
    return !(q.get('ref') || '').trim() && !/(^|[?&])ref=[^&]/.test(q.get('liff.state') || '');
  } catch { return false; }
}

const KEEP = 'kr8_keep_seen';
let keepMem = false;   // private mode: once per page load
export function keepAskSeen(): boolean { if (keepMem) return true; try { return localStorage.getItem(KEEP) === '1'; } catch { return false; } }
export function markKeepAskSeen(): void { keepMem = true; try { localStorage.setItem(KEEP, '1'); } catch { /* private mode */ } }
/** test helper */
export function resetKeepAsk(): void { keepMem = false; try { localStorage.removeItem(KEEP); } catch { /* ignore */ } }

/** Today for a guest: the day's public picks and nothing about members (no plans, names or faces). When the server gives a guest no
 *  list, the board still opens with mask, slang, wish and the tools. */
export function guestToday(x: TodayList | null, now: number = Date.now()): TodayList {
  return { day: x?.day || bkkDate(now), area: x?.area || 'bangkok', picks: (x?.picks || []).map((k) => ({ ...k, plan: null })), plans: null };
}
