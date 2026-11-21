import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { apiUrl } from '../../api/auth-fetch.ts'

export interface AudioPlayerHandle { seek: (start: number, end?: number) => void }
export function audioTime(seconds: number) {
  if (!Number.isFinite(seconds)) return '0:00'
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
export function AudioPlayer({ src, title, ref, onTimeChange }: {
  src: string; title?: string; ref?: Ref<AudioPlayerHandle>; onTimeChange?: (seconds: number) => void
}) {
  const audio = useRef<HTMLAudioElement>(null)
  const clipEnd = useRef<number | null>(null)
  const pendingSeek = useRef<{ start: number; end?: number; autoplay: boolean } | null>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [rate, setRate] = useState(1)
  const [error, setError] = useState<string | null>(null)
  function play() { void audio.current?.play().catch(() => setError('Audio ijro etilmadi. Qayta ijro etishni bosing.')) }
  function jump(start: number, end?: number, autoplay = true) {
    const element = audio.current
    if (!element) return
    if (element.readyState < 1) {
      pendingSeek.current = { start, end, autoplay }
      element.load()
      return
    }
    clipEnd.current = end ?? null
    const target = Math.max(0, Math.min(start, Number.isFinite(element.duration) && element.duration > 0 ? element.duration : start))
    element.currentTime = target
    setTime(target); onTimeChange?.(target)
    if (autoplay) play()
  }
  useImperativeHandle(ref, () => ({ seek: (start, end) => jump(start, end) }))
  useEffect(() => { if (audio.current) audio.current.playbackRate = rate }, [rate])
  useEffect(() => {
    const element = audio.current
    setTime(0); setDuration(0); setPlaying(false); setError(null); clipEnd.current = null; pendingSeek.current = null
    return () => element?.pause()
  }, [src])
  return <div className="listening-player">
    <audio ref={audio} src={apiUrl(src)} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => setError('Audio yuklanmadi. Ulanishni tekshirib qayta oching.')}
      onLoadedMetadata={e => {
        setDuration(e.currentTarget.duration)
        const pending = pendingSeek.current
        if (pending) { pendingSeek.current = null; jump(pending.start, pending.end, pending.autoplay) }
      }} onTimeUpdate={e => {
        const now = e.currentTarget.currentTime
        setTime(now); onTimeChange?.(now)
        if (clipEnd.current !== null && now >= clipEnd.current) { e.currentTarget.pause(); clipEnd.current = null }
      }} />
    <div className="listening-player-title"><span aria-hidden="true">◉</span><strong>{title || 'Listening audio'}</strong><span>{playing ? 'Ijro etilmoqda' : 'Tinglashga tayyor'}</span></div>
    <div className="listening-player-controls">
      <button type="button" className="listening-play" aria-label={playing ? 'Pauza' : 'Ijro etish'} onClick={() => { if (audio.current?.paused) play(); else audio.current?.pause() }}>{playing ? 'Ⅱ' : '▶'}</button>
      <button type="button" aria-label="10 soniya orqaga" title="10 soniya orqaga" onClick={() => jump(time - 10, undefined, playing)}>↶ <small>10</small></button>
      <button type="button" aria-label="10 soniya oldinga" title="10 soniya oldinga" onClick={() => jump(time + 10, undefined, playing)}>↷ <small>10</small></button>
      <span className="listening-time">{audioTime(time)}</span>
      <input type="range" min={0} max={Number.isFinite(duration) ? duration : 0} step={0.1} value={time} disabled={!duration} aria-label="Audio vaqti" onChange={e => jump(Number(e.target.value), undefined, playing)} />
      <span className="listening-time">{duration ? audioTime(duration) : '--:--'}</span>
      <button type="button" aria-label="Boshidan ijro etish" title="Boshidan" onClick={() => jump(0)}>↺</button>
      <select aria-label="Ijro tezligi" value={rate} onChange={e => setRate(Number(e.target.value))}>{[.75, 1, 1.25, 1.5].map(value => <option value={value} key={value}>{value}×</option>)}</select>
    </div>
    {error && <p role="alert" className="listening-audio-error">{error}</p>}
  </div>
}
