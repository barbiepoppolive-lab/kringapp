/** The Soi street (23 Dec): the founder's calm lane clip. It plays once and holds on its last frame; the lit signs are the doors. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import poster from './art/luck/street.webp';
import { calmMotion } from './LuckShop';

const W = 720, H = 1558;
/** sign boxes on the picture, in % of its width and height */
const SIGNS = { luck: [7.5, 23.5, 20, 23], thread: [28.5, 39, 18.5, 17], today: [58.5, 49.8, 15.5, 5.6], tools: [76.5, 49.8, 17, 5.6] } as const;
export type Sign = keyof typeof SIGNS;

export function SoiStreet(p: { th: boolean; walk: boolean; on: boolean; onSign: (s: Sign) => void }) {
  const box = useRef<HTMLDivElement>(null); const vid = useRef<HTMLVideoElement>(null); const [c, setC] = useState({ w: 390, h: 844, x: 0, y: 0 });
  useLayoutEffect(() => {
    const el = box.current; if (!el) return undefined;
    const m = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; const s = Math.max(w / W, h / H); setC({ w: W * s, h: H * s, x: (w - W * s) / 2, y: (h - H * s) / 2 }); };
    m(); if (typeof ResizeObserver === 'undefined') return undefined; const ro = new ResizeObserver(m); ro.observe(el); return () => ro.disconnect();
  }, []);
  const still = calmMotion() || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  useEffect(() => { const v = vid.current; if (!v) return; if (p.on) { if (!v.ended) void v.play?.()?.catch(() => undefined); } else v.pause?.(); }, [p.on]);
  const name: Record<Sign, string> = p.th ? { luck: 'ดูดวง', thread: 'Thread', today: 'วันนี้', tools: 'ตัวช่วย' } : { luck: 'Open Luck', thread: 'Thread', today: 'Today', tools: 'Tools' };
  return (
    <div className={`soi-street${p.walk ? ' walk' : ''}`} ref={box} id="soiStreet">
      <div className="soi-street-in" style={{ width: c.w, height: c.h, left: c.x, top: c.y, backgroundImage: `url(${poster})` }}>
        {still ? null : <video ref={vid} muted playsInline autoPlay={p.on} preload="auto" poster={poster} src={`${import.meta.env.BASE_URL || '/'}luck/street.mp4`} aria-hidden="true" tabIndex={-1} />}
        {(Object.keys(SIGNS) as Sign[]).map((k) => { const [x, y, w, h] = SIGNS[k];
          return <button key={k} type="button" className={`soi-sign ${k}`} id={`soiSign-${k}`} aria-label={name[k]} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }} onClick={() => p.onSign(k)}>{k === 'luck' ? <i /> : null}</button>; })}
      </div>
    </div>
  );
}
