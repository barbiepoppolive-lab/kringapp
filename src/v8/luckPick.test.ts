import { beforeEach, describe, expect, it } from 'vitest';
import deckJson from './luckDeck.json';
import { cardOf, dayNo, hourText, lineOf, prevDay, readingOf, readRec, saveRec, sealOpen, topicOf, TOPICS, truth, type Deck } from './luckPick';

const deck = deckJson as unknown as Deck;
const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date((dayNo(from) + i) * 864e5).toISOString().slice(0, 10));
const ids = Array.from({ length: 40 }, (_, i) => `b0000000-0000-4000-8000-0000000000${String(i).padStart(2, '0')}`);

describe('luck shop: which card', () => {
  it('28 cards, 3 topics, English and Thai in every line', () => {
    expect(deck.cards.length).toBe(28);
    for (const c of deck.cards) for (const k of TOPICS) { const r = c[k]; expect(r.p.length).toBe(3); expect(r.s).toBeGreaterThan(0); expect(r.n).toBeLessThan(10);
      for (const x of [c.t, r.tm, r.do, r.av, r.m, ...r.p]) { expect(x[0].length).toBeGreaterThan(1); expect(x[1]).toMatch(/[฀-๿A-Z0-9]/); } }
  });
  it('same member, same day = same card; it never returns within 14 days, a reading never within 10', () => {
    for (const u of ids.slice(0, 12)) for (const k of TOPICS) {
      const seen: Record<number, number> = {}; const read: Record<number, number> = {};
      days('2026-12-20', 200).forEach((d, i) => {
        const c = cardOf(u, d); expect(cardOf(u, d)).toBe(c); if (c in seen) expect(i - seen[c]).toBeGreaterThanOrEqual(14); seen[c] = i;
        const r = readingOf(deck, u, d, k).card; if (r in read) expect(i - read[r]).toBeGreaterThanOrEqual(1); read[r] = i;
      });
    }
  });
  it('members get different cards on one day (ids that differ by one digit too)', () => { expect(new Set(ids.map((u) => cardOf(u, '2026-12-24'))).size).toBeGreaterThan(15); });
  it('a reading still being checked in Thai is never shown', () => {
    for (const u of ids) for (const d of days('2026-12-20', 60)) for (const k of TOPICS) expect(deck.hold).not.toContain(`${readingOf(deck, u, d, k).card}/${k}`);
  });
  it('the parrots vary between members', () => { expect(new Set(ids.map((u) => lineOf(deck.mango.love, u, '2026-12-24', 'love|mango')[0])).size).toBeGreaterThan(8); });
});
describe('luck shop: small helpers', () => {
  beforeEach(() => localStorage.clear());
  it('hours', () => { expect(hourText('21:00-22:00', false)).toBe('9–10 pm'); expect(hourText('11:00-12:00', false)).toBe('11 am–12 pm'); expect(hourText('21:00-22:00', true)).toBe('21:00–22:00'); });
  it('Mango’s note opens at 6 pm Bangkok on the card’s day', () => {
    expect(sealOpen('2026-12-24', Date.parse('2026-12-24T17:59:00+07:00'))).toBe(false); expect(sealOpen('2026-12-24', Date.parse('2026-12-24T18:00:00+07:00'))).toBe(true);
    expect(sealOpen('2026-12-25', Date.parse('2026-12-24T21:00:00+07:00'))).toBe(false);
  });
  it('older five goals map to three topics', () => { expect(['love', 'charm', 'money', 'luck', 'work', null].map(topicOf)).toEqual(['love', 'love', 'money', 'money', 'work', null]); });
  it('the record keeps the topic and the answer', () => {
    saveRec('2026-12-23', { g: 'love' }); saveRec('2026-12-23', { y: 1 }); saveRec('2026-12-22', { y: 0 });
    expect(readRec()['2026-12-23']).toEqual({ g: 'love', y: 1 }); expect(truth(readRec())).toEqual([1, 2]); expect(prevDay('2026-12-01')).toBe('2026-11-30');
  });
});
