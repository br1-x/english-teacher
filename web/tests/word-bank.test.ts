import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answerText, createBank, firstWordHint, isPlaced, place, unplace } from '../src/features/grammar/word-bank.ts'

const tokens = ['went', 'She', 'yesterday', 'goes', 'home', '.']

test('placing and returning tokens keeps pool slots and answer order', () => {
  let bank = createBank(tokens)
  bank = place(bank, 1)
  bank = place(bank, 0)
  bank = place(bank, 0)
  assert.deepEqual(bank.placed, [1, 0])
  assert.ok(isPlaced(bank, 0) && !isPlaced(bank, 3))
  bank = unplace(bank, 0)
  assert.deepEqual(bank.placed, [0])
  assert.equal(place(bank, 99), bank)
  assert.equal(unplace(bank, 5), bank)
})

test('answer text joins words with English punctuation spacing', () => {
  let bank = createBank(tokens)
  for (const index of [1, 0, 4, 2, 5]) bank = place(bank, index)
  assert.equal(answerText(bank), 'She went home yesterday.')
  let contraction = createBank(['She', "doesn't", 'like', 'it', '?'])
  for (const index of [0, 1, 2, 3, 4]) contraction = place(contraction, index)
  assert.equal(answerText(contraction), "She doesn't like it?")
  assert.equal(answerText(createBank(tokens)), '')
})

test('the idle hint points at the single capitalised word still in the pool', () => {
  const bank = createBank(tokens)
  assert.equal(firstWordHint(bank), 1)
  assert.equal(firstWordHint(place(bank, 1)), null)
  assert.equal(firstWordHint(createBank(['I', 'am', 'here'])), null)
  assert.equal(firstWordHint(createBank(['Tom', 'and', 'Anna', 'play'])), null)
})
