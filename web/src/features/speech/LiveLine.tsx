import type { LiveStatus } from './useLiveTranscript.ts'

/** Live words while the learner speaks, plus loading and fallback notes. Renders nothing when idle. */
export function LiveLine({ active, status, progress, partial }: {
  active: boolean; status: LiveStatus; progress: number | null; partial: string
}) {
  if (!active) return null
  if (status === 'loading') {
    return <p role="status" className="text-xs font-bold text-mist-400">
      Jonli eshitish moduli yuklanmoqda{progress !== null ? ` · ${Math.round(progress * 100)}%` : '…'}
    </p>
  }
  if (status === 'unavailable' || status === 'error') {
    return <p className="text-xs font-semibold text-mist-500">Jonli matn bu qurilmada mavjud emas. Ovoz baribir tekshiriladi.</p>
  }
  if (status === 'listening' && partial) {
    return <p aria-live="polite" className="text-base font-black leading-relaxed text-mist-50">{partial}</p>
  }
  return null
}
