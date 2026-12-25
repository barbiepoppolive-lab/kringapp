import { describe, expect, it } from 'vitest';
import pack from './art/luck/live.json';
import { signLevel, tapPhase } from './soiGL';
import { TALK, talkOf } from './streetTalk';

describe('the living Soi street', () => {
  it('every sign lights up once in a round, one at a time, and is steady the rest of the time', () => {
    const T = pack.dur; const peaks = [0, 1, 2, 3, 4].map((i) => { let best = 0, at = 0; for (let t = 0; t < T; t += 0.02) { const v = signLevel(i, t, T); if (v > best) { best = v; at = t; } } expect(best).toBeGreaterThan(1.6); return at; });
    const s = [...peaks].sort((a, b) => a - b); for (let i = 1; i < s.length; i++) expect(s[i] - s[i - 1]).toBeGreaterThan(1.5);
    expect(signLevel(0, 0.35 + 3, T)).toBe(1);
  });
  it('repeats without a jump', () => { for (const i of [0, 1, 2, 3, 4]) { expect(signLevel(i, pack.dur - 0.0001, pack.dur)).toBeCloseTo(signLevel(i, 0, pack.dur), 2); expect(tapPhase(i, pack.dur - 0.0001, pack.dur)).toBeCloseTo(tapPhase(i, 0, pack.dur), 2); } });
  it('every scene sits inside the picture and inside the packed clip', () => { expect(pack.patches.length).toBe(6); for (const p of pack.patches) { expect(p.r[0]).toBeGreaterThanOrEqual(0); expect(p.r[0] + p.r[2]).toBeLessThanOrEqual(1080.5); expect(p.r[1] + p.r[3]).toBeLessThanOrEqual(2337); expect(p.a[0] + p.a[2]).toBeLessThanOrEqual(1); expect(p.a[1] + p.a[3]).toBeLessThanOrEqual(1); } });
  it('Kaew and Mango have a new exchange every day, in Thai and in English', () => {
    const days = Array.from({ length: TALK.length }, (_, i) => new Date(Date.UTC(2026, 11, 25 + i)).toISOString().slice(0, 10)); expect(new Set(days.map((d) => talkOf(d).mango[1])).size).toBe(TALK.length);
    for (const [a, b, c, d] of TALK) { expect(a).toMatch(/[\u0E00-\u0E7F]/); expect(b).toMatch(/[\u0E00-\u0E7F]/); expect(c + d).not.toMatch(/[\u0E00-\u0E7F]/); expect(Math.max(a.length, b.length, c.length, d.length)).toBeLessThan(52); }
    expect(talkOf('2026-12-25').kaew[1]).toContain('umbrella');
  });
});
