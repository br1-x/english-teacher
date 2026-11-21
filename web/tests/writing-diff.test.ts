import assert from "node:assert/strict"
import { test } from "node:test"
import { diffWords } from "../src/features/writing/diff.ts"

const rebuild = (parts: ReturnType<typeof diffWords>, keep: "add" | "del") =>
  parts.filter(p => p.kind === "same" || p.kind === keep).map(p => p.text).join("")

test("word diff reconstructs both texts and marks only changed words", () => {
  const before = "It help poor people and reduce traffic in big city."
  const after = "It helps poor people and reduces traffic in big cities."
  const parts = diffWords(before, after)
  assert.equal(rebuild(parts, "del"), before)
  assert.equal(rebuild(parts, "add"), after)
  assert.deepEqual(parts.filter(p => p.kind === "del").map(p => p.text.trim()), ["help", "reduce", "city."])
  assert.deepEqual(parts.filter(p => p.kind === "add").map(p => p.text.trim()), ["helps", "reduces", "cities."])
})

test("identical and empty texts", () => {
  assert.deepEqual(diffWords("Same text.", "Same text."), [{ kind: "same", text: "Same text." }])
  assert.deepEqual(diffWords("", "New"), [{ kind: "add", text: "New" }])
})
