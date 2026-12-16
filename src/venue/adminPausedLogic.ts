/** Pure helpers for the admin "Paused" tab (8 Dec 2026, anti Ring-farming). English only. Tested in adminPausedLogic.test.ts. */
export type PausedKind = 'ban' | 'hidden' | 'phone';
export interface PausedAccount {
  user_id: string; no: number | null; name: string | null; photo?: string | null; joined_at: string; ghost: boolean;
  kinds: PausedKind[]; reasons: string[]; rings_week: number; rings_total: number; prizes: number; selfie_path: string | null;
  phone: { user_id: string; no: number | null }[]; warned_at: string | null;
}
export interface PausedList { at: string; accounts: PausedAccount[] }
export type PausedAction = 'remove' | 'warn' | 'restore';

export function isPausedList(x: unknown): x is PausedList {
  const f = x as PausedList | null;
  return !!f && Array.isArray(f.accounts) && f.accounts.every((a) => !!a && typeof a.user_id === 'string' && Array.isArray(a.kinds) && Array.isArray(a.reasons) && Array.isArray(a.phone));
}
/** the Thai + English message the "Warn" button sends (mirrors kr8_admin_paused_warn in m331; the server sends the same text) */
export const WARN_TH = 'สวัสดีครับ ทีมกริ๊ง! เราเห็นว่าบัญชีนี้ถูกใช้บนมือถือเครื่องเดียวกับบัญชีอื่น กติกาของเราคือ หนึ่งคน หนึ่งบัญชี และหนึ่งมือถือได้ที่รางวัลหนึ่งที่ต่อสัปดาห์ ตอนนี้บัญชีนี้จึงพักจากรางวัลไว้ก่อนนะครับ\n\nถ้าบัญชีนี้เป็นของคุณ ให้ใช้บัญชีนี้บนมือถือของคุณเองครับ พอใช้บนมือถือของตัวเองแล้ว ตอบแชทนี้ได้เลย เราจะตรวจให้ และเปิดรางวัลกลับให้ถ้าทุกอย่างเรียบร้อย\n\nอ่านกติกาทั้งหมด: https://kringapp.com/app/?page=fairplay';
export const WARN_EN = 'Hi, Kring team here. We can see this account was used on the same phone as another account. Our rule is one person, one account, and one prize spot per phone per week. So this account is paused from prizes for now.\n\nIf this account is yours, please use it on your own phone. Once you have, reply in this chat and we will check it and switch prizes back on if all is well.\n\nAll the rules: https://kringapp.com/app/?page=fairplay';

export const kindLabel = (k: PausedKind): string => (k === 'ban' ? 'Paused from prizes' : k === 'hidden' ? 'Hidden (same person)' : 'No prize spot (shared phone)');
export const phoneText = (a: Pick<PausedAccount, 'phone'>): string => (a.phone.length ? `Same phone as ${a.phone.map((p) => `#${p.no ?? '?'}`).join(', ')}` : 'No other account on this phone');
/** the single plain reason line on a card */
export const reasonText = (a: Pick<PausedAccount, 'reasons'>): string => (a.reasons.length ? a.reasons.join(' · ') : 'Paused');
export const pausedPill = (n: number): string => `${n} paused account${n === 1 ? '' : 's'}`;
/** newest members first; accounts that were already warned sink below the ones nobody has dealt with yet */
export function sortPaused(list: PausedAccount[]): PausedAccount[] {
  return [...list].sort((a, b) => Number(!!a.warned_at) - Number(!!b.warned_at) || (b.no ?? 0) - (a.no ?? 0));
}
/** which buttons a card offers: a hidden/removed account can only be restored */
export function actionsFor(a: Pick<PausedAccount, 'ghost' | 'kinds' | 'phone' | 'warned_at'>): PausedAction[] {
  if (a.ghost) return ['restore'];
  // 8 Dec (founder): the warning text is about a shared phone, so it is only offered when a shared phone is the reason, and only once
  const phoneCase = a.kinds.includes('phone') || a.phone.length > 0;
  return phoneCase && !a.warned_at ? ['warn', 'remove', 'restore'] : ['remove', 'restore'];
}
export const actionToast = (a: PausedAction, no: number | null): string =>
  a === 'remove' ? `Removing #${no ?? '?'} from Kring` : a === 'warn' ? `Sending the warning to #${no ?? '?'}` : `Restoring #${no ?? '?'}`;
export const actionRpc = (a: PausedAction): string => (a === 'remove' ? 'kr8_admin_paused_remove' : a === 'warn' ? 'kr8_admin_paused_warn' : 'kr8_admin_paused_restore');

/** 8 Dec (founder: "how do I know I acted on them?"): cards still waiting for a decision vs cards already handled (warned or removed) */
export const isHandled = (a: PausedAccount): boolean => a.ghost || !!a.warned_at;
export const doneToast = (act: PausedAction, no: number | null): string =>
  act === 'remove' ? `Removed #${no ?? '?'} from Kring ✓` : act === 'warn' ? `Warning sent to #${no ?? '?'} ✓` : `Restored #${no ?? '?'} ✓`;
