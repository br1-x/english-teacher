import { Link } from 'react-router-dom'
import type { MockReport as Report } from '../../api/client.ts'
import { Panel } from '../../components/ui.tsx'
import { useAccount } from '../auth/AuthGate.tsx'
import { ShareButton } from '../share/ShareButton.tsx'

const SKILLS = [
  { id: 'listening', label: 'Listening', icon: '🎧' },
  { id: 'reading', label: 'Reading', icon: '📖' },
  { id: 'writing', label: 'Writing', icon: '✍️' },
] as const
const CRITERIA: Record<string, string> = {
  task_achievement: 'Task Response', coherence_cohesion: 'Coherence & Cohesion',
  lexical_resource: 'Lexical Resource', grammatical_range_accuracy: 'Grammar Range & Accuracy',
}

function BandBar({ band }: { band: number }) {
  return <div className="h-2 overflow-hidden rounded-full bg-mist-50/8">
    <div className="h-full rounded-full bg-brand-400 transition-[width] duration-700" style={{ width: `${(band / 9) * 100}%` }} />
  </div>
}

export function MockReport({ report, date }: { report: Report; date?: string | null }) {
  const account = useAccount()
  const target = report.target_band
  const reached = target !== null && report.overall_band >= target
  return <div className="animate-rise space-y-4">
    <Panel className="relative overflow-hidden p-6 text-center">
      <p className="eyebrow text-mist-500">Mock test natijasi{date ? ` · ${date.slice(0, 10)}` : ''}</p>
      <p className="mt-2 text-7xl font-black tabular-nums text-brand-200">{report.overall_band.toFixed(1)}</p>
      <p className="mt-1 text-sm text-mist-400">Umumiy band (Listening, Reading va Writing oʼrtachasi)</p>
      {target !== null && <p className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${reached ? 'bg-ok-500/15 text-ok-400' : 'bg-amber-400/15 text-amber-300'}`}>
        {reached ? `🎯 Maqsadingizga yetdingiz (${target.toFixed(1)})` : `Maqsadgacha: ${(target - report.overall_band).toFixed(1)} band`}
      </p>}
      <div className="mt-4 flex justify-center">
        <ShareButton className="bg-brand-500/15 px-4 py-2.5 text-brand-200 hover:bg-brand-500/25"
          card={{ emoji: '🎯', headline: report.overall_band.toFixed(1), title: 'IELTS Mock test natijam',
            subtitle: SKILLS.map(s => `${s.label} ${(report.bands[s.id] ?? 0).toFixed(1)}`).join(' · '), name: account.name, accent: 'green' }}
          message={`SelfENG mock testida ${report.overall_band.toFixed(1)} band oldim!`} />
      </div>
    </Panel>

    <div className="grid gap-3 sm:grid-cols-3">
      {SKILLS.map(skill => {
        const band = report.bands[skill.id] ?? 0
        const detail = skill.id === 'writing' ? null : report[skill.id]
        const weak = report.weak_skills.includes(skill.id)
        return <Panel key={skill.id} className={`space-y-2 p-4 ${weak ? 'ring-1 ring-amber-400/40' : ''}`}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-mist-100"><span aria-hidden="true">{skill.icon}</span> {skill.label}</p>
            <p className="text-xl font-black tabular-nums text-mist-50">{band.toFixed(1)}</p>
          </div>
          <BandBar band={band} />
          <p className="text-[11px] text-mist-500">
            {detail ? `${detail.correct ?? 0}/${detail.total ?? 0} toʼgʼri · ${detail.raw40 ?? 0}/40`
              : report.writing.note ?? `${report.writing.words ?? 0} soʼz`}
          </p>
          {weak && <p className="text-[11px] font-semibold text-amber-300">Eʼtibor kerak</p>}
        </Panel>
      })}
    </div>

    {report.writing.criteria && <Panel className="space-y-3 p-5">
      <p className="text-sm font-semibold text-mist-100">Writing mezonlari</p>
      {Object.entries(report.writing.criteria).map(([key, band]) => <div key={key} className="space-y-1">
        <div className="flex justify-between text-xs"><span className="text-mist-300">{CRITERIA[key] ?? key}</span><span className="tabular-nums text-mist-400">{band?.toFixed(1) ?? '—'}</span></div>
        <BandBar band={band ?? 0} />
      </div>)}
      {report.writing.submission_id && <Link to="/writing" className="inline-block text-xs font-semibold text-brand-300">Toʼliq izohni Writing tarixida koʼrish →</Link>}
    </Panel>}

    {report.weak_question_types.length > 0 && <Panel className="space-y-2 p-5">
      <p className="text-sm font-semibold text-mist-100">Qiyin boʼlgan savol turlari</p>
      <ul className="space-y-1.5 text-sm">
        {report.weak_question_types.map(row => <li key={`${row.skill}-${row.kind}`} className="flex justify-between gap-3">
          <span className="text-mist-300">{row.skill === 'listening' ? 'Listening' : 'Reading'} · {row.label}</span>
          <span className="tabular-nums text-danger-400">{row.correct}/{row.total}</span>
        </li>)}
      </ul>
    </Panel>}

    {report.next_steps.length > 0 && <Panel className="space-y-2 p-5">
      <p className="text-sm font-semibold text-mist-100">Keyingi qadamlar</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {report.next_steps.map(step => <Link key={step.path + step.label} to={step.path}
          className="flex items-center justify-between rounded-xl border border-line/10 bg-mist-50/4 px-4 py-3 text-sm text-mist-200 transition hover:bg-brand-500/10">
          {step.label}<span aria-hidden="true" className="text-brand-300">→</span>
        </Link>)}
      </div>
    </Panel>}
  </div>
}
