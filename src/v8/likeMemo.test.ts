// 4 Dec repro: a Reel liked in the player, then reopened from the same (earlier loaded) list, showed an empty heart
import { beforeEach, describe, expect, it } from 'vitest';
import { _forgetLikes, rememberLike, withLike } from './likeMemo';
import { gridToGo, savedToGo } from './V5Go';
import type { KxGridReel } from './v5Kx';

const grid = (id: string, extra: Partial<KxGridReel> = {}): KxGridReel => ({ id, poster_path: `a/${id}.jpg`, video_path: `a/${id}.mp4`, body: null, created_at: '2026-12-01T10:00:00Z',
  status: 'approved', likes: 4, saves: 0, this_week: true, rings: 3, place: null, liked: false, saved: false, ...extra } as KxGridReel);
const author = { id: 'u9', name: 'TEST-Linn', photo: null };

describe('likes stay liked when the same Reel is seen again', () => {
  beforeEach(() => _forgetLikes());
  it('profile grid loaded before the like → reopening keeps the heart and the count', () => {
    const stale = gridToGo(grid('r1'), author, false);          // list loaded when the profile opened: liked false, 4 likes
    expect(withLike(stale).liked).toBe(false);
    rememberLike('r1', true, 5);                                  // she taps the heart in the player (server says liked, 5)
    const again = withLike(gridToGo(grid('r1'), author, false));  // closes the player, opens the same Reel from the same grid
    expect(again.liked).toBe(true);
    expect(again.likes).toBe(5);
  });
  it('an unlike is remembered too', () => {
    rememberLike('r1', true, 5);
    rememberLike('r1', false, 4);
    expect(withLike(gridToGo(grid('r1', { liked: true, likes: 5 }), author, false))).toMatchObject({ liked: false, likes: 4 });
  });
  it('Saved rows carry no like state: the Feed\'s state fills it, so the next tap never unlikes by mistake', () => {
    const saved = savedToGo({ id: 'r2', poster_path: 'p', video_path: 'v', likes: 7, name: 'TEST-Ploy', saved_at: '2026-12-01T10:00:00Z' });
    expect(saved.liked).toBeUndefined();
    expect(withLike(saved, (id) => (id === 'r2' ? { liked: true, likes: 7 } : null)).liked).toBe(true);
    expect(withLike(saved, () => null).liked).toBeUndefined();
  });
});
