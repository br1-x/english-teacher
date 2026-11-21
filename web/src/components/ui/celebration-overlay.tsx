import { useMemo } from 'react'
import { LottiePlayer } from './lottie-player.tsx'
import { Mascot } from '../mascot/Mascot.tsx'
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

const BIG = new Set<keyof typeof ANIMS>(['achievement', 'streak', 'levelup', 'complete'])
const CONFETTI = ['#58cc02', '#1cb0f6', '#ce82ff', '#ff4b4b', '#ffc800', '#ff9600']
const TITLES: Partial<Record<keyof typeof ANIMS, string>> = {
  achievement: 'Yangi yutuq!',
  streak: 'Streak davom etmoqda!',
  levelup: 'Yangi daraja!',
  complete: 'Dars tugadi!',
}

function Confetti() {
  const pieces = useMemo(() => Array.from({ length: 42 }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.6,
    duration: 1.8 + Math.random() * 1.2,
    dx: `${(Math.random() - 0.5) * 30}vw`,
    rot: `${360 + Math.random() * 720}deg`,
    color: CONFETTI[i % CONFETTI.length]!,
    round: i % 3 === 0,
  })), [])
  return <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
    {pieces.map((p, i) => <span key={i} className={`absolute top-0 block ${p.round ? 'size-2.5 rounded-full' : 'h-3.5 w-2 rounded-sm'}`}
      style={{ left: `${p.left}%`, background: p.color, animation: `confetti-fall ${p.duration}s ${p.delay}s cubic-bezier(.3,.6,.5,1) both`,
        ['--dx' as string]: p.dx, ['--rot' as string]: p.rot }} />)}
  </div>
}

export function CelebrationOverlay({
  type,
  onDone,
}: {
  type: keyof typeof ANIMS | null
  onDone: () => void
}) {
  if (!type) return null
  const big = BIG.has(type)
  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
      {big && <div aria-hidden="true" className="animate-fade absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,#00000033,#0000008c)]" />}
      {big && <Confetti />}
      <div className="relative flex flex-col items-center">
        <LottiePlayer
          src={ANIMS[type]}
          loop={false}
          autoplay
          className={SIZES[type]}
          onComplete={onDone}
        />
        {big && <div className="animate-pop -mt-10 flex flex-col items-center gap-2">
          <Mascot mood={type === 'streak' ? 'streak' : type === 'achievement' ? 'proud' : type === 'levelup' ? 'cheer' : 'celebrate'} size={96} />
          <p className="rounded-2xl border-2 border-[#ffc800] bg-ink-900 px-4 py-1.5 text-lg font-black text-mist-50 shadow-[0_4px_0_#e5a400]">{TITLES[type]}</p>
        </div>}
      </div>
    </div>
  )
}
