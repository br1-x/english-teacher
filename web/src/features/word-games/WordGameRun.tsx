import { useCallback, useRef, useState, type ReactNode } from 'react'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { Button } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { attemptId } from '../gamification/MistakesPage.tsx'
import { ResultScreen } from '../shared/Exercise.tsx'
import type { Totals } from './scoring.ts'
import { wordGamesApi, type GameResult, type GameRun, type Pick, type WordGame } from './word-games-api.ts'

/** Start a server-built run, then send the picks; the server re-scores them and awards XP once. */
export function useWordGameRun(game: WordGame) {
  const stats = useAsync(() => wordGamesApi.stats(game), [game])
  const [run, setRun] = useState<GameRun | null>(null)
  const [result, setResult] = useState<GameResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const picks = useRef<Pick[]>([])

  const start = useCallback(async () => {
    setBusy(true); setError(null); setResult(null)
    picks.current = []
    try { setRun(await wordGamesApi.start(game, attemptId())) }
    catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }, [game])

  const finish = useCallback(async (sent: Pick[] = picks.current) => {
    if (!run) return
    picks.current = sent
    setBusy(true); setError(null)
    try {
      const saved = await wordGamesApi.finish(game, run.session, sent)
      setResult(saved); stats.reload(); notifyProgress()
      if (saved.record) { celebrate('achievement'); toast(`Yangi rekord: ${saved.score}!`, 'success', '🏆') }
      else celebrate('complete')
      if (saved.xp_awarded) toast(`+${saved.xp_awarded} XP`, 'success', '⚡')
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }, [game, run, stats])

  const best = stats.state.kind === 'ready' ? stats.state.data.best_score : 0
  return { run, result, busy, error, best, start, finish, reset: () => { setRun(null); setResult(null) } }
}

export function RunResult({ result, totals, error, busy, onRetrySave, onAgain, children }: {
  result: GameResult | null; totals: Totals; error: string | null; busy: boolean
  onRetrySave: () => void; onAgain: () => void; children?: ReactNode
}) {
  const shown = result ?? { ...totals, best_combo: totals.bestCombo, record: false, xp_awarded: null }
  return <ResultScreen mood={shown.record ? 'proud' : shown.correct >= 8 ? 'celebrate' : shown.correct > 0 ? 'happy' : 'sad'}
    title={shown.record ? 'Yangi rekord!' : 'Ajoyib harakat!'}
    subtitle={<span className="text-5xl font-black tabular-nums text-mist-50">{shown.score} <span className="text-base text-mist-500">ball</span></span>}
    stats={[
      { label: 'Toʼgʼri', value: `${shown.correct}`, emoji: '✅', color: '#398401' },
      { label: 'Combo', value: `${shown.best_combo}`, emoji: '🔥', color: '#aa6400' },
      { label: 'XP', value: result ? `+${result.xp_awarded}` : '…', emoji: '⚡', color: '#8e6f00' },
    ]}>
    {busy && !result && <p role="status" className="text-sm font-bold text-mist-500">Natija saqlanmoqda…</p>}
    {result && <p className="text-sm font-bold text-mist-500">🏆 Rekord: {result.best_score} · oʼyinlar: {result.games_played}</p>}
    {error && <div className="space-y-2"><p role="alert" className="text-sm text-danger-400">{error}</p><Button variant="outline" onClick={onRetrySave}>Qayta saqlash</Button></div>}
    {children}
    <button type="button" className="play-btn w-full" onClick={onAgain}>Yana oʼynash</button>
  </ResultScreen>
}
