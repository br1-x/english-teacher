import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type Difficulty } from '../../api/client.ts'
import { Button, ErrorBox, Loading, Panel, SectionTitle } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { OnboardingFlow } from '../onboarding/OnboardingFlow.tsx'

export function ProfilePage() {
  const profile = useAsync(() => api.onboarding.status(), [])
  const [testing, setTesting] = useState(false)
  if (profile.state.kind === 'loading') return <Loading label="Profil yuklanmoqda…" />
  if (profile.state.kind === 'error') return <ErrorBox message={profile.state.message} onRetry={profile.reload} />
  const data = profile.state.data
  if (testing) return <OnboardingFlow initialProfile={{ name: data.name, targetBand: data.target_band,
    dailyMinutes: data.daily_study_minutes, examDate: data.exam_date || '' }} initialLevel={data.level as Difficulty}
    onComplete={() => { setTesting(false); profile.reload() }} />
  return <Panel className="space-y-6 p-6"><SectionTitle title="O‘quvchi profili" subtitle="Bu o‘rnatishdagi profil va natijalar kompyuteringizda saqlanadi." /><dl className="grid gap-5 sm:grid-cols-2">{[
    ['Ism', data.name], ['Maqsad IELTS balli', data.target_band.toFixed(1)],
    ['Kunlik vaqt', `${data.daily_study_minutes} daqiqa`], ['Taxminiy daraja', data.level],
    ['Imtihon sanasi', data.exam_date || 'Belgilanmagan'],
  ].map(([label, value]) => <div key={label}><dt className="text-xs text-mist-500">{label}</dt><dd className="mt-2 text-lg font-semibold text-mist-100">{value}</dd></div>)}</dl><p className="text-sm text-mist-500">Profil va maqsadni yangilab, qayta diagnostika topshirishingiz mumkin. Yakunlaganingizda o‘quv reja yangi natijaga moslanadi; so‘zlar va grammatika tarixi saqlanadi.</p><div className="flex flex-wrap gap-3"><Button onClick={() => setTesting(true)}>Profilni yangilash va qayta diagnostika</Button><Link to="/grammar" className="px-3 py-2 text-sm text-brand-200">Grammatika kursiga o‘tish</Link></div></Panel>
}
