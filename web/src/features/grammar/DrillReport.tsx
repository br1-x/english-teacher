import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { GrammarDrill } from '../../api/client.ts'
import { drillReports, type DrillReportReason } from '../../api/drill-reports.ts'
import { toast } from '../../components/feedback.tsx'
import { Button, ErrorBox } from '../../components/ui.tsx'

const REASONS: Array<{ id: DrillReportReason; label: string; orderOnly?: boolean }> = [
  { id: 'translation', label: 'Notoʼgʼri tarjima', orderOnly: true },
  { id: 'answer', label: 'Javob notoʼgʼri' },
  { id: 'meaningless', label: 'Maʼnosiz gap' },
  { id: 'other', label: 'Boshqa' },
]
const COMMENT_MAX = 500

/** Small flag on every drill step: the learner tells the admin a drill looks wrong. */
export function DrillReportButton({ topicId, attemptId, drillId, kind }: {
  topicId: string; attemptId: string; drillId: number; kind: GrammarDrill['kind']
}) {
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState<Set<number>>(() => new Set())
  const done = sent.has(drillId)
  return <>
    <button type="button" onClick={() => setOpen(true)} aria-label="Xato bor — xabar berish"
      title="Xato bor"
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${done
        ? 'border-amber-400/40 text-amber-300' : 'border-line/15 text-mist-400 hover:border-line/30 hover:text-mist-200'}`}>
      <FlagIcon filled={done} />
      <span className="hidden sm:inline">Xato bor</span>
    </button>
    {open && <DrillReportSheet topicId={topicId} attemptId={attemptId} drillId={drillId} kind={kind}
      onClose={() => setOpen(false)}
      onSent={() => { setSent(old => new Set(old).add(drillId)); setOpen(false) }} />}
  </>
}

function DrillReportSheet({ topicId, attemptId, drillId, kind, onClose, onSent }: {
  topicId: string; attemptId: string; drillId: number; kind: GrammarDrill['kind']
  onClose: () => void; onSent: () => void
}) {
  const [reason, setReason] = useState<DrillReportReason | null>(null)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const reasons = REASONS.filter(r => !r.orderOnly || kind === 'order' || kind === 'translate')

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function send() {
    if (!reason || busy) return
    setBusy(true); setError(null)
    try {
      await drillReports.report(topicId, { attempt_id: attemptId, drill_id: drillId, reason, comment: comment.trim() })
      toast('Rahmat! Xabaringiz yuborildi, mashqni tekshirib chiqamiz.', 'success', '⚠️')
      onSent()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setBusy(false) }
  }

  return createPortal(
    <div className="animate-fade fixed inset-0 z-[66] flex items-end justify-center bg-black/60 p-3 sm:items-center"
      onClick={event => { if (event.target === event.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-label="Mashqda xato bor"
        className="w-full max-w-md space-y-4 rounded-2xl border border-line/15 bg-ink-900 p-4 shadow-2xl"
        style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div>
          <p className="text-base font-bold text-mist-50">Mashqda xato bormi?</p>
          <p className="mt-0.5 text-xs text-mist-400">Nima notoʼgʼri ekanini tanlang.</p>
        </div>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Sabab">
          {reasons.map(item => <button key={item.id} type="button" role="radio" aria-checked={reason === item.id}
            onClick={() => setReason(item.id)}
            className={`rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition ${reason === item.id
              ? 'border-brand-400 bg-brand-500/15 text-mist-50' : 'border-line/15 text-mist-300 hover:border-line/30'}`}>
            {item.label}
          </button>)}
        </div>
        <textarea value={comment} onChange={event => setComment(event.target.value.slice(0, COMMENT_MAX))}
          maxLength={COMMENT_MAX} rows={2} placeholder="Izoh (ixtiyoriy)" aria-label="Izoh"
          className="w-full resize-none rounded-xl border border-line/15 bg-ink-950 px-3 py-2 text-sm text-mist-100 placeholder:text-mist-500 focus:border-brand-400 focus:outline-none" />
        {error && <ErrorBox message={error} />}
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={onClose}>Bekor qilish</Button>
          <Button className="flex-1" disabled={!reason} loading={busy} onClick={() => void send()}>Yuborish</Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function FlagIcon({ filled }: { filled: boolean }) {
  return <svg viewBox="0 0 24 24" className="size-3.5" aria-hidden="true" fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" />
  </svg>
}
