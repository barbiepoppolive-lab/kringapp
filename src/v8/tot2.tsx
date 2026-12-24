/**
 * This or That v2 (founder 3 Dec 23:00): the vote-twin magic on the card itself, for new visitors too.
 *  · before the vote: "Vote and meet your secret twin 👀 · faces show after 5 messages", a row of locked, server-blurred voters on each
 *    side (m297 kr8_tot_public: aggregated count + 12x16 px server blurs only; never a name, photo or id) and a live count.
 *  · a signed-out visitor taps a side → the pick waits on this phone → "Your twin is waiting 👀 Join to see who" → sign-in → the vote
 *    is cast right after the card → the twin row opens.
 *  · after the vote: "Your twin picked <choice> too · say hi, faces show at 5" with one big Say hi.
 *  · the twin who receives a hello: "Your secret twin said hi 👀 · reply to see their face".
 * One language at a time; no face is ever promised before both sides sent 5 messages.
 * Reveal (founder 4 Dec 20:15, m303 kr8_tot_reveal): a signed-out pick → one line from real votes (most / few / split, never numbers)
 *    → 3-4 real members who picked the same slide in blurred (initial · area, server blurs) → ONE unblurs to a real face + first name
 *    → the main button becomes "Say hi to <name>". "Faces show after 5 messages" stays inside chat only. Never fake people:
 *    without m303 rows the sheet is the plain one.
 */
import { useBackLayerOver } from './backStack';
import { tx } from './tx';
import { v8sfx } from './v8sfx';
import { Tip } from './V9Info';
import { useEffect, useRef, useState } from 'react';
import { KX_AREA_TH } from './v5Strings';
import { MysteryFan } from './mystery';
import './tot2.css';

export type TotPublic = { day: string; q_en: string; q_th: string; a_en: string; a_th: string; b_en: string; b_th: string; a_img: string | null; b_img: string | null;
  n: number; a_blur: string[]; b_blur: string[];
  /** m303: real members to reveal (false/absent: the plain sheet) */ reveal?: boolean;
  /** m303: the question is today's (a pick on an older question is not cast as today's vote) */ live?: boolean;
  a_line?: TotLine; b_line?: TotLine; a_tw?: TotTwin[]; b_tw?: TotTwin[] };
/** m303: one word per side, worked out on the server from all votes (never a number on screen) */
export type TotLine = 'major' | 'minor' | 'split';
/** m303: a member who picked that side. Blurred cards: initial + area + the 12x16 px server blur only; the face card adds name + photo. */
export type TotTwin = { face: boolean; i: string; area: string | null; blur: string; name?: string; photo?: string;
  /** face card only: an opaque token (md5 of member + question day) the server turns back into this member after sign-up, if still eligible */ k?: string };
type K = 'a' | 'b';
const T = {
  en: { cap: 'This or that', tease: 'Vote +1 Ring and meet your Kring twin 👀', tease2: 'Faces show after 5 messages each', n: (n: number) => (n === 1 ? '1 vote today' : `${n} votes today`),
    or: 'or', award: '🏆 Best answers win +5 at 8pm', waitH: 'Your twin is waiting 👀',
    twinP: (c: string) => `Your twin picked ${c} too. Say hi, faces show after 5 messages each.`, twinR: '+2 Rings for a reply · +3 Rings each when you both reveal', share: 'Share', hi: 'Say hi to your twin', inH: 'Your Kring twin said hi 👀', inP: 'Reply to see their face', yours: 'Your pick',
    line: { major: 'You and most of Bangkok 🙌', minor: 'Rare pick: only a few chose this 👀', split: 'Kring is split on this 🤝' } as Record<TotLine, string>,
    waitP: (c: string) => `See who in Bangkok picked ${c} too. Join to find your Kring twin.`, same: 'Picked the same as you', next: 'Vote to see who picked the same', change: 'Change', hiTo: (n: string) => `Say hi to ${n}` },
  th: { cap: 'อันนี้หรืออันนั้น', tease: 'โหวต +1 ริง แล้วเจอแฝดกริ๊งของคุณ 👀', tease2: 'คุยครบคนละ 5 ข้อความ ได้เห็นหน้ากัน', n: (n: number) => `วันนี้โหวตแล้ว ${n} คน`,
    or: 'หรือ', award: '🏆 คำตอบเด็ดได้ +5 ตอนสองทุ่ม', waitH: 'แฝดของคุณรออยู่ 👀',
    twinP: (c: string) => `แฝดของคุณก็เลือก${c} ทักไปเลย คุยครบคนละ 5 ข้อความเห็นหน้ากัน`, twinR: 'ตอบกลับ +2 ริง · เปิดหน้ากันทั้งคู่ คนละ +3 ริง', share: 'แชร์', hi: 'ทักแฝดของคุณ', inH: 'แฝดกริ๊งทักคุณมาแล้ว 👀', inP: 'ตอบกลับเพื่อเห็นหน้ากัน', yours: 'คุณเลือก',
    line: { major: 'คุณเลือกเหมือนคนไทยส่วนใหญ่ 🙌', minor: 'เลือกไม่ซ้ำใคร มีไม่กี่คนที่เลือกแบบนี้ 👀', split: 'คนไทยเสียงแตกกันเลยข้อนี้ 🤝' } as Record<TotLine, string>,
    waitP: (c: string) => `ดูว่าใครในกรุงเทพฯ เลือก${c}เหมือนคุณ สมัครเพื่อเจอแฝดกริ๊งของคุณ`, same: 'เลือกเหมือนคุณ', next: 'โหวตเพื่อดูว่าใครเลือกเหมือนคุณ', change: 'เปลี่ยน', hiTo: (n: string) => `ทักทาย ${n}` },
};
export const totTx = (lang: string) => (lang === 'th' ? T.th : tx(T.en));
const base = () => ((import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL) || '/';
export const placeImg = (f: string | null) => (f ? `${base()}media/places/${f}` : '');
export const totLab = (lang: string, d: TotPublic, k: K) => (lang === 'th' ? (k === 'a' ? d.a_th : d.b_th) : tx(k === 'a' ? d.a_en : d.b_en));

/** Test site only (m297 is not applied): a clearly fake question with no member data at all. */
export const TOT_DEMO: TotPublic = { day: 'demo', q_en: 'Friday night: rooftop bar or soi party?', q_th: 'คืนวันศุกร์: รูฟท็อปบาร์ หรือ ปาร์ตี้ในซอย?',
  a_en: 'Rooftop bar', a_th: 'รูฟท็อปบาร์', b_en: 'Soi party', b_th: 'ปาร์ตี้ในซอย', a_img: 'tot-rooftop-bar.jpg', b_img: 'tot-soi-party.jpg', n: 14, a_blur: [], b_blur: [] };

const PEND = 'kr8_tot_pick';
/** live = false: the landing showed an older question (m303 fallback), so after sign-in the pick is not cast as today's vote. */
export function stashTotPick(day: string, k: K, live = true): void { try { localStorage.setItem(PEND, JSON.stringify({ day, k, live, t: Date.now() })); } catch { /* private */ } }
export function takeTotPick(): { day: string; k: K; live?: boolean } | null {
  try { const p = JSON.parse(localStorage.getItem(PEND) || 'null'); localStorage.removeItem(PEND); return p && Date.now() - p.t < 6 * 3600_000 && (p.k === 'a' || p.k === 'b') ? p : null; } catch { return null; }
}
export function peekTotPick(): { day: string; k: K } | null { try { const p = JSON.parse(localStorage.getItem(PEND) || 'null'); return p && (p.k === 'a' || p.k === 'b') ? p : null; } catch { return null; } }

/** "Say hi to <name>": the revealed member's token rides through sign-up (LINE / Google / email, card and face steps). This tab first
 *  (sessionStorage), a 6-hour copy on the phone for the LINE app hand-off. The server re-checks the member is still eligible. */
const HI = 'kr8_tot_hi';
export type TotHi = { k: string; name: string; choice: string };
export function stashTotHi(h: TotHi): void {
  const v = JSON.stringify({ ...h, t: Date.now() });
  try { sessionStorage.setItem(HI, v); } catch { /* private */ }
  try { localStorage.setItem(HI, v); } catch { /* private */ }
}
export function takeTotHi(): TotHi | null {
  let raw: string | null = null;
  try { raw = sessionStorage.getItem(HI); sessionStorage.removeItem(HI); } catch { /* private */ }
  try { raw = raw || localStorage.getItem(HI); localStorage.removeItem(HI); } catch { /* private */ }
  try {
    const p = JSON.parse(raw || 'null');
    return p && /^[0-9a-f]{32}$/.test(String(p.k)) && Date.now() - Number(p.t) < 6 * 3600_000 ? { k: p.k, name: String(p.name || ''), choice: String(p.choice || '') } : null;
  } catch { return null; }
}
/** the friendly first hello, pre-filled and editable; the member sends it themselves */
export const totHiBody = (lang: string, name: string, choice: string) => (lang === 'th'
  ? `สวัสดี ${name}! 👋 เราก็เลือก "${choice}" เหมือนกันเลย 🙌`
  : tx("Hi {0}! 👋 I picked \"{1}\" too 🙌", name, choice));

const LockIc = () => <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="#fff" /><path d="M8 11V8a4 4 0 018 0v3" stroke="#fff" strokeWidth="2.4" fill="none" /></svg>;
/** 3 locked blurred faces (server blurs) or soft locked placeholders */
export function BlurRow(p: { blurs: string[]; n?: number; cls?: string }) {
  const k = p.n ?? 3;
  const cells = Array.from({ length: k }, (_, i) => p.blurs[i] || null);
  return (
    <span className={`t2-row ${p.cls || ''}`} aria-hidden="true">
      {cells.map((b, i) => <i key={i} className={b ? '' : `ph p${i % 3}`} style={b ? { backgroundImage: `url('${b}')` } : undefined}><LockIc /></i>)}
    </span>
  );
}

/** The card for anyone without a vote yet (landing: compact; Ask BKK signed-out: full). Tap a side = the vote. */
export function TotTeaser(p: { lang: string; d: TotPublic; compact?: boolean; onPick: (k: K) => void; /** visitor Me: its own id */ id?: string;
  /** 23 Dec: a guest's pick is kept on this phone and shown when the card comes back */ keep?: boolean }) {
  const t = totTx(p.lang);
  const [pk, setPk] = useState<K | null>(null);
  useEffect(() => { if (!p.keep) return; const s = peekTotPick(); setPk(s && s.day === p.d.day ? s.k : null); }, [p.keep, p.d.day]);
  return (
    <section className={`t2${p.compact ? ' compact' : ''}${p.keep ? ' t2-keep' : ''}`} id={p.id || (p.compact ? 'totLand' : 'totTease')} lang={p.lang}>
      <p className="t2-cap">{t.cap}</p>
      <h3 className={`t2-q${(p.lang === 'th' ? p.d.q_th : tx(p.d.q_en)).length > 58 ? ' long' : ''}`}>{p.lang === 'th' ? p.d.q_th : tx(p.d.q_en)}</h3>
      <div className="t2-pair">
        {(['a', 'b'] as K[]).map((k) => (
          <button type="button" key={k} data-side={k} className={`t2-side${pk === k ? ' mine' : p.keep && pk ? ' tr-off' : ''}`} aria-pressed={p.keep ? pk === k : undefined} onClick={() => { setPk(k); p.onPick(k); }}>
            <img src={placeImg(k === 'a' ? p.d.a_img : p.d.b_img)} alt="" draggable={false} />
            <span className="t2-fade" aria-hidden="true" />
            <b className="t2-lab">{totLab(p.lang, p.d, k)}</b>
            {p.keep && pk === k ? <small className="t2-yours">{t.yours}</small> : <BlurRow blurs={k === 'a' ? p.d.a_blur : p.d.b_blur} />}
          </button>
        ))}
        <span className="toth-seam" aria-hidden="true"><i /></span>
        <span className="t2-or" aria-hidden="true">{t.or}</span>
      </div>
      {/* 4 Dec (founder): no "faces show after 5 messages" line here and no "Best answers win +5" inside the card (the bar under
          the card already says it); "secret twin" reads "Kring twin"; the vote line is words, never a count */}
      {/* 23 Dec: neither line is true for a guest whose pick only sits on this phone ("Your pick" on the side says enough) */}
      {p.keep && pk ? (p.compact ? null : <MysteryFan id="t2Kept" lang={p.lang} faces={pk === 'a' ? [...p.d.a_blur, ...p.d.b_blur] : [...p.d.b_blur, ...p.d.a_blur]} line={totV2Tx(p.lang).open} />) : <>
      {p.compact ? <p className="t2-tease" id="t2Tease"><b>{t.tease}</b></p> : <MysteryFan id="t2Tease" lang={p.lang} faces={[...p.d.a_blur, ...p.d.b_blur]} line={t.tease} />}
      {/* 25 Dec: an older question (live = false, shown when today's has too few votes) never says "Be the first to vote" */}
      {p.d.live === false && !p.d.n ? null : <p className="t2-meta"><span className="t2-live" aria-hidden="true" />{totVoteWord(p.lang, p.d.n)}</p>}
      </>}
    </section>
  );
}

/** A soft two-strike glass clink (Web Audio, no file). Only ever called from a tap, so the browser allows the sound. */
let clinkAc: AudioContext | null = null;
export function totClink(): void {
  if (v8sfx('clink', { gain: 0.9 })) return;   // 9 Dec: calibrated sample first; the synth below stays as the fallback
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ac = clinkAc || (clinkAc = new AC());
    if (ac.state === 'suspended') void ac.resume();
    const strike = (at: number, f: number, vol: number) => {
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
      g.connect(ac.destination);
      for (const [m, a] of [[1, 1], [2.76, 0.32], [5.4, 0.1]] as const) {
        const o = ac.createOscillator(), og = ac.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(f * m, at); og.gain.value = a; o.connect(og); og.connect(g); o.start(at); o.stop(at + 0.45);
      }
    };
    const t = ac.currentTime + 0.01;
    strike(t, 1568, 0.07); strike(t + 0.075, 2093, 0.045);
  } catch { /* no audio: silent */ }
}
export const totReduced = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
/** "Pichy Review💗" → "Pichy": first word, no emoji or symbols, at most 18 characters */
const firstName = (n: string) => [...(String(n || '').replace(/\p{Extended_Pictographic}|\u{FE0F}|\u{200D}/gu, '').replace(/[^\p{L}\p{N}\p{M} .'-]/gu, '').trim().split(/\s+/)[0] || '')].slice(0, 18).join('');
/** breaks only at the spaces we wrote (Thai has no spaces between words, so the browser could split "มีไม่|กี่คน") */
export const keepPhrases = (line: string) => line.split(' ').flatMap((w, i) => (i ? [' ', <span key={i} className="t2-nw">{w}</span>] : [<span key={i} className="t2-nw">{w}</span>]));
const areaOf = (lang: string, a: string | null) => (!a ? '' : lang === 'th' ? KX_AREA_TH[a] || a : a);

/** m303 reveal: 3-4 real members who picked the same, blurred (initial · area); one slowly unblurs to a real face and first name. */
export function TwinReveal(p: { lang: string; tw: TotTwin[]; open: boolean }) {
  const t = totTx(p.lang);
  const fi = Math.max(0, p.tw.findIndex((x) => x.face));
  useEffect(() => { if (p.open) v8sfx('chirp'); }, [p.open]);   // 9 Dec: one playful chirp as the twin row opens (after a tap, muted = silent)
  // the face card sits in the middle of the row, so the one unblur is the focal point
  const mid = Math.floor((p.tw.length - 1) / 2);
  const order = p.tw.map((_, i) => i).filter((i) => i !== fi);
  order.splice(mid, 0, fi);
  return (
    <div className={`t2-rv n${p.tw.length}${p.open ? ' open' : ''}`} id="t2Reveal" aria-live="polite">
      <p className="t2-rv-cap">{t.same}</p>
      <div className="t2-rv-row">
        {order.map((i, pos) => {
          const m = p.tw[i];
          const face = i === fi && m.face && m.photo;
          const name = face ? firstName(m.name || '') || m.i : m.i;
          const area = areaOf(p.lang, m.area);
          return (
            <span key={i} className={`t2-rv-c${face ? ' face' : ''}`} style={{ animationDelay: `${pos * 90}ms` }} data-face={face ? '1' : undefined}>
              <i className="t2-rv-bl" style={{ backgroundImage: `url('${m.blur}')` }} aria-hidden="true" />
              {face ? <img className="t2-rv-ph" src={m.photo} alt="" draggable={false} /> : null}
              {face ? (
                <b className="t2-rv-lb two">
                  <span className="ini">{m.i}{area ? <small> · {area}</small> : null}</span>
                  <span className="full"><span className="nm">{name}</span>{area ? <small>{area}</small> : null}</span>
                </b>
              ) : <b className="t2-rv-lb"><span>{m.i}{area ? <small> · {area}</small> : null}</span></b>}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** After a signed-out pick. With m303 rows: the line → the reveal → "Say hi to <name>"; otherwise the plain "your twin is waiting" sheet.
 *  The visitor can change the pick (onChange). Sign-up stays LINE / Google / email. */
export function TwinJoinSheet(p: { lang: string; d: TotPublic; k: K; lineOn: boolean; googleOn: boolean; prize: string; trust: string; line: string; google: string; email: string;
  onJoin: (via: 'line' | 'google' | 'email') => void; onClose: () => void; onChange?: (k: K) => void;
  /** onboarding v2 C (switch onb_v2_reveal): no stranger is revealed. invite = the inviter (face + "Say hi to <inviter>"); null = a sentence only */
  v2?: { invite: { name: string; photo: string | null } | null } | null;
  /** onboarding v2 B: Android inside Instagram / Facebook / TikTok — the main button opens the phone's browser */
  out?: string | null; outLabel?: string }) {
  useBackLayerOver(true, p.onClose);
  const t = totTx(p.lang);
  const c = totLab(p.lang, p.d, p.k);
  const tw = (p.k === 'a' ? p.d.a_tw : p.d.b_tw) || [];
  const lineKey = p.k === 'a' ? p.d.a_line : p.d.b_line;
  if (p.v2) return <TwinJoinV2 {...p} v2={p.v2} c={c} lineKey={lineKey} />;
  const rv = !!p.d.reveal && tw.length >= 3 && tw.some((x) => x.face && x.photo);
  const face = rv ? tw.find((x) => x.face) : undefined;
  const who = face ? firstName(face.name || '') : '';
  // stage 0: sheet in · 1: cards slide in · 2: the face unblurs · 3: name + personal button (reduced motion: straight to 3)
  // the stage belongs to one pick: after "Change" the new side starts from 0 in the very first frame (no flash of the old state)
  const start = rv && !totReduced() ? 0 : 3;
  const [st, setSt] = useState<{ k: K; n: number }>(() => ({ k: p.k, n: start }));
  const stage = st.k === p.k ? st.n : start;
  const timers = useRef<number[]>([]);
  useEffect(() => {
    timers.current.forEach((x) => clearTimeout(x)); timers.current = [];
    const k = p.k;
    setSt({ k, n: start });
    if (start === 3) return;
    const go = (n: number, ms: number) => timers.current.push(window.setTimeout(() => setSt({ k, n }), ms));
    go(1, 280); go(2, 1000); go(3, 1950);
    return () => { timers.current.forEach((x) => clearTimeout(x)); timers.current = []; };
  }, [p.k, rv]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); });
  const hi = stage >= 3 && who ? t.hiTo(who) : '';
  const main: 'line' | 'google' | 'email' = p.lineOn ? 'line' : p.googleOn ? 'google' : 'email';
  const mainLabel = hi || (main === 'line' ? p.line : main === 'google' ? p.google : p.email);
  const other: K = p.k === 'a' ? 'b' : 'a';
  const join = (via: 'line' | 'google' | 'email') => { if (face && face.k) stashTotHi({ k: face.k, name: who, choice: c }); p.onJoin(via); };
  return (
    <div className="t2-scrim" id="twinJoin" role="dialog" aria-modal="true" aria-labelledby="t2jH" lang={p.lang} onClick={p.onClose}>
      <div className={`t2-sheet${rv ? ' rv' : ''} st${stage}`} onClick={(e) => e.stopPropagation()}>
        <i className="t2-grab" aria-hidden="true" />
        <div className="t2-pickrow">
          <span className="t2-thumb" style={{ backgroundImage: `url('${placeImg(p.k === 'a' ? p.d.a_img : p.d.b_img)}')` }} aria-hidden="true" />
          <span className="t2-mine"><small>{t.yours}</small><b>{c}</b></span>
          {p.onChange ? <button type="button" className="t2-chg" id="t2Change" onClick={() => p.onChange?.(other)}>{t.change}</button>
            : !rv && (p.k === 'a' ? p.d.a_blur : p.d.b_blur).length ? <BlurRow blurs={p.k === 'a' ? p.d.a_blur : p.d.b_blur} n={Math.min(4, (p.k === 'a' ? p.d.a_blur : p.d.b_blur).length)} cls="lg" /> : null}
        </div>
        {rv && lineKey ? <h2 id="t2jH" key={`h${p.k}`} className="t2-line">{keepPhrases(t.line[lineKey])}</h2> : <h2 id="t2jH">{t.waitH}</h2>}
        {rv ? <TwinReveal key={`r${p.k}`} lang={p.lang} tw={tw} open={stage >= 1} /> : <p className="t2-p">{t.waitP(c)}</p>}
        {main === 'line'
          ? <button type="button" className={`t2-btn line${hi ? ' hi' : ''}`} id="t2Line" onClick={() => join('line')}><LineMark /><span key={mainLabel}>{mainLabel}</span></button>
          : <button type="button" className={`t2-btn${hi ? ' hi' : ''}`} id={main === 'google' ? 't2Google' : 't2Email'} onClick={() => join(main)}><span key={mainLabel}>{mainLabel}</span></button>}
        <p className="t2-prize">{p.prize}</p>
        {main === 'line' || (main === 'google') ? (
          <div className={`t2-alt${main === 'line' && p.googleOn ? '' : ' one'}`}>
            {main === 'line' && p.googleOn ? <button type="button" id="t2Google" onClick={() => join('google')}>{p.google}</button> : null}
            <button type="button" id="t2Email" onClick={() => join('email')}>{p.email}</button>
          </div>
        ) : null}
        <p className="t2-trust">{p.trust}</p>
      </div>
    </div>
  );
}
const LineMark = () => <svg className="t2-lm" viewBox="0 0 40 40" width="22" height="22" aria-hidden="true" focusable="false"><path fill="#fff" d="M20 3C10.1 3 2 9.6 2 17.7c0 7.2 6.4 13.3 15 14.4.6.1 1.4.4 1.6.9.2.5.1 1.2.1 1.7l-.3 1.6c-.1.5-.4 1.8 1.6 1 2-.8 10.7-6.3 14.6-10.8 2.7-2.9 4-5.9 4-8.8C38 9.6 29.9 3 20 3z" /><g fill="#06C755"><path d="M10.5 13.2h1.7v7.1h3.6v1.5h-5.3zM17.3 13.2H19v8.6h-1.7zM20.5 13.2h1.6l3.2 4.5v-4.5H27v8.6h-1.6l-3.2-4.5v4.5h-1.7zM28.5 13.2h5v1.5h-3.3v1.4h3.3v1.5h-3.3v1.4h3.3v1.5h-5z" /></g></svg>;

/** After the vote, above the twin cards: the reveal promise and one big Say hi. */
export function TwinPromise(p: { lang: string; choice: string; onHi: () => void; /** 9 Dec: hi counter text */ label?: string; off?: boolean }) {
  const t = totTx(p.lang);
  return (
    <div className="t2-promise" id="twinPromise" lang={p.lang}>
      <p>{t.twinP(p.choice)}<Tip text={t.twinR} lang={p.lang} id="twinRings" /></p>
      <button type="button" className={`t2-btn pink${p.off ? ' off' : ''}`} id="twinHiBig" disabled={!!p.off} onClick={p.onHi}>{p.label || t.hi}</button>
      <button type="button" className="t2-sharelink" id="twinShare" onClick={() => { try { window.dispatchEvent(new Event('kr8:sharelink')); } catch { /* old browser */ } }}>{t.share}</button>
    </div>
  );
}

/** The receiving twin: one line where the steps strip sits, until they reply. */
export function TwinInBar(p: { lang: string; thumb: string | null; onOpen: () => void }) {
  const t = totTx(p.lang);
  return (
    <button type="button" className="t2-in" id="twinInBar" lang={p.lang} onClick={p.onOpen}>
      <BlurRow blurs={p.thumb ? [p.thumb] : []} n={1} cls="one" />
      <span><b>{t.inH}</b><small>{t.inP}</small></span>
    </button>
  );
}

/** 4 Dec (founder audit): never a small member count on screen ("13 voted today" downsells Kring). Words only, and only true ones:
 *  "Kring is voting" once anyone has voted today, "Be the first to vote" before that. */
export function totVoteWord(lang: string, n: number): string {
  if (lang !== 'th' && lang !== 'en') return tx(n > 0 ? 'Kring is voting' : 'Be the first to vote');
  if (lang === 'th') return n > 0 ? 'คนไทยกำลังโหวต' : 'โหวตเป็นคนแรกวันนี้';
  return n > 0 ? 'Kring is voting' : 'Be the first to vote';
}

/** Signed-in card before the vote: the blurred voters on each side, the twin line and the live count (under the photos). */
export function TotUnder(p: { lang: string; d: TotPublic | null }) {
  const t = totTx(p.lang);
  return (
    <div className="t2-under" id="totUnder" lang={p.lang}>
      <p><b>{t.tease}</b></p>
      <div className="t2-under-r">
        <BlurRow blurs={p.d?.a_blur || []} cls="st" />
        <span>{p.d && p.d.n ? totVoteWord(p.lang, p.d.n) : ''}</span>
        <BlurRow blurs={p.d?.b_blur || []} cls="st" />
      </div>
    </div>
  );
}

/** onboarding v2 C. A bank question (F) has no votes behind it, so it never claims "most of Bangkok". */
export const TOT_V2 = {
  en: { major: 'Most of Bangkok picked like you 🙌', inv: (n: string) => `${n} invited you`, hiInv: (n: string) => `Say hi to ${n}`,
    bankH: (c: string) => `You picked ${c} 🙌`, bankP: 'Join and play today’s question. Meet people who think like you.', open: 'See who picked the same after you join' },
  th: { major: 'คนไทยส่วนใหญ่เลือกเหมือนคุณ 🙌', inv: (n: string) => `${n} ชวนคุณมา`, hiInv: (n: string) => `ทักทาย ${n}`,
    bankH: (c: string) => `คุณเลือก ${c} 🙌`, bankP: 'สมัครแล้วมาเล่นคำถามของวันนี้ เจอคนที่คิดเหมือนคุณ', open: 'สมัครแล้วดูว่าใครเลือกเหมือนคุณ' },
};
export const totV2Tx = (lang: string) => (lang === 'th' ? TOT_V2.th : tx(TOT_V2.en));
const HI_INV = 'kr8_onb2_hi_inv';
/** the invited visitor tapped "Say hi to <inviter>" on the landing: after sign-up the hello sheet to the inviter opens by itself */
export function stashHiInviter(): void { try { localStorage.setItem(HI_INV, String(Date.now())); } catch { /* private */ } }
export function takeHiInviter(): boolean { try { const t = Number(localStorage.getItem(HI_INV) || 0); localStorage.removeItem(HI_INV); return t > 0 && Date.now() - t < 6 * 3600_000; } catch { return false; } }

/** signin-1tap-5dec: what the join sheet's own Join button stashes before sign-in (the inviter hello in v2, else the revealed face),
 *  so a Google One Tap sign-in from the same sheet carries the same follow-up. Same rules as join() in TwinJoinSheet / TwinJoinV2. */
export function twinJoinStash(lang: string, d: TotPublic, k: K, v2: { invite: { name: string; photo: string | null } | null } | null | undefined): void {
  if (v2) { if (v2.invite) stashHiInviter(); return; }
  const tw = (k === 'a' ? d.a_tw : d.b_tw) || [];
  const rv = !!d.reveal && tw.length >= 3 && tw.some((x) => x.face && x.photo);
  const face = rv ? tw.find((x) => x.face) : undefined;
  if (face && face.k) stashTotHi({ k: face.k, name: firstName(face.name || ''), choice: totLab(lang, d, k) });
}

function TwinJoinV2(p: Parameters<typeof TwinJoinSheet>[0] & { v2: { invite: { name: string; photo: string | null } | null }; c: string; lineKey?: TotLine }) {
  const t = totTx(p.lang);
  const x = totV2Tx(p.lang);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); });
  const bank = p.d.day.startsWith('bank');
  const inv = p.v2.invite;
  const who = inv ? firstName(inv.name) || inv.name : '';
  const main: 'line' | 'google' | 'email' = p.lineOn ? 'line' : p.googleOn ? 'google' : 'email';
  const joinLabel = main === 'line' ? p.line : main === 'google' ? (p.lang === 'th' ? 'สมัครด้วย Google' : tx('Join with Google')) : (p.lang === 'th' ? 'สมัครด้วยอีเมล' : tx('Join with email'));
  const mainLabel = inv && !p.out ? x.hiInv(who) : p.out ? (p.outLabel || joinLabel) : joinLabel;
  const join = (via: 'line' | 'google' | 'email') => { if (inv) stashHiInviter(); p.onJoin(via); };
  const other: K = p.k === 'a' ? 'b' : 'a';
  const head = bank || !p.lineKey ? x.bankH(p.c) : p.lineKey === 'major' ? x.major : t.line[p.lineKey];
  return (
    <div className="t2-scrim" id="twinJoin" data-v2={inv ? 'invite' : 'plain'} role="dialog" aria-modal="true" aria-labelledby="t2jH" lang={p.lang} onClick={p.onClose}>
      <div className="t2-sheet v2" onClick={(e) => e.stopPropagation()}>
        <i className="t2-grab" aria-hidden="true" />
        <div className="t2-pickrow">
          <span className="t2-thumb" style={{ backgroundImage: `url('${placeImg(p.k === 'a' ? p.d.a_img : p.d.b_img)}')` }} aria-hidden="true" />
          <span className="t2-mine"><small>{t.yours}</small><b>{p.c}</b></span>
          {p.onChange ? <button type="button" className="t2-chg" id="t2Change" onClick={() => p.onChange?.(other)}>{t.change}</button> : null}
        </div>
        <h2 id="t2jH" className="t2-line">{keepPhrases(head)}</h2>
        {inv ? (
          <div className="t2-inv" id="t2Inviter">
            {inv.photo ? <img src={inv.photo} alt="" /> : <span className="t2-inv-ph" aria-hidden="true">{[...who][0] || '•'}</span>}
            <b>{x.inv(who)}</b>
          </div>
        ) : <>{/* 25 Dec: the hidden people who picked the same side (server blurs of real votes, never a name) */}
          {!bank && ((p.k === 'a' ? p.d.a_blur : p.d.b_blur) || []).length ? <MysteryFan lang={p.lang} faces={p.k === 'a' ? p.d.a_blur : p.d.b_blur} line={x.open} /> : <p className="t2-p">{bank ? x.bankP : x.open}</p>}</>}
        {p.out ? <a className="t2-btn" id="t2Out" href={p.out}><span>{mainLabel}</span></a>
          : main === 'line'
            ? <button type="button" className={`t2-btn line${inv ? ' hi' : ''}`} id="t2Line" onClick={() => join('line')}><LineMark /><span>{mainLabel}</span></button>
            : <button type="button" className={`t2-btn${inv ? ' hi' : ''}`} id={main === 'google' ? 't2Google' : 't2Email'} onClick={() => join(main)}><span>{mainLabel}</span></button>}
        <p className="t2-prize">{p.prize}</p>
        {p.out || main === 'line' || main === 'google' ? (
          <div className={`t2-alt${!p.out && main === 'line' && p.googleOn ? '' : ' one'}`}>
            {!p.out && main === 'line' && p.googleOn ? <button type="button" id="t2Google" onClick={() => join('google')}>{p.google}</button> : null}
            <button type="button" id="t2Email" onClick={() => join('email')}>{p.email}</button>
          </div>
        ) : null}
        <p className="t2-trust">{p.trust}</p>
      </div>
    </div>
  );
}
