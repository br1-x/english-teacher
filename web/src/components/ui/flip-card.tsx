import { useState } from 'react'

export function FlipCard({
  front,
  back,
  className = '',
}: {
  front: React.ReactNode
  back: React.ReactNode
  className?: string
}) {
  const [flipped, setFlipped] = useState(false)

  return (
    <div
      className={`cursor-pointer select-none ${className}`}
      style={{ perspective: '1200px' }}
      onClick={() => setFlipped((v) => !v)}
    >
      <div
        style={{
          transformStyle: 'preserve-3d',
          transition: 'transform 0.55s cubic-bezier(0.4,0,0.2,1)',
          transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
          display: 'grid',
          gridTemplate: '1fr / 1fr',
        }}
      >
        {/* Front — grid-area 1/1 so both sides stack and size to the taller one */}
        <div
          style={{
            gridArea: '1 / 1',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
          }}
        >
          {front}
        </div>
        {/* Back — rotated 180deg in place */}
        <div
          style={{
            gridArea: '1 / 1',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
          }}
        >
          {back}
        </div>
      </div>
    </div>
  )
}
