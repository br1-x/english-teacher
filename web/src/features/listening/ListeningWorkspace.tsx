import { useEffect, useRef, useState } from 'react'
import { MarkableArea, MarkableWords } from '../../components/word-lookup.tsx'
import { celebrate, notifyProgress } from '../../components/feedback.tsx'
import { api, type ListeningGenerateResponse, type ListeningGrade, type ListeningTranscriptResponse } from '../../api/client.ts'
import type { QuizQuestion } from '../../api/stream.ts'
import { QuestionView, formatAnswer } from '../quiz/QuestionView.tsx'
import { AudioPlayer, audioTime, type AudioPlayerHandle } from './AudioPlayer.tsx'

function hasAnswer(value: unknown): boolean {
  return Array.isArray(value) ? value.length > 0 : typeof value === 'object' && value !== null ? Object.keys(value).length > 0 : value !== undefined && value !== null && String(value).trim() !== ''
}
function InlineAnswer({ question, value, disabled, base, onChange }: {
  question: QuizQuestion; value: unknown; disabled: boolean; base: number; onChange: (value: unknown) => void
}) {
  const match = question.prompt.match(/_{2,}/) || question.prompt.match(/\.{3,}|…+/)
  const index = match?.index ?? question.prompt.length
  // A <label> would focus the input (and open the keyboard) on every long press used to highlight.
  return <span><span><MarkableWords text={question.prompt.slice(0, index)} offset={base} /> </span><input type="text" className="exam-answer-input" aria-label={`Javob ${question.id}`} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} maxLength={200} placeholder={String(question.id)} disabled={disabled} value={typeof value === 'string' ? value : ''} onChange={e => onChange(e.target.value)} /><span>{match ? <MarkableWords text={question.prompt.slice(index + match[0].length)} offset={base + 5000} /> : ''}</span></span>
}

export function ListeningWorkspace({ exercise, onClose }: { exercise: ListeningGenerateResponse; onClose: () => void }) {
  const questions = exercise.test?.questions || []
  const parts = exercise.parts.length ? exercise.parts : [{ part: 1, instruction: 'Listen to the recording and answer the questions.', questions }]
  const [partIndex, setPartIndex] = useState(0)
  const part = parts[partIndex] || parts[0]!
  const [answers, setAnswers] = useState<Record<string, unknown>>(() => {
    try { return JSON.parse(sessionStorage.getItem(`listening-${exercise.attempt_id}`) || '{}') as Record<string, unknown> } catch { return {} }
  })
  const [result, setResult] = useState<ListeningGrade | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [transcript, setTranscript] = useState<ListeningTranscriptResponse | null>(null)
  const [transcriptError, setTranscriptError] = useState<string | null>(null)
  const [showTranscript, setShowTranscript] = useState(false)
  const [retry, setRetry] = useState(0)
  const [selectedLine, setSelectedLine] = useState(-1)
  const [audioPosition, setAudioPosition] = useState(0)
  const player = useRef<AudioPlayerHandle>(null)
  const startedAt = useRef(Date.now())
  const answered = questions.filter(q => hasAnswer(answers[String(q.id)])).length
  useEffect(() => { try { sessionStorage.setItem(`listening-${exercise.attempt_id}`, JSON.stringify(answers)) } catch { /* Joriy javoblar xotirada saqlanadi. */ } }, [answers, exercise.attempt_id])
  useEffect(() => {
    if (!result) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    async function poll() {
      try {
        const response = await api.content.listeningTranscript(exercise.test_id, exercise.attempt_id || undefined)
        if (cancelled) return
        setTranscript(response); setTranscriptError(null)
        if (response.status === 'pending') timer = setTimeout(() => void poll(), 5000)
      } catch (caught) { if (!cancelled) setTranscriptError(caught instanceof Error ? caught.message : String(caught)) }
    }
    void poll()
    return () => { cancelled = true; if (timer) clearTimeout(timer) }
  }, [result, exercise.test_id, exercise.attempt_id, retry])

  async function finish() {
    if (busy || result) return
    setBusy(true); setError(null)
    try {
      if (!exercise.attempt_id) throw new Error('Test urinishi topilmadi. Testni qayta oching.')
      const saved = await api.content.listeningSubmit(exercise.test_id, { attempt_id: exercise.attempt_id,
        answers, duration_seconds: Math.min(86400, Math.round((Date.now() - startedAt.current) / 1000)) })
      setResult(saved); setShowTranscript(true)
      notifyProgress()
      celebrate(saved.percent >= 60 ? 'complete' : 'wrong')
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }
  function goToQuestion(id: QuizQuestion['id']) {
    const index = parts.findIndex(p => p.questions.some(q => String(q.id) === String(id)))
    if (index >= 0) setPartIndex(index)
    setTimeout(() => { const node = document.getElementById(`listening-question-${id}`); node?.scrollIntoView({ behavior: 'smooth', block: 'center' }); node?.querySelector<HTMLInputElement>('input')?.focus() }, 30)
  }
  function playLine(index: number) {
    const segment = transcript?.segments[index]
    if (!segment) return
    setShowTranscript(true); setSelectedLine(index)
    player.current?.seek(segment.start, segment.end)
    setTimeout(() => document.getElementById(`transcript-line-${index}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 30)
  }
  const segments = transcript?.segments || []
  const active = segments.findIndex(segment => audioPosition >= segment.start && audioPosition < segment.end)
  return <div className="ielts-exam">
    <div className="exam-toolbar"><div><h2>IELTS Listening Practice</h2><p>{exercise.title} · {questions.length ? `${questions.length} questions` : 'Audio practice'}</p></div><button onClick={onClose} disabled={busy}>← Boshqa test</button></div>
    {exercise.audio_url ? <AudioPlayer ref={player} src={exercise.audio_url} title={exercise.title} onTimeChange={setAudioPosition} /> : <p role="alert" className="listening-audio-error">Audio yuklanmadi. Testni qayta oching.</p>}
    <div className="exam-tabs" role="tablist" aria-label="Listening bo‘limlari">
      {parts.map((p, index) => <button key={p.part} role="tab" aria-selected={partIndex === index} className="exam-tab" onClick={() => setPartIndex(index)}>Section {p.part}</button>)}
      <button role="tab" aria-selected={showTranscript} className="exam-tab" disabled={!result} onClick={() => setShowTranscript(value => !value)} title={!result ? 'Test yakunlangandan keyin ochiladi' : undefined}>Transcript {!result ? '⌑' : '↗'}</button>
    </div>
    {result && <div role="status" className="exam-result"><div><strong>{result.correct} / {result.total}</strong><p>{result.percent}% · Natija saqlandi. Javoblarni transcript va audio bilan tahlil qiling.</p></div><button className="exam-tab" onClick={() => setShowTranscript(true)}>Transcript va tahlil</button></div>}
    {error && <p role="alert" className="listening-audio-error">{error}</p>}
    <div className={`exam-layout ${showTranscript && result ? 'has-transcript' : ''}`}>
      <section className="exam-paper" aria-label={`Section ${part.part} savollari`}>
        <h3 className="exam-section-heading">SECTION {part.part}</h3>
        <form className="exam-paper-body" onSubmit={e => { e.preventDefault(); void finish() }} onKeyDown={e => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement && e.target.type === 'text') { e.preventDefault(); const index = questions.findIndex(q => `Javob ${q.id}` === (e.target as HTMLInputElement).getAttribute('aria-label')); const next = questions[index + 1]; if (next) goToQuestion(next.id) } }}>
          <MarkableArea key={`${exercise.attempt_id}-${part.part}-${Boolean(result)}`} storageKey={`listening-paper-${exercise.attempt_id}-${part.part}`} source="listening" topic={exercise.title} lookup={Boolean(result)}>
          <strong>Questions {part.questions[0]?.id || 1}–{part.questions.at(-1)?.id || questions.length}</strong>
          <p className="exam-instruction"><MarkableWords text={part.instruction || 'Listen and answer the questions below.'} offset={2_000_000} /></p>
          <h4 className="exam-topic"><MarkableWords text={part.title || `CAMBRIDGE ${exercise.book} · TEST ${exercise.test_number} · SECTION ${part.part}`} offset={3_000_000} /></h4>
          {part.questions.map((question, questionIndex) => {
            const base = (questionIndex + 1) * 10_000
            const feedback = result?.details.find(q => String(q.id) === String(question.id))
            const evidence = transcript?.evidence[String(question.id)]
            return <div id={`listening-question-${question.id}`} key={question.id} className={`exam-question ${feedback ? feedback.correct ? 'correct' : 'incorrect' : ''}`}>
              <span className="exam-question-number">{question.id}</span>
              {['fill_blank', 'short_answer'].includes(question.kind) ? <InlineAnswer question={question} base={base} value={answers[String(question.id)]} disabled={Boolean(result) || busy} onChange={value => setAnswers(old => ({ ...old, [String(question.id)]: value }))} /> : <><span><MarkableWords text={question.prompt} offset={base} /></span><div className="exam-choice"><QuestionView question={question} value={answers[String(question.id)]} disabled={Boolean(result) || busy} onChange={value => setAnswers(old => ({ ...old, [String(question.id)]: value }))} /></div></>}
              {feedback && <div className="exam-answer-feedback"><p>{feedback.correct ? '✓ To‘g‘ri' : `✗ Sizning javobingiz: ${formatAnswer(feedback.given)}`} · Javob: <strong>{formatAnswer(feedback.answer)}</strong></p>{feedback.explanation_uz && <p>{feedback.explanation_uz}</p>}{evidence && <button type="button" onClick={() => playLine(evidence.segment_index)}>▶ {evidence.match === 'answer' ? 'Javob aytilgan joyni eshitish' : 'Mazmunga yaqin parchani eshitish'} · {audioTime(segments[evidence.segment_index]?.start || 0)}</button>}</div>}
            </div>
          })}
          </MarkableArea>
          {!questions.length && <p className="exam-instruction">Bu manbada savol qog‘ozi yo‘q. Audioni tinglab, yakunlagach transcript orqali tekshiring.</p>}
        </form>
      </section>
      {showTranscript && result && <aside className="transcript-sidebar" aria-label="Transcript tahlili"><header><h3>Transcript</h3><p>Vaqtni bosing — audio shu parchadan ijro etiladi. So‘zni bosing — ma’nosi; bosib turib suring — belgilanadi.</p></header>
        {transcript?.status === 'ready' && segments.length ? <MarkableArea storageKey={`listening-${exercise.test_id}`} source="listening" topic={exercise.title} className="transcript-segments">{segments.map((segment, index) => <div id={`transcript-line-${index}`} key={`${segment.start}-${index}`} className={`transcript-line ${active === index || active < 0 && selectedLine === index ? 'active' : ''}`}><button type="button" onClick={() => playLine(index)} aria-label={`${audioTime(segment.start)} dan tinglash`} className="shrink-0 rounded-md text-left hover:text-brand-200"><time>{audioTime(segment.start)}</time></button><span><MarkableWords text={segment.text} offset={index * 100000} /></span></div>)}</MarkableArea> : <div className="transcript-status"><p>{transcriptError || (transcript?.status === 'failed' ? 'Transcript tayyorlanmadi. Qayta urinib ko‘ring.' : 'Audio matni va vaqt belgilari tayyorlanmoqda. Uzoq audioda bu bir necha daqiqa olishi mumkin.')}</p>{transcript?.transcript && <div className="mt-4 text-sm leading-relaxed"><MarkableArea storageKey={`listening-${exercise.test_id}-full`} source="listening" topic={exercise.title}><MarkableWords text={transcript.transcript} /></MarkableArea></div>}{(transcriptError || transcript?.status === 'failed') && <button onClick={() => setRetry(value => value + 1)}>Transcriptni qayta tayyorlash</button>}</div>}
      </aside>}
    </div>
    <nav className="exam-navigation" aria-label="Savollar navigatsiyasi"><span className="text-xs font-semibold">Section {part.part}</span><div className="question-numbers">{part.questions.map(q => { const feedback = result?.details.find(d => String(d.id) === String(q.id)); return <button key={q.id} onClick={() => goToQuestion(q.id)} aria-label={`${q.id}-savolga o‘tish`} className={`exam-number ${feedback ? feedback.correct ? 'correct' : 'incorrect' : hasAnswer(answers[String(q.id)]) ? 'answered' : ''}`}>{q.id}</button> })}</div><span className="text-xs text-slate-500">{answered}/{questions.length}</span>{!result && <button className="exam-finish" onClick={() => void finish()} disabled={busy || questions.length > 0 && answered === 0}>{busy ? 'Tekshirilmoqda…' : 'Testni yakunlash'}</button>}</nav>
  </div>
}
