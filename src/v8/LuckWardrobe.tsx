/**
 * Lucky card (8 Dec, founder-approved prototype "wardrobe5" + audit): top of the Soi tab. A black shirt on a hanger, two parrots,
 * "What do you want luck for today?" and five goal chips. A tap pours the true lucky colour from the collar (no colour roulette).
 * One language at a time (Thai / English; other app languages read English here). The chosen goal is remembered for the day.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ringsNode, RingsN } from './IconRail';
import { avoidColour, goalColour, GOALS, LuckStage, preloadLuck, type Goal } from './luckWardrobe';
import { dayLong } from './revamp7';

const EN = {
  q: 'What do you want luck for today?', hint: 'Pick one and we dye your shirt in today’s lucky colour', bonus: '+ bonus Rings',
  busy: (g: string) => `Dyeing your ${g} shirt…`, big: (c: string, g: string) => `${c} · your ${g} colour today`, avoid: (c: string) => `Avoid: ${c}`,
  cta: (n: number | null) => `Post your outfit (+${n ?? ''}${n == null ? '' : ' '}Rings)`, change: 'Change goal', bonusL: 'Bonus Rings', lands: 'lands when you post',
  goals: { money: ['Money', '💰'], love: ['Love', '💗'], work: ['Work', '💼'], luck: ['Luck', '🍀'], charm: ['Charm', '✨'] } as Record<Goal, string[]>,
  fort: { money: () => 'Money moves toward you today.', love: () => 'Warm hearts come your way today.', work: () => 'Your work shines today.',
    luck: () => 'Luck finds you today.', charm: () => 'People will want to talk to you today.' } as Record<Goal, (c: string) => string>,
  m1: 'Not dressed yet? 👀', m2: 'Snap it and show us. We’ll check Soi 😆',
  k: { money: 'This colour makes wallets heavier 💸', love: 'Everyone will look twice 😍', work: 'Boss-level colour. Own the room 💼', luck: 'Luck loves this colour 🍀', charm: 'Hello, charming 😎' } as Record<Goal, string>,
  prompt: 'Today’s prompt', take: 'Take photo', gallery: 'Gallery',
};
const TH = {
  q: 'วันนี้อยากเสริมดวงเรื่องอะไรครับ?', hint: 'เลือกหนึ่งอย่าง เราจะย้อมเสื้อเป็นสีมงคลของวันนี้ครับ', bonus: '+ โบนัสริง',
  busy: (_g: string) => 'กำลังย้อมเสื้อสายมูของคุณครับ…', big: (c: string, g: string) => `${c} · สีเสริม${g}ของคุณวันนี้`, avoid: (c: string) => `เลี่ยง: ${c}`,
  cta: (n: number | null) => `โพสต์ลุคของคุณ (+${n ?? ''}${n == null ? '' : ' '}ริง)`, change: 'เปลี่ยนเป้าหมาย', bonusL: 'โบนัสริง', lands: 'ได้เมื่อโพสต์ครับ',
  goals: { money: ['การเงิน', '💰'], love: ['ความรัก', '💗'], work: ['การงาน', '💼'], luck: ['โชคลาภ', '🍀'], charm: ['เสน่ห์', '✨'] } as Record<Goal, string[]>,
  fort: { money: () => 'เงินทองไหลเข้าหาคุณวันนี้ครับ', love: () => 'คนรอบตัวใจดีกับคุณวันนี้ครับ', work: () => 'งานของคุณเด่นวันนี้ครับ',
    luck: () => 'โชคมาหาคุณวันนี้ครับ', charm: () => 'ใครเห็นก็อยากคุยกับคุณวันนี้ครับ' } as Record<Goal, (c: string) => string>,
  m1: 'ยังไม่แต่งตัวอีกเหรอครับ? 👀', m2: 'ถ่ายรูปอวดหน่อยครับ เดี๋ยวเราไปส่องใน Soi 😆',
  k: { money: 'สีนี้ใส่แล้วกระเป๋าตังค์หนักขึ้นครับ 💸', love: 'ใส่แล้วใครก็ต้องหันมามองครับ 😍', work: 'สีระดับเจ้านายครับ ใส่แล้วคุมห้องได้เลย 💼', luck: 'โชคชอบสีนี้มากครับ 🍀', charm: 'สวัสดีครับคนมีเสน่ห์ 😎' } as Record<Goal, string>,
  prompt: 'โจทย์วันนี้', take: 'ถ่ายรูป', gallery: 'คลังรูป',
};
export const lwTx = (lang: string) => (lang === 'th' ? TH : EN);
const KEY = 'kr8_luck_goal';
const readGoal = (day: string): Goal | null => { try { const [d, g] = (localStorage.getItem(KEY) || '').split('|'); return d === day && (GOALS as readonly string[]).includes(g) ? (g as Goal) : null; } catch { return null; } };
const saveGoal = (day: string, g: Goal | null) => { try { if (g) localStorage.setItem(KEY, `${day}|${g}`); else localStorage.removeItem(KEY); } catch { /* private mode */ } };
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return true; } };

export interface LuckWardrobeProps {
  lang: string; day: string;
  hold?: boolean;   // the composer is open: the parrots' speech bubbles hide behind it
  boost: number | null; golden: boolean; status: string | null; collected: boolean;   // the existing seal logic from V7Soi
  onPick: (g: Goal) => void; onPost: (colourEn: string, colourTh: string) => void;
}

export function LuckWardrobe(p: LuckWardrobeProps) {
  const th = p.lang === 'th'; const tx = lwTx(p.lang); const day = p.day;
  const [goal, setGoal] = useState<Goal | null>(() => readGoal(day));
  const [phase, setPhase] = useState<'idle' | 'busy' | 'done'>(() => (readGoal(day) ? 'done' : 'idle'));
  const [ready, setReady] = useState(() => !!readGoal(day));
  const [warm, setWarm] = useState(() => !!readGoal(day));   // chips wait (max 4 s) until the parrots' strips are loaded
  useEffect(() => { if (ready) return; let on = true; void preloadLuck(import.meta.env.BASE_URL || '/').then(() => { if (on) setReady(true); }); return () => { on = false; }; }, [ready]);
  const stageEl = useRef<HTMLDivElement>(null); const sealEl = useRef<HTMLDivElement>(null); const eng = useRef<LuckStage | null>(null);
  const goalRef = useRef(goal); goalRef.current = goal;
  const infoFor = (g: Goal) => { const c = goalColour(day, g); const nm = th ? c.th : c.en;
    return { goalLabel: tx.goals[g][0], colourName: nm, hex: c.hex, bubbles: { m1: tx.m1, k: tx.k[g], m2: tx.m2 } }; };
  useEffect(() => {
    if (!stageEl.current) return;
    const g0 = goalRef.current; const done = phase === 'done' && !!g0;
    const s = new LuckStage(stageEl.current, { reduced: calm(), th, base: import.meta.env.BASE_URL || '/', skipIntro: done,
      onPhase: () => setPhase('done'),
      onTag: (x, y) => { const e = sealEl.current; if (e) { e.style.left = `${x}px`; e.style.top = `${y}px`; } } });
    eng.current = s; if (done && g0) s.setDyed(infoFor(g0));
    else { void s.warm(GOALS.map((g) => goalColour(day, g).hex)).then(() => setWarm(true)); }
    return () => { s.destroy(); eng.current = null; };
  }, [th, day]);   // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (g: Goal) => {
    if (phase !== 'idle' || !ready || !warm || !eng.current) return;
    setGoal(g); setPhase('busy'); saveGoal(day, g); p.onPick(g); eng.current.reveal(infoFor(g));
  };
  const change = () => { eng.current?.reset(); setGoal(null); setPhase('idle'); saveGoal(day, null); setWarm(false); window.setTimeout(() => { void eng.current?.warm(GOALS.map((g) => goalColour(day, g).hex)).then(() => setWarm(true)); }, 700); };
  const boostN = (() => { try { if (p.boost != null) { localStorage.setItem('kr8_luck_boost', `${day}|${p.boost}`); return p.boost; } const [d, n] = (localStorage.getItem('kr8_luck_boost') || '').split('|'); return d === day && Number(n) > 0 ? Number(n) : null; } catch { return p.boost; } })();
  const c = goal ? goalColour(day, goal) : null; const av = avoidColour(day);
  const cn = c ? (th ? c.th : c.en) : ''; const gl = goal ? tx.goals[goal][0] : '';
  const when = useMemo(() => dayLong(day, p.lang), [day, p.lang]);
  return (
    <section className={`lw lw-${phase}${p.hold ? ' lw-hold' : ''}`} aria-label={tx.q} id="luckWardrobe">
      <div className="lw-spot" />
      <div className="lw-head">
        <small>{when}</small>
        <div className="lw-hs"><h3 className={phase === 'done' ? '' : 'on'} aria-hidden={phase === 'done'}>{tx.q}</h3><h3 className={phase === 'done' ? 'on' : ''} aria-hidden={phase !== 'done'}>{c ? tx.big(cn, gl) : ''}</h3></div>
      </div>
      <div className="lw-sw"><div className="lw-stage" ref={stageEl} />
      <div className={`lw-seal${p.golden ? ' gold' : ''}${phase === 'done' && p.boost != null ? ' on' : ''}`} ref={sealEl} aria-hidden="true">
        <span className={`soi-seal${p.golden ? ' gold' : ''}`}><b><RingsN n={p.boost ?? 1} /></b></span></div></div>
      <div className="lw-bot">
        <div className="lw-chips">
          <div className="lw-chiprow">{GOALS.map((g) => (
            <button key={g} type="button" className={`lw-chip${goal === g ? ' on' : ''}`} data-goal={g} disabled={phase !== 'idle' || !ready || !warm} onClick={() => pick(g)}>{tx.goals[g][0]} <span aria-hidden="true">{tx.goals[g][1]}</span></button>))}</div>
          <p className="lw-hint">{tx.hint}<br /><b>{tx.bonus}</b></p>
        </div>
        <div className="lw-busy" aria-live="polite"><p>{tx.busy(gl)}</p><i className="lw-shim" /></div>
        <div className="lw-res">
          {goal && c ? <p className="lw-fort">{tx.fort[goal]('')}</p> : null}
          <p className="lw-av"><i style={{ background: av.hex }} />{tx.avoid(th ? av.th : av.en)}</p>
          {p.status ? <p className="lw-sl">{tx.bonusL}: {ringsNode(p.status)}{p.collected ? '' : <> · {tx.lands}</>}</p> : null}
          <button type="button" className="lw-cta" id="luckPost" onClick={() => p.onPost(c?.en || '', c?.th || '')}>{tx.cta(boostN)}</button>
          <button type="button" className="lw-chg" id="luckChange" onClick={change}>{tx.change}</button>
        </div>
      </div>
    </section>
  );
}
