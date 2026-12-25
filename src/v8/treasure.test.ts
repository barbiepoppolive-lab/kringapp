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

/** 5 Dec 2026 (founder "Go for treasure 3d", "exact prices in a lucrative manner", "a For Thais version", "more effort"). */
describe('Treasure 3D: catalogue-driven cards with real prices', async () => {
  const { BUILT, LAYOUT, validCatalog, walletOf, okLink, okProduct, priceTxt, defaultMode, buildCatalog } = await import('./treasureData');
  const { withSubId } = await import('./affiliateSubId');
  const fs = await import('fs');
  const raw = JSON.parse(fs.readFileSync('src/v8/treasureCatalog.json', 'utf8'));
  const shown = Object.values(BUILT.products).filter((p) => okProduct(p));
  it('the built-in catalogue is valid and the public copy is the same file', () => {
    expect(validCatalog(raw)).toBe(true);
    expect(JSON.parse(fs.readFileSync('public/treasure/catalog.json', 'utf8'))).toEqual(raw);
  });
  it('every shown card has an https partner link, a source page, the date checked and a photo that exists', () => {
    expect(shown.length).toBeGreaterThanOrEqual(10);
    for (const p of shown) {
      expect(okLink(p.url), p.id).toBe(true); expect(p.price.src, p.id).toMatch(/^https:\/\//); expect(p.price.checked, p.id).toMatch(/^2026-12-(0[345]|2[35])$/);
      expect(fs.existsSync('public/' + p.photo), p.photo).toBe(true);
    }
  });
  it('links keep member tracking: tp.media, tpk.mx and TAGTHAi get the sub ID', () => {
    expect(withSubId('https://tp.media/r?marker=794196&p=4110&u=https%3A%2F%2Fwww.klook.com%2F', 'kr74')).toContain('sub_id=kr74');
    expect(withSubId('https://tp.media/r?marker=794196&p=4110&u=https%3A%2F%2Fwww.klook.com%2F', 'kr74')).toContain('marker=794196');
    expect(withSubId('https://klook.tpk.mx/w8u5zsYQ', 'kr74')).toBe('https://klook.tpk.mx/w8u5zsYQ?sub_id=kr74');
    for (const p of shown) if (/tp\.media/.test(p.url)) expect(p.url).toMatch(/marker=794196/);
  });
  it('prices: "≈" only when converted, exact baht, See price when not confirmed; no percentages, no alcohol words', () => {
    expect(priceTxt({ thb: 1294, approx: true, orig: '', src: '', checked: '' }, false)).toBe('≈ ฿1,294');
    expect(priceTxt({ thb: 968, approx: false, orig: '', src: '', checked: '' }, false)).toBe('฿968');
    expect(priceTxt({ thb: null, approx: false, orig: '', src: '', checked: '' }, true)).toBe('ดูราคา');
    const words = JSON.stringify(shown.map((p) => [p.title, p.unit, p.incl, p.badges, p.compare]));
    expect(words).not.toMatch(/\d\s?%/);
    expect(JSON.stringify([LAYOUT.sets, LAYOUT.special, LAYOUT.picks, LAYOUT.events.pair])).not.toMatch(/beer|cocktail|\bpub\b|เหล้า|เบียร์/i);
    expect(LAYOUT.events.skip).toContain('12-pubs');
  });
  it('a malformed or unsafe catalogue is refused (the built-in one stays)', () => {
    expect(validCatalog(null)).toBe(false); expect(validCatalog({ products: {} })).toBe(false);
    const bad = JSON.parse(JSON.stringify(raw)); for (const p of bad.products) { p.affiliate_url = 'http://evil.example/x'; p.affiliate_short = null; }
    expect(validCatalog(bad)).toBe(false);
    expect(okLink('javascript:alert(1)')).toBe(false); expect(okLink('https://kring.evil.com/?tp.media')).toBe(false);
  });
  it('Visiting opens with the First 24 hours bundle: its exact all-in total, every item bookable on its own', () => {
    const w = walletOf(BUILT, 'visit');
    expect(w[0].id).toBe('first24');
    const items = w[0].items!; expect(items.map((x) => x.id)).toEqual(LAYOUT.sets.visit.bundle!.items);
    expect(w[0].price.thb).toBe(items.reduce((a, p) => a + p.price.thb!, 0));
    for (const it of items) expect(okLink(it.url)).toBe(true);
  });
  it('Bangkok life is for Thais (no eSIM / airport); a bundle with an unbookable item (12Go bus, no partner link) stays hidden', () => {
    const w = walletOf(BUILT, 'life');
    expect(w.some((x) => x.items)).toBe(false);
    expect(w.some((x) => /esim|airport/.test(x.category))).toBe(false);
    expect(w.length).toBeGreaterThanOrEqual(3);
    const c = buildCatalog(JSON.parse(JSON.stringify(raw))); c.products['river-hoho'].price.thb = null;
    expect(walletOf(c, 'visit')[0].id).not.toBe('first24');
  });
  it('Locals’ picks are real answer ids paired with a bookable product; events never repeat an item', () => {
    for (const p of BUILT.picks) { expect(p.answerId).toMatch(/^[0-9a-f-]{36}$/); expect(okProduct(BUILT.products[p.product]), p.product).toBe(true); }
    const items = Object.values(BUILT.events.pair).map((e) => e.product);
    expect(new Set(items).size).toBe(items.length);
  });
  it('which set opens first', () => {
    expect(defaultMode({ isTraveller: true, signedIn: true, th: true })).toBe('visit');
    expect(defaultMode({ isTraveller: false, signedIn: true, th: false })).toBe('life');
    expect(defaultMode({ isTraveller: false, signedIn: false, th: true })).toBe('life');
    expect(defaultMode({ isTraveller: false, signedIn: false, th: false })).toBe('visit');
  });
});

describe('Treasure: TAGTHAi lead (founder 5 Dec 08:02 IST)', async () => {
  const { BUILT, walletOf } = await import('./treasureData');
  it('the TAGTHAi Bangkok Pass is the card right after First 24 hours, with a partner tag and 3-day / 24-hour choices', () => {
    const w = walletOf(BUILT, 'visit');
    expect(w[0].id).toBe('first24'); expect(w[1].id).toBe('pass-tagthai'); expect(w[1].tag).toBe('TAGTHAi');
    expect(w[1].opts?.items.map((x) => x.p.id)).toEqual(['pass-tagthai', 'pass-tagthai-premium']);
    for (const x of w[1].opts!.items) expect(x.p.url).toMatch(/^https:\/\/www\.tagthai\.com\/pass\/[a-z-]+\?affid=kringbkk&/);
    expect(w[1].per?.en.replace(/\u00a0/g, ' ')).toBe(`≈ ฿${Math.round(w[1].price.thb! / 5)} a place`);
  });
  it('Pattaya ride offers the Pattaya Pass; Bangkok life has the friend-visiting pass', () => {
    expect(BUILT.products['transfer-bkk-pattaya'].opts?.items[0].p.id).toBe('pass-tagthai-pattaya');
    const life = walletOf(BUILT, 'life');
    expect(life.find((x) => x.id === 'pass-tagthai-friend')?.tag).toBe('TAGTHAi');
  });
});
