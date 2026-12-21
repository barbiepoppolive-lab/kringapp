import { describe, expect, it } from 'vitest';
import { readWai, waiDone, type Pt } from './waiGrade';

/** A person facing the camera: nose at y .40, eyes .36, shoulders .56, 0.30 wide. `tip` is where the index fingers are; `nod` drops the head. */
function body(tip: number, o: { apart?: boolean; flare?: boolean; nod?: number } = {}): Pt[] {
  const p: Pt[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 1 }));
  const n = o.nod ?? 0;
  p[0] = { x: 0.5, y: 0.40 + n, visibility: 1 };
  p[2] = { x: 0.53, y: 0.36 + n, visibility: 1 }; p[5] = { x: 0.47, y: 0.36 + n, visibility: 1 };
  p[7] = { x: 0.58, y: 0.38 + n, visibility: 1 }; p[8] = { x: 0.42, y: 0.38 + n, visibility: 1 };
  p[11] = { x: 0.65, y: 0.56, visibility: 1 }; p[12] = { x: 0.35, y: 0.56, visibility: 1 };
  const e = o.flare ? 0.32 : 0.17;
  p[13] = { x: 0.5 + e, y: 0.72, visibility: 1 }; p[14] = { x: 0.5 - e, y: 0.72, visibility: 1 };
  const h = o.apart ? 0.2 : 0.012;
  // knuckles sit below the fingertips, wrists below the knuckles; the reader works the tip out from the two
  p[15] = { x: 0.5 + h, y: tip + 0.13, visibility: 1 }; p[16] = { x: 0.5 - h, y: tip + 0.13, visibility: 1 };
  p[19] = { x: 0.5 + h, y: tip + 0.06, visibility: 1 }; p[20] = { x: 0.5 - h, y: tip + 0.06, visibility: 1 };
  return p;
}
const base = readWai(body(0.7, { apart: true }), 'friend', 1, 0)!.ratio;

describe('readWai', () => {
  it('needs the palms together', () => { expect(readWai(body(0.4, { apart: true }), 'friend', 1, base)!.palms).toBe(false); });
  it('says the hands are too low at chest height', () => { expect(readWai(body(0.55), 'friend', 1, base)!.height).toBe('low'); });
  it('accepts fingertips at the nose for a friend', () => { expect(readWai(body(0.4), 'friend', 1, base)!.height).toBe('ok'); });
  it('wants the hands higher for an elder and higher again for a monk', () => {
    expect(readWai(body(0.4), 'elder', 1, base)!.height).toBe('low');
    expect(readWai(body(0.35), 'elder', 1, base)!.height).toBe('ok');
    expect(readWai(body(0.35), 'monk', 1, base)!.height).toBe('low');
    expect(readWai(body(0.3), 'monk', 1, base)!.height).toBe('ok');
  });
  it('flags elbows that stick out', () => { expect(readWai(body(0.4, { flare: true }), 'friend', 1, base)!.elbows).toBe(false); });
  it('is only done once the head bows', () => {
    expect(waiDone(readWai(body(0.4), 'friend', 1, base))).toBe(false);
    expect(waiDone(readWai(body(0.43, { nod: 0.03 }), 'friend', 1, base))).toBe(true);
  });
  it('gives nothing when it cannot see the shoulders', () => { const p = body(0.4); p[11].visibility = 0.1; expect(readWai(p, 'friend', 1, base)).toBeNull(); });
});
