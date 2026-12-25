/**
 * 21 Dec 2026 (founder lock #309: all four daily items on ONE screen; then "revamp the cards from scratch, they are dull, the motion is generic").
 * Each card is a small living piece of Bangkok, built on a real photo, with motion that belongs to its subject:
 *   On today  = a stack of event posters; the front one is thrown to the back every few seconds or with a flick.
 *   Mask today? = the night skyline IS the answer: crisp and twinkling in clean air, swallowed by haze as PM2.5 rises (live reading).
 *   Slang of the day = the word as a neon sign on a Yaowarat wall: it strikes on, one tube buzzes, Mango sits on its cable.
 *   Wish of the day = the real place at night, incense burning, the offering counted out, a clock running to the right hour, Kaew with her gift.
 * Dark black, blue and pink only; no borders; the neon sign is the one glowing thing on the screen.
 * Tapping On today / Slang / Wish opens the usual Today list at that card; the Mask card is the answer itself.
 * One language at a time. Slang and wish content lives here (no database) until the wording is checked by a Thai speaker.
 */
import { tx } from './tx';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { airBand, fetchAir, type Air } from './dealsLocals';
import { photoSrc, type TodayPick } from './planTodayLogic';
import './todayBoard.css';

const base = () => (import.meta.env.BASE_URL || '/app/');
const big = (f: string) => `${base()}media/parrots/big/${f}.webp`;
export const TB_BG = () => `${base()}media/trip/bkk-night.webp`;
export const media = (f: string) => `${base()}media/${f}`;
/** The pictures behind the cards: all made for Kring with Gemini (21 Dec 2026), night scenes in one look. They are mood pictures, not photos of the actual venue. */
const SCENE = { sky: () => media('trip/td-sky.webp'), wish: (k: string) => media(`trip/td-wish-${k}.webp`), wall: () => media('trip/td-wall.webp') };
/** An event picture by what kind of thing the pick is: [what the title or venue says, picture, how far down the picture the subject sits (%)]. First match wins. */
const SHOT: [RegExp, string, number][] = [
  [/countdown|concert|\bgigs?\b|live music|festival/, 'trip/td-gig.webp', 46],
  [/jazz|live band|acoustic/, 'trip/td-jazz.webp', 56],
  [/cinema|film|movie|screening/, 'trip/td-cinema.webp', 56],
  [/troop|parade|performers?/, 'trip/td-troop.webp', 56],
  [/market|flea/, 'trip/td-market.webp', 66],
  [/turntables|\bdj\b|party|rooftop/, 'trip/td-dj.webp', 50],
  [/exhibition|galler|\bart\b|museum|portrait|prize/, 'trip/td-art.webp', 64],
  [/iconsiam|riverside|chao phraya|asiatique|fountain|tree show/, 'trip/td-river.webp', 54],
  [/pop-?up|themed|pokemon|center bangkok/, 'trip/td-popup.webp', 60],
  [/wine|tasting|dessert|caf[eé]|\bfair\b/, 'trip/td-fair.webp', 68],
  [/workshop|drawing|craft|\bclass\b|paint/, 'trip/td-workshop.webp', 62],
];
const NIGHT_OUT: [string, number] = ['trip/td-night.webp', 62];
/** The picture for a pick: the mood picture for its kind of event; a photo someone chose for this pick if it has one; otherwise friends out on a Bangkok soi at night. */
export function pickPhoto(k: Pick<TodayPick, 'photo_path' | 'venue_en' | 'title_en'> | undefined): string {
  const s = `${k?.title_en ?? ''} ${k?.venue_en ?? ''}`.toLowerCase();
  const shot = SHOT.find(([re]) => re.test(s));
  if (shot) return media(shot[1]);
  if (k?.photo_path && !k.photo_path.startsWith('/assets/hoods/')) return photoSrc(k.photo_path);
  return media(NIGHT_OUT[0]);
}
/** Where the subject sits in a picture, so a wide card crops to it. */
export const photoPos = (src: string): string => { const f = [...SHOT.map(([, file, y]) => [file, y] as [string, number]), NIGHT_OUT].find(([file]) => src.endsWith(file)); return f ? `50% ${f[1]}%` : '50% 38%'; };
const PM_LIMIT = 37.5;   // Thailand's 24-hour PM2.5 standard, the same figure the Treasure tab's air sheet quotes

// ───────────── content ─────────────
/** English mode: Thai street slang for visitors (word, how to say it, meaning, Mango's line). */
export interface SlangEn { w: string; say: string; mean: string; tip: string }
export const SLANG_EN: SlangEn[] = [
  { w: 'จัดไป', say: 'jat pai', mean: '“Let’s do it.”', tip: 'Use it once today. Twice is how Kaew started.' },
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
/** dow: the one weekday the custom is tied to (0 = Sunday), if any. hm: its hour and minute in Bangkok. count: how many of the offering, if the custom fixes a number. */
export interface Wish { name: Lt; where: Lt; when: Lt; bring: Lt; tip: Lt; by: 'kaew' | 'mango'; dest: string; dow?: number; hm?: [number, number]; count?: number }
/** Sources (checked 21 Dec 2026): Time Out Bangkok shrine pages, Khaosod English, TAGTHAi Ratchaprasong guide. */
export const WISH: Record<WishKind, Wish> = {
  love: { name: { en: 'Trimurti shrine', th: 'ศาลพระตรีมูรติ' }, where: { en: 'in front of centralwOrld', th: 'หน้าเซ็นทรัลเวิลด์' },
    when: { en: 'Thu 9:30 pm', th: 'พฤหัสฯ 3 ทุ่มครึ่ง' }, bring: { en: 'Nine red roses', th: 'กุหลาบแดง 9 ดอก' }, dow: 4, hm: [21, 30], count: 9,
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
  if (d === 0) return th ? 'คืนนี้' : tx('tonight');
  if (d === 1) return th ? 'พรุ่งนี้' : tx('tomorrow');
  return th ? `อีก ${d} วัน` : tx("in {0} days", d);
}

/** "No mask needed" / "Sensitive? Mask up" / "Wear a mask today" from the Thai PM2.5 bands. */
export function maskLine(th: boolean, pm: number): string {
  const b = airBand(pm);
  if (b === 'good') return th ? 'ไม่ต้องใส่แมสก์' : tx('No mask needed');
  if (b === 'moderate') return th ? 'แพ้ฝุ่นง่าย พกแมสก์ไว้' : tx('Sensitive? Mask up');
  return th ? 'วันนี้ใส่แมสก์ด้วยนะ' : tx('Wear a mask today');
}

/** The live PM2.5 reading the Treasure tab already uses (Open-Meteo, cached on the phone). null until it arrives or if it is refused. */
export function useAir(): Air | null {
  const [air, setAir] = useState<Air | null>(null);
  useEffect(() => { const ac = new AbortController(); void fetchAir(ac.signal).then((a) => { if (!ac.signal.aborted) setAir(a); }); return () => ac.abort(); }, []);
  return air;
}

// ───────────── small craft pieces ─────────────
export const calm = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const buzz = () => { try { if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(8); } catch { /* no haptics on this phone */ } };
export const tap = (fn: () => void) => ({ role: 'button' as const, tabIndex: 0, onClick: () => { buzz(); fn(); },
  onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } } });
/** The card leans toward the finger while it is held, like a physical card. */
export const lean = {
  onPointerDown: (e: PointerEvent<HTMLElement>) => { const el = e.currentTarget, r = el.getBoundingClientRect();
    el.style.setProperty('--ry', `${(((e.clientX - r.left) / r.width) - 0.5) * 8}deg`); el.style.setProperty('--rx', `${(0.5 - ((e.clientY - r.top) / r.height)) * 8}deg`); el.style.setProperty('--ps', '.975'); },
  onPointerUp: (e: PointerEvent<HTMLElement>) => { const el = e.currentTarget; el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ps', '1'); },
  onPointerLeave: (e: PointerEvent<HTMLElement>) => { const el = e.currentTarget; el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ps', '1'); },
};
const named = (on: boolean): CSSProperties => (on ? ({ viewTransitionName: 'tb-morph' } as CSSProperties) : {});
const bgUrl = (u: string): CSSProperties => ({ backgroundImage: `url("${u}")` });
export const ownPlanPhoto = () => media('trip/bkk-sukhumvit-night.webp');
const two = (n: number) => String(n).padStart(2, '0');

/**
 * A parrot in the scene. It lands on its perch, breathes, and every few seconds does its bit (pose b, with a hop).
 * Each pose carries a shadow layer and a light layer cut to the bird's own shape, so the scene can light it (pink from the sign, warm from the candles, dark on the far side).
 * `nudge` changing makes it react at once with pose n (a tap on the sign, a new wish).
 */
function Bird(p: { a: string; b: string; n?: string; every: number; nudge?: number; cls?: string }) {
  const [pose, setPose] = useState(0);
  const [act, setAct] = useState(0);
  const run = useRef<(i: number) => void>(() => undefined);
  useEffect(() => {
    let back = 0;
    run.current = (i) => { setPose(i); setAct((x) => x + 1); window.clearTimeout(back); back = window.setTimeout(() => setPose(0), 1700); };
    if (calm()) return () => window.clearTimeout(back);
    const first = window.setTimeout(() => run.current(1), 3600);
    const loop = window.setInterval(() => { if (!document.hidden) run.current(1); }, p.every);
    return () => { window.clearTimeout(first); window.clearInterval(loop); window.clearTimeout(back); };
  }, [p.every]);
  const seen = useRef(p.nudge);
  useEffect(() => { if (p.nudge !== seen.current) { seen.current = p.nudge; run.current(p.n ? 2 : 1); } }, [p.nudge, p.n]);
  const srcs = p.n ? [p.a, p.b, p.n] : [p.a, p.b];
  return (
    <span className={`tb-bird${p.cls ? ` ${p.cls}` : ''}`} aria-hidden="true">
      <span className={`tb-hop${act ? ' go' : ''}`} key={act}>
        {srcs.map((s, i) => {
          const shape = { WebkitMaskImage: `url("${big(s)}")`, maskImage: `url("${big(s)}")` } as CSSProperties;
          return <span key={s} className={`tb-pose${i === pose ? ' on' : ''}`}><img src={big(s)} alt="" /><i className="tb-tone" style={shape} /><i className="tb-lite" style={shape} /></span>;
        })}
      </span>
    </span>
  );
}

/**
 * A full-screen page's voice: the parrot stands big on the button row and says its line as plain text on the picture (no chat box).
 * Mango and Kaew each have their own resting pose and their own bit.
 */
export function PageSay(p: { by: 'kaew' | 'mango'; name: string; line?: string | null; poses?: [string, string, string?]; nudge?: number; lit?: boolean }) {
  const [a, b, n] = p.poses ?? (p.by === 'mango' ? ['m_cam', 'm_roll'] : ['k_talk', 'k_curious']);
  return (
    <div className={`pg-say by-${p.by}`}>
      <Bird a={a} b={b} n={n} every={p.by === 'mango' ? 7200 : 8400} nudge={p.nudge} cls={p.lit ? 'lit' : undefined} />
      {p.line ? <p><b>{tx(p.name)}</b>{tx(p.line)}</p> : null}
    </div>
  );
}

/** True only when this phone really has a voice for the language, so the listen button never shows up dead. */
export function useVoice(lang: string): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const check = () => setOk(window.speechSynthesis.getVoices().some((v) => v.lang.toLowerCase().startsWith(lang)));
    check(); window.speechSynthesis.addEventListener?.('voiceschanged', check);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', check);
  }, [lang]);
  return ok;
}
export function say(text: string, lang: string) {
  try { const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.rate = 0.85; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch { /* silent */ }
}

// ───────────── 1. On today: a stack of posters. The front one is thrown to the back every few seconds, or with a flick ─────────────
function Deck(p: { th: boolean; day: string; picks: TodayPick[]; onOpen: () => void; vt: boolean }) {
  const { th, picks } = p; const n = picks.length;
  const [at, setAt] = useState(0);
  const [fly, setFly] = useState(false);
  const hold = useRef(false);
  const drag = useRef<{ x: number; dx: number } | null>(null);
  const moved = useRef(false);
  const front = useRef<HTMLDivElement | null>(null);
  const next = useRef<() => void>(() => undefined);
  next.current = () => { if (n < 2 || fly) return; setFly(true); window.setTimeout(() => { setAt((x) => (x + 1) % n); setFly(false); }, 430); };
  useEffect(() => {
    if (n < 2 || calm()) return;
    const t = window.setInterval(() => { if (!hold.current && !document.hidden) next.current(); }, 5200);
    return () => window.clearInterval(t);
  }, [n]);
  const setDrag = (dx: number, on: boolean) => { const el = front.current; if (!el) return; el.classList.toggle('drag', on); el.style.setProperty('--dx', `${dx}px`); el.style.setProperty('--dr', `${dx / 22}deg`); };
  const end = () => { const d = drag.current; drag.current = null; hold.current = false; if (!d) return; setDrag(0, false); if (d.dx < -46) { buzz(); next.current(); } };
  return (
    <div className="tb-deck" id="tbPick" style={named(p.vt)} role="button" tabIndex={0}
      onClick={() => { if (moved.current) { moved.current = false; return; } buzz(); p.onOpen(); }}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.onOpen(); } }}
      onPointerDown={(e) => { hold.current = true; moved.current = false; drag.current = { x: e.clientX, dx: 0 }; }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; d.dx = e.clientX - d.x; if (Math.abs(d.dx) > 8) { moved.current = true; setDrag(Math.min(24, d.dx), true); } }}
      onPointerUp={end} onPointerCancel={end} onPointerLeave={end}>
      {picks.map((k, i) => {
        const pos = (i - at + n) % n;
        const price = th ? k.price_th : tx(k.price_en);
        const meta = [th ? k.time_th : tx(k.time_en), th ? k.venue_th : tx(k.venue_en)].filter(Boolean).join(' · ');
        return (
          <div key={k.id} ref={pos === 0 ? front : undefined} className={`dk-c ${fly && pos === 0 ? 'fly' : `p${Math.min(pos, 3)}`}`} aria-hidden={pos !== 0}>
            <span className="dk-ph" aria-hidden="true" style={{ ...bgUrl(pickPhoto(k)), backgroundPosition: photoPos(pickPhoto(k)) }} />
            <span className="dk-scrim" aria-hidden="true" />
            <span className="tb-cap"><i className="tb-live pink" aria-hidden="true" />{th ? 'วันนี้มีอะไร' : tx('On today')}</span>
            {n > 1 ? <span className="tb-cap dk-n">{i + 1}/{tx(n)}</span> : null}
            <div className="dk-txt">
              <h3>{th ? k.title_th : tx(k.title_en)}</h3>
              <p>{tx(meta)}{price ? <em>{tx(price)}</em> : null}</p>
              {n > 1 && pos === 0 && !fly ? <span className="dk-bar" aria-hidden="true" key={`bar-${at}`}><i /></span> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ───────────── 2. Mask today? The skyline is the answer: crisp and twinkling in clean air, swallowed by haze in bad air ─────────────
const TWINKLE: [number, number, number, number][] = [[8, 64, 0, 2.6], [19, 71, 1.1, 3.4], [27, 58, .4, 2.2], [36, 77, 2.0, 3.0], [44, 66, .8, 2.8], [52, 60, 1.6, 3.6], [61, 73, .2, 2.4], [69, 63, 2.4, 3.2],
  [77, 79, 1.3, 2.7], [85, 68, .6, 3.8], [92, 61, 1.9, 2.5], [14, 84, 2.7, 3.1], [57, 88, 1.0, 2.9], [81, 90, .3, 3.5],
  [72, 9, .5, 3.3], [88, 21, 1.8, 4.1], [58, 30, 2.6, 3.7], [94, 36, .9, 4.4], [80, 39, 2.2, 3.9]];
/** 0 = the reading of a clear night, 1 = the city can't be seen. 13 gives ~0, Thailand's limit (37.5) ~0.33, 75 ~0.8. */
const hazeOf = (pm: number) => Math.max(0, Math.min(1, (pm - 12) / 78));
function MaskFace(p: { th: boolean; air: Air | null }) {
  const { th, air } = p;
  const clear = !!air && hazeOf(air.pm) < 0.2;
  return (
    <>
      <span className="mk-sky" aria-hidden="true" style={bgUrl(SCENE.sky())} />
      <span className="mk-tw" aria-hidden="true">{TWINKLE.map(([x, y, t, d], i) => <i key={i} className={y < 40 ? 'st' : ''} style={{ left: `${x}%`, top: `${y}%`, ['--t' as string]: `${t}s`, ['--d' as string]: `${d}s` }} />)}</span>
      <span className="mk-plane" aria-hidden="true" />
      <span className="mk-haze" aria-hidden="true" /><span className="mk-fog" aria-hidden="true" />
      <span className="mk-scrim" aria-hidden="true" />
      <span className="tb-cap">{th ? 'ต้องใส่แมสก์ไหม' : tx('Mask today?')}</span>
      {air ? (
        <div className="mk-txt" key={clear ? 'c' : 'h'}>
          <h3>{maskLine(th, air.pm)}</h3>
          <p><i className={`tb-live${clear ? '' : ' pink'}`} aria-hidden="true" />{tx("PM2.5")}{" "}<b>{Math.round(air.pm)}</b><span>{th ? `เกณฑ์ ${PM_LIMIT}` : tx("limit {0}", PM_LIMIT)}</span></p>
        </div>
      ) : <div className="mk-txt"><h3>{th ? 'เช็กค่าฝุ่นก่อนออกไป' : tx('Check the air before you go')}</h3></div>}
    </>
  );
}

// ───────────── 3. Slang of the day: the word is a neon sign on a Yaowarat wall. It strikes on, one tube buzzes, Mango sits on its cable ─────────────
function Neon(p: { word: string; lang: string; size: string; k: number }) {
  const parts = useMemo(() => {
    try {
      const S = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => { segment: (t: string) => Iterable<{ segment: string }> } }).Segmenter;
      if (S) return Array.from(new S(p.lang, { granularity: 'grapheme' }).segment(p.word), (x) => x.segment);
    } catch { /* older phone: the sign lights as one piece */ }
    return [p.word];
  }, [p.word, p.lang]);
  const buzzAt = Math.max(0, parts.length - 2);
  return (
    <div className={`ne-word l-${p.lang}`} lang={p.lang} style={{ fontSize: p.size }} aria-label={p.word}>
      <span className="ne-off" aria-hidden="true">{tx(p.word)}</span>
      <span className="ne-on" aria-hidden="true" key={p.k}>{parts.map((c, i) => <b key={i} className={i === buzzAt ? 'bz' : ''}>{tx(c)}</b>)}</span>
    </div>
  );
}
const wordSize = (w: string, tall: boolean) => (w.length <= 5 ? (tall ? 'min(116px, 28vw)' : 'min(58px, 14.6vw, 8.4vh)') : w.length <= 8 ? (tall ? 'min(74px, 18vw)' : 'min(36px, 9.4vw, 5.6vh)') : (tall ? 'min(54px, 13.5vw)' : 'min(28px, 7.4vw, 4.4vh)'));
function SlangFace(p: { th: boolean; day: string; tall?: boolean }) {
  const [said, setSaid] = useState(0);
  const { th } = p;
  const sEn = SLANG_EN[slangIndex(p.day, SLANG_EN.length)], sTh = SLANG_TH[slangIndex(p.day, SLANG_TH.length)];
  const word = th ? sTh.w : sEn.w, lang = th ? 'en' : 'th';
  const voice = useVoice(lang);
  const again = (e: { stopPropagation: () => void }) => { e.stopPropagation(); buzz(); setSaid((x) => x + 1); if (voice) say(word, lang === 'th' ? 'th-TH' : 'en-US'); };
  return (
    <>
      <span className="ne-wall" aria-hidden="true" style={bgUrl(SCENE.wall())} />
      <span className="ne-halo" aria-hidden="true" key={`h${said}`} />
      <span className="tb-cap">{th ? 'ศัพท์วันนี้' : tx('Slang of the day')}</span>
      <div className="ne-sign" {...(p.tall ? { onClick: again, role: 'button', 'aria-label': th ? 'ฟังเสียง' : tx('Hear it') } : {})}>
        <Neon word={word} lang={lang} size={wordSize(word, !!p.tall)} k={said} />
        {th ? null : <p className="ne-say" key={`s${said}`}>{tx(sEn.say)}</p>}
        {p.tall ? <span className="ne-tap" aria-hidden="true">{th ? 'แตะป้าย' : tx('Tap the sign')}</span> : null}
      </div>
      {p.tall ? null : <p className="ne-mean">{th ? sTh.mean : tx(sEn.mean)}</p>}
      {p.tall && voice ? (
        <button type="button" className="tb-hear" aria-label={th ? 'ฟังเสียง' : tx('Hear it')} onClick={again}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" fill="currentColor" /><path d="M15.2 9a4.2 4.2 0 0 1 0 6M17.6 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        </button>
      ) : null}
      {p.tall ? (
        <div className="pg-foot">
          <p className="ne-mean">{th ? sTh.mean : tx(sEn.mean)}</p>
          <PageSay by="mango" name={th ? 'มะม่วง' : tx('Mango')} line={th ? null : sEn.tip} poses={['m_look', 'm_roll', 'm_side']} nudge={said} lit />
        </div>
      ) : (
        <>
          <svg className="ne-wire" viewBox="0 0 100 22" preserveAspectRatio="none" aria-hidden="true"><path d="M-2 5 Q 52 21 102 9" fill="none" stroke="#05040A" strokeWidth="1.7" vectorEffect="non-scaling-stroke" /></svg>
          <Bird a="m_look" b="m_roll" n="m_side" every={7400} nudge={said} cls="lit" />
        </>
      )}
    </>
  );
}

// ───────────── 4. Wish of the day: the real place at night, incense burning, the offering counted out, a clock running to the right hour ─────────────
/** Incense smoke: soft puffs rise from the stick tips, widen and drift. One small canvas; it stops while the tab is hidden. */
function useSmoke(ref: RefObject<HTMLCanvasElement | null>, ex: number, ey: number) {
  useEffect(() => {
    const cv = ref.current; if (!cv || calm()) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0, h = 0;
    const fit = () => { const r = cv.getBoundingClientRect(); w = r.width; h = r.height; cv.width = Math.max(1, Math.round(w * dpr)); cv.height = Math.max(1, Math.round(h * dpr)); };
    fit();
    const puff = document.createElement('canvas'); puff.width = puff.height = 64;
    const pc = puff.getContext('2d'); if (!pc) return;
    const g = pc.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,236,245,.5)'); g.addColorStop(.45, 'rgba(255,220,236,.17)'); g.addColorStop(1, 'rgba(255,220,236,0)');
    pc.fillStyle = g; pc.fillRect(0, 0, 64, 64);
    const ps: { x: number; y: number; age: number; life: number; ph: number; r: number }[] = [];
    let raf = 0, last = performance.now(), acc = 0;
    const step = (t: number) => {
      raf = requestAnimationFrame(step);
      if (document.hidden) { last = t; return; }
      const dt = Math.min(50, t - last) / 16.7; last = t; acc += dt;
      while (acc > 6) { acc -= 6; for (const off of [-6, 0, 6]) ps.push({ x: w * ex + off, y: h * ey, age: 0, life: 170 + Math.random() * 110, ph: Math.random() * 6.28, r: 2.5 + Math.random() * 2 }); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); ctx.globalCompositeOperation = 'lighter';
      for (let i = ps.length - 1; i >= 0; i--) {
        const q = ps[i]; q.age += dt; if (q.age > q.life) { ps.splice(i, 1); continue; }
        const k = q.age / q.life;
        q.y -= (0.5 + k * 0.4) * dt; q.x += (Math.sin(q.age * 0.034 + q.ph) * (0.12 + k * 0.95) - 0.22 * k) * dt;
        const r = q.r + k * 24;
        ctx.globalAlpha = Math.sin(Math.PI * Math.min(1, k * 1.04)) * 0.46 * (1 - k * 0.35);
        ctx.drawImage(puff, q.x - r, q.y - r, r * 2, r * 2);
      }
    };
    raf = requestAnimationFrame(step);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null; ro?.observe(cv);
    return () => { cancelAnimationFrame(raf); ro?.disconnect(); };
  }, [ref, ex, ey]);
}
/** A running clock to the next time the custom falls due (Bangkok time). '' when the custom has no fixed hour. */
function useCountdown(th: boolean, dow?: number, hm?: [number, number]): string {
  const calc = () => {
    if (dow == null || !hm) return '';
    const now = Date.now(), bk = new Date(now + 7 * 3_600_000);
    let target = Date.UTC(bk.getUTCFullYear(), bk.getUTCMonth(), bk.getUTCDate() + ((dow - bk.getUTCDay() + 7) % 7), hm[0], hm[1]) - 7 * 3_600_000;
    if (target <= now) target += 7 * 86_400_000;
    const s = Math.floor((target - now) / 1000), d = Math.floor(s / 86_400);
    const clock = `${two(Math.floor((s % 86_400) / 3600))}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
    return d === 0 ? clock : th ? `${d} วัน ${clock}` : `${d} ${d === 1 ? 'day' : 'days'} ${clock}`;
  };
  const [v, setV] = useState(calc);
  useEffect(() => { setV(calc()); const t = window.setInterval(() => setV(calc()), 1000); return () => window.clearInterval(t); }, [th, dow, hm?.[0], hm?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
}
/** Where the three candle flames sit in the shrine picture (% of its width and height); the same in all three pictures. */
const FLAMES: [number, number][] = [[56.9, 57.2], [58.9, 60.9], [63.2, 59.2]];
function Kinds(p: { th: boolean; kind: WishKind; onKind: (k: WishKind) => void }) {
  const i = WISH_KINDS.indexOf(p.kind);
  return (
    <span className="tb-seg" role="radiogroup" aria-label={p.th ? 'ขอพรเรื่อง' : tx('Wish for')} style={{ ['--i' as string]: i }}>
      <i className="tb-thumb" aria-hidden="true" />
      {WISH_KINDS.map((k) => (
        <button type="button" role="radio" aria-checked={p.kind === k} key={k} data-kind={k} className={p.kind === k ? 'on' : ''}
          onClick={(e) => { e.stopPropagation(); buzz(); p.onKind(k); }}>{p.th ? KIND_LABEL[k].th : tx(KIND_LABEL[k].en)}</button>
      ))}
    </span>
  );
}
/** One rose, seen from the side: the bloom, its stem and a leaf. Nine of them are laid down in a row. */
const Rose = (p: { n: number }) => (
  <svg viewBox="0 0 12 24" style={{ ['--n' as string]: p.n }} aria-hidden="true">
    <path d="M6 11.5V23" stroke="#2F7A4B" strokeWidth="1.3" strokeLinecap="round" fill="none" />
    <path d="M6 17.5c2.6-.2 3.8-1.7 3.9-3.4-2 .1-3.5 1.2-3.9 3.4z" fill="#2F7A4B" />
    <path d="M6 12.2c-3 0-4.9-2.2-4.9-5 0-1.6.6-3 1.6-4 .5 1 1.3 1.6 2.2 1.8C5.1 3.6 5.5 2 6.6.8c1.3 1.3 2 2.7 2.1 4 .7-.3 1.3-.9 1.7-1.6.6.9.9 2 .9 3.2 0 3.2-2.200 5.800-5.300 5.800z" fill="#E11D4E" />
    <path d="M6 12.2c-1.900-1.300-2.600-3.100-2.100-5.400M6 12.200c1.700-1.200 2.500-3 2.300-5.300M6 12.200V6.400" stroke="#8A0B2C" strokeWidth=".9" strokeLinecap="round" fill="none" />
    <path d="M3.200 4.600c.4 1.200 1.500 2 2.800 2 1.200 0 2.200-.6 2.700-1.700" stroke="#FF7C9E" strokeWidth=".8" strokeLinecap="round" fill="none" />
  </svg>
);
function WishFace(p: { th: boolean; day: string; kind: WishKind; onKind: (k: WishKind) => void; tall?: boolean; actions?: ReactNode }) {
  const { th } = p; const w = WISH[p.kind];
  const cv = useRef<HTMLCanvasElement | null>(null);
  useSmoke(cv, 0.455, 0.492);
  const clock = useCountdown(th, w.dow, w.hm);
  const soon = wishCountdown(th, p.day, w.dow);
  return (
    <>
      <span className="wi-scene" aria-hidden="true">
        {WISH_KINDS.map((k) => <span key={k} className={`wi-ph${k === p.kind ? ' on' : ''}`} style={bgUrl(SCENE.wish(k))} />)}
        <span className="wi-flames">{FLAMES.map(([x, y], i) => <i key={i} style={{ left: `${x}%`, top: `${y}%`, ['--n' as string]: i }} />)}</span>
        <canvas className="wi-smoke" ref={cv} />
      </span>
      <span className="wi-scrim" aria-hidden="true" />
      <span className="tb-cap">{th ? 'ขอพรวันนี้' : tx('Wish of the day')}</span>
      <Kinds th={th} kind={p.kind} onKind={p.onKind} />
      <div className="wi-txt" key={p.kind}>
        <h3>{th ? w.name.th : tx(w.name.en)}</h3>
        <p className="wi-where">{th ? w.where.th : tx(w.where.en)}</p>
        <p className="wi-when"><b>{th ? w.when.th : tx(w.when.en)}</b>{clock ? <em className="wi-clock" aria-label={soon}>{tx(clock)}</em> : null}</p>
        <p className="wi-bring">{w.count ? <span className="wi-roses" aria-hidden="true">{Array.from({ length: w.count }, (_, i) => <Rose key={i} n={i} />)}</span> : null}<span>{th ? w.bring.th : tx(w.bring.en)}</span></p>
      </div>
      {p.tall ? (
        <div className="pg-foot">
          <PageSay key={w.by} by={w.by} name={w.by === 'mango' ? (th ? 'มะม่วง' : tx('Mango')) : (th ? 'แก้ว' : tx('Kaew'))} line={th ? w.tip.th : tx(w.tip.en)} poses={w.by === 'mango' ? ['m_cam', 'm_side'] : ['k_hope', 'k_joy']} nudge={WISH_KINDS.indexOf(p.kind)} />
          {tx(p.actions)}
        </div>
      ) : <Bird a="k_hope" b="k_joy" every={8600} nudge={WISH_KINDS.indexOf(p.kind)} />}
    </>
  );
}

// ───────────── the one screen ─────────────
export function TodayBoard(p: { th: boolean; day: string; picks: TodayPick[]; air: Air | null; kind: WishKind; onKind: (k: WishKind) => void; onOpen: (sec: 'pick' | 'slang' | 'wish') => void; vt?: 'pick' | 'slang' | 'wish' | null }) {
  const { th } = p;
  // until the reading arrives the city sits behind a light veil; then the picture settles to the truth (it clears, or the haze thickens)
  const hz = p.air ? hazeOf(p.air.pm) : 0.45;
  return (
    <div className={`td-scroll tb${p.picks.length ? '' : ' no-pick'}`} id="pplTodayBoard">
      {p.picks.length ? <Deck th={th} day={p.day} picks={p.picks} onOpen={() => p.onOpen('pick')} vt={p.vt === 'pick'} /> : null}
      <div className={`tb-t tb-mask ${!p.air ? 'is-wait' : hz < 0.2 ? 'is-clear' : 'is-hazy'}`} id="tbMask" style={{ ['--hz' as string]: hz.toFixed(3) }}>
        <MaskFace th={th} air={p.air} />
      </div>
      <div className="tb-t tb-slang" id="tbSlang" {...tap(() => p.onOpen('slang'))} {...lean} style={named(p.vt === 'slang')}>
        <SlangFace th={th} day={p.day} />
      </div>
      <div className={`tb-t tb-w tb-wish k-${p.kind}`} id="tbWish" {...tap(() => p.onOpen('wish'))} {...lean} style={named(p.vt === 'wish')}>
        <WishFace th={th} day={p.day} kind={p.kind} onKind={p.onKind} />
      </div>
    </div>
  );
}

// ───────────── the same two scenes as full-screen pages (the second screen is pages you swipe up through, like Reels) ─────────────
export function SlangSection(p: { th: boolean; day: string; slide: number; morph?: boolean }) {
  return (
    <section className="td-pick tb-sec pg" data-slide={p.slide} data-sec="slang" id="pplTodaySlang">
      <div className="tb-t tb-slang tb-tall" style={named(!!p.morph)}><SlangFace th={p.th} day={p.day} tall /></div>
    </section>
  );
}

export function WishSection(p: { th: boolean; day: string; kind: WishKind; onKind: (k: WishKind) => void; slide: number; onMakePlan: () => void; morph?: boolean }) {
  const { th } = p;
  return (
    <section className="td-pick tb-sec pg" data-slide={p.slide} data-sec="wish" id="pplTodayWish">
      <div className={`tb-t tb-wish tb-tall k-${p.kind}`} style={named(!!p.morph)}>
        <WishFace th={th} day={p.day} kind={p.kind} onKind={p.onKind} tall actions={(
          <div className="td-btns">
            <a className="td-go" href={wishMaps(p.kind)} target="_blank" rel="noopener noreferrer" data-act="go">{th ? 'ไป' : tx('Go')}</a>
            <button type="button" className="td-plan" data-act="make" onClick={p.onMakePlan}>{th ? 'ชวนคนไปด้วย' : tx('Make it a plan')}</button>
          </div>
        )} />
      </div>
    </section>
  );
}
