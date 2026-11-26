import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type GrammarDrill } from '../../api/client.ts'

type ListenDrill = Extract<GrammarDrill, { kind: 'listen' }>
type Speed = 'normal' | 'slow'

/**
 * Selfi reads the sentence (normal and slow). The server speaks it with the shared TTS, so the text —
 * the answer — never reaches the browser; it appears only with the verdict (`heard`).
 */
export function ListenPlayer({ drill, topicId, attemptId, heard }: {
  drill: ListenDrill; topicId: string; attemptId: string; heard: string | undefined
}) {
  const urls = useRef(new Map<Speed, string>())
  const audio = useRef<HTMLAudioElement | null>(null)
  const played = useRef<number | null>(null)
  const [loading, setLoading] = useState<Speed | null>(null)
  const [playing, setPlaying] = useState<Speed | null>(null)
  const [failed, setFailed] = useState(false)

  const stop = useCallback(() => {
    audio.current?.pause()
    audio.current = null
    setPlaying(null)
  }, [])

  const play = useCallback(async (speed: Speed) => {
    if (playing === speed) { stop(); return }
    stop()
    setFailed(false)
    try {
      let url = urls.current.get(speed)
      if (!url) {
        setLoading(speed)
        url = URL.createObjectURL(await api.grammar.drillAudio(topicId, attemptId, drill.id, speed === 'slow'))
        urls.current.set(speed, url)
      }
      const player = new Audio(url)
      audio.current = player
      player.onended = () => { if (audio.current === player) setPlaying(null) }
      setPlaying(speed)
      await player.play()
    } catch {
      setPlaying(null)
      setFailed(true)
    } finally {
      setLoading(null)
    }
  }, [attemptId, drill.id, playing, stop, topicId])

  // Play once when the drill opens (the tap on «Davom etish» counts as the user gesture).
  useEffect(() => {
    if (played.current === drill.id) return
    played.current = drill.id
    void play('normal')
  }, [drill.id, play])

  useEffect(() => {
    const cached = urls.current
    return () => {
      audio.current?.pause()
      for (const url of cached.values()) URL.revokeObjectURL(url)
      cached.clear()
    }
  }, [])

  const icon = (speed: Speed, idle: string) => loading === speed ? '⏳' : playing === speed ? '⏹️' : idle
  return <div className="space-y-3">
    <div className="drill-listen">
      <button type="button" className="drill-listen-btn" aria-label="Gapni tinglash" onClick={() => void play('normal')}>
        <span aria-hidden="true">{icon('normal', '🔊')}</span>
      </button>
      <button type="button" className="drill-listen-btn is-slow" aria-label="Sekinroq tinglash" onClick={() => void play('slow')}>
        <span aria-hidden="true">{icon('slow', '🐢')}</span>
      </button>
    </div>
    {failed && !heard && <p className="text-center text-xs text-mist-400">Ovoz chiqmadi — tugmani yana bir bor bosing.</p>}
    {heard && <p className="drill-listen-text animate-rise">{heard}</p>}
  </div>
}
