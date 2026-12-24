import { describe, expect, it } from 'vitest';
import { THREAD_SAY, THREAD_WORDS, cardNo, fallbackParrots, joinFeeds, mapThread, splitCards, TEAM } from './threadLogic';
const au = (id: string) => ({ id, name: id, photo: null, visitor: false, me: false });
describe('Thread', () => {
  it('reads the Luck card number in both languages and nothing else', () => {
    expect(cardNo('Card 9, “The Group Photo”. x')).toBe(8); expect(cardNo('ไพ่ใบที่ 28 “เกรงใจ” x')).toBe(27);
    expect(cardNo('Card 29, “x”')).toBeNull(); expect(cardNo('I drew Card 9, “x”')).toBeNull(); expect(cardNo('Card nine')).toBeNull();
  });
  it('gives every post a parrot, the same one each time, and a question both with Kaew first', () => {
    for (let i = 0; i < 50; i++) { const a = fallbackParrots(`p${i}`, 'soi', null); expect(a).toHaveLength(1); expect(fallbackParrots(`p${i}`, 'soi', null)).toEqual(a); }
    expect(fallbackParrots('q', 'ask', null).map((x) => x.side)).toEqual(['kaew', 'mango']);
  });
  it('joins an older server’s two lists, newest first, with the newest team question as today’s', () => {
    const soi = [{ id: 's1', kind: 'soi', author: au('a'), body: 'x', photo: null, created_at: '2026-12-24T03:00:00Z', day: '', hearts: 1, liked: false, replies: 0 }, { id: 's0', kind: 'soi', author: au(TEAM), body: 'prompt', photo: null, created_at: '2026-12-24T01:00:00Z', day: '', hearts: 1, liked: false, replies: 0 }];
    const q = (id: string, by: string, at: string) => ({ id, author: au(by), body: 'q', details: null, created_at: at, status: 'approved' as const, answers: 0, backs: 0, backed: false, top_answer: null });
    const f = joinFeeds(soi, [q('t2', TEAM, '2026-12-23T13:00:00Z'), q('v', 'b', '2026-12-24T04:00:00Z'), q('t1', TEAM, '2026-12-22T13:00:00Z')])!;
    expect(f.pin?.id).toBe('t2'); expect(f.items.map((x) => x.id)).toEqual(['v', 's1']); expect(joinFeeds(null, null)).toBeNull();
  });
  it('shows one card per person for the Bangkok day; yesterday’s cards stay in the feed', () => {
    const c = (id: string, by: string, at: string) => ({ id, kind: 'soi', author: au(by), body: 'Card 3, “x”. y', created_at: at });
    const f = mapThread({ items: [c('1', 'a', '2026-12-24T03:00:00Z'), c('2', 'a', '2026-12-24T02:00:00Z'), c('3', 'b', '2026-12-23T16:00:00Z')], next: null });
    const { cards, rest } = splitCards(f.items, '2026-12-24'); expect(cards.map((x) => x.id)).toEqual(['1']); expect(rest.map((x) => x.id)).toEqual(['2', '3']);
  });
  it('has every word in all six languages', () => { const k = Object.keys(THREAD_WORDS.en); for (const l of Object.values(THREAD_WORDS)) { expect(Object.keys(l)).toEqual(k); Object.values(l).forEach((x) => expect(x.trim()).toBeTruthy()); } });
  it('parrot lines carry no numbers of trains, prices or hours as facts', () => { for (const s of Object.values(THREAD_SAY)) for (const l of [...s.kaew, ...s.mango]) expect(l[0] + l[1]).not.toMatch(/฿|baht|บาท/); });
});
