import { APP_URL } from '../../config/links.ts'
import { guestLesson } from './lessons.ts'

/** These IDs are permanent public content IDs, not array offsets or learner/attempt IDs. */
export function publicQuestion(lessonId: string | undefined, questionId: string | undefined) {
  const lesson = guestLesson(lessonId)
  const question = lesson?.steps.find(step => step.id === questionId)
  return lesson && question ? { lesson, question } : null
}

export function questionShareData(lessonId: string, questionId: string): ShareData | null {
  const content = publicQuestion(lessonId, questionId)
  if (!content) return null
  return {
    title: 'SelfENG · Bitta savol',
    text: content.question.prompt,
    url: `${APP_URL}/question/${content.lesson.id}/${content.question.id}`,
  }
}

export type QuestionShareResult = 'shared' | 'copied' | 'cancelled' | 'manual'
export async function sharePublicQuestion(data: ShareData, ports: {
  share?: (data: ShareData) => Promise<unknown>
  copy: (text: string) => Promise<boolean>
}): Promise<QuestionShareResult> {
  if (ports.share) {
    try { await ports.share(data); return 'shared' }
    catch (error) { if (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError') return 'cancelled' }
  }
  try { if (await ports.copy(`${data.text}\n${data.url}`)) return 'copied' } catch { /* manual field remains available */ }
  return 'manual'
}
