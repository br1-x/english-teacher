import { useEffect, useRef, useState } from 'react'
import { api, type Difficulty, type VocabularySuggestion } from '../../api/client.ts'
import { Button, ErrorBox, Panel } from '../../components/ui.tsx'
import { IconCheck, IconLightbulb, IconPlus, IconSpeaker } from '../../components/icons.tsx'
import { useTts } from '../tts/useTts.ts'
import { WordPicture } from './WordPicture.tsx'

export function VocabularySuggestions({ context, mode = 'vocabulary', difficulty = 'B1', onSaved, onInsert }: {
  context: string
  mode?: 'vocabulary' | 'lookup' | 'task1' | 'task2'
  difficulty?: Difficulty
  onSaved?: () => void
  onInsert?: (word: string) => void
}) {
  const [items, setItems] = useState<VocabularySuggestion[] | null>(null)
  const [expanded, setExpanded] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState<string | null>(null)
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const controller = useRef<AbortController | null>(null)
  const tts = useTts()

  useEffect(() => {
    controller.current?.abort()
    setItems(null); setBusy(false); setError(null); setSaved(new Set())
    return () => controller.current?.abort()
  }, [context, mode, difficulty])

  async function suggest() {
    if (busy || context.trim().length < 2) return
    const request = new AbortController()
    controller.current = request
    setBusy(true); setError(null)
    try {
      const response = await api.vocabularySuggestions({ context, mode, difficulty }, request.signal)
      if (!request.signal.aborted) { setItems(response.items); setExpanded(true) }
    } catch (caught) {
      if (!request.signal.aborted) setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      if (!request.signal.aborted) setBusy(false)
    }
  }

  async function save(item: VocabularySuggestion) {
    if (saving !== null) return
    setSaving(item.word); setError(null)
    try {
      await api.progress.addVocabulary({
        word: item.word, translation_uz: item.translation_uz,
        definition_en: item.definition_en, example_en: item.example_en,
        phonetic: item.phonetic || null,
        topic: mode === 'vocabulary' ? context.slice(0, 100) : mode === 'lookup' ? null : 'Writing',
      })
      setSaved(previous => new Set(previous).add(item.word))
      onSaved?.()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setSaving(null) }
  }

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="outline" onClick={() => void suggest()} loading={busy} disabled={context.trim().length < 2}>
        <IconLightbulb className="size-4" />{busy ? 'So‘zlar tayyorlanmoqda…' : items ? 'Yana so‘rash' : mode === 'lookup' ? 'Lug‘atdan qidirish' : mode === 'vocabulary' ? 'So‘zlar tayyorlash' : 'Hint — foydali so‘zlar'}
      </Button>
      {items && <><span className="text-xs text-mist-500">{items.length} ta so‘z va birikma</span><button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="text-xs text-brand-200 underline">{expanded ? 'Yashirish' : 'So‘zlarni ko‘rsatish'}</button></>}
    </div>
    {error && <ErrorBox message={error} onRetry={items ? undefined : () => void suggest()} />}
    {tts.error && <p role="alert" className="text-xs text-danger-400">Talaffuz: {tts.error}</p>}
    {items && expanded && <div className={`grid min-w-0 gap-3 sm:grid-cols-2 ${mode === 'task1' || mode === 'task2' ? 'max-h-[32rem] overflow-y-auto overscroll-contain p-1' : ''}`}>
      {items.map(item => <Panel key={item.word} raised className="min-w-0 space-y-3 p-4">
        <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h4 className="break-words text-base font-semibold text-mist-50">{item.word}</h4>{item.phonetic && <p className="mt-1 text-xs text-mist-500">{item.phonetic}</p>}</div><button type="button" aria-label={`${item.word} talaffuzi`} disabled={tts.loadingKey === item.word} onClick={() => void tts.speak(item.word, item.word)} className="rounded-lg p-2 text-brand-300"><IconSpeaker className="size-4" /></button></div>
        <p className="text-sm text-brand-200">{item.translation_uz}</p>
        {item.provider === 'Wisdom' && <div className="space-y-2"><a href={item.source_url} target="_blank" rel="noreferrer" className="text-xs text-mist-500 underline">Wisdom lug‘ati{item.word_class ? ` · ${item.word_class}` : ''}</a>{[['BrE', item.br_audio], ['AmE', item.us_audio]].map(([label, url]) => url && <label key={label} className="block space-y-1 text-xs text-mist-500"><span>{label}</span><audio controls preload="none" src={url} className="h-9 w-full" /></label>)}</div>}
        <p className="text-xs leading-relaxed text-mist-500">{item.definition_en}</p>
        <p className="rounded-lg bg-ink-950/40 p-3 text-sm leading-relaxed text-mist-200">{item.example_en}</p>
        <p className="text-xs leading-relaxed text-mist-500">{item.usage_uz}</p>
        <details className="text-xs text-mist-500"><summary>Rasm bilan eslab qolish</summary><div className="mt-2"><LazyPicture word={item.word} meaning={item.definition_en} imageUrl={item.image_url ?? ''} /></div></details>
        <div className="flex flex-wrap gap-2 border-t border-line/10 pt-3">
          {onInsert && <Button variant="outline" onClick={() => onInsert(item.word)}>Matnga qo‘yish</Button>}
          <Button variant="ghost" disabled={saved.has(item.word) || saving !== null} loading={saving === item.word} onClick={() => void save(item)}>{saved.has(item.word) ? <IconCheck className="size-3.5" /> : <IconPlus className="size-3.5" />}{saved.has(item.word) ? 'Bankka saqlandi' : 'Bankka saqlash'}</Button>
        </div>
      </Panel>)}
    </div>}
  </div>
}

/** Yopiq details ichidagi rasmlar tarmoqni ortiqcha band qilmaydi. */
function LazyPicture({ word, meaning, imageUrl = '' }: { word: string; meaning: string; imageUrl?: string }) {
  const [visible, setVisible] = useState(false)
  const element = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect() }
    })
    if (element.current) observer.observe(element.current)
    return () => observer.disconnect()
  }, [])
  return <div ref={element}>{visible && <WordPicture word={word} meaning={meaning} imageUrl={imageUrl} />}</div>
}
