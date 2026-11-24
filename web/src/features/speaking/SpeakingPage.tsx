import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { Mascot, MascotBubble, type MascotMood } from '../../components/mascot/Mascot.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { useTts } from '../tts/useTts.ts'
import { attemptId } from '../gamification/MistakesPage.tsx'
import { CRITERIA_ORDER, speakingApi, type SpeakingAttempt, type SpeakingPart, type SpeakingQuestion, type SpeakingTopic } from './speaking-api.ts'
import { useRecorder } from './useRecorder.ts'
import '../shared/play.css'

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

function Result({ attempt, tts, onNext, onRetry, onPart3 }: { attempt: SpeakingAttempt; tts: ReturnType<typeof useTts>; onNext: () => void; onRetry?: () => void; onPart3?: () => void }) {
  const feedback = attempt.feedback
  const band = attempt.overall_band ?? feedback?.overall_band ?? 0
  const mood: MascotMood = band >= 7 ? 'proud' : band >= 6 ? 'celebrate' : band >= 5 ? 'happy' : 'love'
  const signals = feedback?.signals
  return <div className="animate-rise mx-auto max-w-2xl space-y-4 pb-10">
    <div className="play-card relative overflow-hidden p-6 text-center">
      <Mascot mood={mood} size={110} className="mx-auto" />
      <p className="eyebrow mt-2 text-mist-500">Part {attempt.part ?? 1} · Taxminiy Speaking band</p>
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
      {attempt.points?.length > 0 && <ul className="flex flex-wrap gap-1.5">{attempt.points.map(point => <li key={point} className="rounded-lg bg-mist-50/6 px-2 py-0.5 text-[11px] font-bold text-mist-400">{point}</li>)}</ul>}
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

    {onPart3 && <button type="button" onClick={onPart3}
      className="play-card flex w-full items-center gap-3 border-brand-400/40 p-4 text-left transition hover:-translate-y-0.5">
      <span className="text-3xl" aria-hidden="true">💬</span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-black text-mist-50">Part 3 ga oʼtish</span>
        <span className="text-xs font-semibold text-mist-400">Imtihondagidek: shu cue card mavzusida examiner bilan muhokama</span></span>
      <span aria-hidden="true" className="text-brand-300">→</span>
    </button>}
    <div className="grid gap-3 sm:grid-cols-2">
      <button type="button" className="play-btn" onClick={onNext}>Keyingi savol</button>
      {onRetry && <button type="button" className="play-btn" data-tone="ghost" onClick={onRetry}>Shu savolga qayta javob berish</button>}
    </div>
  </div>
}


/** Exam timing per part; mirrors services/speaking.PARTS on the server. */
const PARTS: Record<SpeakingPart, { title: string; name: string; emoji: string; blurb: string; prep: number; max: number; ideal: [number, number]; tips: string[] }> = {
  1: { title: 'Part 1', name: 'Interview', emoji: '🎤', blurb: 'Oʼzingiz haqingizda qisqa savollar', prep: 0, max: 60, ideal: [20, 40],
    tips: ['⏱️ Javob: 20–40 soniya, 2–4 gap', '🧠 Javob + sabab + misol — Part 1 formulasi', '⭐ Oxirida tuzatishlar va yaxshiroq javob namunasi'] },
  2: { title: 'Part 2', name: 'Cue card', emoji: '📝', blurb: '1 daqiqa tayyorlanish, 2 daqiqa nutq', prep: 60, max: 120, ideal: [90, 120],
    tips: ['📝 1 daqiqa tayyorlanish — har bir band uchun 2–3 kalit soʼz yozing', '🗣️ 1,5–2 daqiqa toʼxtamasdan gapiring', '🧭 Kirish → kartadagi har bir savol → yakuniy fikr', '💬 Soʼng shu mavzuda Part 3 muhokamasi'] },
  3: { title: 'Part 3', name: 'Discussion', emoji: '💬', blurb: 'Chuqurroq muhokama savollari', prep: 0, max: 90, ideal: [30, 60],
    tips: ['⏱️ Javob: 30–60 soniya, 4–6 gap', '⚖️ Fikr + sabab + umumiy misol + taqqoslash', '🔮 “It depends…”, “In the future…” — tahlil va bashorat'] },
}
const PART_KEYS: SpeakingPart[] = [1, 2, 3]

function asPart(value: string | null): SpeakingPart {
  return value === '2' ? 2 : value === '3' ? 3 : 1
}

function lengthTip(part: SpeakingPart, seconds: number) {
  const [low, high] = PARTS[part].ideal
  if (part === 2) return seconds < 60 ? 'Davom eting — kartadagi har bir savolni yoriting.' : seconds < low ? 'Yaxshi! Yana biroz tafsilot qoʼshing.' : 'Zoʼr uzunlik! Yakuniy fikr bilan tugating.'
  if (part === 3) return seconds < low ? 'Fikr + sabab + misol bilan javob bering.' : seconds <= high ? 'Zoʼr! Fikringizni yakunlang.' : 'Yetarli — yakunlang.'
  return seconds < low ? 'Javob + sabab + misol — 2–4 gap.' : seconds <= high ? 'Zoʼr uzunlik! Fikrni yakunlang.' : 'Part 1 javobi uchun yetarli — yakunlang.'
}

function CueCard({ question }: { question: SpeakingQuestion }) {
  return <div className="rounded-2xl border-2 border-brand-400/30 bg-brand-500/8 p-5 text-left">
    <p className="eyebrow mb-1 text-brand-300">Cue card</p>
    <p className="text-lg font-black leading-snug text-mist-50">{question.question}</p>
    {question.points.length > 0 && <>
      <p className="mt-3 text-xs font-black uppercase tracking-wide text-mist-500">You should say:</p>
      <ul className="mt-1.5 space-y-1">{question.points.map(point => <li key={point} className="flex gap-2 text-sm font-semibold text-mist-200">
        <span aria-hidden="true" className="text-brand-300">•</span>{point}</li>)}</ul>
    </>}
  </div>
}

/** Part 2 preparation minute: countdown, notes, and the answer starts by itself when it ends. */
function Preparation({ seconds, onDone, notes, setNotes }: { seconds: number; onDone: () => void; notes: string; setNotes: (value: string) => void }) {
  const [left, setLeft] = useState(seconds)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const started = Date.now()
    const timer = setInterval(() => {
      const remaining = Math.max(0, seconds - Math.floor((Date.now() - started) / 1000))
      setLeft(remaining)
      if (remaining === 0) { clearInterval(timer); done.current() }
    }, 250)
    return () => clearInterval(timer)
  }, [seconds])
  return <div className="play-card space-y-4 p-5 text-center">
    <p className="eyebrow text-mist-500">Tayyorlanish vaqti</p>
    <p className="text-5xl font-black tabular-nums text-mist-50">{clock(left)}</p>
    <div className="mx-auto h-2 max-w-xs overflow-hidden rounded-full bg-mist-50/8" aria-hidden="true">
      <div className="h-full rounded-full bg-brand-400 transition-[width] duration-300" style={{ width: `${(left / seconds) * 100}%` }} />
    </div>
    <textarea value={notes} onChange={event => setNotes(event.target.value)} rows={4} maxLength={600}
      placeholder="Qoralama: har bir band uchun 2–3 kalit soʼz…" aria-label="Qoralama"
      className="w-full resize-none rounded-xl border-2 border-line/15 bg-transparent p-3 text-sm font-semibold text-mist-100 outline-none focus:border-brand-400" />
    <button type="button" className="play-btn w-full" onClick={onDone}>Tayyorman — gapirishni boshlash</button>
    <p className="text-[11px] font-semibold text-mist-600">Vaqt tugashi bilan yozuv oʼzi boshlanadi, imtihondagidek.</p>
  </div>
}

function TopicGrid({ items, loading, onPick }: { items: SpeakingTopic[]; loading: boolean; onPick: (topic: SpeakingTopic) => void }) {
  return <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
    {items.map(item => <button key={item.id} type="button" disabled={loading} onClick={() => onPick(item)}
      className={`play-card flex items-center gap-3 p-3.5 text-left transition hover:-translate-y-0.5 disabled:opacity-60 ${item.in_use ? '' : 'opacity-70'}`}>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-mist-50/6 text-2xl" aria-hidden="true">{item.emoji}</span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-black leading-snug text-mist-100">{item.title}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-mist-500">
          {item.part === 2 ? 'Cue card' : `${item.questions.length} ta savol`}
          {item.current && item.season !== 'Doimiy' && <span className="rounded-md bg-ok-500/15 px-1.5 py-px text-[10px] font-black text-ok-400">🔥 Bu mavsum</span>}
          {item.season === 'Doimiy' && <span className="rounded-md bg-brand-500/15 px-1.5 py-px text-[10px] font-black text-brand-300">Doimiy</span>}
          {!item.in_use && <span className="text-[10px] text-mist-600">eski mavsum</span>}
        </span>
      </span>
    </button>)}
  </div>
}

type Phase =
  | { kind: 'home' }
  | { kind: 'question'; question: SpeakingQuestion; stage: 'prep' | 'answer' }
  | { kind: 'result'; attempt: SpeakingAttempt; question: SpeakingQuestion | null }

export function SpeakingPage() {
  const [params, setParams] = useSearchParams()
  const part = asPart(params.get('part'))
  const topics = useAsync(() => speakingApi.topics(part), [part])
  const history = useAsync(() => speakingApi.attempts(10), [])
  const [phase, setPhase] = useState<Phase>({ kind: 'home' })
  const [topic, setTopic] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const activePart: SpeakingPart = phase.kind === 'question' ? phase.question.part : part
  const recorder = useRecorder(PARTS[activePart].max)
  const tts = useTts()
  const haptics = useHaptics()
  const key = useRef(attemptId())
  const lastQuestion = phase.kind === 'question' ? phase.question : phase.kind === 'result' ? phase.question : null

  function choosePart(next: SpeakingPart) {
    setTopic(null); setSearch(''); setShowAll(false); setError(null)
    setParams(next === 1 ? {} : { part: String(next) }, { replace: true })
  }

  function begin(question: SpeakingQuestion) {
    recorder.discard()
    key.current = attemptId()
    setNotes('')
    setError(null)
    setPhase({ kind: 'question', question, stage: question.part === 2 ? 'prep' : 'answer' })
    window.scrollTo({ top: 0 })
  }

  async function ask(askPart: SpeakingPart, nextTopic = topic, exclude = lastQuestion?.id ?? null) {
    setLoading(true); setError(null)
    try {
      const question = await speakingApi.question(askPart, nextTopic, exclude)
      begin(question)
      void tts.speak(question.question, `q-${question.id}`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setLoading(false) }
  }

  async function toPart3(topicId: string) {
    setTopic(topicId)
    setParams({ part: '3' }, { replace: true })
    await ask(3, topicId, null)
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
    const { attempt, question } = phase
    const attemptPart = attempt.part ?? 1
    const part3 = attemptPart === 2 ? attempt.part3_topic : null
    return <Result attempt={attempt} tts={tts}
      onNext={() => void ask(attemptPart, attemptPart === 2 ? null : topic, attempt.question_id)}
      onRetry={question ? () => begin(question) : undefined}
      onPart3={part3 ? () => void toPart3(part3) : undefined} />
  }

  if (phase.kind === 'question') {
    const { question, stage } = phase
    const rules = PARTS[question.part]
    const { status, seconds, level, recording } = recorder
    const recordingNow = status === 'recording'
    const mood: MascotMood = sending ? 'thinking' : recordingNow ? 'listen' : recording ? 'happy' : 'teach'
    const startAnswer = () => {
      tts.stop()
      setPhase({ kind: 'question', question, stage: 'answer' })
      void recorder.start()
    }
    return <div className="animate-rise mx-auto max-w-xl space-y-5 pb-10">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="text-sm font-bold text-mist-500 hover:text-mist-300" onClick={() => { recorder.discard(); tts.stop(); setPhase({ kind: 'home' }) }}>← Mavzular</button>
        <span className="truncate rounded-full bg-mist-50/6 px-3 py-1 text-[11px] font-black text-mist-400">{rules.title} · {question.topic_title}</span>
      </div>

      {question.part === 2
        ? <div className="space-y-2">
          <MascotBubble mood={mood} size={64} variant={recordingNow ? 'thought' : 'speech'}>
            <p className="text-sm font-bold text-mist-200">{stage === 'prep' ? 'Kartani oʼqing va 1 daqiqa tayyorlaning. Soʼng 1–2 daqiqa gapirasiz.' : recordingNow ? 'Tinglayapman — kartadagi har bir savolni yoriting.' : 'Tayyor boʼlsangiz, gapirishni boshlang.'}</p>
          </MascotBubble>
          <CueCard question={question} />
          <div className="flex justify-end"><SpeakButton text={question.question} id={`q-${question.id}`} tts={tts} label="Kartani eshitish" /></div>
        </div>
        : <MascotBubble mood={mood} size={92} variant={recordingNow ? 'thought' : 'speech'}>
          <p className="eyebrow mb-1 text-mist-500">Examiner Selfi soʼraydi</p>
          <p className="text-lg font-black leading-snug text-mist-50">{question.question}</p>
          {question.also.length > 0 && <p className="mt-1.5 text-xs font-semibold text-mist-500">Shuningdek: {question.also.join(' · ')}</p>}
          <div className="mt-2"><SpeakButton text={question.question} id={`q-${question.id}`} tts={tts} label="Savolni eshitish" /></div>
        </MascotBubble>}

      {stage === 'prep'
        ? <Preparation seconds={rules.prep} onDone={startAnswer} notes={notes} setNotes={setNotes} />
        : ['denied', 'no-mic', 'unsupported', 'error'].includes(status)
          ? <MicHelp status={status} onRetry={() => void recorder.start()} />
          : <div className="play-card space-y-4 p-6 text-center">
            {sending ? <div role="status" className="space-y-3 py-4">
              <Mascot mood="thinking" size={84} className="mx-auto" />
              <p className="text-base font-black text-mist-50">Selfi javobingizni tinglayapti…</p>
              <p className="text-xs font-semibold text-mist-500">Ovoz matnga aylantirilmoqda va AI baholamoqda. {question.part === 2 ? 'Uzun javob uchun bu 30–90 soniya olishi mumkin.' : 'Bu 10–30 soniya olishi mumkin.'}</p>
            </div> : recording ? <div className="space-y-4">
              <p className="text-sm font-black text-mist-100">Yozuvingiz tayyor · {clock(recording.seconds)}</p>
              <audio controls src={recording.url} className="w-full" />
              {recording.seconds < (question.part === 2 ? 60 : 5) && <p className="text-xs font-bold text-warn-400">{question.part === 2 ? 'Juda qisqa — Part 2 da kamida 1 daqiqa gapiring.' : 'Juda qisqa — kamida 2–3 gap bilan javob bering.'}</p>}
              <div className="grid gap-3 sm:grid-cols-2">
                <button type="button" className="play-btn" onClick={() => void send(question)}>{error ? 'Qayta yuborish' : 'Baholashga yuborish'}</button>
                <button type="button" className="play-btn" data-tone="ghost" onClick={() => { recorder.discard(); key.current = attemptId(); setError(null) }}>🔁 Qayta yozish</button>
              </div>
            </div> : <>
              <p className="text-3xl font-black tabular-nums text-mist-50">{clock(seconds)} <span className="text-base text-mist-600">/ {clock(rules.max)}</span></p>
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
                {status === 'requesting' ? 'Mikrofonga ruxsat soʼralmoqda…' : recordingNow ? lengthTip(question.part, seconds) : 'Tugmani bosing va inglizcha javob bering'}
              </p>
              {recordingNow && <div className="mx-auto h-2 max-w-xs overflow-hidden rounded-full bg-mist-50/8" aria-hidden="true">
                <div className="h-full rounded-full transition-[width]" style={{ width: `${(seconds / rules.max) * 100}%`, background: seconds <= rules.ideal[1] ? '#58cc02' : '#ff9600' }} />
              </div>}
            </>}
            {question.part === 2 && notes.trim() && !sending && <div className="rounded-xl bg-mist-50/5 p-3 text-left">
              <p className="text-[10px] font-black uppercase tracking-wide text-mist-500">Qoralamangiz</p>
              <p className="whitespace-pre-wrap text-sm font-semibold text-mist-300">{notes}</p>
            </div>}
            {error && <ErrorBox message={error} />}
          </div>}
      <p className="text-center text-[11px] leading-relaxed text-mist-600">Yozuv faqat baholash uchun serverga yuboriladi va saqlanmaydi — matni va bahosi tarixingizda qoladi.</p>
    </div>
  }

  const info = PARTS[part]
  const attempts = history.state.kind === 'ready' ? history.state.data.attempts : []
  const all = topics.state.kind === 'ready' ? topics.state.data.topics : []
  const needle = search.trim().toLowerCase()
  const shown = needle ? all.filter(item => item.title.toLowerCase().includes(needle) || item.questions.some(q => q.question.toLowerCase().includes(needle))) : all
  const fresh = shown.filter(item => item.current)
  const rest = shown.filter(item => !item.current)
  const pick = (item: SpeakingTopic) => { setTopic(item.id); void ask(part, item.id, null) }
  return <div className="animate-rise mx-auto max-w-2xl space-y-6 pb-10">
    <MascotBubble mood="wave" size={96}>
      <p className="text-lg font-black text-mist-50">IELTS Speaking mashqi</p>
      <p className="mt-1 text-sm font-semibold text-mist-400">Men examiner boʼlaman: savol beraman, siz ovoz chiqarib javob berasiz. AI ravonlik, lugʼat, grammatika va talaffuz boʼyicha taxminiy band beradi.</p>
    </MascotBubble>

    <div role="tablist" aria-label="Speaking qismlari" className="grid grid-cols-3 gap-2">
      {PART_KEYS.map(key => {
        const item = PARTS[key]
        const active = key === part
        return <button key={key} type="button" role="tab" aria-selected={active} onClick={() => choosePart(key)}
          className={`rounded-2xl border-2 p-3 text-left transition ${active ? 'border-brand-400 bg-brand-500/12 shadow-[0_4px_0_var(--color-brand-700)]' : 'border-line/15 hover:border-brand-400/50'}`}>
          <span className="block text-2xl" aria-hidden="true">{item.emoji}</span>
          <span className="mt-1 block text-sm font-black text-mist-50">{item.title}</span>
          <span className="block text-[11px] font-bold leading-tight text-mist-500">{item.name}</span>
        </button>
      })}
    </div>

    <section className="space-y-3">
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-black text-mist-50">{info.title} · {info.name}</h2>
          <p className="text-xs font-semibold text-mist-500">{info.blurb}</p>
        </div>
        <button type="button" className="shrink-0 text-sm font-bold text-brand-300" onClick={() => { setTopic(null); void ask(part, null, null) }} disabled={loading}>✨ Tasodifiy</button>
      </div>
      <ul className="play-card space-y-1.5 p-4 text-sm font-bold text-mist-300">
        {info.tips.map(tip => <li key={tip}>{tip}</li>)}
      </ul>
      {all.length > 8 && <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Mavzu yoki savolni qidirish…"
        aria-label="Mavzu qidirish" className="w-full rounded-2xl border-2 border-line/15 bg-transparent px-4 py-2.5 text-sm font-semibold text-mist-100 outline-none focus:border-brand-400" />}
      {topics.state.kind === 'loading' && <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">{[0, 1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-[72px] rounded-2xl" />)}</div>}
      {topics.state.kind === 'error' && <ErrorBox message={topics.state.message} onRetry={topics.reload} />}
      {error && <ErrorBox message={error} />}
      {topics.state.kind === 'ready' && <>
        {fresh.length > 0 && <div className="space-y-2">
          <h3 className="text-xs font-black uppercase tracking-wide text-ok-400">🔥 Hozirgi mavsum · {fresh.length}</h3>
          <TopicGrid items={fresh} loading={loading} onPick={pick} />
        </div>}
        {rest.length > 0 && <div className="space-y-2">
          {fresh.length > 0 && <h3 className="pt-2 text-xs font-black uppercase tracking-wide text-mist-500">Boshqa mavzular · {rest.length}</h3>}
          <TopicGrid items={needle || showAll || fresh.length === 0 ? rest : rest.slice(0, 6)} loading={loading} onPick={pick} />
          {!needle && !showAll && fresh.length > 0 && rest.length > 6 && <button type="button" onClick={() => setShowAll(true)}
            className="play-btn w-full" data-tone="ghost">Yana {rest.length - 6} ta mavzuni koʼrsatish</button>}
        </div>}
        {shown.length === 0 && <p className="py-6 text-center text-sm font-bold text-mist-500">Hech narsa topilmadi.</p>}
      </>}
    </section>

    {attempts.length > 0 && <section className="space-y-2">
      <h2 className="text-lg font-black text-mist-50">Oxirgi javoblarim</h2>
      <ul className="space-y-2">
        {attempts.map(item => <li key={item.id}>
          <button type="button" onClick={() => void open(item.id)} className="play-card flex w-full items-center gap-3 p-3 text-left">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl text-base font-black tabular-nums text-ink-950" style={{ background: bandColor(item.overall_band ?? 0) }}>{item.overall_band?.toFixed(1) ?? '—'}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-mist-100">{item.question}</span><span className="text-[11px] text-mist-500">Part {item.part ?? 1} · {item.created_at.slice(0, 10)} · {Math.round(item.duration_seconds)} soniya</span></span>
            <span aria-hidden="true" className="text-mist-600">→</span>
          </button>
        </li>)}
      </ul>
      <Link to="/practise/mock" className="block text-center text-xs font-bold text-mist-500">Toʼliq imtihon uchun — Mock test →</Link>
    </section>}
  </div>
}
