/** Kaew says something from the wire, Mango answers. 25 Dec (founder: "parrot dialogue needs to come properly visually"): each line pops out of the
 *  bird that is speaking, in a soft white bubble with its tail on the beak; the words arrive as they are said, the bird nods and chirps.
 *  Once on opening, then again every 40 seconds. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { bkkDay } from './revamp7';
import { talkOf } from './streetTalk';

export const SAY_EVENT = 'kr8-soi-say';
/** seconds: Kaew starts, Mango answers, both leave, and the whole thing comes round again */
export const TALK_AT = { kaew: 1.2, mango: 4, off: 11.5, again: 40 };
/** the words of a line, so they can arrive one after the other; Thai has no spaces, so the browser's own word finder is used */
export function wordsOf(s: string, th: boolean): string[] {
  if (!th) return s.split(/(?<= )/);
  const S = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: 'word' }) => { segment: (x: string) => Iterable<{ segment: string }> } }).Segmenter;
  if (!S) return [s]; try { return Array.from(new S('th', { granularity: 'word' }).segment(s), (x) => x.segment); } catch { return [s]; }
}
function Line(p: { who: 'kaew' | 'mango'; th: boolean; text: string; state: '' | 'in' }) {
  const ws = useMemo(() => wordsOf(p.text, p.th), [p.text, p.th]); const box = useRef<HTMLParagraphElement>(null);
  // the bubble hugs its words: once the lines have broken, it is as wide as the longest one
  useLayoutEffect(() => {
    const fit = () => { const el = box.current; if (!el) return; el.style.width = ''; const r = Math.max(0, ...Array.from(el.querySelectorAll('i'), (x) => x.offsetLeft + x.offsetWidth)); if (r > 0) el.style.width = `${Math.ceil(r) + 13}px`; };
    fit(); window.addEventListener('resize', fit); void document.fonts?.ready?.then(fit).catch(() => undefined); return () => window.removeEventListener('resize', fit);
  }, [ws]);
  return (
    <div className={`soi-say ${p.who}${p.state ? ` ${p.state}` : ''}`} aria-hidden={!p.state}>
      <svg className="tail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={p.who === 'kaew' ? 'M0 0C30 14 66 14 100 4C76 40 40 80 0 92Z' : 'M0 0C44 2 84 34 100 100C70 58 36 44 0 46Z'} /></svg>
      <p ref={box}><b>{p.who === 'kaew' ? (p.th ? 'แก้ว' : 'Kaew') : (p.th ? 'มะม่วง' : 'Mango')}</b><span>{ws.map((w, i) => <i key={i} style={{ animationDelay: `${0.12 + i * (p.th ? 0.1 : 0.12)}s` }}>{w}</i>)}</span></p>
    </div>
  );
}
export function StreetTalk(p: { th: boolean; on: boolean }) {
  const [n, setN] = useState(0); const t = talkOf(bkkDay()); const i = p.th ? 0 : 1;
  useEffect(() => {
    if (!p.on) { setN(0); return undefined; }
    const ts: number[] = []; const at = (s: number, k: number) => ts.push(window.setTimeout(() => { setN(k); if (k) window.dispatchEvent(new CustomEvent(SAY_EVENT, { detail: k - 1 })); }, s * 1000));
    const go = () => { at(TALK_AT.kaew, 1); at(TALK_AT.mango, 2); at(TALK_AT.off, 0); }; go(); const r = window.setInterval(go, TALK_AT.again * 1000);
    return () => { ts.forEach(clearTimeout); window.clearInterval(r); };
  }, [p.on]);
  return (
    <div className="soi-talk" id="soiTalk" lang={p.th ? 'th' : 'en'}>
      <Line who="kaew" th={p.th} text={t.kaew[i]} state={n ? 'in' : ''} />
      <Line who="mango" th={p.th} text={t.mango[i]} state={n === 2 ? 'in' : ''} />
    </div>
  );
}
