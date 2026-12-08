import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, act, waitFor } from '@testing-library/react';
vi.mock('./v5Kx', () => ({ kxRules: vi.fn(async () => ({ prize_1: 1500, prize_2: 500, prize_3: 0 })) }));
vi.mock('./hostLanding', () => ({ loadMeetFaces: vi.fn(async () => [{ photo: 'a.jpg' }, { photo: 'b.jpg' }, { photo: 'c.jpg' }]) }));
import {
  tourVariant, tourPlan, tourSeen, markTourSeen, tourKey, tourLog, tourPrize, tourFirstName, resetTourMemory, bkkDay,
  detectFlow, tourSegment, tourScript, BEATS, TOUR_EVENTS, TOUR_STEPS,
} from './tourLogic';
import { TourLayer, TourVoted, TourStage, tourTx, useTourFlow, placeFor, BEAT_UI } from './Tour';
import { tourLines, tourUtts, plain, breaths, wordCount, WINNERS, MEME_CAP } from './tourScript';
import { wireAt, wireFeet, wireSlope } from './TourStage';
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
    expect(tourLines('en', 'thai', 'rewards', { tot: '฿3,000' })[1].t).toContain('฿3,000');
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
  it('beats: Thai = hello, vote, twins, post, rewards, join; traveller = hello, Treasure, People, Ask BKK, join (no rewards, no Soi); 5 steps each', () => {
    expect(BEATS.thai.map((b) => b.id)).toEqual(['hello', 'vote', 'twins', 'post', 'rewards', 'join']);
    expect(BEATS.traveller.map((b) => b.id)).toEqual(['hello', 'treasure', 'people', 'ask', 'join']);
    expect(BEATS.traveller.map((b) => b.id)).not.toContain('rewards');
    for (const k of ['thai', 'traveller'] as const) expect(Math.max(...BEATS[k].map((b) => b.step))).toBe(TOUR_STEPS);
    expect(BEATS.thai.find((b) => b.id === 'vote')!.go).toBe('ask'); expect(BEATS.thai.find((b) => b.id === 'post')!.go).toBe('soi_thread');
    expect(BEATS.traveller.find((b) => b.id === 'ask')!.go).toBe('reels'); expect(BEATS.traveller.find((b) => b.id === 'join')!.go).toBe('join');
    // every beat that points at something has a target, the others (hello, rewards) are free-standing
    for (const k of ['thai', 'traveller'] as const) for (const b of BEATS[k]) expect(!!BEAT_UI[b.id]).toBe(!['hello', 'rewards'].includes(b.id));
  });
  it('where the guide stands: below the element, above it when it is low, on the wire when there is no room', () => {
    expect(placeFor(null, 844)).toBe('wire');
    expect(placeFor({ x: 0, y: 50, w: 300, h: 330 }, 844)).toBe('down');   // the This or That tile
    expect(placeFor({ x: 100, y: 788, w: 90, h: 56 }, 844)).toBe('up');     // a bottom tab
    expect(placeFor({ x: 160, y: 10, w: 80, h: 30 }, 844)).toBe('down');    // a top tab
    expect(placeFor({ x: 0, y: 200, w: 300, h: 500 }, 844)).toBe('wire');
  });
});

describe('tour: parrot lines (v3 script)', () => {
  const ids = ['hello', 'vote', 'twins', 'post', 'rewards', 'join', 'treasure', 'people', 'ask'] as const;
  const E = (s: 'thai' | 'traveller', i: (typeof ids)[number], o = {}) => tourLines('en', s, i, o).map((u) => `${u.w === 'kaew' ? 'K' : 'M'}: ${u.t}`);
  it('English lines match the founder script exactly', () => {
    expect(E('thai', 'hello')).toEqual(['M: Oh look. A human. Finally.', 'K: Be nice. Hi! Want to see something only Bangkok people know?']);
    expect(E('thai', 'hello', { name: 'Fah' })).toEqual(['M: Fah sent you. Good taste. Suspiciously good.', 'K: Be nice. Hi! Want to see something only Bangkok people know?']);
    expect(E('thai', 'vote')).toEqual(['K: Quick, pick one. Don’t think.', 'M: They always think.']);
    expect(E('thai', 'twins')).toEqual(['K: Someone in Bangkok picked exactly like you.', 'M: Could be a new friend. Could be cuter than that. Face unlocks after 5 messages each.']);
    expect(E('thai', 'post')).toEqual(['K: Post your Bangkok. Travellers ask locals like you where to go.', 'M: Kaew posted her own feet. Eleven hearts. I’m still upset.']);
    expect(E('thai', 'rewards', { tot: '฿3,000' })).toEqual(['M: Now the part you actually came for.', 'K: Real people. Real prizes. ฿3,000 every week.', 'M: To enter: 4 friends who finish the Daily set once.']);
    expect(E('thai', 'join')).toEqual(['K: Free. LINE or Google. Ten seconds.', 'M: I timed Kaew. Forty. She has wings, not thumbs.']);
    expect(E('traveller', 'hello')).toEqual(['K: Hi! New in Bangkok?', 'M: She says that to everyone. It works.']);
    expect(E('traveller', 'treasure')).toEqual(['K: First rule: never pay airport prices.', 'M: The taxi queue is our natural predator.', 'K: eSIM, rides, tickets. Locals’ prices.']);
    expect(E('traveller', 'people')).toEqual(['K: Real Bangkok people. They love showing their city.', 'M: Some came for one tip and left with dinner plans. Just saying.', 'M: They actually reply. Unlike my ex. She was a pigeon.']);
    expect(E('traveller', 'ask')).toEqual(['K: Ask anything. People who live here answer.', 'M: Yes, the street food is safe. Next question.']);
    expect(E('traveller', 'join')).toEqual(E('thai', 'join'));
  });
  it('the memes: Mango only, on his punchlines, each with a picture, in the right places', () => {
    const memes = (s: 'thai' | 'traveller', i: (typeof ids)[number]) => tourUtts('en', s, i).filter((u) => u.meme).map((u) => `${u.w}:${u.meme}`);
    expect(memes('thai', 'vote')).toEqual(['mango:think']); expect(memes('thai', 'post')).toEqual(['mango:feet']); expect(memes('thai', 'join')).toEqual(['mango:phone']);
    expect(memes('traveller', 'treasure')).toEqual(['mango:taxi']); expect(memes('traveller', 'people')).toEqual(['mango:pigeon']);
    expect(MEME_CAP.think.en).toBe('day 3'); expect(MEME_CAP.phone.en).toBe('0:40'); expect(MEME_CAP.pigeon.en).toBe('2019 - 2019'); expect(MEME_CAP.taxi.en).toBe(''); expect(MEME_CAP.feet.en).toContain('11');
  });
  it('Thai lines: the live prize is used, the invited Mango greets by name, hello carries no English', () => {
    expect(tourLines('th', 'thai', 'rewards', { tot: '฿2,000' })[1].t).toContain('฿2,000');
    expect(tourLines('th', 'thai', 'hello', { name: 'ฟ้า' })[0].t).toBe('ฟ้า ส่งคุณมา สายตาดีนะ ดีแบบน่าสงสัย');
    expect(tourLines('th', 'thai', 'join')[0].t).toBe('ฟรี สมัครด้วย LINE หรือ Google สิบวินาที');
  });
  it('every line: one language at a time, never ครับ/ค่ะ/คะ/จ้า/ลุ้น, never the words date/match/dating, breaths of about 6 words', () => {
    for (const lang of ['en', 'th']) for (const sc of ['thai', 'traveller'] as const) for (const i of ids) {
      for (const u of tourUtts(lang, sc, i, { tot: '฿3,000', name: lang === 'th' ? 'ฟ้า' : 'Fah' })) {
        const x = plain(u.t);
        expect(x.length).toBeGreaterThan(5);
        expect(x).not.toMatch(/ครับ|ค่ะ|คะ|จ้า|ลุ้น|dat(e|ing)|match|เดท|แมตช์|\{t\}/i);
        if (lang === 'en') expect(x).not.toMatch(/[฀-฾เ-๿]/); else expect(x).toMatch(/[ก-ฺ]/);
        for (const b of breaths(u.t)) { expect(wordCount(b.join(' '))).toBeLessThanOrEqual(lang === 'en' ? 7 : 9); for (const c of b) expect(wordCount(c)).toBeLessThanOrEqual(lang === 'en' ? 4 : 5); }
      }
    }
  });
  it('the traveller script never mentions prizes or Rings; the Thai script says the prize straight; Mango never roasts the visitor', () => {
    for (const i of ['hello', 'treasure', 'people', 'ask'] as const) for (const u of tourLines('en', 'traveller', i)) expect(u.t).not.toMatch(/฿|prize|Rings/i);
    expect(E('thai', 'rewards', { tot: '฿3,000' }).join(' ')).toContain('฿3,000');
    for (const i of ids) for (const u of tourLines('en', 'thai', i)) if (u.w === 'mango') expect(u.t).not.toMatch(/you (are|look)|stupid|slow/i);
  });
  it('the winners board: the real first prize week, top 5, amounts descending, no member counts', () => {
    expect(WINNERS.map((w) => w.baht)).toEqual([1500, 900, 600, 500, 400]);
    expect(WINNERS.map((w) => w.en)).toEqual(['Jaaaa', 'Nut', 'โอท็อปไงจะใครหล่ะ', 'M.n', 'game_pnp']);
    expect(WINNERS.every((w) => /^winners\/w[1-5]\.webp$/.test(w.photo))).toBe(true);
  });
  it('the power line is level at the edges and sags in the middle', () => {
    expect(wireAt(0, 390)).toBeCloseTo(wireAt(390, 390), 5); expect(wireAt(195, 390)).toBeGreaterThan(wireAt(0, 390) + 5);
  });
  it('the feet sit exactly on the drawn curve: the height and slope at x match the bezier the svg draws', () => {
    // the svg path is M-12 0 Q vw/2 14 vw+12 0 (moved down by WIRE_Y): sample the real bezier and compare
    for (const vw of [360, 390, 430]) for (const x of [0, 40, 0.42 * vw, 0.7 * vw, vw]) {
      const t = (x + 12) / (vw + 24);
      const bx = (1 - t) * (1 - t) * -12 + 2 * t * (1 - t) * (vw / 2) + t * t * (vw + 12), by = 2 * t * (1 - t) * 14;
      expect(bx).toBeCloseTo(x, 6);
      expect(wireAt(x, vw) - wireAt(-12, vw)).toBeCloseTo(by, 6);
      const h = 0.01; expect(wireSlope(x, vw)).toBeCloseTo((wireAt(x + h, vw) - wireAt(x - h, vw)) / (2 * h), 4);
      expect(wireFeet(x, vw)).toBeCloseTo(wireAt(x, vw) - 2.3, 6);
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
  it('invite A: hello on the real app with both birds and the first line; once; B gets nothing', async () => {
    const m = mount({ code: 'k00114', inv: { name: 'Fah Sweet', photo: 'f.jpg' }, variant: 'a' });
    expect(m.claim()).toBe(true);
    expect(m.f().phase).toBe('hello'); expect(m.f().seg).toBe('invite'); expect(m.f().script).toBe('thai');
    expect(m.r.container.querySelector('#tourStage')).toBeTruthy();
    expect(m.r.container.querySelectorAll('.tr-bird').length).toBe(2);
    expect(m.r.container.querySelector('[data-who=kaew]')).toBeTruthy(); expect(m.r.container.querySelector('[data-who=mango]')).toBeTruthy();
    await waitFor(() => expect(m.r.container.textContent).toContain('Fah sent you.'), { timeout: 3000 });   // words pop out of the beak: the invited Mango opens by name
    const m2 = mount({ code: 'k00114', inv: { name: 'Fah', photo: null }, variant: 'a' });
    expect(m2.claim()).toBe(false);
    const m3 = mount({ code: 'k777', inv: { name: 'Bo', photo: null }, variant: 'b' });
    expect(m3.claim()).toBe(false);
  });
  it('a claim made twice (effect runs twice) keeps its answer', () => {
    const m = mount({ code: 'k5', inv: { name: 'Bo', photo: null }, variant: 'a' });
    expect(m.claim()).toBe(true); expect(m.claim()).toBe(true);
  });
  it('unresolved inviter: the plain Thai hello (no "sent you")', async () => {
    const m = mount({ code: 'pich', inv: null, variant: 'a' });
    expect(m.claim()).toBe(true);
    await waitFor(() => expect(m.r.container.textContent).toContain('Oh look.'), { timeout: 3000 }); expect(m.r.container.textContent).not.toContain('sent you');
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
  it('traveller walk: Treasure > People > Ask BKK > Join; no prize anywhere; the app goes back to the Reels for Ask BKK', async () => {
    const log = vi.fn(); const onGo = vi.fn();
    const m = mount({ q: 'tourseg=traveller', args: { log, onGo } }); m.claim();
    expect(m.f().seg).toBe('traveller'); expect(m.f().script).toBe('traveller');
    await waitFor(() => expect(m.r.container.textContent).toContain('New in Bangkok?'), { timeout: 3000 }); expect(m.r.container.textContent).not.toContain('฿');
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) { act(() => m.f().next()); seen.push(m.f().beat!.id); }
    expect(seen).toEqual(['treasure', 'people', 'ask', 'join']);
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
    for (let i = 0; i < 4; i++) act(() => m.f().next());
    act(() => m.f().joinFallback());
    expect(onJoin).toHaveBeenCalled(); expect(onEnd).toHaveBeenCalledWith({ reason: 'join', step: 5, ref: null });
  });
  it('a signed-in member never sees it', () => {
    const m = mount({ args: { signedIn: true } });
    expect(m.claim()).toBe(false);
  });
  it('Thai mode shows Thai only (hello, a guided beat)', async () => {
    const m = mount({ code: 'k1', inv: { name: 'ฟ้า', photo: null }, variant: 'a', lang: 'th' }); m.claim();
    await waitFor(() => expect(m.r.container.textContent).toContain('ฟ้า ส่งคุณมา'), { timeout: 3000 });
    const t = m.r.container.textContent || '';
    expect(t).toContain('ข้าม'); expect(t).not.toMatch(/Skip|Kaew|Mango|Hi!|sent you/);
    act(() => m.f().next());
    expect(m.r.container.textContent).not.toMatch(/Skip|Kaew|Mango/);
  });
  it('reduced motion: both birds stand still on a still wire, no flying strip, no fireworks canvas, no animation on the words', async () => {
    const mm = window.matchMedia; (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: /reduce/.test(q), media: q, addEventListener: () => undefined, removeEventListener: () => undefined });
    try {
      const m = mount({ args: {} }); m.claim();
      expect(m.r.container.querySelectorAll('.tr-bird').length).toBe(2);
      expect(m.r.container.querySelector('.tr-sp')).toBeNull(); expect(m.r.container.querySelectorAll('img.tr-pose').length).toBe(2); expect(m.r.container.querySelector('.tr-wire')).toBeTruthy();
      await waitFor(() => expect(m.r.container.querySelector('#tourWords')).toBeTruthy(), { timeout: 3000 });
      for (let i = 0; i < 3; i++) act(() => m.f().next());   // vote (skipped twins) > post > rewards
      expect(m.f().beat!.id).toBe('rewards');
      expect(m.r.container.querySelector('canvas')).toBeNull();
    } finally { (window as unknown as { matchMedia: unknown }).matchMedia = mm; }
  });
  it('a tap on the lit element passes through and moves the tour on; a tap elsewhere does nothing', async () => {
    const onHole = vi.fn();
    const el = document.createElement('div'); el.id = 'soiPin'; document.body.appendChild(el);
    el.getBoundingClientRect = () => ({ left: 20, top: 80, right: 370, bottom: 130, width: 350, height: 50, x: 20, y: 80, toJSON: () => ({}) });
    const utts = tourUtts('en', 'thai', 'post');
    const r = render(<TourStage lang="en" beat={{ id: 'post', step: 3, go: 'soi_thread' }} script="thai" utts={utts} totalTx="฿3,000" totalN={3000} onNext={vi.fn()} onSkip={vi.fn()} onHole={onHole} onJoinFallback={vi.fn()} onShown={vi.fn()} />);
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

describe('tour v3.1: choreography, no boxes behind speech', () => {
  it('every utterance has its own move, and no bird repeats a move on two lines in a row', async () => {
    const { MOVES, movesOf } = await import('./tourScript');
    for (const sc of ['thai', 'traveller'] as const) {
      const seq: { w: string; m: string }[] = [];
      for (const b of BEATS[sc]) tourUtts('en', sc, b.id).forEach((u, i) => seq.push({ w: u.w, m: movesOf(sc, b.id, i, u.w)[0] }));
      for (const w of ['kaew', 'mango']) { const mine = seq.filter((x) => x.w === w).map((x) => x.m); mine.forEach((m, i) => { if (i) expect(m).not.toBe(mine[i - 1]); }); }
      for (const b of BEATS[sc]) tourUtts('en', sc, b.id).forEach((_u, i) => expect(MOVES[`${sc}:${b.id}:${i}`], `${sc}:${b.id}:${i}`).toBeTruthy());
    }
  });
  it('the words have no box, pill, outline or panel: only a text shadow', async () => {
    const fs = await import('node:fs');
    const css = fs.readFileSync(`${process.cwd()}/src/v8/tour.css`, 'utf8');
    const rule = (sel: string) => (css.match(new RegExp(`\\n${sel.replace(/[.]/g, '\\.')} \\{([^}]*)\\}`)) || [])[1] || '';
    for (const sel of ['.tr-words', '.tr-w', '.tr-ww']) { const r = rule(sel); expect(r, sel).not.toMatch(/background|border|outline|box-shadow|padding/); }
    expect(rule('.tr-words')).toMatch(/text-shadow/);
  });
});
