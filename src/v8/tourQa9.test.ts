import { describe, it, expect } from 'vitest';
import { layoutFor, beatUi, HELLO_HINT, TOUR_HINT, ART, SC } from './TourStage';
import { wordsOf } from './tourScript';

const T_DN = Math.max(ART.kaew.h - ART.kaew.wy, ART.mango.h - ART.mango.wy) * SC;
describe('9 Dec QA fixes: Next safe zone, step-1 target, hints', () => {
  it('step 1 lights the tab the next screen really opens (Thai: Soi, traveller: the Treasure tab), and the hint names it', () => {
    expect(beatUi('hello', 'thai')!.t[0].s).toBe('#atSoi');
    expect(beatUi('hello', 'traveller')!.t[0].s).toBe('.dock button[data-tab="deals"]');
    expect(HELLO_HINT.thai.en).toContain('Soi'); expect(HELLO_HINT.thai.th).toContain('ซอย');
    expect(HELLO_HINT.traveller.en).toContain('Treasure'); expect(HELLO_HINT.traveller.th).toContain('สมบัติ');
  });
  it('no hint has a stray punctuation token after a pink word (the "here . Tap" glitch)', () => {
    for (const h of [...Object.values(TOUR_HINT), ...Object.values(HELLO_HINT)]) for (const t of [h.en, h.th]) {
      const w = wordsOf(t).map((x) => x.s); expect(w.some((x) => /^[.,:;·]+$/.test(x)), t).toBe(false);
    }
  });
  it('the Treasure step lights only the hero card on short phones', () => {
    expect(beatUi('treasure', 'traveller', 640)!.t.length).toBe(1); expect(beatUi('treasure', 'traveller', 844)!.t.length).toBe(2);
  });
  it('the pair never reaches into the Next zone (limit): any lit element, any phone, the tails stay above it or the birds shrink', () => {
    for (const [vw, vh] of [[360, 640], [390, 664], [390, 844], [430, 932]]) {
      const limit = vh - (vh <= 720 ? 58 : 92) - 8;
      for (let y = 40; y < vh - 150; y += 30) for (const hgt of [40, 90, 190]) {
        const lay = layoutFor({ x: 10, y, w: vw - 20, h: hgt }, vw, vh, 80, 0, false, false, limit);
        const ok = lay.wire + T_DN * lay.s <= limit + 1 || (lay.s <= 0.6 + 1e-9);
        expect(ok, `${vw}x${vh} hole y=${y} h=${hgt} -> wire ${lay.wire} s=${lay.s}`).toBe(true);
      }
      const mid = layoutFor(null, vw, vh, 80, 0, true, false, limit); expect(mid.wire + T_DN * mid.s).toBeLessThanOrEqual(limit + 1);
    }
  });
});
