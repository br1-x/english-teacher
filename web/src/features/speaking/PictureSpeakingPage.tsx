import { useEffect, useRef, useState } from 'react'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { Mascot, MascotBubble } from '../../components/mascot/Mascot.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useTts } from '../tts/useTts.ts'
import { attemptId } from '../gamification/MistakesPage.tsx'
import { pictureApi, type PictureCard, type PictureResult } from './speaking-api.ts'
import { clock, Meter, MicButton, micBlocked, MicHelp, SpeakButton } from './speaking-ui.tsx'
import { PronunciationPanel } from './Pronunciation.tsx'
import { useRecorder } from './useRecorder.ts'
import '../shared/play.css'

function Describe({ picture, maxSeconds, ideal, onBack, onNext }: {
  picture: PictureCard; maxSeconds: number; ideal: number; onBack: () => void; onNext: () => void
}) {
  const recorder = useRecorder(maxSeconds)
  const tts = useTts()
  const key = useRef(attemptId())
  const [result, setResult] = useState<PictureResult | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recordingNow = recorder.status === 'recording'

  async function send() {
    if (!recorder.recording) return
    setSending(true); setError(null)
    try {
      const scored = await pictureApi.submit(picture.id, key.current, recorder.recording.blob)
      setResult(scored)
      celebrate('complete')
      if (scored.xp_awarded) { toast(`+${scored.xp_awarded} XP`, 'success', '⚡'); notifyProgress() }
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setSending(false) }
  }

  const recorded = recorder.recording
  useEffect(() => {
    if (recorded && !result) void send()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per recording
  }, [recorded])

  function again() {
    recorder.discard(); setResult(null); setError(null)
    key.current = attemptId()
  }

  const total = result ? result.used.length + result.missed.length : 0
  return <div className="animate-rise mx-auto max-w-xl space-y-5 pb-10">
    <div className="flex items-center justify-between gap-2">
      <button type="button" className="text-sm font-bold text-mist-500 hover:text-mist-300" onClick={onBack}>← Rasmlar</button>
      <span className="rounded-full bg-mist-50/6 px-3 py-1 text-[11px] font-black text-mist-400">🖼️ {picture.title}</span>
    </div>
    <figure className="play-card overflow-hidden p-0">
      <img src={picture.image} alt="" className="mx-auto aspect-square w-full max-w-md bg-white object-contain" />
    </figure>

    {!result && <MascotBubble mood={recordingNow ? 'listen' : 'point'} size={64} variant={recordingNow ? 'thought' : 'speech'}>
      <p className="text-sm font-bold text-mist-200">{recordingNow
        ? recorder.seconds < ideal ? 'Davom eting: kim, nima, qayerda, qanday his-tuygʼu?' : 'Zoʼr! Fikringizni yakunlang.'
        : `Rasmni inglizcha ~${ideal} soniya tasvirlang: nimalar koʼrinyapti, odamlar nima qilyapti, umumiy kayfiyat qanday?`}</p>
    </MascotBubble>}

    {result
      ? <div className="space-y-4">
        <div className="play-card play-pop space-y-3 p-5">
          <div className="flex items-center gap-4">
            <p className="text-5xl font-black tabular-nums text-ok-400">{result.used.length}<span className="text-xl text-mist-600">/{total}</span></p>
            <p className="text-sm font-bold text-mist-300">foydali soʼz ishlatildi{result.feedback?.feedback_uz && <span className="mt-1 block text-xs font-semibold leading-relaxed text-mist-400">{result.feedback.feedback_uz}</span>}</p>
          </div>
          {result.used.length > 0 && <div className="space-y-1.5">
            <p className="text-[11px] font-black uppercase tracking-wide text-ok-400">✓ Siz ishlatdingiz</p>
            <div className="flex flex-wrap gap-1.5">{result.used.map(word => <span key={word} className="rounded-lg bg-ok-500/15 px-2 py-1 text-xs font-black text-ok-400">{word}</span>)}
              {result.feedback?.good_words.map(word => <span key={word} className="rounded-lg bg-brand-500/15 px-2 py-1 text-xs font-black text-brand-200">⭐ {word}</span>)}</div>
          </div>}
          {result.missed.length > 0 && <div className="space-y-1.5">
            <p className="text-[11px] font-black uppercase tracking-wide text-warn-400">+ Ishlatsa boʼlardi</p>
            <div className="flex flex-wrap gap-1.5">{result.missed.map(word => <button key={word} type="button" onClick={() => void tts.speak(word, `pic-${word}`)}
              className="rounded-lg bg-warn-500/12 px-2 py-1 text-xs font-black text-warn-400 transition hover:bg-warn-500/20">🔊 {word}</button>)}</div>
          </div>}
        </div>

        {result.feedback && result.feedback.suggestions.length > 0 && <section className="play-card space-y-2.5 p-4">
          <p className="text-sm font-black text-mist-100">💡 Shu soʼzlar bilan</p>
          {result.feedback.suggestions.map(item => <div key={item.word} className="text-sm">
            <p className="font-black text-brand-200">{item.word}</p>
            {item.example && <p className="text-xs leading-relaxed text-mist-300">{item.example}</p>}
          </div>)}
        </section>}

        {result.feedback?.model_answer && <section className="space-y-2 rounded-2xl border-2 border-brand-400/25 bg-brand-500/8 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-black text-brand-200">⭐ Band 7 tasvir namunasi</p>
            <SpeakButton text={result.feedback.model_answer} id={`pic-model-${picture.id}`} tts={tts} />
          </div>
          <p className="text-sm leading-7 text-mist-100">{result.feedback.model_answer}</p>
        </section>}

        <section className="play-card space-y-1 p-4">
          <p className="text-sm font-black text-mist-100">🎧 Siz aytgan gaplar · {Math.round(result.duration)} soniya</p>
          <p className="text-sm leading-7 text-mist-300">“{result.transcript}”</p>
        </section>
        {result.pronunciation && result.pronunciation.unclear.length > 0 && <PronunciationPanel unclear={result.pronunciation.unclear}
          tips={result.pronunciation.tips} words={result.pronunciation.words} source={result.pronunciation.source} tts={tts} idPrefix={`pic-${picture.id}`} />}
        {!result.feedback && <p className="text-center text-[11px] font-semibold text-mist-600">AI izohi hozir mavjud emas — soʼzlar tahlili tayyor.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" className="play-btn" onClick={onNext}>Keyingi rasm →</button>
          <button type="button" className="play-btn" data-tone="ghost" onClick={again}>🔁 Qayta tasvirlash</button>
        </div>
      </div>
      : micBlocked(recorder.status)
        ? <MicHelp status={recorder.status} onRetry={() => void recorder.start()} />
        : <div className="play-card space-y-3 p-5 text-center">
          {sending ? <div role="status" className="space-y-2 py-2">
            <Mascot mood="thinking" size={72} className="mx-auto" />
            <p className="text-sm font-black text-mist-50">Selfi tasviringizni tahlil qilmoqda…</p>
          </div> : error ? <div className="space-y-3">
            <ErrorBox message={error} />
            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" className="play-btn" onClick={() => void send()}>Qayta yuborish</button>
              <button type="button" className="play-btn" data-tone="ghost" onClick={again}>🔁 Qayta yozish</button>
            </div>
          </div> : <>
            <p className="text-3xl font-black tabular-nums text-mist-50">{clock(recorder.seconds)} <span className="text-base text-mist-600">/ {clock(maxSeconds)}</span></p>
            <Meter level={recorder.level} active={recordingNow} />
            <MicButton recording={recordingNow} disabled={recorder.status === 'requesting'} onClick={() => recordingNow ? recorder.stop() : void recorder.start()} />
            {recordingNow && <div className="mx-auto h-2 max-w-xs overflow-hidden rounded-full bg-mist-50/8" aria-hidden="true">
              <div className="h-full rounded-full transition-[width]" style={{ width: `${Math.min(100, (recorder.seconds / ideal) * 100)}%`, background: recorder.seconds >= ideal ? '#58cc02' : '#ffc800' }} />
            </div>}
          </>}
        </div>}
  </div>
}

export function PictureSpeakingPage() {
  const data = useAsync(() => pictureApi.list(), [])
  const [openId, setOpenId] = useState<string | null>(null)

  if (data.state.kind === 'loading') return <div className="mx-auto grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-3">{[0, 1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="aspect-square rounded-2xl" />)}</div>
  if (data.state.kind === 'error') return <ErrorBox message={data.state.message} onRetry={data.reload} />
  const { pictures, max_seconds: maxSeconds, ideal_seconds: ideal } = data.state.data
  const position = pictures.findIndex(p => p.id === openId)
  if (position >= 0) {
    return <Describe key={openId} picture={pictures[position]!} maxSeconds={maxSeconds} ideal={ideal}
      onBack={() => { setOpenId(null); data.reload() }}
      onNext={() => { setOpenId(pictures[(position + 1) % pictures.length]!.id); window.scrollTo({ top: 0 }) }} />
  }
  return <div className="animate-rise mx-auto max-w-2xl space-y-5 pb-10">
    <MascotBubble mood="point" size={88}>
      <p className="text-lg font-black text-mist-50">Rasmni tasvirlang</p>
      <p className="mt-1 text-sm font-semibold text-mist-400">Rasmni tanlang va ~30 soniya inglizcha gapiring. Selfi qaysi foydali soʼzlarni ishlatganingizni va yana qaysilarini qoʼshish mumkinligini aytadi.</p>
    </MascotBubble>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {pictures.map((picture, index) => <button key={picture.id} type="button" onClick={() => setOpenId(picture.id)}
        className="play-card play-pop overflow-hidden p-0 text-left transition hover:-translate-y-0.5" style={{ animationDelay: `${index * 40}ms` }}>
        <img src={picture.image} alt="" loading="lazy" className="aspect-square w-full bg-white object-contain" />
        <span className="flex items-center justify-between gap-1 px-3 py-2">
          <span className="truncate text-xs font-black text-mist-100">{picture.title}</span>
          {picture.attempts > 0 && <span className="text-[10px] font-black text-ok-400">✓ {picture.attempts}</span>}
        </span>
      </button>)}
    </div>
  </div>
}
