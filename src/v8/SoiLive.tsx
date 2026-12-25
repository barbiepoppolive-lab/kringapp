/** The moving layer of the Soi street (25 Dec, founder: "the people are looking stuck", "more people", "further beauty").
 *  Sits over the still photo; appears only once its first frame is ready, so a slow or old phone simply keeps the photo. */
import { useEffect, useRef, useState } from 'react';
import pack from './art/luck/live.json';
import { startStreet, type Pack, type Street } from './soiGL';
import { SAY_EVENT } from './StreetTalk';
import { SOI_SOUND_EVENT, SOUND_PREF_EVENT, soiSoundWanted, startSoiSound, type SoiSound } from './soiSound';

export function SoiLive(p: { on: boolean; onLive: (v: boolean) => void; onSound: (playing: boolean) => void }) {
  const cv = useRef<HTMLCanvasElement>(null); const vid = useRef<HTMLVideoElement>(null); const st = useRef<Street | null>(null); const snd = useRef<SoiSound | null>(null); const [live, setLive] = useState(false);
  const base = import.meta.env.BASE_URL || '/'; const on = useRef(p.on); on.current = p.on;
  useEffect(() => {
    let gone = false; const c = cv.current, v = vid.current; if (!c || !v) return undefined;
    const r = c.getBoundingClientRect(); const s = Math.min(1080, Math.max(480, r.width * Math.min(window.devicePixelRatio || 1, 2))); c.width = Math.round(s); c.height = Math.round((s * 2337) / 1080);
    const ready = () => { if (!gone) { setLive(true); p.onLive(true); } };
    void startStreet(c, v, base, pack as Pack, ready).then((x) => { if (!x) return; if (gone) { x.stop(); return; } st.current = x; x.play(on.current); }).catch(() => undefined);
    const lost = (e: Event) => { e.preventDefault(); setLive(false); p.onLive(false); }; c.addEventListener('webglcontextlost', lost);
    const tilt = (e: DeviceOrientationEvent) => { if (e.gamma == null || e.beta == null) return; st.current?.tilt(Math.max(-16, Math.min(16, e.gamma * 0.7)), Math.max(-10, Math.min(10, (e.beta - 45) * 0.35))); };
    window.addEventListener('deviceorientation', tilt);
    snd.current = startSoiSound(base, () => (v.readyState >= 2 && !v.paused ? v.currentTime : null), (pack as Pack).dur, (x) => { if (!gone) p.onSound(x); });
    const hear = () => snd.current?.set(on.current && !document.hidden && soiSoundWanted()); hear();
    const say = (e: Event) => { const who = (e as CustomEvent<number>).detail; st.current?.say(who); snd.current?.say(who); }; window.addEventListener(SAY_EVENT, say);
    window.addEventListener(SOI_SOUND_EVENT, hear); window.addEventListener(SOUND_PREF_EVENT, hear);
    const vis = () => { st.current?.play(on.current && !document.hidden); hear(); }; document.addEventListener('visibilitychange', vis);
    return () => { gone = true; c.removeEventListener('webglcontextlost', lost); window.removeEventListener('deviceorientation', tilt); document.removeEventListener('visibilitychange', vis); window.removeEventListener(SAY_EVENT, say); window.removeEventListener(SOI_SOUND_EVENT, hear); window.removeEventListener(SOUND_PREF_EVENT, hear); snd.current?.stop(); snd.current = null; st.current?.stop(); st.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { st.current?.play(p.on && !document.hidden); snd.current?.set(p.on && !document.hidden && soiSoundWanted()); }, [p.on]);
  return (<><video ref={vid} className="soi-live-src" muted loop playsInline autoPlay preload="auto" src={`${base}luck/live/scenes.mp4`} aria-hidden="true" tabIndex={-1} /><canvas ref={cv} className={`soi-live${live ? ' in' : ''}`} aria-hidden="true" /></>);
}
