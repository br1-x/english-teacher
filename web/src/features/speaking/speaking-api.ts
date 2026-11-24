import { ApiError } from '../../api/client.ts'
import { authFetch } from '../../api/auth-fetch.ts'

export interface SpeakingTopic { id: string; title: string; emoji: string; questions: { id: string; question: string }[] }
export interface SpeakingTopics { topics: SpeakingTopic[]; max_seconds: number; criteria_labels: Record<string, string> }
export interface SpeakingQuestion { id: string; topic: string; topic_title: string; question: string }

export interface SpeakingFeedback {
  criteria: Record<string, { band: number; comment_uz: string }>
  criteria_labels: Record<string, string>
  overall_band: number
  summary_uz: string
  corrections: { original: string; improved: string; why_uz: string }[]
  sample_answer: string
  useful_phrases: string[]
  signals?: { words: number; duration: number; words_per_minute: number; confidence: number | null }
}

export interface SpeakingAttempt {
  id: number
  question_id: string
  topic: string
  question: string
  transcript: string
  duration_seconds: number
  overall_band: number | null
  bands: Record<string, number | null>
  feedback?: SpeakingFeedback | null
  created_at: string
  xp_awarded?: number
}

export const CRITERIA_ORDER = ['fluency_coherence', 'lexical_resource', 'grammatical_range_accuracy', 'pronunciation'] as const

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

export const speakingApi = {
  topics: () => get<SpeakingTopics>('/api/speaking/topics'),
  question: (topic?: string | null, exclude?: string | null) => {
    const query = new URLSearchParams()
    if (topic) query.set('topic', topic)
    if (exclude) query.set('exclude', exclude)
    return get<SpeakingQuestion>(`/api/speaking/question?${query}`)
  },
  /** Raw audio body; `attempt` makes a retried upload return the stored result. */
  submit: (audio: Blob, questionId: string, attempt: string) =>
    authFetch(`/api/speaking/attempts?question_id=${encodeURIComponent(questionId)}&attempt=${encodeURIComponent(attempt)}`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': audio.type || 'application/octet-stream' },
      body: audio,
    }).then(r => json<SpeakingAttempt>(r)),
  attempts: (limit = 20) => get<{ attempts: SpeakingAttempt[] }>(`/api/speaking/attempts?limit=${limit}`),
  attempt: (id: number) => get<SpeakingAttempt>(`/api/speaking/attempts/${id}`),
}
