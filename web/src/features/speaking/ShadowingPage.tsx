import { useEffect, useRef, useState } from 'react'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { Mascot, MascotBubble } from '../../components/mascot/Mascot.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useTts } from '../tts/useTts.ts'
import { attemptId } from '../gamification/MistakesPage.tsx'
import { shadowingApi, type ShadowingResult, type ShadowingSet } from './speaking-api.ts'
import { clock, Meter, MicButton, micBlocked, MicHelp } from './speaking-ui.tsx'
import { PronunciationPanel } from './Pronunciation.tsx'
import { useRecorder } from './useRecorder.ts'
import '../shared/play.css'

const LEVELS = ['A2', 'B1', 'B2', 'C1']

function accuracyColor(value: number) {
  return value >= 85 ? '#58cc02' : value >= 60 ? '#ffc800' : '#ff9600'
}

function Drill({ set, speeds, maxSeconds, pass, onBack, onScore }: {
  set: ShadowingSet; speeds: { id: string; label: string; rate: string }[]; maxSeconds: number; pass: number
  onBack: () => void; onScore: (index: number, accuracy: number) => void
}) {
  const [index, setIndex] = useState(() => Math.max(0, set.sentences.findIndex(s => (s.best ?? 0) < pass)))
  const [speed, setSpeed] = useState(speeds[0]?.rate ?? '+0%')
  const [hidden, setHidden] = useState(false)
  const [result, setResult] = useState<ShadowingResult | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recorder = useRecorder(maxSeconds)
  const tts = useTts()
  const key = useRef(attemptId())
  const sentence = set.sentences[index]!
  const voiceKey = `shadow-${set.id}-${index}-${speed}`
  const recordingNow = recorder.status === 'recording'

  const listen = () => void tts.speak(sentence.text, voiceKey, speed)
  function go(next: number) {
    tts.stop(); recorder.discard(); setResult(null); setError(null)
    key.current = attemptId()
    setIndex(next)
  }

  async function send() {
    if (!recorder.recording) return
    setSending(true); setError(null)
    try {
      const scored = await shadowingApi.submit(set.id, index, key.current, recorder.recording.blob)
      setResult(scored)
      onScore(index, scored.accuracy)
      if (scored.accuracy >= pass) celebrate('correct')
      if (scored.xp_awarded) { toast(`+${scored.xp_awarded} XP`, 'success', '⚡'); notifyProgress() }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setSending(false) }
  }

  const recorded = recorder.recording
  useEffect(() => {
    if (recorded && !result) void send()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per recording
  }, [recorded])

  const stopVoice = tts.stop
  useEffect(() => { if (recordingNow) stopVoice() }, [recordingNow, stopVoice])

  function retry() {
    recorder.discard(); setResult(null); setError(null)
    key.current = attemptId()
  }

  return <div className="animate-rise mx-auto max-w-xl space-y-5 pb-10">
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="text-sm font-bold text-mist-500 hover:text-mist-300" onClick={onBack}>← Toʼplamlar</button>
        <span className="rounded-full bg-mist-50/6 px-3 py-1 text-[11px] font-black text-mist-400">{set.emoji} {set.title} · {index + 1}/{set.sentences.length}</span>
      </div>
      <div className="flex gap-1.5" aria-hidden="true">
        {set.sentences.map(item => <span key={item.index} className="h-2.5 flex-1 rounded-full"
          style={{ background: item.index === index ? 'var(--color-brand-400)' : item.best !== null ? accuracyColor(item.best) : 'rgb(127 127 127 / .2)' }} />)}
      </div>
    </div>

    <MascotBubble mood={recordingNow ? 'listen' : result ? (result.accuracy >= pass ? 'celebrate' : 'teach') : 'point'} size={72} variant={recordingNow ? 'thought' : 'speech'}>
      <p className="text-sm font-bold text-mist-200">{recordingNow ? 'Takrorlang — ohangi va urgʼusiga eʼtibor bering.' : result
        ? (result.accuracy >= pass ? 'Ajoyib! Keyingi gapga oʼting yoki tezroq tezlikda sinab koʼring.' : 'Yaxshi urinish! Qizil soʼzlarni yana bir bor eshitib, takrorlang.')
        : 'Avval eshiting, soʼng xuddi shunday takrorlang.'}</p>
    </MascotBubble>

    <div className="play-card space-y-4 p-5">
      <div role="radiogroup" aria-label="Tezlik" className="grid grid-cols-3 gap-2">
        {speeds.map(item => <button key={item.id} type="button" role="radio" aria-checked={speed === item.rate} onClick={() => setSpeed(item.rate)}
          className={`rounded-xl border-2 px-2 py-1.5 text-xs font-black transition ${speed === item.rate ? 'border-brand-400 bg-brand-500/12 text-brand-200' : 'border-line/15 text-mist-400'}`}>{item.label}</button>)}
      </div>
      <div className="min-h-20 text-center">
        {result
          ? <p className="text-xl font-black leading-relaxed">
            {result.words.map((word, position) => <span key={position} className={word.ok ? 'text-ok-400' : 'text-danger-400 underline decoration-wavy decoration-2 underline-offset-4'}>{word.text} </span>)}
          </p>
          : hidden
            ? <p className="py-4 text-sm font-bold text-mist-500">🙈 Matn yashirilgan — faqat eshitib takrorlang</p>
            : <p className="text-xl font-black leading-relaxed text-mist-50">{sentence.text}</p>}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button type="button" className="play-btn" data-tone="brand" onClick={listen} disabled={recordingNow}>
          {tts.loadingKey === voiceKey ? '⏳' : tts.speakingKey === voiceKey ? '⏹️' : '🔊'} Tinglash</button>
        {!result && <button type="button" className="play-chip" onClick={() => setHidden(!hidden)}>{hidden ? '👁️ Matnni koʼrsatish' : '🙈 Yashirish'}</button>}
      </div>
    </div>

    {micBlocked(recorder.status)
      ? <MicHelp status={recorder.status} onRetry={() => void recorder.start()} />
      : result
        ? <div className="space-y-4">
          <div className="play-card play-pop flex items-center gap-4 p-4">
            <p className="text-5xl font-black tabular-nums" style={{ color: accuracyColor(result.accuracy) }}>{result.accuracy}%</p>
            <div className="min-w-0 text-sm">
              <p className="font-black text-mist-100">{result.accuracy >= pass ? 'Zoʼr takrorladingiz!' : 'Yana bir urinish'}</p>
              {result.missed.length > 0 && <p className="text-xs font-semibold text-mist-400">Tushib qolgan: <span className="text-danger-400">{result.missed.join(', ')}</span></p>}
              {result.extra.length > 0 && <p className="text-xs font-semibold text-mist-500">Ortiqcha eshitildi: {result.extra.join(', ')}</p>}
              <p className="mt-1 text-[11px] text-mist-600">Siz: “{result.transcript}”</p>
            </div>
          </div>
          {result.pronunciation && result.pronunciation.unclear.length > 0 && <PronunciationPanel unclear={result.pronunciation.unclear}
            tips={result.pronunciation.tips} words={result.pronunciation.words} source={result.pronunciation.source} tts={tts} idPrefix={voiceKey} />}
          <div className="grid gap-3 sm:grid-cols-2">
            {index + 1 < set.sentences.length
              ? <button type="button" className="play-btn" onClick={() => go(index + 1)}>Keyingi gap →</button>
              : <button type="button" className="play-btn" onClick={onBack}>Toʼplam tugadi 🎉</button>}
            <button type="button" className="play-btn" data-tone="ghost" onClick={retry}>🔁 Qayta urinish</button>
          </div>
        </div>
        : <div className="play-card space-y-3 p-5 text-center">
          {sending ? <div role="status" className="space-y-2 py-2">
            <Mascot mood="thinking" size={64} className="mx-auto" />
            <p className="text-sm font-black text-mist-50">Solishtirilmoqda…</p>
          </div> : error ? <div className="space-y-3">
            <ErrorBox message={error} />
            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" className="play-btn" onClick={() => void send()}>Qayta yuborish</button>
              <button type="button" className="play-btn" data-tone="ghost" onClick={retry}>🔁 Qayta yozish</button>
            </div>
          </div> : <>
            <Meter level={recorder.level} active={recordingNow} />
            <MicButton size="md" recording={recordingNow} disabled={recorder.status === 'requesting'} onClick={() => recordingNow ? recorder.stop() : void recorder.start()} />
            <p className="text-sm font-bold text-mist-400">{recordingNow ? `${clock(recorder.seconds)} · tugatgach toʼxtating` : 'Bosing va gapni takrorlang'}</p>
          </>}
        </div>}
    <div className="flex justify-between text-xs font-bold">
      <button type="button" className="text-mist-500 disabled:opacity-40" disabled={index === 0} onClick={() => go(index - 1)}>← Oldingi</button>
      <button type="button" className="text-mist-500 disabled:opacity-40" disabled={index + 1 >= set.sentences.length} onClick={() => go(index + 1)}>Oʼtkazib yuborish →</button>
    </div>
  </div>
}

export function ShadowingPage() {
  const data = useAsync(() => shadowingApi.sets(), [])
  const [level, setLevel] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [scores, setScores] = useState<Record<string, number>>({})

  if (data.state.kind === 'loading') return <div className="mx-auto max-w-2xl space-y-3"><Skeleton className="h-24 rounded-3xl" />{[0, 1, 2].map(i => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
  if (data.state.kind === 'error') return <ErrorBox message={data.state.message} onRetry={data.reload} />
  const { sets, speeds, max_seconds: maxSeconds, pass_accuracy: pass } = data.state.data
  // Scores from this visit raise the stored best without reloading the list.
  const withScores = sets.map(set => ({ ...set, sentences: set.sentences.map(s => {
    const local = scores[`${set.id}:${s.index}`]
    return local === undefined ? s : { ...s, best: Math.max(s.best ?? 0, local) }
  }) }))
  const open = withScores.find(set => set.id === openId)
  if (open) {
    return <Drill key={open.id} set={open} speeds={speeds} maxSeconds={maxSeconds} pass={pass} onBack={() => setOpenId(null)}
      onScore={(index, accuracy) => setScores(old => ({ ...old, [`${open.id}:${index}`]: Math.max(old[`${open.id}:${index}`] ?? 0, accuracy) }))} />
  }
  const shown = level ? withScores.filter(set => set.level === level) : withScores
  return <div className="animate-rise mx-auto max-w-2xl space-y-5 pb-10">
    <MascotBubble mood="listen" size={88}>
      <p className="text-lg font-black text-mist-50">Shadowing — eshiting va takrorlang</p>
      <p className="mt-1 text-sm font-semibold text-mist-400">Native ovozdagi gapni tinglang, keyin xuddi shunday ohang va tezlikda takrorlang. Selfi qaysi soʼzlar tushib qolganini koʼrsatadi.</p>
    </MascotBubble>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Daraja">
      <button type="button" onClick={() => setLevel(null)} className={`play-chip ${level === null ? 'border-brand-400 text-brand-200' : ''}`}>Hammasi</button>
      {LEVELS.map(item => <button key={item} type="button" onClick={() => setLevel(item)} className={`play-chip ${level === item ? 'border-brand-400 text-brand-200' : ''}`}>{item}</button>)}
    </div>
    <div className="grid gap-2.5 sm:grid-cols-2">
      {shown.map((set, position) => {
        const done = set.sentences.filter(s => (s.best ?? 0) >= pass).length
        return <button key={set.id} type="button" onClick={() => setOpenId(set.id)}
          className="play-card play-pop flex items-center gap-3 p-3.5 text-left transition hover:-translate-y-0.5" style={{ animationDelay: `${position * 50}ms` }}>
          <span className="play-icon" aria-hidden="true">{set.emoji}</span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2"><span className="text-sm font-black text-mist-50">{set.title}</span>
              <span className="rounded-md bg-brand-500/15 px-1.5 py-px text-[10px] font-black text-brand-300">{set.level}</span></span>
            <span className="mt-1.5 block play-bar !h-2"><i style={{ width: `${(done / set.sentences.length) * 100}%` }} /></span>
            <span className="mt-1 block text-[11px] font-bold text-mist-500">{done}/{set.sentences.length} gap oʼzlashtirildi</span>
          </span>
        </button>
      })}
    </div>
  </div>
}
