import { useState } from 'react'
import { Button, Field, FIELD_CLASS, Panel } from '../../components/ui.tsx'
import { OnboardingLayout } from './OnboardingLayout.tsx'

export interface Profile { name: string; targetBand: number; dailyMinutes: number; examDate: string }
const TARGETS = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9]
const MINUTES = [15, 30, 45, 60, 90, 120, 180, 240]

export function ProfileStep({ onSubmit, initial }: { onSubmit: (profile: Profile) => void; initial?: Profile | null }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [targetBand, setTargetBand] = useState(initial?.targetBand ?? 7)
  const [dailyMinutes, setDailyMinutes] = useState(initial?.dailyMinutes ?? 60)
  const [examDate, setExamDate] = useState(initial?.examDate ?? '')
  const today = new Date()
  const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const valid = Boolean(name.trim()) && (!examDate || examDate >= localDate)
  return <OnboardingLayout current="profile" title="O‘quvchi profilini yarating" subtitle="Ismingiz, maqsadingiz va kunlik vaqtingiz asosida shaxsiy o‘quv yo‘li tuziladi.">
    <form className="mx-auto max-w-xl space-y-5" onSubmit={event => { event.preventDefault(); if (valid) onSubmit({ name: name.trim(), targetBand, dailyMinutes, examDate }) }}>
      <Panel className="space-y-5 p-6">
        <Field label="Ismingiz"><input autoFocus autoComplete="given-name" required maxLength={64} value={name} onChange={e => setName(e.target.value)} placeholder="Ismingizni kiriting" className={FIELD_CLASS} /></Field>
        <Field label="Maqsad IELTS balli (Goal score)"><select value={targetBand} onChange={e => setTargetBand(Number(e.target.value))} className={FIELD_CLASS}>{TARGETS.map(value => <option key={value} value={value}>{value.toFixed(1)}</option>)}</select></Field>
        <Field label="Kuniga qancha vaqt shug‘ullana olasiz?"><select value={dailyMinutes} onChange={e => setDailyMinutes(Number(e.target.value))} className={FIELD_CLASS}>{MINUTES.map(value => <option key={value} value={value}>{value} daqiqa</option>)}</select></Field>
        <Field label="Imtihon sanasi (ixtiyoriy)" hint="Hali sana tanlamagan bo‘lsangiz, bo‘sh qoldiring."><input type="date" min={localDate} value={examDate} onChange={e => setExamDate(e.target.value)} className={FIELD_CLASS} /></Field>
      </Panel>
      <p className="text-xs text-mist-500">Profil va natijalar shu kompyuterdagi bazada saqlanadi.</p>
      <Button type="submit" disabled={!valid}>Davom etish — darajani tanlash</Button>
    </form>
  </OnboardingLayout>
}
