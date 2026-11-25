import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GrammarDrill } from '../src/api/client.ts'
import { drillEyebrow, drillPrompt, drillReviewPrompt, givenText, isBankDrill } from '../src/features/grammar/drill-kinds.ts'

const drills: GrammarDrill[] = [
  { id: 1, kind: 'choose', prompt_uz: 'Qaysi gap toʼgʼri?', options: ['A.', 'B.'] },
  { id: 2, kind: 'order', translation_uz: 'Men talabaman.', tokens: ['I', 'am', 'a', 'student', 'is'] },
  { id: 3, kind: 'gap', sentence: 'She ___ tall.', hint: '(be)' },
  { id: 4, kind: 'listen', tokens: ['They', 'are', 'here', 'is'], audio_text: 'They are here.' },
  { id: 5, kind: 'spot', sentence: 'My parents is kind.', tokens: ['My', 'parents', 'is', 'kind.'] },
  { id: 6, kind: 'say', sentence: 'My sister is a nurse.', translation_uz: 'Opam hamshira.' },
  { id: 7, kind: 'translate', source_uz: 'Men charchaganman.', tokens: ['I', 'am', 'tired', 'is'] },
]

test('word-bank kinds share the block UI', () => {
  assert.deepEqual(drills.filter(d => isBankDrill(d)).map(d => d.kind), ['order', 'listen', 'translate'])
  assert.equal(isBankDrill(undefined), false)
})

test('every kind has an Uzbek label and prompt with the ʼ apostrophe', () => {
  for (const drill of drills) {
    assert.ok(drillEyebrow(drill).length > 0)
    assert.ok(drillPrompt(drill).length > 0)
    assert.ok(drillReviewPrompt(drill).length > 0)
  }
  const text = drills.map(d => drillEyebrow(d) + drillPrompt(d)).join(' ')
  assert.ok(!/[’‘`]/.test(text))
})

test('listen hides the sentence in the prompt; review and spot answers are readable', () => {
  const listen = drills[3]!
  assert.ok(!drillPrompt(listen).includes('They are here'))
  assert.equal(drillReviewPrompt(listen), 'They are here.')
  assert.equal(drillPrompt(drills[6]!), 'Men charchaganman.')
  assert.equal(givenText(drills[4]!, '2'), 'is')
  assert.equal(givenText(drills[1]!, 'I am a student'), 'I am a student')
})
