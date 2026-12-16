/**
 * 0138 (19 Nov, founder): the traveller tag needs a passport check by the Kring team. Pure helpers, no DOM, so vitest checks them.
 * The server is the real guard (kr8_traveller_guard_trg); guardWho mirrors its rules so the tests document them in one place.
 */

export type TravellerReason = 'unclear' | 'not_passport' | 'thai' | 'name' | 'photo' | 'other';
export interface TravellerRequest {
  id: string; status: 'pending' | 'approved' | 'refused' | 'expired';
  reason_code: TravellerReason | null; reason_note: string | null; at: string; decided_at: string | null;
}
export interface TravellerState { who: 'local' | 'traveller'; request: TravellerRequest | null }
export type TravellerView = 'none' | 'pending' | 'approved' | 'refused';

/** What the card / edit screen shows. A card that is already a traveller (approved, or an old demo row) is "approved". */
export function travellerView(s: TravellerState | null | undefined, cardWho?: string | null): TravellerView {
  if (s?.who === 'traveller' || cardWho === 'traveller') return 'approved';
  const st = s?.request?.status;
  return st === 'pending' ? 'pending' : st === 'refused' ? 'refused' : 'none';
}

/** 'other' in a language that isn't English: the team's note is English, so the member sees this line in their language instead
 *  (one language at a time on member screens). */
export const OTHER_KEY = 'Our team needs a different photo of your passport photo page.';
/** The member-facing reason for a refusal (English key, translated by L()). 'other' shows the team's short note as written
 *  only in English mode (english = true); in every other language a standard line in that language. */
export const REASON_KEY: Record<Exclude<TravellerReason, 'other'>, string> = {
  unclear: 'The photo isn’t clear. Take it again in good light, with no glare.',
  not_passport: 'This isn’t a passport photo page.',
  thai: 'Thai passports can’t get the traveller tag. Thai members are Bangkok locals on Kring.',
  name: 'The name isn’t the same as on your card.',
  photo: 'The passport photo doesn’t look like your card photo.',
};
export function reasonText(L: (en: string) => string, r: Pick<TravellerRequest, 'reason_code' | 'reason_note'> | null | undefined, english = true): string {
  if (!r?.reason_code) return '';
  if (r.reason_code === 'other') return (english && (r.reason_note || '').trim()) || L(OTHER_KEY);
  return L(REASON_KEY[r.reason_code]);
}

/** Admin: the refuse choices, in the order the founder sees them (English only). */
export const REFUSE_REASONS: { code: TravellerReason; label: string }[] = [
  { code: 'unclear', label: 'Photo not clear' },
  { code: 'not_passport', label: 'Not a passport photo page' },
  { code: 'thai', label: 'Thai passport' },
  { code: 'name', label: 'Name does not match the card' },
  { code: 'photo', label: 'Face does not match the card photo' },
  { code: 'other', label: 'Other (write a short note)' },
];

/** The card save never asks for 'traveller' by itself any more: it sends what the card already is (the server keeps it anyway). */
export function whoToSave(cardWho: string | null | undefined): 'local' | 'traveller' {
  return cardWho === 'traveller' ? 'traveller' : 'local';
}

/** Mirror of the server guard (0138 kr8_traveller_guard_trg): the value kr8_members.who really ends up with. */
export function guardWho(x: {
  op: 'INSERT' | 'UPDATE'; oldWho?: string | null; newWho: string;
  /** kr8_admin_traveller_decide set the session flag */ adminDecision?: boolean;
  /** a member is signed in (auth.uid() not null) */ signedIn: boolean;
  /** the member has an approved traveller request */ approved?: boolean;
}): string {
  if (x.newWho !== 'traveller') return x.newWho;
  if (x.op === 'UPDATE' && x.oldWho === 'traveller') return 'traveller';
  if (x.adminDecision) return 'traveller';
  if (!x.signedIn) return 'traveller';
  if (x.approved) return 'traveller';
  return x.op === 'UPDATE' ? (x.oldWho || 'local') : 'local';
}

/** Storage path rule (same as the server check): <own user id>/<uuid>.jpg */
export function passportPathOk(uid: string, path: string): boolean {
  return new RegExp(`^${uid.replace(/[^0-9a-f-]/gi, '')}/[0-9a-f-]{36}\\.jpg$`).test(path);
}

// ───────────── m296 (3 Dec, founder): free, automatic traveller check — boarding pass barcode or TDAC screenshot ─────────────
// The passport photo is no longer offered. Pure helpers (no DOM); the server repeats every check (kr8_traveller_bcbp / _tdac).

export type TravellerKind = 'passport' | 'bcbp' | 'tdac';
/** Extra reasons for m296 (boarding pass / TDAC). The server sends the same codes. */
export type TravellerReason2 = TravellerReason | 'not_thailand' | 'old_flight' | 'not_tdac' | 'departed' | 'used' | 'unreadable';
export interface TravellerRequest2 extends Omit<TravellerRequest, 'reason_code'> {
  reason_code: TravellerReason2 | null; kind?: TravellerKind; depart_on?: string | null; expires_at?: string | null; trip_airport?: string | null; trip_date?: string | null;
}
export interface TravellerState2 { who: 'local' | 'traveller'; request: TravellerRequest2 | null; until?: string | null }

/** Thai airports (IATA) a boarding pass may land at. */
export const THAI_AIRPORTS = ['BKK', 'DMK', 'HKT', 'CNX', 'CEI', 'USM', 'KBV', 'HDY', 'UTP', 'UTH', 'UBP', 'KKC', 'NST', 'URT', 'TST', 'TDX', 'PHS', 'NNT', 'ROI', 'SNO', 'NAW', 'CJM', 'HHQ', 'LPT', 'KOP', 'LOE', 'MAQ', 'PRH', 'BFV', 'PYX'] as const;
export const isThaiAirport = (c: string) => (THAI_AIRPORTS as readonly string[]).includes(String(c || '').toUpperCase());

/** One leg of an IATA BCBP (Resolution 792) barcode. Only what the check needs; the booking reference is never returned. */
export interface BcbpLeg { from: string; to: string; carrier: string; flight: string; julian: number }
export interface Bcbp { surname: string; given: string; legs: BcbpLeg[] }
/** Parses the mandatory items of an IATA BCBP string ("M1SMITH/JOHN MR …"). Null when it is not a boarding pass. */
export function parseBcbp(raw: string): Bcbp | null {
  const s = String(raw || '').replace(/\r?\n/g, '');
  if (s.length < 60 || s[0] !== 'M' || !/^[1-4]$/.test(s[1])) return null;
  const n = Number(s[1]);
  const name = s.slice(2, 22).trim();
  const slash = name.indexOf('/');
  const surname = (slash >= 0 ? name.slice(0, slash) : name).trim();
  const given = (slash >= 0 ? name.slice(slash + 1) : '').trim();
  const legs: BcbpLeg[] = [];
  let at = 23;   // leg 1: PNR starts at index 23 (position 24)
  for (let i = 0; i < n; i++) {
    const m = s.slice(at, at + 35);   // PNR 7, from 3, to 3, carrier 3, flight 5, date 3, class 1, seat 4, seq 5, status 1
    if (m.length < 35) return legs.length ? { surname, given, legs } : null;
    const from = m.slice(7, 10), to = m.slice(10, 13), carrier = m.slice(13, 16).trim(), flight = m.slice(16, 21).trim(), jd = Number(m.slice(21, 24));
    if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to) || !(jd >= 1 && jd <= 366)) return legs.length ? { surname, given, legs } : null;
    legs.push({ from, to, carrier, flight: flight.replace(/^0+(?=\d)/, ''), julian: jd });
    const size = parseInt(s.slice(at + 35, at + 37), 16);
    if (!Number.isFinite(size)) break;
    at = at + 37 + size;
  }
  return legs.length ? { surname, given, legs } : null;
}
/** The calendar date (YYYY-MM-DD, Bangkok) of a BCBP day-of-year that falls in the window [today − back days, today + ahead days]. */
export function julianToDate(julian: number, today: Date = new Date(), back = 30, ahead = 3): string | null {
  const bkk = new Date(today.getTime() + 7 * 3600_000);
  const y0 = bkk.getUTCFullYear();
  const t0 = Date.UTC(y0, bkk.getUTCMonth(), bkk.getUTCDate());
  for (const y of [y0, y0 - 1, y0 + 1]) {
    const d = Date.UTC(y, 0, 1) + (julian - 1) * 86_400_000;
    if (new Date(d).getUTCFullYear() !== y) continue;
    const diff = Math.round((d - t0) / 86_400_000);
    if (diff >= -back && diff <= ahead) return new Date(d).toISOString().slice(0, 10);
  }
  return null;
}
const fold = (x: string) => String(x || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z ]/g, ' ').replace(/\s+/g, ' ').trim();
const TITLES = /\b(MR|MRS|MS|MISS|MSTR|DR|PROF|CHD|INF)$/;
/** Loose name check (case / space / accent-insensitive): the card's first name is the passenger's first given name, a 3+ letter
 *  start of it (Chris / Christopher), the surname, or "<initial> <surname>". The card only keeps a first name. */
export function nameMatches(cardName: string, surname: string, given: string): boolean {
  const c = fold(cardName); const sn = fold(surname).replace(/ /g, ''); let g = fold(given);
  while (TITLES.test(g)) g = g.replace(TITLES, '').trim();
  if (!c || (!g && !sn)) return false;
  const cTok = c.split(' '); const gTok = g ? g.split(' ') : [];
  const c1 = cTok[0]; const g1 = gTok[0] || '';
  if (g1 && (c1 === g1 || (c1.length >= 3 && g1.startsWith(c1)) || (g1.length >= 3 && c1.startsWith(g1)))) return true;
  if (sn && cTok.join('') === sn) return true;
  if (sn && g1 && cTok.length >= 2 && cTok[cTok.length - 1] === sn && cTok[0][0] === g1[0]) return true;
  return false;
}
export type BcbpVerdict = { ok: true; airport: string; date: string; flight: string } | { ok: false; why: 'unreadable' | 'not_thailand' | 'old_flight' | 'name' };
/** What the browser can say before anything is sent (the server decides again). cardName empty = name not checked yet. */
export function checkBcbp(raw: string, cardName: string, today: Date = new Date()): BcbpVerdict {
  const b = parseBcbp(raw);
  if (!b) return { ok: false, why: 'unreadable' };
  const legs = b.legs.filter((l) => isThaiAirport(l.to));
  if (!legs.length) return { ok: false, why: 'not_thailand' };
  const hit = legs.map((l) => ({ l, d: julianToDate(l.julian, today) })).find((x) => x.d);
  if (!hit || !hit.d) return { ok: false, why: 'old_flight' };
  if (cardName && !nameMatches(cardName, b.surname, b.given)) return { ok: false, why: 'name' };
  return { ok: true, airport: hit.l.to, date: hit.d, flight: `${hit.l.carrier} ${hit.l.flight}`.trim() };
}
/** First given name from a boarding pass ("JOHN MR" → "John"), to pre-fill a new card. */
export function bcbpFirstName(raw: string): string {
  const b = parseBcbp(raw); if (!b) return '';
  let g = fold(b.given); while (TITLES.test(g)) g = g.replace(TITLES, '').trim();
  const t = g.split(' ')[0] || '';
  return t ? t[0] + t.slice(1).toLowerCase() : '';
}
/** TDAC screenshot QR: when it carries a name and a departure date (YYYY-MM-DD or DD/MM/YYYY), they are read; otherwise null
 *  and the screenshot goes to the team. The format is not public, so this only accepts clearly labelled fields. */
export function parseTdacQr(text: string): { name: string; depart: string } | null {
  const t = String(text || '');
  if (!/TDAC|ARRIVAL\s*CARD|tdac\.immigration\.go\.th/i.test(t)) return null;
  const name = (t.match(/(?:NAME|FULL\s*NAME)\s*[:=]\s*([A-Za-z ,.'/-]{2,60}?)(?=\s+(?:DEPART|DATE|TDAC|NATIONALITY|PASSPORT|ARRIV|FLIGHT|GENDER|BIRTH)|\s*[\n;|]|\s*$)/i) || [])[1]?.trim() || '';
  const dm = t.match(/(?:DEPART(?:URE)?(?:\s*DATE)?|DATE\s*OF\s*DEPARTURE)\s*[:=]\s*(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})/i);
  if (!name || !dm) return null;
  const d = dm[1].includes('/') ? `${dm[1].slice(6, 10)}-${dm[1].slice(3, 5)}-${dm[1].slice(0, 2)}` : dm[1];
  return { name, depart: d };
}
/** A TDAC departure date the member may give: tomorrow-or-later Bangkok date and at most 180 days away. */
export function departOk(d: string, today: Date = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const bkk = new Date(today.getTime() + 7 * 3600_000); const t0 = Date.UTC(bkk.getUTCFullYear(), bkk.getUTCMonth(), bkk.getUTCDate());
  const x = Date.parse(d + 'T00:00:00Z'); if (!Number.isFinite(x)) return false;
  const days = Math.round((x - t0) / 86_400_000);
  return days >= 0 && days <= 180;
}
/** m296: what the member sees on the tag. Approved → until a date (TDAC departure, or 30 days after the boarding-pass flight). */
export function travellerView2(s: TravellerState2 | null | undefined, cardWho?: string | null): TravellerView {
  return travellerView(s as TravellerState | null | undefined, cardWho);
}
