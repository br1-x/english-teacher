import { LottiePlayer } from './lottie-player.tsx'
import correctAnim from '../../assets/lottie/correct.json'
import wrongAnim from '../../assets/lottie/wrong.json'
import achievementAnim from '../../assets/lottie/achievement.json'
import streakAnim from '../../assets/lottie/streak.json'
import levelupAnim from '../../assets/lottie/levelup.json'
import completeAnim from '../../assets/lottie/complete.json'

const ANIMS = {
  correct: correctAnim,
  wrong: wrongAnim,
  achievement: achievementAnim,
  streak: streakAnim,
  levelup: levelupAnim,
  complete: completeAnim,
} as const

const SIZES: Record<keyof typeof ANIMS, string> = {
  correct: 'w-56 h-56',
  wrong: 'w-44 h-44',
  achievement: 'w-72 h-72',
  streak: 'w-64 h-64',
  levelup: 'w-72 h-72',
  complete: 'w-80 h-80',
}

export function CelebrationOverlay({
  type,
  onDone,
}: {
  type: keyof typeof ANIMS | null
  onDone: () => void
}) {
  if (!type) return null
  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
      <LottiePlayer
        src={ANIMS[type]}
        loop={false}
        autoplay
        className={SIZES[type]}
        onComplete={onDone}
      />
    </div>
  )
}
