/**
 * First-visit tour (rebuilt 8 Dec 2026): REAL-TIME HAND-GUIDING. The parrots Kaew and Mango are both on screen for every new visitor. The guiding
 * bird FLIES to the live element in the real app (tab, tile, button), lands next to it, a spotlight lights only that element, and the visitor's
 * REAL tap does the real thing, then the tour moves on. Rewards stop = fireworks. No chat boxes: short bold white lines next to the speaking bird.
 * Rules and flows: tourLogic.ts. One language at a time (Thai mode Thai only, everything else English). Birds never use ครับ/ค่ะ/จ้า.
 * Art: public/media/parrots (all images face RIGHT, mirrored with scaleX(-1) to face left). Colours: black, blue, pink only. No member counts.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './tour.css';
import { totLab, totTx, BlurRow, placeImg, type TotPublic } from './tot2';
import { kxRules } from './v5Kx';
import { Fx, PALETTES } from './V5Celebrate';
import {
  BEATS, TOUR_STEPS, detectFlow, markTourSeen, tourFirstName, tourKey, tourLog, tourPlan, tourPrize, tourScript, tourSeen, tourSegment, tourVariant,
  type Beat, type BeatId, type Logger, type TourFlowId, type TourKind, type TourSeg, type TourVariant,
} from './tourLogic';

export type TourInviter = { name: string; photo: string | null };
export type TourPhase = null | 'hello' | 'stop';
export type TourEnd = { reason: 'skip' | 'join'; step: number; ref: string | null };
export type Who = 'kaew' | 'mango';

/* ───────────────────────────── the words (locked script, founder 8 Dec) ───────────────────────────── */
export interface BeatLines { kaew?: string; mango?: string }
type LineSet = Partial<Record<BeatId, BeatLines>>;
const EN_THAI: LineSet = {
  hello: { kaew: 'Hi! I’m Kaew, this is Mango. Welcome to Kring.', mango: 'Bangkok’s people app. We’re the people. Sort of.' },
  vote: { kaew: 'Tap one. See who in Bangkok picked the same.' },
  twins: { kaew: 'These picked like you. Faces unlock after 5 messages each.', mango: 'Mystery twins. Say hi, it earns Rings.' },
  post: { kaew: 'Post your Bangkok. One photo or one line.', mango: 'Likes and saves turn into Rings. I posted a seed once. Zero likes.' },
  rewards: { kaew: 'Most Rings this week wins. {t} in prizes, every week.', mango: 'To enter: 4 friends who finish the Daily set once.' },
  join: { kaew: 'Join free with LINE or Google.', mango: 'Go on, we’ll hold your seat.' },
};
const TH_THAI: LineSet = {
  hello: { kaew: 'สวัสดี! เราแก้ว นี่มะม่วง ยินดีต้อนรับสู่กริ๊ง!', mango: 'แอปของคนกรุงเทพฯ เราก็นับเป็นคนนะ…มั้ง' },
  vote: { kaew: 'แตะเลือกหนึ่งข้อ แล้วดูว่าใครในกรุงเทพฯ เลือกเหมือนกัน' },
  twins: { kaew: 'คนเหล่านี้เลือกเหมือนคุณ เห็นหน้ากันเมื่อคุยครบคนละ 5 ข้อความ', mango: 'แฝดลึกลับ ทักไปเลย ได้ริงด้วย' },
  post: { kaew: 'โพสต์กรุงเทพฯ ของคุณ รูปเดียวหรือข้อความเดียวก็ได้', mango: 'ไลก์กับเซฟกลายเป็นริง เราเคยโพสต์เมล็ดพืช ได้ศูนย์ไลก์' },
  rewards: { kaew: 'ใครได้ริงมากสุดสัปดาห์นี้ชนะ รางวัลรวม {t} ทุกสัปดาห์', mango: 'เงื่อนไขรับรางวัล: ชวนเพื่อน 4 คนที่ทำ Daily set ครบหนึ่งครั้ง' },
  join: { kaew: 'สมัครฟรีด้วย LINE หรือ Google', mango: 'ไปเลย เราจองที่ไว้ให้แล้ว' },
};
const EN_TRAV: LineSet = {
  hello: { kaew: 'Hi! Kaew and Mango, Bangkok locals with feathers.', mango: '30-second tour. We talk fast.' },
  treasure: { kaew: 'Trip deals from the airport on: eSIM, rides, tickets.', mango: 'Cheaper than my cousin’s tuk-tuk.' },
  people: { kaew: 'Meet Bangkok people who like what you like.', mango: 'Real humans. Better company than me.' },
  ask: { kaew: 'Ask anything about Bangkok. People who live here answer.' },
  soi: { mango: 'Or post your question in the Soi. Someone always replies. Sometimes me.' },
  join: EN_THAI.join,
};
const TH_TRAV: LineSet = {
  hello: { kaew: 'สวัสดี! แก้วกับมะม่วง นกท้องถิ่นกรุงเทพฯ', mango: 'ทัวร์ 30 วินาที เราพูดเร็ว' },
  treasure: { kaew: 'ดีลทริปตั้งแต่สนามบินเป็นต้นไป: eSIM รถ ตั๋ว', mango: 'ถูกกว่าตุ๊กตุ๊กของญาติเราอีก' },
  people: { kaew: 'พบคนกรุงเทพฯ ที่ชอบอะไรเหมือนคุณ', mango: 'คนจริง ๆ คุยสนุกกว่านกอย่างเรา' },
  ask: { kaew: 'ถามอะไรเกี่ยวกับกรุงเทพฯ ก็ได้ คนที่อยู่ที่นี่ตอบให้' },
  soi: { mango: 'หรือโพสต์คำถามใน Soi มีคนตอบเสมอ บางทีก็เป็นเรา' },
  join: TH_THAI.join,
};
const LINES = { en: { thai: EN_THAI, traveller: EN_TRAV }, th: { thai: TH_THAI, traveller: TH_TRAV } };
/** what each bird says in a beat. {t} = the live weekly prize total; an invited visitor's Mango greets by the inviter's first name */
export function tourLines(lang: string, script: TourFlowId, id: BeatId, o: { tot?: string; name?: string } = {}): BeatLines {
  const L = (lang === 'th' ? LINES.th : LINES.en)[script][id] || {};
  const out: BeatLines = {};
  if (L.kaew) out.kaew = L.kaew.replace('{t}', o.tot || '฿3,000');
  if (L.mango) out.mango = L.mango;
  if (id === 'hello' && script === 'thai' && o.name) out.mango = lang === 'th' ? `${o.name} ชวนคุณมา เลือกเพื่อนเก่งจริง` : `${o.name} sent you. Good taste in friends.`;
  return out;
}

const TX = {
  en: { skip: 'Skip', next: 'Next', join: 'Join', kaew: 'Kaew', mango: 'Mango', label: 'Kring tour' },
  th: { skip: 'ข้าม', next: 'ถัดไป', join: 'สมัคร', kaew: 'แก้ว', mango: 'มะม่วง', label: 'ทัวร์กริ๊ง' },
};
export const tourTx = (lang: string) => (lang === 'th' ? TX.th : TX.en);
const base = () => ((import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL) || '/';

/* ───────────────────────────── the flow (state machine) ───────────────────────────── */
export interface TourFlowArgs {
  live: boolean; ready: boolean; signedIn: boolean; hasSession: boolean; log: Logger; totPub: TotPublic | null;
  /** the app language (th = Thai, anything else reads English) */ lang: string;
  /** put the real app on this screen (Reels, Ask BKK, Soi thread, the join card) */ onGo: (where: NonNullable<Beat['go']>) => void;
  /** open the existing sign-up sheet (only when the real Join button could not be shown) */ onJoin: () => void;
  /** the tour is over (skip, or the visitor tapped the real Join button) */ onEnd: (e: TourEnd) => void;
}
export function useTourFlow(a: TourFlowArgs) {
  const [phase, setPhase] = useState<TourPhase>(null);
  const [kind, setKind] = useState<TourKind>('cold');
  const [script, setScript] = useState<TourFlowId>('thai');
  const [seg, setSeg] = useState<TourSeg>('thai');
  const [idx, setIdx] = useState(0);
  const [inviter, setInviter] = useState<TourInviter | null>(null);
  const [voted, setVoted] = useState<'a' | 'b' | null>(null);
  const [rules, setRules] = useState<Record<string, number> | null>(null);
  const refRef = useRef<string | null>(null);
  const varRef = useRef<TourVariant>('c');
  const ctxRef = useRef<{ seg: TourSeg; flow: TourFlowId }>({ seg: 'thai', flow: 'thai' });
  const votedRef = useRef(false);
  const A = useRef(a); A.current = a;
  const done = useRef(false);
  const beats = useMemo(() => BEATS[script], [script]);
  const beat: Beat | null = phase ? beats[idx] || null : null;
  const total = TOUR_STEPS;

  const ev = useCallback((e: Parameters<typeof tourLog>[1], n?: number, extra?: string) => {
    const c = ctxRef.current;
    tourLog(A.current.log, e, { v: varRef.current, ref: refRef.current, n, extra: `seg=${c.seg}${extra ? `;${extra}` : ''}` });
  }, []);
  const prize = useMemo(() => tourPrize(rules), [rules]);
  const inviteName = inviter ? tourFirstName(inviter.name) : seg === 'invite' ? 'Fah' : '';   // ?tourseg=invite with no real inviter is a preview: any friendly first name

  const claimed = useRef<boolean | null>(null);
  /** the app asks once the invite code (or none) is known; true = the tour owns this visit (the app must not open its old landing) */
  const claim = useCallback((ref: string | null, inv: TourInviter | null): boolean => {
    if (claimed.current !== null) return claimed.current;   // one decision per page load (an effect that runs twice must not flip it)
    const isInvite = !!ref;
    const v = tourVariant(isInvite);
    const fl = detectFlow(A.current.lang);
    const key = tourKey(ref, fl);
    const seen = tourSeen(key);
    varRef.current = v; refRef.current = ref;
    const plan = tourPlan({ signedIn: A.current.signedIn, hasSession: A.current.hasSession, ref: ref || '', inviterOk: !!(inv && inv.name), variant: v, seen });
    if (v === 'b' && !seen) { markTourSeen(key); tourLog(A.current.log, 'tour_land_view', { v, ref }); }   // variant B = today's app, counted the same way
    claimed.current = !!plan;
    if (!plan) return false;
    markTourSeen(key);   // once only: counted when it opens, so a reload never shows it twice
    const sg = tourSegment(plan === 'invite', fl), sc = tourScript(sg, fl);
    ctxRef.current = { seg: sg, flow: sc };
    preloadParrots();
    setKind(plan); setInviter(plan === 'invite' ? inv : null); setScript(sc); setSeg(sg); setIdx(0); setPhase('hello');
    void kxRules().then((r) => setRules(r)).catch(() => undefined);
    tourLog(A.current.log, 'tour_land_view', { v, ref, extra: `k=${plan};seg=${sg}` });
    ev('tour_segment', undefined, `flow=${sc}`);
    return true;
  }, [ev]);

  const finish = useCallback((reason: TourEnd['reason'], step: number) => {
    if (done.current) return;
    done.current = true;
    setPhase(null);
    A.current.onEnd({ reason, step, ref: refRef.current });
  }, []);

  const goTo = (i: number) => {
    let j = i;
    if (beats[j] && beats[j].id === 'twins' && !votedRef.current) j += 1;   // nothing to explain when the visitor did not vote
    if (j >= beats.length) return;
    const b = beats[j];
    if (j === 1) ev('tour_take_look');
    if (b.go) A.current.onGo(b.go);
    setIdx(j); setPhase(j === 0 ? 'hello' : 'stop');
  };
  const cur = () => (beat ? beat.step : 1);
  /** Skip on any screen: the app simply continues as it is today. */
  const skip = () => { const n = cur(); ev('tour_skip', n); finish('skip', phase === 'hello' ? 0 : n); };
  const next = () => { if (phase) goTo(idx + 1); };
  /** the visitor tapped the real Join button (the real sign-in starts by itself) */
  const joined = (extra = 's=join') => { if (done.current) return; ev('join_click', total, extra); done.current = true; setPhase(null); A.current.onEnd({ reason: 'join', step: total, ref: refRef.current }); };
  /** the real element was tapped: the tour moves on (the last beat = the real Join button, which ends it) */
  const holeTap = () => { if (beat && beat.id === 'join') joined(); else next(); };
  /** the join card could not be shown: the old sign-up sheet instead */
  const joinFallback = () => { A.current.onJoin(); joined('s=sheet'); };
  /** the vote: shows who picked the same, and the guide moves to the beat that explains it */
  const vote = (k: 'a' | 'b') => {
    if (!votedRef.current) ev('tour_vote', 2, `side=${k}`);
    votedRef.current = true; setVoted(k);
    if (beat && beat.id === 'vote') goTo(idx + 1);
  };
  /** the guide's line of this beat is on screen (once per beat) */
  const firedStep = useRef<Record<string, boolean>>({});
  const bubbleShown = useCallback((n: number, id: string) => {
    if (firedStep.current[`b${id}`]) return;
    firedStep.current[`b${id}`] = true;
    ev('bubble_view', n, `s=${id}`);
  }, [ev]);
  // step events fire once per step (the vote and its result are one step; so are Ask BKK and Soi)
  useEffect(() => {
    if (!beat || firedStep.current[`s${beat.step}`]) return;
    firedStep.current[`s${beat.step}`] = true;
    ev(`tour_step_${beat.step}` as 'tour_step_1', beat.step, `s=${beat.id}`);
    if (beat.id === 'join') ev('soft_ask_view', beat.step);   // the Join beat is the new "ask": same funnel event
  }, [beat, ev]);
  // a sign-in that lands while the tour is open ends it quietly
  useEffect(() => { if ((a.signedIn || a.hasSession) && phase) { done.current = true; setPhase(null); } }, [a.signedIn, a.hasSession, phase]);

  const joinSheetOpened = useCallback(() => {
    if (varRef.current !== 'b') return;
    tourLog(A.current.log, 'join_click', { v: 'b', ref: refRef.current, extra: 's=sheet' });
  }, []);

  return { phase, kind, script, seg, idx, beats, beat, total, inviter, inviteName, voted, prize, claim, skip, next, holeTap, joined, joinFallback, vote, bubbleShown, joinSheetOpened, variant: varRef };
}
export type TourFlow = ReturnType<typeof useTourFlow>;

/* ───────────────────────────── the parrots ───────────────────────────── */
type Pose = 'tilt' | 'talk' | 'point' | 'land' | 'up' | 'down';
/** natural sizes of the art (px). Poses are shown at SC; the fly strips at FLY_H tall. */
const POSE_DIM: Record<Who, Record<Pose, [number, number]>> = {
  kaew: { tilt: [241, 240], talk: [200, 240], point: [400, 227], land: [288, 240], up: [286, 240], down: [325, 240] },
  mango: { tilt: [213, 240], talk: [200, 240], point: [400, 212], land: [263, 240], up: [244, 240], down: [328, 240] },
};
const FLY: Record<Who, { n: number; w: number; h: number }> = { kaew: { n: 13, w: 195, h: 200 }, mango: { n: 12, w: 184, h: 200 } };
const SC = 0.3, FLY_H = 88, FLY_FPS = 24;
const BW = 140, BH = 92;   // the box a bird stands in (feet at the bottom centre)
const NAME_COLOR: Record<Who, string> = { kaew: '#6f8cff', mango: '#ff6be1' };
const bird = (who: Who, f: string) => `${base()}media/parrots/${who}_${f}.webp`;
let preloaded = false;
function preloadParrots(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  for (const w of ['kaew', 'mango'] as Who[]) for (const f of ['fly_cycle', 'tilt', 'talk', 'point', 'land']) { const i = new Image(); i.decoding = 'async'; i.src = bird(w, f); }
}

export function useReducedMotion(): boolean {
  const [r, setR] = useState(() => { try { return !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch { return false; } });
  useEffect(() => {
    let mq: MediaQueryList | null = null;
    try { mq = window.matchMedia('(prefers-reduced-motion: reduce)'); } catch { return undefined; }
    const f = () => setR(!!mq?.matches);
    mq.addEventListener?.('change', f);
    return () => mq?.removeEventListener?.('change', f);
  }, []);
  return r;
}

type Pt = { x: number; y: number };
type Act = 'none' | 'bob' | 'hop' | 'nod' | 'bounce';
/** a point on the flight curve (quadratic bezier, eased) */
const curve = (a: Pt, c: Pt, b: Pt, t: number): Pt => { const u = 1 - t; return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y }; };
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/**
 * One parrot. `at` = where its feet go (null = stay where it is). When `at` changes the bird FLIES there (fly strip, curved path, ~1 s, moved with
 * transforms), lands (land pose 250 ms), then holds `pose` with `act`. Reduced motion: no flight, it just stands there.
 */
function Bird(p: { who: Who; at: Pt | null; face: 1 | -1; pose: Pose; act: Act; from: Pt; delay?: number; reduced: boolean; epoch: string; onLanded?: () => void; id: string; bump?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const pos = useRef<Pt | null>(null);
  const tgt = useRef<Pt | null>(null);
  const anim = useRef<Animation | null>(null);
  const timers = useRef<number[]>([]);
  const [mode, setMode] = useState<'fly' | 'land' | 'pose'>('pose');
  const [dir, setDir] = useState<1 | -1>(1);
  const cb = useRef(p.onLanded); cb.current = p.onLanded;
  const lastEpoch = useRef('');
  const place = (el: HTMLElement, t: Pt) => { el.style.transform = `translate3d(${Math.round(t.x - BW / 2)}px, ${Math.round(t.y - BH)}px, 0)`; };
  const ax = p.at ? Math.round(p.at.x) : null, ay = p.at ? Math.round(p.at.y) : null;
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return undefined;
    if (!pos.current) { pos.current = p.from; place(el, p.from); }   // first time: off screen, ready to fly in
    return undefined;
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = ref.current;
    if (!el || ax === null || ay === null) return undefined;
    const to = { x: ax, y: ay };
    const clear = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };
    // the same target again within the same beat (a re-measure of a few px): just stay put
    const fresh = lastEpoch.current !== p.epoch; lastEpoch.current = p.epoch;
    if (!fresh && tgt.current && Math.hypot(tgt.current.x - to.x, tgt.current.y - to.y) < 14 && !anim.current) { tgt.current = to; pos.current = to; place(el, to); return undefined; }
    clear();
    let start = pos.current || p.from;
    if (anim.current) { const r = el.getBoundingClientRect(); start = { x: r.left + BW / 2, y: r.bottom }; anim.current.cancel(); anim.current = null; }
    tgt.current = to;
    const dist = Math.hypot(to.x - start.x, to.y - start.y);
    const land = () => {
      anim.current = null; pos.current = to; place(el, to); setMode('land');
      timers.current.push(window.setTimeout(() => setMode('pose'), 250));
      cb.current?.();
    };
    if (p.reduced || dist < 24) { pos.current = to; place(el, to); setMode('pose'); cb.current?.(); return clear; }
    setDir(Math.abs(to.x - start.x) < 8 ? p.face : to.x >= start.x ? 1 : -1);
    setMode('fly');
    const dur = Math.min(1300, 900 + dist * 0.45);
    const lift = Math.min(90, 28 + dist * 0.2);
    const ctrl = { x: (start.x + to.x) / 2, y: Math.min(start.y, to.y) - lift };
    const frames = Array.from({ length: 21 }, (_, i) => { const q = curve(start, ctrl, to, ease(i / 20)); return { transform: `translate3d(${(q.x - BW / 2).toFixed(1)}px, ${(q.y - BH).toFixed(1)}px, 0)` }; });
    if (typeof el.animate !== 'function') { land(); return clear; }
    const an = el.animate(frames, { duration: dur, delay: p.delay || 0, easing: 'linear', fill: 'both' });
    anim.current = an;
    an.onfinish = () => { an.cancel(); land(); };
    return clear;
  }, [ax, ay, p.epoch, p.reduced]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { timers.current.forEach((t) => window.clearTimeout(t)); anim.current?.cancel(); }, []);
  const f = FLY[p.who];
  const fw = Math.round((f.w * FLY_H) / f.h);
  const pose: Pose = mode === 'land' ? 'land' : p.pose;
  const [pw, ph] = POSE_DIM[p.who][pose];
  return (
    <div className="tr-bird" ref={ref} data-who={p.who} data-id={p.id} data-mode={mode} aria-hidden="true" style={{ width: BW, height: BH }}>
      <div className="tr-bm" style={{ transform: `scaleX(${mode === 'fly' ? dir : p.face})` }}>
        <div className={`tr-bi${mode === 'pose' ? ` tr-${p.act}` : ''}${p.bump && mode === 'pose' ? ' tr-bump' : ''}`}>
          {mode === 'fly' ? (
            <span className="tr-sp" style={{ width: fw, height: FLY_H }}>
              <img src={bird(p.who, 'fly_cycle')} alt="" draggable={false} style={{ width: f.n * fw, height: FLY_H, ['--tr-end' as string]: `-${f.n * fw}px`, animation: `tr-strip ${(f.n / FLY_FPS).toFixed(3)}s steps(${f.n}) infinite` }} />
            </span>
          ) : (
            <img className="tr-pose" src={bird(p.who, pose)} alt="" draggable={false} style={{ width: Math.round(pw * SC), height: Math.round(ph * SC) }} />
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────── where each beat points in the real app ───────────────────────────── */
type Tgt = { s: string; up?: string };
interface BeatUi {
  /** CSS selectors of what to light (their union is the hole) */ t: Tgt[];
  /** hole = the visitor's tap on the real element moves the tour on; vote = the app's own vote handler does; none = look only (Next) */ tap: 'hole' | 'vote' | 'none';
  guide?: Who;
}
export const BEAT_UI: Partial<Record<BeatId, BeatUi>> = {
  vote: { t: [{ s: '#totTease' }], tap: 'vote' },
  twins: { t: [{ s: '#tourResult' }], tap: 'none' },
  post: { t: [{ s: '#soiPin' }], tap: 'hole' },
  join: { t: [{ s: '.jp-row' }], tap: 'hole' },
  treasure: { t: [{ s: '[data-tab=deals]' }], tap: 'hole' },
  people: { t: [{ s: '[data-tab=people]' }], tap: 'hole' },
  ask: { t: [{ s: '.at-sw [role=tab]:nth-child(2)' }], tap: 'hole' },
  soi: { t: [{ s: '#atSoi' }], tap: 'hole', guide: 'mango' },
};
type Rect = { x: number; y: number; w: number; h: number };
const sameRect = (a: Rect | null, b: Rect | null) => (a === b) || (!!a && !!b && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1);
/** the padded union of what a beat lights, or null while it is not on screen yet */
export function readHole(ui: BeatUi, pad: number): Rect | null {
  const vw = window.innerWidth, vh = window.innerHeight;
  let u: Rect | null = null;
  for (const g of ui.t) {
    const e0 = document.querySelector(g.s) as HTMLElement | null; if (!e0) continue;
    const el = (g.up ? e0.closest(g.up) : e0) as HTMLElement | null; if (!el) continue;
    const b = el.getBoundingClientRect(); if (b.width < 4 || b.height < 4 || b.bottom < 0 || b.top > vh) continue;
    const x1 = Math.max(0, b.left), y1 = Math.max(0, b.top), x2 = Math.min(vw, b.right), y2 = Math.min(vh, b.bottom);
    u = u ? { x: Math.min(u.x, x1), y: Math.min(u.y, y1), w: Math.max(u.x + u.w, x2) - Math.min(u.x, x1), h: Math.max(u.y + u.h, y2) - Math.min(u.y, y1) } : { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  if (!u) return null;
  const x = Math.max(4, u.x - pad), y = Math.max(0, u.y - pad);
  return { x, y, w: Math.min(vw - 4, u.x + u.w + pad) - x, h: Math.min(vh, u.y + u.h + pad) - y };
}
const holePath = (r: Rect) => { const k = Math.min(20, r.h / 2, r.w / 2); return `M${r.x + k} ${r.y}h${r.w - 2 * k}a${k} ${k} 0 0 1 ${k} ${k}v${r.h - 2 * k}a${k} ${k} 0 0 1 ${-k} ${k}h${-(r.w - 2 * k)}a${k} ${k} 0 0 1 ${-k} ${-k}v${-(r.h - 2 * k)}a${k} ${k} 0 0 1 ${k} ${-k}z`; };

/** where the speech column goes: below the element, above it, or free (nothing to point at) */
export type Place = 'down' | 'up' | 'free';
export function placeFor(r: Rect | null, vh: number, needed: number): Place {
  if (!r) return 'free';
  const lowHalf = r.y + r.h / 2 > vh * 0.55;
  const down = r.y + r.h + needed <= vh - 104, up = r.y - needed >= 48;
  if (lowHalf) return up ? 'up' : down ? 'down' : 'free';
  return down ? 'down' : up ? 'up' : 'free';
}

/** the weekly prize counting up (time based, so a slow phone still finishes on time); reduced motion shows the final number at once */
function useCountUp(to: number, run: boolean, reduced: boolean): number {
  const [v, setV] = useState(reduced ? to : 0);
  useEffect(() => {
    if (!run) { setV(reduced ? to : 0); return undefined; }
    if (reduced) { setV(to); return undefined; }
    let raf = 0; const t0 = performance.now() + 350, dur = 1500;
    const step = (t: number) => { const p = Math.max(0, Math.min(1, (t - t0) / dur)); setV(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, run, reduced]);
  return v;
}

/** the rewards stop: 3 bursts, nothing else, in the empty lower half so they never sit on the words (engine shared with the week-close celebration) */
function Fireworks() {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current; if (!c) return undefined;
    let fx: Fx | null = null;
    try { fx = new Fx(c, { quiet: true }); } catch { return undefined; }   // no canvas (old webview): the dim and the number still tell it
    const f = fx;
    const t = [window.setTimeout(() => f.launch(0.25, 0.5, PALETTES[2]), 250), window.setTimeout(() => f.launch(0.76, 0.46, PALETTES[3]), 850), window.setTimeout(() => f.launch(0.5, 0.58, PALETTES[0]), 1500)];
    return () => { t.forEach((x) => window.clearTimeout(x)); f.stop(); };
  }, []);
  return <canvas className="tr-fx" ref={cv} aria-hidden="true" />;
}

/* ───────────────────────────── the stage: dim + spotlight + birds + lines ───────────────────────────── */
export function TourStage(p: { lang: string; beat: Beat; script: TourFlowId; lines: BeatLines; totalTx: string; totalN: number; onNext: () => void; onSkip: () => void; onHole: () => void; onJoinFallback: () => void; onShown: () => void }) {
  const t = tourTx(p.lang);
  const reduced = useReducedMotion();
  const ui = BEAT_UI[p.beat.id];
  const id = p.beat.id;
  const fireworks = id === 'rewards';
  const guide: Who = (ui && ui.guide) || 'kaew', other: Who = guide === 'kaew' ? 'mango' : 'kaew';
  const [vw, setVw] = useState(typeof window === 'undefined' ? 390 : window.innerWidth);
  const [vh, setVh] = useState(typeof window === 'undefined' ? 844 : window.innerHeight);
  const [hole, setHole] = useState<Rect | null>(null);
  const [gave, setGave] = useState(false);   // gave up waiting for the element: the birds hover mid-screen with the line and a Next tap
  const [stage, setStage] = useState(0);   // 0 flying, 1 the guide speaks, 2 the other bird speaks, 3 done
  const [bump, setBump] = useState(false);
  const [late, setLate] = useState(false);   // a Next tap appears for the impatient (or for a tap that never comes)
  type Lay = Record<Who, { x: number; y: number; f: 1 | -1 }>;
  const [layS, setLay] = useState<{ id: BeatId; h: Rect | null; L: Lay } | null>(null);
  const colRef = useRef<HTMLDivElement>(null);
  const gapRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const holeRef = useRef<Rect | null>(null); holeRef.current = hole;
  const cbs = useRef({ shown: p.onShown, hole: p.onHole }); cbs.current = { shown: p.onShown, hole: p.onHole };
  const stageRef = useRef(0); stageRef.current = stage;
  const timers = useRef<number[]>([]);
  const prevPos = useRef<Record<Who, Pt>>({ kaew: { x: -80, y: 160 }, mango: { x: window.innerWidth + 80, y: 170 } });

  // new beat: start over (the birds stay where they are and fly on from there). A layout effect, so it runs before any bird's landing callback of this commit.
  useLayoutEffect(() => {
    setHole(null); setGave(false); setStage(0); stageRef.current = 0; setBump(false); setLate(false);
    timers.current.forEach((x) => window.clearTimeout(x)); timers.current = [];
    const wait = ui ? window.setTimeout(() => setGave(true), id === 'join' ? 5000 : 4500) : 0;
    const lateT = window.setTimeout(() => setLate(true), id === 'hello' ? 2400 : 7000);
    return () => { window.clearTimeout(wait); window.clearTimeout(lateT); timers.current.forEach((x) => window.clearTimeout(x)); };
  }, [id]);   // eslint-disable-line react-hooks/exhaustive-deps

  // watch the live app: where the element is now (it moves while the screen loads or scrolls)
  useEffect(() => {
    if (!ui) return undefined;
    const read = () => {
      const r = readHole(ui, 6);
      setHole((o) => (sameRect(o, r) ? o : r));
      setVw(window.innerWidth); setVh(window.innerHeight);
    };
    read();
    const iv = window.setInterval(read, 150);
    window.addEventListener('resize', read);
    return () => { window.clearInterval(iv); window.removeEventListener('resize', read); };
  }, [id]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const f = () => { setVw(window.innerWidth); setVh(window.innerHeight); };
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);

  // the visitor's REAL tap on the lit element passes through to the app; then the tour moves on
  useEffect(() => {
    if (!ui || ui.tap !== 'hole') return undefined;
    let tm = 0;
    const h = (e: MouseEvent) => {
      const r = holeRef.current; if (!r) return;
      if (e.clientX >= r.x && e.clientX <= r.x + r.w && e.clientY >= r.y && e.clientY <= r.y + r.h) { window.clearTimeout(tm); tm = window.setTimeout(() => cbs.current.hole(), 320); }
    };
    document.addEventListener('click', h, true);
    return () => { document.removeEventListener('click', h, true); window.clearTimeout(tm); };
  }, [id]);   // eslint-disable-line react-hooks/exhaustive-deps

  const lines = p.lines;
  const guideLine = lines[guide], otherLine = lines[other];
  const seeking = !!ui && !hole && !gave;
  const lay = !seeking && layS && layS.id === id && layS.h === hole ? layS.L : null;   // a position measured for another beat, or for where the element used to be, is never used
  const needed = 84 + 96 + (otherLine && guideLine ? 96 : 0);
  const place: Place = ui && hole ? placeFor(hole, vh, needed) : 'free';
  const free = place === 'free';
  const beside = !free && !!otherLine && !!guideLine;   // the other bird sits beside its own line
  const showCol = !seeking;

  // measure the column (spacer + rows) and decide where each bird's feet go
  const measure = useCallback(() => {
    const gap = gapRef.current; if (!gap) return;
    const g = gap.getBoundingClientRect(); const feet = g.bottom - 3;
    let L: Lay;
    if (free) {
      const spread = fireworks ? 66 : 56;
      L = { kaew: { x: vw / 2 - spread, y: feet, f: 1 }, mango: { x: vw / 2 + spread, y: feet, f: -1 } };
    } else {
      const r = holeRef.current as Rect;
      const gx = Math.max(66, Math.min(vw - 66, r.x + r.w / 2)), gf: 1 | -1 = gx < vw / 2 ? 1 : -1;
      const row = rowRef.current ? rowRef.current.getBoundingClientRect() : null;
      const ox = beside && row ? { x: row.left + 52, y: row.bottom - 8, f: 1 as const } : { x: gx < vw / 2 ? vw - 60 : 60, y: feet, f: (gx < vw / 2 ? -1 : 1) as 1 | -1 };
      L = { kaew: { x: gx, y: feet, f: gf }, mango: ox } as Lay;
      if (guide === 'mango') L = { mango: L.kaew, kaew: L.mango };
    }
    setLay((o) => (o && o.id === id && o.h === holeRef.current && (['kaew', 'mango'] as Who[]).every((w) => Math.abs(o.L[w].x - L[w].x) < 1 && Math.abs(o.L[w].y - L[w].y) < 1 && o.L[w].f === L[w].f) ? o : { id, h: holeRef.current, L }));
  }, [free, vw, vh, beside, guide, fireworks, id]);
  useLayoutEffect(() => { if (showCol) measure(); }, [showCol, measure, hole, place, guideLine, otherLine, stage]);
  useEffect(() => {
    if (!showCol) return undefined;
    const iv = window.setInterval(measure, 200);
    try { void (document as unknown as { fonts?: { ready: Promise<unknown> } }).fonts?.ready.then(measure); } catch { /* old webview */ }
    return () => window.clearInterval(iv);
  }, [showCol, measure]);

  // the speaking order: the guide lands and speaks, then the other bird adds its tag
  const guideLanded = useCallback(() => {
    if (stageRef.current !== 0) return;
    setStage(1); stageRef.current = 1; cbs.current.shown();
    if (id === 'hello') { setBump(true); timers.current.push(window.setTimeout(() => setBump(false), 700)); }
    timers.current.push(window.setTimeout(() => setStage(2), 1300), window.setTimeout(() => setStage(3), 2900));
  }, [id]);
  useEffect(() => { if (reduced && stage > 0) setStage(3); }, [reduced, stage]);

  const epoch = `${id}`;
  const dirOf = place;
  const gPose: Pose = fireworks ? 'land' : free ? (stage === 1 ? 'talk' : 'tilt') : dirOf === 'up' ? 'point' : 'tilt';
  const gAct: Act = reduced ? 'none' : fireworks ? 'bounce' : free ? (stage === 1 ? 'hop' : 'nod') : 'bob';
  const oPose: Pose = fireworks ? 'land' : stage === 2 ? 'talk' : 'tilt';
  const oAct: Act = reduced ? 'none' : fireworks ? 'bounce' : stage === 2 ? 'hop' : 'nod';
  const aKaew = lay ? { x: lay.kaew.x, y: lay.kaew.y } : null, aMango = lay ? { x: lay.mango.x, y: lay.mango.y } : null;
  const poseOf = (w: Who) => (w === guide ? gPose : oPose), actOf = (w: Who) => (w === guide ? gAct : oAct);
  const fromOf = (w: Who): Pt => (id === 'hello' ? (w === 'kaew' ? { x: -90, y: 150 } : { x: vw + 90, y: 160 }) : prevPos.current[w]);
  useEffect(() => { if (aKaew) prevPos.current.kaew = aKaew; if (aMango) prevPos.current.mango = aMango; });

  const counted = useCountUp(p.totalN, fireworks, reduced);
  const nextOn = !!ui ? (ui.tap === 'none' ? stage >= 2 : late || gave) : (id === 'rewards' ? stage >= 2 : stage >= 1);
  const joinFall = id === 'join' && gave && !hole;
  const dim = fireworks ? 0.9 : id === 'hello' ? 0.58 : 0.9;
  const col: React.CSSProperties = free ? { top: fireworks ? 74 : 58 } : place === 'up' ? { bottom: vh - (hole as Rect).y + 2 } : { top: (hole as Rect).y + (hole as Rect).h + 2 };
  const sayCls = (on: boolean) => `tr-say${on ? ' on' : ''}`;
  const gOn = reduced ? true : stage >= 1, oOn = reduced ? true : stage >= 2;
  const nameOf = (w: Who) => <p className="tr-name" style={{ color: NAME_COLOR[w] }}>{w === 'kaew' ? t.kaew : t.mango}</p>;
  const blockers = hole && ui ? (<>
    <i className="tr-dim" style={{ left: 0, right: 0, top: 0, height: hole.y }} />
    <i className="tr-dim" style={{ left: 0, right: 0, top: hole.y + hole.h, bottom: 0 }} />
    <i className="tr-dim" style={{ left: 0, width: hole.x, top: hole.y, height: hole.h }} />
    <i className="tr-dim" style={{ left: hole.x + hole.w, right: 0, top: hole.y, height: hole.h }} />
  </>) : <i className="tr-dim" style={{ inset: 0 }} />;
  const full = `M0 0H${vw}V${vh}H0Z${hole ? holePath(hole) : ''}`;
  return (
    <div className="tr-stage" id="tourStage" role="dialog" aria-label={t.label} lang={p.lang} data-beat={id} data-script={p.script} data-place={place} data-stage={stage} data-seeking={seeking ? '1' : '0'}>
      <svg className="tr-svg" width={vw} height={vh} viewBox={`0 0 ${vw} ${vh}`} aria-hidden="true">
        <path d={full} fill={`rgba(6,6,14,${dim})`} fillRule="evenodd" />
        {hole ? <rect x={hole.x} y={hole.y} width={hole.w} height={hole.h} rx={Math.min(20, hole.h / 2)} fill="none" stroke="#FF6FB5" strokeWidth="2" /> : null}
      </svg>
      {blockers}
      {fireworks && !reduced ? <Fireworks /> : null}
      <button type="button" className="tr-skip" id="tourSkip" onClick={p.onSkip}>{t.skip}</button>
      {showCol ? (
        <div className={`tr-col${free ? ' free' : ''}`} ref={colRef} data-place={place} style={col}>
          {fireworks ? <p className="tr-count" id="tourCount" aria-label={p.totalTx}>฿{counted.toLocaleString('en-US')}</p> : null}
          <div className="tr-gap" ref={gapRef} style={{ height: 86 }} />
          {place === 'up' ? <>          {otherLine ? (
            <div className={`${sayCls(oOn)}${beside ? ' beside' : ''}`} id="tourSayO" data-who={other} ref={rowRef}>{nameOf(other)}<p className="tr-line" id="tourLineO">{otherLine}</p></div>
          ) : null}
          {guideLine ? <div className={sayCls(gOn)} id="tourSayG" data-who={guide}>{nameOf(guide)}<p className="tr-line" id="tourLineG">{guideLine}</p></div> : null}</> : <>
          {guideLine ? <div className={sayCls(gOn)} id="tourSayG" data-who={guide}>{nameOf(guide)}<p className="tr-line" id="tourLineG">{guideLine}</p></div> : null}
          {otherLine ? (
            <div className={`${sayCls(oOn)}${beside ? ' beside' : ''}`} id="tourSayO" data-who={other} ref={rowRef}>{nameOf(other)}<p className="tr-line" id="tourLineO">{otherLine}</p></div>
          ) : null}</>}
        </div>
      ) : null}
      <Bird key="kaew" who="kaew" id="kaew" at={aKaew} face={lay ? lay.kaew.f : 1} pose={poseOf('kaew')} act={actOf('kaew')} from={fromOf('kaew')} delay={guide === 'kaew' ? 0 : 140} bump={bump && !reduced} reduced={reduced} epoch={epoch} onLanded={guide === 'kaew' ? guideLanded : undefined} />
      <Bird key="mango" who="mango" id="mango" at={aMango} face={lay ? lay.mango.f : -1} pose={poseOf('mango')} act={actOf('mango')} from={fromOf('mango')} delay={guide === 'mango' ? 0 : 140} bump={bump && !reduced} reduced={reduced} epoch={epoch} onLanded={guide === 'mango' ? guideLanded : undefined} />
      {nextOn ? <button type="button" className="tr-next" id="tourNext" onClick={joinFall ? p.onJoinFallback : p.onNext}>{joinFall ? t.join : t.next}</button> : null}
      <p className="tr-sr" aria-live="polite">{[guideLine, otherLine].filter(Boolean).join(' ')}</p>
    </div>
  );
}

/** the voted card: the same card as today's This or That, with who picked the same right under the photos */
export function TourVoted(p: { lang: string; d: TotPublic; k: 'a' | 'b'; onPick: (k: 'a' | 'b') => void }) {
  const t = totTx(p.lang);
  const tw = ((p.k === 'a' ? p.d.a_tw : p.d.b_tw) || []).filter((x) => x && x.photo).slice(0, 4);
  const blurs = (p.k === 'a' ? p.d.a_blur : p.d.b_blur) || [];
  const line = (p.k === 'a' ? p.d.a_line : p.d.b_line) as keyof typeof t.line | undefined;
  return (
    <section className="t2 tr-voted" id="totTease" lang={p.lang}>
      <p className="t2-cap">{t.cap}</p>
      <h3 className="t2-q">{p.lang === 'th' ? p.d.q_th : p.d.q_en}</h3>
      <div className="t2-pair">
        {(['a', 'b'] as const).map((k) => (
          <button type="button" key={k} data-side={k} className={`t2-side${p.k === k ? ' mine' : ' tr-off'}`} aria-pressed={p.k === k} onClick={() => p.onPick(k)}>
            <img src={placeImg(k === 'a' ? p.d.a_img : p.d.b_img)} alt="" draggable={false} />
            <span className="t2-fade" aria-hidden="true" />
            <b className="t2-lab">{totLab(p.lang, p.d, k)}</b>
          </button>
        ))}
        <span className="t2-or" aria-hidden="true">{t.or}</span>
      </div>
      <div className="tr-res" id="tourResult">
        {line && t.line[line] ? <p className="tr-rl">{t.line[line]}</p> : null}
        <div className="tr-rrow">
          {tw.length ? (
            <span className="tr-twins">{tw.map((x, i) => <img key={i} src={x.photo} alt="" draggable={false} />)}</span>
          ) : <BlurRow blurs={blurs} n={4} cls="tr-blur" />}
          <span className="tr-rs">{t.same}</span>
        </div>
      </div>
    </section>
  );
}

/** the app's boot splash (#kr-boot) covers everything; the parrots fly in only after it has gone, so the arrival is actually seen (gives up after 4 s) */
function useBootGone(): boolean {
  const gone = () => typeof document === 'undefined' || !document.getElementById('kr-boot');
  const [ok, setOk] = useState(gone);
  useEffect(() => {
    if (ok) return undefined;
    let n = 0;
    const iv = window.setInterval(() => { if (gone() || n++ > 50) { window.clearInterval(iv); setOk(true); } }, 80);
    return () => window.clearInterval(iv);
  }, [ok]);
  return ok;
}

/** everything the tour draws, in one place (the app renders this once, after its own sheets) */
export function TourLayer(p: { lang: string; f: TourFlow }) {
  const { f } = p;
  const booted = useBootGone();
  if (!f.phase || !f.beat || !booted) return null;
  const lines = tourLines(p.lang, f.script, f.beat.id, { tot: f.prize.totalTx, name: f.inviteName });
  return <TourStage lang={p.lang} beat={f.beat} script={f.script} lines={lines} totalTx={f.prize.totalTx} totalN={f.prize.total}
    onNext={f.next} onSkip={f.skip} onHole={f.holeTap} onJoinFallback={f.joinFallback} onShown={() => f.bubbleShown(f.beat ? f.beat.step : 1, f.beat ? f.beat.id : 'hello')} />;
}
