import { useEffect, useRef, useState, type FormEvent } from "react"
import { streamChat } from "../../api/stream.ts"
import { Button } from "../../components/ui.tsx"
import { IconSparkle } from "../../components/icons.tsx"
import { MessageText } from "../chat/MessageText.tsx"

interface Turn { question: string; answer: string; error?: string }

export function AskBox({ context, prompts }: { context: string; prompts: string[] }) {
  const [draft, setDraft] = useState("")
  const [turns, setTurns] = useState<Turn[]>([])
  const [busy, setBusy] = useState(false)
  const conversation = useRef<number | null>(null)
  const controller = useRef<AbortController | null>(null)

  useEffect(() => () => controller.current?.abort(), [])

  function update(index: number, patch: Partial<Turn>) {
    setTurns(list => list.map((turn, i) => (i === index ? { ...turn, ...patch } : turn)))
  }

  async function ask(question: string) {
    const text = question.trim()
    if (!text || busy) return
    setDraft("")
    setBusy(true)
    const index = turns.length
    setTurns(list => [...list, { question: text, answer: "" }])
    controller.current?.abort()
    const abort = new AbortController()
    controller.current = abort
    let answer = ""
    try {
      for await (const event of streamChat({
        messages: [{ role: "user", content: text }],
        conversationId: conversation.current,
        mode: "chat",
        extraContext: context,
        signal: abort.signal,
      })) {
        if (event.type === "start") conversation.current = event.conversation_id
        else if (event.type === "text") { answer += event.delta; update(index, { answer }) }
        else if (event.type === "done") update(index, { answer: event.text || answer })
        else if (event.type === "error") update(index, { error: event.message })
      }
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return
      update(index, { error: caught instanceof Error ? caught.message : String(caught) })
    } finally {
      if (controller.current === abort) { controller.current = null; setBusy(false) }
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void ask(draft)
  }

  return (
    <section aria-labelledby="ask-title" className="rounded-3xl border border-brand-500/20 bg-brand-500/5 p-5 space-y-4">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-500/15">
          <IconSparkle className="size-5 text-brand-300" />
        </span>
        <div>
          <h2 id="ask-title" className="font-semibold text-mist-50">Savol berish</h2>
          <p className="text-xs text-mist-500">Tushunmagan joyingizni soʼrang — AI repetitor shu boʼlim boʼyicha javob beradi.</p>
        </div>
      </div>

      {turns.length === 0 && (
        <div className="flex flex-wrap gap-2">
          {prompts.map(prompt => (
            <button key={prompt} type="button" disabled={busy} onClick={() => void ask(prompt)}
              className="rounded-full border border-line/15 bg-ink-900 px-3 py-1.5 text-left text-xs text-mist-300 transition hover:border-brand-400/40 hover:text-mist-100 disabled:opacity-50">
              {prompt}
            </button>
          ))}
        </div>
      )}

      {turns.map((turn, index) => (
        <div key={index} className="space-y-2">
          <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand-500/15 px-4 py-2 text-sm text-mist-100">{turn.question}</p>
          {turn.error
            ? <p role="alert" className="rounded-2xl border border-danger-400/30 bg-danger-400/10 px-4 py-3 text-sm text-danger-400">{turn.error}</p>
            : <div className="max-w-[95%] rounded-2xl rounded-bl-md border border-line/10 bg-ink-900 px-4 py-3 text-sm leading-relaxed text-mist-200">
                {turn.answer ? <MessageText text={turn.answer} /> : <span className="animate-pulse text-mist-500">Javob yozilmoqda…</span>}
              </div>}
        </div>
      ))}

      <form onSubmit={submit} className="flex items-end gap-2">
        <label className="sr-only" htmlFor="guide-question">Savolingiz</label>
        <textarea id="guide-question" value={draft} onChange={e => setDraft(e.target.value)} rows={2} maxLength={1000}
          placeholder="Masalan: Section 1 da raqamlarni qanday yozaman?"
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void ask(draft) } }}
          className="min-h-[44px] flex-1 resize-none rounded-2xl border border-line/15 bg-ink-900 px-4 py-3 text-sm text-mist-100 outline-none transition focus:border-brand-400" />
        <Button type="submit" loading={busy} disabled={!draft.trim()}>Yuborish</Button>
      </form>
    </section>
  )
}
