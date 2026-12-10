/** Photo with music (m338, 10 Dec): library loading, clip/beat maths, effect frames, validation and the create call. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CLIP_S, _resetAudioSrc, _resetLibrary, clampStart, clipBeats, clipDrops, effectFrame, fmtTime, isEffect, lastAtOrBefore, loadLibrary, musicArgs,
  onTrendPart, parseLibrary, parsePostMusic, PM_EFFECTS, pmAudioSrc, pmAudioSrcNow, pmSilentSrc, pmTx, searchTracks, validChoice, type PmTrack,
} from './photoMusic';

const RAW = JSON.parse(readFileSync(resolve(__dirname, '../../public/media/music/library.json'), 'utf8'));
const LIB = parseLibrary(RAW);
const T: PmTrack = { id: 't1', title: 'Test', artist: 'A', mood: 'edm', licence: 'Pixabay Content License', source_url: '', audio: 'media/music/t1.m4a',
  cover: '', duration: 60, bpm: 120, trend_start: 20, beats: [0, 0.5, 20, 20.5, 21, 21.5, 22, 22.5, 23, 23.5, 24, 34.9, 35, 40], drops: [21], waveform: [10, 50, 90] };

describe('shipped library (public/media/music/library.json)', () => {
  it('has the 15 Pixabay tracks, each with audio, cover, beats and a trending part that fits', () => {
    expect(LIB).toHaveLength(15);
    for (const t of LIB) {
      expect(t.licence).toBe('Pixabay Content License');
      expect(t.source_url).toMatch(/^https:\/\/pixabay\.com\/music\//);
      expect(t.audio).toBe(`media/music/${t.id}.m4a`);
      expect(t.cover).toBe(`media/music/${t.id}.jpg`);
      expect(t.trend_start).toBeGreaterThanOrEqual(0);
      expect(t.trend_start + CLIP_S).toBeLessThanOrEqual(t.duration);
      expect(clipBeats(t, t.trend_start).length).toBeGreaterThan(10);   // a 15 s part always has beats to pulse on
      expect(clipDrops(t, t.trend_start).length).toBeGreaterThan(0);    // and something to shake on
      expect(t.waveform.length).toBe(96);
    }
  });
  it('ships no Mixkit track', () => {
    expect(JSON.stringify(RAW)).not.toMatch(/mixkit/i);
  });
  it('every track has its audio and cover file next to it', () => {
    for (const t of LIB) {
      expect(() => readFileSync(resolve(__dirname, '../../public', t.audio))).not.toThrow();
      expect(() => readFileSync(resolve(__dirname, '../../public', t.cover))).not.toThrow();
    }
  });
});

describe('parseLibrary', () => {
  it('drops broken rows and duplicates, clamps the trending part, sorts beats', () => {
    const out = parseLibrary({ tracks: [
      { id: 'ok', title: 'Ok', audio: 'a.m4a', duration: 40, trend_start: 39, beats: [3, 1, 'x', 99], drops: [], waveform: [120, -3] },
      { id: 'ok', title: 'Dupe', audio: 'a.m4a', duration: 40 },
      { id: 'BAD ID', title: 'x', audio: 'a', duration: 40 },
      { id: 'short', title: 'x', audio: 'a', duration: 10 },
      null, 7,
    ] });
    expect(out.map((t) => t.id)).toEqual(['ok']);
    expect(out[0].trend_start).toBe(25);
    expect(out[0].beats).toEqual([1, 3]);
    expect(out[0].waveform).toEqual([100, 0]);
    expect(parseLibrary(null)).toEqual([]);
  });
});

describe('loadLibrary', () => {
  beforeEach(() => _resetLibrary());
  it('fetches once and shares the result', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify(RAW), { status: 200 }));
    const [a, b] = await Promise.all([loadLibrary(f as unknown as typeof fetch), loadLibrary(f as unknown as typeof fetch)]);
    expect(f).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
    expect(String((f.mock.calls[0] as unknown[])[0])).toMatch(/media\/music\/library\.json$/);
  });
  it('a failed load is not kept: the next open tries again', async () => {
    const bad = vi.fn(async () => new Response('no', { status: 500 }));
    await expect(loadLibrary(bad as unknown as typeof fetch)).rejects.toThrow();
    const good = vi.fn(async () => new Response(JSON.stringify(RAW), { status: 200 }));
    await expect(loadLibrary(good as unknown as typeof fetch)).resolves.toHaveLength(15);
  });
});

describe('times', () => {
  it('clampStart keeps the 15 s part inside the song', () => {
    expect(clampStart(-4, 60)).toBe(0);
    expect(clampStart(58, 60)).toBe(45);
    expect(clampStart(Number.NaN, 60)).toBe(0);
    expect(clampStart(12.345, 60)).toBe(12.35);
  });
  it('fmtTime', () => { expect(fmtTime(20)).toBe('0:20'); expect(fmtTime(95.6)).toBe('1:36'); });
  it('clip beats and drops', () => {
    expect(clipBeats(T, 20)).toEqual([20, 20.5, 21, 21.5, 22, 22.5, 23, 23.5, 24, 34.9]);
    expect(clipDrops(T, 20)).toEqual([21]);
    // no drop inside → every 8th beat
    expect(clipDrops(T, 0)).toEqual([0]);
  });
  it('"trending part" only near the trending start', () => {
    expect(onTrendPart(T, 20)).toBe(true);
    expect(onTrendPart(T, 21.4)).toBe(true);
    expect(onTrendPart(T, 30)).toBe(false);
  });
  it('lastAtOrBefore', () => {
    expect(lastAtOrBefore([1, 2, 3], 0.5)).toBe(-1);
    expect(lastAtOrBefore([1, 2, 3], 2)).toBe(1);
    expect(lastAtOrBefore([1, 2, 3], 9)).toBe(2);
  });
});

describe('effects', () => {
  const beats = clipBeats(T, 20); const drops = clipDrops(T, 20);
  it('has exactly the 6 approved effects', () => {
    expect([...PM_EFFECTS]).toEqual(['none', 'zoom', 'pulse', 'pan', 'shake', 'fade']);
    expect(isEffect('pulse')).toBe(true); expect(isEffect('boom')).toBe(false);
  });
  it('None never moves', () => {
    expect(effectFrame('none', 27, 20, beats, drops)).toEqual({ scale: 1, x: 0, y: 0, opacity: 1 });
  });
  it('Beat pulse kicks on the beat and settles between beats', () => {
    const on = effectFrame('pulse', 22, 20, beats, drops).scale;
    const mid = effectFrame('pulse', 22.4, 20, beats, drops).scale;
    expect(on).toBeGreaterThan(1.07);
    expect(mid).toBeLessThan(1.04);
  });
  it('Slow zoom grows over the 15 s part; Pan slides left → right', () => {
    expect(effectFrame('zoom', 20, 20, beats, drops).scale).toBe(1);
    expect(effectFrame('zoom', 35, 20, beats, drops).scale).toBeCloseTo(1.14, 3);
    expect(effectFrame('pan', 20, 20, beats, drops).x).toBeCloseTo(-6);
    expect(effectFrame('pan', 35, 20, beats, drops).x).toBeCloseTo(6);
  });
  it('Shake on drop shakes only just after a drop', () => {
    const at = effectFrame('shake', 21.05, 20, beats, drops);
    const later = effectFrame('shake', 23, 20, beats, drops);
    expect(Math.abs(at.x) + Math.abs(at.y)).toBeGreaterThan(0.3);
    expect(later.x).toBe(0); expect(later.y).toBe(0);
  });
  it('Fade comes in and goes out around the loop', () => {
    expect(effectFrame('fade', 20, 20, beats, drops).opacity).toBeCloseTo(0.12, 2);
    expect(effectFrame('fade', 27, 20, beats, drops).opacity).toBe(1);
    expect(effectFrame('fade', 34.95, 20, beats, drops).opacity).toBeLessThan(0.2);
  });
});

describe('validation + create arguments (mirror of m338)', () => {
  it('validChoice', () => {
    expect(validChoice({ track: 't1', start: 20, effect: 'pulse' }, [T])).toBe(true);
    expect(validChoice({ track: 't1', start: 59.5, effect: 'pulse' }, [T])).toBe(false);   // past the song
    expect(validChoice({ track: 't1', start: -1, effect: 'pulse' }, [T])).toBe(false);
    expect(validChoice({ track: 'nope', start: 1, effect: 'pulse' }, [T])).toBe(false);
    expect(validChoice({ track: 't1', start: 1, effect: 'boom' as never }, [T])).toBe(false);
    expect(validChoice(null, [T])).toBe(false);
  });
  it('musicArgs: three nulls without music, rounded start with music', () => {
    expect(musicArgs(null)).toEqual({ p_music_track: null, p_music_start: null, p_music_effect: null });
    expect(musicArgs({ track: 't1', start: 20.456, effect: 'zoom' })).toEqual({ p_music_track: 't1', p_music_start: 20.46, p_music_effect: 'zoom' });
  });
  it('parsePostMusic keeps good rows and turns an unknown effect into none', () => {
    expect(parsePostMusic([{ id: 'a', track: 't1', start: '12.5', effect: 'pan' }, { id: 'b', track: 't1', start: 3, effect: 'x' }, { nope: 1 }]))
      .toEqual({ a: { track: 't1', start: 12.5, effect: 'pan' }, b: { track: 't1', start: 3, effect: 'none' } });
  });
});

describe('words + search (one language per screen)', () => {
  it('Thai and English have every effect name; other languages get English', () => {
    for (const f of PM_EFFECTS) { expect(pmTx('th').fx[f]).toMatch(/[฀-๿]/); expect(pmTx('en').fx[f]).toMatch(/^[A-Z]/); }
    expect(pmTx('ja')).toBe(pmTx('en'));
    expect(pmTx('en').trendingPart).toBe('trending part');
  });
  it('search by title, artist and (Thai) mood', () => {
    expect(searchTracks('', [T], 'en')).toHaveLength(1);
    expect(searchTracks('tes', [T], 'en')).toHaveLength(1);
    expect(searchTracks('อีดีเอ็ม', [T], 'th')).toHaveLength(1);
    expect(searchTracks('zzz', [T], 'en')).toHaveLength(0);
  });
});

describe('createPhoto sends the 7-argument form only with music', () => {
  it('keeps the old 4-argument call for a plain photo', async () => {
    const calls: { fn: string; args: Record<string, unknown> }[] = [];
    vi.resetModules();
    vi.doMock('./v5Live', () => ({ v5Client: async () => ({ rpc: async (fn: string, args: Record<string, unknown>) => { calls.push({ fn, args }); return { data: 'id', error: null }; } }) }));
    const { createPhoto } = await import('./ret10');
    await createPhoto('data:image/jpeg;base64,AA', 'Siam', null);
    await createPhoto('data:image/jpeg;base64,AA', 'Siam', 'hi', { track: 't1', start: 20, effect: 'pulse' });
    expect(Object.keys(calls[0].args).sort()).toEqual(['p_area', 'p_body', 'p_photo', 'p_place']);
    expect(calls[1].args).toMatchObject({ p_music_track: 't1', p_music_start: 20, p_music_effect: 'pulse' });
    vi.doUnmock('./v5Live');
  });
});

describe('songs play from a blob (iPhone: the host ignores Range)', () => {
  beforeEach(() => { _resetAudioSrc(); (URL as unknown as { createObjectURL: () => string }).createObjectURL = vi.fn(() => 'blob:song1'); });
  it('fetches each song once, whole, and hands back a blob: URL (cached per track)', async () => {
    const f = vi.fn(async () => ({ ok: true, status: 200, blob: async () => new Blob(['x'], { type: 'audio/mp4' }) }));
    expect(pmAudioSrcNow(T)).toBeNull();
    const [a, b] = await Promise.all([pmAudioSrc(T, f as unknown as typeof fetch), pmAudioSrc(T, f as unknown as typeof fetch)]);
    expect(a).toBe('blob:song1'); expect(b).toBe('blob:song1');
    expect(f).toHaveBeenCalledTimes(1);
    expect((f.mock.calls[0] as unknown[])[0]).toMatch(/media\/music\/t1\.m4a$/);
    expect(pmAudioSrcNow(T)).toBe('blob:song1');
  });
  it('a failed fetch falls back to the plain URL and is not cached', async () => {
    const bad = vi.fn(async () => ({ ok: false, status: 503, blob: async () => new Blob([]) }));
    expect(await pmAudioSrc(T, bad as unknown as typeof fetch)).toMatch(/media\/music\/t1\.m4a$/);
    const good = vi.fn(async () => ({ ok: true, status: 200, blob: async () => new Blob(['x']) }));
    expect(await pmAudioSrc(T, good as unknown as typeof fetch)).toBe('blob:song1');
    expect(good).toHaveBeenCalledTimes(1);
  });
  it('has a tiny silent WAV for unlocking sound inside the first tap', () => {
    const s = pmSilentSrc();
    expect(s.startsWith('data:audio/wav;base64,UklGR')).toBe(true);
    expect(s.length).toBeLessThan(1300);
  });
});
