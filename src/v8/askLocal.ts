/**
 * One-tap "Is this a fair price? Ask a local" (founder 4 Dec, m300). A tap sends the deal's ready-made question (in the app
 * language) to 3 Thai locals through kr8_ask_local_price; replies land in the traveller's normal chats. The button then shows
 * the sent state for that deal for the rest of the Bangkok day (the server also answers a repeat with 'already').
 * Not signed in: the question waits on the phone (2 hours) and goes out by itself right after sign-in.
 * 4 Dec: the test-site stand-in send is removed; every host calls the real RPC (migration renamed m299 -> m300: m299 is taken live).
 */
import { tx } from './tx';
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

/** The test-site switch (?ask=demo|none|limit) is retired now that the RPC is live (m300 applied, 4 Dec): always ''. */
export const askDemo = (): string => '';

/** The send: always the real RPC (kr8_ask_local_price, m300). */
export async function askLocalSend(deal: string, text: string, rpcSend: (deal: string, text: string) => Promise<AskRes>): Promise<AskRes> {
  return rpcSend(deal, text);
}

/** Button words, one language at a time. */
export const ASK_TX = {
  sending: { en: 'Sending…', th: 'กำลังส่ง…' } as Lt,
  limit: { en: 'You asked 3 times today. Ask again tomorrow.', th: 'วันนี้ถามครบ 3 ครั้งแล้ว ถามใหม่พรุ่งนี้นะ' } as Lt,
};
export const askSentText = (n: number, th: boolean) =>
  th ? `ส่งถึงคนไทย ${n} คนแล้ว คำตอบจะมาที่แชตของคุณ` : tx("Sent to {0} {1}. Replies come to your chats.", n, n === 1 ? 'local' : 'locals');
