/**
 * Invite landing for visitors with no ?ref= (3 Dec 2026). The inviter is the poster of the Reel they opened, else a "host of the week"
 * (m292 kr8_host_of_week: verified adult with consent, a real face and an approved Reel, one of the first 5 eligible on this week's board, rotated per visitor).
 * Sign-ups from this landing carry ref=host-<member_no>. TEST SITE ONLY: until m292 is applied, the test build falls back to one real member (fixture below).
 */
import type { Inviter, HostBg } from './V5InviteWelcome';
import { kxHostCard, kxMeetFaces, type KxHost, type KxMeet } from './v5Kx';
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
  if (!h || !h.name) return null;
  const urls = await sign([h.video_path, h.poster_path].filter(Boolean));
  return { inviter: { name: h.name, photo: h.photo || null, friends: (h.friends || []).filter((f) => f && f.name && f.photo).slice(0, 2), friendsN: h.friends_n || 0 },
    bg: { video: urls[h.video_path] || null, poster: urls[h.poster_path] || null }, ref: h.ref || `host-${h.member_no}`, postId: h.post_id || null };
}

/** "People you could meet" faces (m293, applied with release2-4dec): 5 real members, photo + online only. Fewer than 3 → no row. */
export async function loadMeetFaces(seed = hostSeed()): Promise<KxMeet[]> {
  let r: KxMeet[] = [];
  try { r = await kxMeetFaces(seed); } catch { r = []; }
  return r.length >= 3 ? r.slice(0, 5) : [];
}
