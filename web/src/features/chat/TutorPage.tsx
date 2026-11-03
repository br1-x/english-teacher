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

import { api } from '../../api/client.ts'
import { IconArrowRight } from '../../components/icons.tsx'
import { Button, ErrorBox, Loading, Panel } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { StudyPlanPanel } from '../progress/StudyPlanPanel.tsx'
import { Turn } from './Turn.tsx'
import { useChat } from './useChat.ts'

/**
 * Bo'sh ekranda taklif qilinadigan savollar.
 *
 * Tasodifiy emas: uchtasi ham modelning kuchli tomonlariga tushadi
 * (grammatika tushuntirishi, lug'at, xatolar tahlili) va o'quvchi bir
 * marta bosish bilan "nima so'rashni bilmayman" holatidan chiqadi.
 */
const SUGGESTIONS = [
  'Present Perfect bilan Past Simple farqini tushuntir',
  'Menga C1 darajali 5 ta foydali so\'zni misollar bilan ber',
  'Writing Task 2 uchun kirish qismini qanday yozish kerak?',
]

export function TutorPage() {
  const summary = useAsync(() => api.progress.summary(), [])
  const plan = useAsync(() => api.progress.plan(), [])

  const chat = useChat({ mode: 'chat' })
  const [draft, setDraft] = useState('')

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
    <div className="animate-rise space-y-5">
      <StudyPlanPanel summary={summary.state.data} plan={plan.state} />

      {/* --- Suhbat --- */}
      <div className="space-y-5">
        {chat.turns.length === 0 && (
          <Panel className="p-6">
            <h2 className="text-lg font-semibold tracking-tight text-mist-50">
              Salom, {summary.state.data.student_name}!
            </h2>
            <p className="mt-1 text-sm text-mist-400">
              Nimanidir so'rang — tushuntiraman, misollar keltiraman va
              bilimingizni darhol tekshiraman.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => {
                    setDraft(suggestion)
                    requestAnimationFrame(() => {
                      autoGrow()
                      inputRef.current?.focus()
                    })
                  }}
                  className="rounded-xl border border-line/10 px-3 py-2 text-left text-sm
                    text-mist-300 transition hover:border-brand-400/40 hover:bg-mist-50/5"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </Panel>
        )}

        {chat.turns.map((turn) => (
          <Turn
            key={turn.id}
            turn={turn}
            conversationId={chat.conversationId}
            onAskAboutMistakes={fillDraft}
          />
        ))}

        <div ref={bottomRef} />
      </div>

      {/* --- Kiritish maydoni --- */}
      <div className="sticky bottom-0 z-20 -mx-4 border-t border-line/10 bg-ink-950/85 px-4 py-4 backdrop-blur-md lg:-mx-8 lg:px-8">
        <div className="mx-auto flex max-w-4xl items-end gap-2">
          <textarea
            ref={inputRef}
            value={draft}
            rows={1}
            spellCheck={false}
            placeholder="Savolingizni yozing… (Enter — yuborish, Shift+Enter — yangi qator)"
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
