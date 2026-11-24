import { useCallback, useEffect, useRef, useState } from 'react'

export type RecorderStatus = 'idle' | 'requesting' | 'recording' | 'recorded' | 'denied' | 'no-mic' | 'unsupported' | 'error'

// Opus/WebM on Chrome and the Android WebView, MP4/AAC on iOS Safari; the server accepts all of them.
const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/aac']

export function pickMimeType(isSupported: (type: string) => boolean): string {
  return TYPES.find(type => { try { return isSupported(type) } catch { return false } }) ?? ''
}

export interface Recording { blob: Blob; url: string; seconds: number }

/**
 * Microphone recording with a hard time limit and a live input level (0..1) for the meter.
 * Every stream track is stopped when recording ends, so the OS microphone indicator turns off.
 */
export function useRecorder(maxSeconds: number) {
  const [status, setStatus] = useState<RecorderStatus>(() =>
    typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function' ? 'idle' : 'unsupported')
  const [seconds, setSeconds] = useState(0)
  const [level, setLevel] = useState(0)
  const [recording, setRecording] = useState<Recording | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const audio = useRef<AudioContext | null>(null)
  const frame = useRef<number | null>(null)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const startedAt = useRef(0)

  const cleanup = useCallback(() => {
    if (timer.current) clearInterval(timer.current)
    timer.current = null
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = null
    stream.current?.getTracks().forEach(track => track.stop())
    stream.current = null
    void audio.current?.close().catch(() => undefined)
    audio.current = null
    setLevel(0)
  }, [])

  const stop = useCallback(() => {
    if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop()
  }, [])

  const discard = useCallback(() => {
    setRecording(old => { if (old) URL.revokeObjectURL(old.url); return null })
    setSeconds(0)
    setStatus(old => old === 'recorded' ? 'idle' : old)
  }, [])

  const start = useCallback(async () => {
    if (status === 'unsupported' || status === 'recording' || status === 'requesting') return
    discard()
    setStatus('requesting')
    let media: MediaStream
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    } catch (caught) {
      const name = caught instanceof DOMException ? caught.name : ''
      setStatus(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'no-mic' : 'error')
      return
    }
    stream.current = media
    const mimeType = pickMimeType(type => MediaRecorder.isTypeSupported(type))
    let rec: MediaRecorder
    try {
      rec = new MediaRecorder(media, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 48_000 })
    } catch {
      cleanup()
      setStatus('unsupported')
      return
    }
    const chunks: Blob[] = []
    rec.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
    rec.onstop = () => {
      const elapsed = Math.min(maxSeconds, (Date.now() - startedAt.current) / 1000)
      cleanup()
      const blob = new Blob(chunks, { type: (rec.mimeType || mimeType || 'audio/webm').split(';')[0] })
      setRecording({ blob, url: URL.createObjectURL(blob), seconds: Math.round(elapsed) })
      setStatus('recorded')
    }
    recorder.current = rec

    // Input level for the bouncing meter (optional: some WebViews have no AudioContext).
    try {
      const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (Context) {
        const context = new Context()
        audio.current = context
        const analyser = context.createAnalyser()
        analyser.fftSize = 512
        context.createMediaStreamSource(media).connect(analyser)
        const data = new Uint8Array(analyser.fftSize)
        const tick = () => {
          analyser.getByteTimeDomainData(data)
          let peak = 0
          for (const value of data) peak = Math.max(peak, Math.abs(value - 128))
          setLevel(Math.min(1, peak / 64))
          frame.current = requestAnimationFrame(tick)
        }
        tick()
      }
    } catch { /* the meter is decoration */ }

    startedAt.current = Date.now()
    setSeconds(0)
    rec.start(1000)
    setStatus('recording')
    timer.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt.current) / 1000)
      setSeconds(elapsed)
      if (elapsed >= maxSeconds) stop()
    }, 250)
  }, [cleanup, discard, maxSeconds, status, stop])

  // Leaving the page mid-recording releases the microphone.
  useEffect(() => () => {
    if (recorder.current && recorder.current.state !== 'inactive') {
      recorder.current.onstop = null
      recorder.current.stop()
    }
    cleanup()
  }, [cleanup])
  useEffect(() => () => { if (recording) URL.revokeObjectURL(recording.url) }, [recording])

  return { status, seconds, level, recording, start, stop, discard }
}
