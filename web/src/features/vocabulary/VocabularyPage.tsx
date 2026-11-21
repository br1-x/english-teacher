/**
 * Lug'at — SRS takrorlash va so'z banki.
 *
 * Ikki bo'lim:
 *   1. TAKRORLASH — bugun muddati kelgan so'zlar (SM-2 bo'yicha).
 *      Kuniga bir marta bajariladigan ish; shuning uchun u birinchi
 *      bo'lim va sukut bo'yicha ochiladi.
 *   2. BANK — barcha so'zlar: holati, aniqligi, keyingi sanasi.
 *
 * Nega bitta sahifada? Chunki ular bir-birisiz ma'nosiz: takrorlash
 * navbati bankdan to'ladi, bank esa takrorlash natijasida o'zgaradi.
 * Alohida sahifalar o'quvchini "qaysi biriga kirishim kerak?" degan
 * savol bilan qoldirardi.
 */

import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { DailyLesson } from './DailyLesson.tsx'
import { LearningHero } from '../../components/LearningUI.tsx'

import { api, type VocabularyCard } from '../../api/client.ts'
import {
  IconPlus,
  IconSpeaker,
  IconSpinner,
  IconVocabulary,
} from '../../components/icons.tsx'
import {
  Button,
  Chip,
  EmptyState,
  ErrorBox,
  Field,
  Loading,
  Panel,
  SectionTitle,
  Segmented,
  FIELD_CLASS,
} from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { cn } from '../../lib/cn.ts'
import { formatDue } from '../../lib/date.ts'
import { useTts } from '../tts/useTts.ts'
import { VocabularySuggestions } from './VocabularySuggestions.tsx'
import { ReviewSession } from './ReviewSession.tsx'
import { TopicSets } from './TopicSets.tsx'

/** Holat -> rang. Kalitlar `crud` dagi qiymatlar bilan bir xil. */
const STATUS_STYLES: Record<string, { label: string; tone: 'brand' | 'warn' | 'accent' | 'ok' }> = {
  new: { label: 'yangi', tone: 'brand' },
  learning: { label: "o'rganilmoqda", tone: 'warn' },
  review: { label: 'takrorlashda', tone: 'accent' },
  mastered: { label: "o'zlashtirilgan", tone: 'ok' },
  skipped: { label: 'almashtirilgan', tone: 'accent' },
}

const STATUS_FILTERS = [
  { value: 'all', label: 'Hammasi' },
  { value: 'new', label: 'Yangi' },
  { value: 'learning', label: "O'rganilmoqda" },
  { value: 'review', label: 'Takrorlashda' },
  { value: 'mastered', label: "O'zlashtirilgan" },
  { value: 'skipped', label: 'Almashtirilgan' },
] as const

type StatusFilter = (typeof STATUS_FILTERS)[number]['value']

/** Bankdagi bitta qator. */
function WordRow({ card }: { card: VocabularyCard }) {
  const tts = useTts()
  const key = `bank-${card.id}`
  const status = STATUS_STYLES[card.status] ?? {
    label: card.status,
    tone: 'neutral' as const,
  }

  return (
    <li className="flex items-center gap-3 px-3 py-2.5 transition hover:bg-mist-50/[0.03]">
      <button
        type="button"
        onClick={() => void tts.speak(card.word, key)}
        aria-label={`${card.word} talaffuzini eshitish`}
        className="grid size-7 shrink-0 place-items-center rounded-lg text-mist-600
          transition hover:bg-mist-50/5 hover:text-accent-300"
      >
        {tts.loadingKey === key ? (
          <IconSpinner className="size-3.5 animate-spin" />
        ) : (
          <IconSpeaker className="size-3.5" />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <details><summary className="text-sm text-mist-100">
          {card.word}
          {card.phonetic !== null && card.phonetic !== '' && (
            <span className="ml-2 text-xs text-mist-600">{card.phonetic}</span>
          )}
        </summary><div className="space-y-2 py-3 text-xs leading-relaxed text-mist-500"><p>{card.definition_en}</p><p className="text-mist-200">{card.example_en}</p></div></details>
        {(card.translation_uz !== null && card.translation_uz !== '') ||
        (card.definition_en !== null && card.definition_en !== '') ? (
          <p className="truncate text-xs text-mist-500">
            {card.translation_uz || card.definition_en}
          </p>
        ) : null}
      </div>

      {tts.error && <p role="alert" className="text-xs text-danger-400">{tts.error}</p>}
      <span className="hidden shrink-0 text-xs text-mist-600 sm:block">
        {card.times_seen > 0 ? `${Math.round(card.accuracy * 100)}%` : '—'}
      </span>

      <span className="hidden w-28 shrink-0 text-right text-xs text-mist-600 md:block">
        {formatDue(card.due_at)}
      </span>

      <span className="shrink-0">
        <Chip tone={status.tone}>{status.label}</Chip>
      </span>
    </li>
  )
}

/** Yangi so'z qo'shish shakli. */
function AddWordForm({ onAdded }: { onAdded: () => void }) {
  const [open, setOpen] = useState(false)
  const [word, setWord] = useState('')
  if (!open) return <Button variant="outline" onClick={() => setOpen(true)}><IconPlus className="size-4" />So'z qo'shish</Button>
  return <div className="w-full space-y-4 rounded-2xl border border-line/10 bg-ink-950/20 p-4">
    <Field label="O‘rganmoqchi bo‘lgan so‘z yoki birikma" hint="Lug‘atdan tarjima, talaffuz va misol oling. Keyin bankka saqlang.">
      <input autoFocus value={word} maxLength={120} onChange={event => setWord(event.target.value)} placeholder="Masalan: sustainable" className={FIELD_CLASS} />
    </Field>
    <VocabularySuggestions context={word} mode="lookup" onSaved={onAdded} />
    <Button variant="ghost" onClick={() => setOpen(false)}>Yopish</Button>
  </div>
}

/** Bank bo'limi. */
function BankTab({ onAdded }: { onAdded: () => void }) {
  const [reloadKey, setReloadKey] = useState(0)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')

  const bank = useAsync(() => api.progress.vocabulary(300), [reloadKey])
  const all = bank.state.kind === 'ready' ? bank.state.data : []

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return all.filter((card) => {
      if (status !== 'all' && card.status !== status) return false
      if (needle === '') return true
      return (
        card.word.toLowerCase().includes(needle) ||
        (card.translation_uz ?? '').toLowerCase().includes(needle) ||
        (card.definition_en ?? '').toLowerCase().includes(needle)
      )
    })
  }, [all, query, status])

  return (
    <div className="space-y-5">
      <Panel className="p-6">
        <SectionTitle
          title="So'z banki"
          subtitle="Har bir so'zning holati va keyingi takrorlash sanasi."
          action={<AddWordForm onAdded={() => { setReloadKey((key) => key + 1); onAdded() }} />}
        />

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={query}
            placeholder="Qidirish…"
            onChange={(event) => setQuery(event.target.value)}
            className={cn(FIELD_CLASS, 'max-w-64')}
          />
          <Segmented
            value={status}
            onChange={setStatus}
            options={STATUS_FILTERS.map((item) => ({
              value: item.value,
              label: item.label,
            }))}
          />
          <span className="text-xs text-mist-600">
            {filtered.length} / {all.length} so'z
          </span>
        </div>
      </Panel>

      {bank.state.kind === 'loading' && <Loading label="So'zlar yuklanmoqda…" />}

      {bank.state.kind === 'error' && (
        <ErrorBox message={bank.state.message} onRetry={bank.reload} />
      )}

      {bank.state.kind === 'ready' && all.length === 0 && (
        <Panel>
          <EmptyState
            icon={<IconVocabulary className="size-5" />}
            title="Bank bo'sh"
            hint="Birinchi so'zni qo'shing — u darhol takrorlash navbatiga tushadi."
          />
        </Panel>
      )}

      {bank.state.kind === 'ready' && all.length > 0 && filtered.length === 0 && (
        <Panel>
          <EmptyState
            icon={<IconVocabulary className="size-5" />}
            title="Hech narsa topilmadi"
            hint="Qidiruv so'zini o'zgartiring yoki filtrni «Hammasi» ga qaytaring."
          />
        </Panel>
      )}

      {filtered.length > 0 && (
        <Panel className="overflow-hidden">
          <ul className="divide-y divide-line/5">
            {filtered.map((card) => (
              <WordRow key={card.id} card={card} />
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}

export function VocabularyPage() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab') ?? (params.get('view') === 'review' ? 'review' : null)
  const tab = raw === 'review' || raw === 'bank' || raw === 'topics' ? raw : 'learn'
  const setTab = (value: 'learn' | 'review' | 'bank' | 'topics') => setParams(value === 'learn' ? {} : { tab: value })
  const [dueKey, setDueKey] = useState(0)

  const due = useAsync(() => api.progress.vocabularyDue(20), [dueKey])

  return (
    <div className="animate-rise space-y-5">
      <LearningHero eyebrow="Vocabulary lab" title="So‘zni bilishdan — uni ishlatishgacha." description="Ma’noni tushuning, talaffuzni tinglang va o‘z gapingizni tuzing. Takrorlash vaqti kelganda esa xotirangizni yana sinaymiz." aside={<span className="learning-orbit" aria-hidden="true"><IconVocabulary className="size-10" /></span>}>
        <div className="flex flex-wrap gap-3 text-xs text-mist-400"><span className="rounded-full border border-line/15 px-3 py-2">01 · Yangi so‘z</span><span className="rounded-full border border-line/15 px-3 py-2">02 · Faol mashq</span><span className="rounded-full border border-line/15 px-3 py-2">03 · Oraliq takrorlash</span>{due.state.kind === 'ready' && <button type="button" onClick={() => setTab('review')} className="rounded-full bg-brand-500/15 px-3 py-2 text-brand-200">{due.state.data.length === 20 ? '20+' : due.state.data.length} ta so‘z takrorlashda →</button>}</div>
      </LearningHero>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'learn', label: 'Bugungi dars' },
          { value: 'review', label: 'Xotirani sinash' },
          { value: 'topics', label: 'IELTS mavzular' },
          { value: 'bank', label: 'So‘zlarim' },
        ]}
      />

      {tab === 'learn' ? (
        <DailyLesson onCompleted={() => setDueKey(key => key + 1)} />
      ) : tab === 'review' ? (
        <>
          {due.state.kind === 'loading' && <Loading label="Navbat yuklanmoqda…" />}
          {due.state.kind === 'error' && (
            <ErrorBox message={due.state.message} onRetry={due.reload} />
          )}
          {due.state.kind === 'ready' && (
            <ReviewSession
              cards={due.state.data}
              onFinished={() => setDueKey((key) => key + 1)}
            />
          )}
        </>
      ) : tab === 'topics' ? (
        <TopicSets onAdded={() => setDueKey(key => key + 1)} />
      ) : (
        <BankTab onAdded={() => setDueKey(key => key + 1)} />
      )}
    </div>
  )
}
