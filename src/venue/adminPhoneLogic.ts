/** Pure helpers for the "one phone, many accounts" red flag (8 Dec 2026). English only. Tested in adminPhoneLogic.test.ts. */
export interface PhoneAccount {
  user_id: string; no: number | null; name: string | null; photo?: string | null; joined_at: string; last_active_at?: string | null;
  verified: boolean; face: string | null; ghost: boolean; rings_week: number; prizes: number; prizes_claimed: number; in_places: boolean;
}
export interface PhoneGroup { opened_each_other?: boolean; key: string; n: number; severity: 'red' | 'amber'; first_at: string | null; last_at: string | null; reviewed: boolean; accounts: PhoneAccount[] }
export interface PhoneFlags { at: string; groups: PhoneGroup[] }

export function isPhoneFlags(x: unknown): x is PhoneFlags {
  const f = x as PhoneFlags | null;
  return !!f && Array.isArray(f.groups) && f.groups.every((g) => !!g && typeof g.key === 'string' && Array.isArray(g.accounts) && (g.severity === 'red' || g.severity === 'amber'));
}

/** same rule as the server (m330): RED = 3+ accounts, or any account holds a prize or sits in this week's prize places; else AMBER */
export function severityOf(accounts: Pick<PhoneAccount, 'prizes' | 'in_places'>[]): 'red' | 'amber' {
  return accounts.length >= 3 || accounts.some((a) => a.prizes > 0 || a.in_places) ? 'red' : 'amber';
}

/** group accounts that are linked in pairs (A-B, B-C) into phones; only groups of 2+ are returned */
export function clusterPairs(pairs: [string, string][]): string[][] {
  const parent = new Map<string, string>();
  const find = (x: string): string => { let r = x; while ((parent.get(r) ?? r) !== r) r = parent.get(r) as string; parent.set(x, r); return r; };
  for (const [a, b] of pairs) { if (!parent.has(a)) parent.set(a, a); if (!parent.has(b)) parent.set(b, b); const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); }
  const out = new Map<string, string[]>();
  for (const k of parent.keys()) { const r = find(k); out.set(r, [...(out.get(r) || []), k]); }
  return [...out.values()].filter((g) => g.length >= 2).sort((a, b) => b.length - a.length);
}

export interface Split { red: PhoneGroup[]; amber: PhoneGroup[]; done: PhoneGroup[] }
/** open RED first (most accounts first), open AMBER, and the ones already reviewed; `skip` = keys just handled and waiting for the undo window */
export function splitGroups(groups: PhoneGroup[], skip: ReadonlySet<string> = new Set()): Split {
  const open = groups.filter((g) => !g.reviewed && !skip.has(g.key));
  const by = (a: PhoneGroup, b: PhoneGroup) => b.n - a.n || Date.parse(b.last_at || '') - Date.parse(a.last_at || '') || 0;
  return { red: open.filter((g) => g.severity === 'red').sort(by), amber: open.filter((g) => g.severity === 'amber').sort(by), done: groups.filter((g) => g.reviewed) };
}
export const pillText = (n: number): string => `${n} phone${n === 1 ? '' : 's'} with many accounts`;
export const cardTitle = (g: PhoneGroup): string => `One phone · ${g.n} accounts`;
export const amberText = (n: number, accounts: number): string => `${n} more phone${n === 1 ? '' : 's'} with ${accounts} accounts`;

/** "keep oldest, hide the rest": the oldest account that is still visible stays; the other visible ones are hidden. null when nothing is left to hide */
export function keepOldest(g: PhoneGroup): { keep: PhoneAccount; others: PhoneAccount[] } | null {
  const live = g.accounts.filter((a) => !a.ghost).sort((a, b) => Date.parse(a.joined_at) - Date.parse(b.joined_at));
  if (live.length < 2) return null;
  return { keep: live[0], others: live.slice(1) };
}
/** the member page line: "Same phone as #12, #45" (open groups only) */
export function samePhoneLine(groups: PhoneGroup[], uid: string): { text: string; others: PhoneAccount[]; severity: 'red' | 'amber' } | null {
  const g = groups.find((x) => !x.reviewed && x.accounts.some((a) => a.user_id === uid));
  if (!g) return null;
  const others = g.accounts.filter((a) => a.user_id !== uid);
  return others.length ? { text: `Same phone as ${others.map((a) => `#${a.no ?? '?'}`).join(', ')}`, others, severity: g.severity } : null;
}
export function whyRed(g: PhoneGroup): string {
  const why: string[] = [];
  if (g.n >= 3) why.push(`${g.n} accounts on one phone`);
  const won = g.accounts.filter((a) => a.prizes > 0).length; if (won) why.push(`${won} won or claimed a prize`);
  const pl = g.accounts.filter((a) => a.in_places).length; if (pl) why.push(`${pl} in this week's prize places`);
  return why.join(' · ');
}

/** STRONG phone signals group accounts; 'share opens' (a friend tapping your link) is weak and never groups (same rule as the server, m330/m331) */
export const STRONG_WHERE = ['same phone', 'own face refused on this phone'] as const;
export const isStrongLink = (where: string | null | undefined): boolean => (STRONG_WHERE as readonly string[]).includes(where ?? 'same phone');
export const openedNote = (g: Pick<PhoneGroup, 'opened_each_other'>): string | null => (g.opened_each_other ? 'Also opened each other’s links' : null);
