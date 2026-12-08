/** Pure logic for the v4 Inbox (8 Dec 2026): ONE queue of decision cards. English only. Tested in adminInboxLogic.test.ts. */
import { isHandled, sortPaused, type PausedAccount, type PausedList } from './adminPausedLogic';
import { splitGroups, type PhoneFlags, type PhoneGroup } from './adminPhoneLogic';
import type { Claim } from './adminV2Logic';

export type InboxKind = 'money' | 'paused' | 'phone' | 'review';
export const KIND_LABEL: Record<InboxKind, string> = { money: 'Prizes', paused: 'Paused', phone: 'Same phone', review: 'Reels & photos' };
export const KINDS: InboxKind[] = ['money', 'paused', 'phone', 'review'];
/** a Reel / photo needs a human only when the robot rated it this risky or higher (same line as the old Review badge) */
export const REVIEW_RISK = 60;

export interface ReviewLite { id: string; kind: string; risk: number; at: string }
export interface QueueLike { badge: number; items: ReviewLite[] }

export type InboxItem =
  | { key: string; kind: 'money'; at: string; rank: number; claim: Claim }
  | { key: string; kind: 'paused'; at: string; rank: number; account: PausedAccount }
  | { key: string; kind: 'phone'; at: string; rank: number; group: PhoneGroup }
  | { key: string; kind: 'review'; at: string; rank: number; item: ReviewLite };
export interface Handled { key: string; no: number | null; name: string | null; user_id: string | null; text: string; at: string | null }

/** "5 accounts waiting" etc.: one pass over the four sources */
export function buildInbox(paused: PausedList, phone: PhoneFlags, queue: QueueLike, claims: Claim[], skip: ReadonlySet<string> = new Set()): { open: InboxItem[]; handled: Handled[] } {
  const open: InboxItem[] = [];
  for (const c of claims) if (!skip.has(`m:${c.id}`)) open.push({ key: `m:${c.id}`, kind: 'money', at: c.created_at, rank: 100, claim: c });
  for (const it of queue.items) if (it.risk >= REVIEW_RISK && !skip.has(`r:${it.id}`)) open.push({ key: `r:${it.id}`, kind: 'review', at: it.at, rank: 90 + Math.min(it.risk, 100) / 100, item: it });
  for (const g of splitGroups(phone.groups, skip).red) open.push({ key: `f:${g.key}`, kind: 'phone', at: g.last_at || g.first_at || '', rank: 80 + Math.min(g.n, 9) / 10, group: g });
  for (const a of sortPaused(paused.accounts)) if (!isHandled(a) && !skip.has(`p:${a.user_id}`)) open.push({ key: `p:${a.user_id}`, kind: 'paused', at: a.joined_at, rank: 70, account: a });
  open.sort((a, b) => b.rank - a.rank || Date.parse(b.at || '') - Date.parse(a.at || ''));
  const handled: Handled[] = [];
  for (const a of paused.accounts) if (isHandled(a)) handled.push({ key: `p:${a.user_id}`, no: a.no, name: a.name, user_id: a.user_id, at: a.warned_at, text: a.ghost ? 'Removed from Kring' : 'Warning sent' });
  for (const g of phone.groups) if (g.reviewed) handled.push({ key: `f:${g.key}`, no: g.accounts[0]?.no ?? null, name: null, user_id: g.accounts[0]?.user_id ?? null, at: g.last_at, text: `Same phone, ${g.n} accounts: reviewed` });
  handled.sort((a, b) => Date.parse(b.at || '') - Date.parse(a.at || ''));
  return { open, handled };
}
export function inboxCount(paused: PausedList, phone: PhoneFlags, queue: QueueLike, claims: Claim[]): { open: number; byKind: Record<InboxKind, number> } {
  const { open } = buildInbox(paused, phone, queue, claims);
  const byKind = { money: 0, paused: 0, phone: 0, review: 0 } as Record<InboxKind, number>;
  for (const i of open) byKind[i.kind]++;
  return { open: open.length, byKind };
}
export const claimTitle = (c: Pick<Claim, 'no' | 'name' | 'amount' | 'brand'>): string => `Pay #${c.no ?? '?'} ${c.name || 'Member'} ฿${c.amount} ${c.brand}?`;
