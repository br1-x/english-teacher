import { get, post, type Answers, type QuestionResult, type ReadingTestSummary } from '../reading-bank/reading-bank-api.ts'

export type DrillKind = 'tfng' | 'ynng' | 'headings' | 'multiple_choice' | 'gap_fill' | 'matching_information'
  | 'matching_features' | 'sentence_endings' | 'short_answer'

export interface DrillKindStat { kind: DrillKind; label: string; drills: number; done: number; correct: number; total: number }

export interface Drill {
  id: string
  kind: DrillKind
  kind_label: string
  test_id: string
  test_label: string
  part: number
  title: string
  passage_html: string
  questions_html: string
  questions: number[]
  source_name: string
  source_url: string
  remaining: number
}

export interface DrillResult {
  id: number
  drill_id: string
  kind: DrillKind
  answers: Answers
  duration_seconds: number
  xp_awarded: number
  results: Record<string, QuestionResult>
  correct: number
  total: number
}

export interface SkimQuestion { question: string; options: string[] }
export interface SkimResult extends SkimQuestion { answer: number; pick: number | null; correct: boolean; explanation_uz: string }
export interface SkimState {
  session: string
  test_id: string
  label: string
  source_name: string
  source_url: string
  read_seconds: number
  seconds_left: number
  questions: SkimQuestion[]
  submitted: boolean
  /** Only while the reading window is open, and again after submitting. */
  passage_html?: string
  title?: string
  results?: SkimResult[]
  correct?: number
  total?: number
  xp_awarded?: number
}

export interface WeeklyRow { rank: number; name: string; correct: number; total: number; band: number | null; duration_seconds: number; is_me: boolean }
export interface WeeklyBoard {
  week: string
  week_start: string
  week_end: string
  days_left: number
  test: ReadingTestSummary | null
  rows: WeeklyRow[]
  participants: number
  me: WeeklyRow | null
}

export interface ChallengeSide {
  name: string | null
  finished: boolean
  correct?: number
  total?: number
  band?: number | null
  duration_seconds?: number
  /** Question number -> right or wrong; shown once both sides finished. */
  questions?: Record<string, boolean>
}
export interface ReadingChallenge {
  id: string
  role: 'creator' | 'friend' | 'guest'
  test: ReadingTestSummary
  expired: boolean
  created_at: string
  me: ChallengeSide
  rivals: ChallengeSide[]
  friends: number
  win_xp: number
}

const path = encodeURIComponent

export const extrasApi = {
  drillKinds: () => get<{ kinds: DrillKindStat[] }>('/api/reading-drills'),
  nextDrill: (kind: DrillKind, exclude?: string) =>
    get<Drill>(`/api/reading-drills/kind/${kind}/next${exclude ? `?exclude=${path(exclude)}` : ''}`),
  submitDrill: (id: string, attempt: string, answers: Answers, durationSeconds: number) =>
    post<DrillResult>(`/api/reading-drills/${path(id)}/submit`, { attempt, answers, duration_seconds: durationSeconds }),

  skimStart: (session: string) => post<SkimState>('/api/skimming/start', { session }),
  skimSubmit: (session: string, picks: (number | null)[]) => post<SkimState>(`/api/skimming/${path(session)}/submit`, { picks }),

  weekly: () => get<WeeklyBoard>('/api/reading-weekly'),

  challenges: () => get<{ challenges: ReadingChallenge[] }>('/api/reading-challenges'),
  challenge: (id: string) => get<ReadingChallenge>(`/api/reading-challenges/${path(id)}`),
  createChallenge: (attemptId: number) => post<ReadingChallenge>('/api/reading-challenges', { attempt_id: attemptId }),
  joinChallenge: (id: string) => post<ReadingChallenge>(`/api/reading-challenges/${path(id)}/join`),
}

/** Public web link: the APK runs on https://localhost, so it must point at the real site. */
export function challengeLink(id: string, base: string = (import.meta.env?.VITE_API_BASE as string | undefined) || globalThis.location?.origin || '') {
  return `${base.replace(/\/$/, '')}/practise/reading-challenge/${encodeURIComponent(id)}`
}
