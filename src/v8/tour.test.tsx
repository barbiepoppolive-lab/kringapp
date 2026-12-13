import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, act, waitFor } from '@testing-library/react';
vi.mock('./v5Kx', () => ({ kxRules: vi.fn(async () => ({ prize_1: 1500, prize_2: 500, prize_3: 0 })) }));
const FIX = vi.hoisted(() => ({ wall: null as null | { tile: number; cols: number; n: number; lead: number; url: string } }));
vi.mock('./tourWall', async (orig) => ({ ...(await orig<typeof import('./tourWall')>()), loadWall: vi.fn(async () => FIX.wall) }));
vi.mock('./hostLanding', () => ({ loadMeetFaces: vi.fn(async () => [{ photo: 'a.jpg' }, { photo: 'b.jpg' }, { photo: 'c.jpg' }]) }));
import {
  tourVariant, tourPlan, tourSeen, markTourSeen, tourKey, tourLog, tourPrize, tourFirstName, resetTourMemory, bkkDay,
  detectFlow, tourSegment, tourScript, BEATS, TOUR_EVENTS, TOUR_STEPS, INVITE_AB_OFF,
} from './tourLogic';
import { TourLayer, TourVoted, TourStage, tourTx, useTourFlow, placeFor, BEAT_UI } from './Tour';
import type { BeatId } from './tourLogic';
import { tourLines, tourUtts, plain, wordsOf, stepOf, WINNERS, K_POSES, M_POSES } from './tourScript';
import { layoutFor, fanLayout, ART, SC } from './TourStage';
import { wallGeometry } from './tourWall';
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
  it('13 Dec: the invite A/B test is off: every invited visitor gets A (the tour); ?tourv=b still previews B', () => {
    expect(INVITE_AB_OFF).toBe(true);
    expect(tourVariant(true, () => 0.99)).toBe('a');
    localStorage.setItem('kr8_tour_v', 'b'); expect(tourVariant(true, () => 0.99)).toBe('a');
    history.replaceState(null, '', '/?tourv=b'); expect(tourVariant(true)).toBe('b'); history.replaceState(null, '', '/');
  });
  it('13 Dec: slide 2 tells an invited visitor why they were invited, then the daily board, then the Instagram punch', () => {
    const en = tourLines('en', 'thai', 'post', { name: 'Fah' }).map((u) => u.t), th = tourLines('th', 'thai', 'post', { name: 'ฟ้า' }).map((u) => u.t);
    expect(en[0]).toBe('Fah invited you because Fah loves you!');
    expect(en[1]).toContain('worth ฿150 to Fah'); expect(en[2]).toContain('up to ฿1,050 a week');
    expect(th[0]).toContain('ฟ้า ชวนคุณมา'); for (const l of th) expect(l.replace(/IG|TikTok|Omi/g, '')).not.toMatch(/[A-Za-z]{4,}/);   // app names stay in Latin
    expect(tourLines('en', 'thai', 'post')[0].t).toBe('Welcome! Bangkok has been waiting for you!');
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
    for (const c of ['tour_segment', 'bubble_view', 'tour_step_4', 'tour_step_5', 'tour_step_6', 'soft_ask_view', 'join_click']) expect(TOUR_EVENTS).toContain(c);
    expect(TOUR_EVENTS).not.toContain('tour_lead');
  });
  it('prize numbers come from the rules, defaults when none', () => {
    expect(tourPrize(null)).toMatchObject({ total: 3000, top: 1200, totalTx: '฿3,000', topTx: '฿1,200' });
    expect(tourPrize({ prize_1: 1500, prize_2: 500, prize_3: 0, prize_4: 0 })).toMatchObject({ total: 2000, top: 1500 });
  });
  it('UI words: one language at a time', () => {
    expect(tourTx('th').skip).toBe('ข้าม'); expect(tourTx('xx').skip).toBe('Skip'); expect(tourTx('th').next).toBe('ถัดไป');
    expect(tourLines('en', 'thai', 'rewards')[0].t).toBe('Post, say hi, earn Rings. Weekly prizes (฿3,000) are a bonus.');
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
  it('beats: every v3.1 step is back, in order; the face-verified wall sits just before Join; 6 funnel steps per flow', () => {
    expect(BEATS.thai.map((b) => b.id)).toEqual(['hello', 'post', 'faces', 'vote', 'twins', 'rewards', 'join']);
    expect(BEATS.traveller.map((b) => b.id)).toEqual(['hello', 'treasure', 'people', 'ask', 'faces', 'join']);
    expect(TOUR_STEPS).toBe(6);
    expect(BEATS.thai.map((b) => b.step)).toEqual([1, 2, 3, 4, 4, 5, 6]);   // the vote and its twins are one funnel step
    expect(BEATS.traveller.map((b) => b.step)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(BEATS.thai.find((b) => b.id === 'vote')!.go).toBe('ask'); expect(BEATS.thai.find((b) => b.id === 'post')!.go).toBe('soi_thread');
    expect(BEATS.traveller.find((b) => b.id === 'ask')!.go).toBe('ask'); expect(BEATS.traveller.find((b) => b.id === 'join')!.go).toBe('join');
    // 9 Dec (tour5): every feature beat opens its real tab under the birds; the wall rises over the People tab
    for (const k of ['thai', 'traveller'] as const) expect(BEATS[k].find((b) => b.id === 'faces')!.go).toBe('people');
    expect(BEATS.thai.find((b) => b.id === 'rewards')!.go).toBe('me'); expect(BEATS.traveller.find((b) => b.id === 'treasure')!.go).toBe('deals'); expect(BEATS.traveller.find((b) => b.id === 'people')!.go).toBe('people');
    for (const k of ['thai', 'traveller'] as const) for (const b of BEATS[k]) {
      const ui = BEAT_UI[b.id]!; expect(ui, b.id).toBeTruthy(); expect(ui.board || ui.cards || ui.t.length > 0).toBe(true);
      expect(ui.tap).toBe(b.id === 'join' ? 'hole' : b.id === 'vote' ? 'vote' : 'next');
    }
    expect(BEAT_UI.twins!.t[0].s).toBe('#tourResult'); expect(BEAT_UI.post!.board).toBe(true);   // 13 Dec: slide 2 = the daily board expect(BEAT_UI.people!.t[0].s).toBe('#pplGrid .pcard');
    expect(BEAT_UI.treasure!.t[0].s).toBe('.tvx7-hero'); expect(BEAT_UI.vote!.t[0].s).toBe('#totTease'); expect(BEAT_UI.rewards!.board).toBe(true);
  });
  it('where the pair stands: under a lit element in the top half, above one in the bottom half, mid-screen with nothing lit', () => {
    expect(placeFor(null, 844)).toBe('mid');
    expect(placeFor({ x: 0, y: 50, w: 300, h: 330 }, 844)).toBe('down');   // the This or That card
    expect(placeFor({ x: 100, y: 788, w: 90, h: 56 }, 844)).toBe('up');     // a bottom tab
    expect(placeFor({ x: 160, y: 10, w: 80, h: 30 }, 844)).toBe('down');    // a top tab
  });
  it('the post step settles the pair half way down the free space: the dark gap under the tail stays small (360 / 390 / 430 wide, 640..932 tall)', () => {
    for (const vw of [360, 390, 430]) for (const vh of [640, 740, 844, 932]) {
      const hole = { x: 8, y: 100, w: Math.min(374, vw - 16), h: 66 };
      const lay = layoutFor(hole, vw, vh, 95, 0, false, true), flat = layoutFor(hole, vw, vh, 95);
      const bot = lay.wire + (ART.kaew.h - ART.kaew.wy) * SC;
      expect(lay.wordsTop).toBeGreaterThanOrEqual(hole.y + hole.h); expect(bot).toBeLessThanOrEqual(vh - 70);
      expect(lay.wire).toBeGreaterThanOrEqual(flat.wire);
      const flatGap = vh - 70 - (flat.wire + (ART.kaew.h - ART.kaew.wy) * SC);
      expect(vh - 70 - bot).toBeLessThanOrEqual(flatGap > 120 ? flatGap - Math.min(170, Math.round(flatGap / 2)) + 1 : flatGap + 1);
    }
  });
  it('the pair never covers the lit element and always fits on screen (360 / 390 / 430 wide)', () => {
    const holes = [{ x: 82, y: 9, w: 227, h: 38 }, { x: 8, y: 48, w: 374, h: 360 }, { x: 8, y: 56, w: 374, h: 300 }, { x: 20, y: 650, w: 350, h: 170 }, { x: 195, y: 786, w: 98, h: 58 }];
    for (const vw of [360, 390, 430]) for (const h of holes) {
      const hole = { ...h, w: Math.min(h.w, vw - 16) };
      const lay = layoutFor(hole, vw, 844, 64);
      const top = lay.wire - ART.mango.wy * SC, bot = lay.wire + (ART.kaew.h - ART.kaew.wy) * SC;
      if (lay.place === 'down') expect(lay.wordsTop).toBeGreaterThanOrEqual(hole.y + hole.h); else expect(bot).toBeLessThanOrEqual(hole.y);
      expect(lay.wordsTop).toBeGreaterThanOrEqual(40); expect(top).toBeGreaterThan(lay.wordsTop); expect(bot).toBeLessThanOrEqual(844);
      expect(lay.xk - ART.kaew.fx * SC).toBeGreaterThanOrEqual(17); expect(lay.xm + (ART.mango.w - ART.mango.fx) * SC).toBeLessThanOrEqual(vw - 17);   // tails included
      expect(lay.xm - lay.xk).toBeGreaterThan((ART.kaew.w - ART.kaew.fx) * SC + ART.mango.fx * SC);   // the two never overlap
      expect(lay.wordsW).toBeLessThanOrEqual(vw - 36);
    }
  });
});

describe('tour: parrot lines (v4.2: every v3.1 line, banter beats, memes)', () => {
  const ids = ['hello', 'vote', 'twins', 'post', 'rewards', 'faces', 'join', 'treasure', 'people', 'ask'] as const;
  const E = (s: 'thai' | 'traveller', i: (typeof ids)[number], o = {}) => tourLines('en', s, i, o).map((u) => `${u.w === 'kaew' ? 'K' : 'M'}: ${u.t}`);
  const T = (s: 'thai' | 'traveller', i: (typeof ids)[number], o = {}) => tourLines('th', s, i, o).map((u) => u.t);
  it('the English lines (9 Dec v3 banter): setup, then the punch from the other bird', () => {
    expect(E('thai', 'hello')).toEqual(['M: Bangkok humans have 300 friends on LINE…', 'K: …and eat 7-Eleven toasties alone. Let’s fix that.']);
    expect(E('thai', 'hello', { name: 'Fah' })).toEqual(['M: Fah sent you. Good taste. Suspiciously good.', 'K: …and eat 7-Eleven toasties alone. Let’s fix that.']);
    expect(E('thai', 'vote')).toEqual(['K: Rooftop bar or night market? Choose wisely. People are watching.']);
    expect(E('thai', 'twins')).toEqual(['M: Congrats, you have a twin. Relax, it’s not me.']);
    expect(E('thai', 'post')).toEqual(['K: Welcome! Bangkok has been waiting for you!', 'M: Bangkok has 11 million people. It wasn’t waiting.', 'K: And you? Post and heart like on IG, TikTok, Omi. Here, the top 12 get paid: up to ฿1,050 a week.']);
    expect(E('thai', 'rewards', { tot: '฿3,000' })).toEqual(['K: Post, say hi, earn Rings. Weekly prizes (฿3,000) are a bonus.', 'M: I’ve earned zero. “Screaming at 6am” isn’t a task.']);
    expect(E('thai', 'faces')).toEqual(['M: Every face here is real. I wore a fake mustache.', 'K: The app said: “That’s a mango.”']);
    expect(E('thai', 'join')).toEqual(['M: Joining takes 10 seconds.', 'K: Mango took 40. No thumbs. Don’t be Mango.']);
    expect(E('traveller', 'hello')).toEqual(E('thai', 'hello'));
    expect(E('traveller', 'treasure')).toEqual(['M: Local deals, no tourist price.', 'K: He still paid ฿200 for a coconut. He’s a parrot.']);
    expect(E('traveller', 'people')).toEqual(['M: You type in Thai, they read it in English.', 'K: Finally, something that understands Mango.']);
    expect(E('traveller', 'ask')).toEqual(['K: Ask Bangkok anything. Like: best mango sticky rice?', 'M: PLEASE don’t. I have family there.']);
    expect(E('traveller', 'faces')).toEqual(E('thai', 'faces')); expect(E('traveller', 'join')).toEqual(E('thai', 'join'));
  });
  it('the Thai lines (adapted jokes, Kaew ค่ะ/คะ, Mango ครับ)', () => {
    expect(T('thai', 'hello')).toEqual(['คนกรุงเทพฯ มีเพื่อนในไลน์ 300 คน…', '…แต่กินโทสต์เซเว่นคนเดียวค่ะ มาแก้กันนะคะ']);
    expect(T('thai', 'vote')).toEqual(['รูฟท็อปบาร์ หรือตลาดนัดกลางคืน เลือกดี ๆ นะคะ มีคนดูอยู่']);
    expect(T('thai', 'twins')).toEqual(['ยินดีด้วย คุณมีแฝดแล้วครับ ใจเย็น ไม่ใช่ผมนะ']);
    expect(T('thai', 'post')[0]).toBe('ยินดีต้อนรับค่ะ! กรุงเทพฯ รอคุณอยู่นะคะ!');   // 13 Dec: slide 2 = why you are here + the daily board + Instagram pitch
    expect(T('thai', 'join')).toEqual(['สมัครแค่ 10 วินาทีครับ', 'มะม่วงใช้ 40 ค่ะ ไม่มีนิ้วโป้ง อย่าเป็นมะม่วงนะคะ']);
    expect(T('traveller', 'ask')[1]).toBe('อย่าถามเลยครับ ผมมีญาติอยู่ที่นั่น');
  });
  it('the weekly prize: only the Rings beat names the live total; the traveller script never has a prize (the ฿200 coconut is a joke price)', () => {
    for (const lang of ['en', 'th']) {
      const all = (['thai', 'traveller'] as const).flatMap((s) => ids.flatMap((i) => tourLines(lang, s, i, { tot: '฿3,000' }).map((u) => `${s}:${i}:${u.t}`)));
      expect(all.filter((x) => x.includes('฿3,000')).length).toBe(1);
      expect(all.filter((x) => x.includes('฿3,000'))[0].startsWith('thai:rewards:')).toBe(true);
    }
    expect(tourLines('en', 'thai', 'rewards', { tot: '฿1,500' })[0].t).toContain('฿1,500');
  });
  it('key words turn pink where marked: *…* markup, the plain text has none', () => {
    for (const lang of ['en', 'th']) for (const s of ['thai', 'traveller'] as const) for (const i of ids) for (const u0 of tourUtts(lang, s, i, { name: 'Fah' })) expect(plain(u0.t)).not.toContain('*');
    expect(wordsOf('Oh look. A human. *Finally.*')).toEqual([{ s: 'Oh', pink: false }, { s: 'look.', pink: false }, { s: 'A', pink: false }, { s: 'human.', pink: false }, { s: 'Finally.', pink: true }]);
    expect(wordsOf('ใจดี|สวัสดี!/อยาก').map((w) => w.s)).toEqual(['ใจดี', 'สวัสดี!', 'อยาก']);
  });
  it('every step is a banter of one or two beats (alternating birds); every pose is a real pose; the memes sit on the punch', () => {
    for (const sc of ['thai', 'traveller'] as const) for (const b of BEATS[sc]) {
      const st = stepOf(sc, b.id)!; expect([1, 2, 3]).toContain(st.length);   // 13 Dec: slide 2 is a three-beat banter
      for (let i = 1; i < st.length; i++) expect(st[i].who).not.toBe(st[i - 1].who);
      for (const x of st) { expect(K_POSES).toContain(x.k); expect(M_POSES).toContain(x.m); }
      if (b.id !== 'post') for (const x of st) if (x.meme) expect(st[st.length - 1]).toBe(x);   // 13 Dec: slide 2 has a small meme on every beat (founder)
    }
    const memes: string[] = [];
    for (const sc of ['thai', 'traveller'] as const) for (const b of BEATS[sc]) for (const x of stepOf(sc, b.id)!) if (x.meme) memes.push(`${sc}:${b.id}:${x.meme}`);
    expect(memes).toEqual(['thai:hello:meme_01_toastie', 'thai:post:meme_10_love', 'thai:post:meme_13_city', 'thai:post:meme_12_paid', 'thai:faces:meme_03_mustache', 'thai:vote:meme_04_vote', 'thai:rewards:meme_08_balcony', 'thai:join:meme_09_join',
      'traveller:hello:meme_01_toastie', 'traveller:treasure:meme_07_coconut', 'traveller:people:meme_05_translate', 'traveller:ask:meme_06_mango', 'traveller:faces:meme_03_mustache', 'traveller:join:meme_09_join']);
  });
  it('every line: one language at a time, never ลุ้น, never the words date/match/dating', () => {
    for (const lang of ['en', 'th']) for (const sc of ['thai', 'traveller'] as const) for (const i of ids) {
      for (const u of tourUtts(lang, sc, i, { tot: '฿3,000', name: lang === 'th' ? 'ฟ้า' : 'Fah' })) {
        const x = plain(u.t);
        expect(x.length).toBeGreaterThan(5);
        expect(x).not.toMatch(/ลุ้น|dat(e|ing)|match|เดท|แมตช์|\{t\}/i);
        if (lang === 'en') expect(x).not.toMatch(/[฀-฾เ-๿]/); else expect(x).toMatch(/[ก-ฺ]/);
      }
    }
  });
  it('no member count anywhere in the lines; the traveller script never mentions prizes or Rings', () => {
    for (const lang of ['en', 'th']) for (const sc of ['thai', 'traveller'] as const) for (const i of ids) for (const u of tourLines(lang, sc, i)) expect(u.t).not.toMatch(/members?\b|สมาชิก/i);
    for (const i of ['hello', 'treasure', 'people', 'ask', 'faces', 'join'] as const) for (const u of tourLines('en', 'traveller', i)) expect(u.t).not.toMatch(/prize|Rings/i);
  });
  it('the winners board: the real first prize week, top 5, amounts descending, no member counts', () => {
    expect(WINNERS.map((w) => w.baht)).toEqual([1200, 550, 400, 300, 200]);
    expect(WINNERS.map((w) => w.en)).toEqual(['Nut', 'Jasmines', 'Linn', 'Em', 'M.n']);
    expect(WINNERS.every((w) => (w.photo === null || /^winners\/(w[1-5]|jasmines|linn|em)\.webp$/.test(w.photo)))).toBe(true);
  });
  it('the art: every pose has a file, all poses of a bird share one canvas; the five memes have files', async () => {
    const fs = await import('node:fs');
    for (const p of K_POSES) expect(fs.existsSync(`${process.cwd()}/public/media/parrots/big/k_${p}.webp`), `k_${p}`).toBe(true);
    for (const p of M_POSES) expect(fs.existsSync(`${process.cwd()}/public/media/parrots/big/m_${p}.webp`), `m_${p}`).toBe(true);
    for (const m of ['meme_01_toastie', 'meme_02_sunset', 'meme_03_mustache', 'meme_04_vote', 'meme_05_translate', 'meme_06_mango', 'meme_07_coconut', 'meme_08_balcony', 'meme_09_join']) expect(fs.existsSync(`${process.cwd()}/public/media/parrots/memes/${m}.webp`), m).toBe(true);
    expect(ART.kaew.poses.length).toBe(7); expect(ART.mango.poses.length).toBe(8);
  });
});

describe('tour v4.1: the wall sprite (real, face-checked members; built by scripts/build_tour_wall.py)', () => {
  it('one small sprite + a tiny json: 72 px tiles, under 250 KB, no names / ids / numbers of members in the json, lead = the faces that deal out large', async () => {
    const fs = await import('node:fs');
    const dir = `${process.cwd()}/public/media/parrots`;
    const j = JSON.parse(fs.readFileSync(`${dir}/wall.json`, 'utf8'));
    expect(Object.keys(j).sort()).toEqual(['cols', 'lead', 'n', 'tile']);
    expect(j.tile).toBe(144); expect(j.n).toBeGreaterThan(8); expect(j.lead).toBeGreaterThan(0); expect(j.lead).toBeLessThanOrEqual(10);
    expect(fs.statSync(`${dir}/wall.webp`).size).toBeLessThanOrEqual(250_000);
  });
  it('wall geometry: 6 integer-sized columns, centred, all faces, scrolls from below up to the last row at the bottom (360 / 390 / 430)', () => {
    const w = { tile: 72, cols: 14, n: 163, lead: 10, url: 'x.webp' };
    for (const vw of [360, 390, 430]) {
      const g = wallGeometry(w, vw, 844);
      expect(g.tw).toBe(Math.floor(vw / 6)); expect(g.rows).toBe(28); expect(g.rows * 6).toBeGreaterThanOrEqual(163);
      expect(g.x0).toBeGreaterThanOrEqual(0); expect(g.x0 * 2 + g.tw * 6).toBeLessThanOrEqual(vw + 1);
      expect(g.y1).toBe(-(g.H - 844)); expect(g.y0).toBeGreaterThan(0); expect(g.bgW).toBe(14 * g.tw);
    }
    expect(wallGeometry({ ...w, n: 12 }, 390, 844).y1).toBe(0);   // a short wall never scrolls
  });
  it('the fan of the first faces lies inside the screen and above the words (360 / 390 / 430)', () => {
    for (const vw of [360, 390, 430]) for (const n of [10, 5]) {
      const lay = layoutFor(null, vw, 844, 84, 0, true);
      const fan = fanLayout(n, vw, 58, Math.min(lay.wordsTop - 12, 422));
      expect(fan.length).toBe(n);
      for (const c of fan) { expect(c.x).toBeGreaterThanOrEqual(8); expect(c.x + c.w).toBeLessThanOrEqual(vw - 8); expect(c.y).toBeGreaterThanOrEqual(50); expect(c.y + c.h).toBeLessThanOrEqual(lay.wordsTop - 4); }
      expect(lay.wire + (ART.kaew.h - ART.kaew.wy) * SC).toBeLessThanOrEqual(844 - 20);
    }
  });
});

describe('tour: the flow', () => {
  beforeEach(() => { localStorage.clear(); resetTourMemory(); document.body.innerHTML = ''; const v = document.createElement('video'); v.className = 'reel-video'; Object.defineProperty(v, 'readyState', { value: 4 }); Object.defineProperty(v, 'videoWidth', { value: 640 }); document.body.appendChild(v);   // the feed's first frame is showing
    const tabs = document.createElement('div'); tabs.className = 'at-sw'; document.body.appendChild(tabs); tabs.getBoundingClientRect = () => ({ left: 88, top: 16, right: 303, bottom: 40, width: 215, height: 24, x: 88, y: 16, toJSON: () => ({}) }); });   // and the top tab row, the thing hello lights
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
    expect(m3.claim()).toBe(true);   // 13 Dec: a phone put in B before still gets the tour now
  });
  it('a claim made twice (effect runs twice) keeps its answer', () => {
    const m = mount({ code: 'k5', inv: { name: 'Bo', photo: null }, variant: 'a' });
    expect(m.claim()).toBe(true); expect(m.claim()).toBe(true);
  });
  it('unresolved inviter: the plain Thai hello (no "sent you")', async () => {
    const m = mount({ code: 'pich', inv: null, variant: 'a' });
    expect(m.claim()).toBe(true);
    await waitFor(() => expect(m.r.container.textContent).toContain('Bangkok humans have 300'), { timeout: 3000 }); expect(m.r.container.textContent).not.toContain('sent you');
  });
  it('once per segment key: a Thai visitor and a traveller each see it once; a repeat visit never does; ?tour=again shows it again', () => {
    const a = mount({ q: 'tourseg=thai' }); expect(a.claim()).toBe(true);
    const a2 = mount({ q: 'tourseg=thai' }); expect(a2.claim()).toBe(false);
    const b = mount({ q: 'tourseg=traveller' }); expect(b.claim()).toBe(true);
    const b2 = mount({ q: 'tourseg=traveller' }); expect(b2.claim()).toBe(false);
    const c = mount({ q: 'tourseg=thai&tour=again' }); expect(c.claim()).toBe(true);
  });
  it('Thai whole walk (9 Dec story order): hello > post > face-verified wall > vote > twins > Rings + prizes as a bonus > real Join tap; the app is sent to each screen; events carry variant, ref, seg', () => {
    const log = vi.fn(); const onJoin = vi.fn(); const onGo = vi.fn(); const onEnd = vi.fn();
    const m = mount({ code: 'k00114', inv: { name: 'Fah', photo: null }, variant: 'a', args: { log, onJoin, onGo, onEnd } });
    m.claim();
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('post'); expect(onGo).toHaveBeenLastCalledWith('soi_thread'); expect(m.f().phase).toBe('stop');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('faces'); expect(m.f().phase).toBe('stop');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('vote'); expect(onGo).toHaveBeenLastCalledWith('ask');
    act(() => m.f().vote('a')); expect(m.f().beat!.id).toBe('twins'); expect(m.f().voted).toBe('a');   // the visitor's real vote moves the tour to the twins
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('rewards');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('join'); expect(onGo).toHaveBeenLastCalledWith('join');
    act(() => m.f().holeTap());   // the visitor's real tap on the real Join button
    expect(m.f().phase).toBeNull(); expect(onEnd).toHaveBeenCalledWith({ reason: 'join', step: 6, ref: 'k00114' }); expect(onJoin).not.toHaveBeenCalled();
    const codes = log.mock.calls.map((c) => c[1]).filter((c) => c !== 'bubble_view');
    expect(codes).toEqual(['tour_land_view', 'tour_segment', 'tour_step_1', 'tour_take_look', 'tour_step_2', 'tour_step_3', 'tour_step_4', 'tour_vote', 'tour_step_5', 'tour_step_6', 'soft_ask_view', 'join_click']);
    for (const c of log.mock.calls) { expect(c[0]).toBe('tour'); expect(c[2]).toMatch(/^v=a;ref=k00114/); expect(c[2]).toContain('seg=invite'); }
    expect(log.mock.calls[1][2]).toContain('flow=thai');
  });
  it('a visitor who never voted does not get the twins (nothing to explain); the tour goes on to Rings and the bonus prizes', () => {
    const m = mount({ args: {} }); m.claim();
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('post');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('faces');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('vote');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('rewards');
  });
  it('traveller walk: Treasure > People tab > Ask BKK > face-verified wall > Join; no prize anywhere; each feature beat opens its real tab', async () => {
    const log = vi.fn(); const onGo = vi.fn();
    const m = mount({ q: 'tourseg=traveller', args: { log, onGo } }); m.claim();
    expect(m.f().seg).toBe('traveller'); expect(m.f().script).toBe('traveller');
    await waitFor(() => expect(m.r.container.querySelector('#tourWords')).toBeTruthy(), { timeout: 3000 });
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) { act(() => m.f().next()); seen.push(m.f().beat!.id); }
    expect(seen).toEqual(['treasure', 'people', 'ask', 'faces', 'join']);
    expect(onGo.mock.calls.map((c) => c[0])).toEqual(['deals', 'people', 'ask', 'people', 'join']);   // 9 Dec: each feature beat opens its real tab
    expect(m.r.container.textContent).not.toMatch(/prize|Rings|฿/);
  });
  it('an invited visitor on a traveller phone still gets the Thai / invited script with the prize', () => {
    const m = mount({ code: 'k00114', inv: { name: 'Fah', photo: null }, variant: 'a', q: 'tourseg=traveller' }); m.claim();
    expect(m.f().seg).toBe('invite'); expect(m.f().script).toBe('thai');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('post');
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
    expect(onJoin).toHaveBeenCalled(); expect(onEnd).toHaveBeenCalledWith({ reason: 'join', step: 6, ref: null });
  });
  it('a signed-in member never sees it', () => {
    const m = mount({ args: { signedIn: true } });
    expect(m.claim()).toBe(false);
  });
  it('Thai mode shows Thai only (hello, a guided beat)', async () => {
    const m = mount({ code: 'k1', inv: { name: 'ฟ้า', photo: null }, variant: 'a', lang: 'th' }); m.claim();
    await waitFor(() => expect(m.r.container.textContent).toContain('ฟ้า'), { timeout: 3000 });
    const t = m.r.container.textContent || '';
    expect(t).toContain('ข้าม'); expect(t).toContain('ส่งคุณมา'); expect(t).not.toMatch(/Skip|Kaew|Mango|Hi!|sent you/);
    act(() => m.f().next());
    expect(m.r.container.textContent).not.toMatch(/Skip|Kaew|Mango/);
  });
  it('English mode shows English only', async () => {
    const m = mount({ args: {} }); m.claim();
    await waitFor(() => expect(m.r.container.querySelector('#tourWords')).toBeTruthy(), { timeout: 3000 });
    expect(m.r.container.textContent).toContain('Bangkok humans have 300'); expect(m.r.container.textContent).not.toMatch(/[ก-๿]/);
  });
  it('both birds are there from the first frame, each with every pose stacked (a swap never flickers); the words are in the page', async () => {
    const m = mount({ args: {} }); m.claim();
    await waitFor(() => expect(m.r.container.querySelectorAll('.tr-bird').length).toBe(2), { timeout: 3000 });
    expect(m.r.container.querySelectorAll('.tr-bird[data-who=kaew] img.tr-pose').length).toBe(7);
    expect(m.r.container.querySelectorAll('.tr-bird[data-who=mango] img.tr-pose').length).toBe(8);
    expect(m.r.container.querySelectorAll('img.tr-pose.on').length).toBe(2);   // one visible pose per bird
    expect(m.r.container.querySelector('.tr-sp')).toBeNull(); expect(m.r.container.querySelector('canvas')).toBeNull();   // no flying strip, no canvas before the winners
  });
  const stage = (id: BeatId, lang = 'en', script: 'thai' | 'traveller' = 'thai', fn: Partial<Record<'onNext' | 'onHole', () => void>> = {}) =>
    render(<TourStage lang={lang} beat={{ id, step: 1, go: null }} script={script} utts={tourUtts(lang, script, id, { tot: '฿3,000' })} totalTx="฿3,000" totalN={3000} onNext={fn.onNext || vi.fn()} onSkip={vi.fn()} onHole={fn.onHole || vi.fn()} onJoinFallback={vi.fn()} onShown={vi.fn()} />);
  const lit = (sel: string, x: number, y: number, w: number, h: number) => { const e = document.createElement('div'); e.className = sel.replace(/^[.#]/, ''); if (sel[0] === '#') { e.className = ''; e.id = sel.slice(1); } document.body.appendChild(e); e.getBoundingClientRect = () => ({ left: x, top: y, right: x + w, bottom: y + h, width: w, height: h, x, y, toJSON: () => ({}) }); return e; };
  const settle = async (r: ReturnType<typeof render>, n: string) => waitFor(() => expect(r.container.querySelector('#tourStage')!.getAttribute('data-n')).toBe(n), { timeout: 4000 });
  it('one tap = next beat: tap 1 swaps to the other bird\'s comeback (the old line fades first), tap 2 moves to the next step; the Join step ignores taps outside the real buttons', async () => {
    const onNext = vi.fn();
    const r = stage('hello', 'en', 'thai', { onNext });
    await waitFor(() => expect(r.container.querySelector('#tourNext')).toBeTruthy());
    await settle(r, '3');
    expect(r.container.querySelector('#tourWords')!.textContent).toContain('Bangkok humans have 300'); expect(r.container.querySelector('#tourStage')!.getAttribute('data-who')).toBe('mango');
    await waitFor(() => expect(r.container.querySelector('#tourWords')!.textContent).toContain('toasties alone'), { timeout: 2000 });
    expect(onNext).not.toHaveBeenCalled(); expect(r.container.querySelector('#tourStage')!.getAttribute('data-who')).toBe('kaew');
    expect(r.container.querySelector('.tr-bird[data-who=kaew]')!.getAttribute('data-pose')).toBe('joy');
    await settle(r, '3');
    expect(r.container.querySelector('.tr-bird[data-who=mango]')!.getAttribute('data-pose')).toBe('roll');
    fireEvent.click(r.container.querySelector('#tourNext')!);
    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1), { timeout: 2000 });
    const r2 = stage('join');
    expect(r2.container.querySelector('#tourNext')).toBeNull();
  });
  it('the words block keeps one height for both beats, so the birds never jump', async () => {
    const r = stage('hello');
    await settle(r, '3');
    const top = () => (r.container.querySelector('.tr-bird[data-who=kaew]') as HTMLElement).style.top;
    const h = (r.container.querySelector('#tourWords') as HTMLElement).style.height, t0 = top();
    await waitFor(() => expect(r.container.querySelector('#tourWords')!.textContent).toContain('toasties alone'), { timeout: 2000 });
    expect((r.container.querySelector('#tourWords') as HTMLElement).style.height).toBe(h); expect(top()).toBe(t0);
  });
  it('a meme pops in with the punch (This or that, Kaew\'s one line), tucked between the birds, never inside the words; it stays while the vote waits', async () => {
    const tease = lit('#totTease', 20, 120, 350, 300);
    const onNext = vi.fn();
    const r = stage('vote', 'en', 'thai', { onNext });
    await settle(r, '3');
    await waitFor(() => expect(r.container.querySelector('#tourMeme')).toBeTruthy(), { timeout: 3000 });
    const m = r.container.querySelector('#tourMeme') as HTMLElement; expect(m.getAttribute('data-meme')).toBe('meme_04_vote');
    expect(m.querySelector('img')!.getAttribute('src')).toContain('media/parrots/memes/meme_04_vote.webp'); expect(m.textContent).toBe('');
    expect(parseFloat(m.style.width)).toBe(132);
    fireEvent.click(r.container.querySelector('.tr-dim')!);   // the only line of the vote waits for the real vote: the frame pulses, nothing moves on
    await waitFor(() => expect(r.container.querySelector('rect.tr-frame')!.getAttribute('class')).toContain('nd'), { timeout: 1000 });
    expect(onNext).not.toHaveBeenCalled(); expect(r.container.querySelector('#tourMeme')!.className).not.toContain('gone');
    tease.remove();
  });
  it('the vote step: the card\'s two sides stay open to the visitor\'s REAL tap (the app\'s own vote handler), everything else is blocked; no card on screen = a tap anywhere moves on after a moment', async () => {
    const tease = lit('#totTease', 20, 120, 350, 300);
    lit('t2-side', 24, 190, 168, 200); lit('t2-side', 198, 190, 168, 200);
    document.querySelectorAll('div.t2-side').forEach((e) => tease.appendChild(e));
    const r = stage('vote');
    await waitFor(() => expect(r.container.querySelectorAll('.tr-dim').length).toBe(4), { timeout: 3000 });   // four blockers around one open hole = the two sides
    expect(r.container.querySelector('#tourNext')).toBeNull();
    tease.remove(); document.querySelectorAll('div.t2-side').forEach((e) => e.remove());
    const onNext = vi.fn(); const r2 = stage('vote', 'en', 'thai', { onNext });
    await waitFor(() => expect(r2.container.querySelector('#tourNext')).toBeTruthy(), { timeout: 5000 });   // gave up waiting for a card that never came
  });
  it('the twins step lights the voted card\'s result block (who picked the same), tap anywhere = next beat; the post step is the daily board', async () => {
    const res = lit('#tourResult', 20, 330, 350, 70);
    const onNext = vi.fn(); const r = stage('twins', 'en', 'thai', { onNext });
    await settle(r, '3');
    const rect = r.container.querySelector('rect.tr-frame')!; expect(parseFloat(rect.getAttribute('y')!)).toBeLessThan(330); expect(parseFloat(rect.getAttribute('y')!) + parseFloat(rect.getAttribute('height')!)).toBeGreaterThan(400);
    expect(r.container.querySelector('#tourWords')!.textContent).toContain('you have a twin');
    fireEvent.click(r.container.querySelector('#tourNext')!);
    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1), { timeout: 2000 });
    res.remove(); r.unmount();
    const r2 = stage('post'); await settle(r2, '3');   // 13 Dec: slide 2 = the daily board: seats and prizes, the subtle friend line, ฿400 every day
    expect(r2.container.querySelector('#tourWords')!.textContent).toContain('Bangkok has been waiting');
    const sc = r2.container.querySelector('#tourS2')!; expect(sc).toBeTruthy();   // 13 Dec: the animated slide-2 scene (race lanes, Kring Rings, friend marks)
    expect(sc.textContent).toContain('Today’s race'); expect(sc.textContent).toContain('฿150'); expect(sc.querySelectorAll('.s2-ln').length).toBe(5);
    expect(sc.querySelectorAll('.s2-fr').length).toBe(5); expect(r2.container.querySelector('#tourBoard')).toBeNull();
  });
  it('the traveller People tab is lit, two beats; the translate meme comes on Kaew\'s punch', async () => {
    const grid = document.createElement('div'); grid.id = 'pplGrid'; document.body.appendChild(grid); const card = document.createElement('div'); card.className = 'pcard'; grid.appendChild(card); card.getBoundingClientRect = () => ({ left: 20, top: 120, right: 180, bottom: 320, width: 160, height: 200, x: 20, y: 120, toJSON: () => ({}) }); const tab = grid;
    const onNext = vi.fn(); const r = stage('people', 'en', 'traveller', { onNext });
    await settle(r, '3'); expect(r.container.querySelector('#tourWords')!.textContent).toContain('You type in Thai'); expect(r.container.querySelector('#tourMeme')).toBeNull();
    await waitFor(() => expect(r.container.querySelector('#tourMeme')).toBeTruthy(), { timeout: 3000 });
    expect(r.container.querySelector('#tourMeme')!.getAttribute('data-meme')).toBe('meme_05_translate');
    expect(onNext).not.toHaveBeenCalled(); await settle(r, '3');
    fireEvent.click(r.container.querySelector('#tourNext')!);
    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1), { timeout: 2000 });
    tab.remove();
  });
  it('the Rings step: the board and quiet fireworks, the weekly total counts up under the board on Kaew\'s line (the ฿3,000 is in it once), Mango\'s balcony punch follows', async () => {
    const r = stage('rewards');
    await waitFor(() => expect(r.container.querySelector('#tourBoard')).toBeTruthy(), { timeout: 4000 });
    expect(r.container.querySelectorAll('.tr-wr').length).toBe(5);
    await settle(r, '3');
    await waitFor(() => expect(r.container.querySelector('#tourWords')!.textContent).toContain('฿3,000'), { timeout: 2000 });
    expect((r.container.querySelector('#tourWords')!.textContent || '').split('฿3,000').length - 1).toBe(1);
    await waitFor(() => expect(r.container.querySelector('#tourCount')!.textContent).toBe('฿3,000 every week'), { timeout: 8000 });
    await waitFor(() => expect(r.container.querySelector('#tourWords')!.textContent).toContain('Screaming at 6am'), { timeout: 2000 });
    expect(r.container.querySelector('#tourBoard')).toBeTruthy();
  });
  it('the face-verified step: the first faces deal out large (70 ms apart, a tick each), then the wall of ALL faces; no names, no numbers anywhere; the wall stays on Mango\'s beat; nothing is invented without the sprite', async () => {
    FIX.wall = { tile: 72, cols: 14, n: 40, lead: 10, url: 'wall.webp' };
    const r = stage('faces');
    await waitFor(() => expect(r.container.querySelectorAll('.tr-fc').length).toBe(10), { timeout: 4000 });
    expect(r.container.querySelectorAll('.tr-ft').length).toBe(10); expect(r.container.querySelectorAll('.tr-wt').length).toBe(40);
    const dl = Array.from(r.container.querySelectorAll('.tr-fc')).map((e) => parseInt((e as HTMLElement).style.getPropertyValue('--dl'), 10));
    expect(dl.slice(0, 4)).toEqual([0, 70, 140, 210]);
    expect((r.container.querySelector('#tourFan')!.textContent || '').replace(/[✓]/g, '')).toBe(''); expect((r.container.querySelector('#tourWall')!.textContent || '')).toBe('');   // no name, no counter
    expect(r.container.querySelector('#tourWall')!.getAttribute('data-count')).toBe('40');
    await settle(r, '3');
    await waitFor(() => expect(r.container.querySelector('#tourWords')!.textContent).toContain('That’s a mango'), { timeout: 3000 });
    expect(r.container.querySelectorAll('.tr-wt').length).toBe(40);
    r.unmount();
    FIX.wall = null;
    const r0 = stage('faces');
    await waitFor(() => expect(r0.container.querySelector('#tourStage')!.getAttribute('data-ready')).toBe('1'), { timeout: 4000 });
    expect(r0.container.querySelectorAll('.tr-fc').length + r0.container.querySelectorAll('.tr-wt').length).toBe(0);
  });
  it('reduced motion: both birds stand still, the words are just there, no animation classes', async () => {
    const mm = window.matchMedia; (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: /reduce/.test(q), media: q, addEventListener: () => undefined, removeEventListener: () => undefined });
    try {
      const m = mount({ args: {} }); m.claim();
      await waitFor(() => expect(m.r.container.querySelector('#tourWords')).toBeTruthy(), { timeout: 3000 });
      await waitFor(() => expect(m.r.container.querySelector('#tourStage')!.getAttribute('data-n')).toBe('3'), { timeout: 3000 });
      expect(m.r.container.querySelector('#tourWords')!.className).toContain('still');

      expect(m.r.container.querySelector('.tr-bn.bn')).toBeNull();
      expect(m.r.container.querySelector('#tourStage')!.getAttribute('data-reduced')).toBe('1');
    } finally { (window as unknown as { matchMedia: unknown }).matchMedia = mm; }
  });
  it('the real Join tap passes through; a tap elsewhere does nothing', async () => {
    const onHole = vi.fn();
    const mk = (cls: string, y: number, h: number) => { const e = document.createElement('div'); e.className = cls; document.body.appendChild(e); e.getBoundingClientRect = () => ({ left: 20, top: y, right: 370, bottom: y + h, width: 350, height: h, x: 20, y, toJSON: () => ({}) }); return e; };
    const els = [mk('jp-h', 600, 30), mk('jp-s', 636, 30), mk('jp-row', 700, 60)];
    const r = render(<TourStage lang="en" beat={{ id: 'join', step: 6, go: 'join' }} script="thai" utts={tourUtts('en', 'thai', 'join')} totalTx="฿3,000" totalN={3000} onNext={vi.fn()} onSkip={vi.fn()} onHole={onHole} onJoinFallback={vi.fn()} onShown={vi.fn()} />);
    await waitFor(() => expect(r.container.querySelector('svg rect')).toBeTruthy());   // the lit frame found the card
    fireEvent.click(els[2], { clientX: 100, clientY: 720 });
    await waitFor(() => expect(onHole).toHaveBeenCalledTimes(1), { timeout: 1500 });
    onHole.mockClear();
    fireEvent.click(document.body, { clientX: 200, clientY: 300 });
    fireEvent.click(els[0], { clientX: 100, clientY: 610 });   // the card's heading is lit but not a button
    await new Promise((x) => setTimeout(x, 450)); expect(onHole).not.toHaveBeenCalled();
    els.forEach((e) => e.remove());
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

describe('tour v4: no boxes, no flying, only black, blue, pink', () => {
  it('the words have no box, pill, outline or panel: only a text shadow; pink key words', async () => {
    const fs = await import('node:fs');
    const css = fs.readFileSync(`${process.cwd()}/src/v8/tour.css`, 'utf8');
    const rule = (sel: string) => (css.match(new RegExp(`\\n${sel.replace(/[.]/g, '\\.')} \\{([^}]*)\\}`)) || [])[1] || '';
    for (const sel of ['.tr-words', '.tr-ww']) { const r = rule(sel).replace(/box-sizing:[^;]*;/, ''); expect(r, sel).not.toMatch(/background|border|outline|box-shadow|padding/); }
    expect(rule('.tr-words')).toMatch(/text-shadow/); expect(rule('.tr-ww.pk')).toMatch(/#FF6FB5/i);
  });
  it('the birds and the board have no frames or boxes either', async () => {
    const fs = await import('node:fs');
    const css = fs.readFileSync(`${process.cwd()}/src/v8/tour.css`, 'utf8');
    const rule = (sel: string) => (css.match(new RegExp(`\\n${sel.replace(/[.]/g, '\\.')} \\{([^}]*)\\}`)) || [])[1] || '';
    for (const sel of ['.tr-bird', '.tr-pose', '.tr-board', '.tr-wr']) expect(rule(sel), sel).not.toMatch(/background|border:|outline|box-shadow/);
  });
  it('the flight code, the meme sheets and the perch math are gone', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync(`${process.cwd()}/src/v8/TourStage.tsx`, 'utf8') + fs.readFileSync(`${process.cwd()}/src/v8/tourScript.ts`, 'utf8') + fs.readFileSync(`${process.cwd()}/src/v8/tour.css`, 'utf8');
    for (const w of ['routeCtrl', 'fly_cycle', 'perchOf', 'pickWireY', 'MOVES', 'FLY_FEET']) expect(src, w).not.toContain(w);
  });
  it('no old small-bird art is referenced any more', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync(`${process.cwd()}/src/v8/TourStage.tsx`, 'utf8');
    expect(src).not.toMatch(/kaew_(tilt|talk|point|land|up|down)|mango_(tilt|talk|point|land|up|down)/);
    expect(src).toContain('media/parrots/');
  });
});
