/**
 * 21 Dec 2026 (founder lock, decisions #309 + "peak detailing" pass). "Today" opens on ONE screen that shows all four daily items at once:
 *   On today (real picks) · Mask today? (live PM2.5) · Slang of the day · Wish of the day (Love / Money / Work).
 * Design rules taken from the apps studied (Apple widgets + Weather, bento practice, Duolingo, Co-Star, DICE, Not Boring):
 *   one idea per tile · one visual language (ink tiles, same radius/padding/type scale) · only the hero carries a photo ·
 *   data is drawn as a graphic (ring), words are the art (slang) · the parrots stand on the tile floor and breathe ·
 *   motion, sound and haptics give back what a flat screen takes away. Dark black, blue and pink only; no borders.
 * Animation pass (same day, founder: "why are these static"): the parrots pop up, breathe and act (second pose + hop, and they react to taps);
 *   the slang word comes in letter by letter and ripples; the ring carries a moving light and the tile has drifting air; the wish counts its
 *   nine roses in light; the hero runs a story-style timer; tiles tilt under the finger and morph into their card (View Transitions).
 * Tapping On today / Slang / Wish opens the usual Today list at that card; the Mask tile is the answer itself.
 * One language at a time. Slang and wish content lives here (no database) until the wording is checked by a Thai speaker.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { airBand, fetchAir, type Air } from './dealsLocals';
import { photoSrc, type TodayPick } from './planTodayLogic';
import './todayBoard.css';

const base = () => (import.meta.env.BASE_URL || '/app/');
const big = (f: string) => `${base()}media/parrots/big/${f}.webp`;
const twin = (k: 'kaew' | 'mango') => `${base()}media/parrots/twins/${k}.webp`;
export const TB_BG = () => `${base()}media/trip/bkk-night.webp`;
const PM_LIMIT = 37.5;   // Thailand's 24-hour PM2.5 standard, the same figure the Treasure tab's air sheet quotes

// ───────────── content ─────────────
/** English mode: Thai street slang for visitors (word, how to say it, meaning, Mango's line). */
export interface SlangEn { w: string; say: string; mean: string; tip: string }
export const SLANG_EN: SlangEn[] = [
  { w: 'จัดไป', say: 'jat pai', mean: '“Let’s do it.”', tip: 'Say it when she suggests one more drink.' },
  { w: 'ชิล ๆ', say: 'chill chill', mean: '“No stress.”', tip: 'The honest answer to “what’s the plan?” in this city.' },
  { w: 'ปัง', say: 'pang', mean: '“A total hit.”', tip: 'Say it about her outfit. Not about yours.' },
  { w: 'ฟิน', say: 'fin', mean: '“Pure bliss.”', tip: 'A foot massage after 20,000 steps. That feeling.' },
  { w: 'สู้ ๆ', say: 'su su', mean: '“You’ve got this.”', tip: 'Shout it at anyone facing Bangkok traffic.' },
  { w: 'แซ่บ', say: 'saep', mean: '“Spicy. Or hot.”', tip: 'Works for som tam. Works for people.' },
  { w: 'เริ่ด', say: 'roet', mean: '“Fabulous.”', tip: 'Saved for rooftops and good hair days.' },
];
/** Thai mode: English slang for Thais (word, Thai meaning). DRAFT wording: a Thai speaker checks it before this goes live. */
export interface SlangTh { w: string; mean: string }
export const SLANG_TH: SlangTh[] = [
  { w: 'no cap', mean: 'พูดจริง ไม่ได้โม้' },
  { w: 'low-key', mean: 'แบบเงียบ ๆ' },
  { w: 'ghosted', mean: 'หายเงียบไปเลย' },
  { w: 'slay', mean: 'ปังมาก' },
  { w: 'bet', mean: 'ได้เลย ตกลง' },
  { w: 'vibe check', mean: 'เช็กฟีลกันหน่อย' },
  { w: 'my bad', mean: 'ขอโทษ ฉันผิดเอง' },
];
/** Same word for everyone on the same Bangkok day; 21 Dec 2026 is the first entry. */
export function slangIndex(day: string, n: number): number {
  const d = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse('2026-12-21T00:00:00Z')) / 86_400_000);
  return Number.isFinite(d) && n > 0 ? ((d % n) + n) % n : 0;
}

export type WishKind = 'love' | 'money' | 'work';
export const WISH_KINDS: WishKind[] = ['love', 'money', 'work'];
type Lt = { en: string; th: string };
/** dow: the one weekday the custom is tied to (0 = Sunday), if any. count: how many of the offering, if the custom fixes a number. */
export interface Wish { name: Lt; where: Lt; when: Lt; bring: Lt; tip: Lt; by: 'kaew' | 'mango'; dest: string; dow?: number; count?: number }
/** Sources (checked 21 Dec 2026): Time Out Bangkok shrine pages, Khaosod English, TAGTHAi Ratchaprasong guide. */
export const WISH: Record<WishKind, Wish> = {
  love: { name: { en: 'Trimurti shrine', th: 'ศาลพระตรีมูรติ' }, where: { en: 'in front of centralwOrld', th: 'หน้าเซ็นทรัลเวิลด์' },
    when: { en: 'Thu 9:30 pm', th: 'พฤหัสฯ 3 ทุ่มครึ่ง' }, bring: { en: 'Nine red roses', th: 'กุหลาบแดง 9 ดอก' }, dow: 4, count: 9,
    tip: { en: 'Wear red. Have one person in mind, not a shortlist.', th: 'ใส่สีแดงไป แล้วนึกถึงคนเดียวพอนะคะ ไม่ใช่ทั้งลิสต์' }, by: 'kaew', dest: 'Trimurti Shrine, CentralWorld, Bangkok' },
  money: { name: { en: 'Lakshmi shrine', th: 'ศาลพระแม่ลักษมี' }, where: { en: 'Gaysorn, 4th floor', th: 'เกษร ชั้น 4' },
    when: { en: 'Daytime', th: 'ช่วงกลางวัน' }, bring: { en: 'Pink lotus flowers', th: 'ดอกบัวสีชมพู' },
    tip: { en: 'Wear pink. No meat or eggs in the offering.', th: 'ใส่สีชมพูไปครับ ของไหว้ห้ามมีเนื้อสัตว์กับไข่' }, by: 'mango', dest: 'Lakshmi Shrine, Gaysorn Village, Bangkok' },
  work: { name: { en: 'Ganesha shrine', th: 'ศาลพระพิฆเนศ' }, where: { en: 'in front of centralwOrld', th: 'หน้าเซ็นทรัลเวิลด์' },
    when: { en: 'Any day', th: 'ไปได้ทุกวัน' }, bring: { en: 'Marigolds and fruit', th: 'ดาวเรืองกับผลไม้' },
    tip: { en: 'He stands right beside the love shrine. Two wishes, one stop.', th: 'อยู่ติดกับศาลขอความรักเลยค่ะ ขอสองเรื่องได้ในที่เดียว' }, by: 'kaew', dest: 'Ganesha Shrine, CentralWorld, Bangkok' },
};
const KIND_LABEL: Record<WishKind, Lt> = { love: { en: 'Love', th: 'ความรัก' }, money: { en: 'Money', th: 'การเงิน' }, work: { en: 'Work', th: 'การงาน' } };
export const wishMaps = (k: WishKind) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(WISH[k].dest)}`;

/** "tonight" / "tomorrow" / "in 3 days" until the wish's weekday, counted from the Bangkok day the list is for. '' when the custom has no fixed day. */
export function wishCountdown(th: boolean, day: string, dow?: number): string {
  if (dow == null) return '';
  const t = new Date(`${day}T00:00:00Z`).getUTCDay();
  if (Number.isNaN(t)) return '';
  const d = (dow - t + 7) % 7;
  if (d === 0) return th ? 'คืนนี้' : 'tonight';
  if (d === 1) return th ? 'พรุ่งนี้' : 'tomorrow';
  return th ? `อีก ${d} วัน` : `in ${d} days`;
}

/** "No mask needed" / "Sensitive? Mask up" / "Wear a mask today" from the Thai PM2.5 bands. */
export function maskLine(th: boolean, pm: number): string {
  const b = airBand(pm);
  if (b === 'good') return th ? 'ไม่ต้องใส่แมสก์' : 'No mask needed';
  if (b === 'moderate') return th ? 'แพ้ฝุ่นง่าย พกแมสก์ไว้' : 'Sensitive? Mask up';
  return th ? 'วันนี้ใส่แมสก์ด้วยนะ' : 'Wear a mask today';
}

/** The live PM2.5 reading the Treasure tab already uses (Open-Meteo, cached on the phone). null until it arrives or if it is refused. */
export function useAir(): Air | null {
  const [air, setAir] = useState<Air | null>(null);
  useEffect(() => { const ac = new AbortController(); void fetchAir(ac.signal).then((a) => { if (!ac.signal.aborted) setAir(a); }); return () => ac.abort(); }, []);
  return air;
}

// ───────────── small craft pieces ─────────────
const calm = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const buzz = () => { try { if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(8); } catch { /* no haptics on this phone */ } };
const tap = (fn: () => void) => ({ role: 'button' as const, tabIndex: 0, onClick: () => { buzz(); fn(); },
  onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } } });

/** The tile leans toward the finger while it is held, like a physical card. */
const lean = {
  onPointerDown: (e: PointerEvent<HTMLElement>) => { const el = e.currentTarget, r = el.getBoundingClientRect();
    el.style.setProperty('--ry', `${(((e.clientX - r.left) / r.width) - 0.5) * 9}deg`); el.style.setProperty('--rx', `${(0.5 - ((e.clientY - r.top) / r.height)) * 9}deg`); el.style.setProperty('--ps', '.972'); },
  onPointerUp: (e: PointerEvent<HTMLElement>) => { const el = e.currentTarget; el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ps', '1'); },
  onPointerLeave: (e: PointerEvent<HTMLElement>) => { const el = e.currentTarget; el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ps', '1'); },
};
const named = (on: boolean): CSSProperties => (on ? ({ viewTransitionName: 'tb-morph' } as CSSProperties) : {});

/**
 * A parrot that lives on the tile: it pops up onto the floor, breathes, and every few seconds does its bit (its second pose, with a hop).
 * `nudge` changing makes it react at once (a tap on listen, a new wish).
 */
function Bird(p: { a: string; b: string; every: number; nudge?: number }) {
  const [act, setAct] = useState(0);
  const [showB, setShowB] = useState(false);
  const run = useRef<() => void>(() => undefined);
  useEffect(() => {
    let back = 0;
    run.current = () => { setShowB(true); setAct((x) => x + 1); window.clearTimeout(back); back = window.setTimeout(() => { setShowB(false); setAct((x) => x + 1); }, 1500); };
    const first = window.setTimeout(() => run.current(), 2400);
    const loop = window.setInterval(() => { if (!document.hidden) run.current(); }, p.every);
    return () => { window.clearTimeout(first); window.clearInterval(loop); window.clearTimeout(back); };
  }, [p.every]);
  const seen = useRef(p.nudge);
  useEffect(() => { if (p.nudge !== seen.current) { seen.current = p.nudge; run.current(); } }, [p.nudge]);
  return (
    <span className="tb-bird" aria-hidden="true">
      <span className={`tb-hop${act ? ' go' : ''}`} key={act}>
        <img src={big(p.a)} alt="" className={showB ? '' : 'on'} />
        <img src={big(p.b)} alt="" className={showB ? 'on' : ''} />
      </span>
    </span>
  );
}

/** The slang word, one written unit at a time (Thai vowels and tone marks stay attached to their consonant), so each can rise in and ripple. */
function Word(p: { word: string; lang: string; size: string }) {
  const parts = useMemo(() => {
    try {
      const S = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => { segment: (t: string) => Iterable<{ segment: string }> } }).Segmenter;
      if (S) return Array.from(new S(p.lang, { granularity: 'grapheme' }).segment(p.word), (x) => x.segment);
    } catch { /* older phone: the word animates as one piece */ }
    return [p.word];
  }, [p.word, p.lang]);
  return (
    <div className="tb-word" lang={p.lang} style={{ fontSize: p.size }} aria-label={p.word}>
      {parts.map((c, i) => (c.trim() === '' ? <span key={i} className="sp"> </span> : <span key={i} aria-hidden="true" style={{ ['--n' as string]: i }}><b>{c}</b></span>))}
    </div>
  );
}

/** The number rolls up to its value once, so the reading feels live. Reduced motion: it is simply there. */
function useCountUp(to: number, ms = 700): number {
  const [v, setV] = useState(calm() ? to : 0);
  useEffect(() => {
    if (calm()) { setV(to); return; }
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => { const k = Math.min(1, (t - t0) / ms); setV(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return v;
}

/** True only when this phone really has a voice for the language, so the listen button never shows up dead. */
function useVoice(lang: string): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const check = () => setOk(window.speechSynthesis.getVoices().some((v) => v.lang.toLowerCase().startsWith(lang)));
    check(); window.speechSynthesis.addEventListener?.('voiceschanged', check);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', check);
  }, [lang]);
  return ok;
}
function say(text: string, lang: string) {
  try { const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.rate = 0.85; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch { /* silent */ }
}

/** The air reading as a ring: how full it is = how close to Thailand's limit. Blue when clear, pink as it fills. */
const RING: Record<string, [string, string]> = { good: ['#9DB0FF', '#6F7CFF'], moderate: ['#8FA2FF', '#FF7DB6'], high: ['#FF8FC0', '#FF4F9A'], veryhigh: ['#FF8FC0', '#FF4F9A'] };
function AirRing(p: { pm: number }) {
  const [c0, c1] = RING[airBand(p.pm)];
  const R = 44, C = 2 * Math.PI * R;
  const frac = Math.max(0.03, Math.min(1, p.pm / PM_LIMIT));
  const n = useCountUp(Math.round(p.pm));
  const [on, setOn] = useState(calm());
  useEffect(() => { const t = window.setTimeout(() => setOn(true), 120); return () => window.clearTimeout(t); }, []);
  return (
    <div className="tb-ring">
      <svg viewBox="0 0 104 104" aria-hidden="true">
        <defs><linearGradient id="tbRingG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c0} /><stop offset="1" stopColor={c1} /></linearGradient></defs>
        <circle cx="52" cy="52" r={R} fill="none" stroke="rgba(255,255,255,.13)" strokeWidth="9" />
        <circle cx="52" cy="52" r={R} fill="none" stroke="url(#tbRingG)" strokeWidth="9" strokeLinecap="round" transform="rotate(-90 52 52)"
          strokeDasharray={C} strokeDashoffset={on ? C * (1 - frac) : C} className="tb-arc" />
        <circle cx="52" cy="52" r={R} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${C * 0.05} ${C}`} className="tb-comet" />
      </svg>
      <b key={n === Math.round(p.pm) ? 'done' : 'roll'} className={n === Math.round(p.pm) ? 'pop' : ''}>{n}</b>
    </div>
  );
}

function Kinds(p: { th: boolean; kind: WishKind; onKind: (k: WishKind) => void }) {
  const i = WISH_KINDS.indexOf(p.kind);
  return (
    <span className="tb-seg" role="radiogroup" aria-label={p.th ? 'ขอพรเรื่อง' : 'Wish for'} style={{ ['--i' as string]: i }}>
      <i className="tb-thumb" aria-hidden="true" />
      {WISH_KINDS.map((k) => (
        <button type="button" role="radio" aria-checked={p.kind === k} key={k} data-kind={k} className={p.kind === k ? 'on' : ''}
          onClick={(e) => { e.stopPropagation(); buzz(); p.onKind(k); }}>{p.th ? KIND_LABEL[k].th : KIND_LABEL[k].en}</button>
      ))}
    </span>
  );
}

const wordSize = (w: string, tall: boolean) => (w.length <= 5 ? (tall ? 'min(84px, 21vw)' : 'min(60px, 15vw, 8.6vh)') : w.length <= 8 ? (tall ? 'min(56px, 14vw)' : 'min(38px, 9.8vw, 5.8vh)') : (tall ? 'min(44px, 11vw)' : 'min(30px, 7.8vw, 4.6vh)'));

/** Slang: the word is the picture. Mango stands on the tile floor, breathing; the listen button appears only if the phone can say it. */
function SlangFace(p: { th: boolean; day: string; tall?: boolean }) {
  const [said, setSaid] = useState(0);
  const { th } = p;
  const sEn = SLANG_EN[slangIndex(p.day, SLANG_EN.length)], sTh = SLANG_TH[slangIndex(p.day, SLANG_TH.length)];
  const word = th ? sTh.w : sEn.w, lang = th ? 'en' : 'th';
  const voice = useVoice(lang);
  return (
    <>
      <span className="tb-cap">{th ? 'ศัพท์วันนี้' : 'Slang of the day'}</span>
      <Word word={word} lang={lang} size={wordSize(word, !!p.tall)} />
      {th ? <p className="tb-mean">{sTh.mean}</p> : <><p className="tb-say">{sEn.say}</p><p className="tb-mean">{sEn.mean}</p></>}
      {voice ? (
        <button type="button" className="tb-hear" aria-label={th ? 'ฟังเสียง' : 'Hear it'} onClick={(e) => { e.stopPropagation(); buzz(); setSaid((x) => x + 1); say(word, lang === 'th' ? 'th-TH' : 'en-US'); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" fill="currentColor" /><path d="M15.2 9a4.2 4.2 0 0 1 0 6M17.6 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          {said ? <i className="tb-wave" key={said} aria-hidden="true" /> : null}
        </button>
      ) : null}
      <span className="tb-floor" aria-hidden="true" /><Bird a="m_look" b={said ? 'm_talk' : 'm_roll'} every={6800} nudge={said} />
    </>
  );
}

/** Wish: which shrine, when, what to bring. The roses are counted out as dots when the custom fixes a number. */
function WishFace(p: { th: boolean; day: string; kind: WishKind; onKind: (k: WishKind) => void }) {
  const { th } = p; const w = WISH[p.kind];
  const cd = wishCountdown(th, p.day, w.dow);
  return (
    <>
      <span className="tb-cap">{th ? 'ขอพรวันนี้' : 'Wish of the day'}</span>
      <Kinds th={th} kind={p.kind} onKind={p.onKind} />
      <div className="tb-wtxt" key={p.kind}>
        <h3>{th ? w.name.th : w.name.en}</h3>
        <p className="tb-where">{th ? w.where.th : w.where.en}</p>
        <p className="tb-when"><b>{th ? w.when.th : w.when.en}</b>{cd ? <em>{cd}</em> : null}</p>
        <p className="tb-bring">{w.count ? <span className="tb-dots9" aria-hidden="true">{Array.from({ length: w.count }, (_, i) => <i key={i} style={{ ['--n' as string]: i }} />)}</span> : null}{th ? w.bring.th : w.bring.en}</p>
      </div>
      <span className="tb-glow" aria-hidden="true" />
      <span className={`tb-rise k-${p.kind}`} aria-hidden="true" key={`r-${p.kind}`}>{[0, 1, 2].map((i) => <i key={i} style={{ ['--n' as string]: i }}>{p.kind === 'love' ? '♥' : '✦'}</i>)}</span>
      <span className="tb-floor" aria-hidden="true" /><Bird a="k_hope" b="k_joy" every={8200} nudge={WISH_KINDS.indexOf(p.kind)} />
    </>
  );
}

// ───────────── the one screen ─────────────
export function TodayBoard(p: { th: boolean; day: string; picks: TodayPick[]; air: Air | null; kind: WishKind; onKind: (k: WishKind) => void; onOpen: (sec: 'pick' | 'slang' | 'wish') => void; vt?: 'pick' | 'slang' | 'wish' | null }) {
  const { th, picks } = p;
  // the hero turns through today's picks by itself, so one tile still shows that there is more than one thing on
  const [at, setAt] = useState(0);
  const hold = useRef(false);
  useEffect(() => {
    if (picks.length < 2 || calm()) return;
    const t = window.setInterval(() => { if (!hold.current && !document.hidden) setAt((x) => (x + 1) % picks.length); }, 5200);
    return () => window.clearInterval(t);
  }, [picks.length]);
  const k0 = picks[Math.min(at, picks.length - 1)];
  const price = k0 ? (th ? k0.price_th : k0.price_en) : null;
  const meta0 = k0 ? [th ? k0.time_th : k0.time_en, th ? k0.venue_th : k0.venue_en].filter(Boolean).join(' · ') : '';
  const band = p.air ? airBand(p.air.pm) : 'good';
  return (
    <div className="td-scroll tb" id="pplTodayBoard">
      <div className="tb-t tb-w tb-hero" id="tbPick" {...tap(() => p.onOpen('pick'))} style={named(p.vt === 'pick')}
        onPointerDown={(e) => { hold.current = true; lean.onPointerDown(e); }} onPointerUp={(e) => { hold.current = false; lean.onPointerUp(e); }} onPointerLeave={(e) => { hold.current = false; lean.onPointerLeave(e); }}>
        <span className="tb-photo" aria-hidden="true" key={`ph-${at}`} style={{ backgroundImage: `url("${photoSrc(k0?.photo_path)}")` }} />
        <span className="tb-sheen" aria-hidden="true" />
        <span className="tb-cap"><i className="tb-live pink" aria-hidden="true" />{th ? 'วันนี้มีอะไร' : 'On today'}</span>
        {picks.length > 1 ? <span className="tb-pager" aria-hidden="true">{picks.map((x, i) => <i key={i === at ? `on-${at}` : x.id} className={i === at ? 'on' : i < at ? 'done' : ''} />)}</span> : null}
        <div className="tb-htxt" key={k0?.id ?? 'none'}>
          <h3>{k0 ? (th ? k0.title_th : k0.title_en) : ''}</h3>
          <p>{meta0}{price ? <em>{price}</em> : null}</p>
        </div>
      </div>
      <div className={`tb-t tb-mask b-${band}`} id="tbMask">
        <span className="tb-air" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ ['--n' as string]: i }} />)}</span>
        <span className="tb-cap">{th ? 'ต้องใส่แมสก์ไหม' : 'Mask today?'}</span>
        {p.air ? <>
          <AirRing pm={p.air.pm} />
          <h3>{maskLine(th, p.air.pm)}</h3>
          <p className="tb-fine"><i className="tb-live" aria-hidden="true" />PM2.5 · {th ? `เกณฑ์ ${PM_LIMIT}` : `limit ${PM_LIMIT}`}</p>
        </> : <h3 className="tb-nodata">{th ? 'เช็กค่าฝุ่นก่อนออกไป' : 'Check the air before you go'}</h3>}
      </div>
      <div className="tb-t tb-slang" id="tbSlang" {...tap(() => p.onOpen('slang'))} {...lean} style={named(p.vt === 'slang')}>
        <SlangFace th={th} day={p.day} />
      </div>
      <div className="tb-t tb-w tb-wish" id="tbWish" {...tap(() => p.onOpen('wish'))} {...lean} style={named(p.vt === 'wish')}>
        <WishFace th={th} day={p.day} kind={p.kind} onKind={p.onKind} />
      </div>
    </div>
  );
}

// ───────────── the two new cards inside the Today list (same faces, more room) ─────────────
export function SlangSection(p: { th: boolean; day: string; slide: number; morph?: boolean }) {
  const { th } = p;
  const sEn = SLANG_EN[slangIndex(p.day, SLANG_EN.length)];
  return (
    <section className="td-pick tb-sec" data-slide={p.slide} data-sec="slang" id="pplTodaySlang">
      <div className="tb-t tb-slang tb-tall" style={named(!!p.morph)}><SlangFace th={th} day={p.day} tall /></div>
      {th ? null : <div className="td-tip"><span className="td-av mango" aria-hidden="true" style={{ backgroundImage: `url("${twin('mango')}")` }} /><p><b>Mango</b>{sEn.tip}</p></div>}
    </section>
  );
}

export function WishSection(p: { th: boolean; day: string; kind: WishKind; onKind: (k: WishKind) => void; slide: number; onMakePlan: () => void; morph?: boolean }) {
  const { th } = p; const w = WISH[p.kind];
  const nm = w.by === 'mango' ? (th ? 'มะม่วง' : 'Mango') : (th ? 'แก้ว' : 'Kaew');
  return (
    <section className="td-pick tb-sec" data-slide={p.slide} data-sec="wish" id="pplTodayWish">
      <div className="tb-t tb-wish tb-tall" style={named(!!p.morph)}><WishFace th={th} day={p.day} kind={p.kind} onKind={p.onKind} /></div>
      <div className="td-tip"><span className={`td-av ${w.by}`} aria-hidden="true" style={{ backgroundImage: `url("${twin(w.by)}")` }} /><p><b>{nm}</b>{th ? w.tip.th : w.tip.en}</p></div>
      <div className="td-btns">
        <a className="td-go" href={wishMaps(p.kind)} target="_blank" rel="noopener noreferrer" data-act="go">{th ? 'ไป' : 'Go'}</a>
        <button type="button" className="td-plan" data-act="make" onClick={p.onMakePlan}>{th ? 'ชวนคนไปด้วย' : 'Make it a plan'}</button>
      </div>
    </section>
  );
}
