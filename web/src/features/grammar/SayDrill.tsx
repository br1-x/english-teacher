import { useEffect, useRef } from 'react'
import type { GrammarDrill, GrammarDrillFeedback } from '../../api/client.ts'
import { useRecorder } from '../speaking/useRecorder.ts'
import { clock, Meter, MicButton, MicHelp, micBlocked, SpeakButton } from '../speaking/speaking-ui.tsx'
import { useTts } from '../tts/useTts.ts'
import { LiveLine } from '../speech/LiveLine.tsx'
import { useLiveTranscript } from '../speech/useLiveTranscript.ts'

type SayDrill = Extract<GrammarDrill, { kind: 'say' }>

const MAX_SECONDS = 15

/**
 * Read-aloud drill: the browser records, the server transcribes with the shared Whisper service and
 * grades leniently. «Hozir gapira olmayman» skips without costing a heart.
 */
export function SayPanel({ drill, busy, done, onRecorded, onSkip }: {
  drill: SayDrill; busy: boolean; done: boolean
  onRecorded: (audio: Blob) => void
  onSkip: () => void
}) {
  const recorder = useRecorder(MAX_SECONDS)
  const tts = useTts()
  const live = useLiveTranscript()
  const sent = useRef<Blob | null>(null)
  const recording = recorder.status === 'recording'

  // The recorder also stops itself at the time limit; the live transcript must follow.
  useEffect(() => {
    if (recorder.status !== 'recording' && recorder.status !== 'requesting') void live.stop()
  }, [recorder.status, live.stop])

  // A finished recording is sent once; recording again replaces it.
  useEffect(() => {
    const take = recorder.recording
    if (!take || sent.current === take.blob) return
    sent.current = take.blob
    onRecorded(take.blob)
  }, [recorder.recording, onRecorded])

  return <div className="space-y-5">
    <div className="drill-say">
      <p className="drill-say-text">{drill.sentence}</p>
      {drill.translation_uz && <p className="mt-1 text-sm text-mist-400">{drill.translation_uz}</p>}
      <div className="mt-3"><SpeakButton text={drill.sentence} id={`drill-say-${drill.id}`} tts={tts} label="Namuna" /></div>
    </div>
    {!done && (micBlocked(recorder.status)
      ? <MicHelp status={recorder.status} onRetry={() => void recorder.start()} />
      : <div className="space-y-2 text-center">
        <MicButton size="md" recording={recording} disabled={busy || recorder.status === 'requesting'}
          onClick={() => { tts.stop(); if (recording) { recorder.stop(); void live.stop() } else { void recorder.start(); void live.start() } }} />
        {recording
          ? <><Meter level={recorder.level} active /><p className="text-xs font-bold text-mist-300">{clock(recorder.seconds)} · tugatgach yana bosing</p></>
          : <p className="text-xs font-bold text-mist-400">{busy ? 'Tekshiryapman…' : 'Bosing va gapni oʼqing'}</p>}
        <LiveLine active={recording} status={live.status} progress={live.progress} partial={live.partial} />
      </div>)}
    {!done && <button type="button" className="play-btn w-full" data-tone="ghost" disabled={busy || recording} onClick={onSkip}>
      Hozir gapira olmayman
    </button>}
  </div>
}

/** Which words were heard: green ones were recognised, the rest are worth repeating. */
export function SayResult({ result }: { result: GrammarDrillFeedback }) {
  return <>
    {result.words && <span className="drill-fix-line">
      {result.words.map((word, index) => <span key={index} className={word.ok ? undefined : 'drill-say-miss'}>{word.text}</span>)}
    </span>}
    {result.given && <span className="block text-sm opacity-90">Eshitildi: «{result.given}»</span>}
    {!result.correct && <span className="block">Qizil soʼzlarni aniqroq aytishga harakat qiling.</span>}
    {result.explanation_uz}
  </>
}
