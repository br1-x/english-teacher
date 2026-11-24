/** `/api/insights` — band prediction, daily study plan, weekly goal, year in review, reminder state. */
import { ApiError } from '../../api/client.ts'
import { authFetch } from '../../api/auth-fetch.ts'

export type Skill = 'reading' | 'listening' | 'writing' | 'speaking'
export type Confidence = 'none' | 'low' | 'medium' | 'high'

export interface BandArea { key: string; label: string; score: number; unit: 'band' | 'percent'; count: number }

export interface BandPrediction {
  band: number | null
  confidence: Confidence
  range: [number, number] | null
  target_band: number
  skills: { skill: Skill; label: string; path: string; band: number | null; results: number; last_date: string | null; areas: BandArea[] }[]
  missing: { skill: Skill; label: string; advice: string; path: string }[]
  weakest: { skill: Skill; label: string; band: number; area: BandArea | null; title: string; advice: string; path: string } | null
  trend: { week_start: string; band: number | null; skills: number; results: number }[]
}

export interface DailyTask { key: string; title: string; emoji: string; path: string; reason: string; done: boolean }

export interface DailyPlan {
  day: string
  exam_date: string | null
  /** Days before the exam day (0 = the exam is today); null without an exam date. */
  days_left: number | null
  countdown: string | null
  tasks: DailyTask[]
  done: number
  total: number
}

export interface WeeklyGoal {
  goal: { days_per_week: number; xp_per_week: number } | null
  week_start: string
  week_end: string
  days_left: number
  days: { date: string; active: boolean }[]
  active_days: number
  xp: number
  met: boolean
  won_now: boolean
  bonus_xp: number
  wins: number
  week_streak: number
  options: { days_per_week: number[]; xp_per_week: number[] }
}

export interface YearReview {
  year: number
  words_learned: number
  daily_words: number
  grammar_lessons: number
  tests: number
  mock_tests: number
  writing: number
  speaking: number
  active_days: number
  minutes: number
  best_streak: number
  xp: number
  best_bands: Record<Skill, number | null>
  months: number[]
  top_month: number | null
  has_activity: boolean
}

export interface Nudges {
  streak_days: number
  active_today: boolean
  chest: { ready: boolean; opened: boolean }
  plan: { done: number; total: number; countdown: string | null }
}

async function json<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`
    try {
      const body = await response.json() as { detail?: unknown }
      if (typeof body.detail === 'string') message = body.detail
    } catch { /* not JSON */ }
    throw new ApiError(message, response.status)
  }
  return await response.json() as T
}

const get = <T,>(path: string) => authFetch(path, { headers: { Accept: 'application/json' } }).then(r => json<T>(r))

export const insightsApi = {
  band: () => get<BandPrediction>('/api/insights/band'),
  dailyPlan: () => get<DailyPlan>('/api/insights/daily-plan'),
  weeklyGoal: () => get<WeeklyGoal>('/api/insights/weekly-goal'),
  setWeeklyGoal: (daysPerWeek: number, xpPerWeek: number) => authFetch('/api/insights/weekly-goal', {
    method: 'PUT',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ days_per_week: daysPerWeek, xp_per_week: xpPerWeek }),
  }).then(r => json<WeeklyGoal>(r)),
  year: (year?: number) => get<YearReview>(`/api/insights/year${year ? `?year=${year}` : ''}`),
  nudges: () => get<Nudges>('/api/insights/nudges'),
}
