/* "Photo with music" (10 Dec 2026): the music sheet (screen 2), the effect screen (screen 3) and the photo that plays in the feed
   (screen 4). Logic and words live in photoMusic.ts. Effects = CSS transform/opacity only, one requestAnimationFrame loop that reads
   audio.currentTime (so the beat effects stay on the beat). Sound follows the Reels rules (reelSound.ts): muted until the member's
   first tap, then remembered; a tap on the post toggles it (toggleReelSound finds the audio[data-reel]). */
import { useBackLayerOver } from './backStack';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { rememberSound, soundHintWanted, soundWanted, SOUND_PREF_EVENT } from './reelSound';
import { reelsHeld } from './V5ReelVideo';
import {
  CLIP_S, clampStart, clipBeats, clipDrops, clipEnd, effectFrame, fmtTime, frameCss, loadLibrary, onTrendPart, PM_EFFECTS, pmAudioSrc, pmAudioSrcNow, pmSilentSrc, pmTx, pmUrl,
  searchTracks, type PmChoice, type PmEffect, type PmTrack,
} from './photoMusic';
import './photoMusic.css';

// ───────── shared bits ─────────
export function usePmLibrary(on = true): { lib: PmTrack[] | null; failed: boolean; retry: () => void } {
  const [lib, setLib] = useState<PmTrack[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) return undefined;
    let alive = true;
    setFailed(false);
    loadLibrary().then((l) => { if (alive) setLib(l); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [on, n]);
  return { lib, failed, retry: () => setN((x) => x + 1) };
}
function Portal({ children }: { children: ReactNode }) {
  const host = (typeof document !== 'undefined' && document.querySelector('.v8-app-root')) || null;
  return host ? createPortal(children, host) : <>{children}</>;
}
const IcNote = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></svg>;
const IcBack = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>;
const IcPlay = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>;
const IcSearch = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
export const SoundIc = ({ muted }: { muted: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" />{muted ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.5a7.8 7.8 0 0 1 0 11" />}</svg>
);
/** three small bars that move only while the song plays */
const Eq = ({ on }: { on: boolean }) => <span className={`pm-eq${on ? ' on' : ''}`} aria-hidden="true"><i /><i /><i /></span>;
const FX_IC: Record<PmEffect, ReactNode> = {
  none: <rect x="6" y="6" width="12" height="12" rx="3" />,
  zoom: <><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" /><rect x="9" y="9" width="6" height="6" rx="1.2" /></>,
  pulse: <><circle cx="12" cy="12" r="2.2" /><circle cx="12" cy="12" r="5.4" /><circle cx="12" cy="12" r="8.6" /></>,
  pan: <path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4" />,
  shake: <path d="M2 13h3l2-5 3 9 3-11 3 9 2-4h4" />,
  fade: <><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5v17" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" className="f" /></>,
};

/** the loop: every frame, read the song's time (or a stand-in clock when the browser holds the sound back) and move the photo */
function useEffectLoop(img: React.RefObject<HTMLDivElement | null>, opts: {
  on: boolean; effect: PmEffect; start: number; track: PmTrack | null; audio: () => HTMLAudioElement | null; loop?: boolean;
}) {
  const o = useRef(opts); o.current = opts;
  useEffect(() => {
    if (!opts.on || !opts.track) { if (img.current) { img.current.style.transform = ''; img.current.style.opacity = ''; } return undefined; }
    let raf = 0;
    const t0 = performance.now();
    const beats = clipBeats(opts.track, opts.start);
    const drops = clipDrops(opts.track, opts.start);
    const end = clipEnd(opts.start, opts.track.duration);
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = () => {
      const { effect, start, audio, loop } = o.current;
      const a = audio();
      let t: number;
      if (a && !a.paused && a.readyState >= 2) {
        t = a.currentTime;
        if (loop !== false && (t >= end - 0.03 || a.ended)) { try { a.currentTime = start; } catch { /* not seekable yet */ } t = start; if (a.ended) void a.play().catch(() => undefined); }
      } else {
        t = start + (((performance.now() - t0) / 1000) % (end - start));   // stand-in clock: the effect still plays (muted / blocked)
      }
      const el = img.current;
      if (el) {
        const f = effectFrame(reduce && effect !== 'none' ? 'none' : effect, t, start, beats, drops);
        el.style.transform = frameCss(f);
        el.style.opacity = f.opacity === 1 ? '' : f.opacity.toFixed(3);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [opts.on, opts.track, opts.start, img]);   // effect changes are read live from the ref (no restart, no jump)
}

// ───────── one audio element for the whole editor (sheet → effect screen keeps playing) ─────────
export class ClipAudio {
  el: HTMLAudioElement | null = null;
  private start = 0;
  private end = CLIP_S;
  private src = '';      // what the element plays: a blob: URL (or the plain URL as a fallback); '' while the song loads
  private key = '';      // which song (its plain URL)
  private want = '';
  private stopped = false;
  private raf = 0;
  private get a(): HTMLAudioElement {
    if (!this.el) {
      this.el = new Audio();
      this.el.preload = 'auto';
      this.el.setAttribute('playsinline', '');
    }
    return this.el;
  }
  /** call inside the member's tap (iPhone: sound may only start in a tap) */
  play(track: PmTrack, start: number) {
    const a = this.a;
    const key = pmUrl(track.audio);
    this.start = start; this.end = clipEnd(start, track.duration);
    this.want = key; this.stopped = false;
    a.muted = false;
    const ready = this.key === key && this.src ? this.src : pmAudioSrcNow(track);
    if (ready) {
      this.key = key;
      if (this.src !== ready) { this.src = ready; a.src = ready; }
      this.go(a);
    } else {
      // the song is still loading: start a silent clip inside this tap so iPhone lets this element play the song a moment later
      this.key = key; this.src = '';
      a.src = pmSilentSrc();
      void a.play().catch(() => undefined);
      void pmAudioSrc(track).then((u) => {
        if (this.want !== key || this.el !== a) return;
        this.src = u; a.src = u;
        if (!this.stopped) this.go(a);
      });
    }
    this.watch();
  }
  private go(a: HTMLAudioElement) {
    const seek = () => { try { a.currentTime = this.start; } catch { /* later */ } };
    if (a.readyState >= 1) seek(); else a.addEventListener('loadedmetadata', seek, { once: true });
    void a.play().catch(() => undefined);
  }
  seek(start: number, duration: number) {
    this.start = start; this.end = clipEnd(start, duration);
    const a = this.el;
    if (!this.src) return;   // still loading: the song starts at this.start when it arrives
    if (a && a.readyState >= 1) { try { a.currentTime = start; } catch { /* ignore */ } }
    if (a && a.paused && !this.stopped) void a.play().catch(() => undefined);
  }
  setMuted(m: boolean) { if (this.el) this.el.muted = m; }
  get muted() { return !!this.el?.muted; }
  get playing() { return !!this.el && !this.el.paused; }
  /** keeps the 15 s part looping while nothing else watches the time (the music sheet) */
  private watch() {
    cancelAnimationFrame(this.raf);
    const t = () => {
      const a = this.el;
      if (!a) return;
      if (!this.src) { this.raf = requestAnimationFrame(t); return; }
      if (!a.paused && (a.currentTime >= this.end - 0.03 || a.currentTime < this.start - 0.5)) { try { a.currentTime = this.start; } catch { /* ignore */ } }
      if (a.ended) { try { a.currentTime = this.start; } catch { /* ignore */ } void a.play().catch(() => undefined); }
      this.raf = requestAnimationFrame(t);
    };
    this.raf = requestAnimationFrame(t);
  }
  stop() {
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    if (this.el) { this.el.pause(); }
  }
  destroy() {
    this.stop();
    if (this.el) { this.el.removeAttribute('src'); try { this.el.load(); } catch { /* jsdom */ } }
    this.el = null; this.src = ''; this.key = ''; this.want = '';
  }
}

// ───────── waveform with the draggable 15 s part ─────────
export function Waveform(props: { track: PmTrack; start: number; onMove: (s: number) => void; onDrop: (s: number) => void; label: string }) {
  const { track } = props;
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; s: number; id: number } | null>(null);
  const [live, setLive] = useState(props.start);
  useEffect(() => setLive(props.start), [props.start, track.id]);
  const w = (CLIP_S / track.duration) * 100;
  const left = (live / track.duration) * 100;
  const bars = track.waveform.length ? track.waveform : new Array(64).fill(40);
  const toStart = (clientX: number, fromX: number, fromS: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || !r.width) return fromS;
    return clampStart(fromS + ((clientX - fromX) / r.width) * track.duration, track.duration);
  };
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    let s = live;
    const at = ((e.clientX - r.left) / r.width) * track.duration;
    if (at < live || at > live + CLIP_S) { s = clampStart(at - CLIP_S / 2, track.duration); setLive(s); props.onMove(s); }   // tap outside: jump there
    drag.current = { x: e.clientX, s, id: e.pointerId };
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* old browser */ }
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const s = toStart(e.clientX, d.x, d.s);
    setLive(s); props.onMove(s);
  };
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    props.onDrop(toStart(e.clientX, d.x, d.s));
  };
  const key = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    const s = clampStart(live + step, track.duration); setLive(s); props.onDrop(s);
  };
  return (
    <div className="pm-wave" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      role="slider" tabIndex={0} aria-label={props.label} aria-valuemin={0} aria-valuemax={Math.round(track.duration - CLIP_S)}
      aria-valuenow={Math.round(live)} aria-valuetext={`${fmtTime(live)} – ${fmtTime(clipEnd(live, track.duration))}`} onKeyDown={key}>
      <div className="pm-bars" aria-hidden="true">
        {bars.map((v, i) => {
          const c = ((i + 0.5) / bars.length) * 100;
          const inn = c >= left && c <= left + w;
          return <i key={i} className={inn ? 'in' : ''} style={{ height: `${Math.max(14, v)}%` }} />;
        })}
      </div>
      <div className="pm-win" style={{ left: `${left}%`, width: `${w}%` }} aria-hidden="true" />
    </div>
  );
}

// ───────── screen 2: Add music ─────────
export function MusicSheet(props: {
  lang: string; photo: string; lib: PmTrack[]; audio: ClipAudio; initial: { track: string; start: number } | null;
  onBack: () => void; onDone: (track: PmTrack, start: number) => void;
}) {
  useBackLayerOver(true, props.onBack);
  const tx = pmTx(props.lang);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(props.initial?.track || null);
  const [start, setStart] = useState<number>(props.initial?.start ?? 0);
  const [playing, setPlaying] = useState(false);
  const list = useMemo(() => searchTracks(q, props.lib, props.lang), [q, props.lib, props.lang]);
  const cur = props.lib.find((t) => t.id === sel) || null;
  useEffect(() => {
    const a = props.audio;
    const id = window.setInterval(() => setPlaying(a.playing), 300);
    return () => window.clearInterval(id);
  }, [props.audio]);
  const pick = (t: PmTrack) => {   // a tap = the trending part plays at once
    const s = t.id === sel ? start : t.trend_start;
    setSel(t.id); setStart(s);
    props.audio.play(t, s);
  };
  // a song already chosen (Change music) sits first, as in the approved screen; the order then stays put while the member taps around
  const first = useRef(props.initial?.track || null);
  const rows = first.current ? [...list.filter((t) => t.id === first.current), ...list.filter((t) => t.id !== first.current)] : list;
  useEffect(() => {   // the picked song opens its waveform in place: keep it in view
    if (!sel) return;
    const el = document.querySelector(`#pmMusicList .pm-row[data-track="${sel}"]`) as HTMLElement | null;
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [sel]);
  return (
    <Portal>
      <div className="pm-full pm-ms" role="dialog" aria-modal="true" aria-label={tx.addMusic} id="pmMusicSheet" onClick={(e) => e.stopPropagation()}>
        <div className="pm-ms-bg" style={{ backgroundImage: `url("${props.photo}")` }} aria-hidden="true" />
        <button type="button" className="pm-back" id="pmMusicBack" aria-label={tx.back} onClick={props.onBack}><IcBack /></button>
        <div className="pm-ms-panel">
          <div className="pm-grab" aria-hidden="true" />
          <label className="pm-search">
            <IcSearch />
            <input id="pmMusicSearch" type="search" enterKeyHint="search" autoComplete="off" placeholder={tx.search} aria-label={tx.search}
              value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="pm-list" id="pmMusicList">
            {rows.length === 0 ? <p className="pm-empty">{tx.noSongs}</p> : null}
            {rows.map((t) => {
              const on = t.id === sel;
              return (
                <div key={t.id} className={`pm-row${on ? ' on' : ''}`} data-track={t.id}>
                  <button type="button" className="pm-rowbtn" onClick={() => pick(t)} aria-pressed={on} aria-label={`${t.title} · ${t.artist}`}>
                    <span className="pm-cover" style={{ backgroundImage: `url("${pmUrl(t.cover)}")` }}>{on ? <Eq on={playing} /> : null}</span>
                    <span className="pm-tt"><b>{t.title}</b><small>{t.artist} · {fmtTime(t.duration)}</small></span>
                    {on ? null : <span className="pm-play"><IcPlay /></span>}
                  </button>
                  {on ? (
                    <div className="pm-trend">
                      <div className="pm-wavewrap">
                        <span className="pm-tag" style={{ left: `${Math.min(100 - 9, Math.max(9, ((start + CLIP_S / 2) / t.duration) * 100))}%` }}>
                          {onTrendPart(t, start) ? tx.trending : `${fmtTime(start)}`}</span>
                        <Waveform track={t} start={start} label={tx.dragToMove}
                          onMove={(s) => setStart(s)}
                          onDrop={(s) => { setStart(s); props.audio.seek(s, t.duration); }} />
                      </div>
                      <div className="pm-trendrow"><span>{tx.dragToMove}</span><b id="pmRange">{fmtTime(start)} – {fmtTime(clipEnd(start, t.duration))}</b></div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
          <button type="button" className="pm-main" id="pmMusicDone" disabled={!cur} onClick={() => { if (cur) props.onDone(cur, start); }}>{tx.done}</button>
        </div>
      </div>
    </Portal>
  );
}

// ───────── screen 3: Pick an effect ─────────
export function EffectScreen(props: {
  lang: string; photo: string; track: PmTrack; start: number; audio: ClipAudio; effect: PmEffect; postLabel: string; busy: boolean; why?: string;
  onEffect: (e: PmEffect) => void; onBack: () => void; onPost: () => void;
}) {
  useBackLayerOver(true, props.onBack);
  const tx = pmTx(props.lang);
  const img = useRef<HTMLDivElement>(null);
  const [muted, setMuted] = useState(props.audio.muted);
  const getA = useCallback(() => props.audio.el, [props.audio]);
  useEffectLoop(img, { on: true, effect: props.effect, start: props.start, track: props.track, audio: getA });
  return (
    <Portal>
      <div className="pm-full pm-fx" role="dialog" aria-modal="true" aria-label={tx.effect} id="pmEffectScreen" onClick={(e) => e.stopPropagation()}>
        <div className="pm-stage"><div className="pm-img" ref={img} style={{ backgroundImage: `url("${props.photo}")` }} /></div>
        <div className="pm-fx-top">
          <button type="button" className="pm-back" id="pmFxBack" aria-label={tx.back} onClick={props.onBack}><IcBack /></button>
          <span className="pm-pill" id="pmFxSong"><IcNote /><b>{props.track.title}</b>{onTrendPart(props.track, props.start) ? <span>· {tx.trendingPart}</span> : null}<Eq on={!muted} /></span>
          <button type="button" className="pm-snd" id="pmFxSound" aria-label={muted ? tx.soundOn : tx.soundOff} aria-pressed={!muted}
            onClick={() => { const m = !muted; props.audio.setMuted(m); setMuted(m); if (!m && !props.audio.playing) props.audio.play(props.track, props.start); }}>
            <SoundIc muted={muted} /></button>
        </div>
        <div className="pm-fx-bottom">
          <b className="pm-fx-h">{tx.effect}</b>
          <div className="pm-chips" id="pmFxChips" role="radiogroup" aria-label={tx.effect}>
            {PM_EFFECTS.map((f) => (
              <button type="button" key={f} role="radio" aria-checked={props.effect === f} className={`pm-chip${props.effect === f ? ' on' : ''}`} data-fx={f}
                onClick={() => props.onEffect(f)}>
                <span className="pm-chipimg" style={{ backgroundImage: `url("${props.photo}")` }}><svg viewBox="0 0 24 24" aria-hidden="true">{FX_IC[f]}</svg></span>
                <span className="pm-chiplbl">{tx.fx[f]}</span>
              </button>
            ))}
          </div>
          {props.why ? <p className="pm-why" role="alert" id="pmFxWhy">{props.why}</p> : null}
          <button type="button" className="pm-main" id="pmFxPost" disabled={props.busy} onClick={props.onPost}>{props.postLabel}</button>
        </div>
      </div>
    </Portal>
  );
}

// ───────── screen 4: the photo playing in the feed (and in the photo viewer) ─────────
export function V5PhotoMusic(props: { photo: string; choice: PmChoice; track: PmTrack | null; label: string; soundHint?: string; first?: boolean; always?: boolean }) {
  const { choice, track } = props;
  const box = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLAudioElement>(null);
  const [near, setNear] = useState(!!props.first || !!props.always);
  const [onScreen, setOnScreen] = useState(!!props.always);
  // 16 Dec (slow data): the picture itself is fetched only when the post is within ~2.5 screens (the first posts at once)
  const [pic, setPic] = useState<boolean>(!!props.first || !!props.always || typeof IntersectionObserver === 'undefined' || /^(data:|blob:)/.test(props.photo));
  useEffect(() => {
    if (pic) return undefined;
    const el = box.current;
    if (!el) { setPic(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e && e.isIntersecting) { setPic(true); io.disconnect(); } }, { rootMargin: '250% 0px 250% 0px', threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [pic]);
  // the song as a blob: URL (iPhone needs Range on a plain URL, which the host does not give); null while it loads
  const [song, setSong] = useState<string | null>(() => (props.track ? pmAudioSrcNow(props.track) : null));
  const onScreenRef = useRef(onScreen); onScreenRef.current = onScreen;
  const [muted, setMuted] = useState(() => !soundWanted());
  const [hint, setHint] = useState(soundHintWanted);
  const start = track ? clampStart(choice.start, track.duration) : 0;
  useEffect(() => {
    const off = () => {
      setHint(soundHintWanted());
      const a = ref.current;
      if (!a) return;
      if (!a.paused && a.muted === soundWanted()) { a.muted = !soundWanted(); setMuted(a.muted); }
      // a browser that refused to start the song (even muted: Chrome and Safari treat a sound-only element stricter than a video)
      // gets its first chance here, still inside the member's first tap
      else if (a.paused && onScreenRef.current && soundWanted() && a.getAttribute('src')) { a.muted = false; setMuted(false); void a.play().catch(() => undefined); }
      // the song is still loading: a silent clip inside this tap lets iPhone play the song on this element when it lands
      else if (a.paused && onScreenRef.current && soundWanted() && !a.getAttribute('src')) { a.muted = false; setMuted(false); a.src = pmSilentSrc(); void a.play().catch(() => undefined); }
    };
    window.addEventListener(SOUND_PREF_EVENT, off);
    return () => window.removeEventListener(SOUND_PREF_EVENT, off);
  }, []);
  useEffect(() => {   // only the post on screen and its neighbours fetch their song
    const el = box.current;
    if (props.always || !el || typeof IntersectionObserver === 'undefined') { setNear(true); if (props.always) setOnScreen(true); return undefined; }
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '100% 0px 100% 0px', threshold: 0 });
    const io2 = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting && e.intersectionRatio >= 0.6), { threshold: [0, 0.6] });
    io.observe(el); io2.observe(el);
    return () => { io.disconnect(); io2.disconnect(); };
  }, [props.always]);
  useEffect(() => {
    if (!track || !near) return undefined;
    let alive = true;
    setSong(pmAudioSrcNow(track));
    void pmAudioSrc(track).then((u) => { if (alive) setSong(u); });
    return () => { alive = false; };
  }, [track, near]);
  useEffect(() => {
    const a = ref.current;
    if (!a || !track || !near || !song) return undefined;
    if (!onScreen || reelsHeld()) { a.pause(); return undefined; }
    a.muted = !soundWanted();
    setMuted(a.muted);
    const go = () => {
      try { if (a.currentTime < start - 0.3 || a.currentTime > clipEnd(start, track.duration)) a.currentTime = start; } catch { /* not ready */ }
      void a.play().catch(() => { a.muted = true; setMuted(true); void a.play().catch(() => undefined); });
    };
    if (a.readyState >= 1) go(); else a.addEventListener('loadedmetadata', go, { once: true });
    const onSound = () => setMuted(a.muted);
    a.addEventListener('kr8-sound', onSound);
    return () => { a.removeEventListener('loadedmetadata', go); a.removeEventListener('kr8-sound', onSound); a.pause(); };
  }, [onScreen, near, track, start, song]);
  const getA = useCallback(() => ref.current, []);
  useEffectLoop(img, { on: onScreen && !!track, effect: choice.effect, start, track, audio: getA });
  return (
    <div className="bg reel-bg pm-feedbg" ref={box}>
      <div className="pm-img" ref={img} style={pic ? { backgroundImage: `url("${props.photo}")` } : undefined} role="img" aria-label={props.label} />
      {track ? (
        <audio ref={ref} data-reel="1" muted preload={onScreen ? 'auto' : near ? 'metadata' : 'none'}
          src={near && song ? (song.startsWith('blob:') ? song : `${song}#t=${start}`) : undefined} playsInline aria-hidden="true" />
      ) : null}
      {track ? (
        <span className={`reel-sound${muted && hint && props.soundHint ? ' has-hint' : ''}`} aria-hidden="true" data-muted={muted ? '1' : '0'}>
          {muted && hint && props.soundHint ? null : <SoundIc muted={muted} />}
          {muted && hint && props.soundHint ? <b className="reel-sound-hint">{props.soundHint}</b> : null}
        </span>
      ) : null}
    </div>
  );
}
/** the "♪ Song · trending part" line under a music photo */
export function PmSongLine(props: { lang: string; choice: PmChoice; track: PmTrack | null }) {
  const tx = pmTx(props.lang);
  if (!props.track) return null;
  return (
    <span className="pm-songline" data-act="song"><IcNote /><b>{props.track.title}</b>
      {onTrendPart(props.track, props.choice.start) ? <span>· {tx.trendingPart}</span> : null}</span>
  );
}
/** one tap on the viewer's sound button (photo viewer has no feed tap handler) */
export function pmToggleSound(root: HTMLElement | null) {
  const a = root?.querySelector('audio[data-reel]') as HTMLAudioElement | null;
  if (!a) return;
  const on = a.muted;
  a.muted = !on; rememberSound(on);
  a.dispatchEvent(new Event('kr8-sound'));
  if (a.paused) void a.play().catch(() => undefined);
}
