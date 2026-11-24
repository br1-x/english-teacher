import { useCallback, useEffect, useRef, useState } from 'react'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { ErrorBox, Panel, Skeleton } from '../../components/ui.tsx'
import { Mascot } from '../../components/mascot/Mascot.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { ExerciseShell, ResultScreen } from '../shared/Exercise.tsx'
import { wordGamesApi, type DictationResult, type DiffToken } from './word-games-api.ts'
import '../shared/play.css'

/** Plays a sentence's server audio; blobs are cached per speed and freed on unmount. */
function useSentenceAudio() {
  const cache = useRef(new Map<string, string>())
  const audio = useRef<HTMLAudioElement | null>(null)
  const [loading, setLoading] = useState<string | null>(null)
  const [playing, setPlaying] = useState<string | null>(null)
  useEffect(() => {
    const urls = cache.current
    return () => { audio.current?.pause(); for (const url of urls.values()) URL.revokeObjectURL(url) }
  }, [])
  const play = useCallback(async (id: string, slow: boolean) => {
    const key = `${id}:${slow ? 'slow' : 'normal'}`
    audio.current?.pause()
    let url = cache.current.get(key)
    if (!url) {
      setLoading(key)
      try { url = URL.createObjectURL(await wordGamesApi.dictationAudio(id, slow)); cache.current.set(key, url) }
      catch (caught) { toast(caught instanceof Error ? caught.message : 'Ovoz yuklanmadi', 'error'); return }
      finally { setLoading(null) }
    }
    const element = new Audio(url)
    audio.current = element
    setPlaying(key)
    element.onended = () => setPlaying(null)
    await element.play().catch(() => setPlaying(null))
  }, [])
  return { play, loading, playing }
}

const TONE: Record<DiffToken['status'], string> = {
  ok: 'text-ok-400',
  spelling: 'bg-amber-400/15 text-amber-200',
  wrong: 'bg-danger-500/12 text-danger-400',
  missing: 'border border-dashed border-mist-500/60 text-mist-300',
  extra: 'text-danger-400 line-through opacity-70',
}

function Diff({ tokens }: { tokens: DiffToken[] }) {
  return <p className="flex flex-wrap gap-x-1.5 gap-y-2 text-lg leading-relaxed">
    {tokens.map((token, index) => <span key={index} className={`rounded-lg px-1.5 ${TONE[token.status]}`}
      title={token.status === 'spelling' ? 'Imlo xatosi' : token.status === 'missing' ? 'Tushib qolgan' : token.status === 'extra' ? 'Ortiqcha' : undefined}>
      {token.status === 'ok' || token.status === 'missing' ? token.expected
        : token.status === 'extra' ? token.given
          : <><span className="line-through opacity-70">{token.given}</span> <b className="font-black">{token.expected}</b></>}
    </span>)}
  </p>
}

function Legend() {
  return <div className="flex flex-wrap gap-2 text-[11px] font-bold">
    <span className="rounded-lg bg-amber-400/15 px-2 py-0.5 text-amber-200">imlo xatosi</span>
    <span className="rounded-lg bg-danger-500/12 px-2 py-0.5 text-danger-400">boshqa soʼz</span>
    <span className="rounded-lg border border-dashed border-mist-500/60 px-2 py-0.5 text-mist-300">tushib qolgan</span>
    <span className="rounded-lg px-2 py-0.5 text-danger-400 line-through">ortiqcha</span>
  </div>
}

function Session({ items, onDone }: { items: { id: string; words: number }[]; onDone: (results: DictationResult[]) => void }) {
  const [index, setIndex] = useState(0)
  const [text, setText] = useState('')
  const [result, setResult] = useState<DictationResult | null>(null)
  const [results, setResults] = useState<DictationResult[]>([])
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const audio = useSentenceAudio()
  const haptics = useHaptics()
  const input = useRef<HTMLInputElement>(null)
  const item = items[index]!
  const { play } = audio

  useEffect(() => { void play(item.id, false); input.current?.focus() }, [item.id, play])

  async function check() {
    if (checking || !text.trim()) return
    setChecking(true); setError(null)
    try {
      const graded = await wordGamesApi.dictationCheck(item.id, text)
      setResult(graded); setResults(old => [...old, graded])
      if (graded.passed) { haptics.correct(); celebrate('correct') } else haptics.wrong()
      if (graded.xp_awarded) toast(`+${graded.xp_awarded} XP`, 'success', '⚡')
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setChecking(false) }
  }

  function next() {
    if (index + 1 >= items.length) { onDone(results); return }
    setIndex(index + 1); setText(''); setResult(null)
  }

  const normalKey = `${item.id}:normal`, slowKey = `${item.id}:slow`
  return <ExerciseShell value={index + (result ? 1 : 0)} total={items.length} label={`${index + 1}/${items.length}`}
    footer={result
      ? <button type="button" className="play-btn flex-1" data-tone={result.passed ? undefined : 'danger'} onClick={next}>{index + 1 >= items.length ? 'Yakunlash' : 'Keyingi'}</button>
      : <button type="button" className="play-btn flex-1" disabled={!text.trim() || checking} onClick={() => void check()}>{checking ? 'Tekshirilmoqda…' : 'Tekshirish'}</button>}>
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Mascot mood={result ? (result.passed ? 'celebrate' : 'thinking') : 'listen'} size={64} />
        <div className="lesson-bubble"><p className="font-black text-mist-50">Eshiting va aynan yozing</p>
          <p className="text-xs font-bold text-mist-500">{item.words} ta soʼz · imloga eʼtibor bering</p></div>
      </div>
      <div className="flex items-center justify-center gap-4">
        <button type="button" onClick={() => void audio.play(item.id, false)} aria-label="Tinglash"
          className={`grid size-20 place-items-center rounded-3xl bg-[#1cb0f6] text-4xl text-white shadow-[0_6px_0_#1899d6] transition active:translate-y-1 active:shadow-none ${audio.playing === normalKey ? 'animate-pulse' : ''}`}>
          {audio.loading === normalKey ? '…' : '🔊'}
        </button>
        <button type="button" onClick={() => void audio.play(item.id, true)} aria-label="Sekin tinglash"
          className={`grid size-14 place-items-center rounded-2xl bg-[#1cb0f6]/15 text-2xl shadow-[0_4px_0_rgb(28_176_246/.35)] transition active:translate-y-1 active:shadow-none ${audio.playing === slowKey ? 'animate-pulse' : ''}`}>
          {audio.loading === slowKey ? '…' : '⏳'}
        </button>
      </div>
      <input ref={input} value={text} onChange={event => setText(event.target.value)} disabled={result !== null}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); if (result) next(); else void check() } }}
        autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} aria-label="Eshitgan gapingiz"
        placeholder="Eshitganingizni yozing…"
        className="w-full rounded-2xl border-2 border-line/20 bg-ink-900 px-4 py-4 text-lg font-semibold text-mist-50 outline-none focus:border-[#1cb0f6]" />
      {error && <p role="alert" className="text-sm text-danger-400">{error}</p>}
      {result && <Panel className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <p className={`text-lg font-black ${result.passed ? 'text-ok-400' : 'text-danger-400'}`}>{Math.round(result.accuracy * 100)}% aniqlik</p>
          {result.spelling > 0 && <span className="play-chip text-amber-200">✏️ {result.spelling} ta imlo xatosi</span>}
        </div>
        <Diff tokens={result.tokens} />
        <Legend />
        <div className="border-t border-line/10 pt-2">
          <p className="font-bold text-mist-100">{result.sentence}</p>
          <p className="text-sm text-mist-400">{result.translation_uz}</p>
        </div>
        {result.spelling > 0 && <p className="text-xs font-bold text-mist-500">IELTS Listeningʼda notoʼgʼri yozilgan soʼz — notoʼgʼri javob. Sariq soʼzlarni yana bir bor yozib koʼring.</p>}
      </Panel>}
    </div>
  </ExerciseShell>
}

export function DictationPage() {
  const set = useAsync(() => wordGamesApi.dictationSet(), [])
  const [phase, setPhase] = useState<'intro' | 'playing' | 'done'>('intro')
  const [results, setResults] = useState<DictationResult[]>([])

  if (set.state.kind === 'loading') return <Skeleton className="mx-auto h-80 max-w-md rounded-panel" />
  if (set.state.kind === 'error') return <ErrorBox message={set.state.message} onRetry={set.reload} />
  const items = set.state.data.items

  if (phase === 'playing') return <Session items={items} onDone={done => { setResults(done); setPhase('done'); notifyProgress() }} />
  if (phase === 'done') {
    const words = results.reduce((sum, r) => sum + r.total_words, 0)
    const right = results.reduce((sum, r) => sum + r.correct_words, 0)
    const spelling = results.reduce((sum, r) => sum + r.spelling, 0)
    const xp = results.reduce((sum, r) => sum + r.xp_awarded, 0)
    const accuracy = words ? Math.round(right / words * 100) : 0
    return <ResultScreen mood={accuracy >= 90 ? 'proud' : accuracy >= 70 ? 'celebrate' : 'love'}
      title={accuracy >= 90 ? 'Zoʼr quloq!' : accuracy >= 70 ? 'Yaxshi!' : 'Mashq — kalit!'}
      subtitle={`${results.filter(r => r.passed).length}/${results.length} gap oʼtdi`}
      stats={[
        { label: 'Aniqlik', value: `${accuracy}%`, emoji: '🎯', color: '#398401' },
        { label: 'Imlo', value: `${spelling}`, emoji: '✏️', color: '#aa6400' },
        { label: 'XP', value: `+${xp}`, emoji: '⚡', color: '#8e6f00' },
      ]}>
      <button type="button" className="play-btn w-full" onClick={() => { set.reload(); setPhase('intro') }}>Yangi gaplar</button>
    </ResultScreen>
  }

  return <div className="animate-rise mx-auto max-w-md space-y-4">
    <Panel className="space-y-5 p-7 text-center">
      <Mascot mood="listen" size={110} className="mx-auto" />
      <h2 className="text-3xl font-black text-mist-50">🎧 Diktant</h2>
      <p className="text-sm leading-relaxed text-mist-400">IELTS Listening uslubidagi {items.length} ta gapni eshitib, aynan yozing. Imlo xatolari alohida belgilanadi — imtihonda ular javobni notoʼgʼri qiladi.</p>
      <p className="text-xs font-bold text-mist-500">⏳ tugmasi gapni sekinroq oʼqiydi. Enter — tekshirish.</p>
      <button type="button" className="play-btn w-full" onClick={() => setPhase('playing')}>Boshlash</button>
    </Panel>
  </div>
}
