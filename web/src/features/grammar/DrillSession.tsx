import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api, ApiError, type GrammarDrill, type GrammarDrillFeedback, type GrammarLesson, type GrammarPracticeProgress } from '../../api/client.ts'
import type { HeartsState } from '../../api/economy.ts'
import { AnswerFeedback, toast } from '../../components/feedback.tsx'
import { MascotBubble, type MascotMood } from '../../components/mascot/Mascot.tsx'
import { Button, ErrorBox } from '../../components/ui.tsx'
import { playSound } from '../../native.ts'
import { ChoiceTiles } from '../shared/Exercise.tsx'
import { DrillReportButton } from './DrillReport.tsx'
import { answerText, createBank, firstWordHint, isPlaced, orderFeedback, orderHint, place, unplace, type OrderFeedback, type WordBank } from './word-bank.ts'
import { HeartsChip, OutOfHearts, type ReviewItem } from '../economy/Hearts.tsx'
import { drillEyebrow, drillPrompt, drillReviewPrompt, givenText, isBankDrill } from './drill-kinds.ts'
import { ListenPlayer } from './ListenDrill.tsx'
import { SayPanel, SayResult } from './SayDrill.tsx'
import { SpotFix, SpotSentence } from './SpotDrill.tsx'
import { reloadEconomy, setHearts, useEconomy, useOutfit } from '../economy/store.ts'
import { useNavigate } from 'react-router-dom'
import './drills.css'

const IDLE_MS = 20_000

export interface DrillStats { attempted: number; firstTry: number; mistakes: number }

function statsKey(attemptId: string) { return `selfeng-drill-stats-${attemptId}` }

export function readDrillStats(attemptId: string): DrillStats {
  try {
    const raw = sessionStorage.getItem(statsKey(attemptId))
    if (raw) return JSON.parse(raw) as DrillStats
  } catch { /* fresh stats */ }
  return { attempted: 0, firstTry: 0, mistakes: 0 }
}

function saveDrillStats(attemptId: string, stats: DrillStats) {
  try { sessionStorage.setItem(statsKey(attemptId), JSON.stringify(stats)) } catch { /* in memory only */ }
}

/** Steps 3–5: choose / word bank / gap / listen / spot / say / translate drills, one per screen, with one retry round for mistakes. */
export function DrillSession({ lesson, onProgress, onDone, onPercent, grade }: {
  lesson: GrammarLesson
  /** Grades one answer elsewhere (mistake review); defaults to the lesson drill endpoint. */
  grade?: (drill: GrammarDrill, answer: string) => Promise<GrammarDrillFeedback & { progress: GrammarPracticeProgress; hearts?: HeartsState }>
  onProgress: (progress: GrammarPracticeProgress, id: number, feedback: GrammarDrillFeedback) => void
  onDone: () => void
  onPercent: (fraction: number) => void
}) {
  const drills = lesson.teaching?.drills ?? []
  const done = lesson.progress.drills_done ?? {}
  // Resume: solved drills are skipped; earlier misses come back in the retry round.
  const [queue] = useState(() => drills.filter(d => !done[String(d.id)]))
  const [retry, setRetry] = useState<GrammarDrill[]>([])
  const [round, setRound] = useState<'main' | 'intro-retry' | 'retry'>('main')
  const [index, setIndex] = useState(0)
  const [stats, setStats] = useState(() => readDrillStats(lesson.attempt_id))
  const [streak, setStreak] = useState(0)
  const [mood, setMood] = useState<MascotMood>('happy')
  const [idle, setIdle] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sheet, setSheet] = useState<GrammarDrillFeedback | null>(null)
  const [choice, setChoice] = useState('')
  const [gap, setGap] = useState('')
  const [spot, setSpot] = useState('')
  const [bank, setBank] = useState<WordBank>(createBank([]))
  const [shake, setShake] = useState<number[]>([])
  const [hintShown, setHintShown] = useState(false)
  // Hearts: the server charges one per new wrong answer; at zero the learner reviews, waits or refills.
  const economy = useEconomy()
  const outfit = useOutfit()
  const navigate = useNavigate()
  const [hearts, setLocalHearts] = useState<number | null>(null)
  const [noHearts, setNoHearts] = useState(false)
  const [mistakes, setMistakes] = useState<ReviewItem[]>([])
  const shownHearts = hearts ?? economy?.hearts.hearts ?? null
  const resume = useCallback(() => { setNoHearts(false); setLocalHearts(null) }, [])

  const list = round === 'retry' ? retry : queue
  const drill: GrammarDrill | undefined = list[index]
  const total = queue.length + retry.length
  const position = (round === 'main' ? index : queue.length + (round === 'retry' ? index : 0))

  useEffect(() => { onPercent(total ? position / total : 1) }, [position, total, onPercent])
  useEffect(() => { if (!queue.length) onDone() }, [queue.length, onDone])

  useEffect(() => {
    setChoice(''); setGap(''); setSpot(''); setShake([]); setHintShown(false); setIdle(false); setMood('happy')
    setBank(createBank(isBankDrill(drill) ? drill.tokens : []))
    if (!drill) return
    const timer = setTimeout(() => { setIdle(true); setMood('thinking') }, IDLE_MS)
    return () => clearTimeout(timer)
  }, [drill])

  const answer = drill?.kind === 'choose' ? choice : drill?.kind === 'gap' ? gap.trim() : drill?.kind === 'spot' ? spot
    : drill?.kind === 'say' ? '' : answerText(bank)
  const ready = Boolean(drill) && answer.length > 0 && !sheet

  function check() {
    if (!drill || !ready || busy) return
    void submit(drill, () => grade ? grade(drill, answer)
      : api.grammar.drill(lesson.topic_id, { attempt_id: lesson.attempt_id, drill_id: drill.id, answer }))
  }

  function sayRecorded(audio: Blob) {
    if (!drill || drill.kind !== 'say' || busy || sheet) return
    void submit(drill, () => api.grammar.drillSay(lesson.topic_id, lesson.attempt_id, drill.id, audio))
  }

  async function submit(drill: GrammarDrill, send: () => ReturnType<typeof api.grammar.drill>) {
    setBusy(true); setError(null)
    try {
      const result = await send()
      onProgress(result.progress, drill.id, result)
      const heartState = (result as { hearts?: HeartsState }).hearts
      if (heartState) { setLocalHearts(heartState.hearts); setHearts(heartState) }
      if (!result.correct) setMistakes(old => [...old, { prompt: drillReviewPrompt(drill), given: givenText(drill, result.given), answer: result.answer, explanation: result.explanation_uz }])
      const firstAttempt = round === 'main'
      const next: DrillStats = {
        attempted: stats.attempted + (firstAttempt ? 1 : 0),
        firstTry: stats.firstTry + (firstAttempt && result.correct ? 1 : 0),
        mistakes: stats.mistakes + (result.correct ? 0 : 1),
      }
      setStats(next); saveDrillStats(lesson.attempt_id, next)
      if (result.correct) {
        const combo = streak + 1
        setStreak(combo); setMood('celebrate')
        if (combo > 0 && combo % 3 === 0) { toast(`${combo} ta ketma-ket toʼgʼri!`, 'success', '🔥'); playSound('combo') }
      } else {
        setStreak(0); setMood('sad')
        setShake(result.wrong_positions ?? [])
        if (round === 'main') setRetry(old => [...old, drill])
      }
      setSheet(result)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) { await reloadEconomy(); setNoHearts(true) }
      else setError(caught instanceof Error ? caught.message : String(caught))
    }
    finally { setBusy(false) }
  }

  const next = useCallback(() => {
    if (index < list.length - 1) { setIndex(i => i + 1); return }
    if (round === 'main' && retry.length) { setRound('intro-retry'); setIndex(0); return }
    onDone()
  }, [index, list.length, round, retry.length, onDone])

  const advance = useCallback(() => {
    const shown = sheet
    setSheet(null)
    if (shown && !shown.correct && hearts === 0) { setNoHearts(true); return }
    next()
  }, [next, sheet, hearts])

  // «Hozir gapira olmayman»: the read-aloud drill is skipped with no answer and no heart lost.
  const skipSay = useCallback(() => { setError(null); setStreak(0); next() }, [next])

  if (noHearts) return <div className="drill-screen">
    <OutOfHearts mistakes={mistakes} onRefilled={resume} onLeave={() => navigate('/grammar')}
      extra={<button type="button" className="play-btn w-full" data-tone="ghost" onClick={onDone}>Mashqlarsiz davom etish</button>} />
  </div>

  if (round === 'intro-retry') return <div className="drill-screen animate-rise space-y-6 text-center">
    <MascotBubble mood="thinking" size={110} align="center">
      <p className="text-lg font-bold text-mist-50">Xatolar ustida ishlaymiz</p>
      <p className="mt-1 text-sm text-mist-300">{retry.length} ta savolni yana bir bor yechib koʼramiz.</p>
    </MascotBubble>
    <Button className="w-full" onClick={() => { setRound('retry'); setIndex(0) }}>Boshladik</Button>
  </div>

  if (!drill) return null
  const say = drillPrompt(drill)
  const bankDrill = isBankDrill(drill)
  const hint = drill.kind === 'gap' ? drill.hint || lesson.teaching?.formula
    : drill.kind === 'choose' || drill.kind === 'spot' ? lesson.teaching?.formula : null
  const firstHint = bankDrill && hintShown ? firstWordHint(bank) : null
  const bankHint = firstHint !== null ? 'Belgilangan soʼzdan boshlang.'
    : drill.kind === 'order' ? `Tarjima: ${drill.translation_uz}`
    : drill.kind === 'listen' ? 'Toshbaqa tugmasi bilan sekinroq tinglang.'
    : lesson.teaching?.formula || 'Gapni egadan boshlang.'
  // Word-bank drills: align the built sentence with the (closest) right one to say exactly which blocks are off.
  const order = bankDrill && sheet && !sheet.correct
    ? orderFeedback(bank.placed.map(i => bank.tokens[i]!), sheet.answer) : null
  const marks = bankDrill && sheet
    ? (order ? order.learnerOk : bank.placed.map(() => true)) : null

  return <div className="drill-screen space-y-6">
    <div className="flex items-center justify-between gap-3">
      <p className="drill-eyebrow">{round === 'retry' ? 'Xatolar ustida' : drillEyebrow(drill)}</p>
      <div className="flex items-center gap-2">
        {!grade && <DrillReportButton topicId={lesson.topic_id} attemptId={lesson.attempt_id} drillId={drill.id} kind={drill.kind} />}
        <HeartsChip hearts={shownHearts} />
      </div>
    </div>
    <div className={`drill-mascot ${mood === 'celebrate' ? 'is-jump' : ''}`}>
      <MascotBubble mood={mood} size={84} align="left" outfit={outfit}>
        <p className="text-base font-semibold leading-7 text-mist-50">{say}</p>
        {mood === 'sad' && order && order.learnerOk.some(ok => !ok) && <p className="mt-1 text-xs text-mist-400">Qizil bloklar oʼz joyida emas, yashillari toʼgʼri.</p>}
      </MascotBubble>
    </div>

    {drill.kind === 'choose' && <ChoiceTiles name={drill.prompt_uz} options={drill.options} value={choice} onChange={setChoice} disabled={Boolean(sheet) || busy} />}
    {drill.kind === 'listen' && <ListenPlayer key={drill.id} drill={drill} topicId={lesson.topic_id} attemptId={lesson.attempt_id}
      heard={sheet ? sheet.heard ?? sheet.answer : undefined} />}
    {bankDrill && <WordBankBoard bank={bank} onChange={setBank} disabled={Boolean(sheet) || busy} shake={shake} marks={marks} hintIndex={firstHint} />}
    {drill.kind === 'gap' && <GapSentence sentence={drill.sentence} value={gap} onChange={setGap} disabled={Boolean(sheet) || busy} onSubmit={() => void check()} />}
    {drill.kind === 'spot' && <SpotSentence drill={drill} value={spot} onChange={setSpot} disabled={Boolean(sheet) || busy} result={sheet} />}
    {drill.kind === 'say' && <SayPanel key={drill.id} drill={drill} busy={busy} done={Boolean(sheet)} onRecorded={sayRecorded} onSkip={skipSay} />}

    {idle && !sheet && !hintShown && drill.kind !== 'say' && <Button variant="outline" onClick={() => setHintShown(true)} className="w-full">💡 Maslahat kerakmi?</Button>}
    {hintShown && !sheet && (bankDrill
      ? <p className="drill-hint">{bankHint}</p>
      : hint && <p className="drill-hint">{hint}</p>)}
    {drill.kind === 'gap' && drill.hint && !hintShown && !sheet && <button type="button" className="drill-chip" onClick={() => setHintShown(true)}>💡 Yordam</button>}

    {error && <ErrorBox message={error} />}
    {!sheet && drill.kind !== 'say' && <div className="lesson-actions"><Button className="w-full" disabled={!ready} loading={busy} onClick={() => void check()}>Tekshirish</Button></div>}
    {sheet && (order
      ? <AnswerFeedback status="wrong" title="Toʼgʼri tartib:" detail={<OrderFix feedback={order} explanation={sheet.explanation_uz} />} onContinue={advance} />
      : drill.kind === 'spot' || drill.kind === 'say'
      ? <AnswerFeedback status={sheet.correct ? 'correct' : 'wrong'}
        detail={drill.kind === 'spot' ? <SpotFix drill={drill} result={sheet} /> : <SayResult result={sheet} />} onContinue={advance} />
      : <AnswerFeedback status={sheet.correct ? 'correct' : 'wrong'}
        detail={<>{!sheet.correct && <b className="block">{sheet.answer}</b>}{sheet.explanation_uz}</>}
        onContinue={advance} />)}
  </div>
}

/** The right sentence with the blocks to fix highlighted, plus what exactly went wrong. */
function OrderFix({ feedback, explanation }: { feedback: OrderFeedback; explanation: string }) {
  const hints = orderHint(feedback)
  // Local drills explain with «Toʼgʼri tartib: …», which only repeats the sentence shown above.
  const why = explanation && !explanation.startsWith('Toʼgʼri tartib') ? explanation : ''
  return <>
    <span className="drill-fix-line">
      {feedback.target.map((word, index) => <span key={index} className={word.ok ? undefined : 'drill-fix'}>{word.text}</span>)}
    </span>
    {hints.map(line => <span key={line} className="block">{line}</span>)}
    {why && <span className="block font-medium opacity-90">{why}</span>}
  </>
}

/** Pool of token blocks and the answer line; blocks fly between them (FLIP). */
function WordBankBoard({ bank, onChange, disabled, shake, marks, hintIndex }: {
  bank: WordBank; onChange: (bank: WordBank) => void; disabled: boolean; shake: number[]
  /** After checking: per answer-line block, true = in place (green), false = wrong (red). */
  marks: boolean[] | null; hintIndex: number | null
}) {
  const board = useRef<HTMLDivElement>(null)
  const from = useRef<{ index: number; rect: DOMRect } | null>(null)

  useLayoutEffect(() => {
    const moved = from.current
    from.current = null
    if (!moved || !board.current || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const target = board.current.querySelector<HTMLElement>(`[data-token="${moved.index}"]:not([data-ghost])`)
    if (!target) return
    const to = target.getBoundingClientRect()
    target.style.transition = 'none'
    target.style.transform = `translate(${moved.rect.left - to.left}px, ${moved.rect.top - to.top}px)`
    void target.offsetWidth
    target.style.transition = 'transform 260ms cubic-bezier(.2,.8,.3,1.2)'
    target.style.transform = ''
  }, [bank])

  function move(index: number, element: HTMLElement, next: WordBank) {
    if (disabled) return
    from.current = { index, rect: element.getBoundingClientRect() }
    onChange(next)
  }

  return <div ref={board} className="space-y-5">
    <div className="drill-answer" aria-label="Sizning gapingiz">
      {bank.placed.length === 0 && <span className="drill-placeholder">Soʼzlarni bosing…</span>}
      {bank.placed.map((index, position) => <button key={index} type="button" data-token={index} disabled={disabled}
        className={`drill-token ${marks ? (marks[position] ? 'is-right' : 'is-wrong') : shake.includes(position) ? 'is-wrong' : ''}`}
        onClick={event => move(index, event.currentTarget, unplace(bank, position))}>{bank.tokens[index]}</button>)}
    </div>
    <div className="drill-pool" aria-label="Soʼzlar">
      {bank.tokens.map((token, index) => isPlaced(bank, index)
        ? <span key={index} data-token={index} data-ghost className="drill-token is-ghost" aria-hidden="true">{token}</span>
        : <button key={index} type="button" data-token={index} disabled={disabled}
          className={`drill-token ${hintIndex === index ? 'is-hint' : ''}`}
          onClick={event => move(index, event.currentTarget, place(bank, index))}>{token}</button>)}
    </div>
  </div>
}

function GapSentence({ sentence, value, onChange, disabled, onSubmit }: {
  sentence: string; value: string; onChange: (value: string) => void; disabled: boolean; onSubmit: () => void
}) {
  const at = sentence.indexOf('___')
  const before = at >= 0 ? sentence.slice(0, at) : sentence
  const after = at >= 0 ? sentence.slice(at).replace(/^_+/, '') : ''
  return <form className="drill-gap" onSubmit={event => { event.preventDefault(); onSubmit() }}>
    <span>{before}</span>
    <input aria-label="Boʼsh joy" autoFocus autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false}
      maxLength={80} value={value} disabled={disabled} onChange={event => onChange(event.target.value)}
      style={{ width: `${Math.max(5, value.length + 2)}ch` }} />
    <span>{after}</span>
  </form>
}
