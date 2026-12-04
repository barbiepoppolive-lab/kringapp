/**
 * 0138 traveller tag (19 Nov, founder): members can't pick "traveller" any more; a passport photo goes to the team, who approve
 * or refuse in admin Needs you. Guard rules, the migration's safety properties, member screens (one language), admin case card.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bcbpFirstName, checkBcbp, departOk, guardWho, isThaiAirport, julianToDate, nameMatches, parseBcbp, parseTdacQr, passportPathOk, REASON_KEY, REFUSE_REASONS, whoToSave, type TravellerState, type TravellerState2 } from './travellerLogic';
import { TC } from './travStrings';
import { V5_L, KX_L } from './v5Strings';
import { buildInbox, countryName, travellerPerson, travellerSuggestion, type Snapshot, type TravellerCase, type TravellerCheck } from '../venue/adminV2Logic';

vi.mock('./v5Live', async (orig) => ({
  ...(await orig<typeof import('./v5Live')>()),
  v5PassportJpeg: vi.fn(async () => new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' })),
  v5RequestTraveller: vi.fn(),
}));
import { submitTravellerProof, TravellerJoin, TravellerPage, TravellerRow } from './V5Traveller';

const read = (p: string) => readFileSync(path.join(__dirname, p), 'utf8');
const SQL = readFileSync(path.join(__dirname, '../../supabase/migrations/0138_kr8_traveller_passport.sql'), 'utf8');
const code = SQL.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
const thL = (en: string) => V5_L.th[en] || KX_L.th[en] || en;
const enL = (en: string) => en;
const pending: TravellerState = { who: 'local', request: { id: 'r1', status: 'pending', reason_code: null, reason_note: null, at: '2026-11-19T10:00:00Z', decided_at: null } };
const refused: TravellerState = { who: 'local', request: { id: 'r1', status: 'refused', reason_code: 'thai', reason_note: null, at: '2026-11-19T10:00:00Z', decided_at: '2026-11-19T11:00:00Z' } };
afterEach(cleanup);

describe('guard: who can become a traveller (mirror of kr8_traveller_guard_trg)', () => {
  it('a member asking for traveller stays local (new card and edit)', () => {
    expect(guardWho({ op: 'INSERT', newWho: 'traveller', signedIn: true })).toBe('local');
    expect(guardWho({ op: 'UPDATE', oldWho: 'local', newWho: 'traveller', signedIn: true })).toBe('local');
  });
  it('approved request, the admin decision, or no member signed in (seeding) may set traveller', () => {
    expect(guardWho({ op: 'UPDATE', oldWho: 'local', newWho: 'traveller', signedIn: true, approved: true })).toBe('traveller');
    expect(guardWho({ op: 'UPDATE', oldWho: 'local', newWho: 'traveller', signedIn: true, adminDecision: true })).toBe('traveller');
    expect(guardWho({ op: 'INSERT', newWho: 'traveller', signedIn: false })).toBe('traveller');
  });
  it('existing traveller rows (ghost / demo) are left alone; back to local is always fine', () => {
    expect(guardWho({ op: 'UPDATE', oldWho: 'traveller', newWho: 'traveller', signedIn: true })).toBe('traveller');
    expect(guardWho({ op: 'UPDATE', oldWho: 'traveller', newWho: 'local', signedIn: true })).toBe('local');
  });
  it('card forms only ever send what the card already is', () => {
    expect(whoToSave(null)).toBe('local');
    expect(whoToSave('local')).toBe('local');
    expect(whoToSave('traveller')).toBe('traveller');
    for (const f of ['V5KxCard.tsx', 'V5Sheets.tsx']) {
      const src = read(f);
      expect(src).not.toMatch(/setWho\('traveller'\)/);
      expect(src).not.toContain('v5WhoTraveller');
    }
  });
  it('passport file path: own folder, uuid, .jpg only', () => {
    const uid = '11111111-1111-1111-1111-111111111111';
    expect(passportPathOk(uid, `${uid}/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg`)).toBe(true);
    expect(passportPathOk(uid, `22222222-2222-2222-2222-222222222222/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg`)).toBe(false);
    expect(passportPathOk(uid, `${uid}/../x.jpg`)).toBe(false);
  });
});

describe('migration 0138: additive, guarded, private, no passport numbers', () => {
  it('has an UNDO block and drops nothing outside it', () => {
    expect(SQL.slice(0, 4000)).toMatch(/-- UNDO/);
    expect(code).not.toMatch(/\bdrop (table|column|function)\b/i);
    expect(code).not.toMatch(/alter table public\.kr8_members/i);
  });
  it('the trigger is BEFORE INSERT OR UPDATE OF who and keeps who instead of raising', () => {
    expect(code).toMatch(/create trigger kr8_traveller_guard before insert or update of who on public\.kr8_members/);
    expect(code).toMatch(/new\.who := case when tg_op = 'UPDATE' then coalesce\(old\.who, 'local'\) else 'local' end/);
    // #68: kr8_save_card upserts, so the INSERT step keeps an existing traveller; the flag only counts for an admin
    expect(code).toMatch(/tg_op = 'INSERT' and exists \(select 1 from public\.kr8_members m where m\.user_id = new\.user_id and m\.who = 'traveller'\)/);
    expect(code).toMatch(/kr8\.traveller_set', true\), ''\) = '1' and public\.kr8_is_admin\(\)/);
  });
  it('admin functions check kr8_is_admin(); the decision sets the session flag and resets it', () => {
    for (const fn of ['kr8_admin_traveller_requests', 'kr8_admin_traveller_decide', 'kr8_admin_passport_files_due', 'kr8_admin_mark_passports_deleted']) {
      const body = code.slice(code.indexOf(`function public.${fn}(`));
      expect(body.slice(0, 900), fn).toContain("if not public.kr8_is_admin() then raise exception 'KR8_ADMIN_ONLY'");
    }
    expect(code).toContain("set_config('kr8.traveller_set', '1', true)");
    expect(code).toContain("set_config('kr8.traveller_set', '', true)");
  });
  it('private bucket, member upload into own folder only, admin-only read; photo deleted at the decision, 30 days at most', () => {
    expect(code).toMatch(/values \('kr8-passport', 'kr8-passport', false/);
    expect(code).toMatch(/kr8_passport_upload on storage\.objects for insert to authenticated\s+with check \(bucket_id = 'kr8-passport' and \(storage\.foldername\(name\)\)\[1\] = auth\.uid\(\)::text and public\.kr8_has_card\(\)\)/);
    expect(code).toMatch(/kr8_passport_admin_read on storage\.objects for select to authenticated\s+using \(bucket_id = 'kr8-passport' and public\.kr8_is_admin\(\)\)/);
    const decide = code.slice(code.indexOf('function public.kr8_admin_traveller_decide('), code.indexOf('-- ───────────── 6.'));
    expect(decide).toMatch(/insert into public\.kr8_storage_trash \(bucket, name, user_id\) values \('kr8-passport', r\.passport_path/);
    expect(decide).toContain('passport_path = null');
    expect(decide).toContain('kr8_passport_cleanup_kick()');
    expect(code).toMatch(/created_at < now\(\) - interval '30 days'/);
    expect(code).toMatch(/cron\.schedule\('kr8_passport_cleanup'/);
  });
  it('stores the photo only: no passport number / nationality / birth date columns', () => {
    const table = code.slice(code.indexOf('create table if not exists public.kr8_traveller_requests'), code.indexOf(');', code.indexOf('create table if not exists public.kr8_traveller_requests')));
    expect(table).not.toMatch(/number|passport_no|nationality|birth|dob/i);
  });
  it('the app never logs passport details (no client events from the traveller screen)', () => {
    const src = read('V5Traveller.tsx');
    expect(src).not.toMatch(/v5LogClient|console\./);
    const live = read('v5Live.ts');
    const fn = live.slice(live.indexOf('export async function v5RequestTraveller'), live.indexOf('/** 0066: the face code'));
    expect(fn).not.toMatch(/v5LogClient|console\./);
    expect(fn).toContain('/storage/v1/object/kr8-passport/');
  });
});

describe('m296 member screens: boarding pass / TDAC, one language, every string in all six', () => {
  const T0 = new Date('2026-12-03T05:00:00Z');   // Bangkok noon, day 337
  const bp = (name: string, from: string, to: string, jd: number) => 'M1' + name.padEnd(20) + 'E' + 'ABC123 ' + from + to + 'TG ' + '0917 ' + String(jd).padStart(3, '0') + 'Y' + '012A' + '0025 ' + '1' + '00';
  it('every key in en, th, zh, hi, ja, ko; Thai polite, no never-words', () => {
    const keys = Object.keys(TC.en);
    for (const l of ['th', 'zh', 'hi', 'ja', 'ko']) for (const k of keys) expect((TC[l] as Record<string, string>)[k], `${l}: ${k}`).toBeTruthy();
    const BAD_EN = /\b(match|meet|guide|tour|dating|companion|girls)\b/i;
    for (const v of Object.values(TC.en)) expect(BAD_EN.test(v), v).toBe(false);
    for (const v of Object.values(TC.th)) for (const w of ['ไกด์', 'ทัวร์', 'เดท', 'หาคู่', 'หาเพื่อนเที่ยว', 'ค่ะ']) expect(v.includes(w), `${w} in ${v}`).toBe(false);
    expect(TC.th.pendP).not.toMatch(/ครับ|ค่ะ/);   // 5 Dec: neutral app voice (no ครับ / ค่ะ)
    expect(JSON.stringify(TC)).not.toMatch(/SMS|phone code|passport/i);
  });
  it('choose screen: two ways, the ×2 and the prize, and the quiet "stay a local" way out (Thai mode: Thai only)', () => {
    const { container } = render(<div className="v8-app-root"><TravellerPage L={thL} lang="th" state={null} onClose={() => {}} onSent={() => {}} /></div>);
    const txt = container.textContent || '';
    expect(txt).toContain('สแกนบอร์ดดิ้งพาส'); expect(txt).toContain('฿1,600'); expect(container.querySelector('#tcLocal')).toBeTruthy();
    expect(txt.replace(/TDAC|LINE|Google/g, '')).not.toMatch(/[A-Za-z]{3,}/);
    cleanup();
    const e = render(<TravellerPage L={enL} state={null} onClose={() => {}} onSent={() => {}} />);
    expect(e.container.querySelector('#tcBp')!.textContent).toContain('Scan your boarding pass');
    expect(e.container.querySelector('#tcTd')!.textContent).toContain('TDAC');
    expect(e.container.querySelector('#tcLocal')!.textContent).toBe('Not visiting? Stay a Bangkok local');
  });
  it('boarding pass: read on the phone → the server gets the barcode text → approved', async () => {
    const raw = bp('SMITH/JOHN MR', 'LHR', 'BKK', 336);
    const ok: TravellerState2 = { who: 'traveller', request: { id: 'r', status: 'approved', reason_code: null, reason_note: null, at: '', decided_at: '', kind: 'bcbp', expires_at: '2027-01-01T17:00:00Z' } };
    const sendBcbp = vi.fn(async () => ok); const onSent = vi.fn();
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:bp'); globalThis.URL.revokeObjectURL = vi.fn();
    const { container } = render(<TravellerPage L={enL} cardName="John" state={null} onClose={() => {}} onSent={onSent} hooks={{ read: async () => [raw], sendBcbp, today: T0 }} />);
    fireEvent.click(container.querySelector('#tcBp')!);
    expect(container.querySelector('#tcCam input')!.getAttribute('capture')).toBe('environment');
    await act(async () => { fireEvent.change(container.querySelector('#tcShot input')!, { target: { files: [new File([new Uint8Array([1])], 'b.png', { type: 'image/png' })] } }); });
    await waitFor(() => expect(sendBcbp).toHaveBeenCalledWith(raw));
    expect(onSent).toHaveBeenCalledWith(ok);
  });
  it('boarding pass to another country, an old flight, or another name: a clear line, nothing sent', async () => {
    for (const [raw, name, want] of [[bp('SMITH/JOHN', 'BKK', 'SIN', 336), 'John', 'isn’t for a flight to Thailand'], [bp('SMITH/JOHN', 'LHR', 'BKK', 290), 'John', 'more than 30 days'], [bp('SMITH/JOHN', 'LHR', 'BKK', 336), 'Ploy', 'name isn’t the same'], ['hello', 'John', 'couldn’t read']] as const) {
      const sendBcbp = vi.fn();
      const { container, unmount } = render(<TravellerPage L={enL} cardName={name} state={null} onClose={() => {}} onSent={() => {}} hooks={{ read: async () => [raw], sendBcbp, today: T0 }} />);
      fireEvent.click(container.querySelector('#tcBp')!);
      await act(async () => { fireEvent.change(container.querySelector('#tcShot input')!, { target: { files: [new File([new Uint8Array([1])], 'b.png')] } }); });
      await waitFor(() => expect(container.querySelector('#tcErr')!.textContent).toContain(want));
      expect(container.querySelector('#tcToTdac')).toBeTruthy();
      expect(sendBcbp).not.toHaveBeenCalled();
      unmount();
    }
  });
  it('TDAC: screenshot + departure date → sent for the team; pending says 24 h', async () => {
    const pend: TravellerState2 = { who: 'local', request: { id: 'r', status: 'pending', reason_code: null, reason_note: null, at: '', decided_at: null, kind: 'tdac', depart_on: '2026-12-20' } };
    const sendTdac = vi.fn(async () => pend); const onSent = vi.fn();
    const { container } = render(<TravellerPage L={enL} cardName="John" state={null} onClose={() => {}} onSent={onSent} hooks={{ read: async () => [], sendTdac, today: T0 }} />);
    fireEvent.click(container.querySelector('#tcTd')!);
    await act(async () => { fireEvent.change(container.querySelector('#tcTdFrame input')!, { target: { files: [new File([new Uint8Array([1])], 't.jpg', { type: 'image/jpeg' })] } }); });
    await waitFor(() => expect((container.querySelector('#tcSend') as HTMLButtonElement).disabled).toBe(false));
    await act(async () => { fireEvent.click(container.querySelector('#tcSend')!); });
    expect(container.querySelector('#tcErr')!.textContent).toContain('Pick the day you leave');
    fireEvent.change(container.querySelector('#tcDate input')!, { target: { value: '2026-12-20' } });
    await act(async () => { fireEvent.click(container.querySelector('#tcSend')!); });
    expect(sendTdac).toHaveBeenCalledTimes(1);
    expect((sendTdac.mock.calls[0] as unknown[])[1]).toBe('2026-12-20');
    expect(onSent).toHaveBeenCalledWith(pend);
    cleanup();
    const p = render(<TravellerPage L={enL} state={pend} onClose={() => {}} onSent={() => {}} />);
    expect(p.container.querySelector('#ktPending')!.textContent).toContain('We’ll check within 24 h');
  });
  it('approved shows ×2 until the end date; refused shows the reason in the member language', () => {
    const a = render(<TravellerPage L={enL} state={{ who: 'traveller', request: null, until: '2026-12-20' }} onClose={() => {}} onSent={() => {}} />);
    expect(a.container.querySelector('#ktApproved')!.textContent).toContain('count ×2 until');
    a.unmount();
    const r = render(<TravellerPage L={thL} lang="th" state={{ who: 'local', request: { id: 'r', status: 'refused', reason_code: 'not_thailand', reason_note: null, at: '', decided_at: '' } }} onClose={() => {}} onSent={() => {}} />);
    expect(r.container.querySelector('#ktRefused')!.textContent).toContain('ไม่ใช่เที่ยวบินมาไทย');
  });
  it('the row on the card edit screen shows the state', () => {
    const states: [TravellerState | null, string][] = [[null, 'Get the traveller tag'], [pending, 'within 24 h'], [refused, 'tap to see why'], [{ who: 'traveller', request: null }, 'Verified traveller']];
    for (const [st, t] of states) {
      const { container, unmount } = render(<TravellerRow L={enL} state={st} onOpen={() => {}} />);
      expect(container.querySelector('#kxTravRow')!.textContent).toContain(t);
      unmount();
    }
  });
  it('before an account: the pass is read, kept on the phone, and the visitor picks LINE / Google; "Not visiting?" offers the same', async () => {
    const raw = bp('SMITH/JOHN MR', 'LHR', 'BKK', 336);
    localStorage.clear();
    const onJoin = vi.fn();
    const { container } = render(<TravellerJoin lang="en" lineOn googleOn onClose={() => {}} onJoin={onJoin} hooks={{ read: async () => [raw], today: T0 }} />);
    fireEvent.click(container.querySelector('#tcBp')!);
    await act(async () => { fireEvent.change(container.querySelector('#tcShot input')!, { target: { files: [new File([new Uint8Array([1])], 'b.png')] } }); });
    await waitFor(() => expect(container.querySelector('#tcJoin')).toBeTruthy());
    expect(JSON.parse(localStorage.getItem('kr8_trav_proof') || '{}').kind).toBe('bcbp');
    fireEvent.click(container.querySelector('#tcLine')!);
    expect(onJoin).toHaveBeenCalledWith('line', true);
    const sendBcbp = vi.fn(async () => ({ who: 'traveller' as const, request: null }));
    expect(await submitTravellerProof({ bcbp: sendBcbp })).toEqual({ who: 'traveller', request: null });
    expect(localStorage.getItem('kr8_trav_proof')).toBeNull();
    cleanup();
    const l = render(<TravellerJoin lang="th" lineOn googleOn={false} onClose={() => {}} onJoin={onJoin} />);
    fireEvent.click(l.container.querySelector('#tcLocal')!);
    expect(l.container.querySelector('#tcLocalBody')!.textContent).toContain('สมัครเป็นคนกรุงเทพฯ');
    expect(l.container.querySelector('#tcLocalGoogle')).toBeNull();
    fireEvent.click(l.container.querySelector('#tcLocalLine')!);
    expect(onJoin).toHaveBeenLastCalledWith('line', false);
  });
});

describe('m296 pure checks: BCBP, dates, names, TDAC QR', () => {
  const T0 = new Date('2026-12-03T05:00:00Z');
  it('parses the mandatory items of one and two legs; never returns the booking reference', () => {
    const leg2 = 'XYZ789 ' + 'SINBKK' + 'SQ ' + '0708 ' + '336' + 'Y' + '014C' + '0011 ' + '1' + '00';
    const raw = 'M2' + 'MUELLER/ANNA MS'.padEnd(20) + 'E' + 'ABC123 ' + 'FRASIN' + 'LH ' + '0778 ' + '335' + 'Y' + '012A' + '0025 ' + '1' + '00' + leg2;
    const b = parseBcbp(raw)!;
    expect(b.surname).toBe('MUELLER'); expect(b.legs.map((l) => l.to)).toEqual(['SIN', 'BKK']); expect(b.legs[1].flight).toBe('708');
    expect(JSON.stringify(b)).not.toContain('ABC123');
    expect(parseBcbp('not a pass')).toBeNull();
    expect(checkBcbp(raw, 'Anna', T0)).toEqual({ ok: true, airport: 'BKK', date: '2026-12-02', flight: 'SQ 708' });
  });
  it('day-of-year → date inside [−30, +3] days only (year turn included)', () => {
    expect(julianToDate(336, T0)).toBe('2026-12-02');
    expect(julianToDate(339, T0)).toBe('2026-12-05');
    expect(julianToDate(341, T0)).toBeNull();
    expect(julianToDate(300, T0)).toBeNull();
    expect(julianToDate(360, new Date('2027-01-05T05:00:00Z'))).toBe('2026-12-26');
  });
  it('loose names: first name, a 3+ letter start, surname, initial + surname; titles and accents ignored', () => {
    expect(nameMatches('john', 'SMITH', 'JOHN MR')).toBe(true);
    expect(nameMatches('Chris', 'EVANS', 'CHRISTOPHER')).toBe(true);
    expect(nameMatches('Zoë', 'LEE', 'ZOE MS')).toBe(true);
    expect(nameMatches('J Smith', 'SMITH', 'JOHN')).toBe(true);
    expect(nameMatches('Ploy', 'SMITH', 'JOHN')).toBe(false);
    expect(nameMatches('Jo', 'SMITH', 'JOHN')).toBe(false);
    expect(bcbpFirstName('M1' + 'SMITH/JOHN MR'.padEnd(20) + 'E' + 'ABC123 LHRBKKTG 0917 336Y012A0025 100')).toBe('John');
  });
  it('TDAC QR only with clearly labelled fields; departure date tomorrow-or-later, at most 180 days', () => {
    expect(parseTdacQr('TDAC No: TH123 NAME: JOHN SMITH DEPARTURE DATE: 20/12/2026')).toEqual({ name: 'JOHN SMITH', depart: '2026-12-20' });
    expect(parseTdacQr('https://example.com')).toBeNull();
    expect(departOk('2026-12-20', T0)).toBe(true); expect(departOk('2026-12-01', T0)).toBe(false); expect(departOk('2027-09-01', T0)).toBe(false);
    expect(isThaiAirport('dmk')).toBe(true); expect(isThaiAirport('SIN')).toBe(false);
  });
});

// ───────── admin ─────────
const NOW = '2026-11-19T12:00:00Z';
const tcase = (o: Partial<TravellerCase> = {}): TravellerCase => ({ id: 'req1', user_id: 'u77', member_no: 77, first_name: 'Anna', who: 'local', verified: true,
  passport_path: 'u77/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg', status: 'pending', reason_code: null, reason_note: null, created_at: '2026-11-19T09:00:00Z', decided_at: null, file_deleted_at: null, ...o });
const snap = (): Snapshot => ({
  at: NOW, day_start: '2026-11-18T18:30:00Z', week_start: '2026-11-15T17:00:00Z', include_test: false,
  counts: { real: 1, real_today: 0, test: 0, team: 0, ghost: 0, admin: 0, nocard: 0 },
  people: [{ ...travellerPerson(tcase()), joined_at: '2026-11-10T09:00:00Z', area: 'Ari' }], claims: [], codes: [],
  board: { week_start: '2026-11-15T17:00:00Z', paid_ranks: 8, floor: 25, rows: [] }, pending: { reels: [], checks: [], reports: 0, places: 0 }, alerts: [],
  traveller: [tcase(), tcase({ id: 'req2', user_id: 'u88', member_no: 88, first_name: 'Ben' }), tcase({ id: 'req3', status: 'replaced' })],
});

describe('admin: Traveller check case cards (logic)', () => {
  it('one card per pending request, question in plain English, members missing from the snapshot still get a card', () => {
    const { items } = buildInbox(snap());
    const t = items.filter((i) => i.kind === 'traveller');
    expect(t.map((i) => i.key)).toEqual(['t:req1', 't:req2']);
    expect(t[0].question).toBe('Make Anna (#77) a traveller?');
    expect(t[0].what[0]).toMatch(/same name, same face, not a Thai passport/);
    expect(t[1].people[0].name).toBe('Ben');
    expect(t[1].traveller!.id).toBe('req2');
  });
  it('a request whose photo is already gone says so', () => {
    const s = snap(); s.traveller = [tcase({ passport_path: null })];
    expect(buildInbox(s).items[0].what[0]).toMatch(/deleted/);
  });
  it('refuse reasons cover the member-facing ones', () => {
    for (const k of Object.keys(REASON_KEY)) expect(REFUSE_REASONS.some((r) => r.code === k), k).toBe(true);
    expect(REFUSE_REASONS.some((r) => r.code === 'other')).toBe(true);
  });
});

const rpcCalls: { fn: string; args: Record<string, unknown> }[] = [];
let checksMock: unknown[] = [];   // 0187: kr8_admin_traveller_checks answer
let tdacMock: unknown[] | null = null;   // m296: kr8_admin_traveller_requests2 answer (null = before m296)
vi.mock('../venue/shared', async () => {
  const actual = await vi.importActual<typeof import('../venue/shared')>('../venue/shared');
  return {
    ...actual,
    v5Client: vi.fn(async () => ({ storage: { from: (b: string) => ({ createSignedUrl: async (p: string) => ({ data: { signedUrl: `https://signed.test/${b}/${p}` } }),
      createSignedUrls: async () => ({ data: [] }), remove: async () => ({ error: null }) }) } })),
    rpc: vi.fn(async (fn: string, args: Record<string, unknown> = {}) => {
      rpcCalls.push({ fn, args });
      if (fn === 'kr8_admin_v2_snapshot') { const s = snap(); delete s.traveller; return s; }
      if (fn === 'kr8_admin_traveller_requests2') return tdacMock;
      if (fn === 'kr8_admin_traveller_requests') return snap().traveller;
      if (fn === 'kr8_admin_v2_photos') return { u77: 'https://cdn.test/anna.jpg' };
      if (fn === 'kr8_admin_traveller_decide') return { ok: true };
      if (fn === 'kr8_admin_traveller_checks') return checksMock;
      return null;
    }),
  };
});
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));

describe('admin: Traveller check case card (DOM)', () => {
  beforeEach(() => { document.body.innerHTML = '<div id="app"></div>'; rpcCalls.length = 0; checksMock = []; tdacMock = null; history.replaceState(null, '', '#inbox'); });
  it('m296 TDAC: screenshot beside the card photo, departure date editable, Approve → decide2 with the date', async () => {
    tdacMock = [tcase({ id: 'td1', kind: 'tdac', depart_on: '2026-12-20', passport_path: 'u77/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.jpg' })];
    const v2 = await import('../venue/adminV2');
    await v2.loadSnapshot(true);
    v2.inboxView(); await wait(80);
    const card = document.querySelector<HTMLElement>('[data-item="t:td1"]')!;
    expect(card.textContent).toContain('TDAC check: make Anna (#77) a traveller until 2026-12-20?');
    expect(card.querySelector('.v2pp-tdac .v2pp-pass img')).toBeTruthy();
    expect(card.querySelector('.v2pp-tdac .v2pp-card')).toBeTruthy();
    (card.querySelector('#v2TravDate-td1') as HTMLInputElement).value = '2026-12-22';
    vi.useFakeTimers();
    try {
      (card.querySelector('#v2TravOk-td1') as HTMLButtonElement).click();
      expect(document.getElementById('v2Toast')!.textContent).toContain('until 2026-12-22');
      await vi.advanceTimersByTimeAsync(5200);
    } finally { vi.useRealTimers(); }
    expect(rpcCalls.find((c) => c.fn === 'kr8_admin_traveller_decide2')!.args).toEqual({ p_id: 'td1', p_approve: true, p_depart: '2026-12-22' });
  });
  it('passport photo big next to the card photo, name + member no, Approve → decide RPC', async () => {
    const v2 = await import('../venue/adminV2');
    await v2.loadSnapshot(true);
    v2.inboxView(); await wait(80);
    const card = document.querySelector<HTMLElement>('[data-item="t:req1"]')!;
    expect(card).toBeTruthy();
    expect(card.textContent).toContain('Traveller check');
    expect(card.textContent).toContain('Make Anna (#77) a traveller?');
    expect(card.textContent).toContain('Anna #77');
    const pass = card.querySelector<HTMLImageElement>('.v2pp-pass img')!;
    expect(pass.src).toBe('https://signed.test/kr8-passport/u77/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg');
    expect(pass.closest('a')!.getAttribute('target')).toBe('_blank');
    expect(card.querySelector<HTMLImageElement>('.v2pp-card img')!.src).toBe('https://cdn.test/anna.jpg');
    expect(card.querySelector('.v2pp-chk')!.textContent).toContain('NOT a Thai passport');
    vi.useFakeTimers();
    try {
      card.querySelector<HTMLButtonElement>('#v2TravOk-req1')!.click();
      expect(document.getElementById('v2Toast')!.textContent).toContain('is now a traveller');
      await vi.advanceTimersByTimeAsync(5200);
    } finally { vi.useRealTimers(); }
    expect(rpcCalls.find((c) => c.fn === 'kr8_admin_traveller_decide')!.args).toEqual({ p_id: 'req1', p_approve: true });
  });
  it('Refuse… needs a reason; "Other" needs a note; the reason goes to the decide RPC', async () => {
    const v2 = await import('../venue/adminV2');
    await v2.loadSnapshot(true);
    v2.inboxView(); await wait(80);
    const card = document.querySelector<HTMLElement>('[data-item="t:req2"]')!;
    const box = card.querySelector<HTMLElement>('#v2TravRefuse-req2')!;
    expect(box.hidden).toBe(true);
    card.querySelector<HTMLButtonElement>('#v2TravNo-req2')!.click();
    expect(box.hidden).toBe(false);
    const go = box.querySelector<HTMLButtonElement>('#v2TravRefuseGo-req2')!;
    expect(go.disabled).toBe(true);
    box.querySelector<HTMLElement>('[data-code="other"]')!.click();
    expect(go.disabled).toBe(true);
    const note = box.querySelector<HTMLInputElement>('#v2TravNote-req2')!;
    note.value = 'Please send the page with your photo.'; note.dispatchEvent(new Event('input'));
    expect(go.disabled).toBe(false);
    box.querySelector<HTMLElement>('[data-code="thai"]')!.click();
    vi.useFakeTimers();
    try { go.click(); await vi.advanceTimersByTimeAsync(5200); } finally { vi.useRealTimers(); }
    expect(rpcCalls.find((c) => c.fn === 'kr8_admin_traveller_decide')!.args).toEqual({ p_id: 'req2', p_approve: false, p_reason_code: 'thai', p_note: null });
  });
  it('0187 robot PASS: big APPROVE line + four ✓ lines; the founder still taps Approve', async () => {
    checksMock = [chk({ request_id: 'req1' })];
    const v2 = await import('../venue/adminV2');
    await v2.loadSnapshot(true);
    v2.inboxView(); await wait(80);
    const card = document.querySelector<HTMLElement>('[data-item="t:req1"]')!;
    expect(card.querySelector('#v2TravSug-req1')!.textContent).toBe('Suggested: APPROVE — passport from Germany, face match 97%, name matches “Anna”');
    expect(card.querySelectorAll('.v2pp-auto li.ok').length).toBe(4);
    expect(card.querySelector('#v2TravOk-req1')!.className).toBe('v2btn ok');
    expect(rpcCalls.some((c) => c.fn === 'kr8_admin_traveller_decide')).toBe(false);   // nothing decided by itself
  });
  it('0187 robot FAIL (not a passport): REFUSE line, Refuse is the solid button, the reason is picked already', async () => {
    checksMock = [chk({ request_id: 'req2', mrz_found: false, nationality: null, issuing: null, face_result: 'skipped', face_sim: null, name_result: 'unknown', suggestion: 'fail', fail_code: 'not_passport' })];
    const v2 = await import('../venue/adminV2');
    await v2.loadSnapshot(true);
    v2.inboxView(); await wait(80);
    const card = document.querySelector<HTMLElement>('[data-item="t:req2"]')!;
    expect(card.querySelector('#v2TravSug-req2')!.textContent).toBe('Suggested: REFUSE — not a passport page (no passport code found)');
    expect(card.querySelector('.v2pp-auto li.no')!.textContent).toContain('No passport code found');
    expect(card.querySelector('#v2TravNo-req2')!.className).toContain('solid');
    card.querySelector<HTMLButtonElement>('#v2TravNo-req2')!.click();
    const box = card.querySelector<HTMLElement>('#v2TravRefuse-req2')!;
    expect(box.querySelector('[data-code="not_passport"]')!.getAttribute('aria-checked')).toBe('true');
    const go = box.querySelector<HTMLButtonElement>('#v2TravRefuseGo-req2')!;
    expect(go.disabled).toBe(false);
    vi.useFakeTimers();
    try { go.click(); await vi.advanceTimersByTimeAsync(5200); } finally { vi.useRealTimers(); }
    expect(rpcCalls.find((c) => c.fn === 'kr8_admin_traveller_decide')!.args).toEqual({ p_id: 'req2', p_approve: false, p_reason_code: 'not_passport', p_note: null });
  });
});

const chk = (o: Partial<TravellerCheck> = {}): TravellerCheck => ({ request_id: 'req1', state: 'done', checked_at: '2026-11-21T10:00:00Z', mrz_found: true, mrz_valid: true,
  issuing: 'DEU', nationality: 'DEU', is_thai: false, face_ref: 'selfie', face_result: 'ok', face_sim: 97.2, name_result: 'match', suggestion: 'pass',
  fail_code: null, errors: [], attempts: 1, ...o });
describe('0187 travellerSuggestion (plain English)', () => {
  it('Thai passport → REFUSE with the thai reason', () => {
    const s = travellerSuggestion(chk({ issuing: 'THA', nationality: 'THA', is_thai: true, suggestion: 'fail', fail_code: 'thai' }), 'Mint')!;
    expect(s.line).toBe('Suggested: REFUSE — Thai passport'); expect(s.preselect).toBe('thai'); expect(s.tone).toBe('r');
  });
  it('different face → REFUSE with the percent', () => {
    const s = travellerSuggestion(chk({ face_result: 'different', face_sim: 12.4, suggestion: 'fail', fail_code: 'photo' }), 'Lena')!;
    expect(s.line).toBe('Suggested: REFUSE — different face (12% match)'); expect(s.preselect).toBe('photo');
  });
  it('only the name differs → CHECK BY EYE, nothing pre-picked', () => {
    const s = travellerSuggestion(chk({ nationality: 'NOR', issuing: 'NOR', name_result: 'differs', suggestion: 'check' }), 'Lena')!;
    expect(s.line).toBe('Suggested: CHECK BY EYE — name differs from “Lena”'); expect(s.preselect).toBeNull(); expect(s.tone).toBe('a');
    expect(s.items[1].text).toBe('Not Thai: passport from Norway (NOR)');
  });
  it('Thai-script card name + no face to compare', () => {
    const s = travellerSuggestion(chk({ name_result: 'thai_script', face_result: 'no_reference', face_ref: 'none', face_sim: null, suggestion: 'check' }), 'มิ้นท์')!;
    expect(s.line).toContain('Suggested: CHECK BY EYE — no face-check selfie or card photo to compare · card name “มิ้นท์” is in Thai letters');
  });
  it('still running / errored', () => {
    expect(travellerSuggestion(chk({ state: 'running', suggestion: null }), 'A')!.line).toContain('checking');
    expect(travellerSuggestion(chk({ state: 'error', suggestion: null }), 'A')!.line).toBe('Suggested: CHECK BY EYE — the automatic check could not run');
    expect(travellerSuggestion(null, 'A')).toBeNull();
  });
  it('country names', () => { expect(countryName('DEU')).toBe('Germany'); expect(countryName('USA')).toBe('United States'); expect(countryName('UTO')).toContain('specimen'); expect(countryName('ZZZ')).toBe('ZZZ'); });
});
