import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api, type ProgressSummary } from '../../api/client.ts'
import { notifyProgress, toast } from '../../components/feedback.tsx'
import { Mascot, type MascotMood } from '../../components/mascot/Mascot.tsx'
import { countdownTitle, examIntensity, isoDay, type ExamPhase } from './exam-intensity.ts'

const MOOD: Record<ExamPhase, MascotMood> = {
  none: 'timer', passed: 'proud', today: 'cheer', final: 'streak', sprint: 'run', intensive: 'write', steady: 'read', foundation: 'happy',
}
const TONE: Partial<Record<ExamPhase, string>> = { final: '#ff4b4b', sprint: '#ff9600', intensive: '#ffc800', today: '#ff4b4b' }

function Ring({ value, color, children }: { value: number; color: string; children: ReactNode }) {
  const r = 44
  const length = 2 * Math.PI * r
  return <div className="relative grid size-28 shrink-0 place-items-center">
    <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
      <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeOpacity=".1" strokeWidth="9" className="text-mist-50" />
      <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"
        strokeDasharray={length} strokeDashoffset={length * (1 - Math.min(1, Math.max(0.03, value)))} className="transition-[stroke-dashoffset] duration-700" />
    </svg>
    <div className="text-center">{children}</div>
  </div>
}

/** "Imtihonimga X kun qoldi": countdown, today's intensity and the exam date picker (the plan is rebuilt on save). */
export function ExamCountdown({ summary, dailyMinutes, onChanged }: { summary: ProgressSummary; dailyMinutes: number; onChanged: () => void }) {
  const intensity = examIntensity(summary.days_until_exam, dailyMinutes)
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(summary.exam_date ?? '')
  const [busy, setBusy] = useState(false)
  const today = new Date()
  const max = new Date(today.getFullYear() + 2, today.getMonth(), today.getDate() - 1)
  const color = TONE[intensity.phase] ?? '#58cc02'
  const total = Math.max(summary.plan_total_days || 0, intensity.daysLeft ?? 0, 1)
  const elapsed = intensity.daysLeft === null ? 0 : 1 - intensity.daysLeft / total

  async function save() {
    if (!value || busy) return
    setBusy(true)
    try {
      await api.onboarding.updateExamDate(value)
      toast('Imtihon sanasi saqlandi — reja qolgan kunlarga moslashdi', 'success', '📅')
      setEditing(false)
      notifyProgress()
      onChanged()
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : 'Saqlab boʼlmadi', 'error')
    } finally { setBusy(false) }
  }

  const picker = <div className="mt-4 space-y-2 rounded-2xl border border-line/10 bg-ink-950/30 p-3">
    <label className="block text-xs font-bold text-mist-400" htmlFor="exam-date">Imtihon kuni</label>
    <div className="flex flex-wrap gap-2">
      <input id="exam-date" type="date" value={value} min={isoDay(today)} max={isoDay(max)} onChange={event => setValue(event.target.value)}
        className="min-w-0 flex-1 rounded-xl border-2 border-line/15 bg-ink-900 px-3 py-2.5 text-sm font-bold text-mist-50" />
      <button type="button" className="play-btn !min-h-0 px-5 py-2.5" disabled={!value || busy} onClick={() => void save()}>{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button>
    </div>
    <p className="text-[11px] leading-relaxed text-mist-500">Reja qolgan kunlarga qayta tuziladi: kunlik mavzular va soʼzlar soni muddatga mos boʼladi.</p>
  </div>

  if (intensity.phase === 'none' || intensity.phase === 'passed') {
    return <section className="play-card p-5" aria-label="Imtihon sanasi">
      <div className="flex items-center gap-4">
        <Mascot mood={MOOD[intensity.phase]} size={72} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-lg font-black text-mist-50">{countdownTitle(summary.days_until_exam)}</p>
          <p className="mt-1 text-sm font-semibold text-mist-400">{intensity.hint}</p>
        </div>
      </div>
      {editing ? picker : <button type="button" className="play-btn mt-4 w-full" onClick={() => setEditing(true)}>📅 Sanani belgilash</button>}
    </section>
  }

  return <section className="play-card overflow-hidden p-5" aria-label="Imtihongacha qolgan vaqt" style={{ ['--tile' as string]: color }}>
    <div className="flex items-center gap-4">
      <Ring value={elapsed} color={color}>
        {intensity.phase === 'today'
          ? <span className="text-3xl" aria-hidden="true">🎯</span>
          : <><p className="text-4xl font-black leading-none tabular-nums text-mist-50">{intensity.daysLeft}</p><p className="mt-1 text-[10px] font-black uppercase tracking-wide text-mist-500">kun</p></>}
      </Ring>
      <div className="min-w-0 flex-1">
        <span className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-black text-ink-950" style={{ background: color }}>{intensity.label}</span>
        <p className="mt-1.5 text-lg font-black leading-tight text-mist-50">{countdownTitle(summary.days_until_exam)}</p>
        <p className="mt-0.5 text-xs font-bold text-mist-500">📅 {summary.exam_date}</p>
      </div>
      <Mascot mood={MOOD[intensity.phase]} size={64} className="hidden shrink-0 sm:block" />
    </div>
    <div className="mt-4 rounded-2xl bg-mist-50/5 p-3.5">
      <p className="text-sm font-semibold leading-relaxed text-mist-200">{intensity.hint}</p>
      {intensity.minutes > 0 && <p className="mt-2 text-xs font-bold text-mist-400">
        ⏱️ Bugungi tavsiya: <span className="text-mist-50">{intensity.minutes} daqiqa</span>
        {intensity.minutes > dailyMinutes && <span className="text-mist-500"> (maqsadingiz {dailyMinutes} daqiqa)</span>}
      </p>}
      {intensity.focus.length > 0 && <div className="mt-3 flex flex-wrap gap-2">
        {intensity.focus.map(item => <Link key={item.path} to={item.path} className="rounded-xl border-2 border-line/15 px-3 py-1.5 text-xs font-black text-mist-100 transition hover:border-brand-400 hover:text-brand-300">{item.label} →</Link>)}
      </div>}
    </div>
    {editing ? picker : <button type="button" className="mt-3 text-xs font-bold text-mist-500 underline hover:text-mist-300" onClick={() => setEditing(true)}>Sanani oʼzgartirish</button>}
  </section>
}
