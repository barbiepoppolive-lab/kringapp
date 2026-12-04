/**
 * Invite landing for visitors with no ?ref= (3 Dec 2026). The inviter is the poster of the Reel they opened, else a "host of the week"
 * (m292 kr8_host_of_week: verified adult with consent, a real face and an approved Reel, one of the first 5 eligible on this week's board, rotated per visitor).
 * Sign-ups from this landing carry ref=host-<member_no>. TEST SITE ONLY: until m292 is applied, the test build falls back to one real member (fixture below).
 */
import type { Inviter, HostBg } from './V5InviteWelcome';
import { kxHostCard, kxMeetFaces, kxRefCard, type KxHost, type KxMeet } from './v5Kx';
import { signReelPaths } from './v5Reel';
import { v5Client } from './v5Live';
/** The test site is any host that is not kringapp.com. */
const testHost = (): boolean => { try { if (localStorage.getItem('kr8_qa_live') === '1') return false; return !/(^|\.)kringapp\.com$/.test(location.hostname); } catch { return false; } };

export interface HostLanding { inviter: Inviter; bg: HostBg; ref: string; postId: string | null }
/** Stable number per phone, so the same visitor sees the same host (and hosts rotate across visitors). */
export function hostSeed(): number {
  let s = '';
  try { s = localStorage.getItem('kr_vid') || ''; if (!s) { s = Math.random().toString(36).slice(2, 12); localStorage.setItem('kr_vid', s); } } catch { s = String(Date.now()); }
  let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
/** Test-only: member #74 and her latest Reel, copied from the live table by a read-only SELECT on 3 Dec 2026. Remove with the m292 apply. */
const FIXTURE: KxHost = { member_no: 74, name: 'Jasmines', photo: null, ref: 'host-74', post_id: 'bd493d44-eb69-49ae-924c-35c30cf4e65d',
  poster_path: '29b76525-2319-4110-a4f8-2b8ea2eb53d6/9d91d68a-e7c6-422e-84e2-1d1e89f4f162.jpg', video_path: '29b76525-2319-4110-a4f8-2b8ea2eb53d6/26104de0-97af-4b65-8be2-c263e5c079ff.mp4' };

async function sign(paths: string[]): Promise<Record<string, string>> {
  if (testHost()) {   // the test site has no /media edge route: raw signed links
    try { const { data } = await (await v5Client()).storage.from('kr8-reels').createSignedUrls(paths, 3600);
      const o: Record<string, string> = {}; for (const r of data || []) if (r.path && r.signedUrl) o[r.path] = r.signedUrl; return o; } catch { return {}; }
  }
  try { return await signReelPaths(paths); } catch { return {}; }
}
export async function loadHostLanding(reelId: string | null, seed = hostSeed()): Promise<HostLanding | null> {
  let h: KxHost | null = null;
  try { h = await kxHostCard(seed, reelId); if (!h && reelId) h = await kxHostCard(seed, null); } catch { h = null; }
  if (!h && testHost()) {
    try { const c = await kxRefCard('k00074'); if (c) h = { ...FIXTURE, name: c.name || FIXTURE.name, photo: c.photo, friends: c.friends, friends_n: c.friends_n }; } catch { /* no card */ }
  }
  if (!h || !h.name) return null;
  const urls = await sign([h.video_path, h.poster_path].filter(Boolean));
  return { inviter: { name: h.name, photo: h.photo || null, friends: (h.friends || []).filter((f) => f && f.name && f.photo).slice(0, 2), friendsN: h.friends_n || 0 },
    bg: { video: urls[h.video_path] || null, poster: urls[h.poster_path] || null }, ref: h.ref || `host-${h.member_no}`, postId: h.post_id || null };
}

/** "People you could meet" faces. m293 not applied yet: the test site builds the row from five live member cards (kr8_ref_card, face + first name only), never marked online. */
export async function loadMeetFaces(seed = hostSeed()): Promise<KxMeet[]> {
  let r: KxMeet[] = [];
  try { r = await kxMeetFaces(seed); } catch { r = []; }
  if (r.length >= 3) return r.slice(0, 5);
  if (!testHost()) return [];
  const cards = await Promise.all(['k00019', 'k00114', 'k00822', 'k00783', 'k00135'].map((c) => kxRefCard(c).catch(() => null)));
  return cards.filter((c) => c && c.photo).map((c) => ({ photo: c!.photo as string, online: false }));
}
