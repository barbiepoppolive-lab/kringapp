/**
 * 15 Dec 2026 fix 10: the Open-Meteo weather call is made at most once per 3 hours per phone, and a refusal fails quietly.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_WEATHER, fetchBangkokWeather } from './v8Data';

const ok = { current: { temperature_2m: 31.2, apparent_temperature: 36, weather_code: 1 }, hourly: { precipitation_probability: Array(24).fill(10) } };
describe('fix 10: weather cache and quiet failure', () => {
  beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-15T05:00:00Z')); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  it('a refused call (429 / CORS) returns the default, logs nothing, and is not retried for 3 hours', async () => {
    const f = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('fetch', f);
    const err = vi.spyOn(console, 'error'); const warn = vi.spyOn(console, 'warn');
    expect(await fetchBangkokWeather()).toEqual(DEFAULT_WEATHER);
    vi.setSystemTime(new Date('2026-12-15T07:30:00Z'));
    expect(await fetchBangkokWeather()).toEqual(DEFAULT_WEATHER);
    expect(f).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date('2026-12-15T08:01:00Z'));
    await fetchBangkokWeather();
    expect(f).toHaveBeenCalledTimes(2);
    expect(err).not.toHaveBeenCalled(); expect(warn).not.toHaveBeenCalled();
  });
  it('a good reading is reused for 3 hours (one call), then asked again', async () => {
    const f = vi.fn(() => Promise.resolve(new Response(JSON.stringify(ok), { status: 200 })));
    vi.stubGlobal('fetch', f);
    expect((await fetchBangkokWeather()).tempC).toBe(31);
    vi.setSystemTime(new Date('2026-12-15T07:55:00Z'));
    expect((await fetchBangkokWeather()).tempC).toBe(31);
    expect(f).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date('2026-12-15T08:05:00Z'));
    await fetchBangkokWeather();
    expect(f).toHaveBeenCalledTimes(2);
  });
});
