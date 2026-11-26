/** Drill quality API: learners flag faulty grammar drills; admins review, regenerate or dismiss. */
import { authFetch } from './auth-fetch.ts'
import { ApiError } from './client.ts'

export type DrillReportReason = 'translation' | 'answer' | 'meaningless' | 'other'

export interface DrillReportGroup {
  topic_id: string
  title: string
  level: string | null
  drill_key: string
  /** The drill as the learner saw it, including its answer (admins only). */
  drill: {
    id: number; kind: string; answer?: string; explanation_uz?: string
    prompt_uz?: string; options?: string[]; translation_uz?: string; tokens?: string[]
    sentence?: string; hint?: string; alternatives?: string[]
    /** listen, spot and translate drills */
    audio_text?: string; correction?: string; source_uz?: string
    /** story lines (kind story_line) */
    speaker?: string; text_en?: string; text_uz?: string
  }
  /** 'local' drills come from the lesson theory; regenerating only replaces AI drills. 'story': a grammar story. */
  source: 'ai' | 'local' | 'story'
  /** False when the cached lesson no longer has this drill (already regenerated). */
  in_cache: boolean
  count: number
  reasons: Partial<Record<DrillReportReason, number>>
  comments: string[]
  last_reported: string | null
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

export const drillReports = {
  report: (topicId: string, body: { attempt_id: string; drill_id: number; reason: DrillReportReason; comment: string }) =>
    call<{ ok: true }>(`/api/grammar/${encodeURIComponent(topicId)}/drill/report`, body),
  list: () => call<{ groups: DrillReportGroup[] }>('/api/admin/drill-reports'),
  regenerate: (topicId: string) =>
    call<{ topic_id: string; drills: number; resolved: number }>(`/api/admin/drill-reports/${encodeURIComponent(topicId)}/regenerate`, {}),
  storyReport: (topicId: string, body: { attempt_id: string; target: 'line' | 'question'; item_id: number; reason: DrillReportReason; comment: string }) =>
    call<{ ok: true }>(`/api/grammar/${encodeURIComponent(topicId)}/story/report`, body),
  regenerateStory: (topicId: string) =>
    call<{ topic_id: string; lines: number; questions: number; resolved: number }>(`/api/admin/drill-reports/${encodeURIComponent(topicId)}/regenerate-story`, {}),
  dismiss: (topicId: string, drillKey: string) =>
    call<{ topic_id: string; resolved: number }>(`/api/admin/drill-reports/${encodeURIComponent(topicId)}/dismiss`, { drill_key: drillKey }),
}
