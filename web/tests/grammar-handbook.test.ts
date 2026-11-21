import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import type { Handbook } from "../src/features/grammar/handbook.ts"
import { searchHandbook } from "../src/features/grammar/handbook.ts"

const raw = readFileSync(new URL("../src/features/grammar/handbook.json", import.meta.url), "utf8")
const book = JSON.parse(raw) as Handbook

test("handbook lists every level in course order with unique ids", () => {
  const ids = book.topics.map(topic => topic.id)
  assert.equal(new Set(ids).size, ids.length)
  assert.ok(book.topics.length >= 90)
  for (const [index, topic] of book.topics.entries()) {
    assert.match(topic.level, /^(A1|A2|B1|B2|C1)$/)
    assert.ok(topic.title && topic.rule, `${topic.id} needs a title and rule`)
    if (index) assert.ok(topic.order > book.topics[index - 1]!.order, "topics are in course order")
  }
  assert.deepEqual([...new Set(book.topics.map(topic => topic.level))], ["A1", "A2", "B1", "B2", "C1"])
})

test("handbook never contains answer keys", () => {
  for (const key of ["answer", "options", "questions", "guided", "discovery", "explanation_uz", "hint_uz", "accepted"]) {
    assert.ok(!raw.includes(`"${key}"`), `${key} must not be bundled`)
  }
})

test("available topics carry real theory", () => {
  const ready = book.topics.filter(topic => topic.available)
  assert.ok(ready.length > 0)
  for (const topic of ready) assert.ok(topic.formula || topic.examples?.length, `${topic.id} has no formula or examples`)
})

test("search matches titles and examples", () => {
  assert.ok(searchHandbook(book.topics, "passive").some(topic => topic.id.includes("passive")))
  assert.equal(searchHandbook(book.topics, "  ").length, book.topics.length)
})
