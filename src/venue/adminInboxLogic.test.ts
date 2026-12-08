import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildInbox, inboxCount } from './adminInboxLogic';
const J = (n: string) => JSON.parse(readFileSync(`${process.cwd()}/src/venue/fixtures/admin3/${n}.json`, 'utf8'));
const paused = J('paused'); const phone = J('phone'); const queue = J('queue');

describe('Inbox: one queue', () => {
  it('real data: 10 paused + 5 same-phone cases; handled ones fold away', () => {
    const c = inboxCount(paused, phone, queue, []);
    expect(c).toEqual({ open: 15, byKind: { money: 0, paused: 10, phone: 5, review: 0 } });
    const { handled } = buildInbox(paused, phone, queue, []);
    expect(handled.length).toBeGreaterThan(5);
    expect(handled.find((h) => h.no === 1450)?.text).toBe('Warning sent');
  });
  it('held claims first, then risky Reels, then phones, then paused', () => {
    const claim = { id: 'c1', user_id: 'u', no: 5, name: 'X', brand: 'Grab', amount: 100, created_at: '2026-12-08T00:00:00Z' } as never;
    const q = { badge: 1, items: [{ id: 'r1', kind: 'reel', risk: 100, at: '2026-12-08T01:00:00Z' }, { id: 'r2', kind: 'reel', risk: 20, at: '2026-12-08T01:00:00Z' }] };
    const { open } = buildInbox(paused, phone, q, [claim]);
    expect(open.slice(0, 3).map((i) => i.kind)).toEqual(['money', 'review', 'phone']);
    expect(open.filter((i) => i.kind === 'review')).toHaveLength(1);   // the low-risk one is left to the robots
  });
  it('a case waiting in its 5-second Undo window leaves the list', () => {
    const { open } = buildInbox(paused, phone, queue, [], new Set(['p:00000000-0000-4000-8000-000000001443']));
    expect(open.some((i) => i.kind === 'paused' && i.account.no === 1443)).toBe(false);
  });
  it('empty inbox', () => { expect(inboxCount({ at: '', accounts: [] }, { at: '', groups: [] }, queue, []).open).toBe(0); });
});
