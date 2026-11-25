/**
 * Lesson sound effects synthesised with the Web Audio API: no audio files are downloaded.
 * Callers go through playSound() in native.ts, which owns the persisted mute switch.
 */

export type SfxName = 'correct' | 'wrong' | 'combo' | 'levelup' | 'complete' | 'chest'

interface Note {
  /** Frequency in Hz; a second value glides to it. */
  freq: number
  to?: number
  /** Start and length in seconds. */
  at: number
  len: number
  type?: OscillatorType
  gain?: number
}

const C5 = 523.25, E5 = 659.25, G5 = 783.99, A5 = 880, C6 = 1046.5, E6 = 1318.5, G6 = 1568

/** The notes of each effect; exported for tests. */
export const SFX: Record<SfxName, Note[]> = {
  correct: [
    { freq: E5, at: 0, len: 0.09, type: 'triangle' },
    { freq: A5, at: 0.08, len: 0.16, type: 'triangle' },
  ],
  wrong: [
    { freq: 220, to: 160, at: 0, len: 0.16, type: 'square', gain: 0.35 },
    { freq: 165, to: 120, at: 0.13, len: 0.22, type: 'square', gain: 0.35 },
  ],
  combo: [
    { freq: C6, at: 0, len: 0.07, type: 'triangle' },
    { freq: E6, at: 0.06, len: 0.07, type: 'triangle' },
    { freq: G6, at: 0.12, len: 0.18, type: 'triangle' },
    { freq: G6 * 2, at: 0.12, len: 0.12, type: 'sine', gain: 0.25 },
  ],
  levelup: [
    { freq: C5, at: 0, len: 0.12, type: 'square', gain: 0.4 },
    { freq: E5, at: 0.11, len: 0.12, type: 'square', gain: 0.4 },
    { freq: G5, at: 0.22, len: 0.12, type: 'square', gain: 0.4 },
    { freq: C6, at: 0.33, len: 0.35, type: 'triangle' },
  ],
  complete: [
    { freq: G5, at: 0, len: 0.1, type: 'triangle' },
    { freq: C6, at: 0.1, len: 0.1, type: 'triangle' },
    { freq: E6, at: 0.2, len: 0.1, type: 'triangle' },
    { freq: C6, at: 0.32, len: 0.45, type: 'sine', gain: 0.8 },
    { freq: E6, at: 0.32, len: 0.45, type: 'sine', gain: 0.5 },
    { freq: G6, at: 0.32, len: 0.45, type: 'sine', gain: 0.4 },
  ],
  chest: [
    { freq: 140, to: 90, at: 0, len: 0.12, type: 'sawtooth', gain: 0.25 },
    { freq: 600, to: 1400, at: 0.1, len: 0.3, type: 'sine', gain: 0.5 },
    { freq: C6, at: 0.35, len: 0.12, type: 'triangle' },
    { freq: E6, at: 0.45, len: 0.12, type: 'triangle' },
    { freq: G6, at: 0.55, len: 0.3, type: 'triangle' },
  ],
}

/** Total length of an effect in seconds. */
export function sfxDuration(name: SfxName) {
  return Math.max(...SFX[name].map(note => note.at + note.len))
}

let context: AudioContext | null = null

function audioContext(): AudioContext | null {
  if (context) return context
  const Ctor = (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
    ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try { context = new Ctor() } catch { return null }
  return context
}

const VOLUME = 0.18

/** Plays one effect now; silently does nothing where Web Audio is unavailable. */
export function playSfx(name: SfxName) {
  const ctx = audioContext()
  if (!ctx) return
  try {
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    const start = ctx.currentTime + 0.01
    const master = ctx.createGain()
    master.gain.value = VOLUME
    master.connect(ctx.destination)
    for (const note of SFX[name]) {
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      const t0 = start + note.at
      const t1 = t0 + note.len
      osc.type = note.type ?? 'sine'
      osc.frequency.setValueAtTime(note.freq, t0)
      if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to, t1)
      // Short attack and exponential release: no clicks.
      env.gain.setValueAtTime(0.0001, t0)
      env.gain.exponentialRampToValueAtTime(note.gain ?? 1, t0 + 0.012)
      env.gain.exponentialRampToValueAtTime(0.0001, t1)
      osc.connect(env).connect(master)
      osc.start(t0)
      osc.stop(t1 + 0.02)
    }
    setTimeout(() => { try { master.disconnect() } catch { /* already gone */ } }, (sfxDuration(name) + 0.2) * 1000)
  } catch { /* no output device or a closed context */ }
}
