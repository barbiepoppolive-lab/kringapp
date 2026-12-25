/** The sound of the Soi street (25 Dec, founder: "relevant sounds wrt animations also need to be added"). Real recordings (Mixkit, free licence):
 *  street.m4a is four rounds of the picture loop mixed in advance, so the train, the laughs, the cat, the camera and the signs are heard when they are
 *  seen; birds.m4a holds the parrots' voices, played when a line appears. Starts at the place the picture is at and is put right again if the two drift.
 *  Follows the app's own sound rule (reelSound.ts); the button on the street is remembered for the street alone. Any failure is silence. */
import { soundWanted, SOUND_PREF_EVENT } from './reelSound';
import { isMuted } from './celebrateSound';
import { sfxCtx } from './v8sfx';

const KEY = 'kr8-soi-sound';
export const SOI_SOUND_EVENT = 'kr8-soi-sound';
let mem: string | null = null;
const read = () => { try { const v = window.localStorage.getItem(KEY); if (v === '1' || v === '0') return v; } catch { /* blocked */ } return mem; };
/** the street's own button wins; before it was ever tapped, the street does what the rest of the app does */
export function soiSoundWanted(): boolean { const v = read(); if (v) return v === '1'; return soundWanted() && !isMuted(); }
export function setSoiSound(on: boolean): void { mem = on ? '1' : '0'; try { window.localStorage.setItem(KEY, mem); } catch { /* blocked */ } window.dispatchEvent(new Event(SOI_SOUND_EVENT)); }
export const _resetSoiSound = () => { mem = null; };

/** the bed has a quarter second of spare sound on both ends, so the loop point is clean whatever the phone's decoder adds */
export const BED = { pad: 0.25, rounds: 4 };
/** [start, length] in birds.m4a: two takes for Kaew, two for Mango */
export const BIRDS: [number, number][][] = [[[0.3, 0.26], [0.845, 0.38]], [[1.504, 1.03], [2.816, 0.52]]];
/** how far the sound is from the picture, in seconds, -T/2..T/2 */
export const drift = (a: number, b: number, T: number) => { const d = (((a - b) % T) + T) % T; return d > T / 2 ? d - T : d; };

export type SoiSound = { set: (on: boolean) => void; say: (who: number) => void; stop: () => void };
export function startSoiSound(base: string, clock: () => number | null, T: number, onState: (playing: boolean) => void): SoiSound {
  let on = false, dead = false, bed: AudioBuffer | null = null, birds: AudioBuffer | null = null, asked = false, src: AudioBufferSourceNode | null = null, sg: GainNode | null = null, out: GainNode | null = null, duck: GainNode | null = null, t0 = 0, turn = 0;
  const L = T * BED.rounds;
  const get = async (c: AudioContext, n: string) => { const r = await fetch(`${base}luck/live/${n}`); if (!r.ok) throw new Error(n); const b = await r.arrayBuffer(); return new Promise<AudioBuffer>((ok, no) => { void c.decodeAudioData(b, ok, no)?.catch?.(no); }); };
  const load = (c: AudioContext) => { if (asked) return; asked = true; void Promise.all([get(c, 'street.m4a'), get(c, 'birds.m4a')]).then(([a, b]) => { bed = a; birds = b; tick(); }).catch(() => { asked = false; }); };
  const fade = (g: GainNode, c: AudioContext, v: number, s: number) => { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(v, c.currentTime, s / 3); };
  const begin = (c: AudioContext, at: number) => {
    if (!out) { out = c.createGain(); out.gain.value = 0; out.connect(c.destination); duck = c.createGain(); duck.connect(out); fade(out, c, 0.9, 1.5); }
    const old = src, og = sg; const s = c.createBufferSource(); s.buffer = bed; s.loop = true; s.loopStart = BED.pad; s.loopEnd = BED.pad + L; const g = c.createGain(); g.gain.value = old ? 0 : 1; s.connect(g); g.connect(duck!);
    s.start(0, BED.pad + (at % L)); t0 = c.currentTime - at; if (old && og) { fade(og, c, 0, 0.5); fade(g, c, 1, 0.5); try { old.stop(c.currentTime + 0.9); } catch { /* ended */ } } src = s; sg = g; onState(true);
  };
  const end = () => { const c = sfxCtx(); const s = src, o = out; src = null; sg = null; out = null; duck = null; if (s) onState(false); if (!c || !s || !o) return; fade(o, c, 0, 0.35); try { s.stop(c.currentTime + 0.7); } catch { /* ended */ } window.setTimeout(() => { try { o.disconnect(); } catch { /* gone */ } }, 900); };
  const tick = () => {
    if (dead) return; if (!on) { if (src) end(); return; }
    const c = sfxCtx(); if (!c) return; if (c.state !== 'running') { void c.resume().then(() => { if (c.state === 'running') tick(); }).catch(() => undefined); if (src) end(); return; }
    load(c); const now = clock(); if (!bed || now == null) return; if (!src) { begin(c, now); return; }
    const at = c.currentTime - t0; const d = drift(at, now, T); if (Math.abs(d) > 0.16) begin(c, (((at - d) % L) + L) % L);
  };
  const tap = () => { if (on && !src) tick(); };
  window.addEventListener('pointerup', tap, { passive: true }); window.addEventListener('click', tap); const iv = window.setInterval(tick, 1500);
  return {
    set: (x) => { on = x; tick(); },
    say: (who) => { const c = sfxCtx(); if (!on || !c || !birds || !out || !duck || c.state !== 'running') return; const [a, len] = BIRDS[who][turn % 2]; if (who === 1) turn += 1;
      const s = c.createBufferSource(); s.buffer = birds; const g = c.createGain(); g.gain.value = 0.85; s.connect(g); g.connect(out); s.start(0, a, len); fade(duck, c, 0.62, 0.25); const dk = duck; window.setTimeout(() => { try { fade(dk, c, 1, 1); } catch { /* gone */ } }, 1900); },
    stop: () => { end(); dead = true; window.clearInterval(iv); window.removeEventListener('pointerup', tap); window.removeEventListener('click', tap); },
  };
}
export { SOUND_PREF_EVENT };
