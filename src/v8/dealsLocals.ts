/**
 * Deals tab, traveller tools (3 Dec 2026, test site first). Pure logic + seed data for:
 *  1 stay counter · 2 drinks clock · 3 MRT bank card · 4 air today · 5 this week in Bangkok · 6 price check · 7 scam radar · 8 arrival-day local.
 * Facts verified 3 Dec 2026. Sources:
 *  - 30-day visa-free stay from 15 Sep 2026: https://www.khaosodenglish.com/politics/2026/09/01/thailand-reduces-visa-free-stay-from-60-to-30-days/
 *  - one 30-day extension, ฿1,900, TM.7: https://visasnews.com/en/thailand-30-day-visa-free-stay-can-be-extended-by-another-30-days/
 *  - drinking hours 00:00–11:00 and 14:00–17:00, customers fined up to ฿10,000 (in force 8 Nov 2025): https://www.nationthailand.com/news/general/40058091
 *  - MRT Blue/Purple/Yellow/Pink take contactless Visa / Mastercard / UnionPay; stored-value cards off Blue and Purple from 1 Jun 2026: https://www.nationthailand.com/news/policy/40063062
 *    (BTS bank-card acceptance is NOT verified: never claim it.)
 *  - PM2.5 over the limit in Pathum Wan, 1 Dec 2026: https://www.nationthailand.com/news/general/40074128 ; Thai 24-h standard 37.5 µg/m³ (PCD).
 *  - Events: https://bkmagazine.com/things-to-do/the-big-list-of-christmas-events-in-bangkok-for-2026/ ;
 *    river countdown at ICONSIAM: https://www.nationthailand.com/thailand/bangkok/40073564
 * Who's going / price checks / scam reports need m295 (FILE ONLY, not applied). Until then the test site shows SAMPLE rows (clearly marked) and production shows none.
 */
import { tx } from './tx';
import type { Lt, TripDates } from './tripKit';

const DAY = 864e5;
/** Bangkok wall clock (UTC+7, no DST). */
export const bkk = (now = new Date()) => { const t = new Date(now.getTime() + 7 * 3600e3); return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate(), h: t.getUTCHours(), min: t.getUTCMinutes(), dow: t.getUTCDay() }; };
export const bkkDayNo = (now = new Date()) => { const b = bkk(now); return Math.floor(Date.UTC(b.y, b.m, b.d) / DAY); };
const dayNo = (iso: string) => Math.floor(Date.parse(iso + 'T00:00:00Z') / DAY);
export const isoOf = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);

/* ---------- 1. stay counter ---------- */
export const STAY_DAYS = 30;
export const NUDGE_FROM = 23;
export type Stay = { kind: 'none' } | { kind: 'before'; days: number } | { kind: 'in'; day: number; left: number; nudge: boolean } | { kind: 'past' };
export function stayInfo(d: TripDates | null, now = new Date()): Stay {
  if (!d) return { kind: 'none' };
  const t = bkkDayNo(now), a = dayNo(d.arrive), z = dayNo(d.depart);
  if (t < a) return { kind: 'before', days: a - t };
  if (t > z) return { kind: 'past' };
  const day = t - a + 1;
  return { kind: 'in', day, left: STAY_DAYS - day, nudge: day >= NUDGE_FROM };
}
/** Within the first 24 hours of the arrival date (Bangkok time): the arrival day itself plus the next morning up to the same hour. */
export function arrivalWindow(d: TripDates | null, now = new Date()): boolean {
  if (!d) return false;
  const start = Date.parse(d.arrive + 'T00:00:00+07:00');
  return now.getTime() >= start && now.getTime() < start + 36 * 3600e3;   // the whole arrival day + its first night (late flights land after midnight)
}

/* ---------- 2. drinks clock ---------- */
export type Drinks = { ok: true; until: '14:00' | '00:00' } | { ok: false; from: '11:00' | '17:00' };
export function drinksNow(now = new Date()): Drinks {
  const { h } = bkk(now);
  if (h >= 11 && h < 14) return { ok: true, until: '14:00' };
  if (h >= 17) return { ok: true, until: '00:00' };
  return { ok: false, from: h < 11 ? '11:00' : '17:00' };
}

/* ---------- 4. air ---------- */
export type AirBand = 'good' | 'moderate' | 'high' | 'veryhigh';
/** Thai PCD PM2.5 bands (µg/m³, 24-h standard 37.5). */
export const airBand = (pm: number): AirBand => (pm <= 25 ? 'good' : pm <= 37.5 ? 'moderate' : pm <= 75 ? 'high' : 'veryhigh');
export const airBad = (pm: number | null) => pm != null && pm > 37.5;
export interface Air { pm: number; src: 'air4thai' | 'model'; at: string }
/** Air4Thai (official stations) was tried from the browser on 3 Dec 2026: blocked (no CORS header, and its TLS certificate is for air4thai.net,
 *  so browsers refuse it). Until Kring proxies it server-side we use Open-Meteo's CAMS model for central Bangkok (CORS open), else the static
 *  "check before you go" card. 'air4thai' stays a valid source for the day a proxy exists. */
/** 4 Dec (app audit, minimal change shared with the Deals helper): the call was refused on every load (429 without CORS headers shows as a
 *  CORS error). One call per phone per hour: the last good reading is kept (localStorage, try/catch), and after a refusal the phone waits
 *  15 min before asking again, showing the last reading (if any) or the static card meanwhile. */
const AIR_KEY = 'kr8_air_cache';
export async function fetchAir(signal?: AbortSignal): Promise<Air | null> {
  let c: { t: number; a: Air | null; fail?: number } | null = null;
  try { c = JSON.parse(localStorage.getItem(AIR_KEY) || 'null'); } catch { c = null; }
  const now = Date.now(), keep = (v: { t: number; a: Air | null; fail?: number }) => { try { localStorage.setItem(AIR_KEY, JSON.stringify(v)); } catch { /* private */ } };
  if (c && c.a && now - c.t < 3 * 3600_000) return c.a;   // 15 Dec: same 3-hour rule as the weather (Open-Meteo refusals)
  if (c && c.fail && now - c.fail < 3 * 3600_000) return c.a && now - c.t < 6 * 3600_000 ? c.a : null;
  try {
    const r = await fetch('https://air-quality-api.open-meteo.com/v1/air-quality?latitude=13.7466&longitude=100.5393&current=pm2_5&timezone=Asia%2FBangkok', { signal });
    if (r.ok) {
      const j = await r.json() as { current?: { time?: string; pm2_5?: number } };
      const v = Number(j?.current?.pm2_5);
      if (Number.isFinite(v) && v >= 0) { const a: Air = { pm: Math.round(v), src: 'model', at: j.current?.time || '' }; keep({ t: now, a }); return a; }
    }
  } catch (e) { if ((e as { name?: string })?.name === 'AbortError') return null; /* offline / refused: static "check before you go" */ }
  keep({ t: c?.t || 0, a: c?.a || null, fail: now });
  return c?.a && now - c.t < 6 * 3600_000 ? c.a : null;
}

/* ---------- 5. this week in Bangkok ---------- */
export interface Ev { id: string; start: string; end: string; photo: string; title: Lt; where: Lt; when: Lt; src: string }
export const EVENTS: Ev[] = [
  { id: 'danish-bazaar', start: '2026-12-05', end: '2026-12-05', photo: 'media/trip/ev-gaysorn.webp',
    title: { en: 'Danish Christmas Bazaar', th: 'ตลาดคริสต์มาสเดนมาร์ก' }, where: { en: 'Gaysorn Urban Resort', th: 'เกษร เออร์เบิน รีสอร์ท' },
    when: { en: 'Sat 5 Dec', th: 'ส. 5 ธ.ค.' }, src: 'https://bkmagazine.com/things-to-do/the-big-list-of-christmas-events-in-bangkok-for-2026/' },
  { id: 'onebkk-market', start: '2026-12-01', end: '2026-12-25', photo: 'media/trip/ev-onebkk.webp',
    title: { en: 'Christmas market at One Bangkok', th: 'ตลาดคริสต์มาสที่ วัน แบงค็อก' }, where: { en: 'One Bangkok Park', th: 'สวนวัน แบงค็อก' },
    when: { en: 'Until 25 Dec', th: 'ถึง 25 ธ.ค.' }, src: 'https://bkmagazine.com/things-to-do/the-big-list-of-christmas-events-in-bangkok-for-2026/' },
  { id: 'xmas-festival', start: '2026-12-10', end: '2026-12-13', photo: 'media/trip/ev-tree.webp',
    title: { en: 'Christmas Festival Bangkok', th: 'เทศกาลคริสต์มาสกรุงเทพฯ' }, where: { en: 'BITEC BURI · 11:00–22:00', th: 'ไบเทค บุรี · 11:00–22:00' },
    when: { en: '10–13 Dec', th: '10–13 ธ.ค.' }, src: 'https://bkmagazine.com/things-to-do/the-big-list-of-christmas-events-in-bangkok-for-2026/' },
  { id: '12-pubs', start: '2026-12-12', end: '2026-12-12', photo: 'media/trip/bkk-neon.webp',
    title: { en: '12 Pubs of Christmas', th: '12 ผับคริสต์มาส' }, where: { en: 'By Christmas tuk-tuk · noon to midnight', th: 'นั่งตุ๊กตุ๊กคริสต์มาส · เที่ยงถึงเที่ยงคืน' },
    when: { en: 'Sat 12 Dec', th: 'ส. 12 ธ.ค.' }, src: 'https://bkmagazine.com/things-to-do/the-big-list-of-christmas-events-in-bangkok-for-2026/' },
  { id: 'river-countdown', start: '2026-12-31', end: '2026-12-31', photo: 'media/trip/ev-countdown.webp',
    title: { en: 'Countdown on the river', th: 'เคานต์ดาวน์ริมเจ้าพระยา' }, where: { en: 'ICONSIAM · Chao Phraya', th: 'ไอคอนสยาม · ริมเจ้าพระยา' },
    when: { en: 'Thu 31 Dec', th: 'พฤ. 31 ธ.ค.' }, src: 'https://www.nationthailand.com/thailand/bangkok/40073564' },
];
/** Events not yet over (Bangkok date), soonest first; an event already on counts as "now". */
export function eventsAhead(now = new Date()): (Ev & { on: boolean })[] {
  const t = bkkDayNo(now);
  // a long-running event already on (a month-long market) sorts after anything starting in the next 7 days
  const key = (e: Ev) => (dayNo(e.start) <= t && dayNo(e.end) - dayNo(e.start) > 7 ? t + 7 : Math.max(dayNo(e.start), t));
  return EVENTS.filter((e) => dayNo(e.end) >= t).map((e) => ({ ...e, on: dayNo(e.start) <= t })).sort((a, b) => key(a) - key(b) || dayNo(a.end) - dayNo(b.end));
}
export interface Going { event_id: string; n: number; names: string[]; me?: boolean }
/** SAMPLE who's-going rows for the test site only (no real member names). */
export const SAMPLE_GOING: Going[] = [
  { event_id: 'danish-bazaar', n: 3, names: ['A', 'P', 'M'] }, { event_id: 'onebkk-market', n: 7, names: ['N', 'J', 'T'] },
  { event_id: 'xmas-festival', n: 4, names: ['K', 'B', 'S'] }, { event_id: '12-pubs', n: 6, names: ['D', 'L', 'R'] }, { event_id: 'river-countdown', n: 12, names: ['F', 'W', 'C'] },
];

/* ---------- 6. is this price fair? ---------- */
export type QuoteKind = 'taxi' | 'tuktuk' | 'tailor' | 'other';
export const QUOTE_KINDS: { id: QuoteKind; t: Lt }[] = [
  { id: 'taxi', t: { en: 'Taxi', th: 'แท็กซี่' } }, { id: 'tuktuk', t: { en: 'Tuk-tuk', th: 'ตุ๊กตุ๊ก' } },
  { id: 'tailor', t: { en: 'Tailor', th: 'ร้านตัดสูท' } }, { id: 'other', t: { en: 'Other', th: 'อื่น ๆ' } },
];
export interface PriceCheck { id: string; kind: QuoteKind; what: Lt; thb: number; fair: number; high: number; at: number }
/** Majority verdict once at least 2 locals answered. */
export const verdict = (c: Pick<PriceCheck, 'fair' | 'high'>): 'fair' | 'high' | 'wait' => (c.fair + c.high < 2 ? 'wait' : c.fair >= c.high ? 'fair' : 'high');
export const SAMPLE_CHECKS = (now = Date.now()): PriceCheck[] => [
  { id: 's1', kind: 'tuktuk', what: { en: 'Tuk-tuk, Khao San to Iconsiam', th: 'ตุ๊กตุ๊ก ข้าวสาร ไป ไอคอนสยาม' }, thb: 400, fair: 1, high: 5, at: now - 40 * 60e3 },
  { id: 's2', kind: 'tailor', what: { en: 'Two-piece suit, Sukhumvit tailor', th: 'สูท 2 ชิ้น ร้านตัดสูทสุขุมวิท' }, thb: 7500, fair: 4, high: 1, at: now - 3 * 3600e3 },
];

/* ---------- 7. scam radar ---------- */
export const SCAM_TTL_H = 48;
export interface ScamReport { id: string; what: Lt; where: Lt; at: number; confirms: number }
/** 1 → just reported, 0 → 48 h old (hidden). */
export const scamFade = (at: number, now = Date.now()) => Math.max(0, 1 - (now - at) / (SCAM_TTL_H * 3600e3));
export const liveScams = (rows: ScamReport[], now = Date.now()) => rows.filter((r) => scamFade(r.at, now) > 0).sort((a, b) => b.at - a.at);
export const SAMPLE_SCAMS = (now = Date.now()): ScamReport[] => [
  { id: 'k1', what: { en: '“The Grand Palace is closed today”, then a tuk-tuk offer', th: '“วันนี้พระบรมมหาราชวังปิด” แล้วชวนขึ้นตุ๊กตุ๊ก' }, where: { en: 'Near Tha Chang pier', th: 'ใกล้ท่าช้าง' }, at: now - 3 * 3600e3, confirms: 6 },
  { id: 'k2', what: { en: 'Long-tail boat “ticket desk” asking ฿1,500 a person', th: 'โต๊ะขาย “ตั๋วเรือหางยาว” เรียกคนละ ฿1,500' }, where: { en: 'Sathorn pier walkway', th: 'ทางเดินท่าสาทร' }, at: now - 20 * 3600e3, confirms: 4 },
  { id: 'k3', what: { en: '฿20 tuk-tuk ride that stops at a gem shop', th: 'ตุ๊กตุ๊ก ฿20 ที่แวะร้านพลอย' }, where: { en: 'Democracy Monument', th: 'อนุสาวรีย์ประชาธิปไตย' }, at: now - 38 * 3600e3, confirms: 3 },
];
export const agoTxt = (at: number, th: boolean, now = Date.now()) => {
  const m = Math.max(1, Math.round((now - at) / 60e3));
  if (m < 60) return th ? `${m} นาทีที่แล้ว` : tx("{0} min ago", m);
  const h = Math.round(m / 60); return th ? `${h} ชม. ที่แล้ว` : tx("{0} h ago", h);
};

/* ---------- 8. arrival-day local ---------- */
export const ARRIVAL_QS: Lt[] = [
  { en: 'Which exit for the Airport Rail Link?', th: 'ไปแอร์พอร์ต เรล ลิงก์ ออกทางไหน' },
  { en: 'Is ฿500 fair for a taxi to Sukhumvit?', th: 'แท็กซี่ไปสุขุมวิท ฿500 แฟร์ไหม' },
  { en: 'Where can I get cash without the ฿250 fee?', th: 'กดเงินที่ไหนไม่โดนค่าธรรมเนียม ฿250' },
];
/** Online verified locals for the sheet. SAMPLE on the test site (initials only). Production: the People tab lists who is online. */
export const SAMPLE_ONLINE = ['N', 'P', 'K', 'J', 'M'];
