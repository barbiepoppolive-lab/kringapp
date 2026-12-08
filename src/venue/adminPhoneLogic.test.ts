import { describe, it, expect } from 'vitest';
import { clusterPairs, severityOf, splitGroups, keepOldest, samePhoneLine, pillText, whyRed, isPhoneFlags, type PhoneGroup, type PhoneAccount } from './adminPhoneLogic';

const acc = (no: number, o: Partial<PhoneAccount> = {}): PhoneAccount => ({ user_id: `u${no}`, no, name: `N${no}`, joined_at: `2026-12-0${(no % 8) + 1}T00:00:00Z`, verified: false, face: null, ghost: false, rings_week: 0, prizes: 0, prizes_claimed: 0, in_places: false, ...o });
const grp = (key: string, accounts: PhoneAccount[], o: Partial<PhoneGroup> = {}): PhoneGroup => ({ key, n: accounts.length, severity: severityOf(accounts), first_at: null, last_at: '2026-12-06T00:00:00Z', reviewed: false, accounts, ...o });

describe('clusterPairs', () => {
  it('joins A-B and B-C into one phone of 3', () => { const c = clusterPairs([['a', 'b'], ['b', 'c'], ['x', 'y']]); expect(c.map((g) => g.length)).toEqual([3, 2]); });
  it('ignores nothing and handles empty', () => { expect(clusterPairs([])).toEqual([]); });
  it('merges two groups bridged later', () => { expect(clusterPairs([['a', 'b'], ['c', 'd'], ['b', 'c']])[0].sort()).toEqual(['a', 'b', 'c', 'd']); });
});
describe('severityOf', () => {
  it('3+ accounts is red', () => expect(severityOf([acc(1), acc(2), acc(3)])).toBe('red'));
  it('2 plain accounts is amber', () => expect(severityOf([acc(1), acc(2)])).toBe('amber'));
  it('2 accounts with a prize is red', () => expect(severityOf([acc(1, { prizes: 1 }), acc(2)])).toBe('red'));
  it('2 accounts with one in the prize places is red', () => expect(severityOf([acc(1), acc(2, { in_places: true })])).toBe('red'));
});
describe('splitGroups', () => {
  const gs = [grp('a', [acc(1), acc(2)]), grp('b', [acc(3), acc(4), acc(5)]), grp('c', [acc(6), acc(7), acc(8), acc(9)]), grp('d', [acc(10), acc(11)], { reviewed: true })];
  it('red biggest first, amber, done', () => { const s = splitGroups(gs); expect(s.red.map((g) => g.key)).toEqual(['c', 'b']); expect(s.amber.map((g) => g.key)).toEqual(['a']); expect(s.done.map((g) => g.key)).toEqual(['d']); });
  it('skips keys waiting in the undo window', () => expect(splitGroups(gs, new Set(['c'])).red.map((g) => g.key)).toEqual(['b']));
  it('pill text', () => { expect(pillText(1)).toBe('1 phone with many accounts'); expect(pillText(4)).toBe('4 phones with many accounts'); });
});
describe('keepOldest', () => {
  it('keeps the oldest visible and hides the rest', () => {
    const g = grp('k', [acc(1, { joined_at: '2026-12-05T00:00:00Z' }), acc(2, { joined_at: '2026-11-01T00:00:00Z' }), acc(3, { joined_at: '2026-12-01T00:00:00Z', ghost: true }), acc(4, { joined_at: '2026-12-02T00:00:00Z' })]);
    const r = keepOldest(g)!; expect(r.keep.no).toBe(2); expect(r.others.map((a) => a.no)).toEqual([4, 1]);
  });
  it('null when only one visible account is left', () => expect(keepOldest(grp('k', [acc(1), acc(2, { ghost: true })]))).toBeNull());
});
describe('samePhoneLine', () => {
  const gs = [grp('a', [acc(12), acc(45), acc(46)]), grp('r', [acc(7), acc(8)], { reviewed: true })];
  it('lists the others', () => expect(samePhoneLine(gs, 'u12')!.text).toBe('Same phone as #45, #46'));
  it('nothing for reviewed or unknown', () => { expect(samePhoneLine(gs, 'u7')).toBeNull(); expect(samePhoneLine(gs, 'zz')).toBeNull(); });
});
describe('whyRed + guard', () => {
  it('explains', () => expect(whyRed(grp('w', [acc(1, { prizes: 2 }), acc(2, { in_places: true }), acc(3)]))).toBe('3 accounts on one phone · 1 won or claimed a prize · 1 in this week\'s prize places'));
  it('isPhoneFlags', () => { expect(isPhoneFlags({ groups: [] })).toBe(true); expect(isPhoneFlags({})).toBe(false); expect(isPhoneFlags({ groups: [{ key: 1 }] })).toBe(false); });
});

import { isStrongLink, openedNote, STRONG_WHERE } from './adminPhoneLogic';
describe('strong vs weak phone signals (m330/m331)', () => {
  it('only "same phone" and "own face refused on this phone" group accounts', () => {
    expect([...STRONG_WHERE]).toEqual(['same phone', 'own face refused on this phone']);
    expect(isStrongLink('same phone')).toBe(true);
    expect(isStrongLink('own face refused on this phone')).toBe(true);
    expect(isStrongLink(null)).toBe(true);          // old rows without a detail are treated as same phone (server: coalesce(...,'same phone'))
  });
  it('"share opens" never groups: a friend tapping your link is not one phone', () => {
    expect(isStrongLink('share opens')).toBe(false);
    const links = [{ a: 'a', b: 'b', where: 'share opens' }, { a: 'b', b: 'c', where: 'share opens' }, { a: 'x', b: 'y', where: 'same phone' }];
    const groups = clusterPairs(links.filter((l) => isStrongLink(l.where)).map((l) => [l.a, l.b] as [string, string]));
    expect(groups).toEqual([['x', 'y']]);
  });
  it('the weak signal is only a note on the card', () => {
    expect(openedNote({ opened_each_other: true })).toBe('Also opened each other’s links');
    expect(openedNote({ opened_each_other: false })).toBeNull();
    expect(openedNote({})).toBeNull();
  });
});
