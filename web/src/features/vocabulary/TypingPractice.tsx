import { useId, useRef } from 'react'

/** Per-character feedback with a real keyboard input for mobile and accessibility. */
export function TypingPractice({ target, value, onChange, onFinished }: {
  target: string; value: string; onChange: (value: string) => void; onFinished: () => void
}) {
  const input = useRef<HTMLTextAreaElement>(null)
  const hintId = useId()
  const norm = (s: string) => s.trim().toLowerCase().replace(/[.,;:!?]/g, '').replace(/\s+/g, ' ')
  const correct = norm(value) === norm(target)
  const errors = [...value].filter((char, index) => (char ?? '').toLowerCase() !== (target[index] ?? '').toLowerCase()).length
  return <div className="space-y-4">
    <p id={hintId} className="text-sm text-mist-500">Matnni klaviaturada yozing. Xato harflar qizil bo‘ladi — Backspace bilan tuzating.</p>
    <div className="relative rounded-2xl border border-line/20 bg-ink-950/40 p-5 focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-400/20 sm:p-7" onClick={() => input.current?.focus()}>
      <p aria-hidden="true" className="pointer-events-none whitespace-pre-wrap break-words font-mono text-2xl leading-loose tracking-wide">
        {[...target].map((char, index) => <span key={index} className={`${index < value.length ? (value[index] ?? '').toLowerCase() === char.toLowerCase() ? 'text-ok-400' : 'bg-danger-500/20 text-danger-400 underline' : 'text-mist-600'} ${index === value.length ? 'border-l-2 border-brand-300' : ''}`}>{char}</span>)}
      </p>
      <textarea ref={input} autoFocus aria-label={`Yoziladigan matn: ${target}`} aria-describedby={hintId} value={value}
        autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
        className="absolute inset-0 h-full w-full cursor-text resize-none opacity-0" maxLength={target.length}
        onPaste={event => event.preventDefault()} onDrop={event => event.preventDefault()}
        onChange={event => {
          const next = event.target.value.replace(/\n/g, '')
          if (next.length <= value.length + 1) onChange(next)
        }}
        onSelect={event => { const element = event.currentTarget; element.setSelectionRange(element.value.length, element.value.length) }}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); if (correct) onFinished() } }} />
    </div>
    <div aria-live="polite" className="flex flex-wrap justify-between gap-2 text-xs text-mist-500"><span>{value.length} / {target.length} belgi · {errors} ta xato</span><span className={correct ? 'text-ok-400' : ''}>{correct ? 'Xatosiz yozildi! Enter bilan davom eting.' : 'Davom etish uchun matnni xatosiz tugating.'}</span></div>
  </div>
}
