import { useState } from 'react'
import { api } from '../../api/client.ts'
import { celebrate, toast } from '../../components/feedback.tsx'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { useAccount } from '../auth/AuthGate.tsx'
import type { BandCardInput } from './band-card.ts'

type Props = Omit<BandCardInput, 'name' | 'band' | 'target'> & {
  /** Leave out to use the learner's current estimated band and goal from the profile. */
  band?: number
  target?: number | null
  className?: string
}

/** "Natijani ulashish": draws the band card on demand (canvas code loads only when tapped). */
export function BandShareButton({ band, target, className = '', ...card }: Props) {
  const account = useAccount()
  const haptics = useHaptics()
  const [busy, setBusy] = useState(false)

  async function share() {
    if (busy) return
    setBusy(true); haptics.tap()
    try {
      let current = band
      let goal = target
      if (current === undefined || goal === undefined) {
        const status = await api.onboarding.status()
        current ??= status.estimated_band
        goal = goal === undefined ? status.target_band : goal
      }
      const { shareBandCard } = await import('./band-card.ts')
      const result = await shareBandCard({ ...card, name: account.name, band: current, target: goal ?? null })
      if (result === 'downloaded') toast('Rasm yuklab olindi — doʼstlaringizga yuboring', 'success', '🖼️')
      if (result !== 'cancelled') celebrate('complete')
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : 'Ulashib boʼlmadi', 'error')
    } finally { setBusy(false) }
  }

  return <button type="button" onClick={() => void share()} disabled={busy}
    className={`play-btn inline-flex items-center justify-center gap-2 ${className}`}
    style={busy ? undefined : { background: '#ffc800', color: '#3d2c00', boxShadow: '0 5px 0 #e5a400' }}>
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14" />
    </svg>
    {busy ? 'Rasm tayyorlanmoqda…' : 'Natijani ulashish'}
  </button>
}
