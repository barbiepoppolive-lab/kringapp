/**
 * Invite landing for visitors with no ?ref= (3 Dec 2026). The inviter is the poster of the Reel they opened, else a "host of the week"
 * (m292 kr8_host_of_week: verified adult with consent, a real face and an approved Reel, one of the first 5 eligible on this week's board, rotated per visitor).
 * Sign-ups from this landing carry ref=host-<member_no>. TEST SITE ONLY: until m292 is applied, the test build falls back to one real member (fixture below).
 */
import type { Inviter, HostBg } from './V5InviteWelcome';
import { kxHostCard, kxMeetFaces, type KxHost, type KxMeet } from './v5Kx';

export interface HostLanding { inviter: Inviter; bg: HostBg; ref: string; postId: string | null }
/** Stable number per phone, so the same visitor sees the same host (and hosts rotate across visitors). */
export function hostSeed(): number {
  let s = '';
  try { s = localStorage.getItem('kr_vid') || ''; if (!s) { s = Math.random().toString(36).slice(2, 12); localStorage.setItem('kr_vid', s); } } catch { s = String(Date.now()); }
  let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
/** 4 Dec (visual audit bug 4): how bright a face photo is where the small circle shows it (the top-centre square, as object-position
 *  50% 22% crops it), 0-255. A photo that cannot be read here (no canvas, a photo that will not load) counts as fine (null). */
export async function photoLight(src: string | null | undefined): Promise<number | null> {
  if (!src || typeof document === 'undefined' || typeof Image === 'undefined') return null;
  return new Promise((resolve) => {
    const im = new Image();
    const done = (v: number | null) => { im.onload = null; im.onerror = null; resolve(v); };
    const t = setTimeout(() => done(null), 4000);
    im.onload = () => {
      clearTimeout(t);
      try {
        const w = im.naturalWidth, h = im.naturalHeight; if (!w || !h) return done(null);
        const side = Math.min(w, h), sx = (w - side) / 2, sy = Math.max(0, Math.min(h - side, (h - side) * 0.22));
        const c = document.createElement('canvas'); c.width = 16; c.height = 16;
        const g = c.getContext('2d'); if (!g) return done(null);
        g.drawImage(im, sx, sy, side, side, 0, 0, 16, 16);
        const d = g.getImageData(0, 0, 16, 16).data; let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
        done(sum / (d.length / 4));
      } catch { done(null); }
    };
    im.onerror = () => { clearTimeout(t); done(null); };
    im.src = src;
  });
}
/** a face too dark to read in a small circle or tile (a black circle on the landing) */
export const TOO_DARK = 42;
export async function loadHostLanding(reelId: string | null, seed = hostSeed()): Promise<HostLanding | null> {
  // 4 Dec (visual audit bug 4): never a black circle. A host whose photo is too dark gives way to the next eligible host (up to 4 tries);
  // if every one is dark the pill shows no photo at all (the first letter instead).
  let h: KxHost | null = null;
  let firstDark: KxHost | null = null;
  for (let i = 0; i < 4; i++) {
    let c: KxHost | null = null;
    try { c = await kxHostCard(seed + i, i === 0 ? reelId : null); if (!c && i === 0 && reelId) c = await kxHostCard(seed, null); } catch { c = null; }
    if (!c || !c.name) break;
    const lum = c.photo ? await photoLight(c.photo) : null;
    if (lum == null || lum >= TOO_DARK) { h = c; break; }
    if (!firstDark) firstDark = c;
  }
  if (!h && firstDark) h = { ...firstDark, photo: null };
  if (!h || !h.name) return null;
  // 4 Dec (audit bug 2): the landing no longer waits for the Reel links (the card does not play the host's Reel): one round trip less
  return { inviter: { name: h.name, photo: h.photo || null, friends: (h.friends || []).filter((f) => f && f.name && f.photo).slice(0, 2), friendsN: h.friends_n || 0 },
    bg: { video: null, poster: null }, ref: h.ref || `host-${h.member_no}`, postId: h.post_id || null };
}

/** "People you could meet" faces (m293, applied with release2-4dec): 5 real members, photo + online only. Fewer than 3 → no row. */
export async function loadMeetFaces(seed = hostSeed()): Promise<KxMeet[]> {
  let r: KxMeet[] = [];
  try { r = await kxMeetFaces(seed); } catch { r = []; }
  // 4 Dec (visual audit bug 19): a tile too dark to show a face (a black tile) is left out
  const light = await Promise.all(r.map((m) => photoLight(m.photo)));
  r = r.filter((_m, i) => light[i] == null || (light[i] as number) >= TOO_DARK);
  return r.length >= 3 ? r.slice(0, 5) : [];
}
