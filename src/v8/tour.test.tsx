import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
vi.mock('./v5Kx', () => ({ kxRules: vi.fn(async () => ({ prize_1: 1500, prize_2: 500, prize_3: 0 })) }));
vi.mock('./hostLanding', () => ({ loadMeetFaces: vi.fn(async () => [{ photo: 'a.jpg' }, { photo: 'b.jpg' }, { photo: 'c.jpg' }]) }));
import {
  tourVariant, tourPlan, tourSeen, markTourSeen, tourKey, softAskDue, noteSoftAsk, softAskCount, tourLog, tourPrize, tourFirstName, resetTourMemory, bkkDay,
} from './tourLogic';
import { TourLayer, TourVoted, tourTx, useTourFlow } from './Tour';
import type { TotPublic } from './tot2';

const base = { signedIn: false, hasSession: false, ref: '', inviterOk: false, variant: 'c' as const, seen: false };

describe('tour: once-only rules', () => {
  beforeEach(() => { localStorage.clear(); resetTourMemory(); });
  it('key per ref, "cold" without one', () => {
    expect(tourKey('K00114')).toBe('ref:k00114'); expect(tourKey(null)).toBe('cold'); expect(tourKey('')).toBe('cold');
  });
  it('seen is per ref', () => {
    expect(tourSeen('ref:k1')).toBe(false); markTourSeen('ref:k1');
    expect(tourSeen('ref:k1')).toBe(true); expect(tourSeen('ref:k2')).toBe(false); expect(tourSeen('cold')).toBe(false);
  });
  it('a member never sees it, a seen visit never repeats', () => {
    expect(tourPlan({ ...base, signedIn: true })).toBeNull();
    expect(tourPlan({ ...base, hasSession: true })).toBeNull();
    expect(tourPlan({ ...base, seen: true })).toBeNull();
    expect(tourPlan({ ...base, blocked: true })).toBeNull();
    expect(tourPlan(base)).toBe('cold');
  });
  it('soft ask: at most 3 a Bangkok day, resets next day', () => {
    const t0 = Date.parse('2026-12-08T03:00:00Z');
    for (let i = 0; i < 3; i++) { expect(softAskDue(t0)).toBe(true); noteSoftAsk(t0); }
    expect(softAskCount(t0)).toBe(3); expect(softAskDue(t0)).toBe(false);
    expect(softAskDue(t0 + 24 * 3600_000)).toBe(true);
    // 17:30 UTC is already the next day in Bangkok
    expect(bkkDay(Date.parse('2026-12-08T17:30:00Z'))).toBe('2026-12-09');
  });
  it('storage that throws never breaks it', () => {
    const g = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('private'); });
    const s = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('private'); });
    expect(tourSeen('cold')).toBe(false); expect(() => markTourSeen('cold')).not.toThrow();
    expect(softAskDue()).toBe(true); expect(() => noteSoftAsk()).not.toThrow();
    const v = tourVariant(true, () => 0.1); expect(v).toBe('a'); expect(tourVariant(true, () => 0.9)).toBe('a');   // same variant for the whole page life
    g.mockRestore(); s.mockRestore();
  });
});

describe('tour: A/B split', () => {
  beforeEach(() => { localStorage.clear(); resetTourMemory(); });
  it('cold visitors are never split', () => { expect(tourVariant(false, () => 0.9)).toBe('c'); expect(localStorage.getItem('kr8_tour_v')).toBeNull(); });
  it('invite visitors: below .5 = A, else B, stored on the device', () => {
    expect(tourVariant(true, () => 0.49)).toBe('a'); expect(localStorage.getItem('kr8_tour_v')).toBe('a');
    expect(tourVariant(true, () => 0.99)).toBe('a');   // sticks
    localStorage.clear(); resetTourMemory();
    expect(tourVariant(true, () => 0.5)).toBe('b'); expect(tourVariant(true, () => 0.0)).toBe('b');
  });
  it('about half and half over many devices', () => {
    let a = 0; const N = 2000;
    for (let i = 0; i < N; i++) { localStorage.clear(); if (tourVariant(true, () => (i + 0.5) / N) === 'a') a++; }
    expect(a).toBe(N / 2);
  });
  it('variant B gets no tour; A gets it', () => {
    expect(tourPlan({ ...base, variant: 'b', ref: 'k1', inviterOk: true })).toBeNull();
    expect(tourPlan({ ...base, variant: 'a', ref: 'k1', inviterOk: true })).toBe('invite');
  });
});

describe('tour: ref resolution falls back to the cold version', () => {
  it('unresolved inviter → cold; resolved → invite; no ref → cold', () => {
    expect(tourPlan({ ...base, variant: 'a', ref: 'pich', inviterOk: false })).toBe('cold');
    expect(tourPlan({ ...base, variant: 'a', ref: 'k00114', inviterOk: true })).toBe('invite');
    expect(tourPlan({ ...base, variant: 'c', ref: '', inviterOk: false })).toBe('cold');
  });
  it('first name: first word, no emoji', () => { expect(tourFirstName('Fah Sweet💗 Cafe')).toBe('Fah'); expect(tourFirstName('')).toBe(''); });
});

describe('tour: events and prize numbers', () => {
  it('detail carries variant + ref (+ step), kind is "tour"', () => {
    const log = vi.fn();
    tourLog(log, 'tour_step_2', { v: 'a', ref: 'k00114', n: 2 });
    expect(log).toHaveBeenCalledWith('tour', 'tour_step_2', 'v=a;ref=k00114;n=2');
    tourLog(log, 'tour_land_view', { v: 'c', ref: null });
    expect(log).toHaveBeenLastCalledWith('tour', 'tour_land_view', 'v=c;ref=-');
    tourLog(log, 'join_click', { v: 'b', ref: 'K1;drop table', extra: 's=sheet' });
    expect(log.mock.calls[2][2]).toBe('v=b;ref=K1droptable;s=sheet');
  });
  it('every event code fits the server rule', () => {
    for (const c of ['tour_land_view', 'tour_take_look', 'tour_skip', 'tour_step_1', 'tour_step_2', 'tour_step_3', 'tour_vote', 'soft_ask_view', 'join_click', 'later_click']) expect(c).toMatch(/^[a-z0-9_]{2,20}$/);
  });
  it('prize numbers come from the rules, defaults when none', () => {
    expect(tourPrize(null)).toMatchObject({ total: 3000, top: 1200, totalTx: '฿3,000', topTx: '฿1,200' });
    expect(tourPrize({ prize_1: 1500, prize_2: 500, prize_3: 0, prize_4: 0 })).toMatchObject({ total: 2000, top: 1500 });
  });
  it('copy: one language at a time, Thai has no banned words', () => {
    const th = JSON.stringify([tourTx('th').by('ฟ้า'), tourTx('th').line, tourTx('th').s1, tourTx('th').s2('฿1,200'), tourTx('th').askH('฿3,000')]);
    expect(th).not.toMatch(/ลุ้น|date|match|girl/i);
    expect(tourTx('th').look).toBe('ดูเลย'); expect(tourTx('xx').look).toBe('Take a look');
    expect(tourTx('en').s2('฿1,200')).toContain('฿1,200');
  });
});

const d: TotPublic = { day: 'd', q_en: 'Q?', q_th: 'ค?', a_en: 'A', a_th: 'เอ', b_en: 'B', b_th: 'บี', a_img: null, b_img: null, n: 5, a_blur: [], b_blur: [], a_line: 'major', b_line: 'minor',
  a_tw: [{ face: true, i: 'M', area: 'Ari', blur: '', name: 'Mint', photo: 'm.jpg' }], b_tw: [] };

function Probe(p: { args?: Partial<Parameters<typeof useTourFlow>[0]>; code?: string | null; inv?: { name: string; photo: string | null } | null; onFlow: (f: ReturnType<typeof useTourFlow>) => void; lang?: string }) {
  const f = useTourFlow({ live: true, ready: true, signedIn: false, hasSession: false, log: p.args?.log || vi.fn(), totPub: d, onGoAsk: p.args?.onGoAsk || vi.fn(), onJoin: p.args?.onJoin || vi.fn(), onEnd: p.args?.onEnd || vi.fn(), ...p.args });
  p.onFlow(f);
  return <TourLayer lang={p.lang || 'en'} f={f} />;
}
describe('tour: the flow', () => {
  beforeEach(() => { localStorage.clear(); resetTourMemory(); });
  const mount = (o: { code?: string | null; inv?: { name: string; photo: string | null } | null; variant?: 'a' | 'b'; args?: Partial<Parameters<typeof useTourFlow>[0]>; lang?: string } = {}) => {
    if (o.variant) localStorage.setItem('kr8_tour_v', o.variant);
    let flow!: ReturnType<typeof useTourFlow>;
    const r = render(<Probe args={o.args} lang={o.lang} onFlow={(f) => { flow = f; }} />);
    const claim = () => { let ok = false; act(() => { ok = flow.claim(o.code ?? null, o.inv ?? null); }); return ok; };
    return { r, claim, f: () => flow };
  };
  it('invite A: landing shows the inviter, prize line, once; B gets nothing', () => {
    const m = mount({ code: 'k00114', inv: { name: 'Fah Sweet', photo: 'f.jpg' }, variant: 'a' });
    expect(m.claim()).toBe(true);
    expect(m.r.container.textContent).toContain('Fah invited you');
    expect(m.r.container.textContent).toContain('฿3,000');
    expect(m.r.container.querySelector('#tourLook')).toBeTruthy();
    // a second visit on the same link: no tour
    const m2 = mount({ code: 'k00114', inv: { name: 'Fah', photo: null }, variant: 'a' });
    expect(m2.claim()).toBe(false);
    const m3 = mount({ code: 'k777', inv: { name: 'Bo', photo: null }, variant: 'b' });
    expect(m3.claim()).toBe(false);
  });
  it('a claim made twice (effect runs twice) keeps its answer', () => {
    const m = mount({ code: 'k5', inv: { name: 'Bo', photo: null }, variant: 'a' });
    expect(m.claim()).toBe(true); expect(m.claim()).toBe(true);
  });
  it('unresolved inviter: cold landing, no "invited you"', () => {
    const m = mount({ code: 'pich', inv: null, variant: 'a' });
    expect(m.claim()).toBe(true);
    expect(m.r.container.textContent).not.toContain('invited you'); expect(m.r.container.textContent).toContain('฿3,000');
  });
  it('whole walk: look → vote → next → got it → ask → join; events carry variant + ref', async () => {
    const log = vi.fn(); const onJoin = vi.fn(); const onGoAsk = vi.fn(); const onEnd = vi.fn();
    const m = mount({ code: 'k00114', inv: { name: 'Fah', photo: null }, variant: 'a', args: { log, onJoin, onGoAsk, onEnd } });
    m.claim();
    fireEvent.click(m.r.container.querySelector('#tourLook')!);
    expect(onGoAsk).toHaveBeenCalled(); expect(m.f().phase).toBe('s1');
    act(() => m.f().vote('a'));
    act(() => m.f().next()); expect(m.f().phase).toBe('s2');
    act(() => m.f().next()); expect(m.f().phase).toBe('ask');
    expect(m.r.container.textContent).toContain('this week’s ฿3,000 race');
    fireEvent.click(m.r.container.querySelector('#tourJoin')!);
    expect(onJoin).toHaveBeenCalled(); expect(m.f().phase).toBeNull();
    const codes = log.mock.calls.map((c) => c[1]);
    expect(codes).toEqual(['tour_land_view', 'tour_take_look', 'tour_step_1', 'tour_vote', 'tour_step_2', 'tour_step_3', 'soft_ask_view', 'join_click']);
    for (const c of log.mock.calls) { expect(c[0]).toBe('tour'); expect(c[2]).toMatch(/^v=a;ref=k00114/); }
  });
  it('Skip on the landing and on a stop ends the tour and tells the app', () => {
    const log = vi.fn(); const onEnd = vi.fn();
    const m = mount({ args: { log, onEnd } }); m.claim();
    fireEvent.click(m.r.container.querySelector('#tourSkip')!);
    expect(onEnd).toHaveBeenCalledWith({ reason: 'skip', step: 0, ref: null }); expect(m.f().phase).toBeNull();
    expect(log.mock.calls.map((c) => c[1])).toContain('tour_skip');
  });
  it('the soft ask is skipped once 3 were shown today; Later is logged', () => {
    for (let i = 0; i < 3; i++) noteSoftAsk();
    const log = vi.fn(); const onEnd = vi.fn();
    const m = mount({ args: { log, onEnd } }); m.claim();
    act(() => m.f().look()); act(() => m.f().next()); act(() => m.f().next());
    expect(m.f().phase).toBeNull(); expect(log.mock.calls.map((c) => c[1])).not.toContain('soft_ask_view');
    localStorage.clear();
    const log2 = vi.fn(); const m2 = mount({ args: { log: log2, onEnd } }); m2.claim();
    act(() => m2.f().look()); act(() => m2.f().next()); act(() => m2.f().next());
    expect(m2.f().phase).toBe('ask');
    fireEvent.click(m2.r.container.querySelector('#tourLater')!);
    expect(log2.mock.calls.map((c) => c[1])).toContain('later_click'); expect(onEnd).toHaveBeenLastCalledWith({ reason: 'later', step: 3, ref: null });
  });
  it('a signed-in member never sees it', () => {
    const m = mount({ args: { signedIn: true } });
    expect(m.claim()).toBe(false);
  });
  it('Thai mode shows Thai only', () => {
    const m = mount({ code: 'k1', inv: { name: 'ฟ้า', photo: null }, variant: 'a', lang: 'th' }); m.claim();
    const t = m.r.container.textContent || '';
    expect(t).toContain('ฟ้า ชวนคุณมา'); expect(t).toContain('ดูเลย'); expect(t).not.toMatch(/Take a look|invited/);
  });
});

describe('tour: voted card', () => {
  it('shows who picked the same right under the photos', () => {
    const r = render(<TourVoted lang="en" d={d} k="a" onPick={vi.fn()} />);
    expect(r.container.querySelector('#tourResult')).toBeTruthy();
    expect(r.container.textContent).toContain('Picked the same as you');
    expect(r.container.querySelectorAll('.tr-twins img').length).toBe(1);
    const onPick = vi.fn(); const r2 = render(<TourVoted lang="en" d={d} k="a" onPick={onPick} />);
    fireEvent.click(r2.container.querySelector('[data-side=b]')!); expect(onPick).toHaveBeenCalledWith('b');
  });
});
