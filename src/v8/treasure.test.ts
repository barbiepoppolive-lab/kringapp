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

/** 5 Dec 2026 (founder "Go for treasure 3d", "exact prices in a lucrative manner", "a For Thais version"). */
describe('Treasure 3D: money-first cards with real prices', async () => {
  const { PRODUCTS, WALLET, SPECIAL, LOCAL_PICKS, EV_PAIR, EV_SKIP, FX, priceTxt, defaultMode } = await import('./treasureData');
  const KNOWN = ['https://saily.tpk.mx/G1or8izA', 'https://airalo.tpk.mx/nlhtRbJg', 'https://kiwitaxi.tpk.mx/qu5KO4vP', 'https://tpk.mx/BnsZgC2u', 'https://klook.tpk.mx/w8u5zsYQ',
    'https://www.tagthai.com/pass/bangkok-day-pass?affid=kringbkk&utm_campaign=kringbkk&utm_medium=affiliate&utm_source=kringbkk&utmid=54&utm_content=Kring-deals', 'https://line.me/R/ti/p/@letsrelaxspa'];
  const shown = Object.values(PRODUCTS).filter((p) => !p.hidden);
  it('every link is one of the exact partner links already in the app', () => {
    for (const p of shown) { expect(KNOWN, p.id).toContain(p.url); if (p.alt) expect(KNOWN).toContain(p.alt.url); }
    expect(KNOWN.filter((u) => u.includes('line.me'))).toHaveLength(1);
    expect(shown.filter((p) => p.noCommission).map((p) => p.id)).toEqual(['spa']);
  });
  it('every price has a source page and the date it was checked; unconfirmed prices say See price', () => {
    for (const p of shown) {
      expect(p.price.src, p.id).toMatch(/^https:\/\//); expect(p.price.checked).toBe('2026-12-05');
      if (p.price.thb == null) expect(priceTxt(p.price, false)).toBe('See price');
      else expect(p.price.thb).toBeGreaterThan(0);
    }
    expect(priceTxt(PRODUCTS.pickup.price, false)).toBe('฿971');            // Kiwitaxi shows baht itself: no ≈
    expect(priceTxt(PRODUCTS.pattaya.price, false)).toBe('≈ ฿1,771');       // US$52 × 34.067
    expect(priceTxt(PRODUCTS.esim.price, true)).toBe('≈ ฿102');
    expect(PRODUCTS.pattaya.price.thb).toBe(Math.round(52 * FX.usd));
  });
  it('tangible lines match the price (each for 2, a day, a place)', () => {
    const n = (s: string) => Number((s.match(/฿([\d,]+)/)?.[1] || '').replace(/,/g, ''));
    expect(n(PRODUCTS.pickup.per!.en)).toBe(Math.round(971 / 2));
    expect(n(PRODUCTS.pattaya.per!.en)).toBe(Math.round(PRODUCTS.pattaya.price.thb! / 2));
    expect(n(PRODUCTS.huahin.per!.en)).toBe(Math.round(PRODUCTS.huahin.price.thb! / 2));
    expect(n(PRODUCTS.esim.per!.en)).toBe(Math.round(PRODUCTS.esim.price.thb! / 7));
    expect(n(PRODUCTS.pass.per!.en)).toBe(Math.round(PRODUCTS.pass.price.thb! / 5));
  });
  it('no percentages, no alcohol, one language per string', () => {
    const all = JSON.stringify([PRODUCTS, WALLET, SPECIAL, LOCAL_PICKS, EV_PAIR], (k, v) => (k === 'pos' || k === 'src' || k === 'url' ? undefined : v));
    expect(all).not.toMatch(/\d\s?%/);
    expect(all).not.toMatch(/drink|beer|cocktail|bar\b|pub\b|เหล้า|เบียร์|ดื่ม/i);
    expect(EV_SKIP).toContain('12-pubs');
    for (const p of shown) for (const x of [p.title, p.unit, ...p.incl, ...p.badges]) { expect(x.en).not.toMatch(/[ก-฾เ-๿]/); }
  });
  it('wallet: four cards per set; the Bangkok life set is for Thais (no eSIM / airport pickup)', () => {
    expect(WALLET.visit.ids).toHaveLength(4); expect(WALLET.life.ids).toHaveLength(4);
    expect(WALLET.life.ids).not.toContain('esim'); expect(WALLET.life.ids).not.toContain('pickup');
    for (const id of [...WALLET.visit.ids, ...WALLET.life.ids, ...SPECIAL.ids]) expect(PRODUCTS[id], id).toBeTruthy();
    expect(PRODUCTS.flowers.hidden).toBe(true);
  });
  it('locals picks are real answer ids, each paired with a bookable product; events never repeat the same item', () => {
    for (const p of LOCAL_PICKS) { expect(p.answerId).toMatch(/^[0-9a-f-]{36}$/); expect(PRODUCTS[p.product]?.url).toMatch(/^https:\/\//); }
    const items = Object.values(EV_PAIR).map((e) => e.product);
    expect(new Set(items).size).toBe(items.length);
  });
  it('which set opens first', () => {
    expect(defaultMode({ isTraveller: true, signedIn: true, th: true })).toBe('visit');
    expect(defaultMode({ isTraveller: false, signedIn: true, th: false })).toBe('life');
    expect(defaultMode({ isTraveller: false, signedIn: false, th: true })).toBe('life');
    expect(defaultMode({ isTraveller: false, signedIn: false, th: false })).toBe('visit');
  });
});
