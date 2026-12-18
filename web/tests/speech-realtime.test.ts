import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRealtimeRecognizer } from '../src/features/speech/realtime.ts'

// Node has no microphone, WebAssembly-capable Worker or AudioContext, so the factory must fall back to null.
test('realtime recognizer falls back to null without a microphone or workers', async () => {
  assert.equal(await createRealtimeRecognizer(), null)
})

test('realtime recognizer is created when the browser exposes the required APIs', async () => {
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const scope = globalThis as unknown as Record<string, unknown>
  const previous = { Worker: scope.Worker, AudioContext: scope.AudioContext, indexedDB: scope.indexedDB }
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { mediaDevices: { getUserMedia: async () => { throw new Error('not used in this test') } } },
  })
  scope.Worker = class {}
  scope.AudioContext = class {}
  scope.indexedDB = {}
  try {
    const recognizer = await createRealtimeRecognizer()
    assert.ok(recognizer)
    assert.equal(recognizer.kind, 'vosk-web')
  } finally {
    if (navigatorDescriptor) Object.defineProperty(globalThis, 'navigator', navigatorDescriptor)
    else delete (globalThis as { navigator?: unknown }).navigator
    scope.Worker = previous.Worker
    scope.AudioContext = previous.AudioContext
    scope.indexedDB = previous.indexedDB
  }
})
