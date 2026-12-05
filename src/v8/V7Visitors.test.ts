import { describe, expect, it } from 'vitest';
import { normVisitors } from './V7Visitors';

describe('profile visitors', () => {
  it('unverified viewers lose name, id and photo; counts kept', () => {
    const d = normVisitors({ on: true, new_count: 1, items: [
      { user_id: 'a', name: 'Nut', photo: 'p.jpg', verified: true, times: 2, new: true },
      { user_id: null, name: null, photo: null, verified: false, label_en: 'Someone new', times: 1 } ] })!;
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
