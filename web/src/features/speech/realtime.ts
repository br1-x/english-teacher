import type { PluginListenerHandle } from '@capacitor/core'
import type { KaldiRecognizer, Model } from 'vosk-browser'
import { isNativeSpeechAvailable, SelfSpeechNative, type SelfSpeechPlugin } from '../../native/speech-native.ts'

/**
 * Live (realtime) speech recognition for the practice screens. It only shows what the learner is
 * saying while they speak; scoring stays on the server, which always receives the recording.
 */
export interface RealtimeResult { partial: string; final?: string }
export interface RealtimeRecognizer {
  readonly kind: 'vosk-web' | 'android-native' | 'ios-native'
  start(onResult: (r: RealtimeResult) => void): Promise<void>
  stop(): Promise<string>
}

/** Served from web/public/speech-model, filled by web/scripts/fetch-speech-model.sh. */
export const SPEECH_MODEL_URL = '/speech-model/model.tar.gz'
const MODEL_FLAG = 'selfeng.speech-model.v1'
// Each recognition flushes its last words in well under a second; this only guards against a hang.
const FLUSH_TIMEOUT_MS = 1500

type AudioContextConstructor = typeof AudioContext

function audioContextConstructor(): AudioContextConstructor | null {
  const scope = globalThis as unknown as { AudioContext?: AudioContextConstructor; webkitAudioContext?: AudioContextConstructor }
  return scope.AudioContext ?? scope.webkitAudioContext ?? null
}

/** True when vosk-browser can run here: WebAssembly, workers, IndexedDB (model cache), a microphone API and AudioContext. */
export function canUseVoskWeb(): boolean {
  if (typeof WebAssembly !== 'object' || typeof Worker !== 'function' || typeof indexedDB === 'undefined') return false
  if (typeof navigator === 'undefined' || typeof navigator.mediaDevices?.getUserMedia !== 'function') return false
  return audioContextConstructor() !== null
}

let modelPromise: Promise<Model> | null = null

/**
 * Loads the Vosk model once per page and reuses it. `onProgress` reports the download fraction (0..1)
 * on the first visit. vosk-browser caches the extracted model in IndexedDB, so later visits skip the
 * download; those visits show an indeterminate loading state instead of a percentage.
 */
export function loadSpeechModel(onProgress?: (fraction: number) => void): Promise<Model> {
  modelPromise ??= loadModel(onProgress).catch(error => {
    modelPromise = null // allow a retry after a failed download
    throw error
  })
  return modelPromise
}

async function loadModel(onProgress?: (fraction: number) => void): Promise<Model> {
  if (shouldReportDownload()) await downloadWithProgress(onProgress)
  const { createModel } = await import('vosk-browser')
  let model: Model
  try {
    model = await createModel(SPEECH_MODEL_URL, -1)
  } catch {
    throw new Error('Nutq modeli yuklanmadi.')
  }
  rememberModelLoaded()
  return model
}

function shouldReportDownload(): boolean {
  try { return localStorage.getItem(MODEL_FLAG) !== '1' } catch { return true }
}

function rememberModelLoaded() {
  try { localStorage.setItem(MODEL_FLAG, '1') } catch { /* the flag only saves a progress bar */ }
}

async function downloadWithProgress(onProgress?: (fraction: number) => void): Promise<void> {
  onProgress?.(0)
  const response = await fetch(SPEECH_MODEL_URL, { cache: 'force-cache' })
  if (!response.ok || !response.body) throw new Error(`Nutq modeli yuklanmadi (${response.status}).`)
  const total = Number(response.headers.get('content-length')) || 0
  const reader = response.body.getReader()
  let received = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    received += value.byteLength
    if (total) onProgress?.(Math.min(1, received / total))
  }
  onProgress?.(1)
}

interface Session {
  media: MediaStream
  context: AudioContext
  recognizer: KaldiRecognizer
  source: MediaStreamAudioSourceNode
  processor: ScriptProcessorNode
  mute: GainNode
  segments: string[]
  closed: boolean
  flushed: (() => void) | null
}

/** Browser recognizer: vosk-browser in a worker, microphone via getUserMedia, partial results while speaking. */
class VoskWebRecognizer implements RealtimeRecognizer {
  readonly kind = 'vosk-web' as const
  private session: Session | null = null
  // Every start and stop bumps this; a start that finishes after a stop releases its microphone.
  private generation = 0

  async start(onResult: (r: RealtimeResult) => void): Promise<void> {
    await this.stop()
    const generation = ++this.generation
    const model = await loadSpeechModel()
    const media = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    })
    if (generation !== this.generation) {
      media.getTracks().forEach(track => track.stop())
      return
    }

    const Context = audioContextConstructor()
    if (!Context) throw new Error('AudioContext is not available')
    const context = new Context()
    await context.resume().catch(() => undefined)
    const recognizer = new model.KaldiRecognizer(context.sampleRate)
    const session: Session = {
      media, context, recognizer,
      source: context.createMediaStreamSource(media),
      processor: context.createScriptProcessor(4096, 1, 1),
      mute: context.createGain(),
      segments: [],
      closed: false,
      flushed: null,
    }
    recognizer.on('partialresult', message => {
      if (message.event === 'partialresult' && !session.closed) onResult({ partial: message.result.partial })
    })
    recognizer.on('result', message => {
      if (message.event !== 'result') return
      const text = message.result.text.trim()
      if (text) session.segments.push(text)
      session.flushed?.()
      if (!session.closed) onResult({ partial: '', final: text })
    })
    session.processor.onaudioprocess = event => {
      try { recognizer.acceptWaveform(event.inputBuffer) } catch { /* a bad chunk only costs that chunk */ }
    }
    // The processor must reach the destination to run in some engines; the gain of 0 keeps the mic silent.
    session.mute.gain.value = 0
    session.source.connect(session.processor)
    session.processor.connect(session.mute)
    session.mute.connect(context.destination)
    this.session = session
  }

  async stop(): Promise<string> {
    this.generation++
    const session = this.session
    this.session = null
    if (!session) return ''
    session.closed = true
    session.media.getTracks().forEach(track => track.stop())
    session.processor.onaudioprocess = null
    session.source.disconnect()
    session.processor.disconnect()
    session.mute.disconnect()

    // Ask for the words still buffered in the decoder, then wait briefly for that final result.
    const flushed = new Promise<void>(resolve => {
      session.flushed = resolve
      setTimeout(resolve, FLUSH_TIMEOUT_MS)
    })
    // `closed` stays set, so only the final words are collected and no more partials reach the UI.
    try { session.recognizer.retrieveFinalResult() } catch { /* nothing buffered */ }
    await flushed
    const text = session.segments.join(' ')
    try { session.recognizer.remove() } catch { /* already released */ }
    void session.context.close().catch(() => undefined)
    return text
  }
}

/** Wraps the Capacitor plugin in the same shape as the browser recognizer. */
function createNativeRecognizer(plugin: SelfSpeechPlugin): RealtimeRecognizer {
  const platform = (globalThis as unknown as { Capacitor?: { getPlatform?: () => string } }).Capacitor?.getPlatform?.()
  const kind = platform === 'ios' ? 'ios-native' : 'android-native'
  let handles: PluginListenerHandle[] = []
  const releaseListeners = async () => {
    const current = handles
    handles = []
    await Promise.all(current.map(handle => handle.remove().catch(() => undefined)))
  }
  return {
    kind,
    async start(onResult) {
      try {
        // 'partial' carries the utterance in progress; 'final' carries finished utterances.
        handles.push(await plugin.addListener('partial', data => onResult({ partial: data.text })))
        handles.push(await plugin.addListener('final', data => onResult({ partial: '', final: data.text })))
        await plugin.start({ language: 'en' })
      } catch (error) {
        await releaseListeners()
        throw error
      }
    },
    async stop() {
      try {
        const result = await plugin.stop()
        return result.text
      } finally {
        await releaseListeners()
      }
    },
  }
}

/**
 * Returns the native recognizer inside the Capacitor app, the vosk-web recognizer in a capable browser,
 * or null when neither is possible. Callers keep the server recording path in the null case.
 */
export async function createRealtimeRecognizer(): Promise<RealtimeRecognizer | null> {
  if (isNativeSpeechAvailable() && SelfSpeechNative) return createNativeRecognizer(SelfSpeechNative)
  return canUseVoskWeb() ? new VoskWebRecognizer() : null
}
