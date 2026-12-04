// 4 Dec (member report: "hearts I tapped are gone when I see the same Reel again").
// The full-screen player is opened from lists loaded earlier (profile grid, my Reels, New in Bangkok, ranking, Saved).
// A like made after that list loaded was only kept inside the player, so reopening showed an empty heart, and the next tap
// (kr8_toggle_like is a toggle) silently UNLIKED it. Every like result is remembered here for the session and laid over any list.
type LikeSt = { liked: boolean; likes: number };
const mem = new Map<string, LikeSt>();

export function rememberLike(id: string, liked: boolean, likes: number): void {
  if (id) mem.set(id, { liked: !!liked, likes: Math.max(0, likes || 0) });
}
/** the newest known like state of this Reel (this session), or the list's own values; `known` fills a missing `liked` (e.g. Saved rows) */
export function withLike<T extends { id: string; liked?: boolean; likes?: number }>(r: T, known?: (id: string) => LikeSt | null | undefined): T {
  const m = mem.get(r.id);
  if (m) return { ...r, liked: m.liked, likes: m.likes };
  if (r.liked === undefined && known) {
    const k = known(r.id);
    if (k) return { ...r, liked: k.liked, likes: typeof r.likes === 'number' ? r.likes : k.likes };
  }
  return r;
}
/** tests only */
export function _forgetLikes(): void { mem.clear(); }
