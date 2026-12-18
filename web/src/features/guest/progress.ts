import { GUEST_LESSONS, guestLesson } from './lessons.ts'

export const GUEST_PROGRESS_KEY = 'selfeng-guest-lessons:v1'
export interface LessonProgress { step: number; choice: number | null; completed: boolean }
export interface GuestProgress { version: 1; lessons: Record<string, LessonProgress> }
export const freshLesson = (): LessonProgress => ({ step: 0, choice: null, completed: false })
export const freshProgress = (): GuestProgress => ({ version: 1, lessons: {} })
type Store = Pick<Storage, 'getItem' | 'setItem'>

/** Guest state has its own namespace and is never submitted to account APIs. */
export function readGuestProgress(store: Store): GuestProgress {
  try {
    const raw = JSON.parse(store.getItem(GUEST_PROGRESS_KEY) ?? 'null')
    if (raw?.version !== 1 || !raw.lessons || typeof raw.lessons !== 'object') return freshProgress()
    const result = freshProgress()
    for (const lesson of GUEST_LESSONS) {
      const saved = raw.lessons[lesson.id]
      if (!saved || !Number.isInteger(saved.step) || saved.step < 0 || saved.step > lesson.steps.length) continue
      const step = lesson.steps[saved.step]
      const choice = step && Number.isInteger(saved.choice) && saved.choice >= 0 && saved.choice < step.choices.length ? saved.choice as number : null
      result.lessons[lesson.id] = { step: saved.step, choice, completed: saved.completed === true || saved.step === lesson.steps.length }
    }
    return result
  } catch { return freshProgress() }
}

export function saveGuestProgress(store: Store, progress: GuestProgress): boolean {
  try { store.setItem(GUEST_PROGRESS_KEY, JSON.stringify(progress)); return true } catch { return false }
}

/** All lessons are open; advancing requires the current question's correct answer. */
export function updateLesson(progress: GuestProgress, id: string, action: { type: 'choose'; choice: number } | { type: 'retry' | 'next' | 'restart' }): GuestProgress {
  const lesson = guestLesson(id)
  if (!lesson) return progress
  const current = progress.lessons[id] ?? freshLesson()
  const question = lesson.steps[current.step]
  let next = current
  if (action.type === 'restart') next = { ...freshLesson(), completed: current.completed }
  if (question) {
    if (action.type === 'choose' && current.choice === null && Number.isInteger(action.choice) && action.choice >= 0 && action.choice < question.choices.length) next = { ...current, choice: action.choice }
    if (action.type === 'retry' && current.choice !== question.answer) next = { ...current, choice: null }
    if (action.type === 'next' && current.choice === question.answer) {
      const step = current.step + 1
      next = { step, choice: null, completed: current.completed || step === lesson.steps.length }
    }
  }
  return next === current ? progress : { version: 1, lessons: { ...progress.lessons, [id]: next } }
}
