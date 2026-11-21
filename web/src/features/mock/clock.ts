/** Server-anchored countdown: survives reloads and wrong device clocks. */
export function clockOffset(serverNow: string, receivedAt = Date.now()) {
  const server = Date.parse(serverNow)
  return Number.isFinite(server) ? server - receivedAt : 0
}

export function secondsLeft(deadline: string | null, offset: number, now = Date.now()) {
  if (!deadline) return 0
  const end = Date.parse(deadline)
  return Number.isFinite(end) ? Math.max(0, Math.ceil((end - (now + offset)) / 1000)) : 0
}

export function formatClock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  const secs = String(whole % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${secs}` : `${minutes}:${secs}`
}

export function wordCount(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0
}

export function answeredCount(answers: Record<string, unknown>) {
  return Object.values(answers).filter(value =>
    Array.isArray(value) ? value.length > 0
      : typeof value === 'object' && value !== null ? Object.keys(value).length > 0
        : value !== undefined && value !== null && String(value).trim() !== '').length
}

/** Long note-completion prompts repeat the whole notes block; keep the text around this question's own gap. */
export function gapContext(prompt: string, before = 90, after = 60) {
  const match = prompt.match(/_{3,}/)
  if (!match || match.index === undefined || prompt.length <= before + after + 40) return prompt
  const start = Math.max(0, match.index - before)
  const end = Math.min(prompt.length, match.index + match[0].length + after)
  return `${start > 0 ? '… ' : ''}${prompt.slice(start, end).trim()}${end < prompt.length ? ' …' : ''}`
}
