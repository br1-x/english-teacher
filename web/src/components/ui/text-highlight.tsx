import { useEffect, useRef, useState } from 'react'

interface SelectedWord { word: string; x: number; y: number }

export function HighlightableText({ text, onWordSave }: {
  text: string
  onWordSave?: (word: string) => void
}) {
  const [selected, setSelected] = useState<SelectedWord | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setSelected(null)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  function handleMouseUp(e: React.MouseEvent) {
    const sel = window.getSelection()
    const raw = sel?.toString().trim() ?? ''
    if (!raw) { setSelected(null); return }
    // Take only first word of selection
    const word = raw.split(/[\s\n]+/)[0]?.replace(/[^a-zA-Z'-]/g, '') ?? ''
    if (!word || word.length < 2) { setSelected(null); return }
    setSelected({ word, x: e.clientX, y: e.clientY })
  }

  const popupX = selected ? Math.min(Math.max(selected.x - 80, 8), window.innerWidth - 180) : 0
  const popupY = selected ? selected.y - 90 : 0

  return (
    <div ref={containerRef} className="relative">
      <div
        onMouseUp={handleMouseUp}
        className="select-text leading-relaxed"
        style={{ WebkitUserSelect: 'text', userSelect: 'text' }}
      >
        {text}
      </div>
      {selected && (
        <div
          className="fixed z-50 rounded-2xl border border-line/15 bg-ink-900 shadow-2xl p-3 min-w-[160px]"
          style={{ left: popupX, top: Math.max(popupY, 8) }}
          onMouseDown={e => e.stopPropagation()}
        >
          <p className="font-semibold text-mist-50 text-sm">{selected.word}</p>
          {onWordSave && (
            <button
              type="button"
              onClick={() => { onWordSave(selected.word); setSelected(null) }}
              className="mt-2 w-full rounded-xl bg-brand-500/15 px-3 py-1.5 text-xs text-brand-200 hover:bg-brand-500/25 transition text-left"
            >
              + Lug&apos;atga qo&apos;sh
            </button>
          )}
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="mt-1 w-full rounded-xl px-3 py-1 text-xs text-mist-500 hover:text-mist-300 text-left"
          >
            Yopish
          </button>
        </div>
      )}
    </div>
  )
}
