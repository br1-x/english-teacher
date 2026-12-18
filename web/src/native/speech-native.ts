import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

/** Transcript so far. On 'partial' it includes the utterance in progress; on 'final' only finished utterances. */
export interface SelfSpeechTextEvent {
  text: string
}

export interface SelfSpeechErrorEvent {
  message: string
}

/** Offline Vosk recognizer bundled in the APK (android/app/.../SelfSpeechPlugin.kt). */
export interface SelfSpeechPlugin {
  /** Resolves once the microphone is listening. Rejects with a code such as PERMISSION_DENIED or MODEL_MISSING. */
  start(options: { language: 'en' }): Promise<void>
  /** Stops listening and resolves with the complete transcript of the session. */
  stop(): Promise<{ text: string }>
  addListener(event: 'partial' | 'final', listener: (data: SelfSpeechTextEvent) => void): Promise<PluginListenerHandle>
  addListener(event: 'error', listener: (data: SelfSpeechErrorEvent) => void): Promise<PluginListenerHandle>
  addListener(event: 'timeout', listener: () => void): Promise<PluginListenerHandle>
  removeAllListeners(): Promise<void>
}

export const SelfSpeechNative = registerPlugin<SelfSpeechPlugin>('SelfSpeech')

/** True only inside the Android app when the SelfSpeech plugin is compiled in. */
export function isNativeSpeechAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('SelfSpeech')
}
