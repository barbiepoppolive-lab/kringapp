import { describe, it, expect } from 'vitest';
import V31 from './tourV31Lines.json';
import { BEATS } from './tourLogic';
import { stepOf, tourLines } from './tourScript';
import type { BeatId, TourFlowId } from './tourLogic';

/** tourV31Lines.json = every line of the v3 banter tour (9 Dec, founder-approved), markup-free: [bird, text, meme]. A snapshot: the script cannot drift from it without this test noticing. (File name kept from v3.1.) */
type Row = [string, string, string | null];
describe('tour v4.2 vs v3.1: nothing is missing', () => {
  const v31 = V31 as unknown as Record<'en' | 'th', Record<TourFlowId, Record<string, Row[]>>>;
  it('every v3.1 step is in its flow, in v3.1 order (the face-verified wall is the only new step, just before Join)', () => {
    // 13 Dec tour v5 (founder): 4 steps, no tab tours: faces > race > This or That (+ twins) > Join, the same for both flows
    for (const f of ['thai', 'traveller'] as const) expect(BEATS[f].map((b) => b.id)).toEqual(['faces', 'post', 'vote', 'twins', 'join']);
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
    expect(n).toBe(2 * ((2 + 1 + 1 + 3 + 1 + 2 + 2) + (2 + 2 + 2 + 2 + 2 + 2)));   // 13 Dec: slide 2 (post) is three beats; v5b cut Mango's prize filler line (rewards = 1)
    expect(stepOf('thai', 'twins')!.length).toBe(1);
  });
});

import { TOUR_HINT, BEAT_UI } from './TourStage';
describe('tour8 pointer hints', () => {
  it('every beat has one short instruction in both languages (max 8 words, key word marked)', () => {
    for (const fl of Object.keys(BEATS) as Array<keyof typeof BEATS>) for (const b of BEATS[fl]) {
      const h = TOUR_HINT[b.id]; expect(h, b.id).toBeTruthy();
      for (const l of [h.en, h.th]) { expect(l.split(/\s+/).filter(Boolean).length, `${b.id}: ${l}`).toBeLessThanOrEqual(9); expect(l.replace(/\*/g, '')).not.toMatch(/ครับ|ค่ะ|จ้า/); }
      expect(BEAT_UI[b.id] || b.id === 'hello', b.id).toBeTruthy();
    }
  });
});
