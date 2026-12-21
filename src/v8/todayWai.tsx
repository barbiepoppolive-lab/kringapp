/**
 * Wai mirror: the front camera becomes a mirror that reads your wai and tells you what to fix.
 * Everything runs on the phone (MediaPipe pose, self-hosted under /media/mp). No picture leaves the device and nothing is recorded.
 * Both hands are busy in a wai, so the phone is never held: it is leant against something, the person steps back, and the mirror
 * coaches out loud in big type. With a friend holding the phone, the back camera does the same job.
 * Without a camera the page still teaches the three levels.
 */
import { tx } from './tx';
import { useEffect, useRef, useState } from 'react';
import { PageSay, media, say, useVoice } from './todayBoard';
import { readWai, waiDone, type Pt, type WaiLevel, type WaiRead } from './waiGrade';

const LEVELS: { id: WaiLevel; name: string; who: string; how: string; tips: string; bow: string; done: string }[] = [
  { id: 'friend', name: 'Friend', who: 'Someone your own age, a new friend, a host', how: 'Thumbs at your chin, fingertips at the tip of your nose. A small nod.', tips: 'fingertips to the tip of your nose', bow: 'a small nod', done: 'Clean. You could pass for someone who lives here.' },
  { id: 'elder', name: 'Elder', who: 'Parents, teachers, anyone clearly older', how: 'Thumbs at the tip of your nose, fingertips between your eyebrows. Bow your head.', tips: 'fingertips between your eyebrows', bow: 'a real bow of the head', done: 'Somebody’s grandmother just approved of you.' },
  { id: 'monk', name: 'Monk', who: 'Monks and Buddha images', how: 'Thumbs between your eyebrows, fingertips above your forehead. Bow deeply.', tips: 'fingertips above your forehead', bow: 'a deep bow', done: 'Proper. Hold it one breath longer and you are done.' },
];
type Cam = 'off' | 'load' | 'on' | 'denied' | 'failed';
interface Landmarker { detectForVideo: (v: HTMLVideoElement, t: number) => { landmarks: Pt[][] }; close: () => void }

async function makeLandmarker(): Promise<Landmarker> {
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks(media('mp'));
  const opts = (delegate: 'GPU' | 'CPU') => ({ baseOptions: { modelAssetPath: media('mp/pose_landmarker_lite.task'), delegate }, runningMode: 'VIDEO' as const, numPoses: 1 });
  try { return await PoseLandmarker.createFromOptions(files, opts('GPU')) as unknown as Landmarker; } catch { return await PoseLandmarker.createFromOptions(files, opts('CPU')) as unknown as Landmarker; }
}
const hint = (r: WaiRead | null, lv: (typeof LEVELS)[number]): string => {
  if (!r) return 'Lean the phone on something, then step back until I can see your shoulders.';
  if (!r.palms) return 'Palms flat together, in front of your chest.';
  if (r.height === 'low') return `Higher: ${lv.tips}.`;
  if (r.height === 'high') return `A little lower: ${lv.tips}.`;
  if (!r.elbows) return 'Elbows in, close to your body.';
  if (!r.bow) return `Now ${lv.bow}. Bring your head to your hands.`;
  return 'Hold it.';
};

export default function WaiTool() {
  const [lv, setLv] = useState(0);
  const [cam, setCam] = useState<Cam>('off');
  const [read, setRead] = useState<WaiRead | null>(null);
  const [done, setDone] = useState(false);
  const [back, setBack] = useState(false);     // a friend is holding the phone: use the back camera
  const [loud, setLoud] = useState(true);
  const voice = useVoice('en');
  const video = useRef<HTMLVideoElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const live = useRef<{ stream?: MediaStream; lm?: Landmarker; raf: number; base: number; held: number; level: WaiLevel; done: boolean }>({ raf: 0, base: 0, held: 0, level: 'friend', done: false });
  const level = LEVELS[lv];
  live.current.level = level.id;
  const stop = () => {
    const s = live.current; window.cancelAnimationFrame(s.raf);
    s.stream?.getTracks().forEach((t) => t.stop()); s.stream = undefined;
    try { s.lm?.close(); } catch { /* already closed */ } s.lm = undefined;
  };
  useEffect(() => stop, []);
  const again = () => { live.current.done = false; live.current.held = 0; live.current.base = 0; setDone(false); };
  const start = async (rear = back) => {
    stop(); setCam('load'); again(); setRead(null);
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: rear ? 'environment' : 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }); } catch { setCam('denied'); return; }
    live.current.stream = stream;
    try {
      const lm = await makeLandmarker(); live.current.lm = lm;
      const v = video.current; if (!v || !live.current.stream) { stop(); return; }
      v.srcObject = stream; await v.play();
      setCam('on');
      let last = -1; let key = '';
      const tick = () => {
        const s = live.current; const c = canvas.current;
        if (v.readyState >= 2 && v.currentTime !== last && s.lm && c) {
          last = v.currentTime;
          const pts = s.lm.detectForVideo(v, performance.now()).landmarks[0];
          const r = readWai(pts, s.level, v.videoWidth / Math.max(1, v.videoHeight), s.base);
          if (import.meta.env.DEV) (window as unknown as { __wai?: unknown }).__wai = { pts, r };
          if (r) s.base = Math.max(s.base * 0.9995, r.ratio);      // the tallest the head has stood: what a bow is measured against
          if (!s.done) {
            s.held = waiDone(r) ? s.held + 1 : 0;
            if (s.held >= 8) { s.done = true; setDone(true); try { navigator.vibrate?.([30, 60, 30]); } catch { /* no motor */ } }
          }
          const k = r ? `${r.palms}${r.height}${r.elbows}${r.bow}` : 'none';
          if (k !== key) { key = k; setRead(r); }
          draw(c, v, r);
        }
        s.raf = window.requestAnimationFrame(tick);
      };
      tick();
    } catch { stop(); setCam('failed'); }
  };
  const close = () => { stop(); setCam('off'); setRead(null); setDone(false); try { window.speechSynthesis?.cancel(); } catch { /* no voice */ } };
  // hands are busy and the phone is a few steps away, so the mirror says each instruction out loud (once, when it changes)
  const tip = cam !== 'on' ? '' : done ? `Suay. Beautiful. ${level.done}` : hint(read, level);
  useEffect(() => {
    if (!tip || !loud || !voice) return undefined;
    const t = window.setTimeout(() => say(tip, 'en-US'), done ? 0 : 700);
    return () => window.clearTimeout(t);
  }, [tip, loud, voice, done]);

  if (cam === 'on' || cam === 'load') {
    const ok = [!!read?.palms, read?.height === 'ok', !!read?.palms && !!read?.elbows, !!read?.bow];
    return (
      <div className={`wa-cam${done ? ' is-done' : ''}${back ? ' is-back' : ''}`} id="tlWaiCam" role="dialog" aria-modal="true" aria-label={tx("Wai mirror")}>
        <video ref={video} playsInline muted aria-hidden="true" /><canvas ref={canvas} aria-hidden="true" />
        <i className="wa-veil" aria-hidden="true" />
        <button type="button" className="wa-x" onClick={close} aria-label={tx("Close the mirror")}>✕</button>
        <div className="wa-top">
          <div className="tl-chips" role="radiogroup">
            {LEVELS.map((x, k) => <button key={x.id} type="button" role="radio" aria-checked={k === lv} onClick={() => { setLv(k); again(); }}>{tx(x.name)}</button>)}
          </div>
          <div className="tl-chips wa-opts">
            <button type="button" id="tlWaiFlip" aria-pressed={back} onClick={() => { const r = !back; setBack(r); void start(r); }}>{tx("A friend is holding it")}</button>
            {voice ? <button type="button" aria-pressed={loud} onClick={() => { setLoud(!loud); try { window.speechSynthesis?.cancel(); } catch { /* no voice */ } }}>{tx("Say it out loud")}</button> : null}
          </div>
        </div>
        <div className="wa-bot">
          {cam === 'load' ? <p className="wa-hint" id="tlWaiHint">{tx("Opening the mirror…")}</p> : done ? (
            <><p className="wa-win" id="tlWaiWin">สวย<span>{tx("Suay. Beautiful.")}</span></p><p className="wa-hint">{tx(level.done)}</p>
              <button type="button" className="td-plan" onClick={again}>{tx("Do it again")}</button></>
          ) : <p className="wa-hint" id="tlWaiHint" key={hint(read, level)} aria-live="polite">{hint(read, level)}</p>}
          <ul className="wa-steps" aria-hidden="true">
            {['Palms', 'Height', 'Elbows', 'Bow'].map((s, k) => <li key={s} className={done || ok[k] ? 'on' : ''}>{tx(s)}</li>)}
          </ul>
        </div>
      </div>
    );
  }
  return (
    <>
      <div className="tl-body wa">
        <h3>{tx("Get the wai right")}</h3>
        <p className="tl-lead">{tx("How high your hands go says how much respect you mean. Pick who it is for.")}</p>
        <div className="tl-chips" role="radiogroup">
          {LEVELS.map((x, k) => <button key={x.id} type="button" role="radio" aria-checked={k === lv} onClick={() => setLv(k)}>{tx(x.name)}</button>)}
        </div>
        <div className="wa-how" key={level.id}><small>{tx(level.who)}</small><p>{tx(level.how)}</p></div>
        <p className="wa-prop">{tx("Your hands will be busy, so lean the phone against a glass or a wall and step back two steps. The mirror talks you through it.")}</p>
        {cam === 'denied' ? <p className="tl-note">{tx("The camera is blocked for Kring. Allow it in your phone’s settings and the mirror will open.")}</p> : null}
        {cam === 'failed' ? <p className="tl-note">{tx("The mirror could not start on this phone. The steps above still hold.")}</p> : null}
      </div>
      <div className="tl-foot">
        <PageSay by="kaew" name={tx("Kaew")} line={tx("You never wai first to someone younger, or to staff serving you. Smile and nod instead.")} />
        <div className="tl-btns one"><button type="button" className="td-plan" id="tlWaiGo" onClick={() => { void start(); }}>{tx("Stand it up and start")}</button></div>
        <p className="wa-priv">{tx("Stays on your phone. Nothing is recorded or sent.")}</p>
      </div>
    </>
  );
}

/** The mirror's one mark: a line across your face where your fingertips should reach, and a dot where they are now. */
function draw(c: HTMLCanvasElement, v: HTMLVideoElement, r: WaiRead | null) {
  if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; }
  const g = c.getContext('2d'); if (!g) return;
  g.clearRect(0, 0, c.width, c.height);
  if (!r) return;
  const W = c.width; const H = c.height; const ok = r.height === 'ok';
  const pad = (r.faceR - r.faceL) * 0.5; const x0 = (r.faceL - pad) * W; const x1 = (r.faceR + pad) * W; const y = r.targetY * H;
  g.lineCap = 'round'; g.lineWidth = Math.max(3, H / 160);
  g.shadowColor = ok ? '#9DB1FF' : '#FF2D8F'; g.shadowBlur = H / 26; g.strokeStyle = ok ? '#E6ECFF' : '#FF7DBB';
  g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
  if (r.palms) { g.fillStyle = ok ? '#E6ECFF' : '#FFFFFF'; g.beginPath(); g.arc(((r.faceL + r.faceR) / 2) * W, r.tipY * H, Math.max(5, H / 90), 0, Math.PI * 2); g.fill(); }
}
