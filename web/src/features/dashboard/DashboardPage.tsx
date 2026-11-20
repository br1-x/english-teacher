import { Link } from 'react-router-dom'
import { api } from '../../api/client.ts'
import { NAV_ITEMS } from '../../app/nav.ts'
import { IconArrowRight, IconBook, IconCheck, IconClock, IconFlame, IconSparkle, IconTarget, IconVocabulary } from '../../components/icons.tsx'
import { EmptyState, ErrorBox, Panel, SectionTitle, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { StudyPlanPanel } from '../progress/StudyPlanPanel.tsx'
import { ProgressOverview } from '../progress/ProgressOverview.tsx'
import { TodayGoal } from './TodayGoal.tsx'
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

const NAMES: Record<string, string> = { grammar: 'Grammar', vocabulary: 'Vocabulary', reading: 'Reading', listening: 'Listening', writing: 'Writing' }
const PATHS: Record<string, string> = { grammar: '/grammar', vocabulary: '/vocabulary', reading: '/reading', listening: '/listening', writing: '/writing', sentence_structure: '/grammar' }

function Books() {
  return <svg viewBox="0 0 240 210" className="h-full w-full" fill="none" aria-hidden="true">
    <circle cx="128" cy="104" r="81" fill="currentColor" opacity=".04" /><circle cx="128" cy="104" r="101" stroke="currentColor" opacity=".08" />
    <path d="m42 139 99 18 62-41-98-17-63 40Z" fill="#71967a" /><path d="m42 139 1 13 98 19 62-42v-13l-62 41-99-18Z" fill="#41664b" /><path d="m47 138 94 17 56-37v10l-56 36-94-17v-9Z" fill="#f1eddc" />
    <path d="m51 112 89 18 54-40-90-16-53 38Z" fill="#d5bd85" /><path d="M51 112v13l89 18 54-40V90l-54 40-89-18Z" fill="#b29a63" /><path d="m56 111 84 17 48-35v9l-48 34-84-16v-9Z" fill="#f6f2df" />
    <path d="m79 81 53 12 53-29-54-12-52 29Z" fill="#71967a" /><path d="M79 81v13l53 12 53-29V64l-53 29-53-12Z" fill="#43684c" /><path d="m84 81 48 10 47-26v8l-47 25-48-10v-7Z" fill="#f1eddc" />
    <path d="M157 57c-1-18 4-32 18-41 5 15-1 29-18 41Z" fill="#6f9673" /><path d="M156 59c-16-1-26-9-29-23 15-1 25 8 29 23Z" fill="#92ad83" /><path d="m155 69 4-24" stroke="#43684c" strokeWidth="2" strokeLinecap="round" /><path d="M51 61v10m-5-5h10m140 85v10m-5-5h10" stroke="currentColor" opacity=".3" strokeWidth="1.5" />
  </svg>
}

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

  return <div className="animate-rise space-y-8">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="eyebrow mb-2 text-mist-500">Sizning o‘rganish yo‘lingiz</p><h2 className="text-3xl font-semibold tracking-tight text-mist-50 sm:text-4xl">Salom, {data.student_name}<span className="text-brand-400">.</span></h2><p className="mt-2 text-sm text-mist-500">Bugun ham maqsadingiz sari bir qadam tashlaymiz.</p></div>
      <p className="flex items-center gap-2 rounded-full border border-line/10 bg-ink-900 px-4 py-2 text-xs capitalize text-mist-500"><IconClock className="size-3.5" />{date}</p>
    </div>
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.85fr)_minmax(260px,1fr)]">
      <section className="hero-panel relative flex min-h-64 overflow-hidden rounded-[1.5rem] p-6 sm:p-8">
        <div className="relative z-10 flex max-w-[75%] flex-col items-start sm:max-w-[66%]">
          <p className="eyebrow mb-4 flex items-center gap-2 opacity-65"><span className="size-1.5 rounded-full bg-current" />Bugungi asosiy e’tibor</p>
          <h3 className="text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{current?.title ?? 'Katta maqsadlar kichik qadamlardan boshlanadi.'}</h3>
          <p className="mb-6 mt-3 text-sm leading-relaxed opacity-70">{current?.objectives[0] ?? 'Repetitor bilan bilimlaringizni mustahkamlang va bugungi mashg‘ulotingizni boshlang.'}</p>
          <Link to={startPath} className="mt-auto inline-flex items-center gap-3 rounded-xl bg-brand-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-brand-700">Darsni boshlash<IconArrowRight className="size-4" /></Link>
        </div>
        <div className="pointer-events-none absolute -right-8 bottom-3 h-48 w-48 opacity-65 sm:right-0 sm:h-56 sm:w-56 sm:opacity-100"><Books /></div>
      </section>
      <Panel className="flex flex-col justify-between gap-5 p-6">
        <div className="flex items-center justify-between"><p className="eyebrow text-mist-500">{data.goal_type === 'english' ? 'Ingliz tili maqsadingiz' : 'IELTS maqsadingiz'}</p><IconTarget className="size-5 text-brand-300" /></div>
        <div className="flex items-end gap-4"><div><p className="text-xs text-mist-500">Hozirgi taxmin</p><p className="mt-1 text-4xl font-semibold tracking-tight text-mist-50">{data.goal_type === 'english' ? data.level : data.estimated_band.toFixed(1)}</p></div><IconArrowRight className="mb-2 size-5 text-mist-600" /><div><p className="text-xs text-mist-500">Maqsad</p><p className="mt-1 text-4xl font-semibold tracking-tight text-brand-300">{data.goal_type === 'english' ? data.target_level : data.target_band.toFixed(1)}</p></div></div>
        <div className="flex items-center gap-2 border-t border-line/10 pt-4 text-xs text-mist-500"><span className="rounded-md bg-brand-500/10 px-2 py-1 font-semibold text-brand-200">{data.level}</span><span>{data.days_until_exam === null ? 'O‘z sur’atingizda davom eting' : data.days_until_exam <= 0 ? 'Maqsad muddati yakunlangan' : data.days_until_exam === 1 ? 'Maqsad sanasi bugun' : `Maqsadgacha ${data.days_until_exam - 1} kun`}</span></div>
      </Panel>
    </div>
    <TodayGoal state={activity.state} nextPath={data.vocabulary_due_today > 0 ? '/vocabulary?tab=review' : startPath} />
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.85fr)_minmax(260px,1fr)]">
      <QuestsCard />
      <div className="space-y-5">
        <Panel className="p-5"><p className="eyebrow mb-3 text-mist-500">Tajriba (XP)</p><XpBar data={xp.state.kind === 'ready' ? xp.state.data : null} /></Panel>
        <LeagueCard />
      </div>
    </div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
      {[
        { label: 'Faol kunlar', value: `${activity.state.kind === 'ready' ? activity.state.data.days_active : '—'}`, unit: 'kun', icon: IconFlame, hint: 'Oxirgi 12 haftada' },
        { label: 'Yechilgan testlar', value: `${data.tests_taken}`, unit: 'ta', icon: IconCheck, hint: data.tests_taken ? `O‘rtacha natija ${data.average_score.toFixed(1)}%` : 'Birinchi testingizni boshlang' },
        { label: 'So‘zlar banki', value: `${data.vocabulary_total}`, unit: 'so‘z', icon: IconVocabulary, hint: `${data.vocabulary_mastered} ta o‘zlashtirilgan` },
        { label: 'Yutuqlar', value: `${activity.state.kind === 'ready' ? activity.state.data.achievements.filter(a => a.unlocked).length : '—'}`, unit: `/ ${activity.state.kind === 'ready' ? activity.state.data.achievements.length : 12}`, icon: IconSparkle, hint: 'Profil sahifasida batafsil' },
      ].map(stat => <Panel key={stat.label} className="p-4 sm:p-5"><div className="flex items-center justify-between gap-2"><p className="text-[11px] text-mist-500">{stat.label}</p><stat.icon className="size-4 shrink-0 text-brand-300" /></div><p className="mt-4 text-3xl font-semibold tracking-tight text-mist-50">{stat.value} <span className="text-xs font-normal tracking-normal text-mist-500">{stat.unit}</span></p><p className="mt-2 text-[10px] text-mist-600">{stat.hint}</p></Panel>)}
    </div>
    <ProgressOverview />
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.85fr)_minmax(260px,1fr)]">
      <div className="min-w-0 space-y-6">
        <section><SectionTitle title="Bugun nimani mashq qilamiz?" subtitle="Bir yo‘nalishni tanlang va mashg‘ulotga kirishing." /><div className="mt-5 grid gap-3 sm:grid-cols-2">
          {practice.map(item => { const Icon = item.icon; return <Link key={item.path} to={item.path} className="panel dashboard-card flex items-center gap-4 rounded-2xl p-4"><span className={`grid size-11 shrink-0 place-items-center rounded-xl bg-mist-50/4 ${item.accent}`}><Icon className="size-5" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-mist-100">{item.label}</span><span className="mt-1 block text-[11px] leading-relaxed text-mist-500">{item.hint}</span></span><IconArrowRight className="size-4 shrink-0 text-mist-600" /></Link> })}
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
