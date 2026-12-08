import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, act, waitFor } from '@testing-library/react';
vi.mock('./v5Kx', () => ({ kxRules: vi.fn(async () => ({ prize_1: 1500, prize_2: 500, prize_3: 0 })) }));
vi.mock('./hostLanding', () => ({ loadMeetFaces: vi.fn(async () => [{ photo: 'a.jpg' }, { photo: 'b.jpg' }, { photo: 'c.jpg' }]) }));
import {
  tourVariant, tourPlan, tourSeen, markTourSeen, tourKey, tourLog, tourPrize, tourFirstName, resetTourMemory, bkkDay,
  detectFlow, tourSegment, tourScript, BEATS, TOUR_EVENTS, TOUR_STEPS,
} from './tourLogic';
import { TourLayer, TourVoted, TourStage, tourTx, tourLines, useTourFlow, placeFor, BEAT_UI } from './Tour';
import { Fx } from './V5Celebrate';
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
  it('Bangkok calendar day is UTC+7', () => {
    expect(bkkDay(Date.parse('2026-12-08T03:00:00Z'))).toBe('2026-12-08');
    expect(bkkDay(Date.parse('2026-12-08T17:30:00Z'))).toBe('2026-12-09');
  });
  it('storage that throws never breaks it', () => {
    const g = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('private'); });
    const s = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('private'); });
    expect(tourSeen('cold')).toBe(false); expect(() => markTourSeen('cold')).not.toThrow();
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
    for (const c of ['tour_segment', 'bubble_view', 'tour_step_4', 'tour_step_5', 'soft_ask_view', 'join_click']) expect(TOUR_EVENTS).toContain(c);
    expect(TOUR_EVENTS).not.toContain('tour_lead');
  });
  it('prize numbers come from the rules, defaults when none', () => {
    expect(tourPrize(null)).toMatchObject({ total: 3000, top: 1200, totalTx: '฿3,000', topTx: '฿1,200' });
    expect(tourPrize({ prize_1: 1500, prize_2: 500, prize_3: 0, prize_4: 0 })).toMatchObject({ total: 2000, top: 1500 });
  });
  it('UI words: one language at a time', () => {
    expect(tourTx('th').skip).toBe('ข้าม'); expect(tourTx('xx').skip).toBe('Skip'); expect(tourTx('th').next).toBe('ถัดไป');
    expect(tourLines('en', 'thai', 'rewards', { tot: '฿3,000' }).kaew).toContain('฿3,000');
  });
});

const d: TotPublic = { day: 'd', q_en: 'Q?', q_th: 'ค?', a_en: 'A', a_th: 'เอ', b_en: 'B', b_th: 'บี', a_img: null, b_img: null, n: 5, a_blur: [], b_blur: [], a_line: 'major', b_line: 'minor',
  a_tw: [{ face: true, i: 'M', area: 'Ari', blur: '', name: 'Mint', photo: 'm.jpg' }], b_tw: [] };

function Probe(p: { args?: Partial<Parameters<typeof useTourFlow>[0]>; code?: string | null; inv?: { name: string; photo: string | null } | null; onFlow: (f: ReturnType<typeof useTourFlow>) => void; lang?: string }) {
  const f = useTourFlow({ live: true, ready: true, signedIn: false, hasSession: false, log: p.args?.log || vi.fn(), totPub: d, onGo: p.args?.onGo || vi.fn(), lang: p.lang || 'en', onJoin: p.args?.onJoin || vi.fn(), onEnd: p.args?.onEnd || vi.fn(), ...p.args });
  p.onFlow(f);
  return <TourLayer lang={p.lang || 'en'} f={f} />;
}
describe('tour: segments and scripts', () => {
  beforeEach(() => { localStorage.clear(); resetTourMemory(); history.replaceState(null, '', '/'); });
  it('Thai language or a Thai phone = thai; everything else = traveller (no question asked)', () => {
    expect(detectFlow('th', ['en-US'])).toBe('thai');
    expect(detectFlow('en', ['th-TH', 'en'])).toBe('thai');
    expect(detectFlow('en', ['en-TH'])).toBe('thai');   // region TH stands in for "country TH"
    expect(detectFlow('en', ['en-US'])).toBe('traveller');
    expect(detectFlow('ja', ['ja-JP'])).toBe('traveller');
    history.replaceState(null, '', '/?tourseg=traveller'); expect(detectFlow('th', ['th'])).toBe('traveller');
    history.replaceState(null, '', '/?tourseg=thai'); expect(detectFlow('en', ['en-US'])).toBe('thai');
  });
  it('segment label: invite wins when the inviter resolved, else thai / traveller; invited visitors always get the Thai / invited script', () => {
    expect(tourSegment(true, 'thai')).toBe('invite'); expect(tourSegment(true, 'traveller')).toBe('invite');
    expect(tourSegment(false, 'thai')).toBe('thai'); expect(tourSegment(false, 'traveller')).toBe('traveller');
    history.replaceState(null, '', '/?tourseg=invite'); expect(tourSegment(false, 'thai')).toBe('invite');
    expect(tourScript('invite', 'traveller')).toBe('thai'); expect(tourScript('traveller', 'traveller')).toBe('traveller'); expect(tourScript('thai', 'thai')).toBe('thai');
  });
  it('beats: Thai = hello, vote, twins, post, rewards, join; traveller = hello, Treasure, People, Ask BKK, Soi, join (no rewards); 5 steps each', () => {
    expect(BEATS.thai.map((b) => b.id)).toEqual(['hello', 'vote', 'twins', 'post', 'rewards', 'join']);
    expect(BEATS.traveller.map((b) => b.id)).toEqual(['hello', 'treasure', 'people', 'ask', 'soi', 'join']);
    expect(BEATS.traveller.map((b) => b.id)).not.toContain('rewards');
    for (const k of ['thai', 'traveller'] as const) expect(Math.max(...BEATS[k].map((b) => b.step))).toBe(TOUR_STEPS);
    expect(BEATS.thai.find((b) => b.id === 'vote')!.go).toBe('ask'); expect(BEATS.thai.find((b) => b.id === 'post')!.go).toBe('soi_thread');
    expect(BEATS.traveller.find((b) => b.id === 'ask')!.go).toBe('reels'); expect(BEATS.traveller.find((b) => b.id === 'join')!.go).toBe('join');
    // every beat that points at something has a target, the others (hello, rewards) are free-standing
    for (const k of ['thai', 'traveller'] as const) for (const b of BEATS[k]) expect(!!BEAT_UI[b.id]).toBe(!['hello', 'rewards'].includes(b.id));
  });
  it('where the speech goes: below the element, above it when it is low, free when there is no room', () => {
    expect(placeFor(null, 844, 260)).toBe('free');
    expect(placeFor({ x: 0, y: 50, w: 300, h: 330 }, 844, 200)).toBe('down');   // the This or That tile
    expect(placeFor({ x: 100, y: 788, w: 90, h: 56 }, 844, 260)).toBe('up');     // a bottom tab
    expect(placeFor({ x: 160, y: 10, w: 80, h: 30 }, 844, 260)).toBe('down');    // a top tab
    expect(placeFor({ x: 0, y: 300, w: 300, h: 500 }, 844, 260)).toBe('free');
  });
});

describe('tour: parrot lines (locked script)', () => {
  const ids = ['hello', 'vote', 'twins', 'post', 'rewards', 'join', 'treasure', 'people', 'ask', 'soi'] as const;
  it('English lines match the founder script exactly', () => {
    const e = (s: 'thai' | 'traveller', i: (typeof ids)[number], o = {}) => tourLines('en', s, i, o);
    expect(e('thai', 'hello')).toEqual({ kaew: 'Hi! I’m Kaew, this is Mango. Welcome to Kring.', mango: 'Bangkok’s people app. We’re the people. Sort of.' });
    expect(e('thai', 'hello', { name: 'Fah' }).mango).toBe('Fah sent you. Good taste in friends.');
    expect(e('thai', 'vote')).toEqual({ kaew: 'Tap one. See who in Bangkok picked the same.' });
    expect(e('thai', 'twins')).toEqual({ kaew: 'These picked like you. Faces unlock after 5 messages each.', mango: 'Mystery twins. Say hi, it earns Rings.' });
    expect(e('thai', 'post')).toEqual({ kaew: 'Post your Bangkok. One photo or one line.', mango: 'Likes and saves turn into Rings. I posted a seed once. Zero likes.' });
    expect(e('thai', 'rewards', { tot: '฿3,000' })).toEqual({ kaew: 'Most Rings this week wins. ฿3,000 in prizes, every week.', mango: 'To enter: 4 friends who finish the Daily set once.' });
    expect(e('thai', 'join')).toEqual({ kaew: 'Join free with LINE or Google.', mango: 'Go on, we’ll hold your seat.' });
    expect(e('traveller', 'hello')).toEqual({ kaew: 'Hi! Kaew and Mango, Bangkok locals with feathers.', mango: '30-second tour. We talk fast.' });
    expect(e('traveller', 'treasure')).toEqual({ kaew: 'Trip deals from the airport on: eSIM, rides, tickets.', mango: 'Cheaper than my cousin’s tuk-tuk.' });
    expect(e('traveller', 'people')).toEqual({ kaew: 'Meet Bangkok people who like what you like.', mango: 'Real humans. Better company than me.' });
    expect(e('traveller', 'ask')).toEqual({ kaew: 'Ask anything about Bangkok. People who live here answer.' });
    expect(e('traveller', 'soi')).toEqual({ mango: 'Or post your question in the Soi. Someone always replies. Sometimes me.' });
    expect(e('traveller', 'join')).toEqual(e('thai', 'join'));
  });
  it('Thai lines: the locked Thai draft, the live prize is used, the invited Mango greets by name', () => {
    expect(tourLines('th', 'thai', 'rewards', { tot: '฿3,000' }).kaew).toBe('ใครได้ริงมากสุดสัปดาห์นี้ชนะ รางวัลรวม ฿3,000 ทุกสัปดาห์');
    expect(tourLines('th', 'thai', 'rewards', { tot: '฿2,000' }).kaew).toContain('฿2,000');
    expect(tourLines('th', 'thai', 'hello', { name: 'ฟ้า' }).mango).toBe('ฟ้า ชวนคุณมา เลือกเพื่อนเก่งจริง');
    expect(tourLines('th', 'thai', 'join').kaew).toBe('สมัครฟรีด้วย LINE หรือ Google');
  });
  it('every line: short, one language at a time (Thai mode has Thai, English mode has no Thai), never ครับ/ค่ะ/คะ/จ้า/ลุ้น', () => {
    for (const lang of ['en', 'th']) for (const sc of ['thai', 'traveller'] as const) for (const i of ids) {
      const L = tourLines(lang, sc, i, { tot: '฿3,000', name: lang === 'th' ? 'ฟ้า' : 'Fah' });
      for (const x of [L.kaew, L.mango]) {
        if (!x) continue;
        expect(x.length).toBeGreaterThan(10);
        expect(x.split(/\s+/).length).toBeLessThanOrEqual(lang === 'en' ? 15 : 22);
        expect(x).not.toMatch(/ครับ|ค่ะ|คะ|จ้า|ลุ้น/);
        if (lang === 'en') expect(x).not.toMatch(/[฀-฾เ-๿]/);   // the baht sign (U+0E3F) is allowed
        else expect(x).toMatch(/[ก-ฺ]/);
      }
    }
  });
  it('the traveller script never mentions prizes or Rings; the Thai script says the prize straight', () => {
    for (const i of ['hello', 'treasure', 'people', 'ask', 'soi'] as const) for (const w of ['kaew', 'mango'] as const) expect(tourLines('en', 'traveller', i)[w] || '').not.toMatch(/฿|prize|Rings/i);
    expect(tourLines('en', 'thai', 'rewards', { tot: '฿3,000' }).mango).not.toMatch(/lol|haha|555/i);
  });
  it('never jokes about the face check, money rules, safety, looks or dating', () => {
    for (const lang of ['en', 'th']) for (const sc of ['thai', 'traveller'] as const) for (const i of ids) {
      const L = tourLines(lang, sc, i, { tot: '฿3,000' });
      expect(`${L.kaew || ''} ${L.mango || ''}`).not.toMatch(/face check|selfie|verify|dating|\bdate\b|\bmatch|sexy|\bhot\b|pretty|handsome|ตรวจใบหน้า|เดท|หล่อ|สวย/i);
    }
  });
});

describe('tour: the flow', () => {
  beforeEach(() => { localStorage.clear(); resetTourMemory(); });
  const mount = (o: { code?: string | null; inv?: { name: string; photo: string | null } | null; variant?: 'a' | 'b'; args?: Partial<Parameters<typeof useTourFlow>[0]>; lang?: string; q?: string } = {}) => {
    history.replaceState(null, '', `/?${o.q ?? 'tourseg=thai'}`);
    if (o.variant) localStorage.setItem('kr8_tour_v', o.variant);
    let flow!: ReturnType<typeof useTourFlow>;
    const r = render(<Probe args={o.args} lang={o.lang} onFlow={(f) => { flow = f; }} />);
    const claim = () => { let ok = false; act(() => { ok = flow.claim(o.code ?? null, o.inv ?? null); }); return ok; };
    return { r, claim, f: () => flow };
  };
  it('invite A: hello on the real app with both birds and the first line; once; B gets nothing', () => {
    const m = mount({ code: 'k00114', inv: { name: 'Fah Sweet', photo: 'f.jpg' }, variant: 'a' });
    expect(m.claim()).toBe(true);
    expect(m.f().phase).toBe('hello'); expect(m.f().seg).toBe('invite'); expect(m.f().script).toBe('thai');
    expect(m.r.container.querySelector('#tourStage')).toBeTruthy();
    expect(m.r.container.querySelectorAll('.tr-bird').length).toBe(2);
    expect(m.r.container.querySelector('[data-who=kaew]')).toBeTruthy(); expect(m.r.container.querySelector('[data-who=mango]')).toBeTruthy();
    expect(m.r.container.textContent).toContain('Hi! I’m Kaew, this is Mango. Welcome to Kring.');
    expect(m.r.container.textContent).toContain('Fah sent you. Good taste in friends.');
    const m2 = mount({ code: 'k00114', inv: { name: 'Fah', photo: null }, variant: 'a' });
    expect(m2.claim()).toBe(false);
    const m3 = mount({ code: 'k777', inv: { name: 'Bo', photo: null }, variant: 'b' });
    expect(m3.claim()).toBe(false);
  });
  it('a claim made twice (effect runs twice) keeps its answer', () => {
    const m = mount({ code: 'k5', inv: { name: 'Bo', photo: null }, variant: 'a' });
    expect(m.claim()).toBe(true); expect(m.claim()).toBe(true);
  });
  it('unresolved inviter: the plain Thai hello (no "sent you")', () => {
    const m = mount({ code: 'pich', inv: null, variant: 'a' });
    expect(m.claim()).toBe(true);
    expect(m.r.container.textContent).not.toContain('sent you'); expect(m.r.container.textContent).toContain('Bangkok’s people app.');
  });
  it('once per segment key: a Thai visitor and a traveller each see it once; a repeat visit never does; ?tour=again shows it again', () => {
    const a = mount({ q: 'tourseg=thai' }); expect(a.claim()).toBe(true);
    const a2 = mount({ q: 'tourseg=thai' }); expect(a2.claim()).toBe(false);
    const b = mount({ q: 'tourseg=traveller' }); expect(b.claim()).toBe(true);
    const b2 = mount({ q: 'tourseg=traveller' }); expect(b2.claim()).toBe(false);
    const c = mount({ q: 'tourseg=thai&tour=again' }); expect(c.claim()).toBe(true);
  });
  it('Thai whole walk: hello > vote > twins > post > rewards > real Join tap; the app is sent to each screen; events carry variant, ref, seg', () => {
    const log = vi.fn(); const onJoin = vi.fn(); const onGo = vi.fn(); const onEnd = vi.fn();
    const m = mount({ code: 'k00114', inv: { name: 'Fah', photo: null }, variant: 'a', args: { log, onJoin, onGo, onEnd } });
    m.claim();
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('vote'); expect(onGo).toHaveBeenLastCalledWith('ask'); expect(m.f().phase).toBe('stop');
    act(() => m.f().vote('a')); expect(m.f().beat!.id).toBe('twins');   // the real vote moves the guide on
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('post'); expect(onGo).toHaveBeenLastCalledWith('soi_thread');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('rewards');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('join'); expect(onGo).toHaveBeenLastCalledWith('join');
    act(() => m.f().holeTap());   // the visitor's real tap on the real Join button
    expect(m.f().phase).toBeNull(); expect(onEnd).toHaveBeenCalledWith({ reason: 'join', step: 5, ref: 'k00114' }); expect(onJoin).not.toHaveBeenCalled();
    const codes = log.mock.calls.map((c) => c[1]).filter((c) => c !== 'bubble_view');   // (bubble_view fires when a line shows; in this test only the free-standing beats get that far)
    expect(codes).toEqual(['tour_land_view', 'tour_segment', 'tour_step_1', 'tour_take_look', 'tour_step_2', 'tour_vote', 'tour_step_3', 'tour_step_4', 'tour_step_5', 'soft_ask_view', 'join_click']);
    for (const c of log.mock.calls) { expect(c[0]).toBe('tour'); expect(c[2]).toMatch(/^v=a;ref=k00114/); expect(c[2]).toContain('seg=invite'); }
    expect(log.mock.calls[1][2]).toContain('flow=thai');
  });
  it('no vote = no "who picked the same" beat; the guide goes straight on to Post', () => {
    const m = mount({ args: {} }); m.claim();
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('vote');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('post');
  });
  it('traveller walk: Treasure > People > Ask BKK > Soi > Join; no prize anywhere; the app goes back to the Reels for Ask BKK', () => {
    const log = vi.fn(); const onGo = vi.fn();
    const m = mount({ q: 'tourseg=traveller', args: { log, onGo } }); m.claim();
    expect(m.f().seg).toBe('traveller'); expect(m.f().script).toBe('traveller');
    expect(m.r.container.textContent).toContain('Bangkok locals with feathers'); expect(m.r.container.textContent).not.toContain('฿');
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) { act(() => m.f().next()); seen.push(m.f().beat!.id); }
    expect(seen).toEqual(['treasure', 'people', 'ask', 'soi', 'join']);
    expect(onGo.mock.calls.map((c) => c[0])).toEqual(['reels', 'join']);
    expect(m.r.container.textContent).not.toMatch(/prize|Rings|฿/);
  });
  it('an invited visitor on a traveller phone still gets the Thai / invited script with the prize', () => {
    const m = mount({ code: 'k00114', inv: { name: 'Fah', photo: null }, variant: 'a', q: 'tourseg=traveller' }); m.claim();
    expect(m.f().seg).toBe('invite'); expect(m.f().script).toBe('thai');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('vote');
  });
  it('bubble_view fires once per beat, with the beat name', () => {
    const log = vi.fn();
    const m = mount({ q: 'tourseg=traveller', args: { log } }); m.claim();
    act(() => m.f().bubbleShown(1, 'hello')); act(() => m.f().bubbleShown(1, 'hello')); act(() => m.f().bubbleShown(2, 'treasure'));
    const bv = log.mock.calls.filter((c) => c[1] === 'bubble_view');
    expect(bv.length).toBe(2); expect(bv[1][2]).toContain('s=treasure'); expect(bv[1][2]).toContain('n=2');
  });
  it('Skip is always there and ends the tour on any beat, telling the app which step', () => {
    const log = vi.fn(); const onEnd = vi.fn();
    const m = mount({ args: { log, onEnd } }); m.claim();
    expect(m.r.container.querySelector('#tourSkip')).toBeTruthy();
    fireEvent.click(m.r.container.querySelector('#tourSkip')!);
    expect(onEnd).toHaveBeenCalledWith({ reason: 'skip', step: 0, ref: null }); expect(m.f().phase).toBeNull();
    expect(log.mock.calls.map((c) => c[1])).toContain('tour_skip');
    const onEnd2 = vi.fn(); const m2 = mount({ q: 'tourseg=thai&tour=again', args: { onEnd: onEnd2 } }); m2.claim();
    act(() => m2.f().next()); expect(m2.r.container.querySelector('#tourSkip')).toBeTruthy(); act(() => m2.f().skip());
    expect(onEnd2).toHaveBeenCalledWith({ reason: 'skip', step: 2, ref: null });
  });
  it('the Join beat: the real button ends it; if the join card could not be shown the old sign-up sheet opens', () => {
    const onJoin = vi.fn(); const onEnd = vi.fn();
    const m = mount({ q: 'tourseg=traveller', args: { onJoin, onEnd } }); m.claim();
    for (let i = 0; i < 5; i++) act(() => m.f().next());
    act(() => m.f().joinFallback());
    expect(onJoin).toHaveBeenCalled(); expect(onEnd).toHaveBeenCalledWith({ reason: 'join', step: 5, ref: null });
  });
  it('a signed-in member never sees it', () => {
    const m = mount({ args: { signedIn: true } });
    expect(m.claim()).toBe(false);
  });
  it('Thai mode shows Thai only (hello, a guided beat)', () => {
    const m = mount({ code: 'k1', inv: { name: 'ฟ้า', photo: null }, variant: 'a', lang: 'th' }); m.claim();
    const t = m.r.container.textContent || '';
    expect(t).toContain('สวัสดี! เราแก้ว นี่มะม่วง'); expect(t).toContain('ฟ้า ชวนคุณมา'); expect(t).toContain('ข้าม'); expect(t).not.toMatch(/Skip|Kaew|Mango|Hi!|sent you/);
    act(() => m.f().next());
    expect(m.r.container.textContent).not.toMatch(/Tap one|Skip/);
  });
  it('reduced motion: both birds stand in place as still poses, no flying strip, no fireworks canvas, the number is final at once', () => {
    const mm = window.matchMedia; (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: /reduce/.test(q), media: q, addEventListener: () => undefined, removeEventListener: () => undefined });
    try {
      const m = mount({ args: {} }); m.claim();
      expect(m.r.container.querySelectorAll('.tr-bird').length).toBe(2);
      expect(m.r.container.querySelector('.tr-sp')).toBeNull(); expect(m.r.container.querySelectorAll('img.tr-pose').length).toBe(2);
      for (let i = 0; i < 3; i++) act(() => m.f().next());   // vote (skipped twins) > post > rewards
      expect(m.f().beat!.id).toBe('rewards');
      expect(m.r.container.querySelector('canvas')).toBeNull(); expect(m.r.container.querySelector('#tourCount')!.textContent).toBe('฿3,000');
    } finally { (window as unknown as { matchMedia: unknown }).matchMedia = mm; }
  });
  it('a tap on the lit element passes through and moves the tour on; a tap elsewhere does nothing', async () => {
    const onHole = vi.fn();
    const el = document.createElement('div'); el.id = 'soiPin'; document.body.appendChild(el);
    el.getBoundingClientRect = () => ({ left: 20, top: 80, right: 370, bottom: 130, width: 350, height: 50, x: 20, y: 80, toJSON: () => ({}) });
    const lines = tourLines('en', 'thai', 'post');
    const r = render(<TourStage lang="en" beat={{ id: 'post', step: 3, go: 'soi_thread' }} script="thai" lines={lines} totalTx="฿3,000" totalN={3000} onNext={vi.fn()} onSkip={vi.fn()} onHole={onHole} onJoinFallback={vi.fn()} onShown={vi.fn()} />);
    await waitFor(() => expect(r.container.querySelector('svg rect')).toBeTruthy());   // the spotlight found the element
    el.addEventListener('click', () => undefined);
    fireEvent.click(el, { clientX: 100, clientY: 100 });   // inside the hole (the real element gets the tap too)
    await waitFor(() => expect(onHole).toHaveBeenCalledTimes(1), { timeout: 1500 });
    onHole.mockClear();
    fireEvent.click(document.body, { clientX: 200, clientY: 600 });   // outside: nothing
    await new Promise((x) => setTimeout(x, 450)); expect(onHole).not.toHaveBeenCalled();
    el.remove();
  });
});

describe('tour: fireworks engine is time based', () => {
  const mkCv = () => {
    const ctx = new Proxy({} as Record<string, unknown>, { get: (t, k) => (k === 'createRadialGradient' ? () => ({ addColorStop: () => undefined }) : (t[k as string] ?? (() => undefined))), set: (t, k, v) => { t[k as string] = v; return true; } });
    return { getContext: () => ctx, clientWidth: 390, clientHeight: 844, width: 0, height: 0 } as unknown as HTMLCanvasElement;
  };
  const run = (frameMs: number, totalMs: number) => {
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const rs = vi.spyOn(Math, 'random').mockImplementation(rnd);
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
    const fx = new Fx(mkCv(), { quiet: true }); fx.launch(0.5, 0.5);
    let t = 1000; fx.frame(t);
    while (t < 1000 + totalMs) { t += frameMs; fx.frame(t); }
    rs.mockRestore(); raf.mockRestore();
    return fx;
  };
  it('a 20 fps phone shows the same moment as a 60 fps phone after the same real time (not slow motion)', () => {
    const fast = run(1000 / 60, 1800), slow = run(50, 1800);
    expect(Math.abs(fast.ps.length - slow.ps.length)).toBeLessThanOrEqual(2);
    const cy = (f: Fx) => f.ps.reduce((s, p) => s + p.y, 0) / Math.max(1, f.ps.length);
    expect(Math.abs(cy(fast) - cy(slow))).toBeLessThan(25);
    expect(fast.ps.length).toBeGreaterThan(20);   // the burst really happened
  });
  it('a long stall cannot fast-forward the show (at most 6 steps per frame)', () => {
    const rs = vi.spyOn(Math, 'random').mockReturnValue(0.5); const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
    const fx = new Fx(mkCv(), { quiet: true }); fx.launch(0.5, 0.5);
    fx.frame(1000); const y0 = fx.ps[0].y; fx.frame(6000);
    expect(y0 - fx.ps[0].y).toBeLessThan(120);
    rs.mockRestore(); raf.mockRestore();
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
