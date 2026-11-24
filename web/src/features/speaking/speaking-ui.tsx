import { useEffect, useRef, useState } from 'react'
import { MascotBubble } from '../../components/mascot/Mascot.tsx'
import type { useTts } from '../tts/useTts.ts'

/** Shared Speaking widgets: criteria names, timers, the microphone button and help. */
export const CRITERIA_NAMES: Record<string, string> = {
  fluency_coherence: 'Ravonlik va izchillik', lexical_resource: 'Lugʼat boyligi',
  grammatical_range_accuracy: 'Grammatika', pronunciation: 'Talaffuz',
}
export const CRITERIA_EN: Record<string, string> = {
  fluency_coherence: 'Fluency & Coherence', lexical_resource: 'Lexical Resource',
  grammatical_range_accuracy: 'Grammar Range & Accuracy', pronunciation: 'Pronunciation',
}

export function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function bandColor(band: number) {
  return band >= 7 ? '#58cc02' : band >= 5.5 ? '#ffc800' : '#ff9600'
}

export function SpeakButton({ text, id, tts, label = 'Tinglash' }: { text: string; id: string; tts: ReturnType<typeof useTts>; label?: string }) {
  const speaking = tts.speakingKey === id
  const loading = tts.loadingKey === id
  return <button type="button" onClick={() => void tts.speak(text, id)} aria-label={speaking ? 'Toʼxtatish' : label}
    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-line/15 px-3 py-1.5 text-xs font-black text-mist-100 transition hover:border-brand-400">
    <span aria-hidden="true">{loading ? '⏳' : speaking ? '⏹️' : '🔊'}</span>{speaking ? 'Toʼxtatish' : label}
  </button>
}

/** Live input meter: bars follow the microphone level while recording. */
export function Meter({ level, active }: { level: number; active: boolean }) {
  return <div className="flex h-10 items-center justify-center gap-1" aria-hidden="true">
    {[0.5, 0.8, 1, 0.7, 0.9, 0.6, 1, 0.75, 0.55].map((weight, index) => <span key={index}
      className="w-1.5 rounded-full bg-danger-400 transition-[height] duration-100"
      style={{ height: `${active ? Math.max(12, Math.min(100, level * 100 * weight + 12 * (index % 3))) : 12}%`, opacity: active ? 1 : 0.35 }} />)}
  </div>
}

export function MicHelp({ status, onRetry }: { status: string; onRetry: () => void }) {
  const text = status === 'denied'
    ? 'Mikrofonga ruxsat berilmadi. Brauzer manzil qatoridagi 🔒 belgisini yoki telefon sozlamalari → Ilovalar → SelfENG → Ruxsatlar → Mikrofon boʼlimini oching va ruxsat bering.'
    : status === 'no-mic' ? 'Mikrofon topilmadi. Quloqchin yoki mikrofonni ulab, qayta urinib koʼring.'
      : status === 'unsupported' ? 'Bu brauzer ovoz yozishni qoʼllab-quvvatlamaydi. Chrome yoki SelfENG ilovasidan foydalaning.'
        : 'Mikrofonni ishga tushirib boʼlmadi. Boshqa ilova mikrofonni band qilmaganini tekshiring.'
  return <div role="alert" className="space-y-3 rounded-2xl border-2 border-warn-400/30 bg-warn-500/10 p-4 text-left">
    <MascotBubble mood="confused" size={56}><span className="font-bold">{text}</span></MascotBubble>
    {status !== 'unsupported' && <button type="button" className="play-btn w-full" data-tone="ghost" onClick={onRetry}>Qayta urinish</button>}
  </div>
}

/** The big round record / stop button. */
export function MicButton({ recording, disabled, onClick, size = 'lg' }: { recording: boolean; disabled?: boolean; onClick: () => void; size?: 'lg' | 'md' }) {
  return <button type="button" onClick={onClick} disabled={disabled}
    aria-label={recording ? 'Yozishni toʼxtatish' : 'Gapirishni boshlash'}
    className={`relative mx-auto grid place-items-center rounded-full text-white transition active:translate-y-1 disabled:opacity-60 ${size === 'lg' ? 'size-24' : 'size-20'} ${recording ? 'bg-danger-500 shadow-[0_6px_0_#a43030]' : 'bg-brand-500 shadow-[0_6px_0_var(--color-brand-700)]'}`}>
    {recording && <span className="absolute inset-0 animate-ping rounded-full bg-danger-500/40" aria-hidden="true" />}
    {recording
      ? <span aria-hidden="true" className="relative size-8 rounded-md bg-white" />
      : <svg viewBox="0 0 24 24" className="relative size-11" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
        <rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5" /></svg>}
  </button>
}

/** True when the recorder cannot record and `MicHelp` should be shown instead. */
export function micBlocked(status: string) {
  return ['denied', 'no-mic', 'unsupported', 'error'].includes(status)
}

export function CueCard({ question }: { question: { question: string; points: string[] } }) {
  return <div className="rounded-2xl border-2 border-brand-400/30 bg-brand-500/8 p-5 text-left">
    <p className="eyebrow mb-1 text-brand-300">Cue card</p>
    <p className="text-lg font-black leading-snug text-mist-50">{question.question}</p>
    {question.points.length > 0 && <>
      <p className="mt-3 text-xs font-black uppercase tracking-wide text-mist-500">You should say:</p>
      <ul className="mt-1.5 space-y-1">{question.points.map(point => <li key={point} className="flex gap-2 text-sm font-semibold text-mist-200">
        <span aria-hidden="true" className="text-brand-300">•</span>{point}</li>)}</ul>
    </>}
  </div>
}

/** Part 2 preparation minute: countdown, notes, and the answer starts by itself when it ends. */
export function Preparation({ seconds, onDone, notes, setNotes }: { seconds: number; onDone: () => void; notes: string; setNotes: (value: string) => void }) {
  const [left, setLeft] = useState(seconds)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const started = Date.now()
    const timer = setInterval(() => {
      const remaining = Math.max(0, seconds - Math.floor((Date.now() - started) / 1000))
      setLeft(remaining)
      if (remaining === 0) { clearInterval(timer); done.current() }
    }, 250)
    return () => clearInterval(timer)
  }, [seconds])
  return <div className="play-card space-y-4 p-5 text-center">
    <p className="eyebrow text-mist-500">Tayyorlanish vaqti</p>
    <p className="text-5xl font-black tabular-nums text-mist-50">{clock(left)}</p>
    <div className="mx-auto h-2 max-w-xs overflow-hidden rounded-full bg-mist-50/8" aria-hidden="true">
      <div className="h-full rounded-full bg-brand-400 transition-[width] duration-300" style={{ width: `${(left / seconds) * 100}%` }} />
    </div>
    <textarea value={notes} onChange={event => setNotes(event.target.value)} rows={4} maxLength={600}
      placeholder="Qoralama: har bir band uchun 2–3 kalit soʼz…" aria-label="Qoralama"
      className="w-full resize-none rounded-xl border-2 border-line/15 bg-transparent p-3 text-sm font-semibold text-mist-100 outline-none focus:border-brand-400" />
    <button type="button" className="play-btn w-full" onClick={onDone}>Tayyorman — gapirishni boshlash</button>
    <p className="text-[11px] font-semibold text-mist-600">Vaqt tugashi bilan yozuv oʼzi boshlanadi, imtihondagidek.</p>
  </div>
}
