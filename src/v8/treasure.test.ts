import { describe, it, expect, beforeEach, vi } from 'vitest';
import { V8_STRINGS } from './v8I18n';
import { parsePushLink } from './push';
import { INDOOR_PLACES, TILES, MONEY, HEROES, card } from './dealsHome';
import { KIT } from './tripKit';
import { cachedJson } from './v8Data';

/** 4 Dec 2026 (founder 19:55 IST): the Deals tab is called Treasure; the id stays 'deals' in code, routes and storage. */
describe('Treasure tab (was Deals)', () => {
  it('tab label: Treasure in English, สมบัติ in Thai, never Deals/ดีล', () => {
    expect(V8_STRINGS.en.deals).toBe('Treasure');
    expect(V8_STRINGS.th.deals).toBe('สมบัติ');
    for (const l of Object.keys(V8_STRINGS) as (keyof typeof V8_STRINGS)[]) expect(V8_STRINGS[l].deals).not.toMatch(/deal|ดีล/i);
  });
  it('push / deep links: tab=treasure and the old tab=deals open the same tab', () => {
    expect(parsePushLink('https://kringapp.com/app/?tab=treasure')?.tab).toBe('deals');
    expect(parsePushLink('https://kringapp.com/app/?tab=deals')?.tab).toBe('deals');
  });
  it('hazy-day indoor row: only the app’s own place photos, a full row of three', () => {
    expect(INDOOR_PLACES).toHaveLength(3);
    for (const p of INDOOR_PLACES) expect(p.photo).toMatch(/^media\/places\//);
  });
  it('no food-led buffet photo and no non-Bangkok Bolt photo', () => {
    const photos = [...TILES.map((t) => t.photo), ...HEROES.map((h) => h.photo)];
    expect(photos.some((p) => /deal-buffet|deal-bolt/.test(p))).toBe(false);
  });
  it('no dead ends: Pattaya has a real booking link, no tile pill repeats its title', () => {
    const pat = card('pattaya')!;
    expect(pat.soon).toBeFalsy();
    expect(pat.cta?.url).toMatch(/^https:\/\//);
    for (const t of TILES) {
      const k = card(t.id)!; const title = (t.title || k.title);
      expect(title.en.toLowerCase()).not.toContain(t.chip.en.toLowerCase());
      expect(title.th).not.toContain(t.chip.th);
    }
  });
  it('the airport-touts tip carries no Grab promo code', () => {
    expect(KIT.find((c) => c.id === 'touts')?.codes).toBeUndefined();
  });
  it('no percentages shown to travellers on Treasure tiles, heroes or cards', () => {
    const all = JSON.stringify([TILES, MONEY, HEROES, KIT], (k, v) => (k === 'size' || k === 'pos' ? undefined : v));   // CSS crop values are not text
    expect(all).not.toMatch(/\d\s?%/);
  });
});

describe('cachedJson (Open-Meteo 429 fix)', () => {
  beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
  it('calls the network once per 30 minutes and serves the cache in between', async () => {
    const f = vi.fn(async () => ({ ok: true, json: async () => ({ v: 1 }) }) as unknown as Response);
    vi.stubGlobal('fetch', f);
    expect(await cachedJson('k', 'https://x', 30 * 60e3, 3600e3)).toEqual({ v: 1 });
    expect(await cachedJson('k', 'https://x', 30 * 60e3, 3600e3)).toEqual({ v: 1 });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('a failed call (429) falls back to a recent cached answer', async () => {
    localStorage.setItem('k', JSON.stringify({ at: Date.now() - 40 * 60e3, data: { v: 2 } }));
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 429, json: async () => ({}) }) as unknown as Response));
    expect(await cachedJson('k', 'https://x', 30 * 60e3, 3600e3)).toEqual({ v: 2 });
  });
});
