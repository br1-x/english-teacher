import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { GuestFrame } from './GuestFrame.tsx'
import { CONNECTED_SPEECH } from './listening.ts'
import { QuestionAnswer } from './QuestionTools.tsx'
import type { GuestStep } from './QuestionTools.tsx'

const question: GuestStep = {
  id: 'did-you', label: 'QULOQ BILAN TOPING', prompt: 'Gap boshida qaysi ikki so‘z aytildi?', context: '', answer: 1,
  choices: [
    { text: 'Do you', explanation: 'Bu boshqa savol shakli. Klipdagi /dʒ/ga o‘xshash tovush “did” oxiridagi /d/ va “you” boshidagi /j/ qo‘shilishidan keladi.' },
    { text: 'Did you', explanation: 'To‘g‘ri! “Did you” tabiiy nutqda /dɪdʒə/ga yaqin eshitilishi mumkin. Pastda faqat shu iborani sekin qayta tinglang.' },
    { text: 'Are you', explanation: '“Are you” odatda /ɑːr juː/ yoki qisqargan shaklda aytiladi. Bu klip boshida “did you” bor; undagi /d/ + /j/ni ajratishga harakat qiling.' },
  ],
}

/** User-initiated local playback only. No provider, login, microphone or speech service at runtime. */
export function ListeningDiscovery() {
  const normal = useRef<HTMLAudioElement>(null)
  const phrase = useRef<HTMLAudioElement>(null)
  const active = useRef<'normal' | 'phrase' | null>(null)
  const generation = useRef(0)
  const [playing, setPlaying] = useState<'normal' | 'phrase' | null>(null)
  const [heard, setHeard] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [choice, setChoice] = useState<number | null>(null)
  function stop() {
    generation.current++
    active.current = null
    for (const audio of [normal.current, phrase.current]) { if (audio) { audio.pause(); audio.currentTime = 0 } }
    setPlaying(null)
  }
  useEffect(() => {
    const first = normal.current, short = phrase.current
    const previous = document.title
    document.title = 'Nega eshitmadim? — SelfENG'
    const hide = () => { if (document.hidden) stop() }
    document.addEventListener('visibilitychange', hide)
    return () => {
      generation.current++; active.current = null
      first?.pause(); short?.pause()
      document.title = previous
      document.removeEventListener('visibilitychange', hide)
    }
  }, [])
  async function play(kind: 'normal' | 'phrase') {
    const same = active.current === kind
    stop()
    if (same) return
    const audio = kind === 'normal' ? normal.current : phrase.current
    if (!audio) { setUnavailable(true); return }
    const request = generation.current
    active.current = kind; setPlaying(kind); setUnavailable(false)
    try { await audio.play() }
    catch { if (request === generation.current) { stop(); setUnavailable(true) } }
  }
  function ended(kind: 'normal' | 'phrase') {
    if (active.current !== kind) return
    active.current = null; setPlaying(null)
    if (kind === 'normal') setHeard(true)
  }
  function failed() { stop(); setUnavailable(true) }
  return <GuestFrame><main id="guest-main" className="guest-lesson-main guest-blue">
    <Link className="guest-text-button guest-back-link" to="/">← Barcha bepul darslar</Link>
    <div className="guest-question-heading"><p className="guest-eyebrow">TINGLASH LABORATORIYASI · 1 TA MASHQ</p><h1>Nega eshitmadim?</h1><p>Avval gapni oddiy, tabiiy tezlikda tinglang. Keyin qiyin iborani alohida va sekin takrorlang.</p></div>
    <audio ref={normal} src={CONNECTED_SPEECH.normalSrc} preload="none" onEnded={() => ended('normal')} onError={failed} />
    <audio ref={phrase} src={CONNECTED_SPEECH.phraseSrc} preload="none" onEnded={() => ended('phrase')} onError={failed} />
    <div className="guest-listen-panel"><p className="guest-eyebrow">01 · AVVAL BUTUN GAP</p>
      <button className="guest-button guest-dark" type="button" onClick={() => void play('normal')}>{playing === 'normal' ? 'To‘xtatish' : 'Tabiiy tezlikda tinglash'} <span aria-hidden="true">{playing === 'normal' ? '■' : '▶'}</span></button>
      <p className="guest-small" role="status">{playing === 'normal' ? 'Butun gap ijro etilmoqda…' : heard ? 'Endi so‘zlarni toping yoki matn va izohni oching.' : 'Audio tugagach, savol va ibora mashqi ochiladi.'}</p>
    </div>
    {unavailable && <div className="guest-storage-error" role="alert"><p>Audio ijro etilmadi. Ovoz balandligini tekshirib, yana bosing. Xohlasangiz matn bilan davom eting.</p><button className="guest-text-button" type="button" onClick={() => { stop(); setHeard(true); setRevealed(true) }}>Ovozsiz, matn bilan davom etish</button></div>}
    {heard && <>
      <h2 className="guest-listen-question">{question.prompt}</h2>
      <QuestionAnswer question={question} choice={choice} onChoose={setChoice} onRetry={() => setChoice(null)} onNext={() => setChoice(null)} nextLabel="Savolni qayta ishlash" />
      <button type="button" className="guest-button guest-outline" onClick={() => setRevealed(value => !value)} aria-expanded={revealed} aria-controls="connected-explanation">{revealed ? 'Matn va izohni yopish' : 'Matn va izohni ochish'}</button>
      {revealed && <section id="connected-explanation" className="guest-speech-explanation"><p className="guest-eyebrow">02 · FAQAT BELGILANGAN IBORA</p>
        <p lang="en" className="guest-speech-sentence"><mark>Did you</mark> get the updated arrival time?</p>
        <button className="guest-button guest-outline" type="button" onClick={() => void play('phrase')}>{playing === 'phrase' ? 'Iborani to‘xtatish' : 'Faqat “did you”ni sekin tinglash'} <span aria-hidden="true">▶</span></button>
        <p role="status" className="guest-small">{playing === 'phrase' ? 'Faqat “did you” alohida sekin klipda ijro etilmoqda.' : 'Butun gap sekinlashtirilmaydi; faqat belgilangan ikki so‘z takrorlanadi.'}</p>
        <p>{CONNECTED_SPEECH.explanation}</p><p className="guest-small">Ma’nosi: «Yangilangan yetib kelish vaqtini oldingizmi?»</p>
      </section>}
    </>}
    <p className="guest-device-note guest-small">Asl SelfENG namunasi · Audio shu ilova bilan birga yuklanadi. Mikrofon kerak emas. Bu mashq dars progressini o‘zgartirmaydi.</p>
  </main></GuestFrame>
}
