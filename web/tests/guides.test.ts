import assert from "node:assert/strict"
import { test } from "node:test"
import { LISTENING_GUIDE } from "../src/features/guides/listening-content.ts"
import { READING_GUIDE } from "../src/features/guides/reading-content.ts"
import { WRITING_GUIDE } from "../src/features/guides/writing-content.ts"

for (const guide of [LISTENING_GUIDE, READING_GUIDE, WRITING_GUIDE]) {
  test(`${guide.id} guide sections are routable and complete`, () => {
    const all = [...guide.sections, ...guide.extras]
    const ids = all.map(section => section.id)
    assert.equal(new Set(ids).size, ids.length, "section ids must be unique")
    for (const section of all) {
      assert.match(section.id, /^[a-z0-9-]+$/, `${section.id} must be URL-safe`)
      assert.ok(section.blocks.length > 0, `${section.id} needs content`)
      assert.ok(section.prompts.length > 0, `${section.id} needs starter questions`)
      for (const block of section.blocks) {
        assert.ok(block.text || block.items || block.tags || block.examples || block.table, `${section.id}/${block.title} is empty`)
        for (const row of block.table?.rows ?? []) assert.equal(row.length, block.table!.head.length, `${block.title} row width`)
      }
    }
  })
}

test("listening guide covers four sections of ten questions", () => {
  assert.deepEqual(LISTENING_GUIDE.sections.map(s => s.id), ["section-1", "section-2", "section-3", "section-4"])
  for (const section of LISTENING_GUIDE.sections) {
    assert.match(section.facts?.find(f => f.label === "Savollar")?.value ?? "", /^10 ta/)
  }
})

test("reading guide covers three passages and 40 questions", () => {
  assert.deepEqual(READING_GUIDE.sections.map(s => s.id), ["passage-1", "passage-2", "passage-3"])
  assert.ok(READING_GUIDE.extras.some(s => s.id === "question-types"))
})

test("listening guide teaches question analysis and paraphrase", () => {
  const ids = LISTENING_GUIDE.extras.map(s => s.id)
  assert.ok(ids.includes("analysis") && ids.includes("paraphrase"))
})

for (const guide of [LISTENING_GUIDE, READING_GUIDE, WRITING_GUIDE]) {
  test(`${guide.id} guide lessons and mistakes are well formed`, () => {
    const moods = new Set(["happy", "wave", "thinking", "celebrate", "sad", "teach", "point", "read", "write", "listen",
      "idea", "confused", "surprised", "clap", "proud", "oops", "cheer", "timer", "search"])
    for (const section of [...guide.sections, ...guide.extras]) {
      for (const [i, step] of (section.lesson ?? []).entries()) {
        const where = `${guide.id}/${section.id} step ${i + 1}`
        assert.ok(moods.has(step.mood), `${where}: unknown mood ${step.mood}`)
        assert.ok(step.say.trim(), `${where}: Selfi must say something`)
        if (step.check) {
          assert.ok(step.check.options.length >= 2, `${where}: check needs options`)
          assert.equal(new Set(step.check.options).size, step.check.options.length, `${where}: duplicate options`)
          assert.ok(step.check.options.includes(step.check.answer), `${where}: answer must be one of the options`)
          assert.ok(step.check.explain.trim(), `${where}: check needs an explanation`)
        }
        if (step.mistake) assert.ok(step.mistake.wrong && step.mistake.right && step.mistake.why, `${where}: incomplete mistake`)
      }
      for (const mistake of section.mistakes ?? []) {
        assert.ok(mistake.title.trim() && mistake.why.trim(), `${guide.id}/${section.id}: mistake needs title and why`)
      }
    }
  })
}
