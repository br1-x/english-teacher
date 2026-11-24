import { useEffect, useState } from 'react'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { READER_SCALES, onReaderSettingsChange, readerScale, setReaderScale, setThemeMode, themeMode } from './reader-settings.ts'
import { NIGHT_END_HOUR, NIGHT_START_HOUR, type ThemeMode } from './theme-schedule.ts'

const MODES: { mode: ThemeMode; label: string; icon: string }[] = [
  { mode: 'system', label: 'Telefon kabi', icon: '📲' },
  { mode: 'light', label: 'Yorugʼ', icon: '☀️' },
  { mode: 'dark', label: 'Qorongʼi', icon: '⭐' },
  { mode: 'night', label: 'Kechasi qorongʼi', icon: '⏱️' },
]

/** Profile → "Oʼqish va mavzu": theme schedule and the font size of passages and guides. */
export function ReaderSettingsCard() {
  const haptics = useHaptics()
  const [mode, setMode] = useState(themeMode)
  const [scale, setScale] = useState(readerScale)
  useEffect(() => onReaderSettingsChange(() => { setMode(themeMode()); setScale(readerScale()) }), [])
  const index = READER_SCALES.indexOf(scale as typeof READER_SCALES[number])

  return <section className="space-y-4 rounded-2xl border border-line/10 bg-ink-900 p-5" aria-label="Oʼqish va mavzu">
    <div>
      <p className="text-sm font-semibold text-mist-100">Mavzu</p>
      <p className="mt-0.5 text-xs text-mist-500">
        {mode === 'night' ? `Har kuni ${NIGHT_START_HOUR}:00 dan ${String(NIGHT_END_HOUR).padStart(2, '0')}:00 gacha qorongʼi` : mode === 'system' ? 'Telefon sozlamasiga ergashadi' : 'Doimo shu rangda'}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Mavzu">
        {MODES.map(option => <button key={option.mode} type="button" role="radio" aria-checked={mode === option.mode}
          onClick={() => { haptics.tap(); setThemeMode(option.mode) }}
          className={`flex items-center gap-2 rounded-xl border-2 px-3 py-2.5 text-left text-xs font-bold transition ${mode === option.mode ? 'border-brand-400 bg-brand-500/12 text-brand-200' : 'border-line/12 text-mist-300 hover:border-line/25'}`}>
          <span aria-hidden="true" className="text-base">{option.icon}</span>{option.label}
        </button>)}
      </div>
    </div>
    <div className="border-t border-line/10 pt-4">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="reader-scale" className="text-sm font-semibold text-mist-100">Matn oʼlchami</label>
        <span className="text-xs font-bold tabular-nums text-mist-400">{Math.round(scale * 100)}%</span>
      </div>
      <p className="mt-0.5 text-xs text-mist-500">Reading matnlari, testlar va qoʼllanmalar uchun</p>
      <div className="mt-3 flex items-center gap-3">
        <span aria-hidden="true" className="text-xs font-black text-mist-500">A</span>
        <input id="reader-scale" type="range" min={0} max={READER_SCALES.length - 1} step={1} value={index < 0 ? 1 : index}
          aria-valuetext={`${Math.round(scale * 100)}%`}
          onChange={event => setReaderScale(READER_SCALES[Number(event.target.value)] ?? 1)}
          className="h-2 min-w-0 flex-1 cursor-pointer accent-[var(--color-brand-500)]" />
        <span aria-hidden="true" className="text-lg font-black text-mist-500">A</span>
      </div>
      <p className="reading-text mt-3 rounded-xl bg-ink-950/40 p-3 text-mist-200">The early bird catches the worm, but the second mouse gets the cheese.</p>
    </div>
  </section>
}
