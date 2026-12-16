/** Cached loaders shared by the v4 admin tabs (8 Dec 2026). Every call is a read-only admin RPC; each keeps its answer for 25 s so switching tabs does not refetch. */
import { rpc } from './shared';
import { isHome, type HomeData } from './adminHomeLogic';
import { isOverview, type Overview } from './adminOverview';
import { isSeries, type SeriesData } from './adminSeries';
import { isPausedList, type PausedList } from './adminPausedLogic';
import { loadPhoneFlags } from './adminPhoneFlags';
import type { PhoneFlags } from './adminPhoneLogic';
import type { Claim } from './adminV2Logic';

const TTL = 25_000;
const memo = new Map<string, { at: number; p: Promise<unknown> }>();
function cached<T>(key: string, force: boolean, load: () => Promise<T>): Promise<T> {
  const hit = memo.get(key);
  if (!force && hit && Date.now() - hit.at < TTL) return hit.p as Promise<T>;
  const p = load(); memo.set(key, { at: Date.now(), p });
  p.catch(() => { if (memo.get(key)?.p === p) memo.delete(key); });
  return p;
}
export const dropData = () => memo.clear();

export const loadHome7 = (force = false): Promise<HomeData> => cached('home7', force, async () => { const r = await rpc<unknown>('kr8_admin_home', { p_days: 7 }); if (!isHome(r)) throw new Error('BAD_REPLY'); return r; });
export const loadHome1 = (force = false): Promise<HomeData> => cached('home1', force, async () => { const r = await rpc<unknown>('kr8_admin_home', { p_days: 1 }); if (!isHome(r)) throw new Error('BAD_REPLY'); return r; });
export const loadOverview = (force = false): Promise<Overview> => cached('overview', force, async () => { const r = await rpc<unknown>('kr8_admin_overview'); if (!isOverview(r)) throw new Error('BAD_REPLY'); return r; });
export const loadSeries = (from: string, to: string, force = false): Promise<SeriesData> => cached(`series:${from}:${to}`, force, async () => { const r = await rpc<unknown>('kr8_admin_series', { p_from: from, p_to: to }); if (!isSeries(r)) throw new Error('BAD_REPLY'); return r; });
export const loadPaused = (force = false): Promise<PausedList> => cached('paused', force, async () => { const r = await rpc<unknown>('kr8_admin_paused_accounts'); if (!isPausedList(r)) throw new Error('BAD_REPLY'); return r; });
export const loadPhone = (force = false): Promise<PhoneFlags> => cached('phone', force, () => loadPhoneFlags(force));

export interface ReviewItem { kind: 'reel' | 'photo' | 'ask_answer'; id: string; risk: number }
export interface QueueLite { badge: number; items: import('./adminV3').QItem[] }
export const loadQueue = (force = false): Promise<QueueLite> => cached('queue', force, async () => {
  const r = await rpc<QueueLite>('kr8_admin_review_queue', { p_limit: 40 });
  if (!r || !Array.isArray(r.items)) throw new Error('BAD_REPLY');
  return r;
});
/** prize claims a robot is holding for a human decision (real accounts only) */
export const loadHeldClaims = (force = false): Promise<Claim[]> => cached('claims', force, async () => {
  const s = await rpc<{ claims?: Claim[] }>('kr8_admin_v2_snapshot', { p_include_test: false });
  return (Array.isArray(s?.claims) ? s.claims : []).filter((c) => c.held && !c.is_test && c.status === 'pending' && !c.decided);
});
