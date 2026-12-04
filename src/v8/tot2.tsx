/**
 * This or That v2 (founder 3 Dec 23:00): the vote-twin magic on the card itself, for new visitors too.
 *  · before the vote: "Vote and meet your secret twin 👀 · faces show after 5 messages", a row of locked, server-blurred voters on each
 *    side (m297 kr8_tot_public: aggregated count + 12x16 px server blurs only; never a name, photo or id) and a live count.
 *  · a signed-out visitor taps a side → the pick waits on this phone → "Your twin is waiting 👀 Join to see who" → sign-in → the vote
 *    is cast right after the card → the twin row opens.
 *  · after the vote: "Your twin picked <choice> too · say hi, faces show at 5" with one big Say hi.
 *  · the twin who receives a hello: "Your secret twin said hi 👀 · reply to see their face".
 * One language at a time; no face is ever promised before both sides sent 5 messages.
 */
import { useEffect, useState } from 'react';
import './tot2.css';

export type TotPublic = { day: string; q_en: string; q_th: string; a_en: string; a_th: string; b_en: string; b_th: string; a_img: string | null; b_img: string | null;
  n: number; a_blur: string[]; b_blur: string[] };
type K = 'a' | 'b';
const T = {
  en: { cap: 'This or that', tease: 'Vote and meet your Kring twin 👀', tease2: 'Faces show after 5 messages each', n: (n: number) => (n === 1 ? '1 vote today' : `${n} votes today`),
    or: 'or', award: '🏆 Best answers win +5 at 8pm', waitH: 'Your twin is waiting 👀', waitP: (c: string) => `See who in Bangkok picked ${c} too. Join to find your twin. Faces show after 5 messages each.`,
    twinP: (c: string) => `Your twin picked ${c} too · say hi, faces show at 5`, hi: 'Say hi to your twin', inH: 'Your Kring twin said hi 👀', inP: 'Reply to see their face', yours: 'Your pick' },
  th: { cap: 'อันนี้หรืออันนั้น', tease: 'โหวตแล้วเจอแฝดกริ๊งของคุณ 👀', tease2: 'คุยครบคนละ 5 ข้อความ ได้เห็นหน้ากัน', n: (n: number) => `วันนี้โหวตแล้ว ${n} คน`,
    or: 'หรือ', award: '🏆 คำตอบเด็ดได้ +5 ตอนสองทุ่ม', waitH: 'แฝดของคุณรออยู่ 👀', waitP: (c: string) => `ดูว่าใครในกรุงเทพฯ เลือก${c}เหมือนคุณ สมัครเพื่อเจอแฝดของคุณ คุยครบคนละ 5 ข้อความ ได้เห็นหน้ากัน`,
    twinP: (c: string) => `แฝดของคุณก็เลือก${c} · ทักไปเลย ครบ 5 ข้อความเห็นหน้ากัน`, hi: 'ทักแฝดของคุณ', inH: 'แฝดกริ๊งทักคุณมาแล้ว 👀', inP: 'ตอบกลับเพื่อเห็นหน้ากัน', yours: 'คุณเลือก' },
};
export const totTx = (lang: string) => (lang === 'th' ? T.th : T.en);
const base = () => ((import.meta as unknown as { env?: Record<string, string> }).env?.BASE_URL) || '/';
export const placeImg = (f: string | null) => (f ? `${base()}media/places/${f}` : '');
export const totLab = (lang: string, d: TotPublic, k: K) => (lang === 'th' ? (k === 'a' ? d.a_th : d.b_th) : k === 'a' ? d.a_en : d.b_en);

/** Test site only (m297 is not applied): a clearly fake question with no member data at all. */
export const TOT_DEMO: TotPublic = { day: 'demo', q_en: 'Friday night: rooftop bar or soi party?', q_th: 'คืนวันศุกร์: รูฟท็อปบาร์ หรือ ปาร์ตี้ในซอย?',
  a_en: 'Rooftop bar', a_th: 'รูฟท็อปบาร์', b_en: 'Soi party', b_th: 'ปาร์ตี้ในซอย', a_img: 'tot-rooftop-bar.jpg', b_img: 'tot-soi-party.jpg', n: 14, a_blur: [], b_blur: [] };

const PEND = 'kr8_tot_pick';
export function stashTotPick(day: string, k: K): void { try { localStorage.setItem(PEND, JSON.stringify({ day, k, t: Date.now() })); } catch { /* private */ } }
export function takeTotPick(): { day: string; k: K } | null {
  try { const p = JSON.parse(localStorage.getItem(PEND) || 'null'); localStorage.removeItem(PEND); return p && Date.now() - p.t < 6 * 3600_000 && (p.k === 'a' || p.k === 'b') ? p : null; } catch { return null; }
}
export function peekTotPick(): { day: string; k: K } | null { try { const p = JSON.parse(localStorage.getItem(PEND) || 'null'); return p && (p.k === 'a' || p.k === 'b') ? p : null; } catch { return null; } }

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
export function TotTeaser(p: { lang: string; d: TotPublic; compact?: boolean; onPick: (k: K) => void }) {
  const t = totTx(p.lang);
  const [pk, setPk] = useState<K | null>(null);
  return (
    <section className={`t2${p.compact ? ' compact' : ''}`} id={p.compact ? 'totLand' : 'totTease'} lang={p.lang}>
      <p className="t2-cap">{t.cap}</p>
      <h3 className="t2-q">{p.lang === 'th' ? p.d.q_th : p.d.q_en}</h3>
      <div className="t2-pair">
        {(['a', 'b'] as K[]).map((k) => (
          <button type="button" key={k} data-side={k} className={`t2-side${pk === k ? ' mine' : ''}`} onClick={() => { setPk(k); p.onPick(k); }}>
            <img src={placeImg(k === 'a' ? p.d.a_img : p.d.b_img)} alt="" draggable={false} />
            <span className="t2-fade" aria-hidden="true" />
            <b className="t2-lab">{totLab(p.lang, p.d, k)}</b>
            <BlurRow blurs={k === 'a' ? p.d.a_blur : p.d.b_blur} />
          </button>
        ))}
        <span className="t2-or" aria-hidden="true">{t.or}</span>
      </div>
      {/* 4 Dec (founder): no "faces show after 5 messages" line here and no "Best answers win +5" inside the card (the bar under
          the card already says it); "secret twin" reads "Kring twin"; the vote line is words, never a count */}
      <p className="t2-tease" id="t2Tease"><b>{t.tease}</b></p>
      <p className="t2-meta"><span className="t2-live" aria-hidden="true" />{totVoteWord(p.lang, p.d.n)}</p>
    </section>
  );
}

/** After a signed-out pick: the twin is waiting → join (LINE / Google / email). */
export function TwinJoinSheet(p: { lang: string; d: TotPublic; k: K; lineOn: boolean; googleOn: boolean; prize: string; trust: string; line: string; google: string; email: string;
  onJoin: (via: 'line' | 'google' | 'email') => void; onClose: () => void }) {
  const t = totTx(p.lang);
  const c = totLab(p.lang, p.d, p.k);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') p.onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); });
  return (
    <div className="t2-scrim" id="twinJoin" role="dialog" aria-modal="true" aria-labelledby="t2jH" lang={p.lang} onClick={p.onClose}>
      <div className="t2-sheet" onClick={(e) => e.stopPropagation()}>
        <i className="t2-grab" aria-hidden="true" />
        <div className="t2-pickrow">
          <span className="t2-thumb" style={{ backgroundImage: `url('${placeImg(p.k === 'a' ? p.d.a_img : p.d.b_img)}')` }} aria-hidden="true" />
          <span className="t2-mine"><small>{t.yours}</small><b>{c}</b></span>
          <BlurRow blurs={p.k === 'a' ? p.d.a_blur : p.d.b_blur} n={4} cls="lg" />
        </div>
        <h2 id="t2jH">{t.waitH}</h2>
        <p className="t2-p">{t.waitP(c)}</p>
        <p className="t2-prize">{p.prize}</p>
        {p.lineOn ? <button type="button" className="t2-btn line" id="t2Line" onClick={() => p.onJoin('line')}>{p.line}</button> : null}
        <div className={`t2-alt${p.googleOn ? '' : ' one'}`}>
          {p.googleOn ? <button type="button" id="t2Google" onClick={() => p.onJoin('google')}>{p.google}</button> : null}
          <button type="button" id="t2Email" onClick={() => p.onJoin('email')}>{p.email}</button>
        </div>
        <p className="t2-trust">{p.trust}</p>
      </div>
    </div>
  );
}

/** After the vote, above the twin cards: the reveal promise and one big Say hi. */
export function TwinPromise(p: { lang: string; choice: string; onHi: () => void }) {
  const t = totTx(p.lang);
  return (
    <div className="t2-promise" id="twinPromise" lang={p.lang}>
      <p>{t.twinP(p.choice)}</p>
      <button type="button" className="t2-btn" id="twinHiBig" onClick={p.onHi}>{t.hi}</button>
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
 *  "Bangkok is voting" once anyone has voted today, "Be the first to vote" before that. */
export function totVoteWord(lang: string, n: number): string {
  if (lang === 'th') return n > 0 ? 'คนกรุงเทพฯ กำลังโหวต' : 'โหวตเป็นคนแรกวันนี้';
  return n > 0 ? 'Bangkok is voting' : 'Be the first to vote';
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
