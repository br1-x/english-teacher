import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { Mascot, MascotBubble, type MascotMood } from '../../components/mascot/Mascot.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useTts } from '../tts/useTts.ts'
import { CRITERIA_ORDER, mockApi, type MockPlanItem, type MockState } from './speaking-api.ts'
import { bandColor, clock, CRITERIA_EN, CRITERIA_NAMES, CueCard, Meter, MicButton, micBlocked, MicHelp, Preparation } from './speaking-ui.tsx'
import { PronunciationPanel } from './Pronunciation.tsx'
import { useRecorder } from './useRecorder.ts'
import '../shared/play.css'

const PART_INFO = [
  { part: 1, emoji: '🎤', title: 'Part 1 · Interview', text: '5 ta savol, 2 mavzu — har biriga 20–40 soniya' },
  { part: 2, emoji: '📝', title: 'Part 2 · Cue card', text: '1 daqiqa tayyorlanish, 1–2 daqiqa nutq' },
  { part: 3, emoji: '💬', title: 'Part 3 · Discussion', text: '4 ta chuqurroq savol — examiner javoblaringizga qarab soʼraydi' },
]

type Stage = 'listen' | 'prep' | 'answer'

function errorText(caught: unknown) {
  return caught instanceof Error ? caught.message : String(caught)
}

/** What the examiner says for one question: the part's introduction, the question and (Part 2) the card. */
function examinerLine(item: MockPlanItem) {
  const card = item.points.length ? ` You should say: ${item.points.join(', ')}.` : ''
  return [item.intro, item.question + card].filter(Boolean).join(' ')
}

function Intro({ onStart, onResume, onRestart, resumeAt, busy, history }: {
  onStart: () => void; onResume?: () => void; onRestart?: () => void; resumeAt: number | null; busy: boolean
  history: { id: number; overall_band: number | null; created_at: string }[]
}) {
  return <div className="animate-rise mx-auto max-w-2xl space-y-5 pb-10">
    <MascotBubble mood="teach" size={96}>
      <p className="eyebrow mb-1 text-mist-500">Toʼliq Speaking imtihoni</p>
      <p className="text-lg font-black text-mist-50">Men examiner boʼlaman — xuddi imtihondagidek</p>
      <p className="mt-1 text-sm font-semibold text-mist-400">Savollarni ovoz bilan beraman, siz toʼxtovsiz javob berasiz. Oxirida 4 mezon boʼyicha band va har bir javobga maslahat.</p>
    </MascotBubble>
    <div className="grid gap-2.5">
      {PART_INFO.map((info, index) => <div key={info.part} className="play-card play-pop flex items-center gap-3 p-3.5" style={{ animationDelay: `${index * 80}ms` }}>
        <span className="play-icon" aria-hidden="true">{info.emoji}</span>
        <span className="min-w-0"><span className="block text-sm font-black text-mist-50">{info.title}</span>
          <span className="text-xs font-semibold text-mist-400">{info.text}</span></span>
      </div>)}
    </div>
    <ul className="play-card space-y-1.5 p-4 text-sm font-bold text-mist-300">
      <li>⏱️ Taxminan 11–14 daqiqa · tinch joy va quloqchin tavsiya etiladi</li>
      <li>🎧 Examiner gapirib boʼlgach, yozuv oʼzi boshlanadi</li>
      <li>💾 Sahifa yopilib qolsa, keyingi savoldan davom etasiz</li>
    </ul>
    {resumeAt !== null && onResume
      ? <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" className="play-btn" onClick={onResume} disabled={busy}>Davom ettirish · {resumeAt + 1}/10</button>
        <button type="button" className="play-btn" data-tone="ghost" onClick={onRestart} disabled={busy}>Yangidan boshlash</button>
      </div>
      : <button type="button" className="play-btn w-full" onClick={onStart} disabled={busy}>{busy ? 'Tayyorlanmoqda…' : 'Imtihonni boshlash'}</button>}
    {history.length > 0 && <section className="space-y-2">
      <h2 className="text-sm font-black uppercase tracking-wide text-mist-500">Oldingi mocklar</h2>
      <ul className="flex flex-wrap gap-2">
        {history.map(item => <li key={item.id} className="play-chip">
          <span className="tabular-nums" style={{ color: bandColor(item.overall_band ?? 0) }}>{item.overall_band?.toFixed(1) ?? '—'}</span>
          <span className="text-[11px] text-mist-500">{item.created_at.slice(5, 10)}</span>
        </li>)}
      </ul>
    </section>}
  </div>
}

function MockResult({ mock, tts, onAgain }: { mock: MockState; tts: ReturnType<typeof useTts>; onAgain: () => void }) {
  const result = mock.result!
  const band = result.overall_band
  const mood: MascotMood = band >= 7 ? 'proud' : band >= 6 ? 'celebrate' : band >= 5 ? 'happy' : 'love'
  const [open, setOpen] = useState<number | null>(null)
  const tips = new Map(result.answers.map(item => [item.index, item]))
  return <div className="animate-rise mx-auto max-w-2xl space-y-4 pb-10">
    <div className="play-card p-6 text-center">
      <Mascot mood={mood} size={110} className="mx-auto" />
      <p className="eyebrow mt-2 text-mist-500">Speaking mock · taxminiy band</p>
      <p className="text-7xl font-black tabular-nums" style={{ color: bandColor(band) }}>{band.toFixed(1)}</p>
      {result.summary_uz && <p className="mx-auto mt-2 max-w-md text-sm font-semibold leading-relaxed text-mist-300">{result.summary_uz}</p>}
      <p className="mt-3 text-[11px] font-bold text-mist-500">
        🗣️ {result.signals.answered} ta javob{result.signals.skipped > 0 && ` · ${result.signals.skipped} ta oʼtkazilgan`} · {clock(result.signals.duration)} nutq · {result.signals.words_per_minute} soʼz/daqiqa
      </p>
    </div>

    <div className="grid gap-3 sm:grid-cols-2">
      {CRITERIA_ORDER.map((key, index) => {
        const value = result.criteria[key]?.band ?? 0
        return <div key={key} className="play-card play-pop space-y-2 p-4" style={{ animationDelay: `${index * 90}ms` }}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-black text-mist-100">{CRITERIA_NAMES[key]}{key === 'pronunciation' && <span className="ml-1.5 rounded-md bg-warn-500/15 px-1.5 py-0.5 align-middle text-[10px] font-black text-warn-400">taxminiy</span>}</p>
              <p className="text-[10px] font-bold uppercase tracking-wide text-mist-600">{CRITERIA_EN[key]}</p>
            </div>
            <p className="text-2xl font-black tabular-nums text-mist-50">{value.toFixed(1)}</p>
          </div>
          <div className="play-bar !h-2.5"><i style={{ width: `${(value / 9) * 100}%`, background: bandColor(value) }} /></div>
          {result.criteria[key]?.comment_uz && <p className="text-xs leading-relaxed text-mist-400">{result.criteria[key]!.comment_uz}</p>}
        </div>
      })}
    </div>

    <PronunciationPanel unclear={result.pronunciation.unclear} tips={result.pronunciation.tips} tts={tts} idPrefix={`mock-${mock.id}`} />

    <section className="space-y-2">
      <h2 className="text-lg font-black text-mist-50">Har bir javob</h2>
      {mock.plan.map(item => {
        const answer = mock.answers[item.index]
        const tip = tips.get(item.index)
        const heading = mock.plan[item.index - 1]?.part !== item.part
        return <div key={item.index}>
          {heading && <p className="mb-1.5 mt-3 text-xs font-black uppercase tracking-wide text-brand-300">Part {item.part}</p>}
          <button type="button" onClick={() => setOpen(open === item.index ? null : item.index)} aria-expanded={open === item.index}
            className="play-card flex w-full items-start gap-3 p-3 text-left">
            <span className={`grid size-8 shrink-0 place-items-center rounded-lg text-xs font-black ${answer?.skipped ? 'bg-mist-50/8 text-mist-500' : tip ? 'bg-warn-500/15 text-warn-400' : 'bg-ok-500/15 text-ok-400'}`}>{item.index + 1}</span>
            <span className="min-w-0 flex-1 text-sm font-bold text-mist-100">{item.question}</span>
            <span aria-hidden="true" className="text-mist-600">{open === item.index ? '▴' : '▾'}</span>
          </button>
          {open === item.index && <div className="play-pop mx-2 space-y-2 rounded-b-2xl border-2 border-t-0 border-line/15 p-3">
            {answer?.skipped
              ? <p className="text-sm font-semibold text-mist-500">Javob berilmagan.</p>
              : <p className="text-sm leading-7 text-mist-200">“{answer?.transcript}”</p>}
            {tip && <p className="rounded-xl bg-warn-500/8 p-2.5 text-xs font-semibold leading-relaxed text-mist-200">💡 {tip.tip_uz}</p>}
            {tip?.better && <p className="text-xs leading-relaxed text-ok-400">⭐ {tip.better}</p>}
          </div>}
        </div>
      })}
    </section>
    <div className="grid gap-3 sm:grid-cols-2">
      <button type="button" className="play-btn" onClick={onAgain}>Yangi mock</button>
      <Link to="/practise/speaking" className="play-btn" data-tone="ghost">Partlar boʼyicha mashq</Link>
    </div>
  </div>
}

export function SpeakingMockPage() {
  const overview = useAsync(() => mockApi.overview(), [])
  const [mock, setMock] = useState<MockState | null>(null)
  const [stage, setStage] = useState<Stage>('listen')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const tts = useTts()
  const item = mock && !mock.result && mock.current < mock.plan.length ? mock.plan[mock.current]! : null
  const maxSeconds = item ? mock!.rules[String(item.part)]?.max_seconds ?? 60 : 60
  const recorder = useRecorder(maxSeconds)
  const voiceKey = item ? `mock-${mock!.id}-${item.index}` : null
  const grading = useRef(false)

  const begin = useCallback((state: MockState) => {
    setMock(state); setError(null); setStage('listen'); setNotes('')
    window.scrollTo({ top: 0 })
  }, [])

  async function run(action: () => Promise<MockState>) {
    setBusy(true); setError(null)
    try { begin(await action()) } catch (caught) { setError(errorText(caught)) } finally { setBusy(false) }
  }

  // Each new question: the examiner reads it aloud (the learner answers once the voice ends).
  const speak = tts.speak
  useEffect(() => {
    if (!item || !voiceKey) return
    setStage('listen')
    void speak(examinerLine(item), voiceKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per question
  }, [voiceKey])

  const stopVoice = tts.stop
  const startRecording = recorder.start
  const startAnswer = useCallback(() => {
    stopVoice()
    setStage('answer')
    void startRecording()
  }, [startRecording, stopVoice])
  const startPreparation = () => { stopVoice(); setStage('prep') }

  useEffect(() => {
    if (!item || stage !== 'listen' || tts.completedKey !== voiceKey) return
    if (item.part === 2) setStage('prep')
    else startAnswer()
  }, [item, stage, startAnswer, tts.completedKey, voiceKey])

  async function upload() {
    if (!mock || !item || !recorder.recording) return
    setBusy(true); setError(null)
    try {
      const state = await mockApi.answer(mock.id, item.index, recorder.recording.blob)
      recorder.discard()
      setMock(state)
    } catch (caught) { setError(errorText(caught)) } finally { setBusy(false) }
  }

  // A finished recording goes straight to the server, like a continuous exam.
  const recorded = recorder.recording
  useEffect(() => {
    if (recorded && stage === 'answer' && !busy && !error) void upload()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- upload once per recording
  }, [recorded])

  async function skip() {
    if (!mock || !item) return
    tts.stop(); recorder.discard()
    setBusy(true); setError(null)
    try { setMock(await mockApi.skip(mock.id, item.index)) } catch (caught) { setError(errorText(caught)) } finally { setBusy(false) }
  }

  // All questions answered: the examiner closes the test and the whole test is graded once.
  const finished = mock !== null && !mock.result && mock.current >= mock.plan.length
  const grade = useCallback(async () => {
    if (!mock || grading.current) return
    grading.current = true
    setBusy(true); setError(null)
    try {
      const state = await mockApi.finish(mock.id)
      setMock(state)
      celebrate('complete')
      if (state.xp_awarded) toast(`+${state.xp_awarded} XP`, 'success', '⚡')
      notifyProgress(); overview.reload()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (caught) { setError(errorText(caught)) } finally { setBusy(false); grading.current = false }
  }, [mock, overview])
  useEffect(() => {
    if (!finished || !mock) return
    void speak(mock.closing, `mock-${mock.id}-closing`)
    void grade()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once when the last answer is stored
  }, [finished])

  const data = overview.state.kind === 'ready' ? overview.state.data : null

  if (!mock) {
    if (overview.state.kind === 'loading') return <div className="mx-auto max-w-2xl space-y-3"><Skeleton className="h-28 rounded-3xl" /><Skeleton className="h-48 rounded-3xl" /></div>
    if (overview.state.kind === 'error') return <ErrorBox message={overview.state.message} onRetry={overview.reload} />
    const active = data?.active ?? null
    return <>
      <Intro busy={busy} history={data?.history ?? []} resumeAt={active ? active.current : null}
        onStart={() => void run(mockApi.start)}
        onResume={active ? () => begin(active) : undefined}
        onRestart={active ? () => void run(async () => { await mockApi.abandon(active.id); return mockApi.start() }) : undefined} />
      {error && <div className="mx-auto max-w-2xl"><ErrorBox message={error} /></div>}
    </>
  }

  if (mock.result) return <MockResult mock={mock} tts={tts} onAgain={() => { setMock(null); overview.reload() }} />

  if (finished || !item) {
    return <div className="animate-rise mx-auto max-w-xl space-y-4 py-6 text-center">
      <Mascot mood={error ? 'confused' : 'thinking'} size={120} className="mx-auto" />
      <p className="text-xl font-black text-mist-50">{error ? 'Baholab boʼlmadi' : 'Imtihon tugadi! Selfi baholamoqda…'}</p>
      <p className="text-sm font-semibold text-mist-400">{error ? 'Javoblaringiz saqlangan — qayta urinib koʼring.' : 'Barcha javoblaringiz 4 mezon boʼyicha tahlil qilinmoqda. Bu 10–30 soniya olishi mumkin.'}</p>
      {error && <><ErrorBox message={error} /><button type="button" className="play-btn w-full" onClick={() => void grade()} disabled={busy}>Qayta baholash</button></>}
    </div>
  }

  const total = mock.plan.length
  const recordingNow = recorder.status === 'recording'
  const rules = mock.rules[String(item.part)]
  const mood: MascotMood = busy ? 'thinking' : recordingNow ? 'listen' : stage === 'prep' ? 'timer' : 'teach'
  return <div className="animate-rise mx-auto max-w-xl space-y-5 pb-10">
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-[11px] font-black uppercase tracking-wide">
        <span className="rounded-full bg-brand-500/15 px-3 py-1 text-brand-300">Part {item.part} · {rules?.name}</span>
        <span className="text-mist-500">Savol {item.index + 1}/{total}</span>
      </div>
      <div className="play-bar" data-tone="brand" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={mock.current}>
        <i style={{ width: `${(mock.current / total) * 100}%` }} /></div>
    </div>

    <MascotBubble mood={mood} size={item.part === 2 ? 64 : 92} variant={recordingNow ? 'thought' : 'speech'}>
      <p className="eyebrow mb-1 text-mist-500">Examiner Selfi</p>
      {item.intro && <p className="mb-1.5 text-xs font-semibold leading-relaxed text-mist-400">{item.intro}</p>}
      {item.part !== 2 && <p className="text-lg font-black leading-snug text-mist-50">{item.question}</p>}
      {stage === 'listen' && <p className="mt-2 text-[11px] font-bold text-brand-300">{tts.loadingKey === voiceKey ? '⏳ Ovoz tayyorlanmoqda…' : tts.speakingKey === voiceKey ? '🔊 Tinglang…' : ''}</p>}
    </MascotBubble>
    {item.part === 2 && <CueCard question={item} />}

    {stage === 'listen'
      ? <div className="grid gap-3">
        <button type="button" className="play-btn" onClick={item.part === 2 ? startPreparation : startAnswer}>
          {item.part === 2 ? 'Tayyorlanishni boshlash' : 'Javob berishni boshlash'}</button>
        <button type="button" className="text-xs font-bold text-mist-500" onClick={() => void speak(examinerLine(item), voiceKey!)}>🔁 Savolni qayta eshitish</button>
      </div>
      : stage === 'prep'
        ? <Preparation seconds={rules?.prep_seconds ?? 60} onDone={startAnswer} notes={notes} setNotes={setNotes} />
        : micBlocked(recorder.status)
          ? <MicHelp status={recorder.status} onRetry={() => void recorder.start()} />
          : <div className="play-card space-y-4 p-6 text-center">
            {busy ? <div role="status" className="space-y-3 py-3">
              <Mascot mood="thinking" size={72} className="mx-auto" />
              <p className="text-sm font-black text-mist-50">Javobingiz saqlanmoqda…</p>
            </div> : error ? <div className="space-y-3">
              <ErrorBox message={error} />
              <div className="grid gap-2 sm:grid-cols-3">
                {recorder.recording && <button type="button" className="play-btn" onClick={() => void upload()}>Qayta yuborish</button>}
                <button type="button" className="play-btn" data-tone="ghost" onClick={() => { setError(null); startAnswer() }}>🔁 Qayta gapirish</button>
                <button type="button" className="play-btn" data-tone="ghost" onClick={() => void skip()}>Oʼtkazib yuborish</button>
              </div>
            </div> : <>
              <p className="text-3xl font-black tabular-nums text-mist-50">{clock(recorder.seconds)} <span className="text-base text-mist-600">/ {clock(maxSeconds)}</span></p>
              <Meter level={recorder.level} active={recordingNow} />
              <MicButton recording={recordingNow} disabled={recorder.status === 'requesting'} onClick={() => recordingNow ? recorder.stop() : void recorder.start()} />
              <p className="text-sm font-bold text-mist-400">{recordingNow ? 'Gapiring… tugatgach, toʼxtatish tugmasini bosing' : recorder.status === 'requesting' ? 'Mikrofonga ruxsat soʼralmoqda…' : 'Tugmani bosing va javob bering'}</p>
              {item.part === 2 && notes.trim() && <div className="rounded-xl bg-mist-50/5 p-3 text-left">
                <p className="text-[10px] font-black uppercase tracking-wide text-mist-500">Qoralamangiz</p>
                <p className="whitespace-pre-wrap text-sm font-semibold text-mist-300">{notes}</p>
              </div>}
              <button type="button" className="text-xs font-bold text-mist-500 hover:text-mist-300" onClick={() => void skip()}>Bu savolni oʼtkazib yuborish</button>
            </>}
          </div>}
    <p className="text-center text-[11px] leading-relaxed text-mist-600">Yozuvlar faqat matnga aylantirish uchun yuboriladi va saqlanmaydi — matni va bahosi tarixingizda qoladi.</p>
  </div>
}
