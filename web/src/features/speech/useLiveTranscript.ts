import { useCallback, useEffect, useRef, useState } from 'react'
import { createRealtimeRecognizer, loadSpeechModel, type RealtimeRecognizer } from './realtime.ts'

export type LiveStatus = 'idle' | 'loading' | 'listening' | 'unavailable' | 'error'

/**
 * Live transcript for a practice recording. It runs next to the recorder and only drives on-screen
 * feedback; the server still grades the recording. Every failure ends in 'unavailable' or 'error'
 * and the recording path keeps working without it.
 */
export function useLiveTranscript() {
  const [status, setStatus] = useState<LiveStatus>('idle')
  const [progress, setProgress] = useState<number | null>(null)
  const [partial, setPartial] = useState('')
  const recognizerPromise = useRef<Promise<RealtimeRecognizer | null> | null>(null)
  const active = useRef<RealtimeRecognizer | null>(null)
  // Each start and stop bumps this; late callbacks from an earlier run are ignored.
  const run = useRef(0)

  const start = useCallback(async () => {
    const current = ++run.current
    setPartial('')
    setProgress(null)
    setStatus('loading')
    recognizerPromise.current ??= createRealtimeRecognizer().catch(() => null)
    const recognizer = await recognizerPromise.current
    if (current !== run.current) return
    if (!recognizer) { setStatus('unavailable'); return }
    let committed = ''
    try {
      if (recognizer.kind === 'vosk-web') {
        await loadSpeechModel(fraction => { if (current === run.current) setProgress(fraction) })
        if (current !== run.current) return
      }
      await recognizer.start(result => {
        if (current !== run.current) return
        if (result.final) {
          committed = [committed, result.final].filter(Boolean).join(' ')
          setPartial(committed)
        } else {
          setPartial([committed, result.partial].filter(Boolean).join(' '))
        }
      })
      if (current !== run.current) {
        // A stop arrived while the microphone was opening: release it now.
        await recognizer.stop().catch(() => '')
        return
      }
      active.current = recognizer
      setStatus('listening')
    } catch {
      await recognizer.stop().catch(() => '')
      if (current === run.current) setStatus('error')
    }
  }, [])

  const stop = useCallback(async (): Promise<string> => {
    run.current++
    const recognizer = active.current
    active.current = null
    setStatus(old => (old === 'listening' || old === 'loading' ? 'idle' : old))
    if (!recognizer) return ''
    return recognizer.stop().catch(() => '')
  }, [])

  useEffect(() => () => { void stop() }, [stop])

  return { status, progress, partial, start, stop }
}
