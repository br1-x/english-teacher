import assert from 'node:assert/strict'
import test from 'node:test'
import { firstOpenLine, pendingQuestion } from '../src/features/grammar/story-flow.ts'

const story = {
  lines: [1, 2, 3, 4, 5, 6].map(id => ({ id })),
  questions: [{ id: 1, after_line: 2 }, { id: 2, after_line: 4 }, { id: 3, after_line: 6 }],
}

test('a new story starts at the first line with no pending question', () => {
  assert.equal(firstOpenLine(story, {}), 1)
  assert.equal(pendingQuestion(story, {}, 1), null)
})

test('the story stops at an unanswered question and goes on once it is answered', () => {
  assert.equal(pendingQuestion(story, {}, 2)?.id, 1)
  assert.equal(pendingQuestion(story, { 1: {} }, 3), null)
  assert.equal(pendingQuestion(story, { 1: {} }, 4)?.id, 2)
})

test('a learner resumes after the last answered question, or at the end when all are answered', () => {
  assert.equal(firstOpenLine(story, { 1: {}, 2: {} }), 4)
  assert.equal(firstOpenLine(story, { 1: {}, 2: {}, 3: {} }), 6)
})
