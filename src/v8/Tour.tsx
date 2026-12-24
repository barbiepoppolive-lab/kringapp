/**
 * First-visit tour (rebuilt 8 Dec 2026): REAL-TIME HAND-GUIDING. The parrots Kaew and Mango are both on screen for every new visitor. The guiding
 * bird FLIES to the live element in the real app (tab, tile, button), lands next to it, a spotlight lights only that element, and the visitor's
 * REAL tap does the real thing, then the tour moves on. Rewards stop = the real first prize week + fireworks. v3: birds perch on a power line, words pop out of the beak, Mango's memes. Stage: TourStage.tsx, script: tourScript.ts.
 * Rules and flows: tourLogic.ts. One language at a time (Thai mode Thai only, everything else English). Birds never use ครับ/ค่ะ/จ้า.
 * Art: public/media/parrots (all images face RIGHT, mirrored with scaleX(-1) to face left). Colours: black, blue, pink only. No member counts.
 */
import { tx } from './tx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './tour.css';
import { totLab, totTx, BlurRow, placeImg, type TotPublic } from './tot2';
import { kxRules } from './v5Kx';
import {
  beatsFor, tourInviteName, TOUR_STEPS, detectFlow, markTourSeen, tourKey, tourLog, tourPlan, cameForToday, tourPrize, tourScript, tourSeen, tourSegment, tourVariant,
  type Beat, type Logger, type TourFlowId, type TourKind, type TourSeg, type TourVariant,
} from './tourLogic';

export type TourInviter = { name: string; photo: string | null };
export type TourPhase = null | 'hello' | 'stop';
export type TourEnd = { reason: 'skip' | 'join'; step: number; ref: string | null };
export type { Who } from './tourScript';

import { tourTx, TourStage, BEAT_UI, readHole, placeFor, useReducedMotion, preloadParrots, type Place } from './TourStage';
import { tourUtts, tourLines, type Utt } from './tourScript';
import { loadWall } from './tourWall';
export { tourTx, TourStage, BEAT_UI, readHole, placeFor, useReducedMotion, tourLines, tourUtts };
export type { Place, Utt };

/** 9 Dec (tour5): the page the tour opens arrives as if the visitor had tapped the tab: the tab bar button pops, the page fades and slides in (no motion with reduced motion: tour.css) */
export function tourPageIn(tab: string): void {
  if (typeof document === 'undefined') return;
  const run = () => {
    try {
      const scr = document.querySelector('.v8-screen.active') as HTMLElement | null;
      const btn = document.querySelector(`.dock [data-tab="${tab}"]`) as HTMLElement | null;
      for (const el of [scr, btn]) if (el) { el.classList.remove('tr-pgin', 'tr-tapped'); }
      if (scr) { void scr.offsetWidth; scr.classList.add('tr-pgin'); window.setTimeout(() => scr.classList.remove('tr-pgin'), 900); }
      if (btn) { void btn.offsetWidth; btn.classList.add('tr-tapped'); window.setTimeout(() => btn.classList.remove('tr-tapped'), 620); }
    } catch { /* decoration only */ }
  };
  window.requestAnimationFrame(() => window.requestAnimationFrame(run));
}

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
  const beats = useMemo(() => beatsFor(script, kind), [script, kind]);
  const beat: Beat | null = phase ? beats[idx] || null : null;
  const total = TOUR_STEPS;

  const ev = useCallback((e: Parameters<typeof tourLog>[1], n?: number, extra?: string) => {
    const c = ctxRef.current;
    tourLog(A.current.log, e, { v: varRef.current, ref: refRef.current, n, extra: `seg=${c.seg}${extra ? `;${extra}` : ''}` });
  }, []);
  const prize = useMemo(() => tourPrize(rules), [rules]);
  const inviteName = inviter ? tourInviteName(inviter.name, a.lang) : seg === 'invite' ? 'Fah' : '';   // ?tourseg=invite with no real inviter is a preview: any friendly first name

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
    const plan = tourPlan({ signedIn: A.current.signedIn, hasSession: A.current.hasSession, ref: ref || '', inviterOk: !!(inv && inv.name), variant: v, seen, blocked: cameForToday });
    if (v === 'b' && !seen) { markTourSeen(key); tourLog(A.current.log, 'tour_land_view', { v, ref }); }   // variant B = today's app, counted the same way
    claimed.current = !!plan;
    if (!plan) return false;
    markTourSeen(key);   // once only: counted when it opens, so a reload never shows it twice
    const sg = tourSegment(plan === 'invite', fl), sc = tourScript(sg, fl);
    ctxRef.current = { seg: sg, flow: sc };
    preloadParrots(); void loadWall();   // the sprite of real face-checked members for the People step
    setKind(plan); setInviter(plan === 'invite' ? inv : null); setScript(sc); setSeg(sg); setIdx(0); setPhase('hello');
    { const b0 = beatsFor(sc, plan)[0]; if (b0 && b0.go) A.current.onGo(b0.go); }   // 13 Dec: step 1 opens its own page (the real faces wall)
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

/** the voted card: the same card as today's This or That, with who picked the same right under the photos */
export function TourVoted(p: { lang: string; d: TotPublic; k: 'a' | 'b'; onPick: (k: 'a' | 'b') => void }) {
  const t = totTx(p.lang);
  const tw = ((p.k === 'a' ? p.d.a_tw : p.d.b_tw) || []).filter((x) => x && x.photo).slice(0, 4);
  const blurs = (p.k === 'a' ? p.d.a_blur : p.d.b_blur) || [];
  const line = (p.k === 'a' ? p.d.a_line : p.d.b_line) as keyof typeof t.line | undefined;
  return (
    <section className="t2 tr-voted" id="totTease" lang={p.lang}>
      <p className="t2-cap">{t.cap}</p>
      <h3 className="t2-q">{p.lang === 'th' ? p.d.q_th : tx(p.d.q_en)}</h3>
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

/** the feed's first picture is on screen (the first Reel's video frame or its poster has loaded), so the tour never opens on a black screen; gives up after 6 s, and after 0.8 s when this screen has no Reel at all */
const probeCache: { src: string; img: HTMLImageElement | null } = { src: '', img: null };
function feedShown(): boolean {
  const v = document.querySelector('video.reel-video') as HTMLVideoElement | null;
  if (!v) return false;
  if (v.readyState >= 2 && v.videoWidth > 0) return true;
  if (!v.poster) return false;
  if (probeCache.src !== v.poster) { probeCache.src = v.poster; probeCache.img = new Image(); probeCache.img.src = v.poster; }
  return !!probeCache.img && probeCache.img.complete && probeCache.img.naturalWidth > 0;
}
function useFeedFrame(): boolean {
  const [ok, setOk] = useState(() => typeof document === 'undefined' || feedShown());
  useEffect(() => {
    if (ok) return undefined;
    let n = 0, m = 0, t2 = 0;
    const iv = window.setInterval(() => {
      n++;
      const shown = feedShown() || (!document.querySelector('video.reel-video') && !document.getElementById('kr-boot') && ++m > 8);
      if (shown || n > 60) { window.clearInterval(iv); t2 = window.setTimeout(() => setOk(true), 160); }   // a beat for the picture to paint
    }, 100);
    return () => { window.clearInterval(iv); window.clearTimeout(t2); };
  }, [ok]);
  return ok;
}

/** everything the tour draws, in one place (the app renders this once, after its own sheets) */
export function TourLayer(p: { lang: string; f: TourFlow }) {
  const { f } = p;
  const booted = useBootGone();
  const framed = useFeedFrame();
  if (!f.phase || !f.beat || !booted || !framed) return null;
  const utts = tourUtts(p.lang, f.script, f.beat.id, { tot: f.prize.totalTx, name: f.inviteName });
  return <TourStage lang={p.lang} beat={f.beat} script={f.script} utts={utts} totalTx={f.prize.totalTx} totalN={f.prize.total} inviteName={f.kind === 'invite' ? f.inviteName : ''} invitePhoto={f.inviter?.photo || null}
    onNext={f.next} onSkip={f.skip} onHole={f.holeTap} onJoinFallback={f.joinFallback} onShown={() => f.bubbleShown(f.beat ? f.beat.step : 1, f.beat ? f.beat.id : 'hello')} />;
}
