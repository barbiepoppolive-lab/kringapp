/* v8 app sounds (9 Dec, founder: "new app sounds", small and subtle). A few key moments only: ToT clink, week-close, claim, tier-up,
 * twin reveal. Never on load: the AudioContext is built on the first tap, and nothing plays before the person has touched the page.
 * Obeys the app's own sound switch (celebrateSound isMuted). Samples (under 12 KB each) are fetched lazily after that first tap.
 * Every call is wrapped: a failure is silence, never an error in the UI. */
import { hasSample, loadSample, playSample, type SampleName } from '../lib/sampleSfx'
import { isMuted } from './celebrateSound'

let ac: AudioContext | null = null
let armed = false
const WARM: SampleName[] = ['clink', 'confirm', 'chime', 'chirp', 'success']

function ctx(): AudioContext | null {
  try {
    if (ac) return ac
    const A = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!A) return null
    ac = new A(); return ac
  } catch { return null }
}
function touched(): boolean {
  try { const u = (navigator as unknown as { userActivation?: { hasBeenActive: boolean } }).userActivation; return u ? u.hasBeenActive : armed } catch { return armed }
}
/** The shared AudioContext (already unlocked by the first tap), for longer sounds such as the Soi street; null before any tap or without Web Audio. */
export function sfxCtx(): AudioContext | null { return touched() ? ctx() : null }
/** One-time listener: the first tap builds the context and warms the samples. Nothing happens on load. */
export function armV8Sfx(): void {
  try {
    if (typeof window === 'undefined') return
    const on = () => { armed = true; const c = ctx(); if (!c) return; try { void c.resume().catch(() => undefined) } catch { /* ignore */ } WARM.forEach((n) => loadSample(c, n)) }
    window.addEventListener('pointerdown', on, { once: true, passive: true, capture: true })
    window.addEventListener('keydown', on, { once: true, passive: true, capture: true })
  } catch { /* ignore */ }
}
armV8Sfx()

/** Play one calibrated sample. Returns true only if it actually started (so a caller may keep its synth fallback). */
export function v8sfx(name: SampleName, o: { gain?: number; rate?: number; delay?: number } = {}): boolean {
  try {
    if (isMuted() || !touched()) return false
    const c = ctx(); if (!c) return false
    if (c.state === 'suspended') { void c.resume().catch(() => undefined); if (c.state === 'suspended') return false }
    if (!hasSample(c, name)) { loadSample(c, name); return false }
    if (o.delay && o.delay > 0) { window.setTimeout(() => { try { if (!isMuted()) playSample(c, name, o) } catch { /* ignore */ } }, o.delay * 1000); return true }
    return playSample(c, name, o)
  } catch { return false }
}
