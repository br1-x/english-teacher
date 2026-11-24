import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client.ts'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { Button, Panel, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { useAccount } from '../auth/AuthGate.tsx'
import { bundledPictureWords, localImageFor } from '../vocabulary/local-images.ts'
import { ShareButton } from '../share/ShareButton.tsx'
import { attemptId } from './MistakesPage.tsx'
import { GAME_SECONDS, multiplier, pointsFor } from './sixty.ts'
import { nextPictureRound, pictureDeck, type PictureRound, type PictureWord } from './pictures.ts'
import { Mascot, type MascotMood } from '../../components/mascot/Mascot.tsx'
import { ResultScreen } from '../shared/Exercise.tsx'
import '../shared/play.css'

interface Totals { score: number; correct: number; wrong: number; combo: number; bestCombo: number }
const EMPTY: Totals = { score: 0, correct: 0, wrong: 0, combo: 0, bestCombo: 0 }
type Saved = Awaited<ReturnType<typeof api.games.picturesSave>>

/** Selfi's quick reaction to the last answer. */
function reaction(totals: Totals, last: 'right' | 'wrong' | null): { mood: MascotMood; text: string } {
  if (last === 'wrong') return { mood: 'oops', text: 'Hechqisi yoʼq, keyingisi!' }
  if (last === 'right' && totals.combo >= 6) return { mood: 'cheer', text: `${totals.combo} ketma-ket! Toʼxtamang!` }
  if (last === 'right' && totals.combo >= 3) return { mood: 'clap', text: `Combo ×${multiplier(totals.combo)}!` }
  if (last === 'right') return { mood: 'happy', text: 'Toʼgʼri!' }
  return { mood: 'search', text: 'Rasmga diqqat bilan qarang…' }
}

function Picture({ word, className = '' }: { word: string; className?: string }) {
  const src = localImageFor(word)
  return src ? <img src={src} alt="" draggable={false} className={`select-none object-cover ${className}`} /> : null
}

function Playing({ deck, onFinish }: { deck: PictureWord[]; onFinish: (totals: Totals) => void }) {
  const [round, setRound] = useState<PictureRound>(() => nextPictureRound(deck, null))
  const [totals, setTotals] = useState<Totals>(EMPTY)
  const [picked, setPicked] = useState<string | null>(null)
  const [last, setLast] = useState<'right' | 'wrong' | null>(null)
  const [left, setLeft] = useState(GAME_SECONDS)
  const [pop, setPop] = useState<number | null>(null)
  const haptics = useHaptics()
  const latest = useRef(totals)
  latest.current = totals
  const deadline = useRef(Date.now() + GAME_SECONDS * 1000)
  const finished = useRef(false)
  const mine = useMemo(() => new Set(deck.filter(item => item.mine).map(item => item.word)), [deck])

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

  // Warm the cache for the next pictures so rounds never flash empty.
  useEffect(() => {
    for (const word of round.options) { const src = localImageFor(word); if (src) new Image().src = src }
  }, [round])

  function choose(option: string) {
    if (picked || finished.current) return
    setPicked(option)
    const correct = option === round.word
    if (correct) {
      const points = pointsFor(totals.combo)
      haptics.tap()
      setPop(points)
      setLast('right')
      setTotals(old => ({ ...old, score: old.score + points, correct: old.correct + 1, combo: old.combo + 1, bestCombo: Math.max(old.bestCombo, old.combo + 1) }))
    } else {
      haptics.wrong()
      setLast('wrong')
      setTotals(old => ({ ...old, wrong: old.wrong + 1, combo: 0 }))
    }
    setTimeout(() => {
      setPicked(null); setPop(null)
      setRound(current => nextPictureRound(deck, current))
    }, correct ? 320 : 900)
  }

  const urgent = left <= 10
  const selfi = reaction(totals, last)
  const stateOf = (option: string) => !picked ? 'idle' : option === round.word ? 'right' : option === picked ? 'wrong' : 'idle'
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
      <div className="flex items-center gap-3">
        <Mascot mood={selfi.mood} size={52} className="shrink-0" />
        <p key={`${selfi.text}-${totals.correct}-${totals.wrong}`} className="animate-rise text-sm font-black text-mist-200">{selfi.text}</p>
      </div>
      <Panel className="relative overflow-hidden p-4 text-center">
        {pop && <span className="animate-rise pointer-events-none absolute right-4 top-3 z-10 rounded-full bg-ink-950/60 px-2 text-lg font-black text-amber-300">+{pop}</span>}
        {mine.has(round.word) && <span className="absolute left-3 top-3 z-10 rounded-full bg-brand-500/90 px-2 py-0.5 text-[10px] font-black text-white">Sizning soʼzingiz</span>}
        <p className="eyebrow mb-3 text-mist-500">{round.mode === 'pick-word' ? 'Bu rasm qaysi soʼz?' : 'Shu soʼzning rasmini toping'}</p>
        {round.mode === 'pick-word'
          ? <Picture key={round.word} word={round.word} className="animate-rise mx-auto aspect-[4/3] w-full max-w-72 rounded-2xl" />
          : <p key={round.word} className="animate-rise break-words py-3 text-4xl font-black text-mist-50">{round.word}</p>}
      </Panel>
      {round.mode === 'pick-word'
        ? <div className="grid grid-cols-2 gap-3">
          {round.options.map(option => {
            const state = stateOf(option)
            return <button key={option} type="button" onClick={() => choose(option)} disabled={picked !== null} data-state={state}
              className={`ex-tile min-h-16 justify-center !px-3 text-center text-lg ${picked && state === 'idle' ? 'opacity-50' : ''}`}>{option}</button>
          })}
        </div>
        : <div className="grid grid-cols-2 gap-3">
          {round.options.map((option, index) => {
            const state = stateOf(option)
            return <button key={option} type="button" onClick={() => choose(option)} disabled={picked !== null} data-state={state}
              aria-label={`${index + 1}-rasm`}
              className={`ex-tile relative aspect-square justify-center overflow-hidden !p-1.5 ${picked && state === 'idle' ? 'opacity-50' : ''}`}>
              <Picture word={option} className="size-full rounded-xl" />
              {state === 'right' && <span className="absolute inset-x-2 bottom-2 rounded-lg bg-ok-500/90 py-0.5 text-xs font-black text-white">{option}</span>}
              {state === 'wrong' && <span className="absolute inset-x-2 bottom-2 rounded-lg bg-danger-500/90 py-0.5 text-xs font-black text-white">{option}</span>}
            </button>
          })}
        </div>}
    </div>
  )
}

export function PictureGame() {
  const account = useAccount()
  const vocabulary = useAsync(() => api.progress.vocabulary(300).catch(() => []), [])
  const stats = useAsync(() => api.games.picturesStats(), [])
  const [phase, setPhase] = useState<'intro' | 'playing' | 'done'>('intro')
  const [totals, setTotals] = useState<Totals>(EMPTY)
  const [saved, setSaved] = useState<Saved | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const session = useRef(attemptId())
  const deck = useMemo(() => pictureDeck(bundledPictureWords(),
    vocabulary.state.kind === 'ready' ? vocabulary.state.data.map(card => card.word) : []), [vocabulary.state])

  const save = useCallback(async (result: Totals) => {
    setSaving(true); setSaveError(null)
    try {
      const response = await api.games.picturesSave({ session: session.current, score: result.score, correct: result.correct, wrong: result.wrong, best_combo: result.bestCombo })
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
  if (phase === 'playing') return <Playing deck={deck} onFinish={finish} />

  const best = stats.state.kind === 'ready' ? stats.state.data.best_score : 0
  const mine = deck.filter(item => item.mine).length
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
        <Link to="/game" className="play-btn" data-tone="ghost">⏱️ 60 soniya oʼyini</Link>
      </div>
      {saved?.record && <ShareButton className="mx-auto bg-amber-400/15 px-4 py-2.5 text-amber-200 hover:bg-amber-400/25"
        card={{ emoji: '🖼️', headline: String(totals.score), title: 'Rasm va soʼz oʼyinida rekord', subtitle: `${totals.correct} ta rasm · ${totals.bestCombo} ketma-ket`, name: account.name, accent: 'green' }}
        message={`SelfENG "Rasm va soʼz" oʼyinida ${totals.score} ball toʼpladim!`} />}
    </ResultScreen>
  )

  return (
    <div className="animate-rise mx-auto max-w-md space-y-4">
      <Panel className="space-y-5 p-7 text-center">
        <div className="relative mx-auto w-fit">
          <Mascot mood="search" size={110} />
          <div className="absolute -right-16 top-2 grid grid-cols-2 gap-1.5 rotate-6" aria-hidden="true">
            {['apple', 'lion', 'train', 'sun'].map(word => <Picture key={word} word={word} className="size-11 rounded-lg ring-2 ring-mist-50/10" />)}
          </div>
        </div>
        <h2 className="text-3xl font-black text-mist-50">🖼️ Rasm va soʼz</h2>
        <p className="text-sm leading-relaxed text-mist-400">60 soniya ichida rasmni soʼzga, soʼzni rasmga moslang. Ketma-ket 3 ta toʼgʼri javob ballni oshiradi — ×5 gacha.</p>
        <div className="grid grid-cols-3 gap-2 text-sm">
          <div className="rounded-2xl bg-mist-50/5 p-3"><p className="text-xl font-bold tabular-nums text-amber-300">{best}</p><p className="text-[11px] text-mist-500">rekordingiz</p></div>
          <div className="rounded-2xl bg-mist-50/5 p-3"><p className="text-xl font-bold tabular-nums text-mist-50">{deck.length}</p><p className="text-[11px] text-mist-500">rasm</p></div>
          <div className="rounded-2xl bg-mist-50/5 p-3"><p className="text-xl font-bold tabular-nums text-brand-300">{mine}</p><p className="text-[11px] text-mist-500">sizning soʼzingiz</p></div>
        </div>
        <button type="button" className="play-btn w-full" onClick={start}>Boshlash</button>
        <Link to="/game" className="block text-sm font-semibold text-brand-300">⏱️ 60 soniya oʼyiniga oʼtish →</Link>
      </Panel>
    </div>
  )
}
