export interface Achievement {
  id: string
  title: string
  description: string
  icon: string
  unlocked: boolean
  progress?: number
  total?: number
}

export function calculateAchievements(stats: {
  streak: number
  totalWords: number
  totalWriting: number
  totalListening: number
  totalReading: number
  totalGrammar: number
  daysActive: number
}): Achievement[] {
  return [
    {
      id: 'first_word',
      title: "Birinchi so'z",
      description: "Birinchi so'zni o'rgandingiz",
      icon: '📖',
      unlocked: stats.totalWords >= 1,
    },
    {
      id: 'streak_7',
      title: '7 kun olov',
      description: '7 kun ketma-ket o\'qidingiz',
      icon: '🔥',
      unlocked: stats.streak >= 7,
      progress: Math.min(stats.streak, 7),
      total: 7,
    },
    {
      id: 'streak_30',
      title: 'Oylik chempion',
      description: '30 kun ketma-ket o\'qidingiz',
      icon: '🏆',
      unlocked: stats.streak >= 30,
      progress: Math.min(stats.streak, 30),
      total: 30,
    },
    {
      id: 'words_100',
      title: "100 so'z",
      description: "100 ta so'z o'rgandingiz",
      icon: '💯',
      unlocked: stats.totalWords >= 100,
      progress: Math.min(stats.totalWords, 100),
      total: 100,
    },
    {
      id: 'words_500',
      title: "Lug'at ustasi",
      description: "500 ta so'z o'rgandingiz",
      icon: '🎓',
      unlocked: stats.totalWords >= 500,
      progress: Math.min(stats.totalWords, 500),
      total: 500,
    },
    {
      id: 'writing_10',
      title: 'Yozuvchi',
      description: '10 ta Writing topshiriq bajardingiz',
      icon: '✍️',
      unlocked: stats.totalWriting >= 10,
      progress: Math.min(stats.totalWriting, 10),
      total: 10,
    },
    {
      id: 'listening_20',
      title: 'Quloq',
      description: '20 ta Listening test bajardingiz',
      icon: '🎧',
      unlocked: stats.totalListening >= 20,
      progress: Math.min(stats.totalListening, 20),
      total: 20,
    },
    {
      id: 'days_14',
      title: '2 hafta',
      description: '14 kun faol o\'qidingiz',
      icon: '📅',
      unlocked: stats.daysActive >= 14,
      progress: Math.min(stats.daysActive, 14),
      total: 14,
    },
  ]
}
