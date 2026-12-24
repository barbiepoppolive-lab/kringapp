/**
 * patch13 (15 Dec 2026): the signed-in live test of kring-web@202612150705 (AUDIT_15DEC/42). One block per fault.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

vi.mock('./v5Live', () => ({ v5VoteTwins: vi.fn(), v5MyAura: vi.fn(async () => null) }));
vi.mock('./v5Kx', () => ({ kxRules: vi.fn(), kxSetGender: vi.fn() }));

import { YearRecapLine } from './yearRecap';
import { d2PosOf } from './soiApi';
import { mergeOwnReason, ownReasonPeek, ownReasonSave, type VoteReasons } from './v5Tasks';
import { loadSamePickers, TotNext9 } from './totNext9';
import { VoteTwinsRow } from './VoteTwins';
import { screen } from '@testing-library/react';
import { v5VoteTwins } from './v5Live';
import { kxRules } from './v5Kx';

const src = (f: string) => readFileSync(join(__dirname, f), 'utf8');
afterEach(cleanup);

describe('fault 1: My Kring 2026 on the Me layout members see (MeV2)', () => {
  it('the row look draws a slim e9 row that opens the card', async () => {
    const y = { year: 2026, reels: 3, rings: 40, friends: 1 };
    render(<YearRecapLine row lang="en" name="Mint" now={new Date('2026-12-15T08:00:00Z')} onShare={() => undefined} load={async () => y} />);
    await waitFor(() => expect(document.getElementById('meYear')).toBeTruthy());
    const b = document.getElementById('meYear') as HTMLElement;
    expect(b.className).toContain('e9-row');
    expect(b.textContent).toContain('My Kring 2026');
    expect(b.textContent).toContain('Save or share your year');
    b.click();
    await waitFor(() => expect(document.getElementById('yearCard')).toBeTruthy());
  });
  it('Thai row is Thai only', async () => {
    render(<YearRecapLine row lang="th" name="" now={new Date('2026-12-20T08:00:00Z')} onShare={() => undefined} load={async () => ({ year: 2026, reels: 1, rings: 0, friends: 0 })} />);
    await waitFor(() => expect(document.getElementById('meYear')).toBeTruthy());
    expect(document.getElementById('meYear')!.textContent).not.toMatch(/[A-Za-z]{3,}/);
  });
  it('KringAppV8 hands it to MeV2 (recapSlot), not only to the old MeView', () => {
    const s = src('KringAppV8.tsx');
    const i = s.indexOf('<MeV2 lang={lang} L={L}');
    const j = s.indexOf('<MeView', i);
    const meV2 = s.slice(i, j);
    expect(meV2).toMatch(/recapSlot=\{\(<>[\s\S]*<YearRecapLine row /);
  });
});

describe('fault 2: Daily set sheet has a visible Later', () => {
  it('a text button under the pink Next, EN "Later" / TH "ไว้ทีหลัง", that only closes', () => {
    const s = src('waves/TasksA.tsx');
    expect(s).toMatch(/className="ta-later" id="taLater" onClick=\{props\.onClose\}>\{L === 'th' \? 'ไว้ทีหลัง' : (?:tx\('Later'\)|'Later')\}/);   // 22 Dec: other languages read it through tx()
    expect(s.indexOf('id="taLater"')).toBeGreaterThan(s.indexOf('id="taNext"'));
    expect(src('waves/tasksA.css')).toMatch(/\.ta-later \{[^}]*min-height: 44px/);
  });
});

describe('fault 3: slow phone keeps today\'s rules (Soi tab, best-post line)', () => {
  it('rules switch: nothing saved = today\'s rule; an answer after the time-out still applies', async () => {
    vi.resetModules();
    localStorage.clear();
    const R = await import('./revamp7');
    R.rv7DefaultForTest(true);
    let answer: (v: Record<string, number>) => void = () => undefined;
    vi.mocked(kxRules).mockImplementation(() => new Promise((ok) => { answer = ok; }));
    const first = await R.loadRv7(5);
    expect(first).toBe(true);   // time-out → today's default, not the old screens
    answer({ revamp_7dec: 0 });   // the late server answer still wins
    await new Promise((r) => setTimeout(r, 0));
    expect(R.rv7On()).toBe(false);
    R.rv7DefaultForTest(false);
  });
  it('daily rules v2: unknown phone = on; a late answer applies', async () => {
    vi.resetModules();
    localStorage.clear();
    const D = await import('./d2Switch');
    D.d2DefaultForTest(true);
    let answer: (v: Record<string, number>) => void = () => undefined;
    vi.mocked(kxRules).mockImplementation(() => new Promise((ok) => { answer = ok; }));
    expect(await D.loadD2(5)).toBe(true);
    answer({ daily_rules_v2: 1, daily2_close_hour: 20 });
    await new Promise((r) => setTimeout(r, 0));
    expect(D.d2On()).toBe(true);
    D.d2DefaultForTest(false);
  });
  it('the old "Best answers win +5 at 8pm" line hides under revamp 7 or daily rules v2, reactively (hooks, not a one-off read)', () => {
    const s = src('V5Ret10.tsx');
    const f = s.slice(s.indexOf('export function AskAwardLine'), s.indexOf('export function AskAwardLine') + 900);
    expect(f).toMatch(/const rv7 = useRv7\(\); const d2 = useD2\(\);/);
    expect(f).toMatch(/\|\| rv7 \|\| d2\) return null/);
  });
});

describe('fault 4: one place for today\'s rank', () => {
  it('the seat (seats 1-5 need a full friend icon) beats the raw race order', () => {
    expect(d2PosOf({ seat: 6, rank: 1, rings: 1 })).toBe(6);
    expect(d2PosOf({ seat: null, rank: 20, rings: 3 })).toBe(20);
    expect(d2PosOf({ seat: 2, rank: 2, rings: 0 })).toBeNull();
    expect(d2PosOf(null)).toBeNull();
  });
  it('Rewards, the Daily set header and Me read the same source', () => {
    expect(src('V5KxRewards.tsx')).toMatch(/myRaceToday\(\)\.then\(\(r\) => \{ if \(!off\) setRace\(\{ rank: r\.rank/);
    expect(src('waves/TasksA.tsx')).toMatch(/A\.myRaceToday\(\)/);
    expect(src('MeV2.tsx')).toMatch(/const dPos = d2PosOf\(race\?\.me\)/);
  });
});

describe('fault 5: "Picked the same as you" shows only real same-side pickers', () => {
  it('parrots and photo-less rows are dropped; nobody real = no row', async () => {
    vi.mocked(v5VoteTwins).mockResolvedValueOnce({ ok: true, voted: true, twins: [
      { k: 't1', gender: 'male', area: null, who: 'local', interests: [], online: true, chat: false, thumb: 'blur1.jpg' },
      { k: 't2', gender: 'female', area: null, who: 'local', interests: [], online: false, chat: false, thumb: null },
      { k: 'parrot:kaew', gender: 'female', area: 'Ari', who: 'local', interests: [], online: false, chat: false, thumb: 'kaew_blur.png' },
    ] } as never);
    expect(await loadSamePickers()).toEqual([{ photo: 'blur1.jpg', online: true }]);
    vi.mocked(v5VoteTwins).mockResolvedValueOnce({ ok: true, voted: false } as never);
    expect(await loadSamePickers()).toEqual([]);
  });
  it('after the vote: exactly the real pickers (1 face for 1 picker); none = nothing shown', async () => {
    const tease = vi.fn(async () => [1, 2, 3, 4, 5].map((i) => ({ photo: `g${i}.jpg`, online: false })));
    const { container, unmount } = render(<TotNext9 lang="en" voted loadTease={tease} loadSame={async () => [{ photo: 'm953.jpg', online: false }]} />);
    await waitFor(() => expect(container.querySelector('#totNext9')).toBeTruthy());
    expect(container.querySelectorAll('.tn9 img').length).toBe(1);
    expect(container.textContent).toContain('Picked the same as you');
    expect(tease).not.toHaveBeenCalled();
    unmount();
    const r = render(<TotNext9 lang="en" voted loadSame={async () => []} />);
    await new Promise((x) => setTimeout(x, 0));
    expect(r.container.querySelector('#totNext9')).toBeNull();
  });
});

describe('fault 6: her own reason is always on her own photo', () => {
  const base: VoteReasons = { day: '2026-12-15', voted: true, my_pick: 'a',
    presets: { a: [{ k: 'a1', th: 'ได้ฝึกภาษาด้วย', en: 'I get to practise English' }] }, reasons: [] };
  it('server row missing (QA account before m433): the just-posted chip or words are drawn as hers', () => {
    const r = mergeOwnReason(base, { day: '2026-12-15', key: 'a1', text: null })!;
    expect(r.reasons[0]).toMatchObject({ mine: true, pick: 'a', en: 'I get to practise English', own_words: false });
    const w = mergeOwnReason(base, { day: '2026-12-15', key: null, text: 'อยากช่วยให้เขาไปถึงจริงๆ ค่ะ' })!;
    expect(w.reasons[0]).toMatchObject({ mine: true, own_words: true, th: 'อยากช่วยให้เขาไปถึงจริงๆ ค่ะ' });
  });
  it('a real member\'s server row (mine) is never doubled; another side\'s chip is ignored', () => {
    const real = { ...base, reasons: [{ id: 'x', pick: 'a', key: 'a1', th: 't', en: 'e', own_words: false, ups: 0, mine: true, upvoted: false, name: null, photo: 'me.jpg' }] } as VoteReasons;
    expect(mergeOwnReason(real, { day: '2026-12-15', key: null, text: 'hi' })).toBe(real);
    expect(mergeOwnReason(base, { day: '2026-12-15', key: 'b1', text: null })).toBe(base);
  });
  it('kept on the phone for that day only (survives a reload)', () => {
    localStorage.clear();
    ownReasonSave({ day: '2026-12-15', key: 'a1', text: null });
    expect(ownReasonPeek('2026-12-15')).toEqual({ day: '2026-12-15', key: 'a1', text: null });
    expect(ownReasonPeek('2026-12-16')).toBeNull();
  });
  it('m433 keeps the viewer\'s own row only; UNDO restores the live filter', () => {
    const m = readFileSync(join(__dirname, '../../supabase/migrations/m433_own_reason_visible.sql'), 'utf8');
    const u = readFileSync(join(__dirname, '../../supabase/migrations/m433_own_reason_visible_UNDO.sql'), 'utf8');
    expect(m).toContain('and (r.member_id = uid or not public.kr8_is_test_member(r.member_id))');
    expect(u).toContain('       and not public.kr8_is_test_member(r.member_id)\n');
    expect(u).not.toContain('r.member_id = uid or');
  });
});

describe('patch13 b (founder 15 Dec): twin order, blurred label, daily header', () => {
  it('real same-side twins first, Kaew and Mango always last; the real card label is blurred before the reveal, parrots are not', async () => {
    localStorage.clear();
    vi.mocked(v5VoteTwins).mockResolvedValue({ ok: true, voted: true, day: '2026-12-15', pick: 'a', choice_en: 'Walk them there', choice_th: 'พาไปส่ง', need_gender: false, can_chat: true, total: 1,
      twins: [{ k: 'tok-1', gender: 'male', area: 'Ari', who: 'local', interests: [], online: false, chat: false, thumb: 'b.jpg' }] } as never);
    render(<VoteTwinsRow lang="en" L={(s) => s} area={(a) => a} onHi={() => {}} toast={() => {}} parrots={{ uid: 'u1', onParrot: () => {} }} />);
    await screen.findByText('Guess who picked Walk them there too');
    const ks = Array.from(document.querySelectorAll('.tw-row .tw-card')).map((c) => c.getAttribute('data-twin'));
    expect(ks[0]).toBe('tok-1');
    expect(ks.slice(1).every((k) => /^parrot:/.test(k || ''))).toBe(true);
    expect(ks.length).toBe(3);
    const real = document.querySelector('.tw-card[data-twin="tok-1"] .tw-info b') as HTMLElement;
    expect(real.className).toContain('tw-hid');
    expect(real.getAttribute('aria-hidden')).toBe('true');
    expect(document.querySelector('.tw-card[data-twin^="parrot:"] .tw-hid')).toBeNull();
    expect(src('twins.css')).toMatch(/\.tw-info b\.tw-hid \{ filter: blur\(6px\)/);
  });
  it('no real twins: the parrots still show (last = only)', async () => {
    localStorage.clear();
    vi.mocked(v5VoteTwins).mockResolvedValue({ ok: true, voted: true, day: '2026-12-15', pick: 'a', choice_en: 'Walk them there', need_gender: false, can_chat: true, total: 0, twins: [] } as never);
    render(<VoteTwinsRow lang="en" L={(s) => s} area={(a) => a} onHi={() => {}} toast={() => {}} parrots={{ uid: 'u2', onParrot: () => {} }} />);
    await screen.findByText('Guess who picked Walk them there too');
    const ks = Array.from(document.querySelectorAll('.tw-row .tw-card')).map((c) => c.getAttribute('data-twin'));
    expect(ks.length).toBeGreaterThan(0);
    expect(ks.every((k) => /^parrot:/.test(k || ''))).toBe(true);
  });
  it('Daily set header under daily rules: no "this week" count, today + seat only', () => {
    expect(src('waves/TasksA.tsx')).toMatch(/const sumLine = d2 \? todayPart : /);
  });
});

describe('patch13 c (founder 15 Dec 14:11): Rising 50 is gone, only daily rewards', () => {
  it('switch off; no help entry, no board tab', async () => {
    const { RISING50_ON } = await import('./risingName');
    expect(RISING50_ON).toBe(false);
    const { HELP_FAQS } = await import('./helpFaq');
    expect(HELP_FAQS.find((f) => f.id === 'rising50')).toBeUndefined();
    expect(src('V5KxRanking.tsx')).toMatch(/export const RISING_TAB = RISING50_ON;/);
  });
  it('no Rising 50 card on Rewards / Connectors, no w50 task row, no How-to-win block (all behind the switch)', () => {
    expect(src('rewards9.tsx')).toMatch(/if \(!RISING50_ON \|\| !\(w50\.amount > 0\)\) return null;/);
    expect(src('rewards9.tsx')).toMatch(/const w50 = RISING50_ON \? w50raw : \{ \.\.\.w50raw, slots: 0, amount: 0 \}/);
    const c = src('V5Conn.tsx');
    expect(c).toMatch(/const w50 = RISING50_ON && w50raw\.amount > 0/);
    expect(c).toMatch(/\{RISING50_ON && d\.w50\.amount > 0 \?/);
    expect(c).toMatch(/\{RISING50_ON && \(d\?\.w50\.amount \?\? 50\) > 0 \?/);
    expect(src('V5Ret10.tsx')).toMatch(/\.\.\.\(RISING50_ON \? \[\{ k: 'w50'/);
    expect((src('V7Board.tsx').match(/\{RISING50_ON \? <div className="bv7-sb"><h4>\{t\('hwH4'/g) || []).length).toBe(2);
  });
  it('old Rising 50 prizes keep their label in My prizes / History', async () => {
    expect(src('V5KxRewards.tsx')).toMatch(/if \(p\.kind === 'weekly50'\) return/);
  });
});
