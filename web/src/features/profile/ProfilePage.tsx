import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type Difficulty } from '../../api/client.ts'
import { Button, ErrorBox, Loading, Panel, SectionTitle } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { ProfileStep, type Profile } from '../onboarding/ProfileStep.tsx'
import { OnboardingFlow } from '../onboarding/OnboardingFlow.tsx'
import { EmbeddedOnboarding } from '../onboarding/OnboardingLayout.tsx'

export function ProfilePage() {
  const profile = useAsync(() => api.onboarding.status(), [])
  const [testing, setTesting] = useState(false)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (profile.state.kind === 'loading') return <Loading label="Profil yuklanmoqda…" />
  if (profile.state.kind === 'error') return <ErrorBox message={profile.state.message} onRetry={profile.reload} />
  const data = profile.state.data
  const initial: Profile = { name: data.name, targetBand: data.target_band, dailyMinutes: data.daily_study_minutes,
    examDate: data.exam_date || '', goalType: data.goal_type || 'ielts', goalDays: data.goal_days || 30, targetLevel: data.target_level || 'B2' }
  async function save(next: Profile) {
    setSaving(true); setError(null)
    try {
      await api.onboarding.updateProfile({ name: next.name, target_band: next.targetBand,
        daily_study_minutes: next.dailyMinutes, goal_type: next.goalType, goal_days: next.goalDays, target_level: next.targetLevel })
      setEditing(false); profile.reload()
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setSaving(false) }
  }
  if (editing) return <div>{error && <ErrorBox message={error} />}<ProfileStep initial={initial} onSubmit={next => void save(next)} loading={saving} submitLabel="Maqsad va rejani saqlash" title="Maqsad va muddatni belgilang" /><Button variant="ghost" onClick={() => setEditing(false)} disabled={saving}>Profilga qaytish</Button></div>
  if (testing) return <EmbeddedOnboarding><OnboardingFlow initialProfile={initial} initialLevel={data.level as Difficulty}
    onComplete={() => { setTesting(false); profile.reload() }} /></EmbeddedOnboarding>
  return <Panel className="space-y-6 p-6"><SectionTitle title="O‘quvchi profili" subtitle="Bu o‘rnatishdagi profil va natijalar kompyuteringizda saqlanadi." /><dl className="grid gap-5 sm:grid-cols-2">{[
    ['Ism', data.name], [data.goal_type === 'english' ? 'Maqsad daraja' : 'Maqsad IELTS balli', data.goal_type === 'english' ? data.target_level : data.target_band.toFixed(1)],
    ['Kunlik vaqt', `${data.daily_study_minutes} daqiqa`], ['Taxminiy daraja', data.level],
    ['Maqsad muddati', data.goal_days ? `${data.goal_days} kun` : 'Belgilanmagan'], ['Maqsad sanasi', data.exam_date || 'Belgilanmagan'],
  ].map(([label, value]) => <div key={label}><dt className="text-xs text-mist-500">{label}</dt><dd className="mt-2 text-lg font-semibold text-mist-100">{value}</dd></div>)}</dl><p className="text-sm text-mist-500">Maqsad va muddatni o‘zgartirsangiz, reja hozirgi darajangizga mos qayta tuziladi. Darajangizni yangilash uchun qayta diagnostika topshiring.</p><div className="flex flex-wrap gap-3"><Button onClick={() => setEditing(true)}>Maqsad va muddatni o‘zgartirish</Button><Button variant="outline" onClick={() => setTesting(true)}>Profilni yangilash va qayta diagnostika</Button><Link to="/grammar" className="px-3 py-2 text-sm text-brand-200">Grammatika kursiga o‘tish</Link></div></Panel>
}
