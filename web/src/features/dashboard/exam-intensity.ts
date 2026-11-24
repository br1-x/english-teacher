export type ExamPhase = 'none' | 'passed' | 'today' | 'final' | 'sprint' | 'intensive' | 'steady' | 'foundation'

export interface ExamIntensity {
  phase: ExamPhase
  /** Whole days left before the exam day (the exam day itself is not counted). */
  daysLeft: number | null
  /** Suggested minutes per day for this phase (never less than the learner's own goal). */
  minutes: number
  label: string
  hint: string
  /** Practice focus for today, in order. */
  focus: { label: string; path: string }[]
}

const FOCUS = {
  'Mock test': { label: 'Mock test', path: '/practise/mock' },
  'Xatolar daftari': { label: 'Xatolar daftari', path: '/mistakes' },
  'Speaking Part 1': { label: 'Speaking Part 1', path: '/practise/speaking' },
  'Listening': { label: 'Listening', path: '/listening' },
  'Reading': { label: 'Reading', path: '/reading' },
  'Writing': { label: 'Writing', path: '/writing' },
  'Grammar': { label: 'Grammar', path: '/grammar' },
  'Vocabulary': { label: 'Vocabulary', path: '/vocabulary' },
} satisfies Record<string, { label: string; path: string }>

const PHASES: Record<Exclude<ExamPhase, 'none' | 'passed' | 'today'>, { from: number; minutes: number; label: string; hint: string; focus: { label: string; path: string }[] }> = {
  final: { from: 1, minutes: 60, label: 'Soʼnggi hafta', hint: 'Yangi mavzu emas — har kuni bitta Mock boʼlim, xatolar daftari va yaxshi uyqu.', focus: [FOCUS['Mock test'], FOCUS['Xatolar daftari'], FOCUS['Speaking Part 1']] },
  sprint: { from: 8, minutes: 90, label: 'Intensiv sprint', hint: 'Har kuni Listening yoki Reading testi, haftada 2 ta Writing va Speaking mashqi.', focus: [FOCUS['Listening'], FOCUS['Reading'], FOCUS['Writing']] },
  intensive: { from: 31, minutes: 75, label: 'Faol tayyorgarlik', hint: 'Har kuni grammatika + soʼzlar, kun ora IELTS boʼlimlari, haftada bir Mock test.', focus: [FOCUS['Grammar'], FOCUS['Vocabulary'], FOCUS['Reading']] },
  steady: { from: 91, minutes: 60, label: 'Barqaror surʼat', hint: 'Poydevorni mustahkamlang: kunlik soʼzlar, grammatika yoʼli va haftada bitta Writing.', focus: [FOCUS['Vocabulary'], FOCUS['Grammar'], FOCUS['Listening']] },
  foundation: { from: 181, minutes: 45, label: 'Poydevor', hint: 'Vaqtingiz yetarli: har kuni ozgina, lekin uzluksiz — seriyani uzmang.', focus: [FOCUS['Vocabulary'], FOCUS['Grammar']] },
}

/**
 * Countdown phase for the Today page. `daysUntilExam` follows the server convention:
 * the exam day is 1, so "X kun qoldi" shows `daysUntilExam - 1`.
 */
export function examIntensity(daysUntilExam: number | null, dailyMinutes = 60): ExamIntensity {
  if (daysUntilExam === null) return { phase: 'none', daysLeft: null, minutes: dailyMinutes, label: 'Sana belgilanmagan', hint: 'Imtihon sanangizni kiriting — reja qolgan kunlarga moslashadi.', focus: [] }
  if (daysUntilExam <= 0) return { phase: 'passed', daysLeft: 0, minutes: dailyMinutes, label: 'Imtihon oʼtdi', hint: 'Natijangiz qanday boʼldi? Yangi maqsad sanasini belgilang.', focus: [] }
  if (daysUntilExam === 1) return { phase: 'today', daysLeft: 0, minutes: 0, label: 'Imtihon bugun!', hint: 'Bugun mashq emas — xotirjam boʼling, vaqtni toʼgʼri taqsimlang. Omad!', focus: [] }
  const daysLeft = daysUntilExam - 1
  const phase = (['foundation', 'steady', 'intensive', 'sprint', 'final'] as const).find(key => daysLeft >= PHASES[key].from) ?? 'final'
  const config = PHASES[phase]
  return { phase, daysLeft, minutes: Math.max(dailyMinutes, config.minutes), label: config.label, hint: config.hint, focus: config.focus }
}

/** "Imtihonimga 12 kun qoldi" with the right wording for 0 and 1. */
export function countdownTitle(daysUntilExam: number | null): string {
  if (daysUntilExam === null) return 'Imtihon sanangiz qachon?'
  if (daysUntilExam <= 0) return 'Imtihon sanasi oʼtib ketdi'
  if (daysUntilExam === 1) return 'Imtihon — bugun!'
  if (daysUntilExam === 2) return 'Imtihonimga 1 kun qoldi'
  return `Imtihonimga ${daysUntilExam - 1} kun qoldi`
}

/** Local YYYY-MM-DD for the date input's min/max (today … two years ahead). */
export function isoDay(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
