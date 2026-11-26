import { useState } from 'react'
import { drillReports, type DrillReportGroup, type DrillReportReason } from '../../api/drill-reports.ts'
import { toast } from '../../components/feedback.tsx'
import { ErrorBox, Loading } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'

const REASON_LABELS: Record<DrillReportReason, string> = {
  translation: 'Notoʼgʼri tarjima',
  answer: 'Javob notoʼgʼri',
  meaningless: 'Maʼnosiz gap',
  other: 'Boshqa',
}

/** Admin: learner-reported drills grouped by topic and drill, with regenerate / dismiss actions. */
export function DrillQualityTab() {
  const [reload, setReload] = useState(0)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { state } = useAsync(() => drillReports.list(), [reload])

  async function act(key: string, run: () => Promise<string>) {
    if (busy) return
    setBusy(key); setError(null)
    try {
      toast(await run(), 'success')
      setReload(n => n + 1)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setBusy(null) }
  }

  if (state.kind === 'loading') return <Loading label="Yuklanmoqda..." />
  if (state.kind === 'error') return <ErrorBox message={state.message} />
  const groups = state.data.groups
  if (!groups.length) return <p className="rounded-2xl border border-line/10 bg-ink-900 p-5 text-sm text-mist-400">Ochiq xabarlar yoʼq.</p>

  const topics = new Map<string, DrillReportGroup[]>()
  for (const group of groups) topics.set(group.topic_id, [...(topics.get(group.topic_id) ?? []), group])

  return <div className="space-y-5">
    <p className="text-xs text-mist-500">
      {groups.length} ta mashq, {groups.reduce((sum, g) => sum + g.count, 0)} ta xabar.
      «Qayta yaratish» mavzuning AI mashqlarini almashtiradi; boshlangan darslar eski mashqlarda qoladi.
    </p>
    {error && <ErrorBox message={error} />}
    {[...topics.entries()].map(([topicId, items]) => <section key={topicId} className="space-y-3 rounded-2xl border border-line/10 bg-ink-900 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-mist-100">{items[0]!.title}</p>
          <p className="text-xs text-mist-500">{items[0]!.level ?? '—'} · {topicId} · {items.reduce((sum, g) => sum + g.count, 0)} ta xabar</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {items.some(g => g.source !== 'story') && <button type="button" disabled={busy !== null}
            onClick={() => void act(`regen:${topicId}`, async () => {
              const result = await drillReports.regenerate(topicId)
              return `${result.drills} ta yangi mashq, ${result.resolved} ta xabar yopildi.`
            })}
            className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
            {busy === `regen:${topicId}` ? 'Yaratilmoqda…' : 'Qayta yaratish'}
          </button>}
          {items.some(g => g.source === 'story') && <button type="button" disabled={busy !== null}
            onClick={() => void act(`story:${topicId}`, async () => {
              const result = await drillReports.regenerateStory(topicId)
              return `Yangi hikoya: ${result.lines} qator, ${result.questions} savol; ${result.resolved} ta xabar yopildi.`
            })}
            className="rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
            {busy === `story:${topicId}` ? 'Yaratilmoqda…' : 'Hikoyani qayta yaratish'}
          </button>}
        </div>
      </div>
      {items.map(group => <article key={group.drill_key} className="space-y-2 rounded-xl border border-line/10 bg-ink-950/40 p-3 text-sm">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="rounded-full bg-danger-400/15 px-2 py-0.5 font-semibold text-danger-400">{group.count} ta xabar</span>
          {Object.entries(group.reasons).map(([reason, n]) => <span key={reason} className="rounded-full border border-line/15 px-2 py-0.5 text-mist-300">
            {REASON_LABELS[reason as DrillReportReason] ?? reason}: {n}
          </span>)}
          <span className="text-mist-500">{KIND_LABELS[group.drill.kind] ?? group.drill.kind}{group.source === 'local' ? ' · dars nazariyasidan' : ''}{group.in_cache ? '' : ' · keshda yoʼq'}</span>
        </div>
        <DrillContent drill={group.drill} />
        {group.comments.length > 0 && <ul className="space-y-1 border-l-2 border-line/15 pl-3 text-xs text-mist-400">
          {group.comments.map((comment, index) => <li key={index}>«{comment}»</li>)}
        </ul>}
        <div className="flex justify-end">
          <button type="button" disabled={busy !== null}
            onClick={() => void act(`dismiss:${group.drill_key}`, async () => {
              const result = await drillReports.dismiss(topicId, group.drill_key)
              return `${result.resolved} ta xabar yopildi.`
            })}
            className="rounded-lg border border-line/15 px-3 py-1.5 text-xs text-mist-300 disabled:opacity-50">
            {busy === `dismiss:${group.drill_key}` ? 'Yopilmoqda…' : 'Eʼtiborsiz qoldirish'}
          </button>
        </div>
      </article>)}
    </section>)}
  </div>
}

const KIND_LABELS: Record<string, string> = {
  choose: 'tanlash', order: 'gap tuzish', gap: 'boʼsh joy', listen: 'tinglab tuzish', spot: 'xatoni topish',
  say: 'ovoz chiqarib aytish', translate: 'tarjima', story_line: 'hikoya qatori', story_question: 'hikoya savoli',
}

function DrillContent({ drill }: { drill: DrillReportGroup['drill'] }) {
  const alternatives = drill.alternatives?.filter(Boolean) ?? []
  return <div className="space-y-1 text-mist-200">
    {drill.kind === 'choose' && <>
      {drill.prompt_uz && <p className="text-mist-400">{drill.prompt_uz}</p>}
      <ul className="space-y-0.5">{drill.options?.map(option => <li key={option}
        className={option === drill.answer ? 'font-semibold text-ok-400' : undefined}>{option === drill.answer ? '✓ ' : '• '}{option}</li>)}</ul>
    </>}
    {drill.kind === 'order' && <>
      <p><span className="text-mist-500">Tarjima: </span>{drill.translation_uz}</p>
      <p className="text-xs text-mist-400">Bloklar: {drill.tokens?.join(' · ')}</p>
      <p className="font-semibold text-ok-400">✓ {drill.answer}</p>
    </>}
    {drill.kind === 'gap' && <>
      <p>{drill.sentence} {drill.hint && <span className="text-mist-500">{drill.hint}</span>}</p>
      <p className="font-semibold text-ok-400">✓ {drill.answer}</p>
    </>}
    {(drill.kind === 'listen' || drill.kind === 'translate') && <>
      {drill.audio_text && <p><span className="text-mist-500">Eshitiladi: </span>{drill.audio_text}</p>}
      {drill.source_uz && <p><span className="text-mist-500">Oʼzbekcha: </span>{drill.source_uz}</p>}
      <p className="text-xs text-mist-400">Bloklar: {drill.tokens?.join(' · ')}</p>
      <p className="font-semibold text-ok-400">✓ {drill.answer}</p>
    </>}
    {(drill.kind === 'spot' || drill.kind === 'say') && <>
      <p>{drill.sentence}</p>
      {drill.correction && <p className="font-semibold text-ok-400">✓ {drill.correction} → {drill.answer}</p>}
      {drill.translation_uz && <p className="text-xs text-mist-400">{drill.translation_uz}</p>}
    </>}
    {drill.kind === 'story_line' && <>
      <p><span className="text-mist-500">{drill.speaker}: </span>{drill.text_en}</p>
      <p className="text-xs text-mist-400">{drill.text_uz}</p>
    </>}
    {drill.kind === 'story_question' && <>
      {drill.prompt_uz && <p className="text-mist-400">{drill.prompt_uz}</p>}
      <ul className="space-y-0.5">{drill.options?.map(option => <li key={option}
        className={option === drill.answer ? 'font-semibold text-ok-400' : undefined}>{option === drill.answer ? '✓ ' : '• '}{option}</li>)}</ul>
    </>}
    {alternatives.length > 0 && <p className="text-xs text-mist-400">Muqobil: {alternatives.join(' / ')}</p>}
    {drill.explanation_uz && <p className="text-xs text-mist-400">{drill.explanation_uz}</p>}
  </div>
}
