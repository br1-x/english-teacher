import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addPick, EMPTY_TOTALS, isHit } from '../src/features/word-games/scoring.ts'
import type { GameRound } from '../src/features/word-games/word-games-api.ts'

const choose: GameRound = { mode: 'choose', prompt: 'a decision', options: ['do', 'make', 'have', 'get'], answer: 1, accept: ['make', 'take'], meaning_uz: 'qaror' }
const typed: GameRound = { mode: 'type', prompt: 'rose', hint: 'i········', accept: ['increased', 'went up'], meaning_uz: 'oshdi' }

test('picked rounds compare the option index, typed rounds any accepted paraphrase', () => {
  assert.equal(isHit(choose, 1), true)
  assert.equal(isHit(choose, 0), false)
  assert.equal(isHit(choose, 'make'), false)
  assert.equal(isHit(typed, ' Went UP '), true)
  assert.equal(isHit(typed, 'grew'), false)
  assert.equal(isHit(typed, 0), false)
})

test('the running score uses the shared combo multiplier and a miss resets the combo', () => {
  let totals = EMPTY_TOTALS
  for (let i = 0; i < 4; i++) totals = addPick(totals, true)
  assert.deepEqual(totals, { score: 10 + 10 + 10 + 20, correct: 4, wrong: 0, combo: 4, bestCombo: 4 })
  totals = addPick(totals, false)
  assert.deepEqual({ combo: totals.combo, bestCombo: totals.bestCombo, wrong: totals.wrong }, { combo: 0, bestCombo: 4, wrong: 1 })
})
