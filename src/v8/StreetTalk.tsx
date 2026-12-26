/** Kaew says something from the wire, Mango answers. 25 Dec (founder: "parrot dialogue needs to come properly visually"): each line pops out of the
 *  bird that is speaking, in a soft white bubble with its tail on the beak; the words arrive as they are said, the bird nods and chirps.
 *  After that one bird at a time points at a sign (hintsOf): a small line, a soft light on that sign, and the bubble itself opens it. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { bkkDay } from './revamp7';
import { hintsFor, talkOf, type StepKey } from './streetTalk';
import { featureOnce } from './featureLog';

export const SAY_EVENT = 'kr8-soi-say';
/** seconds: Kaew starts, Mango answers, both leave, and the whole thing comes round again */
export const TALK_AT = { kaew: 1.2, mango: 4, off: 11.5, hint: 15, every: 11, stay: 6.5, again: 62 };
/** the words of a line, so they can arrive one after the other; Thai has no spaces, so the browser's own word finder is used */
export function wordsOf(s: string, th: boolean): string[] {
  if (!th) return s.split(/(?<= )/);
  const S = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: 'word' }) => { segment: (x: string) => Iterable<{ segment: string }> } }).Segmenter;
  if (!S) return [s]; try { return Array.from(new S('th', { granularity: 'word' }).segment(s), (x) => x.segment); } catch { return [s]; }
}
function Line(p: { who: 'kaew' | 'mango'; th: boolean; text: string; state: '' | 'in'; onTap?: () => void }) {
  const ws = useMemo(() => wordsOf(p.text, p.th), [p.text, p.th]); const box = useRef<HTMLParagraphElement>(null);
  // the bubble hugs its words: once the lines have broken, it is as wide as the longest one
  useLayoutEffect(() => {
    const fit = () => { const el = box.current; if (!el) return; el.style.width = ''; const r = Math.max(0, ...Array.from(el.querySelectorAll('i'), (x) => x.offsetLeft + x.offsetWidth)); if (r > 0) el.style.width = `${Math.ceil(r) + 15}px`; };
    fit(); window.addEventListener('resize', fit); void document.fonts?.ready?.then(fit).catch(() => undefined); return () => window.removeEventListener('resize', fit);
  }, [ws]);
  return (
    <div className={`soi-say ${p.who}${p.state ? ` ${p.state}` : ''}`} aria-hidden={!p.state}>
      <svg className="tail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={p.who === 'kaew' ? 'M0 0C30 14 66 14 100 4C76 40 40 80 0 92Z' : 'M0 0C44 2 84 34 100 100C70 58 36 44 0 46Z'} /></svg>
      <p ref={box} className={p.onTap ? 'go' : undefined} onClick={p.onTap}><b>{p.who === 'kaew' ? (p.th ? 'แก้ว' : 'Kaew') : (p.th ? 'มะม่วง' : 'Mango')}</b><span>{ws.map((w, i) => <i key={i} style={{ animationDelay: `${0.12 + i * (p.th ? 0.1 : 0.12)}s` }}>{w}</i>)}</span></p>
    </div>
  );
}
export function StreetTalk(p: { th: boolean; on: boolean; picked?: boolean; steps?: readonly string[] | null; onCall?: (k: StepKey | null) => void; onSign?: (k: StepKey) => void }) {
  const [n, setN] = useState(0); const day = bkkDay(); const t = talkOf(day); const i = p.th ? 0 : 1; const stepKey = (p.steps || []).join(','); const hs = hintsFor(day, !!p.picked, p.steps);   // n: 0 quiet, 1 Kaew, 2 Mango too, 3.. a hint
  const h = n > 2 ? hs[n - 3] : null; const call = useRef(p.onCall); call.current = p.onCall; const last = useRef<{ who: 0 | 1; text: string } | null>(null);
  if (h) last.current = { who: h.who, text: p.th ? h.th : h.en }; else if (n) last.current = null;   // a bubble that is closing keeps its own words
  const words = (who: 0 | 1, own: string) => (last.current && last.current.who === who ? last.current.text : own);
  useEffect(() => {
    if (!p.on) { setN(0); return undefined; }
    const ts: number[] = []; const at = (s: number, k: number, who?: number) => ts.push(window.setTimeout(() => { setN(k); if (who !== undefined) window.dispatchEvent(new CustomEvent(SAY_EVENT, { detail: who })); }, s * 1000));
    const go = () => { at(TALK_AT.kaew, 1, 0); at(TALK_AT.mango, 2, 1); at(TALK_AT.off, 0); hintsFor(day, false, p.steps).forEach((x, j) => { const s = TALK_AT.hint + j * TALK_AT.every; at(s, 3 + j, x.who); at(s + TALK_AT.stay, 0); }); };
    go(); const r = window.setInterval(go, TALK_AT.again * 1000);
    return () => { ts.forEach(clearTimeout); window.clearInterval(r); };
  }, [p.on, stepKey]);   // eslint-disable-line react-hooks/exhaustive-deps
  const k = h?.k ?? null; useEffect(() => { call.current?.(k); if (k) featureOnce(`hint_show_${k}`); }, [k]);
  return (
    <div className="soi-talk" id="soiTalk" lang={p.th ? 'th' : 'en'}>
      <Line who="kaew" th={p.th} text={words(0, t.kaew[i])} state={n === 1 || n === 2 || h?.who === 0 ? 'in' : ''} onTap={h?.who === 0 ? () => { featureOnce(`hint_tap_${h.k}`); p.onSign?.(h.k); } : undefined} />
      <Line who="mango" th={p.th} text={words(1, t.mango[i])} state={n === 2 || h?.who === 1 ? 'in' : ''} onTap={h?.who === 1 ? () => { featureOnce(`hint_tap_${h.k}`); p.onSign?.(h.k); } : undefined} />
    </div>
  );
}
