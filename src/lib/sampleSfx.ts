/* Short licensed UI samples (Mixkit Sound Effects Free License, https://mixkit.co/license/, no attribution needed).
 * Every file in /public/sfx is trimmed, faded and calibrated to about -20 LUFS (K-weighted over its own length), peak <= -1.4 dBFS,
 * taps <= 200 ms, confirms <= 800 ms. Callers keep their old WebAudio synthesis as the fallback (file not loaded yet / offline / decode error).
 * Mute rules live in the callers (sfxEnabled() in sfx.ts, S.sound in v6/core/sound.ts); nothing here plays on its own. */
export type SampleName = 'tap' | 'fold' | 'confirm' | 'chime' | 'clink' | 'send' | 'warning' | 'error' | 'success' | 'combo' | 'jackpot' | 'chirp'
const NAMES: SampleName[] = ['tap', 'fold', 'confirm', 'chime', 'clink', 'send', 'warning', 'error', 'success', 'combo', 'jackpot', 'chirp']
const cache = new WeakMap<BaseAudioContext, Map<SampleName, AudioBuffer>>()
const pending = new WeakMap<BaseAudioContext, Set<SampleName>>()
const base = (): string => ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/')

function store(c: BaseAudioContext): Map<SampleName, AudioBuffer> {
  let m = cache.get(c); if (!m) { m = new Map(); cache.set(c, m) } return m
}
/** Fetch and decode one sample (once per context). Safe to call repeatedly; errors are swallowed. */
export function loadSample(c: BaseAudioContext, name: SampleName): void {
  const have = store(c); if (have.has(name)) return
  let p = pending.get(c); if (!p) { p = new Set(); pending.set(c, p) } if (p.has(name)) return; p.add(name)
  fetch(`${base()}sfx/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('sfx')))).then((ab) => new Promise<AudioBuffer>((ok, bad) => c.decodeAudioData(ab, ok, bad)))
    .then((b) => { have.set(name, b) }).catch(() => { p?.delete(name) })
}
export function hasSample(c: BaseAudioContext, name: SampleName): boolean { return store(c).has(name) }
/** Warm all samples after the first user gesture (about 55 KB in total). */
export function prefetchSamples(c: BaseAudioContext): void { NAMES.forEach((n) => loadSample(c, n)) }
/** Play a decoded sample. Returns false when it is not ready, so the caller plays its synthesised fallback. */
export function playSample(c: AudioContext, name: SampleName, o: { rate?: number; gain?: number } = {}): boolean {
  try {
    const b = store(c).get(name)
    if (!b) { loadSample(c, name); return false }
    const s = c.createBufferSource(); s.buffer = b
    s.playbackRate.value = Math.min(1.3, Math.max(0.8, o.rate ?? 1))
    const g = c.createGain(); g.gain.value = Math.min(1, Math.max(0, o.gain ?? 1))
    s.connect(g); g.connect(c.destination); s.start(); return true
  } catch { return false } // never throw into the UI (iOS); caller falls back to synth
}
