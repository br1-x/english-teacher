import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { TOPIC_FAMILIES, topicFamily } from '../src/components/scenes/topic-family.ts'

function topicIds(): string[] {
  const source = readFileSync(new URL('../../backend/services/grammar_course.py', import.meta.url), 'utf8')
  const syllabus = source.slice(source.indexOf('SYLLABUS = {'), source.indexOf('TOPICS = '))
  const ids: string[] = []
  let level = ''
  for (const line of syllabus.split('\n')) {
    const levelMatch = line.match(/'(A1|A2|B1|B2|C1)': \[/)
    if (levelMatch) level = levelMatch[1]!.toLowerCase()
    for (const [, slug] of line.matchAll(/\('([a-z0-9-]+)', '/g)) ids.push(`${level}-${slug}`)
  }
  return ids
}

test('every grammar topic gets its own animated scene family', () => {
  const ids = topicIds()
  assert.equal(ids.length, 101)
  const generic = ids.filter(id => topicFamily(id) === 'generic')
  assert.deepEqual(generic, [], 'add a pattern for these topics in topic-family.ts')
})

test('families are spread out and specific rules win', () => {
  const used = new Set(topicIds().map(topicFamily))
  assert.ok(used.size >= 16, `only ${used.size} families in use`)
  for (const family of used) assert.ok(TOPIC_FAMILIES.includes(family))
  assert.equal(topicFamily('b1-passive-modals'), 'passive')
  assert.equal(topicFamily('b1-indirect-questions'), 'reported')
  assert.equal(topicFamily('b2-future-perfect-continuous'), 'future')
  assert.equal(topicFamily('b1-past-perfect'), 'tenses')
  assert.equal(topicFamily('a2-past-simple'), 'past')
  assert.equal(topicFamily('a1-present-questions'), 'questions')
  assert.equal(topicFamily('unknown-topic'), 'generic')
})
