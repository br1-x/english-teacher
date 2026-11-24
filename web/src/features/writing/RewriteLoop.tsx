/**
 * Essay rewrite loop: the learner fixes the flagged sentences themselves (the AI accepts them or
 * gives a hint), taps Band 7+ phrase upgrades into the draft, then sees the re-graded band.
 */
import { useEffect, useMemo, useState } from 'react'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { MascotBubble } from '../../components/mascot/Mascot.tsx'
import { ErrorBox } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { cn } from '../../lib/cn.ts'
import '../shared/play.css'
import { diffWords } from './diff.ts'
import { containsPhrase, replacePhrase, writingExtrasApi, type PhraseUpgrade, type RevisionSentence, type WritingRevision } from './writing-extras-api.ts'

function errorText(caught: unknown) {
  return caught instanceof Error ? caught.message : String(caught)
}

/** The original essay with every accepted rewrite put in place. */
function draftFrom(body: string, revision: WritingRevision) {
  if (revision.revised_body) return revision.revised_body
  return revision.sentences.reduce((text, item) => item.status === 'accepted' ? text.replace(item.original, item.rewrite) : text, body)
}

function bandTone(band: number) {
  return band >= 7 ? 'text-ok-400' : band >= 5.5 ? 'text-warn-400' : 'text-danger-400'
}

/** Tap-to-replace chips: plain phrase → stronger alternative. */
export function UpgradeChips({ upgrades, text, onApply }: { upgrades: PhraseUpgrade[]; text: string; onApply: (upgrade: PhraseUpgrade) => void }) {
  const [open, setOpen] = useState<string | null>(null)
  return <div className="flex flex-wrap gap-2">
    {upgrades.map(item => {
      const present = containsPhrase(text, item.plain)
      return <div key={item.plain} className="max-w-full">
        <button type="button" disabled={!present} onClick={() => { onApply(item); setOpen(item.plain) }}
          className={cn('inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-xl border-2 px-2.5 py-1.5 text-left text-xs font-bold transition',
            present ? 'border-brand-400/40 bg-brand-500/8 text-mist-100 hover:border-brand-400' : 'border-ok-500/30 bg-ok-500/8 text-ok-400')}>
          {present ? <><span className="text-mist-400 line-through decoration-danger-400/60">{item.plain}</span><span aria-hidden="true">→</span><span className="text-brand-200">{item.better}</span></>
            : <>✓ {item.better}</>}
        </button>
        {open === item.plain && item.why_uz && <p className="mt-1 px-1 text-[11px] text-mist-500">{item.why_uz}</p>}
      </div>
    })}
  </div>
}

function SentenceCard({ item, busy, onCheck, onReveal, onApply }: {
  item: RevisionSentence; busy: boolean
  onCheck: (text: string) => void; onReveal: () => void; onApply: (text: string) => void
}) {
  const [text, setText] = useState(item.rewrite || item.original)
  const done = item.status !== 'open'
  return <div className={cn('play-card space-y-2.5 p-4', item.status === 'accepted' && 'border-ok-500/40')}>
    <div className="flex items-start gap-2">
      <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-xs font-black',
        item.status === 'accepted' ? 'bg-ok-500 text-white' : item.status === 'revealed' ? 'bg-warn-500/20 text-warn-400' : 'bg-mist-50/8 text-mist-400')}>
        {item.status === 'accepted' ? '✓' : item.index + 1}</span>
      <p className="text-sm leading-relaxed text-mist-300"><span className="rounded bg-danger-500/10 px-1 text-danger-300">{item.original}</span></p>
    </div>
    {item.why_uz && <p className="text-xs leading-relaxed text-mist-400">💡 {item.why_uz}</p>}

    {item.status === 'accepted' && <div className="space-y-1 rounded-xl bg-ok-500/8 p-3 text-sm">
      <p className="font-bold text-ok-400">{item.rewrite}</p>
      {item.hint_uz && <p className="text-xs text-mist-400">{item.hint_uz}</p>}
      {item.improved && item.improved !== item.rewrite && <p className="text-[11px] text-mist-500">Yana bir variant: {item.improved}</p>}
    </div>}
    {item.status === 'revealed' && item.improved && <div className="space-y-2 rounded-xl bg-warn-500/8 p-3 text-sm">
      <p className="text-xs font-black uppercase tracking-wide text-warn-400">Tavsiya etilgan variant</p>
      <p className="font-bold text-mist-100">{item.improved}</p>
      <button type="button" className="play-chip" onClick={() => onApply(item.improved!)}>Matnga qoʼllash</button>
    </div>}

    {!done && <>
      <textarea value={text} onChange={event => setText(event.target.value)} rows={2} maxLength={600} spellCheck={false}
        aria-label="Tuzatilgan gap" className="w-full resize-y rounded-xl border-2 border-line/15 bg-transparent p-3 text-sm font-semibold leading-relaxed text-mist-100 outline-none focus:border-brand-400" />
      {item.hint_uz && <p role="status" className="rounded-xl bg-warn-500/10 p-2.5 text-xs font-semibold leading-relaxed text-warn-300">🤔 {item.hint_uz}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="play-btn !px-4 !py-2.5 !text-xs" disabled={busy || text.trim().length < 2} onClick={() => onCheck(text)}>{busy ? 'Tekshirilmoqda…' : 'Tekshirish'}</button>
        {item.can_reveal && <button type="button" className="text-xs font-bold text-mist-500 hover:text-mist-300" disabled={busy} onClick={onReveal}>Javobni koʼrsatish</button>}
      </div>
    </>}
  </div>
}

export function RewriteLoop({ submissionId, body, band, labels, onLoaded }: {
  submissionId: number
  body: string
  band: number | null
  labels: Record<string, string>
  onLoaded?: (revision: WritingRevision | null) => void
}) {
  const loaded = useAsync(() => writingExtrasApi.revision(submissionId), [submissionId])
  const [revision, setRevision] = useState<WritingRevision | null>(null)
  const [draft, setDraft] = useState(body)
  const [busy, setBusy] = useState<number | 'finish' | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (loaded.state.kind !== 'ready') return
    const data = loaded.state.data
    setRevision(data)
    if (data) setDraft(draftFrom(body, data))
    onLoaded?.(data)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per loaded revision
  }, [loaded.state])

  const changes = useMemo(() => diffWords(body, draft), [body, draft])
  if (loaded.state.kind === 'error') return <ErrorBox message={loaded.state.message} onRetry={loaded.reload} />
  if (!revision || (revision.sentences.length === 0 && revision.upgrades.length === 0)) return null

  const fixed = revision.sentences.filter(item => item.status !== 'open').length
  const total = revision.sentences.length
  const edited = draft.trim() !== body.trim()
  const graded = revision.revised_band !== null && revision.revised_body === draft.trim()

  async function act(index: number | 'finish', call: () => Promise<WritingRevision>, after?: (next: WritingRevision) => void) {
    setBusy(index); setError(null)
    try {
      const next = await call()
      setRevision(next)
      after?.(next)
    } catch (caught) { setError(errorText(caught)) } finally { setBusy(null) }
  }

  const check = (item: RevisionSentence, text: string) => void act(item.index, () => writingExtrasApi.check(submissionId, item.index, text), next => {
    const updated = next.sentences[item.index]!
    if (updated.status === 'accepted') {
      celebrate('correct')
      setDraft(old => old.replace(item.original, updated.rewrite))
    }
  })

  const finish = () => void act('finish', () => writingExtrasApi.finish(submissionId, draft.trim()), next => {
    celebrate('complete')
    if (next.xp_awarded) { toast(`+${next.xp_awarded} XP`, 'success', '⚡'); notifyProgress() }
  })

  return <section className="space-y-4">
    <MascotBubble mood="write" size={64}>
      <p className="font-black text-mist-50">✍️ Endi oʼzingiz tuzating</p>
      <p className="text-sm font-semibold text-mist-400">Belgilangan gaplarni qayta yozing — Selfi tekshiradi va kerak boʼlsa maslahat beradi. Keyin yangilangan bandni koʼrasiz.</p>
    </MascotBubble>

    {total > 0 && <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div className="play-bar flex-1"><i style={{ width: `${(fixed / total) * 100}%` }} /></div>
        <span className="text-xs font-black tabular-nums text-mist-400">{fixed}/{total}</span>
      </div>
      {revision.sentences.map(item => <SentenceCard key={`${item.index}-${item.status}`} item={item} busy={busy === item.index}
        onCheck={text => check(item, text)}
        onReveal={() => void act(item.index, () => writingExtrasApi.reveal(submissionId, item.index))}
        onApply={text => setDraft(old => old.replace(item.original, text))} />)}
    </div>}

    {revision.upgrades.length > 0 && <div className="play-card space-y-3 p-4">
      <div>
        <p className="text-sm font-black text-mist-100">🚀 Band 7+ iboralar</p>
        <p className="text-xs text-mist-500">Bosing — ibora matnda darhol almashadi.</p>
      </div>
      <UpgradeChips upgrades={revision.upgrades} text={draft} onApply={item => setDraft(old => replacePhrase(old, item.plain, item.better))} />
    </div>}

    {error && <ErrorBox message={error} />}

    {edited && <div className="play-card space-y-3 p-4">
      <p className="text-sm font-black text-mist-100">📝 Yangilangan matn</p>
      <p className="whitespace-pre-line text-sm leading-7 text-mist-300">
        {changes.map((part, index) => part.kind === 'same' ? <span key={index}>{part.text}</span>
          : part.kind === 'add' ? <mark key={index} className="rounded bg-ok-500/15 px-0.5 text-ok-400">{part.text}</mark>
            : <del key={index} className="text-danger-400/70">{part.text}</del>)}
      </p>
      {!graded && <button type="button" className="play-btn w-full" disabled={busy !== null} onClick={finish}>
        {busy === 'finish' ? 'Qayta baholanmoqda…' : 'Yangilangan bandni koʼrish'}</button>}
    </div>}

    {graded && revision.revised_band !== null && <div className="play-card play-pop space-y-3 p-5 text-center">
      <p className="eyebrow text-mist-500">Yangilangan band (taxminiy)</p>
      <p className="text-4xl font-black tabular-nums">
        {band !== null && <><span className={bandTone(band)}>{band.toFixed(1)}</span><span className="mx-2 text-mist-600">→</span></>}
        <span className={bandTone(revision.revised_band)}>{revision.revised_band.toFixed(1)}</span>
      </p>
      {revision.revised_criteria && <div className="grid grid-cols-2 gap-2 text-left">
        {Object.entries(revision.revised_criteria).map(([key, value]) => <div key={key} className="rounded-xl bg-mist-50/5 px-3 py-2">
          <p className="truncate text-[11px] font-bold text-mist-500">{labels[key] ?? key}</p>
          <p className={cn('text-lg font-black tabular-nums', bandTone(value))}>{value.toFixed(1)}</p>
        </div>)}
      </div>}
      <p className="text-[11px] text-mist-600">Gaplarni tuzatish odatda Grammatika va Lugʼat mezonlarini koʼtaradi; Task Response uchun gʼoyalarni ham kuchaytiring.</p>
    </div>}
  </section>
}

/** While writing: curated plain phrases found in the draft, with one-tap stronger alternatives. */
export function LivePhraseHints({ text, onChange }: { text: string; onChange: (next: string) => void }) {
  const catalogue = useAsync(() => writingExtrasApi.phraseUpgrades(), [])
  const all = catalogue.state.kind === 'ready' ? catalogue.state.data.upgrades : []
  // Longer phrases first, and a phrase inside an already listed one is skipped ("a big problem" / "big problem").
  const found = all.filter(item => containsPhrase(text, item.plain))
    .filter((item, _, list) => !list.some(other => other !== item && other.plain.includes(item.plain)))
    .slice(0, 5)
  if (found.length === 0) return null
  return <div className="space-y-2 border-t border-line/10 px-4 py-3">
    <p className="text-xs font-black text-brand-200">🚀 Band 7+ uchun kuchliroq iboralar</p>
    <UpgradeChips upgrades={found} text={text} onApply={item => onChange(replacePhrase(text, item.plain, item.better))} />
  </div>
}
