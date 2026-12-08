/**
 * First-visit tour (8 Dec 2026). The parrots Kaew and Mango greet every new visitor and show them around in one-tap stops, picked by who the
 * visitor looks like (Thai / traveller, detected, never asked). One full-bleed landing, then the REAL app with a 4-stop guide.
 * See tourLogic.ts for the rules and PARROT_TOUR_BUILD.md for the design. One language at a time (EN + TH; other languages read English).
 * Colours: black, blue, pink only. No member counts anywhere. Never joke about the face check, money rules, the reveal rule, safety, looks or dating.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './tour.css';
import { totLab, totTx, BlurRow, placeImg, type TotPublic } from './tot2';
import { loadMeetFaces } from './hostLanding';
import { kxRules } from './v5Kx';
import {
  STOP_GO, detectFlow, markTourSeen, noteSoftAsk, softAskDue, tourFirstName, tourKey, tourLead, tourLog, tourPlan, tourPrize, tourSeen, tourSegment, tourStops, tourVariant,
  type Logger, type StopId, type TourFlowId, type TourGo, type TourKind, type TourLead, type TourSeg, type TourVariant,
} from './tourLogic';

export type TourInviter = { name: string; photo: string | null };
export type TourPhase = null | 'land' | 'stop' | 'ask';
export type TourEnd = { reason: 'skip' | 'later' | 'join' | 'done'; step: number; ref: string | null };

type Pr = (tot: string, top: string) => string;
type Say = string | Pr;
interface Lines { greet: { thai: string; traveller: string }; stop: Record<StopId, Say> }
const sayOf = (x: Say, tot: string, top: string) => (typeof x === 'function' ? x(tot, top) : x);

/* Mango = cheeky, teases himself and the situation, never the visitor. Kaew = warm, plain, reassuring. Neither uses ครับ/ค่ะ/จ้า.
 * No joke about the face check, money / prize rules, the reveal rule, safety, looks or dating (Mango's prize and twins lines are plain). */
const EN_LINES: Record<TourLead, Lines> = {
  kaew: {
    greet: { thai: 'Hi, I’m Kaew. Let me show you around.', traveller: 'Hi, I’m Kaew. Want a quick look around Bangkok?' },
    stop: {
      vote: 'Tap one. See who picked the same.',
      twins: 'These picked the same. Faces show after 5 messages each.',
      post: 'Your Bangkok goes here. A photo or one line.',
      prize: (t, top) => `${t} in prizes every week. Most Rings wins up to ${top}.`,
      askbkk: 'Ask BKK: ask anything about Bangkok. People who live here answer.',
      treasure: 'Treasure: trip deals for Bangkok, from the airport onward.',
      people: 'People: meet Bangkok people who like what you like.',
      soi: 'Soi: post your own question. People here answer.',
    },
  },
  mango: {
    greet: { thai: 'Mango here. Chattiest bird in Bangkok. Follow me.', traveller: 'Mango here. I know every rooftop in Bangkok. Come.' },
    stop: {
      vote: 'Pick one. I’d guess for you, but I’m just a bird.',
      twins: 'Same pick as you. Faces show after 5 messages each.',
      post: 'Your Bangkok goes here. One photo, one line. Even I could.',
      prize: (t, top) => `Serious one: ${t} in prizes every week. Top spot gets up to ${top}.`,
      askbkk: 'Ask BKK: locals answer anything. Me, I only know rooftops.',
      treasure: 'Treasure: trip deals from the airport on. I only hoard seeds.',
      people: 'People: real Bangkok people. Better company than me.',
      soi: 'Soi: ask your own question. Someone will answer. Maybe me.',
    },
  },
};
const TH_LINES: Record<TourLead, Lines> = {
  kaew: {
    greet: { thai: 'สวัสดี เราแก้วเอง เดี๋ยวพาดูรอบ ๆ นะ', traveller: 'สวัสดี เราแก้วเอง อยากดูกรุงเทพฯ แบบเร็ว ๆ ไหม' },
    stop: {
      vote: 'แตะเลือกหนึ่งข้อ แล้วดูว่าใครเลือกเหมือนกัน',
      twins: 'คนเหล่านี้เลือกเหมือนกัน เห็นหน้ากันเมื่อคุยครบคนละ 5 ข้อความ',
      post: 'กรุงเทพฯ ของคุณลงตรงนี้ จะรูปหรือข้อความสั้น ๆ ก็ได้',
      prize: (t, top) => `รางวัลรวม ${t} ทุกสัปดาห์ ใครได้ริงมากสุดรับสูงสุด ${top}`,
      askbkk: 'Ask BKK ถามอะไรเกี่ยวกับกรุงเทพฯ ก็ได้ คนที่อยู่ที่นี่ตอบให้',
      treasure: 'Treasure รวมดีลทริปกรุงเทพฯ ตั้งแต่สนามบินเป็นต้นไป',
      people: 'People พบคนกรุงเทพฯ ที่ชอบอะไรคล้ายกับคุณ',
      soi: 'Soi ลงคำถามของคุณเองได้ คนที่นี่มาตอบให้',
    },
  },
  mango: {
    greet: { thai: 'มะม่วงเอง นกพูดมากที่สุดในกรุงเทพฯ ตามมาเลย', traveller: 'มะม่วงเอง รู้จักดาดฟ้าทั่วกรุงเทพฯ ตามมาเลย' },
    stop: {
      vote: 'เลือกมาสักข้อ จะเดาให้ก็ได้นะ แต่เราเป็นแค่นก',
      twins: 'เลือกเหมือนกัน เห็นหน้ากันเมื่อคุยครบคนละ 5 ข้อความ',
      post: 'กรุงเทพฯ ของคุณลงตรงนี้ รูปเดียวประโยคเดียว นกอย่างเรายังทำได้',
      prize: (t, top) => `เรื่องจริงจัง รางวัลรวม ${t} ทุกสัปดาห์ อันดับ 1 รับสูงสุด ${top}`,
      askbkk: 'Ask BKK คนในพื้นที่ตอบได้ทุกเรื่อง ส่วนเรารู้จักแค่ดาดฟ้า',
      treasure: 'Treasure ดีลทริปตั้งแต่สนามบิน ส่วนเราสะสมได้แค่เมล็ดพืช',
      people: 'People คนกรุงเทพฯ ตัวจริง คุยสนุกกว่านกอย่างเราแน่นอน',
      soi: 'Soi ถามคำถามของตัวเองได้ เดี๋ยวมีคนตอบ อาจจะเป็นเรา',
    },
  },
};

const TX = {
  en: {
    by: (n: string) => `${n} invited you 💗`, prizeIn: 'in prizes every week', line: 'Post your Bangkok · vote · meet people who pick like you',
    tH: 'Bangkok, with people who live here', tLine: 'Trip deals · local people · ask anything',
    look: 'Take a look', skip: 'Skip', next: 'Next', gotIt: 'Got it',
    s1done: 'Saved. These people picked the same.', chip: (t: string) => `${t} this week`,
    askH: (t: string) => `Save your vote and join this week’s ${t} race`, askS: 'Free · 1 minute', join: 'Join', later: 'Later', step: (n: number, of: number) => `Step ${n} of ${of}`,
    askHT: 'Join free to save your deals and ask Bangkok anything',
    logo: 'กริ๊ง! Kring', kaew: 'Kaew', mango: 'Mango',
  },
  th: {
    by: (n: string) => `${n} ชวนคุณมา 💗`, prizeIn: 'รางวัลทุกสัปดาห์', line: 'โพสต์กรุงเทพฯ ของคุณ · โหวต · เจอคนที่เลือกเหมือนกัน',
    tH: 'กรุงเทพฯ กับคนที่อยู่ที่นี่จริง', tLine: 'ดีลทริป · คนท้องถิ่น · ถามได้ทุกเรื่อง',
    look: 'ดูเลย', skip: 'ข้าม', next: 'ถัดไป', gotIt: 'เข้าใจแล้ว',
    s1done: 'บันทึกแล้ว คนเหล่านี้เลือกเหมือนคุณ', chip: (t: string) => `สัปดาห์นี้ ${t}`,
    askH: (t: string) => `เก็บโหวตของคุณ แล้วร่วมชิงรางวัล ${t} ของสัปดาห์นี้`, askS: 'ฟรี · 1 นาที', join: 'สมัคร', later: 'ไว้ทีหลัง', step: (n: number, of: number) => `ขั้นที่ ${n} จาก ${of}`,
    askHT: 'สมัครฟรี เก็บดีลของคุณ และถามอะไรเกี่ยวกับกรุงเทพฯ ก็ได้',
    logo: 'กริ๊ง!', kaew: 'แก้ว', mango: 'มะม่วง',
  },
};
export const tourTx = (lang: string) => (lang === 'th' ? TX.th : TX.en);
/** what the lead parrot says: the greeting for the flow, or the bubble of a stop */
export const tourSay = (lang: string, lead: TourLead, what: StopId | 'greet', flow: TourFlowId, tot = '฿3,000', top = '฿1,200'): string => {
  const L = (lang === 'th' ? TH_LINES : EN_LINES)[lead];
  return what === 'greet' ? L.greet[flow] : sayOf(L.stop[what], tot, top);
};
const base = () => ((import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL) || '/';

/* ───────────────────────────── the flow (state machine) ───────────────────────────── */
export interface TourFlowArgs {
  live: boolean; ready: boolean; signedIn: boolean; hasSession: boolean; log: Logger; totPub: TotPublic | null;
  /** the app language (th = Thai, anything else reads English) */ lang: string;
  /** put the real app on this screen (Ask BKK, Soi thread, Soi questions, Treasure, People) */ onGo: (where: Exclude<TourGo, null>) => void;
  /** open the existing sign-up */ onJoin: () => void;
  /** the tour is over (any reason): the app goes back to its feed and can show the inviter's latest post first */ onEnd: (e: TourEnd) => void;
}
export function useTourFlow(a: TourFlowArgs) {
  const [phase, setPhase] = useState<TourPhase>(null);
  const [kind, setKind] = useState<TourKind>('cold');
  const [flow, setFlow] = useState<TourFlowId>('thai');
  const [lead, setLead] = useState<TourLead>('kaew');
  const [seg, setSeg] = useState<TourSeg>('thai');
  const [idx, setIdx] = useState(0);
  const [inviter, setInviter] = useState<TourInviter | null>(null);
  const [voted, setVoted] = useState<'a' | 'b' | null>(null);
  const [rules, setRules] = useState<Record<string, number> | null>(null);
  const [faces, setFaces] = useState<string[]>([]);
  const refRef = useRef<string | null>(null);
  const varRef = useRef<TourVariant>('c');
  const ctxRef = useRef<{ seg: TourSeg; lead: TourLead; flow: TourFlowId }>({ seg: 'thai', lead: 'kaew', flow: 'thai' });
  const A = useRef(a); A.current = a;
  const done = useRef(false);
  const stops = useMemo(() => tourStops(flow, lead), [flow, lead]);
  const total = stops.length;
  const stop: StopId | null = phase === 'stop' ? stops[idx] || null : null;

  const ev = useCallback((e: Parameters<typeof tourLog>[1], n?: number, extra?: string) => {
    const c = ctxRef.current;
    tourLog(A.current.log, e, { v: varRef.current, ref: refRef.current, n, extra: `seg=${c.seg};lead=${c.lead}${extra ? `;${extra}` : ''}` });
  }, []);
  const prize = useMemo(() => tourPrize(rules), [rules]);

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
    if (v === 'b' && !seen) { markTourSeen(key); tourLog(A.current.log, 'tour_land_view', { v, ref }); }   // variant B = today's landing, counted the same way
    claimed.current = !!plan;
    if (!plan) return false;
    markTourSeen(key);   // once only: counted when it opens, so a reload never shows it twice
    const ld = tourLead(fl), sg = tourSegment(plan === 'invite', fl);
    ctxRef.current = { seg: sg, lead: ld, flow: fl };
    setKind(plan); setInviter(plan === 'invite' ? inv : null); setFlow(fl); setLead(ld); setSeg(sg); setIdx(0); setPhase('land');
    void kxRules().then((r) => setRules(r)).catch(() => undefined);
    if (plan === 'cold') void loadMeetFaces().then((m) => setFaces(m.slice(0, 3).map((x) => x.photo))).catch(() => undefined);
    tourLog(A.current.log, 'tour_land_view', { v, ref, extra: `k=${plan};seg=${sg};lead=${ld}` });
    ev('tour_segment', undefined, `flow=${fl}`);
    ev('tour_lead');
    return true;
  }, [ev]);

  const finish = useCallback((reason: TourEnd['reason'], step: number) => {
    if (done.current) return;
    done.current = true;
    setPhase(null);
    A.current.onEnd({ reason, step, ref: refRef.current });
  }, []);

  const goTo = (i: number) => {
    if (i >= stops.length) { toAsk(); return; }
    const w = STOP_GO[stops[i]];
    if (w) A.current.onGo(w);
    setIdx(i); setPhase('stop');
  };
  const look = () => { ev('tour_take_look'); const w = STOP_GO[stops[0]] || 'ask'; A.current.onGo(w); setIdx(0); setPhase('stop'); };
  /** Skip on any screen: the app simply continues as it is today. n = stops done + 1 (0 on the landing) */
  const skip = () => { const n = phase === 'land' ? 0 : phase === 'stop' ? idx + 1 : total + 1; ev('tour_skip', n); finish('skip', phase === 'land' ? 0 : Math.min(n, total)); };
  const toAsk = () => {
    if (!softAskDue()) { finish('done', total); return; }
    setPhase('ask'); noteSoftAsk(); ev(`tour_step_${Math.min(total + 1, 5)}` as 'tour_step_5', total + 1); ev('soft_ask_view', total + 1);
  };
  const next = () => { if (phase === 'stop') goTo(idx + 1); };
  const join = () => { ev('join_click', total + 1, 's=ask'); done.current = true; setPhase(null); A.current.onJoin(); A.current.onEnd({ reason: 'join', step: total + 1, ref: refRef.current }); };
  const later = () => { ev('later_click', total + 1); finish('later', total + 1); };
  /** the vote: shows who picked the same, and the guide moves to the stop that explains it */
  const vote = (k: 'a' | 'b') => {
    if (!voted) ev('tour_vote', idx + 1, `side=${k}`);
    setVoted(k);
    if (stop === 'vote' && stops[idx + 1] === 'twins') setIdx(idx + 1);
  };
  /** the bubble of this stop is on screen (once per stop) */
  const firedStep = useRef<Record<string, boolean>>({});
  const bubbleShown = useCallback((n: number, id: string) => {
    if (firedStep.current[`b${n}`]) return;
    firedStep.current[`b${n}`] = true;
    ev('bubble_view', n, `s=${id}`);
  }, [ev]);
  // step events fire once per stop
  useEffect(() => {
    if (phase === 'stop' && stop && !firedStep.current[`s${idx}`]) { firedStep.current[`s${idx}`] = true; ev(`tour_step_${idx + 1}` as 'tour_step_1', idx + 1, `s=${stop}`); }
  }, [phase, idx, stop, ev]);
  // a sign-in that lands while the tour is open ends it quietly
  useEffect(() => { if ((a.signedIn || a.hasSession) && phase) { done.current = true; setPhase(null); } }, [a.signedIn, a.hasSession, phase]);

  const joinSheetOpened = useCallback(() => {
    if (varRef.current !== 'b') return;
    tourLog(A.current.log, 'join_click', { v: 'b', ref: refRef.current, extra: 's=sheet' });
  }, []);

  return { phase, kind, flow, lead, seg, idx, stops, stop, total, inviter, voted, faces, prize, claim, look, skip, next, join, later, vote, bubbleShown, joinSheetOpened, variant: varRef };
}
export type TourFlow = ReturnType<typeof useTourFlow>;

/* ───────────────────────────── the parrots (sprite strips from public/luck, moved with transforms only) ───────────────────────────── */
type Anim = 'fly_in' | 'fly_cycle' | 'land' | 'idle_turn';
const SHEET: Record<Anim, { n: number; w: number; h: number }> = { fly_in: { n: 18, w: 136, h: 136 }, fly_cycle: { n: 27, w: 136, h: 136 }, land: { n: 17, w: 136, h: 136 }, idle_turn: { n: 60, w: 80, h: 104 } };
/** which way each bird faces in its strips (same as the luck card): Kaew's fly/land strips are mirrored, Mango's idle strip is mirrored */
const FLIP: Record<TourLead, { fly: boolean; idle: boolean }> = { kaew: { fly: true, idle: false }, mango: { fly: false, idle: true } };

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

/** one strip, played with a stepped transform (no layout, no repaint of the page) */
function Sprite({ who, a, h, loop, dur, flip }: { who: TourLead; a: Anim; h: number; loop?: boolean; dur: number; flip: boolean }) {
  const S = SHEET[a], sc = h / S.h, w = Math.round(S.w * sc), full = S.n * S.w * sc, end = loop ? full : (S.n - 1) * S.w * sc;
  return (
    <span className="tr-sp" style={{ width: w, height: h, transform: flip ? 'scaleX(-1)' : undefined }} aria-hidden="true">
      <img src={`${base()}luck/${who}_${a}.webp`} alt="" draggable={false} decoding="async"
        style={{ width: full, height: h, ['--tr-end' as string]: `-${end}px`, animationDuration: `${dur}s`, animationTimingFunction: `steps(${loop ? S.n : S.n - 1})`, animationIterationCount: loop ? 'infinite' : 1 }} />
    </span>
  );
}
/** the bird that sits on the top edge of a bubble (idle strip; one still picture under reduced motion) */
export function PerchBird({ who, reduced, h = 66 }: { who: TourLead; reduced: boolean; h?: number }) {
  return (
    <span className="tr-bp" data-who={who} aria-hidden="true">
      {reduced
        ? <img className="tr-still" src={`${base()}media/bot/${who}-192.webp`} alt="" draggable={false} style={{ height: h, width: h }} />
        : <Sprite who={who} a="idle_turn" h={h} loop dur={4} flip={FLIP[who].idle} />}
    </span>
  );
}
/** the lead bird flies in (strips: fly, cycle, land), then perches like PerchBird. The other one only peeks in. */
function LandBird({ who, reduced, onLanded }: { who: TourLead; reduced: boolean; onLanded: () => void }) {
  const [st, setSt] = useState<'fly' | 'cycle' | 'land' | 'idle'>(reduced ? 'idle' : 'fly');
  const cb = useRef(onLanded); cb.current = onLanded;
  useEffect(() => {
    if (reduced) { cb.current(); return undefined; }
    const t = [window.setTimeout(() => setSt('cycle'), 600), window.setTimeout(() => setSt('land'), 1000), window.setTimeout(() => { setSt('idle'); cb.current(); }, 1900)];
    return () => t.forEach((x) => window.clearTimeout(x));
  }, [reduced]);
  const f = FLIP[who];
  if (st === 'idle') return <PerchBird who={who} reduced={reduced} h={84} />;
  return (
    <span className="tr-bp tr-fly" data-who={who} aria-hidden="true">
      {st === 'fly' ? <Sprite who={who} a="fly_in" h={110} dur={0.6} flip={f.fly} /> : st === 'cycle' ? <Sprite who={who} a="fly_cycle" h={110} loop dur={0.9} flip={f.fly} /> : <Sprite who={who} a="land" h={110} dur={0.9} flip={f.fly} />}
    </span>
  );
}

/* ───────────────────────────── screens ───────────────────────────── */
const Face = ({ photo, name, cls }: { photo: string | null; name: string; cls: string }) =>
  photo ? <img className={cls} src={photo} alt="" draggable={false} /> : <span className={`${cls} tr-ph`} aria-hidden="true">{[...name][0] || '•'}</span>;

export function TourLanding(p: { lang: string; kind: TourKind; flow: TourFlowId; lead: TourLead; inviter: TourInviter | null; faces: string[]; totalTx: string; onLook: () => void; onSkip: () => void; onBubble: () => void }) {
  const t = tourTx(p.lang);
  const name = p.inviter ? tourFirstName(p.inviter.name) : '';
  const sky = `${base()}media/board/skyline.jpg`;
  const reduced = useReducedMotion();
  const other: TourLead = p.lead === 'kaew' ? 'mango' : 'kaew';
  const [said, setSaid] = useState(false);
  const cb = useRef(p.onBubble); cb.current = p.onBubble;
  const landed = useCallback(() => { setSaid(true); cb.current(); }, []);
  // a visitor who is not an invite visitor and is a traveller gets no prize headline (the prize race is for Thai visitors); invite landings keep the ฿3,000
  const prizeless = p.kind !== 'invite' && p.flow === 'traveller';
  const say = tourSay(p.lang, p.lead, 'greet', p.flow);
  return (
    <div className="tr-land" id="tourLand" role="dialog" aria-modal="true" aria-labelledby="trH" lang={p.lang} data-kind={p.kind} data-flow={p.flow} data-lead={p.lead}
      onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <img className="tr-bg" src={sky} alt="" draggable={false} />
      <span className="tr-shade" aria-hidden="true" />
      <p className="tr-logo" aria-hidden="true">{t.logo}</p>
      <div className="tr-sayw" data-who={p.lead}>
        <div className={`tr-say${said ? ' on' : ''}`} id="tourGreet" data-who={p.lead} role="status" aria-live="polite">
          <p className="tr-tt" id="tourGreetText">{said ? say : '\u00a0'}</p>
        </div>
        <LandBird who={p.lead} reduced={reduced} onLanded={landed} />
      </div>
      <span className="tr-peek" data-who={other} aria-hidden="true"><img src={`${base()}media/bot/${other}-192.webp`} alt="" draggable={false} /></span>
      <div className="tr-mid">
        {p.kind === 'invite' && p.inviter ? (
          <div className="tr-who">
            <Face photo={p.inviter.photo} name={name} cls="tr-face" />
            <p className="tr-by" id="trH">{t.by(name)}</p>
          </div>
        ) : p.faces.length >= 3 ? (
          <div className="tr-faces" aria-hidden="true">{p.faces.slice(0, 3).map((f, i) => <img key={i} src={f} alt="" draggable={false} />)}</div>
        ) : null}
        {prizeless ? (
          <h1 className="tr-hl" id="trH">{t.tH}</h1>
        ) : (
          <h1 className="tr-prize" id={p.kind === 'invite' ? undefined : 'trH'}><b>{p.totalTx}</b><span>{t.prizeIn}</span></h1>
        )}
        <p className="tr-line">{prizeless ? t.tLine : t.line}</p>
      </div>
      <div className="tr-foot">
        <button type="button" className="tr-go" id="tourLook" onClick={p.onLook}>{t.look}</button>
        <button type="button" className="tr-skip" id="tourSkip" onClick={p.onSkip}>{t.skip}</button>
      </div>
    </div>
  );
}

/** the voted card: the same card as today's This or That, with who picked the same right under the photos */
export function TourVoted(p: { lang: string; d: TotPublic; k: 'a' | 'b'; onPick: (k: 'a' | 'b') => void }) {
  const t = totTx(p.lang), tt = tourTx(p.lang);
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
      <p className="tr-sr" aria-live="polite">{tt.s1done}</p>
    </section>
  );
}

/** the prize chip: signed-out phones have no Rings chip of their own, so the guide shows one (stop 2) */
export function TourChip(p: { lang: string; totalTx: string }) {
  const t = tourTx(p.lang);
  return (
    <div className="tr-chip" id="tourChip" aria-hidden="true">
      <span className="tr-rings"><i /><i /></span>
      <b>{t.chip(p.totalTx)}</b>
    </div>
  );
}

/** where each stop points in the real app (CSS selectors; `up` = the parent to light, `n` = how many matches) */
type Tgt = { s: string; up?: string; n?: number };
interface StopUi { t: Tgt[]; interactive?: boolean; chip?: boolean }
export const STOP_UI: Record<StopId, StopUi> = {
  vote: { t: [{ s: '#totTease' }], interactive: true },
  twins: { t: [{ s: '#tourResult' }] },
  post: { t: [{ s: '#soiPin' }] },
  prize: { t: [], chip: true },
  askbkk: { t: [{ s: '.at-sw [role=tab]:nth-child(2)' }, { s: '[data-ask-id]', up: 'article' }] },
  treasure: { t: [{ s: '.tvx7-hero' }, { s: '[data-tab=deals]' }] },
  people: { t: [{ s: '.pcard', n: 2 }, { s: '[data-tab=people]' }] },
  soi: { t: [{ s: '#soiAskBtn', up: '.soi-comp' }] },
};
type Rect = { x: number; y: number; w: number; h: number };
const sameRects = (a: Rect[] | null, b: Rect[]) => !!a && a.length === b.length && a.every((r, i) => Math.abs(r.x - b[i].x) < 1 && Math.abs(r.y - b[i].y) < 1 && Math.abs(r.w - b[i].w) < 1 && Math.abs(r.h - b[i].h) < 1);
function readRects(ui: StopUi, pad: number): Rect[] | null {
  const vw = window.innerWidth, vh = window.innerHeight, out: Rect[] = [];
  for (let i = 0; i < ui.t.length; i++) {
    const g = ui.t[i];
    const els = Array.from(document.querySelectorAll(g.s)).slice(0, g.n || 1) as HTMLElement[];
    let u: Rect | null = null;
    for (const e0 of els) {
      const el = (g.up ? e0.closest(g.up) : e0) as HTMLElement | null; if (!el) continue;
      const b = el.getBoundingClientRect(); if (b.width < 4 || b.height < 4 || b.bottom < 0 || b.top > vh) continue;
      const x1 = Math.max(0, b.left), y1 = Math.max(0, b.top), x2 = Math.min(vw, b.right), y2 = Math.min(vh, b.bottom);
      u = u ? { x: Math.min(u.x, x1), y: Math.min(u.y, y1), w: Math.max(u.x + u.w, x2) - Math.min(u.x, x1), h: Math.max(u.y + u.h, y2) - Math.min(u.y, y1) } : { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    }
    if (!u) { if (i === 0) return null; continue; }   // the first target must be there; a second one that is off screen is simply left out
    out.push({ x: Math.max(4, u.x - pad), y: Math.max(0, u.y - pad), w: Math.min(vw - 8, u.w + pad * 2), h: u.h + pad * 2 });
  }
  return out;
}
const holePath = (r: Rect) => { const k = Math.min(22, r.h / 2, r.w / 2); return `M${r.x + k} ${r.y}h${r.w - 2 * k}a${k} ${k} 0 0 1 ${k} ${k}v${r.h - 2 * k}a${k} ${k} 0 0 1 ${-k} ${k}h${-(r.w - 2 * k)}a${k} ${k} 0 0 1 ${-k} ${-k}v${-(r.h - 2 * k)}a${k} ${k} 0 0 1 ${k} ${-k}z`; };

/**
 * One stop: the screen is dimmed except the lit holes, the lead parrot perches on the bubble's top edge. Only the vote stop keeps its hole tappable
 * (the real card); every other stop is look-only. A target that never shows up (no question today, Soi off) skips the stop by itself.
 */
export function TourSpot(p: { lang: string; stop: StopId; lead: TourLead; text: string; step: number; total: number; canNext: boolean; nextLabel: string; onNext: () => void; onSkip: () => void; onShown: () => void }) {
  const t = tourTx(p.lang);
  const ui = STOP_UI[p.stop];
  const reduced = useReducedMotion();
  const [rs, setRs] = useState<Rect[] | null>(null);
  const [vh, setVh] = useState(typeof window === 'undefined' ? 844 : window.innerHeight);
  const [vw, setVw] = useState(typeof window === 'undefined' ? 390 : window.innerWidth);
  const cbs = useRef({ next: p.onNext, shown: p.onShown }); cbs.current = { next: p.onNext, shown: p.onShown };
  useLayoutEffect(() => {
    let dead = false, t0 = Date.now();
    const read = () => {
      if (dead) return;
      let r: Rect[] | null;
      if (ui.chip) { const el = document.querySelector('#tourChip') as HTMLElement | null; const b = el?.getBoundingClientRect(); r = b && b.width > 4 ? [{ x: b.left, y: b.top, w: b.width, h: b.height }] : null; }
      else r = readRects(ui, p.stop === 'vote' || p.stop === 'twins' ? 6 : 5);
      if (r) setRs((o) => (sameRects(o, r as Rect[]) ? o : r));
      else if (Date.now() - t0 > 4500) { dead = true; cbs.current.next(); return; }   // nothing to point at: skip this stop
      setVh(window.innerHeight); setVw(window.innerWidth);
    };
    read();
    const id = window.setInterval(read, 200);
    window.addEventListener('resize', read);
    return () => { dead = true; window.clearInterval(id); window.removeEventListener('resize', read); };
  }, [p.stop]);   // eslint-disable-line react-hooks/exhaustive-deps
  const shown = !!rs;
  useEffect(() => { if (shown) cbs.current.shown(); }, [shown, p.stop]);
  if (!rs) return null;
  const pr = rs[0], perch = 58;
  const below = pr.y + pr.h + perch + 150 < vh && !ui.chip;
  const tip: React.CSSProperties = below ? { top: pr.y + pr.h + perch } : { bottom: Math.max(12, vh - pr.y + perch) };
  const holes = ui.chip ? [] : rs;
  const full = `M0 0H${vw}V${vh}H0Z${holes.map(holePath).join('')}`;
  return (
    <div className="tr-spot" id="tourSpot" role="dialog" aria-label={p.text} lang={p.lang} data-stop={p.stop} data-step={p.step} data-lead={p.lead}>
      <svg className="tr-svg" width={vw} height={vh} viewBox={`0 0 ${vw} ${vh}`} aria-hidden="true">
        <path d={full} fill="rgba(6,6,14,.74)" fillRule="evenodd" />
        {holes.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx={Math.min(22, r.h / 2)} fill="none" stroke="#FF6FB5" strokeWidth="2" />)}
      </svg>
      {ui.interactive ? (<>
        <i className="tr-dim" style={{ left: 0, right: 0, top: 0, height: pr.y }} />
        <i className="tr-dim" style={{ left: 0, right: 0, top: pr.y + pr.h, bottom: 0 }} />
        <i className="tr-dim" style={{ left: 0, width: pr.x, top: pr.y, height: pr.h }} />
        <i className="tr-dim" style={{ left: pr.x + pr.w, right: 0, top: pr.y, height: pr.h }} />
      </>) : <i className="tr-dim" style={{ inset: 0 }} />}
      <div className="tr-tip" style={tip} data-who={p.lead}>
        <PerchBird who={p.lead} reduced={reduced} />
        <p className="tr-tt" id="tourTip">{p.text}</p>
        <div className="tr-tf">
          <span className="tr-dots" role="img" aria-label={t.step(p.step, p.total)}>{Array.from({ length: p.total }, (_, i) => i + 1).map((n) => <i key={n} className={n === p.step ? 'on' : n < p.step ? 'ok' : ''} />)}</span>
          <button type="button" className="tr-tskip" id="tourSpotSkip" onClick={p.onSkip}>{t.skip}</button>
          {p.canNext ? <button type="button" className="tr-tnext" id="tourNext" onClick={p.onNext}>{p.nextLabel}</button> : null}
        </div>
      </div>
    </div>
  );
}

/** the soft ask. "Later" is a quiet text link, never a second button. The lead parrot sits on the sheet. Travellers get no prize line. */
export function TourAsk(p: { lang: string; flow: TourFlowId; lead: TourLead; total: number; totalTx: string; onJoin: () => void; onLater: () => void }) {
  const t = tourTx(p.lang);
  const reduced = useReducedMotion();
  const trav = p.flow === 'traveller';
  const h = trav ? t.askHT : t.askH(p.totalTx);
  const i = trav ? -1 : h.indexOf(p.totalTx);
  const n = p.total + 1;
  return (
    <div className="tr-askw" id="tourAskWrap" lang={p.lang} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <span className="tr-askshade" aria-hidden="true" onClick={p.onLater} />
      <div className="tr-ask" id="tourAsk" role="dialog" aria-modal="true" aria-labelledby="trAskH" data-who={p.lead}>
        <PerchBird who={p.lead} reduced={reduced} h={64} />
        <span className="tr-dots" role="img" aria-label={t.step(n, n)}>{Array.from({ length: n }, (_, k) => k + 1).map((k) => <i key={k} className={k === n ? 'on' : 'ok'} />)}</span>
        <h2 id="trAskH">{i >= 0 ? <>{h.slice(0, i)}<b>{p.totalTx}</b>{h.slice(i + p.totalTx.length)}</> : h}</h2>
        <p className="tr-as">{t.askS}</p>
        <button type="button" className="tr-go" id="tourJoin" onClick={p.onJoin}>{t.join}</button>
        <button type="button" className="tr-later" id="tourLater" onClick={p.onLater}>{t.later}</button>
      </div>
    </div>
  );
}

/** everything the tour draws, in one place (the app renders this once, after its own sheets) */
export function TourLayer(p: { lang: string; f: TourFlow }) {
  const { f } = p;
  const t = tourTx(p.lang);
  if (!f.phase) return null;
  if (f.phase === 'land') return <TourLanding lang={p.lang} kind={f.kind} flow={f.flow} lead={f.lead} inviter={f.inviter} faces={f.faces} totalTx={f.prize.totalTx} onLook={f.look} onSkip={f.skip} onBubble={() => f.bubbleShown(0, 'greet')} />;
  if (f.phase === 'stop' && f.stop) {
    const id = f.stop, last = f.idx === f.total - 1;
    const text = tourSay(p.lang, f.lead, id, f.flow, f.prize.totalTx, f.prize.topTx);
    return (<>
      {id === 'prize' ? <TourChip lang={p.lang} totalTx={f.prize.totalTx} /> : null}
      <TourSpot key={f.idx} lang={p.lang} stop={id} lead={f.lead} text={text} step={f.idx + 1} total={f.total} canNext={id !== 'vote'} nextLabel={last ? t.gotIt : t.next}
        onNext={f.next} onSkip={f.skip} onShown={() => f.bubbleShown(f.idx + 1, id)} />
    </>);
  }
  return <TourAsk lang={p.lang} flow={f.flow} lead={f.lead} total={f.total} totalTx={f.prize.totalTx} onJoin={f.join} onLater={f.later} />;
}
