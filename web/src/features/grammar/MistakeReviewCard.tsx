import { Link } from 'react-router-dom'
import { grammarExtrasApi } from '../../api/grammar-extras.ts'
import { Mascot } from '../../components/mascot/Mascot.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useProgressRefresh } from '../gamification/widgets.tsx'
import '../shared/play.css'

export const REVIEW_PATH = '/grammar/review'

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']

export function shortDate(iso: string) {
  const [, m, d] = iso.split('-').map(Number)
  return `${d}-${MONTHS[(m ?? 1) - 1]}`
}

/** «Xatolar ustida ishlash» entry: how many grammar mistakes are due today (spaced repetition). */
export function MistakeReviewCard({ compact = false }: { compact?: boolean }) {
  const overview = useAsync(() => grammarExtrasApi.reviewOverview(), [])
  useProgressRefresh(overview.reload)
  if (overview.state.kind !== 'ready') return null
  const data = overview.state.data
  // Nothing scheduled at all: the card would only be noise on a busy page.
  if (compact && data.due === 0 && data.scheduled === 0) return null
  const due = data.due
  return <section className="play-card flex items-center gap-4 p-5" style={{ ['--tile' as string]: '#ff4b4b' }} aria-label="Xatolar ustida ishlash">
    <Mascot mood={due ? 'teach' : 'sleep'} size={60} className="shrink-0" />
    <div className="min-w-0 flex-1">
      <p className="eyebrow text-danger-400">Xatolar ustida ishlash</p>
      <p className="mt-0.5 text-base font-black text-mist-50">
        {due ? `${due} ta xato takrorlashni kutmoqda` : 'Bugun takrorlanadigan xato yoʼq'}
      </p>
      <p className="mt-0.5 text-xs font-semibold text-mist-500">
        {due ? 'Oʼz xatolaringizdan tuzilgan qisqa dars · 1, 3, 7, 14, 30 kunlik oraliq'
          : data.next_due_on ? `Keyingi takrorlash: ${shortDate(data.next_due_on)} · ${data.scheduled} ta xato navbatda`
          : 'Darslardagi xatolar shu yerga tushadi va vaqti kelganda qaytadi.'}
      </p>
    </div>
    {due > 0 && <Link to={REVIEW_PATH} className="play-btn shrink-0">Boshlash</Link>}
  </section>
}
