/** The Soi street: a sharp night photo; the lit signs are the doors. 25 Dec: the street is alive (SoiLive) on top of the photo; the photo alone stays for reduced motion, data saver and old phones. */
import { Suspense, lazy, useLayoutEffect, useRef, useState } from 'react';
import poster from './art/luck/street.webp';
import { calmMotion } from './LuckShop';
import { SoundIc } from './PhotoMusic';
import { StreetTalk } from './StreetTalk';
import { setSoiSound } from './soiSound';

const SoiLive = lazy(() => import('./SoiLive').then((m) => ({ default: m.SoiLive })));
const W = 720, H = 1558;
/** sign boxes on the picture, in % of its width and height */
const SIGNS = { luck: [2.5, 23.5, 26, 23], thread: [28.5, 39, 18.5, 17], today: [58.5, 49.8, 15.5, 5.6], tools: [76.5, 49.8, 17, 5.6] } as const;
export type Sign = keyof typeof SIGNS;
/** 25 Dec (founder: "all the billboards should have flickering light or something to show user to tap on them"): the lit part of each board,
 *  in picture pixels [x, y, w, h]. One board at a time blinks off and on like real neon, then swells with a soft tap ring; the order runs round. */
const LIT: { k: Sign; at: [number, number, number, number]; c: string }[] = [
  { k: 'luck', at: [62, 374, 121, 258], c: 'luck' }, { k: 'luck', at: [21, 671, 189, 44], c: 'card' }, { k: 'thread', at: [208, 612, 126, 236], c: 'thread' },
  { k: 'today', at: [427, 789, 99, 60], c: 'today' }, { k: 'tools', at: [557, 784, 110, 60], c: 'tools' }];
const pct = (n: number, of: number) => `${(n / of) * 100}%`;

export function SoiStreet(p: { th: boolean; walk: boolean; on: boolean; picked?: boolean; steps?: readonly string[] | null; onStep?: (k: 'msg' | 'vote' | 'goal') => void; onSign: (s: Sign) => void }) {
  const box = useRef<HTMLDivElement>(null); const [live, setLive] = useState(false); const [snd, setSnd] = useState(false); const [called, setCalled] = useState<Sign | null>(null); const [c, setC] = useState({ w: 390, h: 844, x: 0, y: 0 });
  useLayoutEffect(() => {
    const el = box.current; if (!el) return undefined;
    const m = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; const s = Math.max(w / W, h / H); const top = parseFloat(getComputedStyle(el.closest('.soi') || el).paddingTop) || 54; setC({ w: W * s, h: H * s, x: (w - W * s) / 2, y: Math.max(Math.min(0, (h - H * s) * 0.3), Math.min(40, top + 119 - 0.2014 * H * s)) });   // 26 Dec: Kaew's head stays 119 px under the header row, so a two-line bubble fits between it and the language button (the picture may slide up to 40 px down, behind the dark header); a short screen loses the bottom of the road, never the birds or their words
      };
    m(); if (typeof ResizeObserver === 'undefined') return undefined; const ro = new ResizeObserver(m); ro.observe(el); return () => ro.disconnect();
  }, []);
  const still = calmMotion() || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const name: Record<Sign, string> = p.th ? { luck: 'ดูดวง', thread: 'Thread', today: 'วันนี้', tools: 'ตัวช่วย' } : { luck: 'Open Luck', thread: 'Thread', today: 'Today', tools: 'Tools' };
  return (
    <div className={`soi-street${p.walk ? ' walk' : ''}${p.on ? '' : ' idle'}${live ? ' alive' : ''}`} ref={box} id="soiStreet">
      <div className="soi-street-in" style={{ width: c.w, height: c.h, left: c.x, top: c.y, backgroundImage: `url(${poster})` }}>
        {still ? null : <Suspense fallback={null}><SoiLive on={p.on} onLive={setLive} onSound={setSnd} /></Suspense>}
        {LIT.map(({ k, at: [x, y, w, h], c: cl }) => (
          <span key={cl} className={`soi-lit k-${k} ${cl}`} aria-hidden="true" style={{ left: pct(x, W), top: pct(y, H), width: pct(w, W), height: pct(h, H) }}>
            <i className="glow" /><i className="lit" style={{ backgroundImage: `url(${poster})`, backgroundSize: `${c.w}px ${c.h}px`, backgroundPosition: `${(-x / W) * c.w}px ${(-y / H) * c.h}px` }} /><i className="off" />
            {cl === 'card' ? null : <i className="tap" />}
          </span>))}
        <StreetTalk th={p.th} on={p.on && !p.walk} picked={p.picked} steps={p.steps} onCall={(k) => setCalled(k === 'goal' ? 'luck' : k === 'msg' || k === 'vote' ? null : k)} onSign={(k) => (k === 'msg' || k === 'vote' || k === 'goal' ? p.onStep?.(k) : p.onSign(k))} />
        {(Object.keys(SIGNS) as Sign[]).map((k) => { const [x, y, w, h] = SIGNS[k];
          return <button key={k} type="button" className={`soi-sign ${k}${called === k ? ' called' : ''}`} id={`soiSign-${k}`} aria-label={name[k]} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }} onClick={() => p.onSign(k)}></button>; })}
      </div>
      {live ? <button type="button" className="soi-snd" id="soiSound" aria-pressed={snd} aria-label={p.th ? (snd ? 'ปิดเสียง' : 'เปิดเสียง') : snd ? 'Mute the street' : 'Turn the sound on'} onClick={() => setSoiSound(!snd)}><SoundIc muted={!snd} /></button> : null}
    </div>
  );
}
