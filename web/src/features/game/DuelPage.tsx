import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, type DuelItem, type DuelResult, type DuelState } from '../../api/client.ts'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { Button, EmptyState, ErrorBox, Panel, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { useAccount } from '../auth/AuthGate.tsx'
import { localImageFor } from '../vocabulary/local-images.ts'
import { shareCard } from '../share/share-card.ts'
import { duelLink, multiplier, pointsFor } from './duel.ts'

function Score({ label, result, highlight }: { label: string; result: DuelResult | null; highlight?: boolean }) {
  return <div className={`flex-1 rounded-2xl p-4 text-center ${highlight ? 'bg-amber-400/15 ring-1 ring-amber-300/40' : 'bg-mist-50/5'}`}>
    <p className="truncate text-xs text-mist-500">{label}</p>
    <p className="mt-1 text-3xl font-black tabular-nums text-mist-50">{result ? result.score : '—'}</p>
    <p className="text-[11px] text-mist-500">{result ? (result.abandoned ? 'oʼyinni tugatmadi' : `${result.correct} toʼgʼri · ${result.best_combo} ketma-ket`) : 'hali oʼynamadi'}</p>
  </div>
}

function Playing({ items, seconds, onFinish }: { items: DuelItem[]; seconds: number; onFinish: (picks: number[]) => void }) {
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [left, setLeft] = useState(seconds)
  const picks = useRef<number[]>([])
  const deadline = useRef(Date.now() + seconds * 1000)
  const finished = useRef(false)
  const haptics = useHaptics()

  const finish = useCallback(() => {
    if (finished.current) return
    finished.current = true
    onFinish(picks.current)
  }, [onFinish])

  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))
      setLeft(remaining)
      if (remaining === 0) { clearInterval(timer); finish() }
    }, 200)
    return () => clearInterval(timer)
  }, [finish])

  const item = items[index]
  if (!item) return null

  function choose(option: number) {
    if (picked !== null || finished.current || !item) return
    setPicked(option)
    picks.current = [...picks.current, option]
    const correct = option === item.answer
    if (correct) { haptics.tap(); setScore(old => old + pointsFor(combo)); setCombo(old => old + 1) }
    else { haptics.wrong(); setCombo(0) }
    setTimeout(() => {
      setPicked(null)
      if (index + 1 >= items.length) finish()
      else setIndex(index + 1)
    }, correct ? 240 : 700)
  }

  const image = item.direction === 'en-uz' ? localImageFor(item.word) : null
  return <div className="mx-auto max-w-md space-y-4" data-no-swipe>
    <div className="flex items-center justify-between gap-3">
      <div className={`grid size-14 place-items-center rounded-2xl text-xl font-black tabular-nums ${left <= 10 ? 'animate-pulse bg-danger-500/15 text-danger-400' : 'bg-mist-50/6 text-mist-50'}`}>{left}</div>
      <p className="text-3xl font-black tabular-nums text-mist-50">{score}</p>
      <div className={`grid h-14 min-w-14 place-items-center rounded-2xl px-2 ${multiplier(combo) > 1 ? 'bg-amber-400/20 text-amber-300' : 'bg-mist-50/6 text-mist-500'}`}>
        <span className="text-lg font-black">×{multiplier(combo)}</span>
      </div>
    </div>
    <Panel className="space-y-4 p-6 text-center">
      <p className="eyebrow text-mist-500">{item.direction === 'en-uz' ? 'Oʼzbekchasini toping' : 'Inglizchasini toping'}</p>
      {image && <img src={image} alt="" className="mx-auto h-24 w-24 rounded-2xl object-cover" onError={e => { e.currentTarget.hidden = true }} />}
      <p className="break-words text-3xl font-bold text-mist-50">{item.prompt}</p>
    </Panel>
    <div className="grid grid-cols-2 gap-3">
      {item.options.map((option, i) => {
        const state = picked === null ? '' : i === item.answer ? 'border-ok-400 bg-ok-500/15 text-ok-400' : i === picked ? 'border-danger-400 bg-danger-500/15 text-danger-400' : 'opacity-50'
        return <button key={`${index}-${i}`} type="button" onClick={() => choose(i)} disabled={picked !== null}
          className={`min-h-16 rounded-2xl border border-line/15 bg-ink-900 px-3 py-4 text-sm font-semibold text-mist-100 transition active:scale-[0.97] ${state}`}>{option}</button>
      })}
    </div>
  </div>
}

export function DuelRoom() {
  const { duelId = '' } = useParams()
  const account = useAccount()
  const [duel, setDuel] = useState<DuelState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [pending, setPending] = useState<number[] | null>(null)

  const load = useCallback(async () => {
    try { setDuel(await api.duels.get(duelId)); setError(null) }
    catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
  }, [duelId])
  useEffect(() => { void load() }, [load])

  // Wait for the rival without a manual refresh.
  useEffect(() => {
    if (!duel || playing || (duel.challenger.finished && duel.opponent.finished)) return
    if (!duel.finished) return
    const timer = setInterval(() => { void load() }, 10_000)
    return () => clearInterval(timer)
  }, [duel, playing, load])

  async function start() {
    setBusy(true); setError(null)
    try {
      const next = await api.duels.start(duelId)
      setDuel(next)
      if (next.items) setPlaying(true)
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }

  const submit = useCallback(async (picks: number[]) => {
    setPending(picks); setBusy(true); setError(null)
    try {
      const next = await api.duels.finish(duelId, picks)
      setDuel(next); setPlaying(false); setPending(null); notifyProgress()
      if (next.winner === 'me') { celebrate('achievement'); toast(`Gʼalaba! +${next.win_xp} XP`, 'success', '🏆') }
      else celebrate('complete')
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }, [duelId])

  if (error && !duel) return <ErrorBox message={error} onRetry={() => void load()} />
  if (!duel) return <Skeleton className="mx-auto h-64 max-w-md rounded-panel" />
  if (playing && duel.items) return <Playing items={duel.items} seconds={duel.seconds_left} onFinish={picks => void submit(picks)} />
  if (pending) return <Panel className="mx-auto max-w-md space-y-3 p-6 text-center">
    <p className="text-sm text-mist-300">Natija yuborilmoqda…</p>
    {error && <><p role="alert" className="text-sm text-danger-400">{error}</p><Button onClick={() => void submit(pending)} loading={busy}>Qayta yuborish</Button></>}
  </Panel>

  const mine = duel.role === 'challenger' ? duel.challenger : duel.opponent
  const rival = duel.role === 'challenger' ? duel.opponent : duel.challenger
  const canPlay = !duel.finished && !duel.expired && (duel.role !== 'guest' || !duel.opponent.name)
  const link = duelLink(duel.id)
  const challengerName = duel.challenger.name ?? 'Raqib'

  async function share() {
    const result = duel?.challenger.result
    try {
      const outcome = await shareCard({ emoji: '⚔️', headline: result ? String(result.score) : '60s', title: '60 soniya duel',
        subtitle: 'Meni yenga olasanmi?', name: account.name, accent: 'gold' },
        `SelfENG "60 soniya" duelida ${result?.score ?? 0} ball toʼpladim. Meni yenga olasanmi? ${link}`)
      if (outcome === 'downloaded') toast('Rasm yuklab olindi — havolani ham yuboring', 'success', '🖼️')
    } catch (caught) { toast(caught instanceof Error ? caught.message : 'Ulashib boʼlmadi', 'error') }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(link); toast('Havola nusxalandi', 'success', '🔗') }
    catch { toast(link, 'info') }
  }

  return <div className="animate-rise mx-auto max-w-md space-y-4">
    <Panel className="space-y-5 p-6 text-center">
      <p className="text-5xl" aria-hidden="true">{duel.winner === 'me' ? '🏆' : duel.draw ? '🤝' : '⚔️'}</p>
      <h2 className="text-xl font-bold text-mist-50">
        {duel.winner === 'me' ? 'Siz yutdingiz!' : duel.winner === 'rival' ? 'Bu safar raqib yutdi' : duel.draw ? 'Durang!' : '60 soniya duel'}
      </h2>
      {duel.role === 'guest' && <p className="text-sm text-mist-400"><b className="text-mist-200">{challengerName}</b> sizni duelga chaqirdi. Bir xil soʼzlar, 60 soniya — kim koʼp ball toʼplaydi?</p>}
      <div className="flex gap-3">
        <Score label={duel.role === 'guest' ? challengerName : 'Siz'} result={duel.role === 'guest' ? duel.challenger.result : mine.result} highlight={duel.winner === 'me'} />
        <Score label={duel.role === 'guest' ? 'Siz' : (rival.name ?? 'Raqib kutilmoqda')} result={duel.role === 'guest' ? null : rival.result} highlight={duel.winner === 'rival'} />
      </div>
      {canPlay && <Button onClick={() => void start()} loading={busy} className="w-full py-3.5 text-base">{duel.started ? 'Davom ettirish' : 'Boshlash'}</Button>}
      {duel.expired && !duel.finished && <p className="text-sm text-mist-500">Duel muddati tugagan.</p>}
      {duel.finished && !rival.finished && <p role="status" className="text-sm text-mist-400">Raqib natijasi kutilmoqda…{duel.role === 'challenger' && ' Havolani doʼstingizga yuboring.'}</p>}
      {duel.finished && duel.winner === 'me' && <p className="text-xs font-semibold text-amber-300">+{duel.win_xp} XP</p>}
      {duel.role === 'challenger' && duel.finished && !duel.opponent.name && <div className="grid grid-cols-2 gap-3">
        <Button onClick={() => void share()}>Ulashish</Button>
        <Button variant="outline" onClick={() => void copy()}>Havolani nusxalash</Button>
      </div>}
      {error && <p role="alert" className="text-sm text-danger-400">{error}</p>}
    </Panel>
    <p className="text-center text-xs text-mist-600">Har bir oʼyinchi faqat bir marta oʼynaydi. Duel 48 soat amal qiladi.</p>
    <Link to="/game/duels" className="block text-center text-sm font-semibold text-brand-300">Mening duellarim →</Link>
  </div>
}

export function DuelListPage() {
  const navigate = useNavigate()
  const list = useAsync(() => api.duels.list(), [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function create() {
    setBusy(true); setError(null)
    try { const duel = await api.duels.create(); navigate(`/game/duel/${duel.id}`) }
    catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }

  return <div className="animate-rise mx-auto max-w-md space-y-4">
    <Panel className="space-y-4 p-6 text-center">
      <p className="text-5xl" aria-hidden="true">⚔️</p>
      <h2 className="text-2xl font-bold text-mist-50">Doʼstni duelga chaqiring</h2>
      <p className="text-sm leading-relaxed text-mist-400">Siz oʼynaysiz, keyin havolani doʼstingizga yuborasiz. U xuddi shu soʼzlar bilan oʼynaydi — gʼolib XP oladi.</p>
      {error && <p role="alert" className="text-sm text-danger-400">{error}</p>}
      <Button onClick={() => void create()} loading={busy} className="w-full py-3.5 text-base">Yangi duel</Button>
    </Panel>
    {list.state.kind === 'loading' && <Skeleton className="h-32 rounded-panel" />}
    {list.state.kind === 'error' && <ErrorBox message={list.state.message} onRetry={list.reload} />}
    {list.state.kind === 'ready' && (list.state.data.duels.length ? <Panel className="divide-y divide-line/8 p-2">
      {list.state.data.duels.map(duel => {
        const rival = duel.role === 'challenger' ? duel.opponent : duel.challenger
        const mine = duel.role === 'challenger' ? duel.challenger : duel.opponent
        const status = duel.winner === 'me' ? '🏆 Gʼalaba' : duel.winner === 'rival' ? 'Magʼlubiyat' : duel.draw ? 'Durang' : duel.expired ? 'Muddati tugagan' : 'Kutilmoqda'
        return <Link key={duel.id} to={`/game/duel/${duel.id}`} className="flex items-center justify-between gap-3 rounded-xl px-3 py-3 hover:bg-mist-50/5">
          <span className="min-w-0">
            <span className="block truncate text-sm text-mist-200">vs {rival.name ?? 'raqib yoʼq'}</span>
            <span className="block text-[11px] text-mist-500">{status}</span>
          </span>
          <span className="tabular-nums text-sm font-bold text-mist-50">{mine.result?.score ?? '—'} : {rival.result?.score ?? '—'}</span>
        </Link>
      })}
    </Panel> : <EmptyState icon={<span className="text-2xl">⚔️</span>} title="Hali duel yoʼq" hint="Birinchi duelni yarating va doʼstingizga yuboring." />)}
  </div>
}
