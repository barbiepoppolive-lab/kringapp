/** Ask BKK web hand-off (8 Dec 2026). The public Ask BKK page saves the visitor's typed answer in localStorage `kr_ask_draft`
 *  = {qid,id8,text,lang,ref,ts} and sends them to /app/?ref=ask-<id8>&join=1&ask=<qid>&draft=1. After sign-in and card the app opens
 *  that question with the text filled in; one tap posts it, then the key is cleared. */
export const ASK_DRAFT_KEY = 'kr_ask_draft';
export const ASK_DRAFT_MAX_AGE_MS = 48 * 3600_000;
export interface AskDraft { qid: string; id8?: string; text: string; lang?: string; ref?: string; ts?: number }
const UUID = /^[0-9a-f-]{36}$/;
/** Pure: a stored draft is usable when it has a question id, 1..2000 characters, and is not older than 48 hours. */
export function askDraftValid(d: unknown, now = Date.now()): d is AskDraft {
  const x = d as AskDraft | null;
  if (!x || typeof x !== 'object' || typeof x.qid !== 'string' || !UUID.test(x.qid) || typeof x.text !== 'string') return false;
  const t = x.text.trim();
  if (!t || t.length > 2000) return false;
  if (typeof x.ts === 'number' && x.ts > 0 && now - x.ts > ASK_DRAFT_MAX_AGE_MS) return false;
  return true;
}
export function askDraftRead(now = Date.now()): AskDraft | null {
  try { const j = JSON.parse(localStorage.getItem(ASK_DRAFT_KEY) || 'null'); return askDraftValid(j, now) ? j : null; } catch { return null; }
}
export function askDraftClear(): void { try { localStorage.removeItem(ASK_DRAFT_KEY); } catch { /* ignore */ } }
