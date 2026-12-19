import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Arrow, ContinueLinks, GuestFrame } from './GuestFrame.tsx'
import {
  freeRoute, grammarPath, landingGrammar, landingShadowing, loadGrammarIndex, loadShadowIndex, shadowPath,
  type GrammarRow, type ShadowRow,
} from './guest-content.ts'
import { GuestGrammarPage } from './GuestGrammarPage.tsx'
import { GuestShadowingPage } from './GuestShadowingPage.tsx'

export function GuestLanding() {
  const [grammar, setGrammar] = useState<GrammarRow[] | null>(null)
  const [shadow, setShadow] = useState<ShadowRow[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    Promise.all([loadGrammarIndex(), loadShadowIndex()])
      .then(([grammarRows, shadowRows]) => {
        if (!active) return
        setGrammar(landingGrammar(grammarRows))
        setShadow(landingShadowing(shadowRows))
      })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [])
  useEffect(() => {
    const previous = document.title
    document.title = 'SelfENG — Birinchi qadamingiz, bepul'
    return () => { document.title = previous }
  }, [])
  const first = grammar?.[0]
  return <GuestFrame>
    <main id="guest-main">
      <section className="guest-hero">
        <div className="guest-hero-copy">
          <p className="guest-eyebrow"><span className="guest-dot" /> HAQIQIY SELFENG DARSLARI</p>
          <h1>Inglizchani bilish.<br /><em>Ishlata olish.</em><br />Shu yerdan boshlang.</h1>
          <p className="guest-lead">Grammatika darslari SelfENG’dagi asosiy kursdan olingan. Qoida, shakllar, misollar va xatolar — hisobsiz. Shadowing mashqlarida gapni tinglang va takrorlang.</p>
          {first && <Link className="guest-button guest-primary" to={grammarPath(first.id)}>Birinchi darsni ochish <Arrow /></Link>}
          <p className="guest-small guest-hero-note">Grammatika: A1 · {grammar?.length ?? '…'} ta mavzu <span>·</span> Shadowing · Ro‘yxatsiz</p>
        </div>
        <div className="guest-preview" aria-label="SelfENG darsidan namuna">
          <div className="guest-preview-orbit" aria-hidden="true" />
          <span className="guest-preview-tag">QOIDADAN → QO‘LLASHGA</span>
          <div className="guest-preview-card">
            <div className="guest-preview-heading"><span>{first?.level ?? 'A1'} · GRAMMATIKA</span><span>SELFENG</span></div>
            <p>{first?.title ?? '…'}</p>
            <div className="guest-preview-rule" />
            <div className="guest-preview-dialogue"><span>Qoida, shakl, misol.</span><strong>Har dars shu tartibda.</strong></div>
          </div>
          <div className="guest-preview-stamp"><span aria-hidden="true">✳</span><span>Kichik dars.<br /><b>Haqiqiy kurs.</b></span></div>
        </div>
      </section>
      <section className="guest-catalog" aria-labelledby="guest-catalog-title">
        <div className="guest-section-heading"><div><p className="guest-eyebrow">SINAB KO‘RISH UCHUN DARSLAR</p><h2 id="guest-catalog-title">Grammatika va shadowing.</h2></div></div>
        {failed && <p role="alert" className="guest-storage-error">Darslar ro‘yxatini yuklab bo‘lmadi. Sahifani yangilab ko‘ring.</p>}
        {!failed && (!grammar || !shadow) && <p className="guest-small">Yuklanmoqda…</p>}
        <div className="guest-lessons">
          {grammar?.map((row, index) => <Link key={row.id} to={grammarPath(row.id)} className="guest-lesson-card guest-coral">
            <div className="guest-card-top"><span className="guest-number">{String(index + 1).padStart(2, '0')}</span><span>{row.level}</span></div>
            <p className="guest-eyebrow">GRAMMATIKA · {row.level}</p>
            <h3>{row.title}</h3><p>Qoida, shakllar, misollar va keng uchraydigan xatolar.</p>
            <span className="guest-card-action">Darsni ochish <Arrow /></span>
          </Link>)}
          {shadow?.map((row, index) => <Link key={row.id} to={shadowPath(row.id)} className="guest-lesson-card guest-blue">
            <div className="guest-card-top"><span className="guest-number">{String(index + 1).padStart(2, '0')}</span><span>{row.count} gap</span></div>
            <p className="guest-eyebrow">SHADOWING · {row.level}</p>
            <h3>{row.emoji} {row.title}</h3><p>Gapni tinglang, keyin o‘zingiz takrorlang.</p>
            <span className="guest-card-action">Mashqni ochish <Arrow /></span>
          </Link>)}
        </div>
        <Link to="/free/nega-eshitmadim" className="guest-audio-teaser"><span><b>Nega eshitmadim?</b><span>Tabiiy gapni tinglang, faqat qiyin iborani sekin takrorlang.</span></span><span>Tinglab ko‘rish ↗</span></Link>
      </section>
      <section className="guest-invitation"><div><p className="guest-eyebrow">KEYINGI QADAM — O‘ZINGIZGA MOS REJA</p><h2>Mashq va progress uchun<br />hisobingizga kiring.</h2><p>Bepul darslar ro‘yxatdan o‘tmasdan ochiq. Shaxsiy mashqlar va natijalar uchun hisob kerak.</p></div><ContinueLinks /></section>
    </main>
  </GuestFrame>
}

/** /free/<grammar-id> shows teaching content; /free/shadow-<set-id> opens a shadowing set. */
export function GuestLessonPage() {
  const { lessonId } = useParams()
  const route = freeRoute(lessonId)
  if (route?.kind === 'shadow') return <GuestShadowingPage key={route.id} setId={route.id} />
  if (route?.kind === 'grammar') return <GuestGrammarPage key={route.id} topicId={route.id} />
  return <GuestFrame>
    <main id="guest-main" className="guest-lesson-main">
      <h1 tabIndex={-1}>Dars topilmadi.</h1>
      <p>Sinab ko‘rish uchun darslardan birini tanlang.</p>
      <Link className="guest-button guest-primary" to="/">Darslarga qaytish <Arrow /></Link>
    </main>
  </GuestFrame>
}
