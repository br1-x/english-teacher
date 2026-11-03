/**
 * Listening audio pleeri.
 *
 * Nega alohida komponent? Brauzerning `<audio>` elementi "React'dan
 * tashqarida" yashaydi: vaqt, davomiylik va ijro holati uning ichida
 * o'zgaradi. Ularni React holatiga ko'chirish — bu yerning butun ishi.
 *
 * Ijro tezligi (0.75x) ataylab bor: B1 darajasidagi o'quvchi uchun
 * tabiiy tezlik juda tez bo'ladi va u birinchi urinishda tushunmay
 * qo'yadi. Tezlikni pasaytirib, keyin 1.0 ga qaytish — odatiy mashq
 * usuli.
 *
 * Tinglash soni sanaladi, chunki haqiqiy imtihonda audio BIR MARTA
 * qo'yiladi. Ilova taqiqlamaydi (bu mashq, imtihon emas), lekin
 * o'quvchi o'zi necha marta eshitganini ko'rib turadi.
 */

import { useEffect, useRef, useState } from 'react'

import { IconPause, IconPlay, IconRefresh } from '../../components/icons.tsx'
import { Button, Panel } from '../../components/ui.tsx'
import { cn } from '../../lib/cn.ts'

const RATES = [0.75, 1, 1.25]

/** `83.4` -> `1:23`. Soat kerak emas — audio bir necha daqiqadan oshmaydi. */
function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const whole = Math.floor(seconds)
  const minutes = Math.floor(whole / 60)
  const rest = whole % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

export function AudioPlayer({ src, title }: { src: string; title?: string }) {
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [rate, setRate] = useState(1)
  const [listens, setListens] = useState(0)
  const [error, setError] = useState<string | null>(null)

  // Tezlik elementga DARHOL qo'llanadi — `playbackRate` React prop'i emas.
  useEffect(() => {
    const audio = audioRef.current
    if (audio !== null) audio.playbackRate = rate
  }, [rate])

  // Manba o'zgarsa (yangi mashq) — hammasi nolga qaytadi.
  useEffect(() => {
    setTime(0)
    setDuration(0)
    setPlaying(false)
    setListens(0)
    setError(null)
  }, [src])

  function toggle() {
    const audio = audioRef.current
    if (audio === null) return

    if (audio.paused) {
      // Boshidan boshlanayotgan bo'lsa — bu yangi tinglash.
      if (audio.currentTime < 0.5) setListens((count) => count + 1)
      void audio.play().catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : String(caught))
      })
    } else {
      audio.pause()
    }
  }

  function replay() {
    const audio = audioRef.current
    if (audio === null) return
    audio.currentTime = 0
    setListens((count) => count + 1)
    void audio.play().catch((caught: unknown) => {
      setError(caught instanceof Error ? caught.message : String(caught))
    })
  }

  const progress = duration > 0 ? (time / duration) * 100 : 0

  return (
    <Panel className="overflow-hidden">
      <audio
        ref={audioRef}
        src={src}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setError('Audioni yuklab bo\'lmadi. Mashqni qayta tuzing.')}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
      />

      {/* --- Sarlavha qatori --- */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line/10 bg-accent-500/10 px-4 py-3">
        <span className="text-base">🎧</span>
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-mist-50">
          {title ?? 'Listening audio'}
        </h3>
        {listens > 0 && (
          <span className="text-xs text-mist-500">{listens} marta tinglandi</span>
        )}
      </div>

      <div className="space-y-4 p-4">
        {/* --- Boshqaruv --- */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? "To'xtatish" : 'Ijro etish'}
            className={cn(
              'grid size-12 shrink-0 place-items-center rounded-full transition',
              playing
                ? 'bg-accent-500 text-ink-950 hover:bg-accent-400'
                : 'bg-brand-600 text-white hover:bg-brand-500',
            )}
          >
            {playing ? (
              <IconPause className="size-5" />
            ) : (
              <IconPlay className="size-5 translate-x-px" />
            )}
          </button>

          <div className="min-w-0 flex-1 space-y-1.5">
            {/* Vaqt chizig'i — bosib, kerakli joyga o'tish mumkin. */}
            <div className="relative">
              <input
                type="range"
                min={0}
                max={duration > 0 ? duration : 0}
                step={0.1}
                value={time}
                disabled={duration === 0}
                aria-label="Audio vaqti"
                onChange={(event) => {
                  const audio = audioRef.current
                  const next = Number(event.target.value)
                  setTime(next)
                  if (audio !== null) audio.currentTime = next
                }}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full
                  bg-mist-50/10 accent-accent-400 disabled:cursor-not-allowed"
              />
              {/* O'tgan qism — brauzerlar orasida bir xil ko'rinish uchun. */}
              <div
                className="pointer-events-none absolute top-0 left-0 h-1.5 rounded-full bg-accent-400/70"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex justify-between text-xs tabular-nums text-mist-500">
              <span>{formatTime(time)}</span>
              <span>{duration > 0 ? formatTime(duration) : '--:--'}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={replay}
            title="Boshidan"
            aria-label="Boshidan ijro etish"
            className="grid size-9 shrink-0 place-items-center rounded-xl text-mist-500
              transition hover:bg-mist-50/5 hover:text-accent-300"
          >
            <IconRefresh className="size-4" />
          </button>
        </div>

        {/* --- Tezlik --- */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-mist-500">Tezlik</span>
          {RATES.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRate(value)}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs tabular-nums transition',
                rate === value
                  ? 'bg-accent-500/20 text-accent-300'
                  : 'text-mist-500 hover:bg-mist-50/5 hover:text-mist-200',
              )}
            >
              {value}x
            </button>
          ))}
          {rate !== 1 && (
            <Button variant="ghost" onClick={() => setRate(1)}>
              1.0 ga qaytish
            </Button>
          )}
        </div>

        {error !== null && (
          <p className="rounded-xl bg-danger-500/10 px-3 py-2 text-sm text-danger-400">
            {error}
          </p>
        )}
      </div>
    </Panel>
  )
}
