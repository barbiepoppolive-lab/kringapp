/**
 * Treasure 3D (5 Dec 2026, founder "Go for treasure 3d", "exact prices in a lucrative manner", "a For Thais version", "more effort").
 * Money-first: every bookable card goes to a partner link from the catalogue (Travelpayouts tp.media deep links, marker 794196, or the
 * older tpk.mx shortlinks; TAGTHAi affid=kringbkk); withSubId() adds the member's sub_id at tap time.
 *
 * DATA, swappable without a code change:
 *   - the catalogue (products: words EN/TH, exact baht price, partner's own figure, source page, date checked, links, rating, cancellation)
 *     = public/treasure/catalog.json fetched at run time, else the built-in copy src/v8/treasureCatalog.json (same file);
 *   - the layout (which product goes in which set, bundle, rail, pick or event; local photos) = treasureLayout.json.
 * A product that is missing, malformed, has no https partner link or no photo where one is needed is simply not shown.
 * Two sets, one switch at the top: 'visit' (traveller-tagged members, English visitors signed out): first 24 hours bundle + trip essentials;
 * 'life' (Thai / local members, Thai visitors signed out): long weekend away, with someone special, weekend in Bangkok.
 * No percentages, no crossed-out "was" prices, "≈" only on converted prices, "See price" when a price is not confirmed.
 */
import { tx } from './tx';
import type { Lt } from './tripKit';
import BUILT_IN from './treasureCatalog.json';
import LAYOUT_IN from './treasureLayout.json';

export type TreasureMode = 'visit' | 'life';
export const CHECKED: Lt = { en: 'checked 23 Dec', th: 'เช็กราคา 23 ธ.ค.' };
/** shown anywhere in See all: bookable with a partner link, or (no link yet) the plain page its price came from */
export const listable = (p: Product | undefined): p is Product => !!p && (!!p.info && !!p.title?.en || okProduct(p, false));

export interface Price { /** baht on the card; null = not confirmed → "See price" */ thb: number | null; /** converted → "≈" */ approx: boolean; /** partner's own figure */ orig: string; src: string; checked: string }
export interface Product {
  id: string; partner: string; category: string; photo: string; pos?: string;
  title: Lt; price: Price; /** what the price buys ("per car, up to 3 people") */ unit: Lt;
  /** short lines: what's included (a line may exist in one language only; empty lines are not shown) */ incl: Lt[];
  /** true badges only */ badges: Lt[]; /** a sourced comparison, shown small in the detail */ compare?: Lt;
  url: string; book: Lt; noCommission?: boolean;
  /** tangible line ("≈ ฿523 a place") */ per?: Lt; /** small partner tag on the card (TAGTHAi) */ tag?: string;
  /** "Non-refundable" etc., shown small in the detail */ fine?: Lt;
  /** the partner's own rating, as the catalogue holds it: "4.7", "15.9K" reviews, "300K+" booked; note = "worldwide" / "operator" */ proof?: { rating: string; count?: string; booked?: string; note?: Lt };
  /** the risk remover, only where the catalogue says so ("Free cancellation", "Instant confirmation") */ risk?: Lt;
  /** the catalogue's price is a from-price */ from?: boolean;
  /** no partner link yet (12Go, Megatix, Grab code): the plain page the catalogue price was read from; earns nothing */ info?: string;
  /** choices inside the detail sheet, each with its own price and Book (1-day / 3-day pass, Pattaya Pass on the Pattaya ride) */ opts?: { head: Lt; items: { label: Lt; p: Product }[] };
}
export interface LocalPick { answerId: string; postId: string; name: Lt; quote: Lt; translated: boolean; product: string; photo?: string }
export interface Bundle { id: string; photo: string; pos?: string; title: Lt; unit: Lt; badges: Lt[]; items: string[]; note?: string }
export interface KPick { id: string; need: Lt }
export interface Moment { id: string; title: Lt; ids: string[] }
export interface Catalog {
  version: string; checked: string;
  /** Kring's picks: one product per need, in screen order */ kpicks: KPick[]; /** the same for Bangkok life */ kpicksLife: KPick[]; wide: string[]; wideLife: string[]; /** dead partner links */ dead: string[];
  /** See all: every product once, grouped by moment */ moments: Moment[];
  products: Record<string, Product>;
  sets: Record<TreasureMode, { head: Lt; wallet: string[]; bundle?: Bundle }>;
  special: { head: Lt; ids: string[] };
  picks: LocalPick[];
  events: { pair: Record<string, { lead: Lt; product: string }>; skip: string[] };
}
/** a wallet card: a product, or a bundle of products shown with its all-in total */
export type WalletItem = Product & { items?: Product[] };

/* ---------- the catalogue file (schema v1: products[] with title_en/title_th, price_thb, price_approx, …) ---------- */
interface RawProduct {
  id: string; partner?: string; category?: string; audience?: string;
  title_en?: string; title_th?: string; pitch_en?: string; pitch_th?: string;
  price_thb?: number | null; price_approx?: boolean; price_original?: string; price_note_en?: string; price_note_th?: string;
  includes?: string[]; includes_th?: string[] | null; cancellation?: string | null; rating?: string | null;
  /** the partner's own dated price changes (New Year week etc.): the last step that has started wins */ price_steps?: { from: string; thb: number; orig: string }[];
  checked_at?: string; source_url?: string; affiliate_url?: string | null; affiliate_short?: string | null;
  comparison?: { text_en?: string; text_th?: string; source_url?: string } | null; app_photo?: string | null;
}
interface RawCatalog { version?: number | string; generated_at?: string; products: RawProduct[] }
interface Layout {
  photos: Record<string, string>; pos: Record<string, string>; book: Record<string, Lt>; best?: string[];
  per?: Record<string, Lt>; tag?: string[]; units?: Record<string, Lt>;
  alias?: Record<string, { of: string; title: Lt; unit?: Lt }>;
  options?: Record<string, { head: Lt; ids: string[]; labels: Record<string, Lt> }>;
  /** short card titles (the catalogue's full titles stay in the partner page) */ titles?: Record<string, Lt>;
  /** Thai 'what's included' lines matching the catalogue's first two English lines */ incl_th?: Record<string, string[]>;
  /** a real, sourced saving shown as a badge (only Muay Thai on 5 Dec: Klook vs the stadium box office) */ saving?: Record<string, Lt>;
  /** products whose sourced comparison is shown (only where it helps the traveller decide in our favour, honestly) */ compare?: string[];
  sets: Record<TreasureMode, { head: Lt; wallet: string[]; bundle?: Bundle; landing: string[] }>;
  kpicks?: { wide?: string[]; wideLife?: string[]; items: KPick[]; life?: KPick[]; dead?: { ids: string[] } }; moments?: Moment[];
  special: { head: Lt; ids: string[] }; picks: LocalPick[];
  events: { pair: Record<string, { lead: Lt; product: string }>; skip: string[] };
}
export const LAYOUT = LAYOUT_IN as unknown as Layout;

const PARTNER_HOST = /(^|\.)(tp\.media|tpk\.mx|tp\.st|tagthai\.com|line\.me)$/;
const isLt = (x: unknown): x is Lt => !!x && typeof (x as Lt).en === 'string' && typeof (x as Lt).th === 'string';
const str = (x: unknown): string => (typeof x === 'string' ? x.trim() : '');
/** only an https link to a known affiliate host (Travelpayouts, TAGTHAi) or LINE; anything else is not shown */
export function okLink(u: string): boolean { if (!u) return false; try { const x = new URL(u); return x.protocol === 'https:' && PARTNER_HOST.test(x.hostname); } catch { return false; } }
export function okProduct(p: Product | undefined, needPhoto = true): p is Product {
  return !!p && isLt(p.title) && !!p.title.en && !!p.title.th && isLt(p.unit) && okLink(p.url) && (!needPhoto || !!p.photo) && !!p.price && typeof p.price.approx === 'boolean'
    && (p.price.thb === null || (typeof p.price.thb === 'number' && p.price.thb > 0 && p.price.thb < 1e6));
}
const NO_PCT = (s: string) => !/\d\s?%/.test(s);   // no percentages anywhere on Treasure
/** the pitch repeats the price ("…, about ฿2,694"); the card already shows it big, so that tail is dropped */
const noPriceTail = (s: string) => s.replace(/[,，]?\s*(?:from about|about|from|เริ่มประมาณ|ประมาณ|คนละประมาณ|เริ่ม)\s*≈?\s*฿[\d,]+[^.]*\.?\s*$/i, '').trim();
/** "4.8 (3.5K reviews) · 30K+ booked" → "4.8 ★ · 30K+ booked"; a rating that covers other products ("all BKK transfers") is not used */
function ratingBadge(r: string | null | undefined): Lt | null {
  const m = str(r).match(/^(\d(?:\.\d)?) \(([\d.,]+K?) reviews\)(?: · ([\d.,]+K?\+?) booked)?$/);
  if (!m) return null;
  return m[3] ? { en: `${m[1]} ★ · ${m[3]} booked`, th: `${m[1]} ★ · จองแล้ว ${m[3]}` } : { en: `${m[1]} ★ · ${m[2]} reviews`, th: `${m[1]} ★ · รีวิว ${m[2]}` };
}
const kfmt = (s: string) => { const n = Number(s.replace(/,/g, '')); return /K$/.test(s) || !Number.isFinite(n) || n < 1000 ? s : `${Math.floor(n / 100) / 10}K`; };
/** the same catalogue line, kept apart for the closed card: rating, how many rated it, how many booked. Nothing is worked out or rounded up. */
export function proofOf(r: string | null | undefined): Product['proof'] {
  const m = str(r).match(/^(\d(?:\.\d{1,2})?) \(([^)]+)\)(?: · ([\d.,]+K?\+?) booked)?$/);
  if (!m) return undefined;
  if (m[2] === 'operator') return { rating: m[1], note: { en: 'operator rating', th: 'คะแนนผู้ให้บริการ' } };
  const c = m[2].match(/^([\d.,]+K?) reviews(, worldwide)?$/);   // "…, all BKK transfers" covers other products: not shown
  if (!c) return undefined;
  return { rating: m[1], count: kfmt(c[1]), booked: m[3], note: c[2] ? { en: 'worldwide', th: 'ทั่วโลก' } : undefined };
}
function riskOf(r: RawProduct): Lt | undefined {
  const c = str(r.cancellation);
  if (/^free cancellation/i.test(c)) return { en: 'Free cancellation', th: 'ยกเลิกฟรี' };
  if (/^full refund/i.test(c)) return { en: 'Full refund before use', th: 'คืนเงินเต็มก่อนใช้' };
  if (/^cancel or change up to 24 h/i.test(c)) return { en: 'Cancel up to 24 h before', th: 'ยกเลิกได้ก่อน 24 ชม.' };
  if (/instant confirmation/i.test(str(r.price_note_en))) return { en: 'Instant confirmation', th: 'ยืนยันทันที' };
  return undefined;
}
const INFO_HOST = /(^|\.)(12go\.asia|megatix\.in\.th|grab\.com)$/;
const infoLink = (u: string): string => { try { const x = new URL(u); return x.protocol === 'https:' && INFO_HOST.test(x.hostname) ? u : ''; } catch { return ''; } };
function toProduct(r: RawProduct, L: Layout): Product | null {
  if (!r || typeof r.id !== 'string') return null;
  const url = [str(r.affiliate_url), str(r.affiliate_short)].find(okLink) || '';
  const day = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);   // Bangkok date
  const step = (Array.isArray(r.price_steps) ? r.price_steps : []).filter((s) => s && s.from <= day && s.thb > 0).pop();
  const base = step ? step.thb : r.price_thb;
  const thb = typeof base === 'number' && base > 0 ? Math.round(base) : null;
  const cat = str(r.category);
  const badges: Lt[] = [];
  if (L.saving?.[r.id]) badges.push(L.saving[r.id]);
  const rb = ratingBadge(r.rating); if (rb) badges.push(rb);
  if (/^(free cancellation|full refund)/i.test(str(r.cancellation))) badges.push({ en: 'Free cancellation', th: 'ยกเลิกฟรี' });
  const inc = (r.includes || []).map(str).filter((x) => x && NO_PCT(x)).slice(0, 2);
  const incTh = (r.includes_th?.length ? r.includes_th : L.incl_th?.[r.id] || []).map(str).filter((x) => x && NO_PCT(x)).slice(0, 2);
  const pth = noPriceTail(str(r.pitch_th)); const pen = noPriceTail(str(r.pitch_en));
  const incl: Lt[] = inc.length ? inc.map((en, i) => ({ en, th: incTh[i] || '' })) : [{ en: pen, th: pth }];
  const cmp = (L.compare || []).includes(r.id) && r.comparison && str(r.comparison.text_en) && str(r.comparison.source_url) ? { en: str(r.comparison.text_en), th: str(r.comparison.text_th) } : undefined;
  return {
    id: r.id, partner: str(r.partner), category: cat, photo: L.photos[r.id] || (/^media\/trip\/[\w-]+\.webp$/.test(str(r.app_photo)) ? str(r.app_photo) : ''), pos: L.pos[r.id],
    title: L.titles?.[r.id] || { en: str(r.title_en), th: str(r.title_th) }, unit: L.units?.[r.id] || { en: str(r.price_note_en), th: str(r.price_note_th) },
    price: { thb, approx: thb != null && r.price_approx === true, orig: step ? str(step.orig) : str(r.price_original), src: str(r.source_url), checked: str(r.checked_at) },
    incl, badges, compare: cmp && NO_PCT(cmp.en) && NO_PCT(cmp.th) ? cmp : undefined,
    url, book: L.book[cat] || { en: 'Book', th: 'จอง' }, noCommission: /line\.me/.test(url),
    per: L.per?.[r.id], tag: (L.tag || []).includes(str(r.partner)) ? str(r.partner) : undefined,
    fine: /^non-refundable|^no cancellation/i.test(str(r.cancellation)) ? { en: 'Non-refundable', th: 'ไม่คืนเงิน' } : undefined,
    proof: proofOf(r.rating), risk: riskOf(r), from: /^from\b/i.test(str(r.price_original)), info: url ? undefined : infoLink(str(r.source_url)) || undefined,
  };
}
/** "Best price we found": the lowest confirmed price in a category that has at least two products in the catalogue */
function bestBadges(ps: Product[], cats: string[]) {   // only where like-for-like (eSIM vs eSIM, airport car vs airport car)
  const by: Record<string, Product[]> = {};
  for (const p of ps) if (p.price.thb != null && p.url && cats.includes(p.category)) (by[p.category] ||= []).push(p);
  for (const list of Object.values(by)) {
    if (list.length < 2) continue;
    const min = list.reduce((a, b) => (b.price.thb! < a.price.thb! ? b : a));
    if (list.filter((p) => p.price.thb === min.price.thb).length === 1) min.badges = [{ en: 'Best price we found', th: 'ถูกสุดที่เราเจอ' }, ...min.badges];
  }
}
export function isRawCatalog(x: unknown): x is RawCatalog {
  const c = x as RawCatalog;
  return !!c && typeof c === 'object' && Array.isArray(c.products) && c.products.length > 0 && c.products.every((p) => p && typeof p.id === 'string');
}
/** catalogue file + layout → what the tab shows */
export function buildCatalog(raw: RawCatalog, L: Layout = LAYOUT): Catalog {
  const products: Record<string, Product> = {};
  for (const r of raw.products) { const p = toProduct(r, L); if (p) products[p.id] = p; }
  bestBadges(Object.values(products), L.best || []);
  for (const [id, a] of Object.entries(L.alias || {})) {   // the same product shown with another angle (e.g. "Friend visiting?" in Bangkok life)
    const p = products[a.of]; if (p) products[id] = { ...p, id, title: a.title, unit: a.unit || p.unit, photo: L.photos[id] || p.photo, per: L.per?.[id] || p.per };
  }
  for (const [id, o] of Object.entries(L.options || {})) {
    const p = products[id]; if (!p) continue;
    const items = o.ids.map((x) => ({ label: o.labels[x] || products[x]?.title, p: products[x] })).filter((x) => okProduct(x.p, false) && x.label) as { label: Lt; p: Product }[];
    if (items.length) p.opts = { head: o.head, items };
  }
  for (const id of L.sets.visit.wallet) {   // "Book before you land" on the arrival essentials in the Visiting set
    const p = products[id]; if (p && L.sets.visit.landing.includes(p.category)) p.badges = [...p.badges, { en: 'Book before you land', th: 'จองก่อนบินถึง' }];
  }
  return {
    version: String(raw.version ?? ''), checked: str(raw.generated_at).slice(0, 10),
    products, sets: { visit: { head: L.sets.visit.head, wallet: L.sets.visit.wallet, bundle: L.sets.visit.bundle }, life: { head: L.sets.life.head, wallet: L.sets.life.wallet, bundle: L.sets.life.bundle } },
    special: L.special, picks: L.picks, events: L.events,
    kpicksLife: (L.kpicks?.life || []).filter((k) => !(L.kpicks?.dead?.ids || []).includes(k.id)),
    kpicks: (L.kpicks?.items || []).filter((k) => !(L.kpicks?.dead?.ids || []).includes(k.id)), wide: L.kpicks?.wide || [], wideLife: L.kpicks?.wideLife || [], dead: L.kpicks?.dead?.ids || [],
    moments: (L.moments || []).map((m) => ({ ...m, ids: [...m.ids].sort((a, b) => Number((L.kpicks?.dead?.ids || []).includes(a)) - Number((L.kpicks?.dead?.ids || []).includes(b))) })),
  };
}
/** a downloaded catalogue is used only when it builds into at least four showable wallet cards; otherwise the built-in one stays */
export function validCatalog(x: unknown): boolean {
  if (!isRawCatalog(x)) return false;
  const c = buildCatalog(x);
  return [...c.sets.visit.wallet, ...c.sets.life.wallet].filter((id) => okProduct(c.products[id])).length >= 4;
}
export const BUILT: Catalog = buildCatalog(BUILT_IN as unknown as RawCatalog);
let live: Catalog | null = null; let loading: Promise<Catalog> | null = null;
/** fetch public/treasure/catalog.json once per app load (built-in copy when offline or malformed) */
export function loadCatalog(url: string): Promise<Catalog> {
  if (live) return Promise.resolve(live);
  if (!loading) loading = fetch(url, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null))
    .then((j) => { live = validCatalog(j) ? buildCatalog(j as RawCatalog) : BUILT; return live; }).catch(() => { live = BUILT; return BUILT; });
  return loading;
}
/** the wallet for a set: the bundle first (only when every item is showable with a confirmed price), then the products */
export function walletOf(c: Catalog, m: TreasureMode): WalletItem[] {
  const set = c.sets[m]; const out: WalletItem[] = [];
  const b = set.bundle;
  if (b && b.items.length >= 2) {
    const items = b.items.map((id) => c.products[id]);
    if (items.every((p) => okProduct(p) && p.price.thb != null)) {
      const its = items as Product[];
      out.push({ id: b.id, partner: its.map((p) => p.partner).join(' + '), category: 'bundle', photo: b.photo, pos: b.pos, title: b.title, unit: b.unit, incl: [], badges: b.badges,
        url: its[0].url, book: { en: 'Book', th: 'จอง' },
        price: { thb: its.reduce((a, p) => a + (p.price.thb || 0), 0), approx: its.some((p) => p.price.approx), orig: its.map((p) => `${p.partner} ${p.price.orig}`).join(' + '), src: '', checked: c.checked },
        items: its });
    }
  }
  for (const id of set.wallet) { const p = c.products[id]; if (okProduct(p)) out.push(p); }
  return out;
}

/** "≈ ฿1,294" (converted) · "฿968" (partner's own baht) · "See price" (not confirmed) */
export function priceTxt(p: Price, th: boolean): string {
  if (p.thb == null) return th ? 'ดูราคา' : tx('See price');
  return `${p.approx ? '≈ ' : ''}฿${p.thb.toLocaleString('en-US')}`;
}
/** which set opens first: traveller-tagged → visit; any other signed-in member → life; signed out → by language */
export function defaultMode(o: { isTraveller: boolean; signedIn: boolean; th: boolean }): TreasureMode {
  if (o.isTraveller) return 'visit';
  if (o.signedIn) return 'life';
  return o.th ? 'life' : 'visit';
}
