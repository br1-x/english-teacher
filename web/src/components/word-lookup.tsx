import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { api, ApiError, type VocabularySuggestion } from '../api/client.ts'
import { useAsync } from '../hooks/useAsync.ts'
import { useHaptics } from '../hooks/useHaptics.ts'
import { useTts } from '../features/tts/useTts.ts'
import { localImageFor } from '../features/vocabulary/local-images.ts'
import { Button } from './ui.tsx'
import { IconCheck, IconClose, IconPlus, IconSpeaker } from './icons.tsx'
import { toast } from './feedback.tsx'
import { lookupForm, rangeBetween, tokenize, toggleRange } from './word-tokens.ts'

const LONG_PRESS_MS = 380
const MOVE_TOLERANCE = 10

export interface Selection { phrase: string; offsets: number[]; rect: DOMRect }
interface MarkContext {
  marks: ReadonlySet<number>
  preview: ReadonlySet<number>
  saved: ReadonlySet<string>
}
const Context = createContext<MarkContext | null>(null)

function readMarks(key: string): Set<number> {
  try {
    const raw = localStorage.getItem(`selfeng-marks:${key}`)
    return new Set(raw ? (JSON.parse(raw) as number[]) : [])
  } catch { return new Set() }
}

/**
 * Text area where a tap on a word shows its meaning and a long press (or a drag
 * after it, a mouse selection, or right-click like the IELTS computer test)
 * highlights words instead of opening the copy menu. Highlights persist per text.
 */
export function MarkableArea({ storageKey, source, topic, className = '', lookup = true, children }: {
  storageKey: string; source: 'reading' | 'listening'; topic?: string; className?: string
  /** Off during an exam: a press only highlights, nothing reveals meanings. */
  lookup?: boolean
  children: ReactNode
}) {
  const [marks, setMarks] = useState<Set<number>>(() => readMarks(storageKey))
  const [preview, setPreview] = useState<Set<number>>(new Set())
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const [selection, setSelection] = useState<Selection | null>(null)
  const area = useRef<HTMLDivElement>(null)
  const press = useRef<{ x: number; y: number; offset: number; timer: number; marking: boolean; order: number[]; range: number[] } | null>(null)
  const haptics = useHaptics()

  useEffect(() => { setMarks(readMarks(storageKey)) }, [storageKey])
  const persist = useCallback((next: Set<number>) => {
    setMarks(next)
    try {
      if (next.size) localStorage.setItem(`selfeng-marks:${storageKey}`, JSON.stringify([...next]))
      else localStorage.removeItem(`selfeng-marks:${storageKey}`)
    } catch { /* Highlights stay for this visit. */ }
  }, [storageKey])

  const words = () => [...(area.current?.querySelectorAll<HTMLElement>('[data-w]') ?? [])]
  const elementFor = (offset: number) => area.current?.querySelector<HTMLElement>(`[data-w="${offset}"]`) ?? null
  const phraseFor = (range: number[]) => range.map(offset => elementFor(offset)?.dataset.word ?? '').filter(Boolean).join(' ')
  const rectFor = (range: number[]) => {
    const first = elementFor(range[0]!)?.getBoundingClientRect()
    const last = elementFor(range[range.length - 1]!)?.getBoundingClientRect()
    return first && last ? new DOMRect(Math.min(first.left, last.left), first.top, Math.abs(last.right - first.left), last.bottom - first.top) : null
  }
  const open = (range: number[]) => {
    const rect = rectFor(range)
    const phrase = phraseFor(range)
    if (rect && phrase) setSelection({ phrase, offsets: range, rect })
  }
  const markAndOpen = (range: number[]) => {
    if (!range.length) return
    persist(toggleRange(marks, range))
    haptics.tap()
    if (lookup) open(range)
  }

  function cancelPress() {
    if (press.current) clearTimeout(press.current.timer)
    press.current = null
    setPreview(new Set())
  }

  useEffect(() => {
    const node = area.current
    if (!node) return
    // While dragging a highlight on touch screens the page must not scroll.
    const block = (event: TouchEvent) => { if (press.current?.marking) event.preventDefault() }
    node.addEventListener('touchmove', block, { passive: false })
    return () => node.removeEventListener('touchmove', block)
  }, [])

  function onPointerDown(event: React.PointerEvent) {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-w]')
    if (!target || (event.pointerType === 'mouse' && event.button !== 0)) return
    const offset = Number(target.dataset.w)
    const timer = window.setTimeout(() => {
      if (!press.current) return
      press.current.marking = true
      press.current.order = words().map(element => Number(element.dataset.w))
      press.current.range = [offset]
      setPreview(new Set([offset]))
      haptics.tap()
    }, LONG_PRESS_MS)
    press.current = { x: event.clientX, y: event.clientY, offset, timer, marking: false, order: [], range: [offset] }
  }

  function onPointerMove(event: React.PointerEvent) {
    const current = press.current
    if (!current) return
    if (!current.marking) {
      if (Math.hypot(event.clientX - current.x, event.clientY - current.y) > MOVE_TOLERANCE) cancelPress()
      return
    }
    const over = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-w]')
    if (!over || !area.current?.contains(over)) return
    current.range = rangeBetween(current.order, current.offset, Number(over.dataset.w))
    setPreview(new Set(current.range))
  }

  function onPointerUp() {
    const current = press.current
    if (!current) return
    clearTimeout(current.timer)
    press.current = null
    setPreview(new Set())
    if (current.marking) markAndOpen(current.range)
    else if (lookup) open([current.offset])
  }

  function onPointerCancel() {
    // Some Android WebViews cancel the pointer once a long press is recognised.
    if (press.current?.marking) onPointerUp()
    else cancelPress()
  }

  function onMouseUp(event: React.MouseEvent) {
    // Selecting text inside an answer box must keep working.
    if ((event.target as HTMLElement).closest('input, textarea, select')) return
    const native = window.getSelection()
    if (!native || native.isCollapsed || !area.current) return
    const range = words().filter(element => native.containsNode(element, true)).map(element => Number(element.dataset.w))
    native.removeAllRanges()
    cancelPress()
    markAndOpen(range)
  }

  function onContextMenu(event: React.MouseEvent) {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-w]')
    if (!target) return
    event.preventDefault()
    if (press.current?.marking) return
    if (event.nativeEvent instanceof PointerEvent && event.nativeEvent.pointerType !== 'mouse') return
    cancelPress(); markAndOpen([Number(target.dataset.w)])
  }

  const value = useMemo(() => ({ marks, preview, saved }), [marks, preview, saved])
  return <Context.Provider value={value}>
    <div ref={area} className={`markable-text ${className}`}
      style={{ WebkitTouchCallout: 'none' }}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel} onMouseUp={onMouseUp} onContextMenu={onContextMenu}>
      {children}
    </div>
    {selection && <WordPopover key={selection.phrase + selection.offsets[0]} selection={selection} source={source} topic={topic}
      marked={selection.offsets.every(offset => marks.has(offset))}
      onToggleMark={() => { persist(toggleRange(marks, selection.offsets)); haptics.tap() }}
      onSaved={word => setSaved(old => new Set(old).add(word))}
      onClose={() => setSelection(null)} />}
  </Context.Provider>
}

/** Words of one text fragment inside a MarkableArea. `offset` keeps fragments distinct. */
export function MarkableWords({ text, offset = 0 }: { text: string; offset?: number }) {
  const context = useContext(Context)
  const tokens = useMemo(() => tokenize(text, offset), [text, offset])
  if (!context) return <>{text}</>
  return <>{tokens.map(token => {
    if (token.kind === 'gap') return <span key={token.offset}>{token.text}</span>
    const marked = context.marks.has(token.offset)
    const previewing = context.preview.has(token.offset)
    const saved = context.saved.has(lookupForm(token.text))
    return <span key={token.offset} data-w={token.offset} data-word={token.text}
      className={[
        'cursor-pointer rounded-[3px] transition-colors [-webkit-tap-highlight-color:transparent] [@media(pointer:coarse)]:select-none',
        previewing ? 'bg-brand-400/35' : marked ? 'bg-amber-300/40 text-inherit' : 'hover:bg-mist-50/8',
        saved ? 'underline decoration-brand-400 decoration-2 underline-offset-4' : '',
      ].join(' ')}>{token.text}</span>
  })}</>
}

/**
 * Saves a looked-up word (with its dictionary entry when there is one) to the learner's vocabulary
 * and tells them; resolves to false when the word was already saved.
 */
export async function saveWord(word: string, entry: VocabularySuggestion | null, source: 'reading' | 'listening', topic?: string) {
  const card = await api.progress.addVocabulary({
    word, translation_uz: entry?.translation_uz || null, definition_en: entry?.definition_en || null,
    example_en: entry?.example_en || null, phonetic: entry?.phonetic || null,
    part_of_speech: entry?.word_class || null, topic: topic?.slice(0, 60) || null, source,
  })
  toast(card.created === false ? `“${card.word}” lug‘atingizda allaqachon bor` : `“${card.word}” lug‘atga qo‘shildi`,
    card.created === false ? 'info' : 'success', card.created === false ? '📘' : '📚')
  return card.created !== false
}

/** Meaning, pronunciation and "save" for a tapped word. Without `onToggleMark` it only looks words up. */
export function WordPopover({ selection, source, topic, marked = false, onToggleMark, onSaved, onClose }: {
  selection: Selection; source: 'reading' | 'listening'; topic?: string; marked?: boolean
  onToggleMark?: () => void; onSaved: (word: string) => void; onClose: () => void
}) {
  const word = lookupForm(selection.phrase)
  const dictionary = useAsync(() => api.vocabularyDictionary(word), [word])
  const entry = dictionary.state.kind === 'ready' ? dictionary.state.data : null
  const tts = useTts()
  const haptics = useHaptics()
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [imageFailed, setImageFailed] = useState(false)
  const popup = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number; width: number }>({ left: 12, top: 12, width: 300 })
  const image = !imageFailed ? localImageFor(word) : null

  useLayoutEffect(() => {
    const width = Math.min(320, window.innerWidth - 24)
    const height = popup.current?.offsetHeight ?? 220
    const below = selection.rect.bottom + 8
    const top = below + height <= window.innerHeight - 12 ? below : selection.rect.top - height - 8
    setPosition({ width, left: Math.max(12, Math.min(selection.rect.left, window.innerWidth - width - 12)), top: Math.max(12, top) })
  }, [selection, entry, error, image])

  useEffect(() => {
    const outside = (event: PointerEvent) => { if (!popup.current?.contains(event.target as Node)) onClose() }
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    const scroll = (event: Event) => { if (!popup.current?.contains(event.target as Node)) onClose() }
    // Registered after the opening tap finishes so that tap does not close it.
    const timer = setTimeout(() => document.addEventListener('pointerdown', outside), 0)
    document.addEventListener('keydown', key)
    window.addEventListener('scroll', scroll, true)
    window.addEventListener('resize', onClose)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', key)
      window.removeEventListener('scroll', scroll, true)
      window.removeEventListener('resize', onClose)
    }
  }, [onClose])

  async function save() {
    if (saving || done) return
    setSaving(true); setError(null)
    try {
      await saveWord(word, entry, source, topic)
      setDone(true); onSaved(word); haptics.correct()
    } catch (caught) {
      setError(caught instanceof ApiError || caught instanceof Error ? caught.message : String(caught))
    } finally { setSaving(false) }
  }

  return createPortal(<div ref={popup} role="dialog" aria-label={`${selection.phrase} ma’nosi`}
    style={{ ...position, maxHeight: 'min(26rem, calc(100dvh - 24px))' }}
    className="animate-fade fixed z-[65] space-y-3 overflow-y-auto rounded-2xl border border-line/15 bg-ink-900 p-4 text-sm shadow-2xl">
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <p className="break-words text-lg font-semibold text-mist-50">{selection.phrase}</p>
        {entry?.phonetic && <p className="mt-0.5 font-mono text-xs text-mist-500">{entry.phonetic}</p>}
      </div>
      <button type="button" aria-label="Tinglash" onClick={() => void tts.speak(selection.phrase, 'lookup')}
        className="rounded-lg p-2 text-brand-300 hover:bg-brand-500/10"><IconSpeaker className="size-4" /></button>
      <button type="button" aria-label="Yopish" onClick={onClose} className="rounded-lg p-2 text-mist-500 hover:bg-mist-50/5"><IconClose className="size-4" /></button>
    </div>
    {image && <img src={image} alt="" onError={() => setImageFailed(true)} className="h-28 w-full rounded-xl object-cover" />}
    {dictionary.state.kind === 'loading' && <div className="space-y-2" aria-label="Ma’no qidirilmoqda">
      <div className="animate-shimmer h-4 w-2/3 rounded bg-mist-50/8" /><div className="animate-shimmer h-3 w-full rounded bg-mist-50/8" />
    </div>}
    {entry?.translation_uz && <p className="font-medium leading-relaxed text-brand-200">{entry.translation_uz}</p>}
    {entry?.definition_en && <p className="text-xs leading-relaxed text-mist-400">{entry.definition_en}</p>}
    {dictionary.state.kind === 'ready' && !entry && <p className="text-xs text-mist-500">Lug‘atda topilmadi. Baribir bankka saqlab, keyin takrorlashingiz mumkin.</p>}
    {dictionary.state.kind === 'error' && <p className="text-xs text-mist-500">Ma’noni yuklab bo‘lmadi: {dictionary.state.message}</p>}
    {(error || tts.error) && <p role="alert" className="text-xs text-danger-400">{error || tts.error}</p>}
    <div className={`grid gap-2 ${onToggleMark ? 'grid-cols-2' : 'grid-cols-1'}`}>
      {onToggleMark && <Button variant="outline" onClick={onToggleMark} className="text-xs">
        <span aria-hidden="true" className={`size-3 rounded-sm ${marked ? 'bg-mist-500' : 'bg-amber-300'}`} />{marked ? 'Belgini olish' : 'Belgilash'}
      </Button>}
      <Button variant={done ? 'ghost' : 'primary'} loading={saving} disabled={done} onClick={() => void save()} className="text-xs">
        {done ? <IconCheck className="size-4" /> : <IconPlus className="size-4" />}{done ? 'Saqlandi' : 'Lug‘atga'}
      </Button>
    </div>
    {onToggleMark && <p className="text-[10px] leading-relaxed text-mist-600">Maslahat: so‘zni bosib turing va suring — bir nechta so‘z belgilanadi.</p>}
  </div>, document.body)
}
