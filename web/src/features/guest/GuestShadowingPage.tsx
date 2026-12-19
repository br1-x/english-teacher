import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { createRealtimeRecognizer } from '../speech/realtime.ts'
import { useLiveTranscript } from '../speech/useLiveTranscript.ts'
import { ContinueLinks, GuestFrame } from './GuestFrame.tsx'
import { loadShadowSet, type ShadowSet } from './guest-content.ts'

/**
 * Shadowing: hear the sentence, repeat it. The browser voice and the live transcript are display-only;
 * nothing is graded here and no recording or transcript is sent to the server.
 */
export function GuestShadowingPage({ setId }: { setId: string }) {
  const [set, setSet] = useState<ShadowSet | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading')
  const [index, setIndex] = useState(0)
  const [liveAvailable, setLiveAvailable] = useState<boolean | null>(null)
  const [speechNote, setSpeechNote] = useState('')
  const live = useLiveTranscript()

  useEffect(() => {
    let active = true
    setState('loading'); setIndex(0)
    loadShadowSet(setId)
      .then(data => { if (active) { setSet(data); setState('ready') } })
      .catch(() => { if (active) { setSet(null); setState('missing') } })
    return () => { active = false }
  }, [setId])

  useEffect(() => {
    let active = true
    createRealtimeRecognizer()
      .then(recognizer => { if (active) setLiveAvailable(recognizer !== null) })
      .catch(() => { if (active) setLiveAvailable(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const previous = document.title
    document.title = set ? `${set.title} — SelfENG shadowing` : 'SelfENG — Shadowing'
    return () => { document.title = previous; window.speechSynthesis?.cancel() }
  }, [set])

  if (state === 'loading') return <GuestFrame><main id="guest-main" className="guest-lesson-main"><p>Yuklanmoqda…</p></main></GuestFrame>
  if (!set) return <GuestFrame>
    <main id="guest-main" className="guest-lesson-main">
      <h1 tabIndex={-1}>Mashq topilmadi.</h1>
      <p>Sinab ko‘rish uchun darslardan birini tanlang.</p>
      <Link className="guest-text-button guest-back-link" to="/">← Barcha bepul darslar</Link>
    </main>
  </GuestFrame>

  const sentence = set.sentences[index] ?? ''
  const listening = live.status === 'listening' || live.status === 'loading'

  function choose(next: number) {
    void live.stop()
    setSpeechNote('')
    setIndex(next)
  }

  function speak() {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
      setSpeechNote('Ovoz chiqarish bu qurilmada ishlamaydi. Gapni o‘zingiz o‘qing.')
      return
    }
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(sentence)
    utterance.lang = 'en-US'
    utterance.rate = 0.9
    utterance.onerror = () => setSpeechNote('Ovoz chiqmadi. Qayta urinib ko‘ring.')
    setSpeechNote('')
    synth.speak(utterance)
  }

  let status = 'Ovozni tinglang va takrorlang.'
  if (liveAvailable !== false) {
    if (live.status === 'loading') status = `Nutq modeli yuklanmoqda${live.progress !== null ? ` · ${Math.round(live.progress * 100)}%` : ''}…`
    else if (live.status === 'listening') status = 'Tinglayapman… gapni takrorlang.'
    else if (live.status === 'error' || live.status === 'unavailable') status = 'Jonli matn ishlamadi. Ovozni tinglang va takrorlang.'
  }

  return <GuestFrame>
    <main id="guest-main" className="guest-lesson-main guest-blue">
      <div className="guest-lesson-top"><Link to="/">← Barcha bepul darslar</Link><span>{set.level} · SHADOWING</span></div>
      <div className="guest-question-heading">
        <p className="guest-eyebrow">{set.emoji} {set.title} · GAP {index + 1} / {set.sentences.length}</p>
        <h1 tabIndex={-1}>Tinglang, keyin takrorlang.</h1>
        <p>Gapni bir necha marta tinglang. Har safar o‘zingiz ham aytib ko‘ring.</p>
      </div>
      <div className="guest-listen-panel">
        <p lang="en" className="guest-speech-sentence">{sentence}</p>
        <button className="guest-button guest-dark" type="button" onClick={speak}>Gapni eshitish <span aria-hidden="true">▶</span></button>
        {speechNote && <p role="status" className="guest-small">{speechNote}</p>}
      </div>
      <div className="guest-listen-panel">
        <p className="guest-eyebrow">SIZNING TAKRORINGIZ</p>
        <p className="guest-small" role="status">{status}</p>
        {liveAvailable !== false && <button className="guest-button guest-outline" type="button" onClick={() => { if (listening) void live.stop(); else void live.start() }}>
          {listening ? 'To‘xtatish' : 'Takrorlashni boshlash'} <span aria-hidden="true">{listening ? '■' : '●'}</span>
        </button>}
        {liveAvailable !== false && <div className="guest-live-transcript" aria-live="polite">
          <p className="guest-eyebrow">JONLI MATN</p>
          <p lang="en">{live.partial || '…'}</p>
        </div>}
      </div>
      <div className="guest-shadow-nav">
        <button className="guest-button guest-outline" type="button" disabled={index === 0} onClick={() => choose(index - 1)}>← Oldingi gap</button>
        <button className="guest-button guest-outline" type="button" disabled={index === set.sentences.length - 1} onClick={() => choose(index + 1)}>Keyingi gap →</button>
      </div>
      <ol className="guest-shadow-list" aria-label="Gaplar">
        {set.sentences.map((item, position) => <li key={item}><button type="button" aria-pressed={position === index} className={`guest-shadow-sentence ${position === index ? 'is-current' : ''}`} onClick={() => choose(position)}><span lang="en">{item}</span></button></li>)}
      </ol>
      <p className="guest-small guest-device-note">Bu mashq baholanmaydi: jonli matnni o‘zingiz asl gap bilan solishtiring. Mikrofon faqat siz bosganda ishlaydi.</p>
      <section className="guest-after-lesson"><h2>Progress va baholash uchun hisobga kiring.</h2><p>Hisobga kirish ixtiyoriy.</p><ContinueLinks /></section>
    </main>
  </GuestFrame>
}
