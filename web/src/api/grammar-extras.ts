/** Grammar mistake review (spaced repetition), topic mastery crowns and the weekly lesson summary. */
import { authFetch } from './auth-fetch.ts'
import { ApiError, type GrammarDrill, type GrammarDrillFeedback, type GrammarPracticeProgress } from './client.ts'
import type { HeartsState } from './economy.ts'

export interface TopicMastery {
  crowns: number
  max: number
  /** Not practised for 14+ days: shown as zaiflashgan until a practice session. */
  cracked: boolean
  days_idle: number | null
  practiced_on: string | null
  /** Accuracy (%) one session needs for the next crown; null at five crowns. */
  next_accuracy: number | null
}

export interface ReviewOverview {
  due: number
  scheduled: number
  next_due_on: string | null
  intervals: number[]
  session_size: number
}

export type ReviewItem = GrammarDrill & { topic_id: string; topic_title: string | null }

export interface ReviewSession extends Partial<ReviewOverview> {
  /** null when nothing is due. */
  attempt_id: string | null
  items: ReviewItem[]
  progress: GrammarPracticeProgress
  drill_feedback: Record<string, GrammarDrillFeedback>
  finished: boolean
}

export type ReviewAnswer = GrammarDrillFeedback & { progress: GrammarPracticeProgress; hearts: HeartsState }

export interface ReviewResult extends ReviewOverview {
  correct: number
  total: number
  percent: number
  perfect: boolean
  xp_awarded: number
  crowns: { topic_id: string; title: string; before: number; after: number }[]
  crowns_gained: number
}

export interface WeeklyDay { date: string; lessons: number; minutes: number; goal_met: boolean | null }

export interface WeeklySummary {
  week_start: string
  lessons: number
  /** Finished grammar stories (they count as practice sessions). */
  stories?: number
  reviews: number
  sessions: number
  accuracy: number | null
  crowns_gained: number
  perfect_lessons: number
  best_day: { date: string; lessons: number } | null
  days: WeeklyDay[]
  daily_goal_minutes: number
  goal_days_met: number
  perfect_week: boolean
  on_track: boolean
  last_week_perfect: boolean
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const response = await authFetch(path, body === undefined ? { headers: { Accept: 'application/json' } } : {
    method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`
    try {
      const data: unknown = await response.json()
      if (data && typeof data === 'object' && 'detail' in data && typeof data.detail === 'string') message = data.detail
    } catch { /* not JSON */ }
    throw new ApiError(message, response.status)
  }
  return await response.json() as T
}

export interface StoryLine { id: number; speaker: string; text_en: string; text_uz: string }
export interface StoryQuestion { id: number; after_line: number; prompt_uz: string; options: string[] }
export interface StoryFeedback { correct: boolean; given: string; answer: string; explanation_uz: string }
export interface GrammarStoryView {
  attempt_id: string
  topic_id: string
  topic_title: string
  level: string
  story: { title_uz: string; setting_uz: string; lines: StoryLine[]; questions: StoryQuestion[] }
  /** First answers by question id; only the first answer counts. */
  answers: Record<string, StoryFeedback>
  done: boolean
  xp: number
}
export type StoryAnswerResult = StoryFeedback & { done: boolean; xp: number; correct_count: number }

export const grammarExtrasApi = {
  reviewOverview: () => call<ReviewOverview>('/api/grammar/review'),
  reviewStart: () => call<ReviewSession>('/api/grammar/review/start', {}),
  reviewAnswer: (attemptId: string, itemId: number, answer: string) =>
    call<ReviewAnswer>(`/api/grammar/review/${encodeURIComponent(attemptId)}/answer`, { item_id: itemId, answer }),
  reviewFinish: (attemptId: string) => call<ReviewResult>(`/api/grammar/review/${encodeURIComponent(attemptId)}/finish`, {}),
  mastery: () => call<{ topics: Record<string, TopicMastery>; cracked: string[]; max: number }>('/api/grammar/mastery'),
  weekly: () => call<WeeklySummary>('/api/grammar/weekly'),
  story: (topicId: string) => call<GrammarStoryView>(`/api/grammar/${encodeURIComponent(topicId)}/story`, {}),
  storyAnswer: (topicId: string, attemptId: string, questionId: number, answer: string) =>
    call<StoryAnswerResult>(`/api/grammar/${encodeURIComponent(topicId)}/story/answer`, { attempt_id: attemptId, question_id: questionId, answer }),
}
