import { useState } from 'react'
import type { Difficulty } from '../../api/client.ts'
import { Button, Field, FIELD_CLASS, Panel, Segmented } from '../../components/ui.tsx'
import { OnboardingLayout } from './OnboardingLayout.tsx'

export interface Profile {
  name: string; targetBand: number; dailyMinutes: number; examDate: string
  goalType: 'ielts' | 'english'; goalDays: number; targetLevel: Difficulty
}
const TARGETS = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9]
const MINUTES = [15, 30, 45, 60, 90, 120, 180, 240]
export function ProfileStep({ onSubmit, initial, loading = false, submitLabel = 'Davom etish — darajani tanlash', title = 'O‘quvchi profilini yarating' }: {
  onSubmit: (profile: Profile) => void; initial?: Profile | null; loading?: boolean; submitLabel?: string; title?: string
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [targetBand, setTargetBand] = useState(initial?.targetBand ?? 7)
  const [dailyMinutes, setDailyMinutes] = useState(initial?.dailyMinutes ?? 60)
  const [goalType, setGoalType] = useState<'ielts' | 'english'>(initial?.goalType ?? 'ielts')
  const [goalDays, setGoalDays] = useState(String(initial?.goalDays || 30))
  const [targetLevel, setTargetLevel] = useState<Difficulty>(initial?.targetLevel ?? 'B2')
  const days = Number(goalDays)
  const valid = Boolean(name.trim()) && Number.isInteger(days) && days >= 1 && days <= 730
  return <OnboardingLayout current="profile" title={title} subtitle="Maqsad, muddat va kunlik vaqtingizni belgilang. Darajangizga mos Grammar va Vocabulary rejasi tuziladi.">
    <form className="mx-auto max-w-xl space-y-5" onSubmit={event => { event.preventDefault(); if (valid) onSubmit({ name: name.trim(), targetBand, dailyMinutes, examDate: '', goalType, goalDays: days, targetLevel }) }}>
      <Panel className="space-y-6 p-6">
        <Field label="Ismingiz"><input autoFocus autoComplete="given-name" required maxLength={64} value={name} onChange={e => setName(e.target.value)} placeholder="Ismingizni kiriting" className={FIELD_CLASS} /></Field>
        <div className="space-y-2"><p className="text-sm font-medium text-mist-300">Nima maqsadda o‘rganasiz?</p><Segmented value={goalType} onChange={setGoalType} options={[{ value: 'ielts', label: 'IELTS olish' }, { value: 'english', label: 'Ingliz tilini o‘rganish' }]} /></div>
        {goalType === 'ielts' ? <Field label="Maqsad IELTS balli (Goal score)"><select value={targetBand} onChange={e => setTargetBand(Number(e.target.value))} className={FIELD_CLASS}>{TARGETS.map(value => <option key={value} value={value}>{value.toFixed(1)}</option>)}</select></Field> : <Field label="Qaysi darajaga yetmoqchisiz?"><select value={targetLevel} onChange={e => setTargetLevel(e.target.value as Difficulty)} className={FIELD_CLASS}>{(['A1', 'A2', 'B1', 'B2', 'C1'] as const).map(value => <option key={value}>{value}</option>)}</select></Field>}
        <Field label={goalType === 'ielts' ? 'IELTS olish uchun necha kuningiz bor?' : 'Ingliz tilini necha kunda o‘rganmoqchisiz?'} hint="Masalan, 20 yoki 30 kun. Reja shu muddatga taqsimlanadi."><div className="flex items-center gap-3"><input aria-label="Maqsad muddati (kun)" type="number" min={1} max={730} step={1} required value={goalDays} onChange={e => setGoalDays(e.target.value)} className={FIELD_CLASS} /><span className="text-sm text-mist-500">kun</span></div></Field>
        <div className="flex flex-wrap gap-2">{[20, 30, 60, 90].map(value => <button type="button" key={value} aria-pressed={days === value} onClick={() => setGoalDays(String(value))} className={`rounded-lg border px-4 py-2 text-sm ${days === value ? 'border-brand-400 bg-brand-500/10 text-brand-200' : 'border-line/15 text-mist-500'}`}>{value} kun</button>)}</div>
        <Field label="Kuniga qancha vaqt shug‘ullana olasiz?"><select value={dailyMinutes} onChange={e => setDailyMinutes(Number(e.target.value))} className={FIELD_CLASS}>{MINUTES.map(value => <option key={value} value={value}>{value} daqiqa</option>)}</select></Field>
        <div className="rounded-xl bg-brand-500/8 p-4 text-sm leading-relaxed text-mist-400">{valid ? `${days} kun × ${dailyMinutes} daqiqa. Har kunga Grammar mavzulari, kamida 20 ta so‘z va darajaga mos mashqlar ajratiladi.` : 'Maqsad muddati 1 dan 730 kungacha bo‘lishi kerak.'}</div>
      </Panel>
      <p className="text-xs text-mist-500">Profil va natijalar shu kompyuterdagi bazada saqlanadi.</p>
      <Button type="submit" loading={loading} disabled={!valid}>{submitLabel}</Button>
    </form>
  </OnboardingLayout>
}
