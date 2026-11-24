import { ApiError } from '../../api/client.ts'
import { authFetch } from '../../api/auth-fetch.ts'

export type ReadingTestKind = 'passage' | 'full'

export interface ReadingTestSummary {
  id: string
  kind: ReadingTestKind
  label: string
  title: string
  minutes: number
  question_count: number
  source_name: string
  source_url: string
  best?: { correct: number; attempts: number; band: number | null } | null
}

export interface ReadingPart { number: number; title: string; passage_html: string; questions_html: string; questions: number[] }
export interface ReadingTest extends ReadingTestSummary { parts: ReadingPart[]; last_attempt_id: number | null }

export interface Explanation { location: string; evidence: string; why: string; others: string }
export interface QuestionResult { given: string | null; correct: boolean; expected: string; explanation?: Explanation | null }

export interface ReadingResult {
  id: number
  test_id: string
  answers: Answers
  duration_seconds: number
  created_at: string
  xp_awarded: number
  results: Record<string, QuestionResult>
  correct: number
  total: number
  raw40: number
  band: number | null
}

/** Question number -> text/letter; a shared tick list ('11_12_13') -> the chosen letters. */
export type Answers = Record<string, string | string[]>

export async function json<T>(response: Response): Promise<T> {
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

export const get = <T,>(path: string) => authFetch(path, { headers: { Accept: 'application/json' } }).then(r => json<T>(r))
export const post = <T,>(path: string, body?: unknown) => authFetch(path, {
  method: 'POST',
  headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
}).then(r => json<T>(r))

export const readingBankApi = {
  list: () => get<{ source: { name: string; url: string } | null; tests: ReadingTestSummary[] }>('/api/reading-bank'),
  test: (id: string) => get<ReadingTest>(`/api/reading-bank/${encodeURIComponent(id)}`),
  attempt: (id: number) => get<ReadingResult>(`/api/reading-bank/attempts/${id}`),
  submit: (id: string, attempt: string, answers: Answers, durationSeconds: number) =>
    post<ReadingResult>(`/api/reading-bank/${encodeURIComponent(id)}/submit`, { attempt, answers, duration_seconds: durationSeconds }),
}
