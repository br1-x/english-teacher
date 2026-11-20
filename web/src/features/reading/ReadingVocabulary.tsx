import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { api, type Difficulty, type VocabularySuggestion } from '../../api/client.ts'
import { IconCheck, IconClose, IconPlus, IconSpeaker } from '../../components/icons.tsx'
import { Button } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useTts } from '../tts/useTts.ts'
import { localImageFor } from '../vocabulary/local-images.ts'
import { toast } from '../../components/feedback.tsx'

// Reopening the same passage does not require another analysis in this session.
const cache = new Map<string, VocabularySuggestion[]>()

export function useReadingVocabulary(passage: string, difficulty: Difficulty) {
  const [items, setItems] = useState<VocabularySuggestion[]>([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const key = `${difficulty}:${passage}`
    const cached = cache.get(key)
    setError(null)
    if (cached) { setItems(cached); setBusy(false); return }
    const controller = new AbortController()
    setItems([]); setBusy(true)
    api.readingVocabulary(passage, difficulty, controller.signal).then(result => {
      if (controller.signal.aborted) return
      if (cache.size >= 10) cache.delete(cache.keys().next().value!)
      cache.set(key, result.items)
      setItems(result.items)
    }).catch(caught => {
      if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : String(caught))
    }).finally(() => { if (!controller.signal.aborted) setBusy(false) })
    return () => controller.abort()
  }, [passage, difficulty, version])
  return { items, busy, error, retry: () => setVersion(value => value + 1) }
}

export interface SelectedWord { item: VocabularySuggestion; trigger: HTMLButtonElement }

export function WordPopover({ selected, title, saved, onSaved, onClose }: {
  selected: SelectedWord
  title: string
  saved: boolean
  onSaved: () => void
  onClose: (restoreFocus?: boolean) => void
}) {
  const { item, trigger } = selected
  const popup = useRef<HTMLDivElement | null>(null)
  const close = useRef<HTMLButtonElement | null>(null)
  const [position, setPosition] = useState({ left: 12, top: 12, width: 320 })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const tts = useTts()
  const dictionary = useAsync(() => api.vocabularyDictionary(item.word), [item.word])
  const entry = dictionary.state.kind === 'ready' ? dictionary.state.data : null

  useLayoutEffect(() => {
    const rect = trigger.getBoundingClientRect()
    const width = Math.min(340, window.innerWidth - 24)
    const height = Math.min(popup.current?.offsetHeight ?? 350, window.innerHeight - 24)
    const below = rect.bottom + 8
    setPosition({ width, left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
      top: Math.max(12, Math.min(below + height <= window.innerHeight - 12 ? below : rect.top - height - 8, window.innerHeight - height - 12)) })
  }, [trigger, entry, error, saved])

  useEffect(() => {
    close.current?.focus({ preventScroll: true })
    const outside = (event: PointerEvent) => {
      if (!popup.current?.contains(event.target as Node) && !trigger.contains(event.target as Node)) onClose()
    }
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); onClose(true) } }
    const scroll = (event: Event) => { if (!popup.current?.contains(event.target as Node)) onClose() }
    const resize = () => onClose()
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', key)
    window.addEventListener('scroll', scroll, true)
    window.addEventListener('resize', resize)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', key)
      window.removeEventListener('scroll', scroll, true)
      window.removeEventListener('resize', resize)
    }
  }, [trigger, onClose])

  async function save() {
    if (saving || saved) return
    setSaving(true); setError(null)
    try {
      await api.progress.addVocabulary({ word: item.word, translation_uz: item.translation_uz,
        definition_en: item.definition_en, example_en: item.example_en, phonetic: entry?.phonetic || item.phonetic || null,
        part_of_speech: entry?.word_class || null, topic: title.slice(0, 60), source: 'reading' })
        .then(card => toast(card.created === false ? `“${card.word}” lug‘atingizda allaqachon bor` : `“${card.word}” lug‘atga qo‘shildi`, card.created === false ? 'info' : 'success', '📚'))
      onSaved()
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setSaving(false) }
  }

  return createPortal(<div ref={popup} role="dialog" aria-label={`${item.word} ma’nosi`} style={{ ...position, maxHeight: 'min(28rem, calc(100dvh - 24px))' }} className="fixed z-50 space-y-3 overflow-y-auto rounded-2xl border border-line/15 bg-ink-900 p-4 text-sm shadow-2xl">
    <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><p className="break-words text-lg font-semibold text-mist-50">{item.word}</p>{(entry?.phonetic || item.phonetic) && <p className="mt-1 text-xs text-mist-500">{entry?.phonetic || item.phonetic}</p>}</div><button type="button" aria-label="So‘zni tinglash" onClick={() => void tts.speak(item.word, item.word)} className="rounded-lg p-2 text-brand-300"><IconSpeaker className="size-4" /></button><button ref={close} type="button" aria-label="Ma’no oynasini yopish" onClick={() => onClose(true)} className="rounded-lg p-2 text-mist-500"><IconClose className="size-4" /></button></div>
    {localImageFor(item.word) && <img src={localImageFor(item.word)!} alt="" className="h-28 w-full rounded-xl object-cover" onError={event => { event.currentTarget.hidden = true }} />}
    <div><p className="text-[10px] text-mist-500">Matndagi ma’nosi</p><p className="mt-1 font-medium text-brand-200">{item.translation_uz}</p></div>
    <p className="text-xs leading-relaxed text-mist-400">{item.definition_en}</p>
    <p className="rounded-lg bg-mist-50/5 p-3 text-xs leading-relaxed text-mist-300">{item.example_en}</p>
    <p className="text-xs leading-relaxed text-mist-500">{item.usage_uz}</p>
    {entry?.translation_uz && <details className="text-xs text-mist-500"><summary className="cursor-pointer">Wisdom lug‘atida</summary><p className="mt-2 leading-relaxed">{entry.translation_uz}</p>{entry.br_audio && <audio controls preload="none" src={entry.br_audio} className="mt-2 h-9 w-full" />}<a href={entry.source_url} target="_blank" rel="noreferrer" className="mt-2 inline-block underline">Wisdom manbasi</a></details>}
    {(error || tts.error) && <p role="alert" className="text-xs text-danger-400">{error || tts.error}</p>}
    <Button variant={saved ? 'ghost' : 'outline'} disabled={saved || saving} loading={saving} onClick={() => void save()}>{saved ? <IconCheck className="size-4" /> : <IconPlus className="size-4" />}{saved ? 'Bankka saqlandi' : 'Bankka qo‘shish'}</Button>
  </div>, document.body)
}
