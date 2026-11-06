/**
 * Repetitor sahifasi — AI bilan suhbat (Phase 4 ning markazi).
 *
 * Bu sahifa endi dashboard EMAS: ko'rsatkichlar yuqoridagi ixcham
 * panelga (va ochiladigan reja paneliga) ko'chdi, sahifaning o'zi esa
 * suhbat — chunki o'quvchi bu bo'limga "o'qish" uchun emas, "so'rash"
 * uchun kiradi.
 *
 * Suhbat javobi ARALASH bo'lishi mumkin: matn + dars kartochkasi +
 * test. Chizish `Turn.tsx` da — u Reading co-pilot paneli bilan
 * AYNI komponent (ikki nusxa ikki xil ko'rinish berardi).
 *
 * Fayl `pages/` dan `features/chat/` ga ko'chirildi: qolgan olti
 * sahifa ham o'z feature papkasida turadi va bitta istisno qoidani
 * eslab qolishni qiyinlashtirardi.
 */

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { api } from '../../api/client.ts'
import { IconArrowRight, IconRefresh, IconTutor } from '../../components/icons.tsx'
import { LearningHero } from '../../components/LearningUI.tsx'
import { Button, ErrorBox, Loading, Panel } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { Turn } from './Turn.tsx'
import { useChat } from './useChat.ts'

export function TutorPage() {
  const summary = useAsync(() => api.progress.summary(), [])

  const chat = useChat({ mode: 'chat' })
  const [draft, setDraft] = useState('')
  const [rotation, setRotation] = useState(0)
  const suggestions = useAsync(() => api.coach.suggestions(rotation), [rotation, chat.busy])

  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  // Foydalanuvchi yuqoriga aylantirib, eski xabarni o'qiyotgan bo'lsa —
  // yangi bo'lak kelganda pastga sakrab tushmaymiz.
  const stick = useRef(true)

  useEffect(() => {
    function onScroll() {
      const distance =
        document.documentElement.scrollHeight - window.scrollY - window.innerHeight
      stick.current = distance < 140
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (stick.current) bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [chat.turns])

  /** Matn maydoni kiritilganga qarab o'sadi (bir qatordan iborat qolmasin). */
  function autoGrow() {
    const element = inputRef.current
    if (element === null) return
    element.style.height = 'auto'
    element.style.height = `${Math.min(element.scrollHeight, 200)}px`
  }

  function submit() {
    const text = draft.trim()
    if (text === '' || chat.busy) return
    setDraft('')
    // Maydon balandligini tiklaymiz — bo'sh maydon katta qolib ketmasin.
    requestAnimationFrame(autoGrow)
    void chat.send(text)
  }

  /** Test "Xatolarni tahlil qil" bosganda matnni maydonga qo'yadi. */
  function fillDraft(prompt: string) {
    setDraft(prompt)
    requestAnimationFrame(() => {
      autoGrow()
      inputRef.current?.focus()
    })
  }

  if (summary.state.kind === 'loading') {
    return <Loading label="Ma'lumot yuklanmoqda…" />
  }

  if (summary.state.kind === 'error') {
    return (
      <ErrorBox
        message={summary.state.message}
        onRetry={summary.reload}
        retryLabel="Qayta yuklash"
      />
    )
  }

  return (
    <div className="animate-rise flex flex-col gap-5">
      <div className="order-1">{chat.turns.length === 0 ? <LearningHero eyebrow={`Shaxsiy repetitor · ${summary.state.data.level}`} title={`${summary.state.data.student_name}, bugun nimani o‘rganamiz?`} description="Tavsiyalar testlaringizdagi xatolar, takrorlash vaqti kelgan so‘zlar va o‘quv yo‘lingizga qarab tanlanadi. Bitta savoldan boshlaymiz, javobingizga qarab davom etamiz." aside={<span className="learning-orbit" aria-hidden="true"><IconTutor className="size-10" /></span>} /> : <div className="flex items-center justify-between gap-3"><p className="text-sm text-mist-400">Shaxsiy mashg‘ulot · <span className="text-brand-300">{summary.state.data.level}</span></p><Link to="/grammar" className="text-xs text-brand-300">Grammar studio →</Link></div>}</div>

      {/* --- Suhbat --- */}
      <div className="order-3 space-y-5">
        {chat.turns.length === 0 && <section className="space-y-4" aria-label="Shaxsiy savol tavsiyalari"><div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold text-mist-200">Siz uchun keyingi qadamlar</h3><Button variant="ghost" onClick={() => setRotation(value => (value + 1) % 100000)} disabled={chat.busy}><IconRefresh className="size-3.5" />Boshqa tavsiyalar</Button></div>
          {suggestions.state.kind === 'loading' && <Loading label="Natijalaringizga mos savollar tanlanmoqda…" />}
          {suggestions.state.kind === 'error' && <ErrorBox message={suggestions.state.message} onRetry={suggestions.reload} />}
          {suggestions.state.kind === 'ready' && <div className="grid gap-3 sm:grid-cols-2">{suggestions.state.data.suggestions.map(suggestion => <button type="button" className="suggestion-card" key={suggestion.id} onClick={() => { setDraft(''); void chat.send(suggestion.prompt) }}><span className="eyebrow text-brand-300">{suggestion.skill}</span><h3>{suggestion.title}</h3><p>{suggestion.reason}</p><span className="mt-4 flex items-center gap-2 text-xs font-medium text-brand-300">Shundan boshlaymiz<IconArrowRight className="size-3.5" /></span></button>)}</div>}
        </section>}

        {chat.turns.map((turn) => (
          <Turn
            key={turn.id}
            turn={turn}
            conversationId={chat.conversationId}
            onAskAboutMistakes={fillDraft}
          />
        ))}

        <div ref={bottomRef} />
        {chat.turns.length > 0 && !chat.busy && suggestions.state.kind === 'ready' && <Panel className="p-4"><div className="mb-3 flex items-center justify-between"><p className="text-xs text-mist-500">Davom etish uchun</p><button type="button" onClick={() => setRotation(value => (value + 1) % 100000)} className="text-xs text-brand-300">Yangilash</button></div><div className="flex flex-wrap gap-2">{suggestions.state.data.suggestions.slice(0, 3).map(item => <button type="button" key={item.id} onClick={() => fillDraft(item.prompt)} className="rounded-xl border border-line/10 px-3 py-2 text-left text-xs text-mist-300 hover:border-brand-400">{item.title} →</button>)}</div></Panel>}
      </div>

      {/* --- Kiritish maydoni --- */}
      <div className={chat.turns.length === 0 ? "order-2 rounded-2xl border border-line/10 bg-ink-900 p-4" : "sticky bottom-0 z-20 order-4 -mx-4 border-t border-line/10 bg-ink-950/95 px-4 py-4 backdrop-blur-md lg:-mx-8 lg:px-8"}>
        <div className="mx-auto flex max-w-4xl items-end gap-2">
          <textarea
            ref={inputRef}
            value={draft}
            rows={1}
            spellCheck={false}
            aria-label="Repetitorga savol"
            placeholder="Savolingizni yozing…"
            onChange={(event) => {
              setDraft(event.target.value)
              autoGrow()
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                submit()
              }
            }}
            className="max-h-50 flex-1 resize-none rounded-2xl border border-line/10 bg-ink-950/30
              px-4 py-3 text-sm text-mist-100 placeholder:text-mist-600
              focus:border-brand-400/50 focus:outline-none"
          />

          {chat.busy ? (
            <Button variant="outline" onClick={chat.stop}>
              To'xtatish
            </Button>
          ) : (
            <Button onClick={submit} disabled={draft.trim() === ''}>
              Yuborish
              <IconArrowRight className="size-4" />
            </Button>
          )}
        </div>

        {chat.turns.length > 0 && (
          <div className="mx-auto mt-2 flex max-w-4xl justify-end">
            <button
              type="button"
              onClick={chat.reset}
              className="text-xs text-mist-600 transition hover:text-mist-300"
            >
              Yangi suhbat
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
