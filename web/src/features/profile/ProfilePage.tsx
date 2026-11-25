import * as React from 'react'
import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { api, type Difficulty } from '../../api/client.ts'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import {
  IconLogOut,
  IconEdit, IconGoal, IconArrowRight, IconChart,
} from '../../components/icons.tsx'
import { IconTelegram } from '../../components/icons-brand.tsx'
import { ExternalLink } from '../../components/ExternalLink.tsx'
import { TELEGRAM_CHANNEL_URL } from '../../config/links.ts'
import { ProfileStep, type Profile } from '../onboarding/ProfileStep.tsx'
import { OnboardingFlow } from '../onboarding/OnboardingFlow.tsx'
import { EmbeddedOnboarding } from '../onboarding/OnboardingLayout.tsx'
import { ActivityHeatmap } from '../../components/ui/activity-heatmap.tsx'
import { SkillsRadar } from '../../components/ui/skills-radar.tsx'
import { AchievementsSection } from './AchievementsSection.tsx'
import { WardrobeCard } from '../economy/WardrobeCard.tsx'
import { PairStreakCard } from '../economy/PairStreak.tsx'
import { NotificationSettings } from './NotificationSettings.tsx'
import { ReaderSettingsCard } from '../settings/ReaderSettingsCard.tsx'
import { SoundToggle } from '../../components/SoundToggle.tsx'
import { SmartReminderSettings } from '../notifications/SmartReminderSettings.tsx'
import { BotReminderSetting, InviteFriendCard } from './BotGrowth.tsx'
import { XpBar, useProgressRefresh } from '../gamification/widgets.tsx'
import { ShareButton } from '../share/ShareButton.tsx'
import '../shared/play.css'

type IconType = React.ComponentType<React.SVGProps<SVGSVGElement>>

function AvatarUpload({ name, userId }: { name: string; userId: string }) {
  const key = `avatar_${userId}`
  const [src, setSrc] = React.useState(() => { try { return localStorage.getItem(key) ?? '' } catch { return '' } })
  function pick() {
    const input = document.createElement('input')
    input.type = 'file'; input.accept = 'image/*'
    input.onchange = () => {
      const file = input.files?.[0]; if (!file) return
      const image = new Image()
      const url = URL.createObjectURL(file)
      image.onload = () => {
        // Store a small square copy: a full photo would overflow localStorage.
        const size = 256
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = size
        const side = Math.min(image.width, image.height)
        canvas.getContext('2d')?.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size)
        const data = canvas.toDataURL('image/jpeg', 0.85)
        URL.revokeObjectURL(url)
        setSrc(data)
        try { localStorage.setItem(key, data) } catch { /* Shown for this visit only. */ }
      }
      image.src = url
    }
    input.click()
  }
  const initials = name.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?'
  return (
    <button type="button" onClick={pick} title="Profil rasmini oʼzgartirish"
      className="relative size-20 shrink-0 overflow-hidden rounded-full bg-brand-500/15 ring-4 ring-brand-400/25 transition hover:ring-brand-400/50">
      {src
        ? <img src={src} alt={name} className="size-full object-cover" />
        : <span className="flex size-full items-center justify-center text-2xl font-bold text-brand-200">{initials}</span>}
      <span className="absolute inset-x-0 bottom-0 bg-black/45 py-1 text-center text-[9px] text-white/80">Tahrirlash</span>
    </button>
  )
}

function Row({ icon: Icon, label, hint, onClick, danger = false }: {
  icon: IconType; label: string; hint?: string; onClick: () => void; danger?: boolean
}) {
  return (
    <button type="button" onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-2xl border border-line/10 bg-ink-900 px-5 py-4 text-left text-sm font-medium transition hover:bg-mist-50/4 ${danger ? 'text-danger-400' : 'text-mist-100'}`}>
      <Icon className="size-5 shrink-0 text-mist-500" />
      <span className="min-w-0 flex-1">{label}{hint && <span className="mt-0.5 block text-xs font-normal text-mist-500">{hint}</span>}</span>
      {!danger && <IconArrowRight className="size-4 text-mist-600" />}
    </button>
  )
}

function Card({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-line/10 bg-ink-900 p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-xs font-medium uppercase tracking-wider text-mist-500">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-lg space-y-5" aria-busy="true" aria-label="Profil yuklanmoqda">
      <div className="flex items-center gap-4 rounded-3xl border border-line/10 bg-ink-900 p-5">
        <Skeleton className="size-20 rounded-full" />
        <div className="flex-1 space-y-2"><Skeleton className="h-5 w-40" /><Skeleton className="h-3 w-56" /></div>
      </div>
      <div className="flex gap-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-24 flex-1 rounded-2xl" />)}</div>
      <Skeleton className="h-44 rounded-3xl" />
      <Skeleton className="h-72 rounded-3xl" />
    </div>
  )
}

const SKILL_LABELS: Record<string, string> = {
  grammar: 'Grammar', vocabulary: 'Vocabulary', writing: 'Writing', listening: 'Listening', reading: 'Reading',
}

export function ProfilePage() {
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [testing, setTesting] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const me = useAsync(() => api.auth.me(), [])
  const statusReq = useAsync(() => api.onboarding.status(), [])
  const summaryReq = useAsync(() => api.progress.summary(), [])
  const activityReq = useAsync(() => api.achievements.summary(), [])
  const skillsReq = useAsync(() => api.progress.skills(), [])
  const xpReq = useAsync(() => api.xp.summary(), [])
  useProgressRefresh(xpReq.reload)

  async function handleLogout() {
    setLoggingOut(true)
    try {
      await api.auth.logout()
      try { localStorage.removeItem('_selfeng_acc') } catch { /* */ }
      navigate('/', { replace: true })
      window.location.reload()
    } catch {
      setLoggingOut(false)
    }
  }

  if (statusReq.state.kind === 'loading' || me.state.kind === 'loading') return <ProfileSkeleton />
  if (statusReq.state.kind === 'error')
    return <ErrorBox message={statusReq.state.message} onRetry={statusReq.reload} />

  const data = statusReq.state.data
  const account = me.state.kind === 'ready' ? me.state.data : null
  const summary = summaryReq.state.kind === 'ready' ? summaryReq.state.data : null
  const activity = activityReq.state.kind === 'ready' ? activityReq.state.data : null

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
      setEditing(false); statusReq.reload(); me.reload(); activityReq.reload()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setSaving(false)
    }
  }

  if (editing)
    return (
      <div className="mx-auto max-w-lg space-y-4">
        {error && <ErrorBox message={error} />}
        <ProfileStep initial={initial} onSubmit={next => void save(next)} loading={saving}
          submitLabel="Saqlash" title="Maqsad va muddatni yangilash" />
        <button type="button" onClick={() => setEditing(false)} disabled={saving} className="text-sm text-mist-500 hover:text-mist-300">
          Bekor qilish
        </button>
      </div>
    )

  if (testing)
    return (
      <EmbeddedOnboarding>
        <OnboardingFlow initialProfile={initial} initialLevel={data.level as Difficulty}
          onComplete={() => { setTesting(false); statusReq.reload(); activityReq.reload() }} />
      </EmbeddedOnboarding>
    )

  const isIelts = data.goal_type !== 'english'
  const goalLabel = isIelts ? `IELTS · maqsad ${data.target_band.toFixed(1)}` : `Ingliz tili · maqsad ${data.target_level}`
  const streak = activity?.streak_days ?? summary?.streak_days ?? 0
  const todayMinutes = activity?.today_minutes ?? 0
  const goalMinutes = activity?.daily_goal_minutes || data.daily_study_minutes
  const estimatedBand = summary?.estimated_band ?? data.estimated_band
  const unlocked = activity?.achievements.filter(a => a.unlocked).length ?? 0

  const skills = skillsReq.state.kind === 'ready' ? skillsReq.state.data : []
  const radarItems = Object.entries(SKILL_LABELS).map(([key, label]) => {
    const stat = skills.find(s => s.skill === key)
    return { skill: label, score: stat && stat.attempts > 0 ? Math.round(stat.accuracy) : null }
  })
  const hasSkillData = radarItems.some(item => item.score !== null)

  return (
    <div className="animate-rise mx-auto max-w-lg space-y-5 pb-4">
      <section className="relative overflow-hidden rounded-3xl p-5" style={{ background: 'var(--hero-bg, var(--color-ink-900))' }}>
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <AvatarUpload name={data.name} userId={account?.username ?? 'user'} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-2xl font-black text-mist-50">{data.name}</h2>
            <p className="mt-0.5 truncate text-xs text-mist-500">{goalLabel}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="play-chip !px-2.5 !py-1 !text-xs">🎓 {data.level}</span>
              {streak > 0 && <span className="play-chip !px-2.5 !py-1 !text-xs">🔥 {streak} kun</span>}
              {unlocked > 0 && <span className="play-chip !px-2.5 !py-1 !text-xs">🏆 {unlocked}</span>}
              {activity && <span title="Haftasiga bitta oʼtkazib yuborilgan kun seriyani buzmaydi"
                className={`play-chip !px-2.5 !py-1 !text-xs ${activity.freeze_available ? '' : 'opacity-60'}`}>
                ❄️ {activity.freeze_available ? 'muzlatish tayyor' : 'ishlatildi'}{(activity as { freezes_held?: number }).freezes_held ? ` · +${(activity as { freezes_held?: number }).freezes_held}` : ''}</span>}
            </div>
          </div>
        </div>
        <XpBar data={xpReq.state.kind === 'ready' ? xpReq.state.data : null} className="relative mt-5" />
        {streak >= 2 && <div className="relative mt-4 flex justify-end">
          <ShareButton className="bg-orange-500/15 px-3 py-2 text-orange-200 hover:bg-orange-500/25"
            card={{ emoji: '🔥', headline: `${streak} kun`, title: 'ketma-ket ingliz tili', subtitle: `Eng uzun seriya: ${activity?.best_streak ?? streak} kun`, name: data.name, accent: 'fire' }}
            message={`SelfENG’da ${streak} kun ketma-ket ingliz tilini oʼrganyapman!`}>Seriyani ulashish</ShareButton>
        </div>}
      </section>

      {data.days_until_exam !== null && data.exam_date && (
        <section className="relative overflow-hidden rounded-3xl border border-sky-400/20 bg-sky-500/8 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-sky-400">Imtihongacha</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-5xl font-black tabular-nums text-mist-50">{Math.max(0, data.days_until_exam)}</span>
            <span className="text-lg font-semibold text-sky-300">kun</span>
          </div>
          <p className="mt-1 text-sm text-mist-400">{data.exam_date}</p>
          {data.days_until_exam <= 0 && <p className="mt-2 text-xs text-orange-400">Imtihon sanasi oʼtib ketdi yoki bugun!</p>}
        </section>
      )}

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Seriya', value: `${streak}`, emoji: '🔥', color: '#aa6400', hint: `eng uzuni ${activity?.best_streak ?? streak}` },
          { label: 'Bugun', value: `${todayMinutes}/${goalMinutes}`, emoji: '⏱️', color: '#398401', hint: 'daqiqa' },
          { label: isIelts ? 'Band' : 'Daraja', value: isIelts && estimatedBand > 0 ? estimatedBand.toFixed(1) : data.level, emoji: '📈', color: '#137cae', hint: isIelts ? 'taxminiy' : 'hozirgi' },
        ].map((stat, index) => <div key={stat.label} className="play-stat play-pop bg-ink-900" style={{ ['--stat' as string]: stat.color, animationDelay: `${index * 80}ms` }}>
          <b>{stat.label}</b><strong className="!text-lg"><span aria-hidden="true">{stat.emoji}</span>{stat.value}</strong>
          <span className="text-center text-[11px] font-semibold text-mist-500">{stat.hint}</span>
        </div>)}
      </div>

      <Card title="Faoliyat" aside={activity && <span className="text-xs text-mist-500">{activity.days_active} faol kun</span>}>
        {activityReq.state.kind === 'loading' && <Skeleton className="h-28 w-full" />}
        {activityReq.state.kind === 'error' && <ErrorBox message={activityReq.state.message} onRetry={activityReq.reload} />}
        {activity && <ActivityHeatmap data={activity.heatmap} />}
      </Card>

      <Card title="Koʼnikmalar" aside={<Link to="/statistics" className="text-xs font-medium text-brand-300">Batafsil</Link>}>
        {skillsReq.state.kind === 'loading' ? <Skeleton className="mx-auto h-60 w-60 rounded-full" /> : hasSkillData
          ? <div className="flex justify-center"><SkillsRadar items={radarItems} /></div>
          : <p className="py-6 text-center text-sm text-mist-500">Mashqlarni bajaring — koʼnikmalar xaritasi shu yerda paydo boʼladi.</p>}
      </Card>

      <WardrobeCard />

      <PairStreakCard />

      {activity && <AchievementsSection achievements={activity.achievements} name={data.name} />}

      <InviteFriendCard />

      <section className="flex items-center gap-3 rounded-2xl border border-line/10 bg-ink-900 p-5">
        <IconGoal className="size-5 shrink-0 text-brand-300" />
        <div>
          <p className="text-sm font-semibold text-mist-100">{goalLabel}</p>
          <p className="text-xs text-mist-500">{data.goal_days} kunlik reja · kunlik {data.daily_study_minutes} daqiqa</p>
        </div>
      </section>

      <div className="space-y-2">
        <p className="px-1 text-xs font-medium uppercase tracking-wider text-mist-600">Sozlamalar</p>
        <NotificationSettings />
        <SmartReminderSettings />
        <BotReminderSetting />
        <ReaderSettingsCard />
        <SoundToggle />
        <Row icon={IconEdit} label="Maqsad va muddatni oʼzgartirish" onClick={() => setEditing(true)} />
        <Row icon={IconChart} label="Diagnostika" hint="Darajangizni qayta aniqlash" onClick={() => setTesting(true)} />
        <ExternalLink href={TELEGRAM_CHANNEL_URL}
          className="flex w-full items-center gap-3 rounded-2xl border border-sky-400/20 bg-sky-500/8 px-5 py-4 text-sm font-medium text-mist-100 transition hover:bg-sky-500/12">
          <IconTelegram className="size-5 shrink-0 text-sky-400" />
          <span className="min-w-0 flex-1">Telegram kanalimiz<span className="mt-0.5 block text-xs font-normal text-mist-500">IELTS maslahatlari va yangiliklar</span></span>
          <IconArrowRight className="size-4 text-mist-600" />
        </ExternalLink>
        <Link to="/profile/year" className="flex w-full items-center gap-3 rounded-2xl border border-violet-400/20 bg-violet-500/8 px-5 py-4 text-sm font-medium text-mist-100 transition hover:bg-violet-500/12">
          <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center text-base">🎉</span>
          <span className="min-w-0 flex-1">{new Date().getFullYear()} yilingiz<span className="mt-0.5 block text-xs font-normal text-mist-500">Soʼzlar, darslar, testlar va eng yaxshi bandlar — ulashish kartasi bilan</span></span>
          <IconArrowRight className="size-4 text-mist-600" />
        </Link>
        <Link to="/profile/certificates" className="flex w-full items-center gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/8 px-5 py-4 text-sm font-medium text-mist-100 transition hover:bg-amber-400/12">
          <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center text-base">🎓</span>
          <span className="min-w-0 flex-1">Sertifikatlarim<span className="mt-0.5 block text-xs font-normal text-mist-500">Har yangi daraja uchun ulashsa boʼladigan sertifikat</span></span>
          <IconArrowRight className="size-4 text-mist-600" />
        </Link>
        {account?.is_admin && (
          <Link to="/admin" className="flex w-full items-center gap-3 rounded-2xl border border-brand-500/20 bg-brand-500/5 px-5 py-4 text-sm font-medium text-brand-200 transition hover:bg-brand-500/10">
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brand-500/20 text-xs font-bold text-brand-400">A</span>
            <span className="flex-1">Admin paneli</span>
            <IconArrowRight className="size-4 text-brand-500" />
          </Link>
        )}
        <Row icon={IconLogOut} label={loggingOut ? 'Chiqilmoqda…' : 'Hisobdan chiqish'} onClick={() => void handleLogout()} danger />
      </div>

      <p className="px-1 text-center text-[11px] text-mist-600">SelfENG · Shaxsiy IELTS maydoni</p>
    </div>
  )
}
