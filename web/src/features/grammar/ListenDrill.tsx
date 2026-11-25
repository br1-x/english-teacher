import { useEffect, useRef } from 'react'
import type { GrammarDrill } from '../../api/client.ts'
import { useTts } from '../tts/useTts.ts'

type ListenDrill = Extract<GrammarDrill, { kind: 'listen' }>

/** Selfi reads the sentence with the shared TTS (normal and slow); the text appears only after answering. */
export function ListenPlayer({ drill, revealed }: { drill: ListenDrill; revealed: boolean }) {
  const tts = useTts()
  const key = `drill-listen-${drill.id}`
  const played = useRef<number | null>(null)

  // Play once when the drill opens (the tap on «Davom etish» counts as the user gesture).
  useEffect(() => {
    if (played.current === drill.id) return
    played.current = drill.id
    void tts.speak(drill.audio_text, key)
  }, [drill.id, drill.audio_text, key, tts])

  const busy = (id: string) => tts.loadingKey === id
  const on = (id: string) => tts.speakingKey === id
  return <div className="space-y-3">
    <div className="drill-listen">
      <button type="button" className="drill-listen-btn" aria-label="Gapni tinglash" onClick={() => void tts.speak(drill.audio_text, key)}>
        <span aria-hidden="true">{busy(key) ? '⏳' : on(key) ? '⏹️' : '🔊'}</span>
      </button>
      <button type="button" className="drill-listen-btn is-slow" aria-label="Sekinroq tinglash"
        onClick={() => void tts.speak(drill.audio_text, `${key}-slow`, '-35%')}>
        <span aria-hidden="true">{busy(`${key}-slow`) ? '⏳' : on(`${key}-slow`) ? '⏹️' : '🐢'}</span>
      </button>
    </div>
    {tts.error && !revealed && <p className="text-center text-xs text-mist-400">Ovoz chiqmadi — tugmani yana bir bor bosing.</p>}
    {revealed && <p className="drill-listen-text animate-rise">{drill.audio_text}</p>}
  </div>
}
