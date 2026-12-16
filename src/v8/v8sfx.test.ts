import { describe, expect, it, vi } from 'vitest'

// minimal Web Audio double
function fakeAudio() {
  const started: string[] = []
  class Ctx {
    state = 'running'; destination = {}
    resume() { return Promise.resolve() }
    decodeAudioData(_ab: ArrayBuffer, ok: (b: unknown) => void) { ok({ fake: true }); return undefined }
    createBufferSource() { return { buffer: null as unknown, playbackRate: { value: 1 }, connect: (x: unknown) => x, start: () => { started.push('start') } } }
    createGain() { return { gain: { value: 1 }, connect: (x: unknown) => x } }
  }
  ;(window as unknown as { AudioContext: unknown }).AudioContext = Ctx
  globalThis.fetch = vi.fn(() => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) })) as unknown as typeof fetch
  return started
}

describe('v8sfx', () => {
  it('is silent before a tap, plays a warmed sample after it, and respects the app mute', async () => {
    const started = fakeAudio()
    Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: false }, configurable: true })
    const m = await import('./v8sfx')
    const cs = await import('./celebrateSound')
    expect(m.v8sfx('confirm')).toBe(false)                 // nothing before a gesture
    ;(navigator as unknown as { userActivation: { hasBeenActive: boolean } }).userActivation.hasBeenActive = true
    window.dispatchEvent(new Event('pointerdown'))          // first tap arms + warms
    await new Promise((r) => setTimeout(r, 20))
    expect(m.v8sfx('confirm')).toBe(true); expect(started.length).toBe(1)
    cs.setMuted(true); expect(m.v8sfx('confirm')).toBe(false); expect(started.length).toBe(1)   // app sound switch off = silent
    cs.setMuted(false)
  })
  it('never throws when audio is missing', async () => {
    delete (window as unknown as { AudioContext?: unknown }).AudioContext
    const m = await import('./v8sfx')
    expect(() => m.v8sfx('chirp')).not.toThrow()
  })
})
