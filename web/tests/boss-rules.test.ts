import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bossHealth, bossLevel } from '../src/features/grammar/boss-rules.ts'

test('beating the Boss means reaching the server pass rule', () => {
  // A 12-question checkpoint at 80% needs 10 correct answers (9.6 rounds up).
  assert.equal(bossHealth(12, 80), 10)
  assert.equal(bossHealth(20, 80), 16)
  assert.equal(bossHealth(5, 80), 4)
  assert.equal(bossHealth(0, 80), 1)
  for (const total of [5, 12, 13, 20]) {
    const need = bossHealth(total, 80)
    assert.ok(need / total * 100 >= 80 && (need - 1) / total * 100 < 80)
  }
})

test('the Boss guards the last covered level', () => {
  assert.equal(bossLevel(['A1']), 'A1')
  assert.equal(bossLevel(['A1', 'A2', 'B1']), 'B1')
  assert.equal(bossLevel([]), 'A1')
})
