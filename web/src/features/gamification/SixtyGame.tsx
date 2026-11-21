import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client.ts'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { Button, EmptyState, ErrorBox, Panel, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { useAccount } from '../auth/AuthGate.tsx'
import { localImageFor } from '../vocabulary/local-images.ts'
import { ShareButton } from '../share/ShareButton.tsx'
import { attemptId } from './MistakesPage.tsx'
import { GAME_SECONDS, gameWords, multiplier, nextRound, OPTIONS, pointsFor, type GameWord, type Round } from './sixty.ts'

interface Totals { score: number; correct: number; wrong: number; combo: number; bestCombo: number }
const EMPTY: Totals = { score: 0, correct: 0, wrong: 0, combo: 0, bestCombo: 0 }
type Saved = Awaited<ReturnType<typeof api.games.sixtySave>>

function Playing({ words, onFinish }: { words: GameWord[]; onFinish: (totals: Totals) => void }) {
  const [round, setRound] = useState<Round>(() => nextRound(words, null))
  const [totals, setTotals] = useState<Totals>(EMPTY)
  const [picked, setPicked] = useState<string | null>(null)
  const [left, setLeft] = useState(GAME_SECONDS)
  const [pop, setPop] = useState<number | null>(null)
  const haptics = useHaptics()
  const latest = useRef(totals)
  latest.current = totals
  const deadline = useRef(Date.now() + GAME_SECONDS * 1000)
  const finished = useRef(false)

  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000))
      setLeft(remaining)
      if (remaining === 0 && !finished.current) {
        finished.current = true
        clearInterval(timer)
        onFinish(latest.current)
      }
    }, 200)
    return () => clearInterval(timer)
  }, [onFinish])

  function choose(option: string) {
    if (picked || finished.current) return
    setPicked(option)
    const correct = option === round.answer
    if (correct) {
      const points = pointsFor(totals.combo)
      haptics.tap()
      setPop(points)
      setTotals(old => ({ ...old, score: old.score + points, correct: old.correct + 1, combo: old.combo + 1, bestCombo: Math.max(old.bestCombo, old.combo + 1) }))
    } else {
      haptics.wrong()
      setTotals(old => ({ ...old, wrong: old.wrong + 1, combo: 0 }))
    }
    setTimeout(() => {
      setPicked(null); setPop(null)
      setRound(current => nextRound(words, current.word))
    }, correct ? 260 : 750)
  }

  const image = round.direction === 'en-uz' ? localImageFor(round.word) : null
  const urgent = left <= 10
  return (
    <div className="mx-auto max-w-md space-y-4" data-no-swipe>
      <div className="flex items-center justify-between gap-3">
        <div className={`grid size-14 place-items-center rounded-2xl text-xl font-black tabular-nums ${urgent ? 'animate-pulse bg-danger-500/15 text-danger-400' : 'bg-mist-50/6 text-mist-50'}`} aria-label={`${left} soniya qoldi`}>{left}</div>
        <div className="text-center">
          <p className="text-3xl font-black tabular-nums text-mist-50">{totals.score}</p>
          <p className="text-[11px] text-mist-500">{totals.correct} toʼgʼri · {totals.wrong} xato</p>
        </div>
        <div className={`grid h-14 min-w-14 place-items-center rounded-2xl px-2 text-center transition ${multiplier(totals.combo) > 1 ? 'bg-amber-400/20 text-amber-300' : 'bg-mist-50/6 text-mist-500'}`}>
          <span className="text-lg font-black">×{multiplier(totals.combo)}</span>
          <span className="-mt-1 text-[9px]">{totals.combo} ketma-ket</span>
        </div>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-mist-50/8">
        <div className={`h-full rounded-full transition-[width] duration-200 ${urgent ? 'bg-danger-400' : 'bg-brand-400'}`} style={{ width: `${(left / GAME_SECONDS) * 100}%` }} />
      </div>
      <Panel className="relative space-y-4 overflow-hidden p-6 text-center">
        {pop && <span className="animate-rise pointer-events-none absolute right-5 top-4 text-lg font-black text-amber-300">+{pop}</span>}
        <p className="eyebrow text-mist-500">{round.direction === 'en-uz' ? 'Oʼzbekchasini toping' : 'Inglizchasini toping'}</p>
        {image && <img src={image} alt="" className="mx-auto h-28 w-28 rounded-2xl object-cover" onError={event => { event.currentTarget.hidden = true }} />}
        <p className="break-words text-3xl font-bold text-mist-50">{round.prompt}</p>
      </Panel>
      <div className="grid grid-cols-2 gap-3">
        {round.options.map(option => {
          const state = !picked ? '' : option === round.answer ? 'border-ok-400 bg-ok-500/15 text-ok-400' : option === picked ? 'border-danger-400 bg-danger-500/15 text-danger-400' : 'opacity-50'
          return <button key={option} type="button" onClick={() => choose(option)} disabled={picked !== null}
            className={`min-h-16 rounded-2xl border border-line/15 bg-ink-900 px-3 py-4 text-sm font-semibold text-mist-100 transition active:scale-[0.97] ${state}`}>{option}</button>
        })}
      </div>
    </div>
  )
}

export function SixtyGame() {
  const account = useAccount()
  const vocabulary = useAsync(() => api.progress.vocabulary(300), [])
  const stats = useAsync(() => api.games.sixtyStats(), [])
  const [phase, setPhase] = useState<'intro' | 'playing' | 'done'>('intro')
  const [totals, setTotals] = useState<Totals>(EMPTY)
  const [saved, setSaved] = useState<Saved | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const session = useRef(attemptId())
  const words = useMemo(() => vocabulary.state.kind === 'ready' ? gameWords(vocabulary.state.data) : [], [vocabulary.state])

  const save = useCallback(async (result: Totals) => {
    setSaving(true); setSaveError(null)
    try {
      const response = await api.games.sixtySave({ session: session.current, score: result.score, correct: result.correct, wrong: result.wrong, best_combo: result.bestCombo })
      setSaved(response); stats.reload(); notifyProgress()
      if (response.record) { celebrate('achievement'); toast(`Yangi rekord: ${result.score}!`, 'success', '🏆') }
      else celebrate('complete')
      if (response.xp_awarded) toast(`+${response.xp_awarded} XP`, 'success', '⚡')
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : String(caught))
    } finally { setSaving(false) }
  }, [stats])

  const finish = useCallback((result: Totals) => {
    setTotals(result); setPhase('done')
    void save(result)
  }, [save])

  function start() {
    session.current = attemptId()
    setSaved(null); setSaveError(null); setTotals(EMPTY)
    setPhase('playing')
  }

  if (vocabulary.state.kind === 'loading') return <div className="mx-auto max-w-md space-y-4"><Skeleton className="h-48 rounded-panel" /><Skeleton className="h-32 rounded-panel" /></div>
  if (vocabulary.state.kind === 'error') return <ErrorBox message={vocabulary.state.message} onRetry={vocabulary.reload} />
  if (words.length < OPTIONS) return <EmptyState icon={<span className="text-2xl">⏱️</span>} title="Oʼyin uchun kamida 4 ta soʼz kerak"
    hint="Kunlik soʼzlarni oʼrganing yoki Reading/Listening matnidan soʼz saqlang — oʼyin sizning lugʼatingizdan tuziladi."
    action={<Link to="/vocabulary" className="text-sm font-semibold text-brand-300">Soʼz oʼrganish →</Link>} />

  if (phase === 'playing') return <Playing words={words} onFinish={finish} />

  const best = stats.state.kind === 'ready' ? stats.state.data.best_score : 0
  if (phase === 'done') return (
    <div className="animate-rise mx-auto max-w-md space-y-4 text-center">
      <Panel className="space-y-4 p-7">
        <p className="text-5xl" aria-hidden="true">{saved?.record ? '🏆' : '⏱️'}</p>
        <p className="eyebrow text-mist-500">{saved?.record ? 'Yangi rekord!' : 'Vaqt tugadi'}</p>
        <p className="text-6xl font-black tabular-nums text-mist-50">{totals.score}</p>
        <div className="grid grid-cols-3 gap-2 text-sm">
          <div className="rounded-xl bg-mist-50/5 p-3"><p className="font-bold text-ok-400">{totals.correct}</p><p className="text-[11px] text-mist-500">toʼgʼri</p></div>
          <div className="rounded-xl bg-mist-50/5 p-3"><p className="font-bold text-danger-400">{totals.wrong}</p><p className="text-[11px] text-mist-500">xato</p></div>
          <div className="rounded-xl bg-mist-50/5 p-3"><p className="font-bold text-amber-300">{totals.bestCombo}</p><p className="text-[11px] text-mist-500">eng uzun combo</p></div>
        </div>
        {saving && <p role="status" className="text-xs text-mist-500">Natija saqlanmoqda…</p>}
        {saved && <p className="text-xs text-mist-500">Rekord: {saved.best_score} · oʼyinlar: {saved.games_played} · +{saved.xp_awarded} XP</p>}
        {saveError && <div className="space-y-2"><p role="alert" className="text-sm text-danger-400">{saveError}</p><Button variant="outline" onClick={() => void save(totals)}>Qayta saqlash</Button></div>}
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={start}>Yana oʼynash</Button>
          <Link to="/game/duels" className="inline-flex items-center rounded-xl bg-amber-400/10 px-4 py-2.5 text-xs font-semibold text-amber-200 hover:bg-amber-400/20">⚔️ Duelga chaqirish</Link>
          {saved?.record && <ShareButton className="bg-amber-400/15 px-4 py-2.5 text-amber-200 hover:bg-amber-400/25"
            card={{ emoji: '⚡', headline: String(totals.score), title: '60 soniya oʼyinida rekord', subtitle: `${totals.correct} ta soʼz · ${totals.bestCombo} ketma-ket`, name: account.name, accent: 'gold' }}
            message={`SelfENG "60 soniya" oʼyinida ${totals.score} ball toʼpladim!`} />}
        </div>
      </Panel>
    </div>
  )

  return (
    <div className="animate-rise mx-auto max-w-md space-y-4">
      <Panel className="space-y-5 p-7 text-center">
        <p className="text-5xl" aria-hidden="true">⚡</p>
        <h2 className="text-2xl font-bold text-mist-50">60 soniya</h2>
        <p className="text-sm leading-relaxed text-mist-400">Oʼz lugʼatingizdagi soʼzlarning juftini toping. Ketma-ket 3 ta toʼgʼri javob ballni ikki baravar qiladi — ×5 gacha.</p>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-mist-50/5 p-3"><p className="text-xl font-bold tabular-nums text-amber-300">{best}</p><p className="text-[11px] text-mist-500">rekordingiz</p></div>
          <div className="rounded-2xl bg-mist-50/5 p-3"><p className="text-xl font-bold tabular-nums text-mist-50">{words.length}</p><p className="text-[11px] text-mist-500">soʼz oʼyinda</p></div>
        </div>
        <Button onClick={start} className="w-full py-3.5 text-base">Boshlash</Button>
        <Link to="/game/duels" className="block text-sm font-semibold text-brand-300">⚔️ Doʼstni duelga chaqirish →</Link>
      </Panel>
    </div>
  )
}
