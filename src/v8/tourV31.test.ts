import { describe, it, expect } from 'vitest';
import V31 from './tourV31Lines.json';
import { BEATS } from './tourLogic';
import { stepOf, tourLines } from './tourScript';
import type { BeatId, TourFlowId } from './tourLogic';

/** tourV31Lines.json = every line of the v3.1 tour (commit 771152b), markup-free: [bird, text, meme]. The v4.2 tour has to say every one of them, word for word, in the same order. */
type Row = [string, string, string | null];
describe('tour v4.2 vs v3.1: nothing is missing', () => {
  const v31 = V31 as unknown as Record<'en' | 'th', Record<TourFlowId, Record<string, Row[]>>>;
  it('every v3.1 step is in its flow, in v3.1 order (the face-verified wall is the only new step, just before Join)', () => {
    expect(BEATS.thai.map((b) => b.id)).toEqual(['hello', 'vote', 'twins', 'post', 'rewards', 'faces', 'join']);
    expect(BEATS.traveller.map((b) => b.id)).toEqual(['hello', 'treasure', 'people', 'ask', 'faces', 'join']);
    for (const f of ['thai', 'traveller'] as const) expect(BEATS[f].map((b) => b.id).filter((i) => i !== 'faces')).toEqual(Object.keys(v31.en[f]));
  });
  it('every v3.1 line, English and Thai, is there word for word, from the same bird, with its meme on the same punchline', () => {
    let n = 0;
    for (const lang of ['en', 'th'] as const) for (const f of ['thai', 'traveller'] as const) for (const id of Object.keys(v31[lang][f])) {
      const now = tourLines(lang, f, id as BeatId, { tot: '฿3,000' });
      const old = v31[lang][f][id];
      expect(now.map((u) => u.t), `${lang}:${f}:${id}`).toEqual(old.map((r) => r[1].replace('{t}', '฿3,000')));
      expect(now.map((u) => (u.w === 'kaew' ? 'K' : 'M')), `${lang}:${f}:${id} birds`).toEqual(old.map((r) => r[0]));
      expect(now.map((u) => u.meme || null), `${lang}:${f}:${id} memes`).toEqual(old.map((r) => r[2] || null));
      n += old.length;
    }
    expect(n).toBe(2 * ((2 + 2 + 2 + 2 + 3 + 2) + (2 + 3 + 3 + 2 + 2)));
    expect(stepOf('thai', 'twins')!.length).toBe(2);
  });
});
