import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { Mascot, MascotBubble, type MascotMood } from '../../components/mascot/Mascot.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { useTts } from '../tts/useTts.ts'
import { attemptId } from '../gamification/MistakesPage.tsx'
import { CRITERIA_ORDER, speakingApi, type SpeakingAttempt, type SpeakingQuestion } from './speaking-api.ts'
import { useRecorder } from './useRecorder.ts'
import '../shared/play.css'

const MAX_SECONDS = 60
const IDEAL = [20, 40] as const
const CRITERIA_NAMES: Record<string, string> = {
  fluency_coherence: 'Ravonlik va izchillik', lexical_resource: 'Lugʼat boyligi',
  grammatical_range_accuracy: 'Grammatika', pronunciation: 'Talaffuz',
}
const CRITERIA_EN: Record<string, string> = {
  fluency_coherence: 'Fluency & Coherence', lexical_resource: 'Lexical Resource',
  grammatical_range_accuracy: 'Grammar Range & Accuracy', pronunciation: 'Pronunciation',
}

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function bandColor(band: number) {
  return band >= 7 ? '#58cc02' : band >= 5.5 ? '#ffc800' : '#ff9600'
}

function SpeakButton({ text, id, tts, label = 'Tinglash' }: { text: string; id: string; tts: ReturnType<typeof useTts>; label?: string }) {
  const speaking = tts.speakingKey === id
  const loading = tts.loadingKey === id
  return <button type="button" onClick={() => void tts.speak(text, id)} aria-label={speaking ? 'Toʼxtatish' : label}
    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-line/15 px-3 py-1.5 text-xs font-black text-mist-100 transition hover:border-brand-400">
    <span aria-hidden="true">{loading ? '⏳' : speaking ? '⏹️' : '🔊'}</span>{speaking ? 'Toʼxtatish' : label}
  </button>
}

/** Live input meter: bars follow the microphone level while recording. */
function Meter({ level, active }: { level: number; active: boolean }) {
  return <div className="flex h-10 items-center justify-center gap-1" aria-hidden="true">
    {[0.5, 0.8, 1, 0.7, 0.9, 0.6, 1, 0.75, 0.55].map((weight, index) => <span key={index}
      className="w-1.5 rounded-full bg-danger-400 transition-[height] duration-100"
      style={{ height: `${active ? Math.max(12, Math.min(100, level * 100 * weight + 12 * (index % 3))) : 12}%`, opacity: active ? 1 : 0.35 }} />)}
  </div>
}

function MicHelp({ status, onRetry }: { status: string; onRetry: () => void }) {
  const text = status === 'denied'
    ? 'Mikrofonga ruxsat berilmadi. Brauzer manzil qatoridagi 🔒 belgisini yoki telefon sozlamalari → Ilovalar → SelfENG → Ruxsatlar → Mikrofon boʼlimini oching va ruxsat bering.'
    : status === 'no-mic' ? 'Mikrofon topilmadi. Quloqchin yoki mikrofonni ulab, qayta urinib koʼring.'
      : status === 'unsupported' ? 'Bu brauzer ovoz yozishni qoʼllab-quvvatlamaydi. Chrome yoki SelfENG ilovasidan foydalaning.'
        : 'Mikrofonni ishga tushirib boʼlmadi. Boshqa ilova mikrofonni band qilmaganini tekshiring.'
  return <div role="alert" className="space-y-3 rounded-2xl border-2 border-warn-400/30 bg-warn-500/10 p-4 text-left">
    <MascotBubble mood="confused" size={56}><span className="font-bold">{text}</span></MascotBubble>
    {status !== 'unsupported' && <button type="button" className="play-btn w-full" data-tone="ghost" onClick={onRetry}>Qayta urinish</button>}
  </div>
}

function Result({ attempt, tts, onNext, onRetry }: { attempt: SpeakingAttempt; tts: ReturnType<typeof useTts>; onNext: () => void; onRetry?: () => void }) {
  const feedback = attempt.feedback
  const band = attempt.overall_band ?? feedback?.overall_band ?? 0
  const mood: MascotMood = band >= 7 ? 'proud' : band >= 6 ? 'celebrate' : band >= 5 ? 'happy' : 'love'
  const signals = feedback?.signals
  return <div className="animate-rise mx-auto max-w-2xl space-y-4 pb-10">
    <div className="play-card relative overflow-hidden p-6 text-center">
      <Mascot mood={mood} size={110} className="mx-auto" />
      <p className="eyebrow mt-2 text-mist-500">Taxminiy Speaking band</p>
      <p className="text-7xl font-black tabular-nums" style={{ color: bandColor(band) }}>{band.toFixed(1)}</p>
      {feedback?.summary_uz && <p className="mx-auto mt-2 max-w-md text-sm font-semibold leading-relaxed text-mist-300">{feedback.summary_uz}</p>}
      {signals && <p className="mt-3 text-[11px] font-bold text-mist-500">⏱️ {Math.round(signals.duration)} soniya · {signals.words} soʼz · {signals.words_per_minute} soʼz/daqiqa</p>}
    </div>

    <div className="grid gap-3 sm:grid-cols-2">
      {CRITERIA_ORDER.map((key, index) => {
        const value = attempt.bands[key] ?? feedback?.criteria[key]?.band ?? null
        const approx = key === 'pronunciation'
        return <div key={key} className="play-card play-pop space-y-2 p-4" style={{ animationDelay: `${index * 90}ms` }}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-black text-mist-100">{CRITERIA_NAMES[key]}{approx && <span className="ml-1.5 rounded-md bg-warn-500/15 px-1.5 py-0.5 align-middle text-[10px] font-black text-warn-400">taxminiy</span>}</p>
              <p className="text-[10px] font-bold uppercase tracking-wide text-mist-600">{CRITERIA_EN[key]}</p>
            </div>
            <p className="text-2xl font-black tabular-nums text-mist-50">{value?.toFixed(1) ?? '—'}</p>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-mist-50/8"><div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${((value ?? 0) / 9) * 100}%`, background: bandColor(value ?? 0) }} /></div>
          {feedback?.criteria[key]?.comment_uz && <p className="text-xs leading-relaxed text-mist-400">{feedback.criteria[key]!.comment_uz}</p>}
          {approx && <p className="text-[10px] leading-relaxed text-mist-600">Talaffuz faqat yozib olingan matn, nutq tezligi va ovozni tanish aniqligi boʼyicha taxmin qilinadi — imtihondagi baho farq qilishi mumkin.</p>}
        </div>
      })}
    </div>

    <section className="play-card space-y-2 p-4">
      <p className="text-sm font-black text-mist-100">🎧 Siz aytgan gaplar</p>
      <p className="text-xs text-mist-500">{attempt.question}</p>
      <p className="text-sm leading-7 text-mist-200">“{attempt.transcript}”</p>
    </section>

    {feedback && feedback.corrections.length > 0 && <section className="play-card space-y-3 p-4">
      <p className="text-sm font-black text-mist-100">✍️ Tuzatishlar</p>
      {feedback.corrections.map((item, index) => <div key={index} className="space-y-1 text-sm">
        <p><span className="text-danger-400 line-through">{item.original}</span> <span className="text-mist-500">→</span> <span className="font-bold text-ok-400">{item.improved}</span></p>
        {item.why_uz && <p className="text-xs text-mist-400">{item.why_uz}</p>}
      </div>)}
    </section>}

    {feedback?.sample_answer && <section className="space-y-2 rounded-2xl border-2 border-brand-400/25 bg-brand-500/8 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-black text-brand-200">⭐ Yaxshiroq javob namunasi</p>
        <SpeakButton text={feedback.sample_answer} id={`sample-${attempt.id}`} tts={tts} />
      </div>
      <p className="text-sm leading-7 text-mist-100">{feedback.sample_answer}</p>
      {feedback.useful_phrases.length > 0 && <div className="flex flex-wrap gap-1.5 pt-1">
        {feedback.useful_phrases.map(phrase => <span key={phrase} className="rounded-lg bg-mist-50/8 px-2 py-1 text-xs font-bold text-mist-200">{phrase}</span>)}
      </div>}
    </section>}

    <div className="grid gap-3 sm:grid-cols-2">
      <button type="button" className="play-btn" onClick={onNext}>Keyingi savol</button>
      {onRetry && <button type="button" className="play-btn" data-tone="ghost" onClick={onRetry}>Shu savolga qayta javob berish</button>}
    </div>
  </div>
}

type Phase =
  | { kind: 'home' }
  | { kind: 'question'; question: SpeakingQuestion }
  | { kind: 'result'; attempt: SpeakingAttempt; question: SpeakingQuestion | null }

export function SpeakingPage() {
  const topics = useAsync(() => speakingApi.topics(), [])
  const history = useAsync(() => speakingApi.attempts(10), [])
  const [phase, setPhase] = useState<Phase>({ kind: 'home' })
  const [topic, setTopic] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const recorder = useRecorder(MAX_SECONDS)
  const tts = useTts()
  const haptics = useHaptics()
  const key = useRef(attemptId())
  const lastQuestion = phase.kind === 'question' ? phase.question : phase.kind === 'result' ? phase.question : null

  async function ask(nextTopic = topic, exclude = lastQuestion?.id ?? null) {
    setLoading(true); setError(null)
    try {
      const question = await speakingApi.question(nextTopic, exclude)
      recorder.discard()
      key.current = attemptId()
      setPhase({ kind: 'question', question })
      void tts.speak(question.question, `q-${question.id}`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setLoading(false) }
  }

  function again(question: SpeakingQuestion) {
    recorder.discard()
    key.current = attemptId()
    setPhase({ kind: 'question', question })
  }

  async function send(question: SpeakingQuestion) {
    if (!recorder.recording || sending) return
    setSending(true); setError(null); tts.stop()
    try {
      const attempt = await speakingApi.submit(recorder.recording.blob, question.id, key.current)
      setPhase({ kind: 'result', attempt, question })
      haptics.tap()
      celebrate('complete')
      if (attempt.xp_awarded) toast(`+${attempt.xp_awarded} XP`, 'success', '⚡')
      notifyProgress(); history.reload()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (caught) {
      // The recording and attempt key stay, so "Qayta yuborish" never grades twice.
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setSending(false) }
  }

  async function open(id: number) {
    setLoading(true); setError(null)
    try { setPhase({ kind: 'result', attempt: await speakingApi.attempt(id), question: null }) }
    catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setLoading(false) }
  }

  const stopVoice = tts.stop
  useEffect(() => { if (recorder.status === 'recording') stopVoice() }, [recorder.status, stopVoice])

  if (phase.kind === 'result') {
    const question = phase.question
    return <Result attempt={phase.attempt} tts={tts} onNext={() => void ask(topic, phase.attempt.question_id)}
      onRetry={question ? () => again(question) : undefined} />
  }

  if (phase.kind === 'question') {
    const { question } = phase
    const { status, seconds, level, recording } = recorder
    const recordingNow = status === 'recording'
    const tip = seconds < IDEAL[0] ? 'Javob + sabab + misol — 2–4 gap.' : seconds <= IDEAL[1] ? 'Zoʼr uzunlik! Fikrni yakunlang.' : 'Part 1 javobi uchun yetarli — yakunlang.'
    const mood: MascotMood = sending ? 'thinking' : recordingNow ? 'listen' : recording ? 'happy' : 'teach'
    return <div className="animate-rise mx-auto max-w-xl space-y-5 pb-10">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="text-sm font-bold text-mist-500 hover:text-mist-300" onClick={() => { recorder.discard(); tts.stop(); setPhase({ kind: 'home' }) }}>← Mavzular</button>
        <span className="rounded-full bg-mist-50/6 px-3 py-1 text-[11px] font-black text-mist-400">Part 1 · {question.topic_title}</span>
      </div>
      <MascotBubble mood={mood} size={92} variant={recordingNow ? 'thought' : 'speech'}>
        <p className="eyebrow mb-1 text-mist-500">Examiner Selfi soʼraydi</p>
        <p className="text-lg font-black leading-snug text-mist-50">{question.question}</p>
        <div className="mt-2"><SpeakButton text={question.question} id={`q-${question.id}`} tts={tts} label="Savolni eshitish" /></div>
      </MascotBubble>

      {['denied', 'no-mic', 'unsupported', 'error'].includes(status)
        ? <MicHelp status={status} onRetry={() => void recorder.start()} />
        : <div className="play-card space-y-4 p-6 text-center">
          {sending ? <div role="status" className="space-y-3 py-4">
            <Mascot mood="thinking" size={84} className="mx-auto" />
            <p className="text-base font-black text-mist-50">Selfi javobingizni tinglayapti…</p>
            <p className="text-xs font-semibold text-mist-500">Ovoz matnga aylantirilmoqda va AI baholamoqda. Bu 10–30 soniya olishi mumkin.</p>
          </div> : recording ? <div className="space-y-4">
            <p className="text-sm font-black text-mist-100">Yozuvingiz tayyor · {clock(recording.seconds)}</p>
            <audio controls src={recording.url} className="w-full" />
            {recording.seconds < 5 && <p className="text-xs font-bold text-warn-400">Juda qisqa — kamida 2–3 gap bilan javob bering.</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" className="play-btn" onClick={() => void send(question)}>{error ? 'Qayta yuborish' : 'Baholashga yuborish'}</button>
              <button type="button" className="play-btn" data-tone="ghost" onClick={() => { recorder.discard(); key.current = attemptId(); setError(null) }}>🔁 Qayta yozish</button>
            </div>
          </div> : <>
            <p className="text-3xl font-black tabular-nums text-mist-50">{clock(seconds)} <span className="text-base text-mist-600">/ {clock(MAX_SECONDS)}</span></p>
            <Meter level={level} active={recordingNow} />
            <button type="button" onClick={() => recordingNow ? recorder.stop() : void recorder.start()} disabled={status === 'requesting'}
              aria-label={recordingNow ? 'Yozishni toʼxtatish' : 'Gapirishni boshlash'}
              className={`relative mx-auto grid size-24 place-items-center rounded-full text-4xl text-white transition active:translate-y-1 disabled:opacity-60 ${recordingNow ? 'bg-danger-500 shadow-[0_6px_0_#a43030]' : 'bg-brand-500 shadow-[0_6px_0_var(--color-brand-700)]'}`}>
              {recordingNow && <span className="absolute inset-0 animate-ping rounded-full bg-danger-500/40" aria-hidden="true" />}
              {recordingNow
                ? <span aria-hidden="true" className="relative size-8 rounded-md bg-white" />
                : <svg viewBox="0 0 24 24" className="relative size-11" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                  <rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5" /></svg>}
            </button>
            <p className="text-sm font-bold text-mist-400">
              {status === 'requesting' ? 'Mikrofonga ruxsat soʼralmoqda…' : recordingNow ? tip : 'Tugmani bosing va inglizcha javob bering'}
            </p>
            {recordingNow && <div className="mx-auto h-2 max-w-xs overflow-hidden rounded-full bg-mist-50/8" aria-hidden="true">
              <div className="h-full rounded-full transition-[width]" style={{ width: `${(seconds / MAX_SECONDS) * 100}%`, background: seconds <= IDEAL[1] ? '#58cc02' : '#ff9600' }} />
            </div>}
          </>}
          {error && <ErrorBox message={error} />}
        </div>}
      <p className="text-center text-[11px] leading-relaxed text-mist-600">Yozuv faqat baholash uchun serverga yuboriladi va saqlanmaydi — matni va bahosi tarixingizda qoladi.</p>
    </div>
  }

  const attempts = history.state.kind === 'ready' ? history.state.data.attempts : []
  return <div className="animate-rise mx-auto max-w-2xl space-y-6 pb-10">
    <MascotBubble mood="wave" size={104}>
      <p className="text-lg font-black text-mist-50">Speaking Part 1 mashqi</p>
      <p className="mt-1 text-sm font-semibold text-mist-400">Men examiner boʼlaman: savol beraman, siz ovoz chiqarib javob berasiz. AI ravonlik, lugʼat, grammatika va talaffuz boʼyicha taxminiy band beradi.</p>
    </MascotBubble>

    <section className="space-y-3">
      <div className="flex items-end justify-between gap-2">
        <h2 className="text-lg font-black text-mist-50">Mavzuni tanlang</h2>
        <button type="button" className="text-sm font-bold text-brand-300" onClick={() => { setTopic(null); void ask(null, null) }} disabled={loading}>✨ Tasodifiy savol</button>
      </div>
      {topics.state.kind === 'loading' && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{[0, 1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>}
      {topics.state.kind === 'error' && <ErrorBox message={topics.state.message} onRetry={topics.reload} />}
      {topics.state.kind === 'ready' && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {topics.state.data.topics.map(item => <button key={item.id} type="button" disabled={loading}
          onClick={() => { setTopic(item.id); void ask(item.id, null) }}
          className="play-card flex items-center gap-3 p-4 text-left transition hover:-translate-y-0.5 disabled:opacity-60">
          <span className="text-2xl" aria-hidden="true">{item.emoji}</span>
          <span className="min-w-0"><span className="block text-sm font-black text-mist-100">{item.title}</span><span className="text-[11px] font-bold text-mist-500">{item.questions.length} ta savol</span></span>
        </button>)}
      </div>}
      {error && <ErrorBox message={error} />}
    </section>

    <ul className="play-card space-y-2 p-4 text-sm font-bold text-mist-300">
      <li>⏱️ Javob: 20–40 soniya, 2–4 gap (eng koʼpi {MAX_SECONDS} soniya)</li>
      <li>🧠 Javob + sabab + misol — Part 1 formulasi</li>
      <li>⭐ Oxirida tuzatishlar va yaxshiroq javob namunasi</li>
    </ul>

    {attempts.length > 0 && <section className="space-y-2">
      <h2 className="text-lg font-black text-mist-50">Oxirgi javoblarim</h2>
      <ul className="space-y-2">
        {attempts.map(item => <li key={item.id}>
          <button type="button" onClick={() => void open(item.id)} className="play-card flex w-full items-center gap-3 p-3 text-left">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl text-base font-black tabular-nums text-ink-950" style={{ background: bandColor(item.overall_band ?? 0) }}>{item.overall_band?.toFixed(1) ?? '—'}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-mist-100">{item.question}</span><span className="text-[11px] text-mist-500">{item.created_at.slice(0, 10)} · {Math.round(item.duration_seconds)} soniya</span></span>
            <span aria-hidden="true" className="text-mist-600">→</span>
          </button>
        </li>)}
      </ul>
      <Link to="/practise/mock" className="block text-center text-xs font-bold text-mist-500">Toʼliq imtihon uchun — Mock test →</Link>
    </section>}
  </div>
}
