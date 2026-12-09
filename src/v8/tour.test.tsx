import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, act, waitFor } from '@testing-library/react';
vi.mock('./v5Kx', () => ({ kxRules: vi.fn(async () => ({ prize_1: 1500, prize_2: 500, prize_3: 0 })) }));
const FIX = vi.hoisted(() => ({ wall: null as null | { tile: number; cols: number; n: number; lead: number; url: string } }));
vi.mock('./tourWall', async (orig) => ({ ...(await orig<typeof import('./tourWall')>()), loadWall: vi.fn(async () => FIX.wall) }));
vi.mock('./hostLanding', () => ({ loadMeetFaces: vi.fn(async () => [{ photo: 'a.jpg' }, { photo: 'b.jpg' }, { photo: 'c.jpg' }]) }));
import {
  tourVariant, tourPlan, tourSeen, markTourSeen, tourKey, tourLog, tourPrize, tourFirstName, resetTourMemory, bkkDay,
  detectFlow, tourSegment, tourScript, BEATS, TOUR_EVENTS, TOUR_STEPS,
} from './tourLogic';
import { TourLayer, TourVoted, TourStage, tourTx, useTourFlow, placeFor, BEAT_UI } from './Tour';
import type { BeatId } from './tourLogic';
import { tourLines, tourUtts, plain, wordsOf, stepOf, WINNERS, K_POSES, M_POSES, MEME_CAP } from './tourScript';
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
    for (const c of ['tour_segment', 'bubble_view', 'tour_step_4', 'tour_step_5', 'tour_step_6', 'soft_ask_view', 'join_click']) expect(TOUR_EVENTS).toContain(c);
    expect(TOUR_EVENTS).not.toContain('tour_lead');
  });
  it('prize numbers come from the rules, defaults when none', () => {
    expect(tourPrize(null)).toMatchObject({ total: 3000, top: 1200, totalTx: '฿3,000', topTx: '฿1,200' });
    expect(tourPrize({ prize_1: 1500, prize_2: 500, prize_3: 0, prize_4: 0 })).toMatchObject({ total: 2000, top: 1500 });
  });
  it('UI words: one language at a time', () => {
    expect(tourTx('th').skip).toBe('ข้าม'); expect(tourTx('xx').skip).toBe('Skip'); expect(tourTx('th').next).toBe('ถัดไป');
    expect(tourLines('en', 'thai', 'rewards')[0].t).toBe('Now the part you actually came for.');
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
    expect(BEATS.thai.map((b) => b.id)).toEqual(['hello', 'vote', 'twins', 'post', 'rewards', 'faces', 'join']);
    expect(BEATS.traveller.map((b) => b.id)).toEqual(['hello', 'treasure', 'people', 'ask', 'faces', 'join']);
    expect(TOUR_STEPS).toBe(6);
    expect(BEATS.thai.map((b) => b.step)).toEqual([1, 2, 2, 3, 4, 5, 6]);   // the vote and its twins are one funnel step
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
    expect(BEAT_UI.twins!.t[0].s).toBe('#tourResult'); expect(BEAT_UI.post!.t[0].s).toBe('#soiPin'); expect(BEAT_UI.people!.t[0].s).toBe('#pplGrid .pcard');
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
  it('the English lines: one bird, then the other bird\'s comeback (three beats in Rewards, Treasure and the People tab)', () => {
    expect(E('thai', 'hello')).toEqual(['M: Oh look. A human. Finally.', 'K: Be nice. Hi! Want to see something only Bangkok people know?']);
    expect(E('thai', 'hello', { name: 'Fah' })).toEqual(['M: Fah sent you. Good taste. Suspiciously good.', 'K: Be nice. Hi! Want to see something only Bangkok people know?']);
    expect(E('thai', 'vote')).toEqual(['K: Quick, pick one. Don’t think.', 'M: They always think.']);
    expect(E('thai', 'twins')).toEqual(['K: Someone in Bangkok picked exactly like you.', 'M: Could be a new friend. Could be cuter than that. Face unlocks after 5 messages each.']);
    expect(E('thai', 'post')).toEqual(['K: Post your Bangkok. Travellers ask locals like you where to go.', 'M: Kaew posted her own feet. Eleven hearts. I’m still upset.']);
    expect(E('thai', 'rewards', { tot: '฿3,000' })).toEqual(['M: Now the part you actually came for.', 'K: Real people. Real prizes. ฿3,000 every week.', 'M: To enter: 4 friends who finish the Daily set once.']);
    expect(E('thai', 'faces')).toEqual(['K: See the tick? Everyone with one passed a face check.', 'M: One face, one account. I tried two. Got caught.']);
    expect(E('thai', 'join')).toEqual(['K: Free. LINE or Google. Ten seconds.', 'M: I timed Kaew. Forty. She has wings, not thumbs.']);
    expect(E('traveller', 'hello')).toEqual(['K: Hi! New in Bangkok?', 'M: She says that to everyone. It works.']);
    expect(E('traveller', 'treasure')).toEqual(['K: First rule: never pay airport prices.', 'M: The taxi queue is our natural predator.', 'K: eSIM, rides, tickets. Locals’ prices.']);
    expect(E('traveller', 'people')).toEqual(['K: Real Bangkok people. They love showing their city.', 'M: Some came for one tip and left with dinner plans. Just saying.', 'M: They actually reply. Unlike my ex. She was a pigeon.']);
    expect(E('traveller', 'ask')).toEqual(['K: Ask anything. People who live here answer.', 'M: Yes, the street food is safe. Next question.']);
    expect(E('traveller', 'faces')).toEqual(E('thai', 'faces')); expect(E('traveller', 'join')).toEqual(E('thai', 'join'));
  });
  it('the Thai lines are the v3.1 lines exactly (see tourV31.test.ts for the full comparison); only the two face-verified lines are new', () => {
    expect(T('thai', 'hello')).toEqual(['โอ้โห มนุษย์ ในที่สุดก็มา', 'ใจดีหน่อยสิ สวัสดี! อยากดูของ ที่มีแต่คนกรุงเทพฯ รู้ไหม']);
    expect(T('thai', 'hello', { name: 'ฟ้า' })[0]).toBe('ฟ้า ส่งคุณมา สายตาดีนะ ดีแบบน่าสงสัย');
    expect(T('thai', 'vote')).toEqual(['เร็ว เลือกข้อเดียว ห้ามคิด', 'ทุกคนคิดตลอด']);
    expect(T('thai', 'twins')).toEqual(['มีคนในกรุงเทพฯ เลือกเหมือนคุณเป๊ะ', 'อาจได้เพื่อนใหม่ อาจได้มากกว่านั้น เห็นหน้ากัน เมื่อคุยครบ คนละ 5 ข้อความ']);
    expect(T('thai', 'post')).toEqual(['โพสต์กรุงเทพฯ ของคุณสิ นักท่องเที่ยว ถามคนท้องถิ่น อย่างคุณ ว่าไปไหนดี', 'แก้วโพสต์ รูปเท้าตัวเอง ได้หัวใจ 11 ดวง เรายังงอนอยู่']);
    expect(T('thai', 'rewards', { tot: '฿3,000' })).toEqual(['ถึงส่วนที่คุณ มาหาจริง ๆ แล้ว', 'คนจริง รางวัลจริง ฿3,000 ทุกสัปดาห์', 'เงื่อนไข: ชวนเพื่อน 4 คน ที่ทำภารกิจรายวันครบหนึ่งครั้ง']);
    expect(T('thai', 'faces')).toEqual(['เห็นติ๊กถูกไหม ทุกคนที่มีติ๊ก ผ่านการสแกนหน้าแล้ว', 'หนึ่งหน้า หนึ่งบัญชี ฉันลองสองบัญชี... โดนจับ']);
    expect(T('thai', 'join')).toEqual(['ฟรี สมัครด้วย LINE หรือ Google สิบวินาที', 'เรากดเวลาแก้ว สี่สิบวินาที ก็ปีกมี นิ้วโป้งไม่มี']);
    expect(T('traveller', 'hello')).toEqual(['สวัสดี! มากรุงเทพฯ ครั้งแรกใช่ไหม', 'แก้วพูดกับทุกคน แต่ได้ผล']);
    expect(T('traveller', 'treasure')).toEqual(['กฎข้อแรก อย่าจ่ายราคาสนามบิน', 'คิวแท็กซี่คือ ศัตรูตาม ธรรมชาติของเรา', 'eSIM รถ ตั๋ว ราคาคนท้องถิ่น']);
    expect(T('traveller', 'people')).toEqual(['คนกรุงเทพฯ ตัวจริง ชอบพาคน เที่ยวเมืองตัวเอง', 'บางคนมาขอทิปข้อเดียว กลับไปพร้อม นัดกินข้าว พูดเฉย ๆ นะ', 'เขาตอบแชทจริง ไม่เหมือนแฟนเก่าเรา ที่เป็นนกพิราบ']);
    expect(T('traveller', 'ask')).toEqual(['ถามอะไรก็ได้ คนที่อยู่ ที่นี่ตอบให้', 'ใช่ สตรีทฟู้ดปลอดภัย ข้อต่อไป']);
  });
  it('the weekly prize: in Kaew\'s pink line (live total) and as the count under the winners board; no other beat has a ฿ sign', () => {
    for (const lang of ['en', 'th']) {
      const all = (['thai', 'traveller'] as const).flatMap((s) => ids.flatMap((i) => tourLines(lang, s, i, { tot: '฿3,000' }).map((u) => `${s}:${i}:${u.t}`)));
      const hit = all.filter((x) => x.includes('฿')); expect(hit.length).toBe(1); expect(hit[0].startsWith('thai:rewards:')).toBe(true);
    }
    expect(tourLines('en', 'thai', 'rewards', { tot: '฿1,500' })[1].t).toContain('฿1,500');
    expect(wordsOf(tourUtts('en', 'thai', 'rewards', { tot: '฿3,000' })[1].t).filter((w) => w.pink).map((w) => w.s).join(' ')).toBe('฿3,000 every week.');
  });
  it('key words turn pink: *…* markup, every line has some, the plain text has none; the face-verified pinks are "face check." and "Got caught."', () => {
    for (const lang of ['en', 'th']) for (const s of ['thai', 'traveller'] as const) for (const i of ids) for (const u0 of tourUtts(lang, s, i, { name: 'Fah' })) {
      expect(wordsOf(u0.t).some((w) => w.pink), `${lang}:${s}:${i}`).toBe(true); expect(plain(u0.t)).not.toContain('*');
    }
    const pk = (l: string, k: number) => wordsOf(tourUtts(l, 'thai', 'faces')[k].t).filter((w) => w.pink).map((w) => w.s).join(' ');
    expect(pk('en', 0)).toBe('face check.'); expect(pk('en', 1)).toBe('Got caught.');
    expect(wordsOf('Oh look. A human. *Finally.*')).toEqual([{ s: 'Oh', pink: false }, { s: 'look.', pink: false }, { s: 'A', pink: false }, { s: 'human.', pink: false }, { s: 'Finally.', pink: true }]);
    expect(wordsOf('ใจดี|สวัสดี!/อยาก').map((w) => w.s)).toEqual(['ใจดี', 'สวัสดี!', 'อยาก']);   // old breath marks never show
  });
  it('every step is a banter of two or three beats (alternating birds, except the pigeon: Mango twice); no (Kaew pose, Mango pose) pair repeats inside a flow; Thai flow 15 beats, traveller flow 14', () => {
    const sizes: Record<string, number> = {};
    for (const sc of ['thai', 'traveller'] as const) {
      const pairs: string[] = []; let beats = 0;
      for (const b of BEATS[sc]) {
        const st = stepOf(sc, b.id)!; expect([2, 3]).toContain(st.length); beats += st.length;
        for (let i = 1; i < st.length; i++) if (!(sc === 'traveller' && b.id === 'people' && i === 2)) expect(st[i].who).not.toBe(st[i - 1].who);
        for (const x of st) { expect(K_POSES).toContain(x.k); expect(M_POSES).toContain(x.m); pairs.push(`${x.k}|${x.m}`); }
      }
      expect(new Set(pairs).size).toBe(pairs.length); sizes[sc] = beats;
    }
    expect(sizes).toEqual({ thai: 15, traveller: 14 });
  });
  it('memes: think, feet (♥ 11), phone, taxi, pigeon (2019 - 2019), always on one of Mango\'s punchlines, in the v3.1 places', () => {
    const memes: string[] = [];
    for (const sc of ['thai', 'traveller'] as const) for (const b of BEATS[sc]) for (const x of stepOf(sc, b.id)!) if (x.meme) { expect(x.who).toBe('mango'); memes.push(`${sc}:${b.id}:${x.meme}`); }
    expect(memes).toEqual(['thai:vote:think', 'thai:post:feet', 'thai:join:phone', 'traveller:treasure:taxi', 'traveller:people:pigeon', 'traveller:join:phone']);
    expect(MEME_CAP.feet.en).toBe('♥ 11'); expect(MEME_CAP.pigeon.en).toBe('2019 - 2019'); expect(MEME_CAP.think.en).toBe('day 3'); expect(MEME_CAP.phone.en).toBe('0:40');
  });
  it('every line: one language at a time, never ครับ/ค่ะ/คะ/จ้า/ลุ้น, never the words date/match/dating', () => {
    for (const lang of ['en', 'th']) for (const sc of ['thai', 'traveller'] as const) for (const i of ids) {
      for (const u of tourUtts(lang, sc, i, { tot: '฿3,000', name: lang === 'th' ? 'ฟ้า' : 'Fah' })) {
        const x = plain(u.t);
        expect(x.length).toBeGreaterThan(5);
        expect(x).not.toMatch(/ครับ|ค่ะ|คะ|จ้า|ลุ้น|dat(e|ing)|match|เดท|แมตช์|\{t\}/i);
        if (lang === 'en') expect(x).not.toMatch(/[฀-฾เ-๿]/); else expect(x).toMatch(/[ก-ฺ]/);
      }
    }
  });
  it('no member count or number of verified members anywhere in the lines; the traveller script never mentions prizes or Rings', () => {
    for (const lang of ['en', 'th']) for (const sc of ['thai', 'traveller'] as const) for (const i of ids) for (const u of tourLines(lang, sc, i)) expect(u.t.replace('฿3,000', '').replace('11 ดวง', '')).not.toMatch(/\d{2,}|members?\b|สมาชิก/i);
    for (const i of ['hello', 'treasure', 'people', 'ask', 'faces', 'join'] as const) for (const u of tourLines('en', 'traveller', i)) expect(u.t).not.toMatch(/฿|prize|Rings/i);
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
    for (const m of ['think', 'feet', 'phone', 'taxi', 'pigeon']) expect(fs.existsSync(`${process.cwd()}/public/media/parrots/memes/${m}.webp`), m).toBe(true);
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
  it('Thai whole walk: hello > vote > twins > post > winners > face-verified wall > real Join tap; the app is sent to each screen; events carry variant, ref, seg', () => {
    const log = vi.fn(); const onJoin = vi.fn(); const onGo = vi.fn(); const onEnd = vi.fn();
    const m = mount({ code: 'k00114', inv: { name: 'Fah', photo: null }, variant: 'a', args: { log, onJoin, onGo, onEnd } });
    m.claim();
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('vote'); expect(onGo).toHaveBeenLastCalledWith('ask'); expect(m.f().phase).toBe('stop');
    act(() => m.f().vote('a')); expect(m.f().beat!.id).toBe('twins'); expect(m.f().voted).toBe('a');   // the visitor's real vote moves the tour to the twins
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('post'); expect(onGo).toHaveBeenLastCalledWith('soi_thread');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('rewards');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('faces'); expect(m.f().phase).toBe('stop');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('join'); expect(onGo).toHaveBeenLastCalledWith('join');
    act(() => m.f().holeTap());   // the visitor's real tap on the real Join button
    expect(m.f().phase).toBeNull(); expect(onEnd).toHaveBeenCalledWith({ reason: 'join', step: 6, ref: 'k00114' }); expect(onJoin).not.toHaveBeenCalled();
    const codes = log.mock.calls.map((c) => c[1]).filter((c) => c !== 'bubble_view');
    expect(codes).toEqual(['tour_land_view', 'tour_segment', 'tour_step_1', 'tour_take_look', 'tour_step_2', 'tour_vote', 'tour_step_3', 'tour_step_4', 'tour_step_5', 'tour_step_6', 'soft_ask_view', 'join_click']);
    for (const c of log.mock.calls) { expect(c[0]).toBe('tour'); expect(c[2]).toMatch(/^v=a;ref=k00114/); expect(c[2]).toContain('seg=invite'); }
    expect(log.mock.calls[1][2]).toContain('flow=thai');
  });
  it('a visitor who never voted does not get the twins (nothing to explain); the tour goes on to the post bar', () => {
    const m = mount({ args: {} }); m.claim();
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('vote');
    act(() => m.f().next()); expect(m.f().beat!.id).toBe('post');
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
    expect(m.r.container.textContent).toContain('Oh look.'); expect(m.r.container.textContent).not.toMatch(/[ก-๿]/);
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
    await waitFor(() => expect(r.container.querySelector('.tr-tap')).toBeTruthy());
    await settle(r, '3');
    expect(r.container.querySelector('#tourWords')!.textContent).toContain('Oh look.'); expect(r.container.querySelector('#tourStage')!.getAttribute('data-who')).toBe('mango');
    fireEvent.click(r.container.querySelector('.tr-tap')!);
    expect(r.container.querySelector('#tourWords')!.className).toContain('out');   // the line fades before the next pops
    await waitFor(() => expect(r.container.querySelector('#tourWords')!.textContent).toContain('Be nice.'), { timeout: 2000 });
    expect(onNext).not.toHaveBeenCalled(); expect(r.container.querySelector('#tourStage')!.getAttribute('data-who')).toBe('kaew');
    expect(r.container.querySelector('.tr-bird[data-who=kaew]')!.getAttribute('data-pose')).toBe('joy');
    await settle(r, '3');
    expect(r.container.querySelector('.tr-bird[data-who=mango]')!.getAttribute('data-pose')).toBe('roll');
    fireEvent.click(r.container.querySelector('.tr-tap')!);
    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1), { timeout: 2000 });
    const r2 = stage('join');
    expect(r2.container.querySelector('.tr-tap')).toBeNull();
  });
  it('the words block keeps one height for both beats, so the birds never jump', async () => {
    const r = stage('hello');
    await settle(r, '3');
    const top = () => (r.container.querySelector('.tr-bird[data-who=kaew]') as HTMLElement).style.top;
    const h = (r.container.querySelector('#tourWords') as HTMLElement).style.height, t0 = top();
    fireEvent.click(r.container.querySelector('.tr-tap')!);
    await waitFor(() => expect(r.container.querySelector('#tourWords')!.textContent).toContain('Be nice.'), { timeout: 2000 });
    expect((r.container.querySelector('#tourWords') as HTMLElement).style.height).toBe(h); expect(top()).toBe(t0);
  });
  it('a meme pops in on Mango\'s punchline only (This or that, second beat), tucked behind him, never inside the words; it leaves with the beat', async () => {
    const tease = lit('#totTease', 20, 120, 350, 300);
    const onNext = vi.fn();
    const r = stage('vote', 'en', 'thai', { onNext });
    await settle(r, '3');
    expect(r.container.querySelector('#tourMeme')).toBeNull();   // Kaew\'s line first: no meme
    fireEvent.click(r.container.querySelector('.tr-dim')!);   // a tap beside the card brings Mango's comeback
    await waitFor(() => expect(r.container.querySelector('#tourMeme')).toBeTruthy(), { timeout: 3000 });
    const m = r.container.querySelector('#tourMeme') as HTMLElement; expect(m.getAttribute('data-meme')).toBe('think');
    expect(m.querySelector('img')!.getAttribute('src')).toContain('media/parrots/memes/think.webp'); expect(m.textContent).toBe('day 3');
    expect(parseFloat(m.style.width)).toBeGreaterThanOrEqual(100); expect(parseFloat(m.style.width)).toBeLessThanOrEqual(112);
    await settle(r, '3');
    fireEvent.click(r.container.querySelector('.tr-dim')!);   // the last line of the vote waits for the real vote: the frame pulses, nothing moves on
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
    expect(r.container.querySelector('.tr-tap')).toBeNull();
    tease.remove(); document.querySelectorAll('div.t2-side').forEach((e) => e.remove());
    const onNext = vi.fn(); const r2 = stage('vote', 'en', 'thai', { onNext });
    await waitFor(() => expect(r2.container.querySelector('.tr-tap')).toBeTruthy(), { timeout: 5000 });   // gave up waiting for a card that never came
  });
  it('the twins step lights the voted card\'s result block (who picked the same), tap anywhere = next beat; the post step lights the Soi post bar', async () => {
    const res = lit('#tourResult', 20, 330, 350, 70);
    const onNext = vi.fn(); const r = stage('twins', 'en', 'thai', { onNext });
    await settle(r, '3');
    const rect = r.container.querySelector('rect.tr-frame')!; expect(parseFloat(rect.getAttribute('y')!)).toBeLessThan(330); expect(parseFloat(rect.getAttribute('y')!) + parseFloat(rect.getAttribute('height')!)).toBeGreaterThan(400);
    expect(r.container.querySelector('#tourWords')!.textContent).toContain('picked exactly like you');
    fireEvent.click(r.container.querySelector('.tr-tap')!);
    await waitFor(() => expect(r.container.querySelector('#tourWords')!.textContent).toContain('cuter than that'), { timeout: 2000 });
    expect(onNext).not.toHaveBeenCalled(); res.remove(); r.unmount();
    const pin = lit('#soiPin', 12, 300, 366, 54);
    const r2 = stage('post'); await settle(r2, '3');
    expect(r2.container.querySelector('#tourWords')!.textContent).toContain('Post your Bangkok.'); expect(r2.container.querySelector('rect.tr-frame')).toBeTruthy();
    fireEvent.click(r2.container.querySelector('.tr-tap')!);
    await waitFor(() => expect(r2.container.querySelector('#tourMeme')).toBeTruthy(), { timeout: 3000 });
    expect(r2.container.querySelector('#tourMeme')!.getAttribute('data-meme')).toBe('feet'); expect(r2.container.querySelector('#tourMeme')!.textContent).toBe('♥ 11');
    pin.remove();
  });
  it('the traveller People tab is lit, three beats; the pigeon meme comes on the third (Mango\'s second line in a row)', async () => {
    const grid = document.createElement('div'); grid.id = 'pplGrid'; document.body.appendChild(grid); const card = document.createElement('div'); card.className = 'pcard'; grid.appendChild(card); card.getBoundingClientRect = () => ({ left: 20, top: 120, right: 180, bottom: 320, width: 160, height: 200, x: 20, y: 120, toJSON: () => ({}) }); const tab = grid;
    const onNext = vi.fn(); const r = stage('people', 'en', 'traveller', { onNext });
    await settle(r, '3'); expect(r.container.querySelector('#tourWords')!.textContent).toContain('Real Bangkok people.'); expect(r.container.querySelector('#tourMeme')).toBeNull();
    fireEvent.click(r.container.querySelector('.tr-tap')!);
    await waitFor(() => expect(r.container.querySelector('#tourWords')!.textContent).toContain('dinner plans'), { timeout: 2000 }); await settle(r, '3');
    fireEvent.click(r.container.querySelector('.tr-tap')!);
    await waitFor(() => expect(r.container.querySelector('#tourMeme')).toBeTruthy(), { timeout: 3000 });
    expect(r.container.querySelector('#tourMeme')!.getAttribute('data-meme')).toBe('pigeon'); expect(r.container.querySelector('#tourMeme')!.textContent).toBe('2019 - 2019');
    expect(onNext).not.toHaveBeenCalled(); await settle(r, '3');
    fireEvent.click(r.container.querySelector('.tr-tap')!);
    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1), { timeout: 2000 });
    tab.remove();
  });
  it('the winners step: the board and quiet fireworks on the first beat; the weekly total counts up under the board on Kaew\'s beat and stays for the third; the ฿3,000 is in Kaew\'s line once', async () => {
    const r = stage('rewards');
    await waitFor(() => expect(r.container.querySelector('#tourBoard')).toBeTruthy(), { timeout: 4000 });
    expect(r.container.querySelectorAll('.tr-wr').length).toBe(5);
    expect(r.container.querySelector('#tourCount')).toBeNull();
    await settle(r, '3'); expect((r.container.querySelector('#tourWords')!.textContent || '').includes('฿')).toBe(false); expect((r.container.querySelector('.tr-board')!.textContent || '').includes('฿3,000')).toBe(false);
    fireEvent.click(r.container.querySelector('.tr-tap')!);
    await waitFor(() => expect(r.container.querySelector('#tourWords')!.textContent).toContain('฿3,000'), { timeout: 2000 });
    expect((r.container.querySelector('#tourWords')!.textContent || '').split('฿3,000').length - 1).toBe(1);
    await waitFor(() => expect(r.container.querySelector('#tourCount')!.textContent).toBe('฿3,000 every week'), { timeout: 3000 });   // counted up to the live total
    await settle(r, '3'); fireEvent.click(r.container.querySelector('.tr-tap')!);
    await waitFor(() => expect(r.container.querySelector('#tourWords')!.textContent).toContain('4 friends'), { timeout: 2000 });
    expect(r.container.querySelector('#tourCount')).toBeTruthy(); expect(r.container.querySelector('#tourBoard')).toBeTruthy();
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
    await settle(r, '3'); fireEvent.click(r.container.querySelector('.tr-tap')!);
    await waitFor(() => expect(r.container.querySelector('#tourWords')!.textContent).toContain('Got caught.'), { timeout: 2000 });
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
