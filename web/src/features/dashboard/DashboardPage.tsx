import { Link } from 'react-router-dom'
import { api } from '../../api/client.ts'
import { NAV_ITEMS } from '../../app/nav.ts'
import { IconArrowRight, IconBook, IconClock, IconVocabulary } from '../../components/icons.tsx'
import { EmptyState, ErrorBox, Panel, SectionTitle, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { StudyPlanPanel } from '../progress/StudyPlanPanel.tsx'
import { ProgressOverview } from '../progress/ProgressOverview.tsx'
import { TodayGoal } from './TodayGoal.tsx'
import { DailyChestCard } from '../economy/DailyChest.tsx'
import { PairStreakCard } from '../economy/PairStreak.tsx'
import { MySelfiBubble } from '../economy/MySelfi.tsx'
import { ExamCountdown } from './ExamCountdown.tsx'
import { DailyPlanCard } from './DailyPlanCard.tsx'
import { WeeklyGoalCard } from './WeeklyGoalCard.tsx'
import { WeeklySummaryCard } from './WeeklySummaryCard.tsx'
import { MistakeReviewCard } from '../grammar/MistakeReviewCard.tsx'
import { BandPredictionCard } from '../progress/BandPredictionCard.tsx'
import '../shared/play.css'
import { LeagueCard, QuestsCard, XpBar, useProgressRefresh } from '../gamification/widgets.tsx'

function DashboardSkeleton() {
  return (
    <div className="space-y-8 animate-rise">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-9 w-72" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-8 w-32 rounded-full" />
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.85fr)_minmax(260px,1fr)]">
        <Skeleton className="min-h-64 rounded-[1.5rem]" />
        <Skeleton className="h-48 rounded-panel" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
        {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28 rounded-panel" />)}
      </div>
    </div>
  )
}

const PRACTICE_EMOJI: Record<string, [string, string]> = {
  '/listening': ['🎧', '#ce82ff'], '/reading': ['📖', '#1cb0f6'], '/grammar': ['🧩', '#58cc02'], '/vocabulary': ['🔤', '#ff9600'], '/writing': ['✍️', '#ff4b4b'],
}

const NAMES: Record<string, string> = { grammar: 'Grammar', vocabulary: 'Vocabulary', reading: 'Reading', listening: 'Listening', writing: 'Writing' }
const PATHS: Record<string, string> = { grammar: '/grammar', vocabulary: '/vocabulary', reading: '/reading', listening: '/listening', writing: '/writing', sentence_structure: '/grammar' }

export function DashboardPage() {
  const summary = useAsync(() => api.progress.summary(), [])
  const plan = useAsync(() => api.progress.plan(), [])
  const skills = useAsync(() => api.progress.skills(), [])
  const tests = useAsync(() => api.progress.tests(4), [])
  const activity = useAsync(() => api.achievements.summary(), [])
  const xp = useAsync(() => api.xp.summary(), [])
  useProgressRefresh(xp.reload)
  useProgressRefresh(activity.reload)
  if (summary.state.kind === 'loading') return <DashboardSkeleton />
  if (summary.state.kind === 'error') return <ErrorBox message={summary.state.message} onRetry={summary.reload} />
  const data = summary.state.data
  const current = plan.state.kind === 'ready' ? plan.state.data.find(day => day.is_current) : undefined
  const focus = current?.focus_skills[0]
  const startPath = focus ? PATHS[focus] ?? '/tutor' : '/tutor'
  const now = new Date()
  const months = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
  const weekdays = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba']
  const date = `${now.getDate()}-${months[now.getMonth()]}, ${weekdays[now.getDay()]}`
  const practice = NAV_ITEMS.filter(item => !['/today', '/tutor', '/profile', '/statistics'].includes(item.path))
  const skillList = skills.state.kind === 'ready' ? skills.state.data.filter(skill => NAMES[skill.skill]) : []

  const act = activity.state.kind === 'ready' ? activity.state.data : null
  const xpData = xp.state.kind === 'ready' ? xp.state.data : null
  const due = data.vocabulary_due_today
  const goalDone = act ? act.daily_goal_minutes > 0 && act.today_minutes >= act.daily_goal_minutes : false
  const greeting = goalDone ? 'Bugungi maqsad bajarildi! Zoʼr ish — xohlasangiz yana biroz mashq qilamiz.'
    : act && act.streak_days > 1 ? `${act.streak_days} kunlik seriyangiz bor — bugun ham uzmaylik!`
    : 'Bugun ham maqsadingiz sari bir qadam tashlaymiz.'

  return <div className="animate-rise space-y-8">
    <section className="today-hero relative overflow-hidden rounded-3xl p-5 sm:p-8" style={{ background: 'var(--hero-bg, var(--color-ink-900))' }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs font-bold capitalize text-mist-500"><IconClock className="size-3.5" />{date}</p>
        <div className="flex flex-wrap gap-2">
          <span className="play-chip" data-tone="fire" title="Kunlik seriya">🔥 {act?.streak_days ?? '—'}</span>
          <span className="play-chip" data-tone="xp" title="Bugungi XP">⚡ {xpData?.today_xp ?? 0} XP</span>
          <span className="play-chip" data-tone="goal" title="Kunlik maqsad">🎯 {act ? `${act.today_minutes}/${act.daily_goal_minutes}` : '—'} daq</span>
          <Link to="/shop" className="play-chip" title="Selfi doʼkoni">🎁 Doʼkon</Link>
        </div>
      </div>
      <MySelfiBubble mood={goalDone ? 'celebrate' : act && act.streak_days > 1 ? 'streak' : 'wave'} size={96} className="mt-5">
        <p className="text-lg font-black text-mist-50">Salom, {data.student_name}!</p>
        <p className="mt-1 text-sm font-semibold text-mist-400">{greeting}</p>
      </MySelfiBubble>
      <div className="mt-6 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <p className="eyebrow text-brand-300">Bugungi asosiy eʼtibor</p>
          <h2 className="mt-1 text-xl font-black leading-tight text-mist-50 sm:text-2xl">{current?.title ?? 'Katta maqsadlar kichik qadamlardan boshlanadi.'}</h2>
          {current?.objectives[0] && <p className="mt-1 text-sm text-mist-400">{current.objectives[0]}</p>}
        </div>
        <div className="flex flex-col gap-3 sm:min-w-64">
          <Link to={startPath} className="play-btn w-full">Davom etish</Link>
          {due > 0 && <Link to="/vocabulary?tab=review" className="play-btn w-full" data-tone="ghost">🔁 {due} ta soʼz takrorlash</Link>}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line/10 pt-4 text-xs font-bold text-mist-500">
        <span className="rounded-lg bg-brand-500/15 px-2 py-1 text-brand-200">{data.level}</span>
        <span>{data.goal_type === 'english' ? `Maqsad: ${data.target_level}` : `IELTS ${data.estimated_band.toFixed(1)} → ${data.target_band.toFixed(1)}`}</span>
        <span aria-hidden="true">·</span>
        <span>{data.days_until_exam === null ? 'Oʼz surʼatingizda' : data.days_until_exam <= 0 ? 'Maqsad muddati yakunlangan' : data.days_until_exam === 1 ? 'Maqsad sanasi bugun' : `Maqsadgacha ${data.days_until_exam - 1} kun`}</span>
      </div>
    </section>
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <DailyPlanCard />
      <ExamCountdown summary={data} dailyMinutes={act?.daily_goal_minutes || 60} onChanged={() => { summary.reload(); plan.reload() }} />
    </div>
    <TodayGoal state={activity.state} nextPath={data.vocabulary_due_today > 0 ? '/vocabulary?tab=review' : startPath} />
    <MistakeReviewCard compact />
    <WeeklySummaryCard />
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <WeeklyGoalCard />
      {data.goal_type !== 'english' && <BandPredictionCard />}
    </div>
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <DailyChestCard />
      <PairStreakCard />
    </div>
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.85fr)_minmax(260px,1fr)]">
      <QuestsCard />
      <div className="space-y-5">
        <Panel className="p-5"><p className="eyebrow mb-3 text-mist-500">Tajriba (XP)</p><XpBar data={xp.state.kind === 'ready' ? xp.state.data : null} /></Panel>
        <LeagueCard />
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
      {[
        { label: 'Faol kunlar', value: `${act?.days_active ?? '—'}`, emoji: '📅', color: '#aa6400', hint: 'Oxirgi 12 haftada' },
        { label: 'Testlar', value: `${data.tests_taken}`, emoji: '✅', color: '#398401', hint: data.tests_taken ? `Oʼrtacha ${data.average_score.toFixed(0)}%` : 'Birinchi testni boshlang' },
        { label: 'Soʼzlar', value: `${data.vocabulary_total}`, emoji: '📚', color: '#137cae', hint: `${data.vocabulary_mastered} ta oʼzlashtirilgan` },
        { label: 'Yutuqlar', value: act ? `${act.achievements.filter(a => a.unlocked).length}/${act.achievements.length}` : '—', emoji: '🏆', color: '#8e6f00', hint: 'Profilda batafsil' },
      ].map((stat, index) => <div key={stat.label} className="play-stat play-pop bg-ink-900" style={{ ['--stat' as string]: stat.color, animationDelay: `${index * 70}ms` }}>
        <b>{stat.label}</b><strong><span aria-hidden="true">{stat.emoji}</span>{stat.value}</strong><span className="text-center text-[11px] font-semibold text-mist-500">{stat.hint}</span>
      </div>)}
    </div>
    <ProgressOverview />
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.85fr)_minmax(260px,1fr)]">
      <div className="min-w-0 space-y-6">
        <section><SectionTitle title="Bugun nimani mashq qilamiz?" subtitle="Bir yo‘nalishni tanlang va mashg‘ulotga kirishing." /><div className="mt-5 grid gap-3 sm:grid-cols-2">
          {practice.map(item => { const emoji = PRACTICE_EMOJI[item.path] ?? '✨'; return <Link key={item.path} to={item.path} className="play-card flex items-center gap-4 p-4" style={{ ['--tile' as string]: emoji[1] }}><span className="play-icon" aria-hidden="true">{emoji[0]}</span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-mist-100">{item.label}</span><span className="mt-1 block text-[11px] leading-relaxed text-mist-500">{item.hint}</span></span><IconArrowRight className="size-4 shrink-0 text-mist-600" /></Link> })}
        </div></section>
        <Panel className="p-5 sm:p-6"><SectionTitle title="Oxirgi natijalar" subtitle="Har bir mashq — o‘sishingizning bir qismi." />
          {tests.state.kind === 'loading' && <div className="mt-4 space-y-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-12" />)}</div>}
          {tests.state.kind === 'error' && <div className="mt-4"><ErrorBox message={tests.state.message} onRetry={tests.reload} /></div>}
          {tests.state.kind === 'ready' && (tests.state.data.length === 0 ? <EmptyState icon={<IconBook className="size-5" />} title="Hali test topshirilmagan" hint="Birinchi natijangiz shu yerda ko’rinadi." /> : <ul className="mt-4 divide-y divide-line/10">{tests.state.data.map(test => <li key={test.id} className="flex items-center gap-3 py-3.5"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-500/8 text-brand-300"><IconBook className="size-4" /></span><div className="min-w-0 flex-1"><p className="truncate text-sm text-mist-100">{test.title}</p><p className="mt-1 text-[10px] text-mist-500">{NAMES[test.skill] ?? test.skill} · {test.difficulty} · {test.correct_count}/{test.total_questions} to’g’ri</p></div><span className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${test.score_percent >= 75 ? 'bg-ok-500/10 text-ok-400' : 'bg-warn-500/10 text-warn-400'}`}>{test.score_percent.toFixed(0)}%</span></li>)}</ul>)}
        </Panel>
      </div>
      <div className="min-w-0 space-y-5">
        <Panel className="p-6"><SectionTitle title="Ko‘nikmalar xaritasi" subtitle="Mashqlardagi javob aniqligi" />
          {skills.state.kind === 'loading' && <div className="mt-6 space-y-5">{[0, 1, 2, 3, 4].map(i => <Skeleton key={i} className="h-7" />)}</div>}
          {skills.state.kind === 'error' && <div className="mt-4"><ErrorBox message={skills.state.message} onRetry={skills.reload} /></div>}
          {skills.state.kind === 'ready' && <div className="mt-6 space-y-5">{skillList.map(skill => <Link key={skill.skill} to={PATHS[skill.skill] ?? '/tutor'} className="block"><div className="mb-2 flex justify-between text-xs"><span className="text-mist-300">{NAMES[skill.skill]}</span><span className="text-mist-500">{skill.attempts ? `${Math.round(skill.accuracy)}%` : "Hali mashq yo'q"}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-mist-50/6"><div className="h-full rounded-full bg-brand-400" style={{ width: `${skill.attempts ? Math.min(100, Math.max(0, skill.accuracy)) : 0}%` }} /></div></Link>)}{skillList.length === 0 && <EmptyState title="Ko’nikmalar hali to’planmagan" hint="Mashqdan so’ng natijalar shu yerda ko’rinadi." />}</div>}
        </Panel>
        <Link to={data.vocabulary_due_today > 0 ? "/vocabulary?tab=review" : "/vocabulary"} className="block rounded-panel border border-brand-400/20 bg-brand-500/8 p-6"><IconVocabulary className="mb-4 size-6 text-brand-300" /><h3 className="text-base font-semibold text-mist-100">{data.vocabulary_due_today > 0 ? `${data.vocabulary_due_today} ta so‘z sizni kutmoqda` : 'Kunlik so‘zlarni o‘rganing'}</h3><p className="mt-2 text-xs leading-relaxed text-mist-500">{data.vocabulary_due_today > 0 ? 'Takrorlash vaqti kelgan so‘zlarni eslab, xotirangizni mustahkamlang.' : 'So‘zlar avtomatik tayyorlanadi: rasm, talaffuz, yozish va gap tuzish.'}</p><span className="mt-5 flex items-center gap-2 text-xs font-semibold text-brand-200">{data.vocabulary_due_today > 0 ? 'Takrorlashni boshlash' : 'Kunlik darsni boshlash'}<IconArrowRight className="size-3.5" /></span></Link>
      </div>
    </div>
    <StudyPlanPanel summary={data} plan={plan.state} />
  </div>
}
