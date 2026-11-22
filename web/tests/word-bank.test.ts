import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answerText, createBank, firstWordHint, isPlaced, orderFeedback, orderHint, place, sentenceTokens, unplace } from '../src/features/grammar/word-bank.ts'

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

test('a single misplaced block is the only one marked wrong', () => {
  const fb = orderFeedback(['She', 'goes', 'always', 'to', 'school'], 'She always goes to school.')
  assert.equal(fb.learnerOk.filter(ok => !ok).length, 1)
  assert.deepEqual(fb.misplaced.length, 1)
  assert.deepEqual(fb.extra, [])
  assert.deepEqual(fb.missing, [])
  assert.equal(fb.target.filter(t => !t.ok).length, 1)
  assert.match(orderHint(fb).join(' '), /oʼz joyida emas/)
})

test('a distractor used instead of the right word is named with its replacement', () => {
  const fb = orderFeedback(['She', 'go', 'to', 'school'], 'She goes to school')
  assert.deepEqual(fb.learnerOk, [true, false, true, true])
  assert.deepEqual(fb.extra, ['go'])
  assert.deepEqual(fb.missing, ['goes'])
  assert.deepEqual(fb.target.map(t => t.ok), [true, false, true, true])
  assert.deepEqual(orderHint(fb), ['«go» oʼrniga «goes» boʼlishi kerak.'])
})

test('duplicate words, case, curly apostrophes, commas and a final full stop are handled', () => {
  const dup = orderFeedback(['the', 'cat', 'saw', 'The', 'dog'], 'The dog saw the cat')
  assert.equal(dup.extra.length + dup.missing.length, 0, 'same blocks, only the order differs')
  assert.ok(dup.misplaced.length >= 1 && dup.misplaced.length <= 3)
  const quote = orderFeedback(['She', 'doesn’t', 'like', 'it', '.'], "She doesn't like it.")
  assert.deepEqual(quote.learnerOk, [true, true, true, true, true])
  assert.equal(orderHint(quote).length, 0)
  const comma = orderFeedback(['However', 'it', 'rained'], 'However, it rained')
  assert.ok(comma.learnerOk.every(Boolean))
  assert.deepEqual(sentenceTokens('  I   am here. '), ['I', 'am', 'here'])
})

test('left-out words are reported as missing', () => {
  const fb = orderFeedback(['I', 'home'], 'I went home')
  assert.deepEqual(fb.missing, ['went'])
  assert.deepEqual(orderHint(fb), ['«went» tushib qolgan.'])
})
