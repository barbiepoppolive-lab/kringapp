/**
 * First-visit tour (8 Dec 2026, founder: "Something which converts"). One full-bleed landing, then the REAL app with a 3-stop guide.
 * See tourLogic.ts for the rules and TOUR_BUILD.md for the whole design. One language at a time (EN + TH; other languages read English).
 * Colours: black, blue, pink only. No member counts anywhere.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './tour.css';
import { totLab, totTx, BlurRow, placeImg, type TotPublic } from './tot2';
import { loadMeetFaces } from './hostLanding';
import { kxRules } from './v5Kx';
import {
  markTourSeen, noteSoftAsk, softAskDue, tourFirstName, tourKey, tourLog, tourPlan, tourPrize, tourSeen, tourVariant,
  type Logger, type TourKind, type TourVariant,
} from './tourLogic';

export type TourInviter = { name: string; photo: string | null };
export type TourPhase = null | 'land' | 's1' | 's2' | 'ask';
export type TourEnd = { reason: 'skip' | 'later' | 'join' | 'done'; step: number; ref: string | null };

const TX = {
  en: {
    by: (n: string) => `${n} invited you 💗`, prizeIn: 'in prizes every week', line: 'Post your Bangkok · vote · meet people who pick like you',
    look: 'Take a look', skip: 'Skip', next: 'Next', gotIt: 'Got it',
    s1: 'Tap one: see who picked like you', s1done: 'Saved. These people picked the same.',
    s2: (top: string) => `Votes, posts and hearts earn Rings · most Rings wins up to ${top} this week`, chip: (t: string) => `${t} this week`,
    askH: (t: string) => `Save your vote and join this week’s ${t} race`, askS: 'Free · 1 minute', join: 'Join', later: 'Later', step: (n: number) => `Step ${n} of 3`,
    logo: 'กริ๊ง! Kring',
  },
  th: {
    by: (n: string) => `${n} ชวนคุณมา 💗`, prizeIn: 'รางวัลทุกสัปดาห์', line: 'โพสต์กรุงเทพฯ ของคุณ · โหวต · เจอคนที่เลือกเหมือนกัน',
    look: 'ดูเลย', skip: 'ข้าม', next: 'ถัดไป', gotIt: 'เข้าใจแล้ว',
    s1: 'แตะเลือกหนึ่งข้อ ดูว่าใครเลือกเหมือนคุณ', s1done: 'บันทึกแล้ว คนเหล่านี้เลือกเหมือนคุณ',
    s2: (top: string) => `โหวต โพสต์ และหัวใจ ได้ริง · ใครได้ริงมากสุด รับสูงสุด ${top} สัปดาห์นี้`, chip: (t: string) => `สัปดาห์นี้ ${t}`,
    askH: (t: string) => `เก็บโหวตของคุณ แล้วร่วมชิงรางวัล ${t} ของสัปดาห์นี้`, askS: 'ฟรี · 1 นาที', join: 'สมัคร', later: 'ไว้ทีหลัง', step: (n: number) => `ขั้นที่ ${n} จาก 3`,
    logo: 'กริ๊ง!',
  },
};
export const tourTx = (lang: string) => (lang === 'th' ? TX.th : TX.en);
const base = () => ((import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL) || '/';

/* ───────────────────────────── the flow (state machine) ───────────────────────────── */
export interface TourFlowArgs {
  live: boolean; ready: boolean; signedIn: boolean; hasSession: boolean; log: Logger; totPub: TotPublic | null;
  /** go to the Ask view (where today's This or That card sits) */ onGoAsk: () => void;
  /** open the existing sign-up */ onJoin: () => void;
  /** the tour is over (any reason): the app goes back to its feed and can show the inviter's latest post first */ onEnd: (e: TourEnd) => void;
}
export function useTourFlow(a: TourFlowArgs) {
  const [phase, setPhase] = useState<TourPhase>(null);
  const [kind, setKind] = useState<TourKind>('cold');
  const [inviter, setInviter] = useState<TourInviter | null>(null);
  const [voted, setVoted] = useState<'a' | 'b' | null>(null);
  const [rules, setRules] = useState<Record<string, number> | null>(null);
  const [faces, setFaces] = useState<string[]>([]);
  const refRef = useRef<string | null>(null);
  const varRef = useRef<TourVariant>('c');
  const A = useRef(a); A.current = a;
  const done = useRef(false);

  const ev = useCallback((e: Parameters<typeof tourLog>[1], n?: number, extra?: string) => {
    tourLog(A.current.log, e, { v: varRef.current, ref: refRef.current, n, extra });
  }, []);
  const prize = useMemo(() => tourPrize(rules), [rules]);

  const claimed = useRef<boolean | null>(null);
  /** the app asks once the invite code (or none) is known; true = the tour owns this visit (the app must not open its old landing) */
  const claim = useCallback((ref: string | null, inv: TourInviter | null): boolean => {
    if (claimed.current !== null) return claimed.current;   // one decision per page load (an effect that runs twice must not flip it)
    const isInvite = !!ref;
    const v = tourVariant(isInvite);
    const seen = tourSeen(tourKey(ref));
    varRef.current = v; refRef.current = ref;
    const plan = tourPlan({ signedIn: A.current.signedIn, hasSession: A.current.hasSession, ref: ref || '', inviterOk: !!(inv && inv.name), variant: v, seen });
    if (v === 'b' && !seen) { markTourSeen(tourKey(ref)); tourLog(A.current.log, 'tour_land_view', { v, ref }); }   // variant B = today's landing, counted the same way
    claimed.current = !!plan;
    if (!plan) return false;
    markTourSeen(tourKey(ref));   // once only: counted when it opens, so a reload never shows it twice
    setKind(plan); setInviter(plan === 'invite' ? inv : null); setPhase('land');
    void kxRules().then((r) => setRules(r)).catch(() => undefined);
    if (plan === 'cold') void loadMeetFaces().then((m) => setFaces(m.slice(0, 3).map((x) => x.photo))).catch(() => undefined);
    tourLog(A.current.log, 'tour_land_view', { v, ref, extra: `k=${plan}` });
    return true;
  }, []);

  const finish = useCallback((reason: TourEnd['reason'], step: number) => {
    if (done.current) return;
    done.current = true;
    setPhase(null);
    A.current.onEnd({ reason, step, ref: refRef.current });
  }, []);

  const look = () => { ev('tour_take_look'); setPhase('s1'); A.current.onGoAsk(); };
  /** Skip on any screen: the app simply continues as it is today */
  const skip = () => { ev('tour_skip', phase === 'land' ? 0 : phase === 's1' ? 1 : phase === 's2' ? 2 : 3); finish('skip', phase === 'land' ? 0 : phase === 's1' ? 1 : 2); };
  const toAsk = () => {
    if (!softAskDue()) { finish('done', 3); return; }
    setPhase('ask'); noteSoftAsk(); ev('tour_step_3'); ev('soft_ask_view');
  };
  const next = () => { if (phase === 's1') { setPhase('s2'); } else if (phase === 's2') toAsk(); };
  const join = () => { ev('join_click', 3, 's=ask'); done.current = true; setPhase(null); A.current.onJoin(); A.current.onEnd({ reason: 'join', step: 3, ref: refRef.current }); };
  const later = () => { ev('later_click', 3); finish('later', 3); };
  const vote = (k: 'a' | 'b') => { if (!voted) ev('tour_vote', 1, `side=${k}`); setVoted(k); };

  // step events fire once per stop
  const firedStep = useRef<Record<string, boolean>>({});
  useEffect(() => {
    if (phase === 's1' && !firedStep.current.s1) { firedStep.current.s1 = true; ev('tour_step_1', 1); }
    if (phase === 's2' && !firedStep.current.s2) { firedStep.current.s2 = true; ev('tour_step_2', 2); }
  }, [phase, ev]);
  // no question today: skip the vote stop
  useEffect(() => { if (phase === 's1' && a.ready && !a.totPub) { const t = window.setTimeout(() => { if (!A.current.totPub) setPhase('s2'); }, 2500); return () => window.clearTimeout(t); } return undefined; }, [phase, a.ready, a.totPub]);
  // a sign-in that lands while the tour is open ends it quietly
  useEffect(() => { if ((a.signedIn || a.hasSession) && phase) { done.current = true; setPhase(null); } }, [a.signedIn, a.hasSession, phase]);

  const joinSheetOpened = useCallback(() => {
    if (varRef.current !== 'b') return;
    tourLog(A.current.log, 'join_click', { v: 'b', ref: refRef.current, extra: 's=sheet' });
  }, []);

  return { phase, kind, inviter, voted, faces, prize, claim, look, skip, next, join, later, vote, joinSheetOpened, variant: varRef };
}
export type TourFlow = ReturnType<typeof useTourFlow>;

/* ───────────────────────────── screens ───────────────────────────── */
const Face = ({ photo, name, cls }: { photo: string | null; name: string; cls: string }) =>
  photo ? <img className={cls} src={photo} alt="" draggable={false} /> : <span className={`${cls} tr-ph`} aria-hidden="true">{[...name][0] || '•'}</span>;

export function TourLanding(p: { lang: string; kind: TourKind; inviter: TourInviter | null; faces: string[]; totalTx: string; onLook: () => void; onSkip: () => void }) {
  const t = tourTx(p.lang);
  const name = p.inviter ? tourFirstName(p.inviter.name) : '';
  const sky = `${base()}media/board/skyline.jpg`;
  return (
    <div className="tr-land" id="tourLand" role="dialog" aria-modal="true" aria-labelledby="trH" lang={p.lang} data-kind={p.kind}
      onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <img className="tr-bg" src={sky} alt="" draggable={false} />
      <span className="tr-shade" aria-hidden="true" />
      <p className="tr-logo" aria-hidden="true">{t.logo}</p>
      <div className="tr-mid">
        {p.kind === 'invite' && p.inviter ? (
          <div className="tr-who">
            <Face photo={p.inviter.photo} name={name} cls="tr-face" />
            <p className="tr-by" id="trH">{t.by(name)}</p>
          </div>
        ) : p.faces.length >= 3 ? (
          <div className="tr-faces" aria-hidden="true">{p.faces.slice(0, 3).map((f, i) => <img key={i} src={f} alt="" draggable={false} />)}</div>
        ) : null}
        <h1 className="tr-prize" id={p.kind === 'invite' ? undefined : 'trH'}><b>{p.totalTx}</b><span>{t.prizeIn}</span></h1>
        <p className="tr-line">{t.line}</p>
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

/** one-tap spotlight: the whole screen is dimmed except the hole, which stays tappable (the real card) */
export function TourSpot(p: { lang: string; target: string; step: 1 | 2; text: string; canNext: boolean; nextLabel: string; onNext: () => void; onSkip: () => void; above?: boolean; pad?: number; noHole?: boolean }) {
  const t = tourTx(p.lang);
  const [r, setR] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [vh, setVh] = useState(typeof window === 'undefined' ? 844 : window.innerHeight);
  useLayoutEffect(() => {
    let dead = false;
    const read = () => {
      if (dead) return;
      const el = document.querySelector(p.target) as HTMLElement | null;
      if (el) {
        const b = el.getBoundingClientRect(), pad = p.pad ?? 6;
        const nx = Math.max(6, b.left - pad), ny = Math.max(0, b.top - pad), nw = Math.min(window.innerWidth - 12, b.width + pad * 2), nh = b.height + pad * 2;
        setR((o) => (o && Math.abs(o.x - nx) < 1 && Math.abs(o.y - ny) < 1 && Math.abs(o.w - nw) < 1 && Math.abs(o.h - nh) < 1 ? o : { x: nx, y: ny, w: nw, h: nh }));
      }
      setVh(window.innerHeight);
    };
    read();
    const id = window.setInterval(read, 160);
    window.addEventListener('resize', read);
    return () => { dead = true; window.clearInterval(id); window.removeEventListener('resize', read); };
  }, [p.target]);
  if (!r) return null;
  const below = !p.above && r.y + r.h + 168 < vh;
  const bubble: React.CSSProperties = below ? { top: r.y + r.h + 12 } : { bottom: Math.max(12, vh - r.y + 12) };
  return (
    <div className="tr-spot" id="tourSpot" role="dialog" aria-label={p.text} lang={p.lang} data-step={p.step}>
      {p.noHole ? <i className="tr-dim" style={{ inset: 0 }} /> : (<>
        <i className="tr-dim" style={{ left: 0, right: 0, top: 0, height: r.y }} />
        <i className="tr-dim" style={{ left: 0, right: 0, top: r.y + r.h, bottom: 0 }} />
        <i className="tr-dim" style={{ left: 0, width: r.x, top: r.y, height: r.h }} />
        <i className="tr-dim" style={{ left: r.x + r.w, right: 0, top: r.y, height: r.h }} />
        <i className="tr-hole" style={{ left: r.x, top: r.y, width: r.w, height: r.h, borderRadius: Math.min(24, r.h / 2) }} />
      </>)}
      <div className="tr-tip" style={bubble}>
        <p className="tr-tt" id="tourTip">{p.text}</p>
        <div className="tr-tf">
          <span className="tr-dots" role="img" aria-label={t.step(p.step)}>{[1, 2, 3].map((n) => <i key={n} className={n === p.step ? 'on' : n < p.step ? 'ok' : ''} />)}</span>
          <button type="button" className="tr-tskip" id="tourSpotSkip" onClick={p.onSkip}>{t.skip}</button>
          {p.canNext ? <button type="button" className="tr-tnext" id="tourNext" onClick={p.onNext}>{p.nextLabel}</button> : null}
        </div>
      </div>
    </div>
  );
}

/** stop 3: the soft ask. "Later" is a quiet text link, never a second button. */
export function TourAsk(p: { lang: string; totalTx: string; onJoin: () => void; onLater: () => void }) {
  const t = tourTx(p.lang);
  const h = t.askH(p.totalTx);
  const i = h.indexOf(p.totalTx);
  return (
    <div className="tr-askw" id="tourAskWrap" lang={p.lang} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <span className="tr-askshade" aria-hidden="true" onClick={p.onLater} />
      <div className="tr-ask" id="tourAsk" role="dialog" aria-modal="true" aria-labelledby="trAskH">
        <span className="tr-dots" role="img" aria-label={t.step(3)}>{[1, 2, 3].map((n) => <i key={n} className={n === 3 ? 'on' : 'ok'} />)}</span>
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
  if (f.phase === 'land') return <TourLanding lang={p.lang} kind={f.kind} inviter={f.inviter} faces={f.faces} totalTx={f.prize.totalTx} onLook={f.look} onSkip={f.skip} />;
  if (f.phase === 's1') return <TourSpot lang={p.lang} target="#totTease" step={1} text={f.voted ? t.s1done : t.s1} canNext={!!f.voted} nextLabel={t.next} onNext={f.next} onSkip={f.skip} />;
  if (f.phase === 's2') return (<>
    <TourChip lang={p.lang} totalTx={f.prize.totalTx} />
    <TourSpot lang={p.lang} target="#tourChip" step={2} text={t.s2(f.prize.topTx)} canNext nextLabel={t.gotIt} onNext={f.next} onSkip={f.skip} above noHole />
  </>);
  return <TourAsk lang={p.lang} totalTx={f.prize.totalTx} onJoin={f.join} onLater={f.later} />;
}
