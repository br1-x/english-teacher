import { useState, type ReactNode } from 'react'
import { toast } from '../../components/feedback.tsx'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { shareCard, type ShareCardInput } from './share-card.ts'

export function ShareButton({ card, message, className = '', children }: {
  card: ShareCardInput; message: string; className?: string; children?: ReactNode
}) {
  const [busy, setBusy] = useState(false)
  const haptics = useHaptics()
  async function share() {
    if (busy) return
    setBusy(true); haptics.tap()
    try {
      const result = await shareCard(card, message)
      if (result === 'downloaded') toast('Rasm yuklab olindi — do‘stlaringizga yuboring', 'success', '🖼️')
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : 'Ulashib bo‘lmadi', 'error')
    } finally { setBusy(false) }
  }
  return <button type="button" onClick={() => void share()} disabled={busy} aria-label="Ulashish"
    className={`inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition disabled:opacity-60 ${className}`}>
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14" />
    </svg>
    {children ?? 'Ulashish'}
  </button>
}
