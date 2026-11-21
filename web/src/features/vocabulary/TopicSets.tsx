import { useEffect, useMemo, useState } from 'react'
import { api } from '../../api/client.ts'
import { Button, ErrorBox, Loading } from '../../components/ui.tsx'
import { IconArrowLeft, IconCheck, IconPlus, IconSpeaker } from '../../components/icons.tsx'
import { toast } from '../../components/feedback.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useTts } from '../tts/useTts.ts'
import { localImageFor } from './local-images.ts'
import type { TopicWord, VocabTopic } from './ielts-topic-types.ts'

const key = (word: string) => word.trim().toLowerCase()

/** IELTS topic word sets; the data ships in the bundle (offline, APK) and loads lazily. */
export function TopicSets({ onAdded }: { onAdded: () => void }) {
  const topics = useAsync(() => import('./ielts-topics.ts').then(m => m.IELTS_TOPICS), [])
  const bank = useAsync(() => api.progress.vocabulary(1000), [])
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const [openId, setOpenId] = useState<string | null>(null)

  useEffect(() => {
    if (bank.state.kind === 'ready') setSaved(new Set(bank.state.data.map(card => key(card.word))))
  }, [bank.state])

  if (topics.state.kind === 'loading') return <Loading label="Mavzular yuklanmoqda…" />
  if (topics.state.kind === 'error') return <ErrorBox message={topics.state.message} onRetry={topics.reload} />
  const all = topics.state.data
  const open = all.find(topic => topic.id === openId)
  const markSaved = (words: string[]) => { setSaved(old => new Set([...old, ...words.map(key)])); onAdded() }

  if (open) return <TopicDetail topic={open} saved={saved} bankReady={bank.state.kind === 'ready'} onBack={() => setOpenId(null)} onSaved={markSaved} />
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-mist-50">IELTS mavzular boʼyicha soʼzlar</h2>
        <p className="mt-1 text-sm leading-relaxed text-mist-400">
          Speaking va Writing'da eng koʼp kerak boʼladigan 12 ta mavzu. Soʼzni lugʼatingizga qoʼshing — u takrorlash navbatiga tushadi.
        </p>
        {bank.state.kind === 'error' && <p className="mt-2 text-xs text-mist-500">Saqlangan soʼzlarni tekshirib boʼlmadi: {bank.state.message}</p>}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {all.map(topic => {
          const have = topic.words.filter(word => saved.has(key(word.word))).length
          const done = have === topic.words.length
          return (
            <button key={topic.id} type="button" onClick={() => setOpenId(topic.id)}
              className="group flex flex-col gap-2 rounded-2xl border border-line/10 bg-ink-900 p-4 text-left transition hover:border-brand-400/40 hover:bg-brand-500/5 active:scale-[0.98]">
              <span aria-hidden="true" className="text-2xl">{topic.emoji}</span>
              <span>
                <span className="block font-semibold text-mist-100">{topic.title}</span>
                <span className="block text-xs text-mist-500">{topic.uz}</span>
              </span>
              <span className="mt-auto space-y-1.5">
                <span className="flex justify-between text-[11px] text-mist-500"><span>{topic.words.length} soʼz</span><span className={done ? 'text-ok-400' : ''}>{have} saqlangan</span></span>
                <span className="block h-1.5 overflow-hidden rounded-full bg-mist-50/8">
                  <span className="block h-full rounded-full bg-brand-400 transition-all" style={{ width: `${Math.round(have / topic.words.length * 100)}%` }} />
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function TopicDetail({ topic, saved, bankReady, onBack, onSaved }: {
  topic: VocabTopic; saved: ReadonlySet<string>; bankReady: boolean
  onBack: () => void; onSaved: (words: string[]) => void
}) {
  const tts = useTts()
  const [busy, setBusy] = useState<string | null>(null)
  const [bulk, setBulk] = useState<{ done: number; total: number } | null>(null)
  const missing = useMemo(() => topic.words.filter(word => !saved.has(key(word.word))), [topic, saved])

  async function add(word: TopicWord) {
    const card = await api.progress.addVocabulary({
      word: word.word, translation_uz: word.uz, example_en: word.example, phonetic: word.ipa ?? null,
      part_of_speech: word.pos, definition_en: `Collocation: ${word.collocation}`, topic: `IELTS · ${topic.title}`, source: 'ielts-topic',
    })
    return card
  }

  async function addOne(word: TopicWord) {
    setBusy(word.word)
    try {
      const card = await add(word)
      onSaved([word.word])
      toast(card.created === false ? `“${word.word}” lugʼatingizda allaqachon bor` : `“${word.word}” lugʼatga qoʼshildi`, card.created === false ? 'info' : 'success', '📚')
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : String(caught), 'error')
    } finally { setBusy(null) }
  }

  async function addAll() {
    const queue = missing
    setBulk({ done: 0, total: queue.length })
    const added: string[] = []
    try {
      for (const word of queue) {
        await add(word)
        added.push(word.word)
        setBulk({ done: added.length, total: queue.length })
      }
      toast(`${added.length} ta soʼz lugʼatga qoʼshildi`, 'success', '📚')
    } catch (caught) {
      toast(`${added.length} ta qoʼshildi, keyin xato: ${caught instanceof Error ? caught.message : String(caught)}`, 'error')
    } finally {
      if (added.length) onSaved(added)
      setBulk(null)
    }
  }

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="flex items-center gap-1.5 text-xs font-medium text-mist-400 hover:text-mist-100">
        <IconArrowLeft className="size-4" /> Barcha mavzular
      </button>
      <header className="section-hero flex flex-wrap items-center gap-4">
        <span aria-hidden="true" className="text-4xl">{topic.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">IELTS mavzu · {topic.words.length} soʼz</p>
          <h2 className="mt-1 text-xl font-bold text-mist-50">{topic.title}</h2>
          <p className="text-sm text-mist-400">{topic.uz}</p>
        </div>
        <Button onClick={() => void addAll()} disabled={!bankReady || !missing.length || bulk !== null} loading={bulk !== null} className="text-xs">
          {bulk ? `${bulk.done} / ${bulk.total}` : missing.length ? <><IconPlus className="size-4" />Hammasini qoʼshish ({missing.length})</> : <><IconCheck className="size-4" />Hammasi saqlangan</>}
        </Button>
      </header>
      <ul className="space-y-2">
        {topic.words.map(word => {
          const isSaved = saved.has(key(word.word))
          const image = localImageFor(word.word)
          const speakKey = `topic-${word.word}`
          return (
            <li key={word.word} className="flex gap-3 rounded-2xl border border-line/10 bg-ink-900 p-4">
              {image && <img src={image} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl object-cover" />}
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-base font-semibold text-mist-50">{word.word}</span>
                  {word.ipa && <span className="font-mono text-xs text-mist-500">{word.ipa}</span>}
                  <span className="rounded-full bg-mist-50/6 px-2 py-0.5 text-[10px] text-mist-400">{word.pos}</span>
                </div>
                <p className="text-sm font-medium text-brand-200">{word.uz}</p>
                <p className="text-sm leading-relaxed text-mist-300">{word.example}</p>
                <p className="text-xs text-mist-500">Collocation: <span className="text-mist-300">{word.collocation}</span></p>
              </div>
              <div className="flex shrink-0 flex-col items-center gap-2">
                <button type="button" aria-label={`${word.word} talaffuzi`} onClick={() => void tts.speak(word.word, speakKey)}
                  className={`grid size-9 place-items-center rounded-xl transition ${tts.speakingKey === speakKey ? 'bg-brand-500/20 text-brand-200' : 'text-mist-400 hover:bg-mist-50/5 hover:text-brand-200'}`}>
                  <IconSpeaker className="size-4" />
                </button>
                <button type="button" disabled={isSaved || busy === word.word || bulk !== null || !bankReady} onClick={() => void addOne(word)}
                  aria-label={isSaved ? `${word.word} saqlangan` : `${word.word} ni lugʼatga qoʼshish`}
                  className={`grid size-9 place-items-center rounded-xl transition ${isSaved ? 'bg-ok-500/15 text-ok-400' : 'bg-brand-500/12 text-brand-200 hover:bg-brand-500/20'} disabled:cursor-default`}>
                  {isSaved ? <IconCheck className="size-4" /> : <IconPlus className="size-4" />}
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      {tts.error && <p role="alert" className="text-xs text-danger-400">Talaffuz yuklanmadi: {tts.error}</p>}
    </div>
  )
}
