/**
 * O'qish matni paneli (co-pilot ning chap ustuni).
 *
 * Uch qismdan iborat:
 *   1. Matn — abzatslarga bo'lib chiziladi, har birini alohida tinglash
 *      mumkin (IELTS'da qaynoq nuqta — bitta paragrafni qayta o'qish).
 *   2. Ma'lumot qatori — manba, so'z soni, keshdan olinganmi.
 *   3. "AI dan so'rash" — matn `extra_context` bo'lib ketadi, ya'ni
 *      model matnni ko'rib turadi va paragrafga tayanib javob beradi.
 *      Co-pilot g'oyasi AYNAN shu: matn va suhbat yonma-yon.
 *
 * Abzatslarga bo'lish `\n{2,}` bo'yicha — scraper matnni shunday
 * saqlaydi. Bo'sh qatorlar tashlab yuboriladi, aks holda matnda
 * ko'rinmas bo'shliqlar paydo bo'lardi.
 */

import { type CSSProperties, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { Difficulty, VocabularySuggestion } from '../../api/client.ts'

import { IconArrowRight, IconRefresh, IconSpeaker, IconSpinner } from '../../components/icons.tsx'
import { Button, Chip, FIELD_CLASS, Panel } from '../../components/ui.tsx'
import { cn } from '../../lib/cn.ts'
import { MarkableArea, MarkableWords } from '../../components/word-lookup.tsx'
import { Turn } from '../chat/Turn.tsx'
import { useChat } from '../chat/useChat.ts'
import { useTts } from '../tts/useTts.ts'
import { highlightPassage } from './highlight.ts'
import { useReadingVocabulary, WordPopover, type SelectedWord } from './ReadingVocabulary.tsx'

/** Bitta abzats + uning tinglash tugmasi. */
function Paragraph({ text, index, items, prefix, selectedId, onSelect }: {
  text: string; index: number; items: VocabularySuggestion[]; prefix: string; selectedId?: string
  onSelect: (item: VocabularySuggestion, trigger: HTMLButtonElement) => void
}) {
  const tts = useTts()
  const parts = useMemo(() => highlightPassage(text, items.map(item => item.word)), [text, items])
  const key = `p-${index}`
  const busy = tts.loadingKey === key
  const speaking = tts.speakingKey === key

  return (
    <div className="group flex gap-2">
      <button
        type="button"
        onClick={() => void tts.speak(text, key)}
        title="Shu abzatsni tinglash"
        aria-label="Shu abzatsni tinglash"
        className={cn(
          'mt-1 grid size-6 shrink-0 place-items-center rounded-lg transition',
          speaking
            ? 'bg-accent-500/20 text-accent-300'
            : 'text-mist-600 hover:bg-mist-50/5 hover:text-accent-300',
        )}
      >
        {busy ? (
          <IconSpinner className="size-3.5 animate-spin" />
        ) : (
          <IconSpeaker className="size-3.5" />
        )}
      </button>
      <p className="reading-text min-w-0 flex-1 text-mist-200">{parts.map(part => {
        const item = part.itemIndex === null ? undefined : items[part.itemIndex]
        const id = `${prefix}-${index}-${part.offset}`
        return item ? <button key={part.offset} id={id} type="button" aria-haspopup="dialog" aria-expanded={selectedId === id} aria-label={`${part.text} ma’nosi`} onClick={event => onSelect(item, event.currentTarget)} className="inline rounded bg-brand-500/10 px-0.5 text-brand-200 underline decoration-brand-400/50 decoration-dotted underline-offset-4 transition hover:bg-brand-500/25 focus-visible:outline-2 focus-visible:outline-brand-400">{part.text}</button> : <MarkableWords key={part.offset} text={part.text} offset={index * 1000000 + part.offset} />
      })}</p>
    </div>
  )
}

export function PassagePane({
  title,
  passage,
  badge,
  difficulty = 'A1',
}: {
  title: string
  passage: string
  /** Sarlavha yonidagi qo'shimcha belgi (masalan "keshdan"). */
  badge?: string
  difficulty?: Difficulty
}) {
  const tts = useTts()
  const chat = useChat({ mode: 'reading', extraContext: passage })
  const [draft, setDraft] = useState('')
  const [largeText, setLargeText] = useState(false)
  const vocabulary = useReadingVocabulary(passage, difficulty)
  const [selected, setSelected] = useState<SelectedWord | null>(null)
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const prefix = useId()
  useEffect(() => { setSelected(null); setSaved(new Set()) }, [passage, difficulty])
  const closePopover = useCallback((restoreFocus = false) => {
    if (restoreFocus) selected?.trigger.focus({ preventScroll: true })
    setSelected(null)
  }, [selected])
  const askRef = useRef<HTMLTextAreaElement | null>(null)

  const paragraphs = useMemo(
    () =>
      passage
        .split(/\n{2,}/)
        .map((part) => part.trim())
        .filter((part) => part !== ''),
    [passage],
  )

  function ask() {
    const text = draft.trim()
    if (text === '' || chat.busy) return
    setDraft('')
    void chat.send(text)
  }

  return (
    <Panel className="flex min-h-0 flex-col overflow-hidden">
      {/* --- Sarlavha --- */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line/10 bg-accent-500/10 px-4 py-3">
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-mist-50">
          {title}
        </h3>
        <button type="button" aria-label="Katta matn" aria-pressed={largeText} onClick={() => setLargeText(!largeText)} className="rounded-lg border border-line/15 px-2 py-1 text-xs text-mist-400">{largeText ? 'A−' : 'A+'}</button>
        {badge !== undefined && <Chip tone="accent">{badge}</Chip>}
        <button
          type="button"
          onClick={() => void tts.speak(passage, 'passage')}
          className="rounded-lg px-2 py-0.5 text-xs text-mist-500 transition
            hover:bg-mist-50/5 hover:text-accent-300"
        >
          {tts.loadingKey === 'passage'
            ? 'Yuklanmoqda…'
            : tts.speakingKey === 'passage'
              ? '⏹ To‘xtatish'
              : '🔊 Butun matn'}
        </button>
      </div>

      <div className="border-b border-line/10 px-5 py-2.5 text-xs text-mist-500" aria-live="polite">
        {vocabulary.busy ? 'Matndagi foydali so‘zlar tahlil qilinmoqda. O‘qishni boshlashingiz mumkin…' : vocabulary.error ? <span>So‘zlar tahlili yuklanmadi. <button type="button" onClick={vocabulary.retry} className="text-brand-200 underline">Qayta urinish</button></span> : `${vocabulary.items.length} ta foydali so‘z va birikma yashil bilan belgilandi. Ma’nosini ko‘rish va bankka saqlash uchun bosing.`}
      </div>

      {/* --- Matn --- */}
      <div style={{ '--reading-size': largeText ? '1.25rem' : '1.075rem' } as CSSProperties} className="min-h-0 flex-1 overflow-y-auto px-5 py-6 lg:max-h-[55vh]">
        <MarkableArea storageKey={`reading-${title}-${passage.length}`} source="reading" topic={title} className="space-y-5">
          {paragraphs.map((paragraph, index) => (
            <Paragraph key={index} text={paragraph} index={index} items={vocabulary.items} prefix={prefix} selectedId={selected?.trigger.id} onSelect={(item, trigger) => setSelected(current => current?.trigger === trigger ? null : { item, trigger })} />
          ))}
        </MarkableArea>
        <p className="mt-6 text-[11px] text-mist-600">Istalgan so‘zni bosing — ma’nosi chiqadi. Bosib turib suring — matn sariq bilan belgilanadi.</p>
      </div>
      {selected && <WordPopover key={selected.item.word} selected={selected} title={title} saved={saved.has(selected.item.word)} onClose={closePopover} onSaved={() => setSaved(previous => new Set(previous).add(selected.item.word))} />}

      {/* --- AI dan so'rash --- */}
      <div className="border-t border-line/10 bg-ink-950/20 p-3">
        {chat.turns.length > 0 && (
          <div className="mb-3 max-h-72 space-y-3 overflow-y-auto pr-1">
            {chat.turns.map((turn) => (
              <Turn
                key={turn.id}
                turn={turn}
                conversationId={chat.conversationId}
                onAskAboutMistakes={(prompt) => setDraft(prompt)}
              />
            ))}
          </div>
        )}

        <div className="flex items-end gap-2">
          <textarea
            ref={askRef}
            value={draft}
            rows={1}
            spellCheck={false}
            placeholder="Shu matn bo'yicha so'rang — masalan «2-abzatsning asosiy fikri nima?»"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                ask()
              }
            }}
            className={cn(FIELD_CLASS, 'max-h-32 resize-none')}
          />
          {chat.busy ? (
            <Button variant="outline" onClick={chat.stop}>
              To'xtatish
            </Button>
          ) : (
            <Button onClick={ask} disabled={draft.trim() === ''}>
              <IconArrowRight className="size-4" />
            </Button>
          )}
        </div>

        {chat.turns.length > 0 && (
          <button
            type="button"
            onClick={chat.reset}
            className="mt-2 inline-flex items-center gap-1.5 text-xs text-mist-600
              transition hover:text-mist-300"
          >
            <IconRefresh className="size-3" />
            Suhbatni tozalash
          </button>
        )}
      </div>
    </Panel>
  )
}
