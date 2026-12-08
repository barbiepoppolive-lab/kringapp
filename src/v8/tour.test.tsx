import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
vi.mock('./v5Kx', () => ({ kxRules: vi.fn(async () => ({ prize_1: 1500, prize_2: 500, prize_3: 0 })) }));
vi.mock('./hostLanding', () => ({ loadMeetFaces: vi.fn(async () => [{ photo: 'a.jpg' }, { photo: 'b.jpg' }, { photo: 'c.jpg' }]) }));
import {
  tourVariant, tourPlan, tourSeen, markTourSeen, tourKey, softAskDue, noteSoftAsk, softAskCount, tourLog, tourPrize, tourFirstName, resetTourMemory, bkkDay,
  detectFlow, tourLead, tourSegment, tourStops, TOUR_STOPS, TOUR_EVENTS, STOP_GO,
} from './tourLogic';
import { TourLayer, TourVoted, tourTx, tourSay, useTourFlow } from './Tour';
import type { TotPublic } from './tot2';

const base = { signedIn: false, hasSession: false, ref: '', inviterOk: false, variant: 'c' as const, seen: false };

describe('tour: once-only rules', () => {
  beforeEach(() => { localStorage.clear(); resetTourMemory(); });
  it('key per ref, "cold" without one', () => {
    expect(tourKey('K00114')).toBe('ref:k00114'); expect(tourKey(null)).toBe('thai'); expect(tourKey('')).toBe('thai'); expect(tourKey(null, 'traveller')).toBe('traveller');
  });
  it('seen is per ref', () => {
    expect(tourSeen('ref:k1')).toBe(false); markTourSeen('ref:k1');
    expect(tourSeen('ref:k1')).toBe(true); expect(tourSeen('ref:k2')).toBe(false); expect(tourSeen('thai')).toBe(false);
    markTourSeen('thai'); expect(tourSeen('thai')).toBe(true); expect(tourSeen('traveller')).toBe(false);   // once per segment key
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
    for (const c of TOUR_EVENTS) expect(c).toMatch(/^[a-z0-9_]{2,20}$/);
    for (const c of ['tour_segment', 'tour_lead', 'bubble_view', 'tour_step_4', 'tour_step_5']) expect(TOUR_EVENTS).toContain(c);
  });
  it('prize numbers come from the rules, defaults when none', () => {
    expect(tourPrize(null)).toMatchObject({ total: 3000, top: 1200, totalTx: '฿3,000', topTx: '฿1,200' });
    expect(tourPrize({ prize_1: 1500, prize_2: 500, prize_3: 0, prize_4: 0 })).toMatchObject({ total: 2000, top: 1500 });
  });
  it('copy: one language at a time, Thai has no banned words', () => {
    const th = JSON.stringify([tourTx('th').by('ฟ้า'), tourTx('th').line, tourTx('th').tH, tourTx('th').askH('฿3,000'), tourTx('th').askHT]);
    expect(th).not.toMatch(/ลุ้น|date|match|girl/i);
    expect(tourTx('th').look).toBe('ดูเลย'); expect(tourTx('xx').look).toBe('Take a look');
    expect(tourSay('en', 'kaew', 'prize', 'thai', '฿3,000', '฿1,200')).toContain('฿1,200');
  });
});

const d: TotPublic = { day: 'd', q_en: 'Q?', q_th: 'ค?', a_en: 'A', a_th: 'เอ', b_en: 'B', b_th: 'บี', a_img: null, b_img: null, n: 5, a_blur: [], b_blur: [], a_line: 'major', b_line: 'minor',
  a_tw: [{ face: true, i: 'M', area: 'Ari', blur: '', name: 'Mint', photo: 'm.jpg' }], b_tw: [] };

function Probe(p: { args?: Partial<Parameters<typeof useTourFlow>[0]>; code?: string | null; inv?: { name: string; photo: string | null } | null; onFlow: (f: ReturnType<typeof useTourFlow>) => void; lang?: string }) {
  const f = useTourFlow({ live: true, ready: true, signedIn: false, hasSession: false, log: p.args?.log || vi.fn(), totPub: d, onGo: p.args?.onGo || vi.fn(), lang: p.lang || 'en', onJoin: p.args?.onJoin || vi.fn(), onEnd: p.args?.onEnd || vi.fn(), ...p.args });
  p.onFlow(f);
  return <TourLayer lang={p.lang || 'en'} f={f} />;
}
describe('tour: segments and lead split', () => {
  beforeEach(() => { localStorage.clear(); resetTourMemory(); history.replaceState(null, '', '/'); });
  it('Thai language or a Thai phone = thai; everything else = traveller (no question asked)', () => {
    expect(detectFlow('th', ['en-US'])).toBe('thai');
    expect(detectFlow('en', ['th-TH', 'en'])).toBe('thai');
    expect(detectFlow('en', ['en-TH'])).toBe('thai');   // region TH stands in for "country TH"
    expect(detectFlow('en', ['en-US'])).toBe('traveller');
    expect(detectFlow('ja', ['ja-JP'])).toBe('traveller');
    expect(detectFlow('zh', ['zh-CN'])).toBe('traveller');
    history.replaceState(null, '', '/?tourseg=traveller'); expect(detectFlow('th', ['th'])).toBe('traveller');
    history.replaceState(null, '', '/?tourseg=thai'); expect(detectFlow('en', ['en-US'])).toBe('thai');
  });
  it('segment label: invite wins when the inviter resolved, else thai / traveller', () => {
    expect(tourSegment(true, 'thai')).toBe('invite'); expect(tourSegment(true, 'traveller')).toBe('invite');
    expect(tourSegment(false, 'thai')).toBe('thai'); expect(tourSegment(false, 'traveller')).toBe('traveller');
    history.replaceState(null, '', '/?tourseg=invite'); expect(tourSegment(false, 'thai')).toBe('invite');
  });
  it('Thai visitors: 50/50 over many devices, sticky on a device; travellers always Kaew', () => {
    let k = 0; const N = 2000;
    for (let i = 0; i < N; i++) { localStorage.clear(); if (tourLead('thai', () => (i + 0.5) / N) === 'kaew') k++; }
    expect(k).toBe(N / 2);
    localStorage.clear(); expect(tourLead('thai', () => 0.1)).toBe('kaew'); expect(tourLead('thai', () => 0.9)).toBe('kaew');
    localStorage.clear(); resetTourMemory(); expect(tourLead('thai', () => 0.7)).toBe('mango');
    expect(tourLead('traveller', () => 0.9)).toBe('kaew');
  });
  it('lead split also holds when storage throws (same bird for the page life)', () => {
    const g = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('private'); });
    const s = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('private'); });
    expect(tourLead('thai', () => 0.9)).toBe('mango'); expect(tourLead('thai', () => 0.1)).toBe('mango');
    g.mockRestore(); s.mockRestore();
  });
  it('?tourlead and ?tourseg override for checking', () => {
    history.replaceState(null, '', '/?tourlead=mango'); expect(tourLead('thai', () => 0.1)).toBe('mango'); expect(tourLead('traveller')).toBe('mango');
    history.replaceState(null, '', '/?tourlead=kaew'); expect(tourLead('thai', () => 0.9)).toBe('kaew');
  });
  it('flows: Thai Kaew-led, Thai Mango-led, traveller (no prize stop), at most 4 stops', () => {
    expect(tourStops('thai', 'kaew')).toEqual(['vote', 'twins', 'post', 'prize']);
    expect(tourStops('thai', 'mango')).toEqual(['prize', 'vote', 'twins', 'askbkk']);
    expect(tourStops('traveller', 'kaew')).toEqual(['treasure', 'people', 'askbkk', 'soi']);
    for (const k of Object.keys(TOUR_STOPS)) expect(TOUR_STOPS[k].length).toBeLessThanOrEqual(4);
    expect(TOUR_STOPS['traveller:kaew']).not.toContain('prize'); expect(TOUR_STOPS['traveller:mango']).not.toContain('prize');
    expect(STOP_GO.prize).toBeNull(); expect(STOP_GO.soi).toBe('soi_qs'); expect(STOP_GO.post).toBe('soi_thread');
  });
});

describe('tour: parrot lines', () => {
  const stops = ['vote', 'twins', 'post', 'prize', 'askbkk', 'treasure', 'people', 'soi'] as const;
  it('every bubble: short (about 12 words), no ครับ/ค่ะ/คะ/จ้า, Thai has no English sentence, English has no Thai', () => {
    for (const lead of ['kaew', 'mango'] as const) for (const lang of ['en', 'th']) for (const st of [...stops, 'greet' as const]) for (const fl of ['thai', 'traveller'] as const) {
      const x = tourSay(lang, lead, st, fl);
      expect(x.length).toBeGreaterThan(10);
      expect(x.split(/\s+/).length).toBeLessThanOrEqual(lang === 'en' ? 14 : 20);
      expect(x).not.toMatch(/ครับ|ค่ะ|คะ|จ้า/);
      if (lang === 'en') expect(x).not.toMatch(/[\u0E00-\u0E3E\u0E40-\u0E7F]/);   // the baht sign (U+0E3F) is allowed
    }
  });
  it('never jokes about the face check, money rules, the reveal rule, safety, looks or dating', () => {
    for (const lead of ['kaew', 'mango'] as const) for (const lang of ['en', 'th']) {
      const all = [...stops, 'greet' as const].map((st) => tourSay(lang, lead, st, 'thai')).join(' ');
      expect(all).not.toMatch(/face check|selfie|verify|dating|\bdate\b|\bmatch|sexy|\bhot\b|pretty|handsome|ตรวจใบหน้า|เดท|หล่อ|สวย|ลุ้น/i);
    }
    // the serious stops are plain: no wink words
    for (const lang of ['en', 'th']) for (const st of ['prize', 'twins'] as const) expect(tourSay(lang, 'mango', st, 'thai', '฿3,000', '฿1,200')).not.toMatch(/lol|haha|555|😂|🤣|\bbird|แค่นก|นกอย่าง/i);
    expect(tourSay('en', 'mango', 'prize', 'thai', '฿3,000', '฿1,200')).toMatch(/Serious/); expect(tourSay('th', 'mango', 'prize', 'thai')).toContain('จริงจัง');
    expect(tourSay('en', 'kaew', 'twins', 'thai')).toContain('5 messages'); expect(tourSay('th', 'kaew', 'twins', 'thai')).toContain('5 ข้อความ');
  });
  it('the prize line states the live numbers straight; the traveller flow has none', () => {
    expect(tourSay('en', 'kaew', 'prize', 'thai', '฿3,000', '฿1,200')).toMatch(/฿3,000.*฿1,200/);
    expect(tourSay('th', 'mango', 'prize', 'thai', '฿3,000', '฿1,200')).toMatch(/฿3,000.*฿1,200/);
    for (const lead of ['kaew', 'mango'] as const) for (const st of tourStops('traveller', lead)) expect(tourSay('en', lead, st, 'traveller')).not.toMatch(/฿|prize|Rings/i);
  });
});

describe('tour: the flow', () => {
  beforeEach(() => { localStorage.clear(); resetTourMemory(); });
  const mount = (o: { code?: string | null; inv?: { name: string; photo: string | null } | null; variant?: 'a' | 'b'; args?: Partial<Parameters<typeof useTourFlow>[0]>; lang?: string; q?: string } = {}) => {
    history.replaceState(null, '', `/?${o.q ?? 'tourseg=thai&tourlead=kaew'}`);
    if (o.variant) localStorage.setItem('kr8_tour_v', o.variant);
    let flow!: ReturnType<typeof useTourFlow>;
    const r = render(<Probe args={o.args} lang={o.lang} onFlow={(f) => { flow = f; }} />);
    const claim = () => { let ok = false; act(() => { ok = flow.claim(o.code ?? null, o.inv ?? null); }); return ok; };
    return { r, claim, f: () => flow };
  };
  it('invite A: landing shows the inviter, prize line, the lead parrot greeting; once; B gets nothing', () => {
    const m = mount({ code: 'k00114', inv: { name: 'Fah Sweet', photo: 'f.jpg' }, variant: 'a' });
    expect(m.claim()).toBe(true);
    expect(m.r.container.textContent).toContain('Fah invited you');
    expect(m.r.container.textContent).toContain('฿3,000');
    expect(m.r.container.querySelector('#tourLook')).toBeTruthy();
    expect(m.r.container.querySelector('#tourGreet')).toBeTruthy();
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
  it('once per segment key: a Thai visitor and a traveller each see it once; a repeat visit never does', () => {
    const a = mount({ q: 'tourseg=thai&tourlead=kaew' }); expect(a.claim()).toBe(true);
    const a2 = mount({ q: 'tourseg=thai&tourlead=kaew' }); expect(a2.claim()).toBe(false);
    const b = mount({ q: 'tourseg=traveller' }); expect(b.claim()).toBe(true);
    const b2 = mount({ q: 'tourseg=traveller' }); expect(b2.claim()).toBe(false);
    const c = mount({ q: 'tourseg=thai&tourlead=kaew&tour=again' }); expect(c.claim()).toBe(true);   // ?tour=again shows it again
  });
  it('Thai Kaew-led whole walk: look → vote → twins → post → prize → ask → join; events carry variant, ref, seg, lead', () => {
    const log = vi.fn(); const onJoin = vi.fn(); const onGo = vi.fn(); const onEnd = vi.fn();
    const m = mount({ code: 'k00114', inv: { name: 'Fah', photo: null }, variant: 'a', args: { log, onJoin, onGo, onEnd } });
    m.claim();
    fireEvent.click(m.r.container.querySelector('#tourLook')!);
    expect(onGo).toHaveBeenLastCalledWith('ask'); expect(m.f().phase).toBe('stop'); expect(m.f().stop).toBe('vote');
    act(() => m.f().vote('a')); expect(m.f().stop).toBe('twins');   // the vote moves the guide on
    act(() => m.f().next()); expect(m.f().stop).toBe('post'); expect(onGo).toHaveBeenLastCalledWith('soi_thread');
    act(() => m.f().next()); expect(m.f().stop).toBe('prize');
    act(() => m.f().next()); expect(m.f().phase).toBe('ask');
    expect(m.r.container.textContent).toContain('this week’s ฿3,000 race');
    fireEvent.click(m.r.container.querySelector('#tourJoin')!);
    expect(onJoin).toHaveBeenCalled(); expect(m.f().phase).toBeNull();
    const codes = log.mock.calls.map((c) => c[1]);
    expect(codes).toEqual(['tour_land_view', 'tour_segment', 'tour_lead', 'tour_take_look', 'tour_step_1', 'tour_vote', 'tour_step_2', 'tour_step_3', 'tour_step_4', 'tour_step_5', 'soft_ask_view', 'join_click']);
    for (const c of log.mock.calls) { expect(c[0]).toBe('tour'); expect(c[2]).toMatch(/^v=a;ref=k00114/); expect(c[2]).toContain('seg=invite;lead=kaew'); }
    expect(log.mock.calls[1][2]).toContain('flow=thai');
  });
  it('Thai Mango-led walk: prize first, then vote → twins → Ask BKK → ask', () => {
    const log = vi.fn(); const onGo = vi.fn();
    const m = mount({ q: 'tourseg=thai&tourlead=mango', args: { log, onGo } }); m.claim();
    expect(m.f().lead).toBe('mango'); expect(m.f().seg).toBe('thai');
    act(() => m.f().look()); expect(m.f().stop).toBe('prize'); expect(onGo).toHaveBeenLastCalledWith('ask');
    expect(tourSay('en', m.f().lead, m.f().stop!, m.f().flow, m.f().prize.totalTx, m.f().prize.topTx)).toContain('Serious one');
    act(() => m.f().next()); expect(m.f().stop).toBe('vote');
    act(() => m.f().vote('b')); expect(m.f().stop).toBe('twins');
    act(() => m.f().next()); expect(m.f().stop).toBe('askbkk');
    act(() => m.f().next()); expect(m.f().phase).toBe('ask');
    expect(log.mock.calls[2][1]).toBe('tour_lead'); expect(log.mock.calls[2][2]).toContain('lead=mango');
  });
  it('traveller walk: Treasure → People → Ask BKK → Soi question, no prize anywhere, no prize in the ask', () => {
    const log = vi.fn(); const onGo = vi.fn();
    const m = mount({ q: 'tourseg=traveller', args: { log, onGo } }); m.claim();
    expect(m.f().seg).toBe('traveller'); expect(m.f().lead).toBe('kaew');
    expect(m.r.container.textContent).toContain('Bangkok, with people who live here'); expect(m.r.container.textContent).not.toContain('฿');
    act(() => m.f().look());
    const seen: string[] = [], goes: string[] = [];
    for (let i = 0; i < 4; i++) { seen.push(m.f().stop as string); expect(tourSay('en', 'kaew', m.f().stop!, 'traveller')).not.toMatch(/฿|prize/i); act(() => m.f().next()); }
    for (const c of onGo.mock.calls) goes.push(c[0]);
    expect(seen).toEqual(['treasure', 'people', 'askbkk', 'soi']); expect(goes).toEqual(['deals', 'people', 'ask', 'soi_qs']);
    expect(m.f().phase).toBe('ask');
    expect(m.r.container.textContent).toContain('Join free'); expect(m.r.container.textContent).not.toMatch(/฿|race/);
  });
  it('traveller invite visitor keeps the invite landing with ฿3,000, then the traveller flow', () => {
    const m = mount({ code: 'k00114', inv: { name: 'Fah', photo: null }, variant: 'a', q: 'tourseg=traveller' }); m.claim();
    expect(m.f().seg).toBe('invite'); expect(m.f().flow).toBe('traveller');
    expect(m.r.container.textContent).toContain('Fah invited you'); expect(m.r.container.textContent).toContain('฿3,000');
    act(() => m.f().look()); expect(m.f().stop).toBe('treasure');
  });
  it('bubble_view fires once per stop, with the stop name', () => {
    const log = vi.fn();
    const m = mount({ q: 'tourseg=traveller', args: { log } }); m.claim();
    act(() => m.f().bubbleShown(0, 'greet')); act(() => m.f().bubbleShown(0, 'greet')); act(() => m.f().bubbleShown(1, 'treasure'));
    const bv = log.mock.calls.filter((c) => c[1] === 'bubble_view');
    expect(bv.length).toBe(2); expect(bv[1][2]).toContain('s=treasure'); expect(bv[1][2]).toContain('n=1');
  });
  it('Skip on the landing and on a stop ends the tour and tells the app', () => {
    const log = vi.fn(); const onEnd = vi.fn();
    const m = mount({ args: { log, onEnd } }); m.claim();
    fireEvent.click(m.r.container.querySelector('#tourSkip')!);
    expect(onEnd).toHaveBeenCalledWith({ reason: 'skip', step: 0, ref: null }); expect(m.f().phase).toBeNull();
    expect(log.mock.calls.map((c) => c[1])).toContain('tour_skip');
    const onEnd2 = vi.fn(); const m2 = mount({ q: 'tourseg=thai&tourlead=kaew&tour=again', args: { onEnd: onEnd2 } }); m2.claim();
    act(() => m2.f().look()); act(() => m2.f().skip());
    expect(onEnd2).toHaveBeenCalledWith({ reason: 'skip', step: 1, ref: null });
  });
  it('the soft ask is skipped once 3 were shown today; Later is logged', () => {
    for (let i = 0; i < 3; i++) noteSoftAsk();
    const log = vi.fn(); const onEnd = vi.fn();
    const m = mount({ args: { log, onEnd } }); m.claim();
    act(() => m.f().look()); act(() => m.f().vote('a')); for (let i = 0; i < 3; i++) act(() => m.f().next());
    expect(m.f().phase).toBeNull(); expect(log.mock.calls.map((c) => c[1])).not.toContain('soft_ask_view');
    localStorage.clear();
    const log2 = vi.fn(); const m2 = mount({ q: 'tourseg=thai&tourlead=kaew&tour=again', args: { log: log2, onEnd } }); m2.claim();
    act(() => m2.f().look()); act(() => m2.f().vote('a')); for (let i = 0; i < 3; i++) act(() => m2.f().next());
    expect(m2.f().phase).toBe('ask');
    fireEvent.click(m2.r.container.querySelector('#tourLater')!);
    expect(log2.mock.calls.map((c) => c[1])).toContain('later_click'); expect(onEnd).toHaveBeenLastCalledWith({ reason: 'later', step: 5, ref: null });
  });
  it('a signed-in member never sees it', () => {
    const m = mount({ args: { signedIn: true } });
    expect(m.claim()).toBe(false);
  });
  it('Thai mode shows Thai only (landing, a stop, the ask)', () => {
    const m = mount({ code: 'k1', inv: { name: 'ฟ้า', photo: null }, variant: 'a', lang: 'th' }); m.claim();
    const t = m.r.container.textContent || '';
    expect(t).toContain('ฟ้า ชวนคุณมา'); expect(t).toContain('ดูเลย'); expect(t).not.toMatch(/Take a look|invited|Kaew|Mango|Hi,/);
    expect(m.r.container.querySelector('#tourGreet')).toBeTruthy();
  });
  it('reduced motion: the landing and the stop show a still picture, no animated strip', () => {
    const mm = window.matchMedia; (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: /reduce/.test(q), media: q, addEventListener: () => undefined, removeEventListener: () => undefined });
    try {
      const m = mount({ args: {} }); m.claim();
      expect(m.r.container.querySelector('.tr-sp')).toBeNull(); expect(m.r.container.querySelector('.tr-still')).toBeTruthy();
    } finally { (window as unknown as { matchMedia: unknown }).matchMedia = mm; }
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
