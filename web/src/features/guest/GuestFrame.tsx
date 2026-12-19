import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { isNative } from '../../native.ts'
import { ExternalLink } from '../../components/ExternalLink.tsx'
import { TELEGRAM_BOT_URL } from '../../config/links.ts'
import './guest.css'

export function Arrow() { return <span aria-hidden="true">↗</span> }

export function GuestFrame({ children }: { children: ReactNode }) {
  return <div className="guest">
    <a className="guest-skip" href="#guest-main">Asosiy mazmunga o‘tish</a>
    <header className="guest-header">
      <Link className="guest-brand" to="/" aria-label="SelfENG bosh sahifa">
        <img src={`${import.meta.env.BASE_URL}selfeng-mark.svg`} width="34" height="34" alt="" className="guest-logo" />
        <span>Self<span>ENG</span><small>O‘zingiz uchun. Har kuni.</small></span>
      </Link>
      <span className="flex items-center gap-5">
        {!isNative && <Link className="guest-signin" to="/download">Yuklab olish</Link>}
        <Link className="guest-signin" to="/login">Hisobim bor <span aria-hidden="true">↗</span></Link>
      </span>
    </header>
    {children}
    <footer className="guest-footer"><span>SelfENG · Kichik qadam. Haqiqiy ko‘nikma.</span><span>O‘zbekcha tushuning. Inglizcha ayting.</span></footer>
  </div>
}

export function ContinueLinks() {
  return <div className="guest-continue-links"><Link className="guest-button guest-dark" to="/login">Hisobga kirish <Arrow /></Link><ExternalLink className="guest-button guest-outline" href={`${TELEGRAM_BOT_URL}?start=register`}>Telegram orqali ro‘yxatdan o‘tish <Arrow /></ExternalLink></div>
}
