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
import { Mascot } from '../../components/mascot/Mascot.tsx'
import { ResultScreen } from '../shared/Exercise.tsx'
import '../shared/play.css'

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
      <div className="play-bar" data-tone={urgent ? undefined : 'gold'} aria-hidden="true">
        <i style={{ width: `${(left / GAME_SECONDS) * 100}%`, ...(urgent ? { background: '#d33e3e' } : {}) }} />
      </div>
      <Panel className="relative space-y-4 overflow-hidden p-6 text-center">
        {pop && <span className="animate-rise pointer-events-none absolute right-5 top-4 text-lg font-black text-amber-300">+{pop}</span>}
        <p className="eyebrow text-mist-500">{round.direction === 'en-uz' ? 'Oʼzbekchasini toping' : 'Inglizchasini toping'}</p>
        {image && <img src={image} alt="" className="mx-auto h-28 w-28 rounded-2xl object-cover" onError={event => { event.currentTarget.hidden = true }} />}
        <p className="break-words text-3xl font-bold text-mist-50">{round.prompt}</p>
      </Panel>
      <div className="grid grid-cols-2 gap-3">
        {round.options.map(option => {
          const state = !picked ? 'idle' : option === round.answer ? 'right' : option === picked ? 'wrong' : 'idle'
          return <button key={option} type="button" onClick={() => choose(option)} disabled={picked !== null} data-state={state}
            className={`ex-tile min-h-16 justify-center !px-3 text-center text-base ${picked && state === 'idle' ? 'opacity-50' : ''}`}>{option}</button>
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
    <ResultScreen mood={saved?.record ? 'proud' : totals.correct >= 10 ? 'celebrate' : totals.correct > 0 ? 'happy' : 'sad'}
      title={saved?.record ? 'Yangi rekord!' : 'Vaqt tugadi!'}
      subtitle={<span className="text-5xl font-black tabular-nums text-mist-50">{totals.score} <span className="text-base text-mist-500">ball</span></span>}
      stats={[
        { label: 'Toʼgʼri', value: `${totals.correct}`, emoji: '✅', color: '#398401' },
        { label: 'Combo', value: `${totals.bestCombo}`, emoji: '🔥', color: '#aa6400' },
        { label: 'XP', value: saved ? `+${saved.xp_awarded}` : '…', emoji: '⚡', color: '#8e6f00' },
      ]}>
      {saving && <p role="status" className="text-sm font-bold text-mist-500">Natija saqlanmoqda…</p>}
      {saved && <p className="text-sm font-bold text-mist-500">🏆 Rekord: {saved.best_score} · oʼyinlar: {saved.games_played}</p>}
      {saveError && <div className="space-y-2"><p role="alert" className="text-sm text-danger-400">{saveError}</p><Button variant="outline" onClick={() => void save(totals)}>Qayta saqlash</Button></div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" className="play-btn" onClick={start}>Yana oʼynash</button>
        <Link to="/game/duels" className="play-btn" data-tone="ghost">⚔️ Duelga chaqirish</Link>
      </div>
      {saved?.record && <ShareButton className="mx-auto bg-amber-400/15 px-4 py-2.5 text-amber-200 hover:bg-amber-400/25"
        card={{ emoji: '⚡', headline: String(totals.score), title: '60 soniya oʼyinida rekord', subtitle: `${totals.correct} ta soʼz · ${totals.bestCombo} ketma-ket`, name: account.name, accent: 'gold' }}
        message={`SelfENG "60 soniya" oʼyinida ${totals.score} ball toʼpladim!`} />}
    </ResultScreen>
  )

  return (
    <div className="animate-rise mx-auto max-w-md space-y-4">
      <Panel className="space-y-5 p-7 text-center">
        <Mascot mood="run" size={110} className="mx-auto" />
        <h2 className="text-3xl font-black text-mist-50">⚡ 60 soniya</h2>
        <p className="text-sm leading-relaxed text-mist-400">Oʼz lugʼatingizdagi soʼzlarning juftini toping. Ketma-ket 3 ta toʼgʼri javob ballni ikki baravar qiladi — ×5 gacha.</p>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-mist-50/5 p-3"><p className="text-xl font-bold tabular-nums text-amber-300">{best}</p><p className="text-[11px] text-mist-500">rekordingiz</p></div>
          <div className="rounded-2xl bg-mist-50/5 p-3"><p className="text-xl font-bold tabular-nums text-mist-50">{words.length}</p><p className="text-[11px] text-mist-500">soʼz oʼyinda</p></div>
        </div>
        <button type="button" className="play-btn w-full" onClick={start}>Boshlash</button>
        <Link to="/game/duels" className="block text-sm font-semibold text-brand-300">⚔️ Doʼstni duelga chaqirish →</Link>
      </Panel>
    </div>
  )
}
