import { useRef, useState } from 'react'
import { ErrorBox, Panel } from '../../components/ui.tsx'
import { Mascot } from '../../components/mascot/Mascot.tsx'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { multiplier } from '../game/duel.ts'
import { ChoiceTiles, ExerciseShell } from '../shared/Exercise.tsx'
import { addPick, EMPTY_TOTALS, isHit, type Totals } from './scoring.ts'
import { RunResult, useWordGameRun } from './WordGameRun.tsx'
import type { GameRound, Pick } from './word-games-api.ts'
import '../shared/play.css'

/** The IELTS sentence with the phrase to paraphrase highlighted. */
function Sentence({ round }: { round: GameRound }) {
  const sentence = round.sentence ?? round.prompt
  const at = sentence.toLowerCase().indexOf(round.prompt.toLowerCase())
  if (at < 0) return <p className="text-xl font-bold text-mist-50">{sentence}</p>
  return <p className="text-xl font-bold leading-relaxed text-mist-50">
    {sentence.slice(0, at)}<mark className="lesson-mark font-black">{sentence.slice(at, at + round.prompt.length)}</mark>{sentence.slice(at + round.prompt.length)}
  </p>
}

/** One link per round: the chain grows with every right answer and breaks on a miss. */
function Chain({ marks, total }: { marks: boolean[]; total: number }) {
  return <div className="flex items-center justify-center gap-1" aria-label={`${marks.filter(Boolean).length} ta toʼgʼri`}>
    {Array.from({ length: total }, (_, i) => {
      const mark = marks[i]
      return <span key={i} className={`h-3 flex-1 rounded-full transition ${mark === undefined ? 'bg-mist-50/10' : mark ? 'bg-[#58cc02]' : 'bg-[#ff4b4b]'}`} />
    })}
  </div>
}

function Playing({ rounds, onFinish }: { rounds: GameRound[]; onFinish: (picks: Pick[], totals: Totals) => void }) {
  const [index, setIndex] = useState(0)
  const [choice, setChoice] = useState('')
  const [typed, setTyped] = useState('')
  const [checked, setChecked] = useState<boolean | null>(null)
  const [totals, setTotals] = useState<Totals>(EMPTY_TOTALS)
  const [marks, setMarks] = useState<boolean[]>([])
  const picks = useRef<Pick[]>([])
  const haptics = useHaptics()
  const round = rounds[index]!

  function check(pick: Pick) {
    if (checked !== null) return
    const hit = isHit(round, pick)
    picks.current = [...picks.current, pick]
    setChecked(hit); setMarks(old => [...old, hit]); setTotals(old => addPick(old, hit))
    if (hit) haptics.correct(); else haptics.wrong()
  }

  function next() {
    if (index + 1 >= rounds.length) { onFinish(picks.current, totals); return }
    setIndex(index + 1); setChoice(''); setTyped(''); setChecked(null)
  }

  const others = round.accept.filter(word => round.mode === 'type' ? word.toLowerCase() !== typed.trim().toLowerCase() : word !== choice)
  return <ExerciseShell value={index + (checked === null ? 0 : 1)} total={rounds.length}
    label={<span className={multiplier(totals.combo) > 1 ? 'text-amber-300' : ''}>🔥 {totals.combo}</span>}
    footer={checked !== null
      ? <button type="button" className="play-btn flex-1" data-tone={checked ? undefined : 'danger'} onClick={next}>{index + 1 >= rounds.length ? 'Yakunlash' : 'Davom etish'}</button>
      : round.mode === 'type'
        ? <button type="button" className="play-btn flex-1" disabled={!typed.trim()} onClick={() => check(typed.trim().replace(/\s+/g, ' '))}>Tekshirish</button>
        : <button type="button" className="play-btn flex-1" disabled={!choice} onClick={() => check(round.options.indexOf(choice))}>Tekshirish</button>}>
    <div className="space-y-5">
      <Chain marks={marks} total={rounds.length} />
      <div className="flex items-start gap-3">
        <Mascot mood={checked === null ? 'thinking' : checked ? 'celebrate' : 'oops'} size={60} />
        <div className="lesson-bubble">
          <p className="text-xs font-black uppercase tracking-wide text-mist-500">{round.mode === 'type' ? 'Sinonimini yozing' : 'Maʼnodoshini tanlang'}</p>
          <Sentence round={round} />
        </div>
      </div>
      {round.mode === 'choose'
        ? <ChoiceTiles key={index} name="Paraphrase" options={round.options} value={choice} onChange={setChoice}
          disabled={checked !== null} correct={checked === null ? undefined : round.options[round.answer]} />
        : <div className="space-y-2">
          <input value={typed} onChange={event => setTyped(event.target.value)} disabled={checked !== null} autoFocus
            onKeyDown={event => { if (event.key === 'Enter' && typed.trim()) { event.preventDefault(); if (checked === null) check(typed.trim().replace(/\s+/g, ' ')); else next() } }}
            autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} aria-label="Sinonim"
            className={`w-full rounded-2xl border-2 bg-ink-900 px-4 py-4 text-lg font-semibold text-mist-50 outline-none ${checked === null ? 'border-line/20 focus:border-[#1cb0f6]' : checked ? 'border-ok-400' : 'border-danger-400'}`} />
          <p className="text-sm font-bold text-mist-500">💡 Maslahat: <span className="font-mono tracking-widest text-mist-300">{round.hint}</span></p>
        </div>}
      {checked !== null && <Panel className="space-y-1 p-4">
        <p className={`font-black ${checked ? 'text-ok-400' : 'text-danger-400'}`}>{checked ? 'Toʼgʼri!' : `Toʼgʼri javob: ${round.mode === 'choose' ? round.options[round.answer] : round.accept[0]}`}</p>
        <p className="text-sm text-mist-300"><b className="text-mist-100">{round.prompt}</b> — {round.meaning_uz}</p>
        {others.length > 0 && <p className="text-sm text-mist-400">Yana shunday deyish mumkin: {others.join(', ')}</p>}
      </Panel>}
    </div>
  </ExerciseShell>
}

export function ParaphraseGame() {
  const game = useWordGameRun('paraphrase')
  const [totals, setTotals] = useState<Totals>(EMPTY_TOTALS)
  const [phase, setPhase] = useState<'intro' | 'playing' | 'done'>('intro')
  const begin = () => void game.start().then(() => { setTotals(EMPTY_TOTALS); setPhase('playing') })

  if (phase === 'playing' && game.run) return <Playing key={game.run.session} rounds={game.run.items}
    onFinish={(picks, final) => { setTotals(final); setPhase('done'); void game.finish(picks) }} />
  if (phase === 'done') return <RunResult result={game.result} totals={totals} error={game.error} busy={game.busy}
    onRetrySave={() => void game.finish()} onAgain={begin} />

  return <div className="animate-rise mx-auto max-w-md space-y-4">
    <Panel className="space-y-5 p-7 text-center">
      <Mascot mood="idea" size={110} className="mx-auto" />
      <h2 className="text-3xl font-black text-mist-50">🔗 Parafraz zanjiri</h2>
      <p className="text-sm leading-relaxed text-mist-400">IELTS savollari matndagi soʼzlarni deyarli hech qachon takrorlamaydi: <b className="text-mist-200">rose</b> → <b className="text-mist-200">increased</b>, <b className="text-mist-200">children</b> → <b className="text-mist-200">youngsters</b>. 12 raund: tanlang yoki oʼzingiz yozing — zanjirni uzmang!</p>
      <div className="rounded-2xl bg-mist-50/5 p-3"><p className="text-xl font-bold tabular-nums text-amber-300">{game.best}</p><p className="text-[11px] text-mist-500">rekordingiz</p></div>
      {game.error && <ErrorBox message={game.error} />}
      <button type="button" className="play-btn w-full" disabled={game.busy} onClick={begin}>{game.busy ? 'Tayyorlanmoqda…' : 'Boshlash'}</button>
    </Panel>
  </div>
}
