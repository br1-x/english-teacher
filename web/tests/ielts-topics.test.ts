import assert from "node:assert/strict"
import { test } from "node:test"
import { IELTS_TOPICS } from "../src/features/vocabulary/ielts-topics.ts"
import { sectionFor } from "../src/app/sections.ts"

test("IELTS topic sets are complete and unique", () => {
  assert.equal(IELTS_TOPICS.length, 12)
  const ids = IELTS_TOPICS.map(t => t.id)
  assert.equal(new Set(ids).size, ids.length)
  const words = IELTS_TOPICS.flatMap(t => t.words.map(w => w.word.toLowerCase()))
  assert.equal(new Set(words).size, words.length, "a word appears in two topics")
  for (const topic of IELTS_TOPICS) {
    assert.ok(topic.words.length >= 25, `${topic.id} has too few words`)
    for (const w of topic.words) {
      for (const field of ["word", "pos", "uz", "example", "collocation"] as const) assert.ok(w[field].trim(), `${w.word}.${field}`)
      assert.match(w.example, /^[A-Z].*[.!?]$/, `${w.word} example must be a full sentence`)
      if (w.ipa) assert.match(w.ipa, /^\/.+\/$/, `${w.word} IPA must be in slashes`)
    }
  }
})

test("routes map to their section colour", () => {
  assert.equal(sectionFor("/today"), "today")
  assert.equal(sectionFor("/learn/reading/passage-1"), "learn")
  assert.equal(sectionFor("/grammar/handbook/a1-be"), "learn")
  assert.equal(sectionFor("/grammar-test"), "practise")
  assert.equal(sectionFor("/game"), "practise")
  assert.equal(sectionFor("/mistakes"), "profile")
  assert.equal(sectionFor("/league"), "profile")
  assert.equal(sectionFor("/admin"), "profile")
})
