import { useState } from 'react'
import { api, type VocabularySuggestion } from '../../api/client.ts'
import { toast } from '../../components/feedback.tsx'
import { IconCheck, IconPlus, IconSpeaker } from '../../components/icons.tsx'
import { saveWord } from '../../components/word-lookup.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useTts } from '../tts/useTts.ts'

/** "New words of this test": everything the learner looked up during the test, ready to save. */
export function LookedUpWords({ words, topic }: { words: string[]; topic: string }) {
  const entries = useAsync(() => Promise.all(words.map(word => api.vocabularyDictionary(word).catch(() => null))), [words])
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState<string | null>(null)
  const tts = useTts()
  const list = entries.state.kind === 'ready' ? entries.state.data : null

  async function add(word: string, entry: VocabularySuggestion | null) {
    setBusy(word)
    try {
      await saveWord(word, entry, 'reading', topic)
      setSaved(old => new Set(old).add(word))
    } catch (caught) { toast(caught instanceof Error ? caught.message : String(caught), 'error') }
    finally { setBusy(null) }
  }

  async function addAll() {
    setBusy('*')
    let added = 0
    try {
      for (const [index, word] of words.entries()) {
        if (saved.has(word)) continue
        const entry = list?.[index] ?? null
        const card = await api.progress.addVocabulary({
          word, translation_uz: entry?.translation_uz || null, definition_en: entry?.definition_en || null,
          example_en: entry?.example_en || null, phonetic: entry?.phonetic || null,
          part_of_speech: entry?.word_class || null, topic: topic.slice(0, 60) || null, source: 'reading',
        })
        if (card.created !== false) added += 1
        setSaved(old => new Set(old).add(word))
      }
      toast(added ? `${added} ta soʼz lugʼatga qoʼshildi` : 'Bu soʼzlar lugʼatingizda bor edi', added ? 'success' : 'info', '📚')
    } catch (caught) { toast(caught instanceof Error ? caught.message : String(caught), 'error') }
    finally { setBusy(null) }
  }

  const left = words.filter(word => !saved.has(word)).length
  return <section className="play-card space-y-3 p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="text-lg font-black text-mist-50">Bu testdagi yangi soʼzlar</h2>
        <p className="text-xs font-bold text-mist-500">Test davomida maʼnosini koʼrgan {words.length} ta soʼzingiz</p>
      </div>
      {left > 0 && <button type="button" className="play-btn !px-4 !py-2 text-sm" disabled={busy !== null} onClick={() => void addAll()}>
        {busy === '*' ? 'Qoʼshilmoqda…' : 'Hammasini lugʼatga'}
      </button>}
    </div>
    <ul className="divide-y divide-line/10">
      {words.map((word, index) => {
        const entry = list?.[index] ?? null
        const done = saved.has(word)
        return <li key={word} className="flex items-center gap-3 py-2.5">
          <button type="button" aria-label={`${word} — tinglash`} onClick={() => void tts.speak(word, word)}
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-500/12 text-brand-300 hover:bg-brand-500/20">
            <IconSpeaker className="size-4" />
          </button>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-black text-mist-50">{word}{entry?.phonetic && <span className="ml-2 font-mono text-xs font-normal text-mist-500">{entry.phonetic}</span>}</span>
            <span className="block truncate text-sm text-mist-400">
              {entries.state.kind === 'loading' ? '…' : entry?.translation_uz || 'tarjima topilmadi'}
            </span>
          </span>
          <button type="button" disabled={done || busy !== null} onClick={() => void add(word, entry)}
            aria-label={done ? `${word} saqlandi` : `${word} — lugʼatga qoʼshish`}
            className={`grid size-9 shrink-0 place-items-center rounded-xl border-2 transition ${done ? 'border-transparent bg-ok-500/15 text-ok-400' : 'border-line/20 text-mist-300 hover:border-brand-400 hover:text-brand-300'}`}>
            {done ? <IconCheck className="size-4" /> : <IconPlus className="size-4" />}
          </button>
        </li>
      })}
    </ul>
  </section>
}
