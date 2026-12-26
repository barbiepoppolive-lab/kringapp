import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import pack from './art/luck/live.json';
import { nod, signLevel, tapPhase } from './soiGL';
import { BED, BIRDS, _resetSoiSound, drift, setSoiSound, soiSoundWanted } from './soiSound';
import { rememberSound } from './reelSound';
import { StreetTalk, TALK_AT, wordsOf } from './StreetTalk';
import { HINTS, STEP_SAY, hintsFor, hintsOf } from './streetTalk';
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
    expect(talkOf('2026-12-25').kaew[1]).toContain('keeping secrets');
  });
  it('the words of a line arrive one after the other and nothing is lost', () => { for (const [a, b, c, d] of TALK) { for (const x of [a, b]) expect(wordsOf(x, true).join('')).toBe(x); for (const x of [c, d]) { expect(wordsOf(x, false).join('')).toBe(x); expect(wordsOf(x, false).length).toBeGreaterThan(1); } } });
  it('Mango waits for Kaew, and both leave before the next round', () => { expect(TALK_AT.mango - TALK_AT.kaew).toBeGreaterThan(2); expect(TALK_AT.off).toBeLessThan(TALK_AT.again); expect(nod(-1)).toEqual([0, 0]); expect(nod(3)).toEqual([0, 0]); expect(Math.max(...Array.from({ length: 40 }, (_, i) => Math.abs(nod(i * 0.05)[1])))).toBeGreaterThan(3); });
  it('sound: follows the app until the street has its own choice, which stays on the street', () => {
    localStorage.clear(); _resetSoiSound(); expect(soiSoundWanted()).toBe(false); rememberSound(true); expect(soiSoundWanted()).toBe(true);
    setSoiSound(false); expect(soiSoundWanted()).toBe(false); expect(localStorage.getItem('kr8-sound')).toBe('1'); setSoiSound(true); rememberSound(false); expect(soiSoundWanted()).toBe(true); localStorage.clear(); _resetSoiSound();
  });
  it('sound: the gap to the picture is measured the short way round', () => { expect(drift(0.1, 10, 10.0833)).toBeCloseTo(0.183, 2); expect(drift(10, 0.1, 10.0833)).toBeCloseTo(-0.183, 2); expect(BED.rounds).toBe(4); expect(BIRDS.length).toBe(2); });
  it('hints: every sign once a round, a new line each day, one language each, and the picked card is not called face down', () => {
    expect(hintsOf('2026-12-25', false).map((x) => x.k)).toEqual(['luck', 'thread', 'today', 'tools']); expect(new Set(['2026-12-25', '2026-12-26', '2026-12-27'].map((d) => hintsOf(d, false)[0].en)).size).toBe(3);
    expect(hintsOf('2026-12-25', true)[0].en).toMatch(/Read it again/); for (const h of HINTS) for (const [a, b] of [...h.say, ...(h.done ? [h.done] : [])]) { expect(a).toMatch(/[\u0E00-\u0E7F]/); expect(b).not.toMatch(/[\u0E00-\u0E7F]/); expect(b.length).toBeLessThan(52); }
    expect(TALK_AT.stay).toBeLessThan(TALK_AT.every); expect(TALK_AT.hint).toBeGreaterThan(TALK_AT.off); expect(TALK_AT.hint + 3 * TALK_AT.every + TALK_AT.stay).toBeLessThan(TALK_AT.again);
  });
  it('hints: the bubble lights its sign and opens it when tapped; the day pair opens nothing', () => {
    vi.useFakeTimers(); const onCall = vi.fn(), onSign = vi.fn(); render(<StreetTalk th={false} on onCall={onCall} onSign={onSign} />); const go = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
    go(5000); fireEvent.click(document.querySelector('.soi-say.kaew p')!); expect(onSign).not.toHaveBeenCalled(); go(10500); expect(onCall).toHaveBeenLastCalledWith('luck'); fireEvent.click(document.querySelector('.soi-say.kaew p')!); expect(onSign).toHaveBeenLastCalledWith('luck');
    go(6500); expect(onCall).toHaveBeenLastCalledWith(null); expect(document.querySelectorAll('.soi-say.in').length).toBe(0); go(5000); expect(onCall).toHaveBeenLastCalledWith('thread'); expect(document.querySelectorAll('.soi-say.in').length).toBe(1); fireEvent.click(document.querySelector('.soi-say.mango p')!); expect(onSign).toHaveBeenLastCalledWith('thread'); vi.useRealTimers();
  });
  it('26 Dec: the birds speak from what the member has left today', () => {
    const d = '2026-12-26';
    expect(hintsFor(d, false, null).map((x) => x.k)).toEqual(['luck', 'thread', 'today', 'tools']);
    expect(hintsFor(d, false, []).map((x) => x.k)).toEqual(['luck', 'thread', 'today', 'tools']);
    expect(hintsFor(d, false, ['msg', 'vote', 'luck', 'goal', 'thread', 'today', 'tools']).map((x) => x.k)).toEqual(['msg', 'vote', 'luck', 'goal']);
    expect(hintsFor(d, true, ['goal', 'thread', 'today', 'tools']).map((x) => x.k)).toEqual(['goal', 'thread', 'today', 'tools']);
    expect(hintsFor(d, false, ['vote', 'vote', 'nonsense', 'tools']).map((x) => x.k)).toEqual(['vote', 'tools']);
    expect(hintsFor(d, false, ['msg'])[0]).toMatchObject({ who: 1, en: 'Someone messaged you. Still unread.' });
    for (const k of ['msg', 'vote', 'goal'] as const) { const [th, en] = STEP_SAY[k].say; expect(/[\u0E00-\u0E7F]/.test(th)).toBe(true); expect(/[\u0E00-\u0E7F]/.test(en)).toBe(false); expect(th.length).toBeLessThan(46); expect(en.length).toBeLessThan(46); expect(th + en).not.toMatch(/[—–]/); }
  });
});
