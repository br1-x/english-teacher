import { useEffect, useRef } from 'react'
import lottie, { type AnimationItem } from 'lottie-web'

export function LottiePlayer({
  src,
  loop = false,
  autoplay = true,
  className = '',
  onComplete,
}: {
  src: object
  loop?: boolean
  autoplay?: boolean
  className?: string
  onComplete?: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const anim = useRef<AnimationItem | null>(null)

  useEffect(() => {
    if (!ref.current) return
    anim.current = lottie.loadAnimation({
      container: ref.current,
      animationData: src,
      renderer: 'svg',
      loop,
      autoplay,
    })
    if (onComplete) anim.current.addEventListener('complete', onComplete)
    return () => anim.current?.destroy()
    // src reference intentionally stable — JSON imports are module-level constants
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={ref} className={className} />
}
