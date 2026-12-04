/**
 * One-tap "Is this a fair price? Ask a local" (founder 4 Dec, m299). A tap sends the deal's ready-made question (in the app
 * language) to 3 Thai locals through kr8_ask_local_price; replies land in the traveller's normal chats. The button then shows
 * the sent state for that deal for the rest of the Bangkok day (the server also answers a repeat with 'already').
 * Not signed in: the question waits on the phone (2 hours) and goes out by itself right after sign-in.
 * TEST SITE ONLY (*.pages.dev): m299 is not on the live database yet, so the send is stubbed there. ?ask=demo|none|limit
 * shows the screens without signing in. Remove the stub once m299 is applied.
 */
import type { Lt } from './tripKit';

export type AskRes = { status: 'sent' | 'already' | 'none' | 'limit'; sent: number; left?: number; cap?: number };
export type AskState = { s: 'sending' } | { s: 'sent'; n: number } | { s: 'limit' };

const SENT = 'kr8_ask_sent';
const PEND = 'kr8_ask_pending';
const PEND_MAX_MS = 2 * 3600_000;
const lsGet = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const lsDel = (k: string) => { try { localStorage.removeItem(k); } catch { /* private mode */ } };

/** The Bangkok calendar day (UTC+7), as the server counts its limits. */
export const bkkDay = (t = Date.now()) => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);

/** Deals already asked about today on this phone → their sent state. */
export function askSentLoad(now = Date.now()): Record<string, AskState> {
  const out: Record<string, AskState> = {};
  try {
    const raw = JSON.parse(lsGet(SENT) || '{}') as Record<string, { n?: unknown; d?: unknown }>;
    for (const [k, v] of Object.entries(raw || {})) if (v && v.d === bkkDay(now) && typeof v.n === 'number' && v.n > 0) out[k] = { s: 'sent', n: v.n };
  } catch { /* nothing kept */ }
  return out;
}
export function askSentSave(deal: string, n: number, now = Date.now()) {
  let raw: Record<string, { n: number; d: string }> = {};
  try { raw = JSON.parse(lsGet(SENT) || '{}') || {}; } catch { raw = {}; }
  const d = bkkDay(now);
  for (const k of Object.keys(raw)) if (raw[k]?.d !== d) delete raw[k];
  raw[deal] = { n, d };
  lsSet(SENT, JSON.stringify(raw));
}

/** A tap while signed out: keep the question until sign-in finishes (also across a Google / LINE redirect). */
export function askPendingSet(deal: string, text: string, now = Date.now()) { lsSet(PEND, JSON.stringify({ deal, text, at: now })); }
export function askPendingTake(now = Date.now()): { deal: string; text: string } | null {
  const raw = lsGet(PEND);
  if (!raw) return null;
  lsDel(PEND);
  try {
    const p = JSON.parse(raw) as { deal?: unknown; text?: unknown; at?: unknown };
    if (typeof p.deal === 'string' && typeof p.text === 'string' && typeof p.at === 'number' && now - p.at >= 0 && now - p.at < PEND_MAX_MS) return { deal: p.deal, text: p.text };
  } catch { /* broken entry */ }
  return null;
}

const stubHost = (): boolean => { try { return /\.pages\.dev$/.test(location.hostname); } catch { return false; } };
/** Test site only: ?ask=demo|none|limit (acts as signed in for this button). '' everywhere else. */
export const askDemo = (): string => { try { return stubHost() ? new URLSearchParams(location.search).get('ask') || '' : ''; } catch { return ''; } };

/** The send. On the test site a stub (m299 not live yet); everywhere else the real RPC. */
export async function askLocalSend(deal: string, text: string, rpcSend: (deal: string, text: string) => Promise<AskRes>): Promise<AskRes> {
  if (stubHost()) {
    await new Promise((ok) => setTimeout(ok, 700));
    const m = askDemo();
    if (m === 'none') return { status: 'none', sent: 0 };
    if (m === 'limit') return { status: 'limit', sent: 0, cap: 3 };
    return { status: 'sent', sent: 3, left: 2 };
  }
  return rpcSend(deal, text);
}

/** Button words, one language at a time. */
export const ASK_TX = {
  sending: { en: 'Sending…', th: 'กำลังส่ง…' } as Lt,
  limit: { en: 'You asked 3 times today. Ask again tomorrow.', th: 'วันนี้ถามครบ 3 ครั้งแล้ว ถามใหม่พรุ่งนี้นะ' } as Lt,
};
export const askSentText = (n: number, th: boolean) =>
  th ? `ส่งถึงคนไทย ${n} คนแล้ว คำตอบจะมาที่แชตของคุณ` : `Sent to ${n} ${n === 1 ? 'local' : 'locals'}. Replies come to your chats.`;
