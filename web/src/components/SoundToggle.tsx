import { useEffect, useState } from 'react'
import { isSoundEnabled, onSoundSettingChange, playSound, setSoundEnabled } from '../native.ts'

/** Global sound-effects switch; the choice persists on this device. */
export function SoundToggle() {
  const [enabled, setEnabled] = useState(isSoundEnabled)
  useEffect(() => onSoundSettingChange(setEnabled), [])
  function toggle() {
    const next = !enabled
    setSoundEnabled(next)
    if (next) playSound('correct')
  }
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={toggle}
      className="flex w-full items-center gap-3 rounded-2xl border border-line/10 bg-ink-900 px-5 py-4 text-left text-sm font-medium text-mist-100 transition hover:bg-ink-800"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 shrink-0 text-mist-500" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 5 6 9H2v6h4l5 4V5z" />
        {enabled ? <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /> : <path d="m22 9-6 6M16 9l6 6" />}
      </svg>
      <span className="flex-1">Ovoz effektlari</span>
      <span className={`relative h-6 w-11 rounded-full transition-colors ${enabled ? 'bg-brand-500' : 'bg-ink-700'}`}>
        <span className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  )
}
