import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countdownTitle, examIntensity } from '../src/features/dashboard/exam-intensity.ts'

test('countdown counts whole days before the exam day (server: exam day = 1)', () => {
  assert.equal(countdownTitle(null), 'Imtihon sanangiz qachon?')
  assert.equal(countdownTitle(1), 'Imtihon — bugun!')
  assert.equal(countdownTitle(2), 'Imtihonimga 1 kun qoldi')
  assert.equal(countdownTitle(31), 'Imtihonimga 30 kun qoldi')
  assert.equal(countdownTitle(-3), 'Imtihon sanasi oʼtib ketdi')
})

test('intensity grows as the exam gets closer and never lowers the learner’s own minutes', () => {
  const phases = [400, 120, 45, 15, 4].map(days => examIntensity(days, 30).phase)
  assert.deepEqual(phases, ['foundation', 'steady', 'intensive', 'sprint', 'final'])
  assert.equal(examIntensity(15, 30).minutes, 90)
  assert.equal(examIntensity(15, 150).minutes, 150)
  assert.equal(examIntensity(8, 60).phase, 'final') // 7 days left
  assert.equal(examIntensity(9, 60).phase, 'sprint') // 8 days left
  assert.equal(examIntensity(1, 60).phase, 'today')
  assert.equal(examIntensity(0, 60).phase, 'passed')
  assert.equal(examIntensity(null, 60).phase, 'none')
  for (const days of [3, 20, 60, 150, 300]) assert.ok(examIntensity(days).focus.every(item => item.path.startsWith('/')))
})
