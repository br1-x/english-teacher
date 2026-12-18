import assert from 'node:assert/strict'
import test from 'node:test'
import { statSync } from 'node:fs'
import { GUEST_LESSONS } from '../src/features/guest/lessons.ts'
import { publicQuestion, questionShareData, sharePublicQuestion } from '../src/features/guest/question-sharing.ts'
import { BROKER_LESSON, BROKER_PARTS, BROKER_UPDATE, brokerUpdate } from '../src/features/guest/broker.ts'
import { CONNECTED_SPEECH } from '../src/features/guest/listening.ts'

test('share URLs contain only stable public IDs on the canonical site', () => {
  assert.deepEqual(GUEST_LESSONS.slice(0, 3).map(lesson => lesson.id), ['tabiiy-inglizcha', 'mehmonxonada', 'kuchliroq-javob'])
  assert.equal(questionShareData('tabiiy-inglizcha', 'menga-maqul')!.url, 'https://selfeng.app/question/tabiiy-inglizcha/menga-maqul')
  for (const lesson of GUEST_LESSONS) for (const question of lesson.steps) {
    const data = questionShareData(lesson.id, question.id)!
    const url = new URL(data.url!)
    assert.equal(url.origin, 'https://selfeng.app')
    assert.equal(url.search, '')
    assert.equal(url.hash, '')
    assert.equal(data.text, question.prompt)
    assert.equal(publicQuestion(lesson.id, question.id)?.question, question)
    assert.match(url.pathname, /^\/question\/[a-z0-9-]+\/[a-z0-9-]+$/)
    assert.deepEqual(Object.keys(data).sort(), ['text', 'title', 'url'])
  }
})

test('invalid IDs never resolve to a different question or a private exercise', () => {
  for (const [lesson, question] of [[undefined, undefined], ['missing', 'bron'], ['mehmonxonada', 'menga-maqul'], ['__proto__', 'constructor'], ['tabiiy-inglizcha', '0'], ['tabiiy-inglizcha', '../menga-maqul']]) assert.equal(publicQuestion(lesson, question), null)
  assert.equal(questionShareData('tabiiy-inglizcha', 'missing'), null)
})

test('Web Share gets a specific question; absent/failed sharing falls back to copying', async () => {
  const data = questionShareData('mehmonxonada', 'bron')!
  const calls: unknown[] = []
  assert.equal(await sharePublicQuestion(data, { share: async payload => { calls.push(payload) }, copy: async () => { throw new Error('copy must not run') } }), 'shared')
  assert.deepEqual(calls, [data])
  const copied: string[] = []
  const copy = async (text: string) => { copied.push(text); return true }
  assert.equal(await sharePublicQuestion(data, { copy }), 'copied')
  assert.equal(await sharePublicQuestion(data, { share: async () => { throw new Error('unsupported') }, copy }), 'copied')
  assert.deepEqual(copied, [`${data.text}\n${data.url}`, `${data.text}\n${data.url}`])
  assert.equal(await sharePublicQuestion(data, { copy: async () => false }), 'manual')
  assert.equal(await sharePublicQuestion(data, { copy: async () => { throw new Error('denied') } }), 'manual')
})

test('cancelling a share never silently copies anything', async () => {
  assert.equal(await sharePublicQuestion(questionShareData('kuchliroq-javob', 'sabab')!, {
    share: async () => { throw new DOMException('cancelled', 'AbortError') },
    copy: async () => { throw new Error('must not run') },
  }), 'cancelled')
})

test('broker update distinguishes ETA from appointment and builds only a factual changed-scenario message', () => {
  const original = BROKER_LESSON.steps[0]!
  const accurate = original.choices[original.answer]!.text
  assert.match(accurate, /appointment is at 2:00 pm CT/)
  assert.match(accurate, /latest ETA is 2:40 pm CT/)
  assert.match(accurate, /new appointment has not been confirmed/)
  assert.equal(brokerUpdate([]), null)
  const good = BROKER_PARTS.map(part => part.answer)
  for (let i = 0; i < good.length; i++) {
    const wrong = [...good]; wrong[i] = (wrong[i]! + 1) % 3
    assert.equal(brokerUpdate(wrong), null)
  }
  assert.equal(brokerUpdate(good), BROKER_UPDATE)
  assert.match(BROKER_UPDATE, /don't have a confirmed ETA yet/)
  assert.match(BROKER_UPDATE, /next update by 3:15 pm CT/)
  assert.doesNotMatch(BROKER_UPDATE, /2:40|broke down|new appointment|will arrive/)
})

test('natural sentence and slow phrase are separate small bundled audio files', () => {
  assert.notEqual(CONNECTED_SPEECH.normalSrc, CONNECTED_SPEECH.phraseSrc)
  assert.equal(CONNECTED_SPEECH.phrase, 'Did you')
  assert.match(CONNECTED_SPEECH.sentence, /^Did you /)
  assert.match(CONNECTED_SPEECH.explanation, /\/dʒ\//)
  for (const src of [CONNECTED_SPEECH.normalSrc, CONNECTED_SPEECH.phraseSrc]) {
    const size = statSync(new URL(`../public${src}`, import.meta.url)).size
    assert.ok(size > 1000 && size < 40_000)
  }
})
