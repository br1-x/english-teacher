import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { api, type CertificateInfo } from '../../api/client.ts'
import { celebrate, toast } from '../../components/feedback.tsx'
import { Button, EmptyState, ErrorBox, Panel, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useAccount } from '../auth/AuthGate.tsx'
import { Mascot } from '../../components/mascot/Mascot.tsx'
import { certificateDate, renderCertificate, shareCertificate, shareCertificateTo, telegramLinkShareUrl, type ShareTarget } from './certificate.ts'
import { APP_LABEL } from '../../config/links.ts'
import { openExternal } from '../../native.ts'

function usePreview(certificate: CertificateInfo | null, name: string) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!certificate) return
    let revoked = false
    let objectUrl: string | null = null
    renderCertificate({ name, title: certificate.title, subtitle: certificate.subtitle, date: certificate.date, kind: certificate.kind })
      .then(blob => { if (!revoked) { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl) } })
      .catch(() => setUrl(null))
    return () => { revoked = true; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [certificate, name])
  return url
}

function ShareCertificateButton({ certificate, name }: { certificate: CertificateInfo; name: string; className?: string }) {
  const [busy, setBusy] = useState<ShareTarget | 'other' | null>(null)
  const [instagramHelp, setInstagramHelp] = useState(false)
  const input = { name, title: certificate.title, subtitle: certificate.subtitle, date: certificate.date, kind: certificate.kind }

  async function run(target: ShareTarget | 'other') {
    setBusy(target)
    try {
      if (target === 'other') {
        const result = await shareCertificate(input)
        if (result === 'downloaded') toast('Sertifikat yuklab olindi', 'success', '🎓')
        return
      }
      const { result, copied } = await shareCertificateTo(target, input)
      if (target === 'instagram') {
        setInstagramHelp(false)
        toast(copied ? 'Havola nusxalandi: Link stikeriga qoʼying' : `Havolani qoʼlda yozing: ${APP_LABEL}`, copied ? 'success' : 'info', '🔗')
      }
      if (result === 'downloaded') toast('Sertifikat yuklab olindi', 'success', '🎓')
    } catch (caught) { toast(caught instanceof Error ? caught.message : 'Ulashib boʼlmadi', 'error') }
    finally { setBusy(null) }
  }

  if (instagramHelp) return <div className="space-y-3 rounded-2xl border border-line/15 bg-ink-950/60 p-4 text-left">
    <p className="text-sm font-semibold text-mist-50">Instagram Story'ga havola bilan</p>
    <ol className="list-decimal space-y-1 pl-5 text-xs leading-relaxed text-mist-300">
      <li>«Davom etish» — havola nusxalanadi va ulashish oynasi ochiladi.</li>
      <li>Instagram → <b>Story</b> ni tanlang.</li>
      <li>Tepadagi stiker belgisi → <b>Link</b> stikeri.</li>
      <li>Maydonni bosib turing → <b>Paste</b> (havola: {APP_LABEL}).</li>
    </ol>
    <div className="grid grid-cols-2 gap-2">
      <Button onClick={() => void run('instagram')} loading={busy === 'instagram'}>Davom etish</Button>
      <Button variant="outline" onClick={() => setInstagramHelp(false)}>Orqaga</Button>
    </div>
  </div>

  return <div className="space-y-2">
    <div className="grid grid-cols-3 gap-2">
      <Button onClick={() => setInstagramHelp(true)} disabled={busy !== null} className="!bg-gradient-to-br from-fuchsia-500 via-rose-500 to-amber-400 text-white">Instagram</Button>
      <Button onClick={() => void run('telegram')} loading={busy === 'telegram'} disabled={busy !== null && busy !== 'telegram'} className="!bg-sky-500 text-white">Telegram</Button>
      <Button variant="outline" onClick={() => void run('other')} loading={busy === 'other'} disabled={busy !== null && busy !== 'other'}>Boshqa</Button>
    </div>
    <button type="button" onClick={() => void openExternal(telegramLinkShareUrl(input))}
      className="w-full text-center text-[11px] text-mist-500 underline decoration-dotted underline-offset-4">
      Telegram'ga rasmsiz, faqat matn va havola yuborish
    </button>
  </div>
}

function CertificateModal({ certificate, onClose }: { certificate: CertificateInfo; onClose: () => void }) {
  const account = useAccount()
  const preview = usePreview(certificate, account.name)
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onClose])
  return createPortal(<div role="dialog" aria-modal="true" aria-label="Yangi sertifikat"
    className="animate-fade fixed inset-0 z-[70] grid place-items-center bg-black/70 p-4 backdrop-blur-sm">
    <div className="w-full max-w-lg space-y-4 rounded-3xl border border-line/15 bg-ink-900 p-5 text-center shadow-2xl">
      <Mascot mood="cheer" size={96} className="mx-auto" />
      <p className="eyebrow text-amber-300">Tabriklaymiz!</p>
      <h2 className="text-2xl font-bold text-mist-50">{certificate.title}</h2>
      <p className="text-sm text-mist-400">{certificate.subtitle} · {certificateDate(certificate.date)}</p>
      {preview ? <img src={preview} alt={`${certificate.title} sertifikati`} className="w-full rounded-xl shadow-lg" />
        : <Skeleton className="aspect-[1600/1130] w-full rounded-xl" />}
      <ShareCertificateButton certificate={certificate} name={account.name} />
      <Button variant="ghost" onClick={onClose} className="w-full">Yopish</Button>
    </div>
  </div>, document.body)
}

const MIN_INTERVAL_MS = 30_000

/** Shows a celebratory certificate when the learner reaches a new XP or CEFR level. */
export function CertificateWatcher() {
  const location = useLocation()
  const [queue, setQueue] = useState<CertificateInfo[]>([])
  const last = useRef(0)

  const check = useCallback(async (force = false) => {
    if (!force && Date.now() - last.current < MIN_INTERVAL_MS) return
    last.current = Date.now()
    try {
      const { certificates } = await api.certificates.list()
      const fresh = certificates.filter(item => item.new)
      if (fresh.length) { setQueue(fresh); celebrate('levelup') }
    } catch { /* Offline: try again later. */ }
  }, [])

  useEffect(() => { void check() }, [check, location.pathname])
  useEffect(() => {
    const onProgress = () => void check(true)
    window.addEventListener('selfeng-progress', onProgress)
    return () => window.removeEventListener('selfeng-progress', onProgress)
  }, [check])

  const current = queue[0]
  if (!current) return null
  return <CertificateModal certificate={current} onClose={() => {
    api.certificates.seen(current.id).catch(() => { /* Shown again next time. */ })
    setQueue(rest => rest.slice(1))
  }} />
}

export function CertificatesPage() {
  const account = useAccount()
  const list = useAsync(() => api.certificates.list(), [])
  const [open, setOpen] = useState<CertificateInfo | null>(null)

  return <div className="animate-rise mx-auto max-w-2xl space-y-5">
    <div>
      <p className="eyebrow text-mist-600">Yutuqlar</p>
      <h1 className="mt-1 text-2xl font-bold text-mist-50">Sertifikatlarim</h1>
      <p className="mt-1 text-sm text-mist-500">Har yangi daraja uchun sertifikat — doʼstlaringizga ulashing.</p>
    </div>
    {list.state.kind === 'loading' && <Skeleton className="h-40 rounded-panel" />}
    {list.state.kind === 'error' && <ErrorBox message={list.state.message} onRetry={list.reload} />}
    {list.state.kind === 'ready' && (list.state.data.certificates.length ? <div className="grid gap-3 sm:grid-cols-2">
      {list.state.data.certificates.map(item => <Panel key={item.id} className="space-y-3 p-5">
        <div className="flex items-center gap-3">
          <span className={`grid size-12 place-items-center rounded-2xl text-xl ${item.kind === 'cefr' ? 'bg-amber-400/15' : 'bg-violet-400/15'}`} aria-hidden="true">{item.kind === 'cefr' ? '🎓' : '⭐'}</span>
          <div className="min-w-0">
            <p className="font-semibold text-mist-50">{item.title}</p>
            <p className="text-xs text-mist-500">{item.subtitle} · {certificateDate(item.date)}</p>
          </div>
        </div>
        <div className="space-y-2">
          <Button variant="outline" onClick={() => setOpen(item)} className="w-full">Koʼrish</Button>
          <ShareCertificateButton certificate={item} name={account.name} />
        </div>
      </Panel>)}
    </div> : <EmptyState icon={<span className="text-2xl">🎓</span>} title="Hali sertifikat yoʼq"
      hint="XP darajangiz oshganda yoki ingliz tili darajangiz koʼtarilganda bu yerda sertifikat paydo boʼladi." />)}
    {open && <CertificateModal certificate={open} onClose={() => setOpen(null)} />}
  </div>
}
