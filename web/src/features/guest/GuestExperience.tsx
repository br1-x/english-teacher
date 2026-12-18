import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ExternalLink } from '../../components/ExternalLink.tsx'
import { TELEGRAM_BOT_URL } from '../../config/links.ts'
import { GUEST_LESSONS, guestLesson, type GuestLesson } from './lessons.ts'
import { freshLesson, freshProgress, readGuestProgress, saveGuestProgress, updateLesson, type GuestProgress } from './progress.ts'
import { CopyableText, GuestQuestionShare, QuestionAnswer } from './QuestionTools.tsx'
import { LessonRule } from './lesson-visuals/LessonRule.tsx'
import { LessonVisual } from './lesson-visuals/LessonVisual.tsx'
import './guest.css'

const lessonPath = (id: string) => `/free/${id}`

function useGuestProgress() {
  const [progress, setProgress] = useState<GuestProgress>(() => {
    try { return readGuestProgress(window.localStorage) } catch { return freshProgress() }
  })
  const [saved, setSaved] = useState(true)
  function change(id: string, action: Parameters<typeof updateLesson>[2]) {
    const next = updateLesson(progress, id, action)
    if (next === progress) return
    setProgress(next)
    try { setSaved(saveGuestProgress(window.localStorage, next)) } catch { setSaved(false) }
  }
  return { progress, saved, change }
}

function Arrow() { return <span aria-hidden="true">↗</span> }

export function GuestFrame({ children }: { children: ReactNode }) {
  return <div className="guest">
    <a className="guest-skip" href="#guest-main">Asosiy mazmunga o‘tish</a>
    <header className="guest-header">
      <Link className="guest-brand" to="/" aria-label="SelfENG bosh sahifa">
        <img src={`${import.meta.env.BASE_URL}selfeng-mark.svg`} width="34" height="34" alt="" className="guest-logo" />
        <span>Self<span>ENG</span><small>O‘zingiz uchun. Har kuni.</small></span>
      </Link>
      <Link className="guest-signin" to="/login">Hisobim bor <span aria-hidden="true">↗</span></Link>
    </header>
    {children}
    <footer className="guest-footer"><span>SelfENG · Kichik qadam. Haqiqiy ko‘nikma.</span><span>O‘zbekcha tushuning. Inglizcha ayting.</span></footer>
  </div>
}

function LessonCards({ progress }: { progress: GuestProgress }) {
  return <div className="guest-lessons">
    {GUEST_LESSONS.map(lesson => {
      const state = progress.lessons[lesson.id]
      const completed = state?.completed === true
      return <Link key={lesson.id} to={lessonPath(lesson.id)} className={`guest-lesson-card guest-${lesson.color}`}>
        <div className="guest-card-top"><span className="guest-number">{lesson.number}</span><span>{completed ? '✓ Tugallangan' : lesson.minutes}</span></div>
        <p className="guest-eyebrow">{lesson.category}</p>
        <h3>{lesson.title}</h3><p>{lesson.description}</p>
        <span className="guest-card-action">{completed ? 'Yana ko‘rish' : state && state.step > 0 ? 'Davom etish' : 'Darsni ochish'} <Arrow /></span>
      </Link>
    })}
  </div>
}

export function GuestLanding() {
  const { progress } = useGuestProgress()
  const next = GUEST_LESSONS.find(lesson => !progress.lessons[lesson.id]?.completed) ?? GUEST_LESSONS[0]!
  const started = Object.keys(progress.lessons).length > 0
  const completed = GUEST_LESSONS.filter(lesson => progress.lessons[lesson.id]?.completed).length
  useEffect(() => {
    const previous = document.title
    document.title = 'SelfENG — Birinchi qadamingiz, bepul'
    return () => { document.title = previous }
  }, [])
  return <GuestFrame>
    <main id="guest-main">
      <section className="guest-hero">
        <div className="guest-hero-copy">
          <p className="guest-eyebrow"><span className="guest-dot" /> BUGUN BITTA YANGI GAPLASHISH USULI</p>
          <h1>Inglizchani bilish.<br /><em>Ishlata olish.</em><br />Shu yerdan boshlang.</h1>
          <p className="guest-lead">Kundalik suhbatdan ishdagi aniq xabargacha. Qisqa darslarda sinab ko‘ring — birinchi qadamingiz uchun akkaunt shart emas.</p>
          <Link className="guest-button guest-primary" to={lessonPath(next.id)}>{started && completed < GUEST_LESSONS.length ? 'Bepul darsni davom ettirish' : 'Bepul darsni boshlash'} <Arrow /></Link>
          <p className="guest-small guest-hero-note">{GUEST_LESSONS.length} ta ochiq dars <span>·</span> Har biri 2–3 daqiqa <span>·</span> Ro‘yxatsiz</p>
        </div>
        <div className="guest-preview" aria-label="Darsdan namuna: Menga ma’qul — That works for me">
          <div className="guest-preview-orbit" aria-hidden="true" />
          <span className="guest-preview-tag">YODLASHDAN → QO‘LLASHGA</span>
          <div className="guest-preview-card">
            <div className="guest-preview-heading"><span>01 / {String(GUEST_LESSONS.length).padStart(2, '0')}</span><span>BIR KICHIK KASHFIYOT</span></div>
            <p>«Menga ma’qul.»</p>
            <div className="guest-preview-translation"><span aria-hidden="true">↳</span><span lang="en">That works<br />for me.</span></div>
            <div className="guest-preview-rule" />
            <div className="guest-preview-dialogue" lang="en"><span>“Shall we meet at six?”</span><strong>“Sure, that works for me.”</strong></div>
          </div>
          <div className="guest-preview-stamp"><span aria-hidden="true">✳</span><span>Bir gap.<br /><b>Yangi imkoniyat.</b></span></div>
        </div>
      </section>
      <section className="guest-catalog" aria-labelledby="guest-catalog-title">
        <div className="guest-section-heading"><div><p className="guest-eyebrow">SIZNING BIRINCHI QADAMLARINGIZ</p><h2 id="guest-catalog-title">Kichik dars. Darrov amaliyot.</h2></div><span className="guest-count">{completed} / {GUEST_LESSONS.length} dars tugallangan</span></div>
        <LessonCards progress={progress} />
        <Link to="/free/nega-eshitmadim" className="guest-audio-teaser"><span><b>Nega eshitmadim?</b><span>Tabiiy gapni tinglang, faqat qiyin iborani sekin takrorlang.</span></span><span>Tinglab ko‘rish ↗</span></Link>
        <div className="guest-how"><span><b>01</b> Vaziyatni o‘qing</span><span><b>02</b> Javobni tanlang</span><span><b>03</b> Izoh bilan o‘rganing</span></div>
      </section>
      <section className="guest-invitation"><div><p className="guest-eyebrow">KEYINGI QADAM — O‘ZINGIZGA MOS REJA</p><h2>Avval sinab ko‘ring.<br />Keyin yo‘lingizni tanlang.</h2><p>Shaxsiy mashqlar uchun hisobingizga kiring yoki Telegram botimiz orqali ro‘yxatdan o‘ting.</p></div><ContinueLinks /></section>
      <p className="guest-storage-note">Bepul darslardagi progress faqat shu brauzer yoki ilovada saqlanadi. Hisobga avtomatik ko‘chirilmaydi. Brauzer ma’lumotlari tozalansa, u ham o‘chadi.</p>
    </main>
  </GuestFrame>
}

function ContinueLinks() {
  return <div className="guest-continue-links"><Link className="guest-button guest-dark" to="/login">Hisobga kirish <Arrow /></Link><ExternalLink className="guest-button guest-outline" href={`${TELEGRAM_BOT_URL}?start=register`}>Telegram orqali ro‘yxatdan o‘tish <Arrow /></ExternalLink></div>
}

function Completion({ lesson, progress, restart }: { lesson: GuestLesson; progress: GuestProgress; restart: () => void }) {
  const next = GUEST_LESSONS.find(item => item.id !== lesson.id && !progress.lessons[item.id]?.completed)
  const completed = GUEST_LESSONS.filter(item => progress.lessons[item.id]?.completed).length
  return <>
    <div className="guest-completion-symbol" aria-hidden="true">✳</div>
    <p className="guest-eyebrow">DARS TUGALLANDI · {completed} / {GUEST_LESSONS.length}</p>
    <h1 tabIndex={-1}>Bitta qadam oldinga.</h1>
    <p className="guest-lead">Endi bu bilimni keyingi suhbatingizda ishlatib ko‘ring.</p>
    <div className="guest-takeaway"><p className="guest-eyebrow">O‘ZINGIZ BILAN OLIB KETING</p>{lesson.id === 'ish-uchun-ingliz-tili' ? <CopyableText text={lesson.takeaway} /> : <p lang="en">{lesson.takeaway}</p>}<span>{lesson.translation}</span></div>
    <ul className="guest-recap">{lesson.recap.map(line => <li key={line}>{line}</li>)}</ul>
    <div className="guest-completion-actions">{next ? <Link className="guest-button guest-primary" to={lessonPath(next.id)}>Keyingi bepul dars <Arrow /></Link> : <Link className="guest-button guest-primary" to="/">Barcha darslarni ko‘rish <Arrow /></Link>}<button type="button" className="guest-text-button" onClick={restart}>Shu darsni qayta ishlash ↻</button></div>
    <GuestQuestionShare lesson={lesson} />
    <section className="guest-after-lesson"><h2>{completed === GUEST_LESSONS.length ? 'Yaxshi boshlanish. Davom etamizmi?' : 'Shaxsiy reja bilan davom etmoqchimisiz?'}</h2><p>Hisobga kirish ixtiyoriy. Qolgan bepul darslar ham siz uchun ochiq.</p><ContinueLinks /><p className="guest-small">Bu natijalar faqat shu qurilmada qoladi; hisobingizga avtomatik ko‘chirilmaydi.</p></section>
  </>
}

export function GuestLessonPage() {
  const { lessonId } = useParams()
  const lesson = guestLesson(lessonId)
  const { progress, saved, change } = useGuestProgress()
  const state = lesson ? progress.lessons[lesson.id] ?? freshLesson() : freshLesson()
  const step = lesson?.steps[state.step]
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const previous = document.title
    document.title = lesson ? `${lesson.title} — SelfENG` : 'Dars topilmadi — SelfENG'
    return () => { document.title = previous }
  }, [lesson])
  useEffect(() => {
    container.current?.querySelector<HTMLHeadingElement>('h1')?.focus()
    window.scrollTo(0, 0)
  }, [lessonId, state.step])
  if (!lesson) return <GuestFrame><main id="guest-main" className="guest-lesson-main"><h1>Dars topilmadi.</h1><p>Bepul darslardan birini tanlang.</p><Link className="guest-button guest-primary" to="/">Bepul darslarga qaytish <Arrow /></Link></main></GuestFrame>
  return <GuestFrame>
    <main id="guest-main" className={`guest-lesson-main guest-${lesson.color}`} ref={container}>
      <div className="guest-lesson-top"><Link to="/">← Barcha bepul darslar</Link><span>{lesson.number} / {String(GUEST_LESSONS.length).padStart(2, '0')} DARS</span></div>
      <div className="guest-progress-label"><span>{step ? `${state.step + 1} / ${lesson.steps.length} qadam` : `${lesson.steps.length} / ${lesson.steps.length} qadam · Tayyor`}</span><span>{lesson.minutes}</span></div>
      <progress className="guest-progress" value={state.step} max={lesson.steps.length} aria-label="Darsda bajarilgan qadamlar" />
      {!saved && <p role="alert" className="guest-storage-error">Progressni qurilmaga saqlab bo‘lmadi. Darsni davom ettirishingiz mumkin, lekin sahifa yangilansa natija yo‘qolishi mumkin.</p>}
      <LessonRule rule={lesson.rule} />
      <LessonVisual lessonId={lesson.id} />
      {step ? <>
        <div className="guest-question-heading"><p className="guest-eyebrow">{lesson.category} · {step.label}</p><h1 tabIndex={-1}>{step.prompt}</h1><p>{step.context}</p></div>
        {step.dialogue && <div className="guest-dialogue" aria-label="Suhbat">{step.dialogue.map((line, index) => <div key={index}><span>{line.speaker}</span><p lang="en">{line.text}</p></div>)}</div>}
        <QuestionAnswer key={`${lesson.id}-${state.step}`} question={step} choice={state.choice}
          onChoose={choice => change(lesson.id, { type: 'choose', choice })}
          onRetry={() => change(lesson.id, { type: 'retry' })}
          onNext={() => change(lesson.id, { type: 'next' })}
          nextLabel={state.step === lesson.steps.length - 1 ? 'Darsni yakunlash' : 'Keyingi qadam'} />
        <p className="guest-small guest-device-note">Mehmon rejimi · Progress shu qurilmada saqlanadi.</p>
      </> : <Completion lesson={lesson} progress={progress} restart={() => change(lesson.id, { type: 'restart' })} />}
    </main>
  </GuestFrame>
}
