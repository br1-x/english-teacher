import { useEffect, useRef, useState } from 'react'
import { ErrorBox, Panel } from '../../components/ui.tsx'
import { Mascot } from '../../components/mascot/Mascot.tsx'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { multiplier } from '../game/duel.ts'
import { addPick, EMPTY_TOTALS, isHit, type Totals } from './scoring.ts'
import { RunResult, useWordGameRun } from './WordGameRun.tsx'
import type { ChooseRound, Pick } from './word-games-api.ts'
import '../shared/play.css'

function Playing({ rounds, seconds, onFinish }: { rounds: ChooseRound[]; seconds: number; onFinish: (picks: Pick[], totals: Totals) => void }) {
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [totals, setTotals] = useState<Totals>(EMPTY_TOTALS)
  const [left, setLeft] = useState(seconds)
  const picks = useRef<Pick[]>([])
  const latest = useRef(totals)
  latest.current = totals
  const deadline = useRef(Date.now() + seconds * 1000)
  const finished = useRef(false)
  const haptics = useHaptics()

  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = Math.max(0, (deadline.current - Date.now()) / 1000)
      setLeft(remaining)
      if (remaining <= 0 && !finished.current) {
        finished.current = true
        clearInterval(timer)
        onFinish(picks.current, latest.current)
      }
    }, 100)
    return () => clearInterval(timer)
  }, [onFinish])

  const round = rounds[index]
  if (!round) return null

  function choose(option: number) {
    if (picked !== null || finished.current || !round) return
    setPicked(option)
    picks.current = [...picks.current, option]
    const hit = isHit(round, option)
    if (hit) haptics.tap(); else haptics.wrong()
    setTotals(old => addPick(old, hit))
    setTimeout(() => {
      setPicked(null)
      if (index + 1 < rounds.length) setIndex(index + 1)
      else if (!finished.current) { finished.current = true; onFinish(picks.current, latest.current) }
    }, hit ? 280 : 900)
  }

  const urgent = left <= 10
  const answer = round.options[round.answer]!
  return <div className="mx-auto max-w-md space-y-4" data-no-swipe>
    <div className="flex items-center justify-between gap-3">
      <div className={`grid size-14 place-items-center rounded-2xl text-xl font-black tabular-nums ${urgent ? 'animate-pulse bg-danger-500/15 text-danger-400' : 'bg-mist-50/6 text-mist-50'}`}
        aria-label={`${Math.ceil(left)} soniya qoldi`}>{Math.ceil(left)}</div>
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
      <i style={{ width: `${(left / seconds) * 100}%`, ...(urgent ? { background: '#d33e3e' } : {}) }} />
    </div>
    <Panel className="space-y-3 p-6 text-center">
      <p className="eyebrow text-mist-500">Qaysi feʼl mos keladi?</p>
      <p className="break-words text-3xl font-black text-mist-50">
        <span className={`inline-block min-w-20 rounded-xl border-b-4 px-2 ${picked === null ? 'border-mist-500/50 text-mist-500' : isHit(round, picked) ? 'border-ok-400 text-ok-400' : 'border-danger-400 text-danger-400'}`}>
          {picked === null ? '___' : answer}
        </span> {round.prompt}
      </p>
      <p className={`text-sm font-bold text-mist-400 transition ${picked === null ? 'opacity-0' : 'opacity-100'}`}>{round.meaning_uz}</p>
    </Panel>
    <div className="grid grid-cols-2 gap-3">
      {round.options.map((option, i) => {
        const state = picked === null ? 'idle' : i === round.answer ? 'right' : i === picked ? 'wrong' : 'idle'
        return <button key={`${index}-${option}`} type="button" onClick={() => choose(i)} disabled={picked !== null} data-state={state}
          className={`ex-tile min-h-16 justify-center !px-3 text-center text-lg ${picked !== null && state === 'idle' ? 'opacity-50' : ''}`}>{option}</button>
      })}
    </div>
  </div>
}

export function CollocationGame() {
  const game = useWordGameRun('collocation')
  const [totals, setTotals] = useState<Totals>(EMPTY_TOTALS)
  const [phase, setPhase] = useState<'intro' | 'playing' | 'done'>('intro')
  const { finish } = game

  if (phase === 'playing' && game.run) return <Playing rounds={game.run.items as ChooseRound[]} seconds={game.run.seconds_left ?? 60}
    onFinish={(picks, final) => { setTotals(final); setPhase('done'); void finish(picks) }} />
  if (phase === 'done') return <RunResult result={game.result} totals={totals} error={game.error} busy={game.busy}
    onRetrySave={() => void finish()} onAgain={() => void game.start().then(() => { setTotals(EMPTY_TOTALS); setPhase('playing') })} />

  return <div className="animate-rise mx-auto max-w-md space-y-4">
    <Panel className="space-y-5 p-7 text-center">
      <Mascot mood="timer" size={110} className="mx-auto" />
      <h2 className="text-3xl font-black text-mist-50">🧩 Kollokatsiya</h2>
      <p className="text-sm leading-relaxed text-mist-400">60 soniyada imkon qadar koʼp juftlikni toping: <b className="text-mist-200">make</b> a decision, <b className="text-mist-200">do</b> research, <b className="text-mist-200">take</b> a risk… Ketma-ket 3 ta toʼgʼri javob ballni oshiradi — ×5 gacha.</p>
      <p className="text-xs font-bold text-mist-500">Toʼgʼri kollokatsiya IELTS Writing va Speakingʼda Lexical Resource balini koʼtaradi.</p>
      <div className="rounded-2xl bg-mist-50/5 p-3"><p className="text-xl font-bold tabular-nums text-amber-300">{game.best}</p><p className="text-[11px] text-mist-500">rekordingiz</p></div>
      {game.error && <ErrorBox message={game.error} />}
      <button type="button" className="play-btn w-full" disabled={game.busy}
        onClick={() => void game.start().then(() => { setTotals(EMPTY_TOTALS); setPhase('playing') })}>{game.busy ? 'Tayyorlanmoqda…' : 'Boshlash'}</button>
    </Panel>
  </div>
}
