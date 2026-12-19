import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import type { GrammarTopic } from '../src/features/guest/guest-content.ts'
import { buildLessonFlow, gradeExercise } from '../src/features/guest/lesson-flow.ts'

const dir = new URL('../public/offline/grammar/', import.meta.url)
const topics = readdirSync(dir).filter(name => name.endsWith('.json') && name !== 'index.json')
  .map(name => JSON.parse(readFileSync(new URL(name, dir), 'utf8')) as GrammarTopic)

test('every bundled grammar topic gives 3-4 cards and at least 3 exercise kinds, 4+ exercises', () => {
  assert.equal(topics.length, 101)
  for (const topic of topics) {
    const flow = buildLessonFlow(topic)
    assert.ok(flow.cards.length >= 3 && flow.cards.length <= 4, `${topic.id} cards=${flow.cards.length}`)
    const kinds = new Set(flow.exercises.map(e => e.kind))
    assert.ok(kinds.size >= 3, `${topic.id} kinds=${[...kinds].join(',')}`)
    assert.ok(flow.exercises.length >= 4, `${topic.id} exercises=${flow.exercises.length}`)
    assert.ok(flow.sample, `${topic.id} has no sample sentence`)
  }
})

test('exercises are graded with the shared quiz rules; the right answer passes and a scrambled order fails', () => {
  for (const topic of topics) {
    for (const exercise of buildLessonFlow(topic).exercises) {
      if (exercise.kind === 'choose') {
        assert.equal(gradeExercise(exercise, exercise.answer), true, `${topic.id} ${exercise.id}`)
        assert.equal(gradeExercise(exercise, exercise.options.find(o => o !== exercise.answer)!), false, `${topic.id} ${exercise.id}`)
      } else if (exercise.kind === 'order') {
        assert.equal(gradeExercise(exercise, exercise.answer), true, `${topic.id} ${exercise.id}`)
        assert.notEqual(exercise.tokens.join(' '), exercise.answer, `${topic.id} ${exercise.id} shuffle is identity`)
        assert.equal(gradeExercise(exercise, exercise.tokens.join(' ')), exercise.tokens.join(' ') === exercise.answer)
      } else {
        assert.equal(gradeExercise(exercise, exercise.answer), true, `${topic.id} ${exercise.id}`)
        assert.ok((exercise.before + exercise.answer + exercise.after).includes(exercise.answer))
        assert.equal(gradeExercise(exercise, 'zzz-wrong'), false)
      }
    }
  }
})

test('lesson flow exposes no answer-key field names beyond the exercise answers the page needs', () => {
  const flow = buildLessonFlow(topics[0]!)
  const json = JSON.stringify(flow)
  assert.equal(json.includes('model_answer'), false)
  assert.equal(json.includes('wrong_index'), false)
})
