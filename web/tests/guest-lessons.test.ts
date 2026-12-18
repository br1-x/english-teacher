import assert from 'node:assert/strict'
import test from 'node:test'
import { GUEST_LESSONS } from '../src/features/guest/lessons.ts'
import { freshProgress, GUEST_PROGRESS_KEY, readGuestProgress, saveGuestProgress, updateLesson } from '../src/features/guest/progress.ts'

class MemoryStore {
  data = new Map<string, string>()
  getItem(key: string) { return this.data.get(key) ?? null }
  setItem(key: string, value: string) { this.data.set(key, value) }
}

test('every public lesson has a complete, explanatory multi-choice path', () => {
  assert.equal(GUEST_LESSONS.length, 4)
  assert.equal(new Set(GUEST_LESSONS.map(lesson => lesson.id)).size, 4)
  for (const lesson of GUEST_LESSONS) {
    assert.ok(lesson.takeaway && lesson.translation && lesson.recap.length >= 2)
    assert.ok(lesson.steps.length >= 3)
    assert.equal(new Set(lesson.steps.map(step => step.id)).size, lesson.steps.length)
    for (const step of lesson.steps) {
      assert.ok(step.choices.length >= 3)
      assert.ok(step.choices[step.answer])
      assert.equal(new Set(step.choices.map(choice => choice.text)).size, step.choices.length)
      assert.ok(step.choices.every(choice => choice.explanation.length > 30))
    }
  }
  assert.ok(GUEST_LESSONS[1]!.steps.every(step => step.dialogue?.length))
})

test('a wrong choice survives refresh, cannot advance and can be retried', () => {
  const lesson = GUEST_LESSONS[0]!
  const wrong = (lesson.steps[0]!.answer + 1) % 3
  let progress = updateLesson(freshProgress(), lesson.id, { type: 'choose', choice: wrong })
  assert.equal(updateLesson(progress, lesson.id, { type: 'next' }), progress)
  assert.equal(updateLesson(progress, lesson.id, { type: 'choose', choice: lesson.steps[0]!.answer }), progress)
  const store = new MemoryStore()
  assert.equal(saveGuestProgress(store, progress), true)
  progress = readGuestProgress(store)
  assert.equal(progress.lessons[lesson.id]?.choice, wrong)
  progress = updateLesson(progress, lesson.id, { type: 'retry' })
  assert.equal(progress.lessons[lesson.id]?.choice, null)
  progress = updateLesson(progress, lesson.id, { type: 'choose', choice: lesson.steps[0]!.answer })
  assert.equal(updateLesson(progress, lesson.id, { type: 'next' }).lessons[lesson.id]?.step, 1)
})

test('all four lessons complete in any order without an account or changing account storage', () => {
  const store = new MemoryStore()
  store.setItem('_selfeng_acc', '{"id":42}')
  let progress = freshProgress()
  for (const lesson of [...GUEST_LESSONS].reverse()) {
    assert.equal(updateLesson(progress, lesson.id, { type: 'next' }), progress)
    for (const step of lesson.steps) {
      progress = updateLesson(progress, lesson.id, { type: 'choose', choice: step.answer })
      saveGuestProgress(store, progress)
      progress = readGuestProgress(store)
      progress = updateLesson(progress, lesson.id, { type: 'next' })
    }
    assert.equal(progress.lessons[lesson.id]?.step, lesson.steps.length)
    assert.equal(progress.lessons[lesson.id]?.completed, true)
    assert.equal(updateLesson(progress, lesson.id, { type: 'next' }), progress)
  }
  saveGuestProgress(store, progress)
  assert.deepEqual(readGuestProgress(store), progress)
  assert.equal(store.getItem('_selfeng_acc'), '{"id":42}')
  assert.deepEqual([...store.data.keys()].sort(), ['_selfeng_acc', GUEST_PROGRESS_KEY].sort())
  const replay = updateLesson(progress, GUEST_LESSONS[0]!.id, { type: 'restart' })
  assert.deepEqual(replay.lessons[GUEST_LESSONS[0]!.id], { step: 0, choice: null, completed: true })
  assert.deepEqual(replay.lessons[GUEST_LESSONS[1]!.id], progress.lessons[GUEST_LESSONS[1]!.id])
})

test('invalid or obsolete storage cannot crash a lesson or select an out-of-range option', () => {
  const store = new MemoryStore()
  for (const raw of ['broken JSON', 'null', '[]', '{"version":2,"lessons":{}}']) {
    store.setItem(GUEST_PROGRESS_KEY, raw)
    assert.deepEqual(readGuestProgress(store), freshProgress())
  }
  const [first, second, third] = GUEST_LESSONS
  store.setItem(GUEST_PROGRESS_KEY, JSON.stringify({ version: 1, lessons: {
    [first!.id]: { step: 999, choice: 0 },
    [second!.id]: { step: 1, choice: 30, completed: 'true' },
    [third!.id]: { step: third!.steps.length, choice: 1 },
    unknown: { step: 1 },
  } }))
  assert.deepEqual(readGuestProgress(store).lessons, {
    [second!.id]: { step: 1, choice: null, completed: false },
    [third!.id]: { step: third!.steps.length, choice: null, completed: true },
  })
  const progress = freshProgress()
  for (const choice of [-1, 3, NaN, 1.5]) assert.equal(updateLesson(progress, first!.id, { type: 'choose', choice }), progress)
  assert.equal(updateLesson(progress, 'unknown', { type: 'next' }), progress)
})

test('storage failures are reported without claiming a successful save', () => {
  const broken = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('quota') } }
  assert.deepEqual(readGuestProgress(broken), freshProgress())
  assert.equal(saveGuestProgress(broken, freshProgress()), false)
})
