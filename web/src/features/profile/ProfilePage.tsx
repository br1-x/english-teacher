import * as React from 'react'
import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { api } from '../../api/client.ts'
import { Loading, ErrorBox } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useTheme } from '../../hooks/useTheme.ts'
import {
  IconFlame, IconClock, IconTrendUp, IconLogOut, IconSun, IconMoon,
  IconEdit, IconGoal, IconArrowRight,
} from '../../components/icons.tsx'
import { ProfileStep, type Profile } from '../onboarding/ProfileStep.tsx'
import { OnboardingFlow } from '../onboarding/OnboardingFlow.tsx'
import { EmbeddedOnboarding } from '../onboarding/OnboardingLayout.tsx'
import { ActivityHeatmap } from '../../components/ui/activity-heatmap.tsx'
import { useNotifications } from '../../hooks/useNotifications.ts'
import { SkillsRadar } from '../../components/ui/skills-radar.tsx'
import { AchievementsSection } from './AchievementsSection.tsx'
import { NotificationSettings } from './NotificationSettings.tsx'
import { calculateAchievements } from './achievements.ts'

function AvatarUpload({ name, userId }: { name: string; userId: string }) {
  const key = `avatar_${userId}`
  let saved = ''
  try { saved = localStorage.getItem(key) ?? '' } catch { /* */ }
  const [src, setSrc] = React.useState(saved)
  function pick() {
    const inp = document.createElement('input')
    inp.type = 'file'; inp.accept = 'image/*'
    inp.onchange = () => {
      const file = inp.files?.[0]; if (!file) return
      const reader = new FileReader()
      reader.onload = () => {
        const url = reader.result as string
        setSrc(url)
        try { localStorage.setItem(key, url) } catch { /* */ }
      }
      reader.readAsDataURL(file)
    }
    inp.click()
  }
  const initials = name.trim().split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?'
  return (
    <button type="button" onClick={pick}
      className="relative size-20 shrink-0 overflow-hidden rounded-full bg-brand-500/15 ring-4 ring-brand-400/25 hover:ring-brand-400/50 transition"
      title="Profil rasmini oʼzgartirish"
    >
      {src
        ? <img src={src} alt={name} className="size-full object-cover" />
        : <span className="flex size-full items-center justify-center text-2xl font-bold text-brand-200">{initials}</span>
      }
      <span className="absolute inset-x-0 bottom-0 bg-black/40 py-1 text-[9px] text-center text-white/70">Tahrirlash</span>
    </button>
  )
}

function StatChip({
  icon: Icon,
  value,
  label,
  color = 'default',
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>
  value: string | number
  label: string
  color?: 'default' | 'orange' | 'blue'
}) {
  const iconCls = { default: 'text-mist-400', orange: 'text-orange-300', blue: 'text-sky-300' }[color]
  return (
    <div className="flex flex-1 flex-col items-center gap-1 rounded-2xl border border-line/10 bg-ink-900 py-4">
      <Icon className={`size-5 ${iconCls}`} />
      <p className="text-lg font-bold text-mist-50">{value}</p>
      <p className="text-[11px] text-mist-500">{label}</p>
    </div>
  )
}

function RowAction({
  icon: Icon,
  label,
  onClick,
  danger = false,
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>
  label: string
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'flex w-full items-center gap-3 rounded-2xl border border-line/10 bg-ink-900 px-5 py-4 text-left text-sm font-medium transition hover:bg-ink-800',
        danger ? 'text-red-400 hover:text-red-300' : 'text-mist-100 hover:text-white',
      ].join(' ')}
    >
      <Icon className="size-5 shrink-0 text-mist-500" />
      <span className="flex-1">{label}</span>
      {!danger && <IconArrowRight className="size-4 text-mist-600" />}
    </button>
  )
}

/** Generate fake activity data for heatmap from streak + total minutes */
function mockActivityData(streakDays: number, totalMinutes: number): { date: string; minutes: number }[] {
  const result: { date: string; minutes: number }[] = []
  const today = new Date()
  const avgPerDay = streakDays > 0 ? Math.round(totalMinutes / Math.max(streakDays, 1)) : 0
  for (let i = 0; i < 84; i++) {
    const d = new Date(today)
    d.setDate(today.getDate() - i)
    const date = d.toISOString().slice(0, 10)
    // Active days within streak
    const isActive = i < streakDays
    // Some random variation
    const seed = (i * 2654435761) >>> 0
    const jitter = (seed % 15) - 7
    const minutes = isActive ? Math.max(5, avgPerDay + jitter) : (seed % 10 === 0 ? Math.max(5, 10 + (seed % 10)) : 0)
    result.push({ date, minutes })
  }
  return result
}

export function ProfilePage() {
  const navigate = useNavigate()
  const { theme, toggleTheme } = useTheme()
  const [editing, setEditing] = useState(false)
  const [testing, setTesting] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notifScheduled, setNotifScheduled] = useState(false)
  const notifications = useNotifications()

  const me = useAsync(() => api.auth.me(), [])
  const statusReq = useAsync(() => api.onboarding.status(), [])
  const summaryReq = useAsync(() => api.progress.summary(), [])
  const achievementsReq = useAsync(() => api.achievements.summary(), [])
  const skillsReq = useAsync(() => api.progress.skills(), [])

  async function handleLogout() {
    setLoggingOut(true)
    try {
      await api.auth.logout()
      navigate('/', { replace: true })
      window.location.reload()
    } catch {
      setLoggingOut(false)
    }
  }

  if (statusReq.state.kind === 'loading' || me.state.kind === 'loading')
    return <Loading label="Profil yuklanmoqda…" />
  if (statusReq.state.kind === 'error')
    return <ErrorBox message={statusReq.state.message} onRetry={statusReq.reload} />

  const data = statusReq.state.data
  const account = me.state.kind === 'ready' ? me.state.data : null
  const summary = summaryReq.state.kind === 'ready' ? summaryReq.state.data : null

  const initial: Profile = {
    name: data.name, targetBand: data.target_band, dailyMinutes: data.daily_study_minutes,
    examDate: data.exam_date || '', goalType: data.goal_type || 'ielts',
    goalDays: data.goal_days || 30, targetLevel: data.target_level || 'B2',
  }

  async function save(next: Profile) {
    setSaving(true); setError(null)
    try {
      await api.onboarding.updateProfile({
        name: next.name, target_band: next.targetBand,
        daily_study_minutes: next.dailyMinutes, goal_type: next.goalType,
        goal_days: next.goalDays, target_level: next.targetLevel,
      })
      setEditing(false); statusReq.reload(); me.reload()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setSaving(false)
    }
  }

  if (editing)
    return (
      <div className="space-y-4">
        {error && <ErrorBox message={error} />}
        <ProfileStep
          initial={initial}
          onSubmit={next => void save(next)}
          loading={saving}
          submitLabel="Saqlash"
          title="Maqsad va muddatni yangilash"
        />
        <button
          type="button"
          onClick={() => setEditing(false)}
          disabled={saving}
          className="text-sm text-mist-500 hover:text-mist-300"
        >
          Bekor qilish
        </button>
      </div>
    )

  if (testing)
    return (
      <EmbeddedOnboarding>
        <OnboardingFlow
          initialProfile={initial}
          initialLevel={data.level as import('../../api/client.ts').Difficulty}
          onComplete={() => { setTesting(false); statusReq.reload() }}
        />
      </EmbeddedOnboarding>
    )

  const isIelts = data.goal_type !== 'english'
  const goalLabel = isIelts
    ? `IELTS · Maqsad: ${data.target_band.toFixed(1)}`
    : `Ingliz tili · Maqsad: ${data.target_level}`
  const streakDays = summary?.streak_days ?? 0
  const totalMinutes = summary?.total_study_minutes ?? data.daily_study_minutes
  const estimatedBand = summary?.estimated_band ?? data.estimated_band

  const achData = achievementsReq.state.kind === 'ready' ? achievementsReq.state.data : null
  const activityData = achData?.heatmap ?? mockActivityData(streakDays, totalMinutes)

  const achievements = calculateAchievements({
    streak: streakDays,
    totalWords: summary?.vocabulary_total ?? 0,
    totalWriting: achData?.total_writing ?? 0,
    totalListening: 0,
    totalReading: 0,
    totalGrammar: achData?.total_tests ?? summary?.tests_taken ?? 0,
    daysActive: achData?.days_active ?? Math.min(streakDays + 2, 84),
  })

  const SKILL_LABELS: Record<string, string> = {
    grammar: 'Grammar', vocabulary: 'Vocabulary', writing: 'Writing',
    listening: 'Listening', reading: 'Reading',
  }
  const rawSkills = skillsReq.state.kind === 'ready' ? skillsReq.state.data : []
  const radarItems = rawSkills.length > 0
    ? rawSkills
        .filter(s => SKILL_LABELS[s.skill])
        .map(s => ({ skill: SKILL_LABELS[s.skill]!, score: Math.round(s.accuracy) }))
    : [
        { skill: 'Grammar', score: 50 },
        { skill: 'Vocabulary', score: 50 },
        { skill: 'Writing', score: 50 },
        { skill: 'Listening', score: 50 },
        { skill: 'Reading', score: 50 },
      ]

  return (
    <div className="animate-rise mx-auto max-w-lg space-y-5 pb-4">

      {/* Hero */}
      <div className="flex items-center gap-4 rounded-3xl border border-line/10 bg-ink-900 p-5">
        <AvatarUpload name={data.name} userId={account?.username ?? 'user'} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold text-mist-50">{data.name}</h2>
          <p className="mt-0.5 text-xs text-mist-500">{data.level} · {goalLabel}</p>
        </div>
      </div>

      {/* Countdown */}
      {data.days_until_exam !== null && data.exam_date && (
        <div
          className="relative overflow-hidden rounded-3xl p-5"
          style={{
            background: 'linear-gradient(135deg, rgba(66,153,225,0.15), rgba(99,179,237,0.08))',
            border: '1px solid rgba(99,179,237,0.2)',
          }}
        >
          <p className="text-xs font-medium uppercase tracking-wider text-sky-400">Imtihongacha</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-5xl font-black text-mist-50 tabular-nums">
              {data.days_until_exam > 0 ? data.days_until_exam : 0}
            </span>
            <span className="text-lg font-semibold text-sky-300">kun</span>
          </div>
          <p className="mt-1 text-sm text-mist-400">{data.exam_date}</p>
          {data.days_until_exam <= 0 && (
            <p className="mt-2 text-xs text-orange-400">Imtihon sanasi oʼtib ketdi yoki bugun!</p>
          )}
        </div>
      )}

      {/* Stats row */}
      <div className="flex gap-3">
        <StatChip icon={IconFlame} value={streakDays} label="kun streak" color="orange" />
        <StatChip
          icon={IconClock}
          value={totalMinutes >= 60 ? `${Math.round(totalMinutes / 60)}h` : `${totalMinutes}m`}
          label="jami vaqt"
          color="default"
        />
        <StatChip
          icon={IconTrendUp}
          value={estimatedBand > 0 ? estimatedBand.toFixed(1) : data.level}
          label={isIelts ? 'taxminiy ball' : 'daraja'}
          color="blue"
        />
      </div>

      {/* Activity heatmap */}
      <div className="rounded-3xl border border-line/10 bg-ink-900 p-5">
        <p className="mb-3 text-xs font-medium uppercase tracking-wider text-mist-600">Faoliyat</p>
        <ActivityHeatmap data={activityData} />
      </div>

      {/* Skills radar */}
      <div className="rounded-3xl border border-line/10 bg-ink-900 p-5">
        <p className="mb-3 text-xs font-medium uppercase tracking-wider text-mist-600">Koʼnikmalar</p>
        <div className="flex justify-center">
          <SkillsRadar items={radarItems} />
        </div>
      </div>

      {/* Achievements */}
      <AchievementsSection achievements={achievements} />

      {/* Goal card */}
      <div className="rounded-2xl border border-line/10 bg-ink-900 p-5">
        <div className="flex items-center gap-3">
          <IconGoal className="size-5 text-brand-300 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-mist-100">{goalLabel}</p>
            <p className="text-xs text-mist-500">
              {data.goal_days} kunlik reja · kunlik {data.daily_study_minutes} daqiqa
            </p>
          </div>
        </div>
      </div>

      {/* Settings */}
      <div className="space-y-2">
        <p className="px-1 text-xs font-medium uppercase tracking-wider text-mist-600">Sozlamalar</p>
        <NotificationSettings />

        <button
          type="button"
          onClick={toggleTheme}
          className="flex w-full items-center gap-3 rounded-2xl border border-line/10 bg-ink-900 px-5 py-4 text-left text-sm font-medium text-mist-100 transition hover:bg-ink-800"
        >
          {theme === 'light' ? <IconMoon className="size-5 shrink-0 text-mist-500" /> : <IconSun className="size-5 shrink-0 text-mist-500" />}
          <span className="flex-1">{theme === 'light' ? 'Qoronʼgʼ rejim' : 'Yorugʼ rejim'}</span>
          <span className="text-xs text-mist-500 rounded-full border border-line/15 px-2 py-0.5">
            Yoqish
          </span>
        </button>

        <RowAction icon={IconEdit} label="Maqsad va muddatni oʼzgartirish" onClick={() => setEditing(true)} />
        <RowAction icon={IconEdit} label="Diagnostika · darajani yangilash" onClick={() => setTesting(true)} />

        {account?.is_admin && (
          <Link
            to="/admin"
            className="flex w-full items-center gap-3 rounded-2xl border border-brand-500/20 bg-brand-500/5 px-5 py-4 text-sm font-medium text-brand-200 transition hover:bg-brand-500/10"
          >
            <span className="size-5 shrink-0 grid place-items-center text-xs font-bold text-brand-400 rounded-full bg-brand-500/20">A</span>
            <span className="flex-1">Admin paneli</span>
            <IconArrowRight className="size-4 text-brand-500" />
          </Link>
        )}

        <button
          type="button"
          onClick={async () => {
            if (notifScheduled) {
              await notifications.cancel()
              setNotifScheduled(false)
            } else {
              const ok = await notifications.scheduleDaily(9, 0)
              if (ok) setNotifScheduled(true)
            }
          }}
          className="flex w-full items-center gap-3 rounded-2xl border border-line/10 bg-ink-900 px-5 py-4 text-left text-sm font-medium text-mist-100 transition hover:bg-ink-800"
        >
          <span className="size-5 shrink-0 text-lg leading-none">🔔</span>
          <span className="flex-1">Kunlik eslatma (09:00)</span>
          <span className={`text-xs rounded-full border px-2 py-0.5 ${notifScheduled ? 'border-brand-500/40 text-brand-300' : 'border-line/15 text-mist-500'}`}>
            {notifScheduled ? 'Yoqilgan' : 'Yoqish'}
          </span>
        </button>
        <RowAction
          icon={IconLogOut}
          label={loggingOut ? 'Chiqilmoqda…' : 'Hisobdan chiqish'}
          onClick={handleLogout}
          danger
        />
      </div>

      <p className="px-1 text-center text-[11px] text-mist-700">
        SelfENG · Shaxsiy IELTS maydoni
      </p>
    </div>
  )
}
