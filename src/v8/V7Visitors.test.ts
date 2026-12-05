import { describe, expect, it } from 'vitest';
import { normVisitors } from './V7Visitors';

describe('profile visitors', () => {
  it('unverified viewers lose name, id and photo; counts kept', () => {
    const d = normVisitors({ total: 2, new: 1, items: [
      { id: 'a', name: 'Nut', photo: 'p.jpg', verified: true, visits: 2, new: true },
      { id: 'b', name: 'Secret', photo: 'x.jpg', verified: false, visits: 1 } ] })!;
    expect(d.fresh).toBe(1); expect(d.total).toBe(2);
    expect(d.items[0]).toMatchObject({ id: 'a', name: 'Nut', photo: 'p.jpg', visits: 2, isNew: true });
    expect(d.items[1]).toMatchObject({ id: null, name: '', photo: null, verified: false });
  });
  it('a plain array works; bad answers give null; new count falls back to the flagged rows', () => {
    expect(normVisitors([{ user_id: 'z', first_name: 'Ploy', views: 3, unseen: true }])).toMatchObject({ total: 1, fresh: 1, items: [{ id: 'z', name: 'Ploy', visits: 3 }] });
    expect(normVisitors(null)).toBeNull();
    expect(normVisitors({ items: [] })!.items).toEqual([]);
  });
});
