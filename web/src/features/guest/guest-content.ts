/** Public, login-free teaching content for /free pages. Reads only the offline bundle; no API calls. */

export interface GrammarRow { id: string; level: string; title: string; order: number }
export interface GrammarExample { en?: string; uz?: string; note_uz?: string }
export interface GrammarTopic {
  id: string
  level: string
  title: string
  material?: string
  examples?: string[]
  teaching: {
    objective_uz?: string
    formula?: string
    usage_uz?: string
    explanation_uz?: string
    ielts_tip_uz?: string
    forms?: { label_uz?: string; pattern?: string; example?: string }[]
    usage_cases_uz?: string[]
    signal_words?: string[]
    examples?: GrammarExample[]
    mistakes?: { wrong?: string; right?: string; why_uz?: string }[]
    compare?: { topic?: string; explanation_uz?: string; examples?: { en?: string; uz?: string }[] }
  }
}
export interface ShadowRow { id: string; level: string; title: string; emoji: string; order: number; count: number }
export interface ShadowSet { id: string; level: string; title: string; emoji: string; sentences: string[] }

/** Guest shadowing pages use /free/shadow-<setId>; every other /free/<id> is a grammar topic. */
export const SHADOW_PREFIX = 'shadow-'
const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,80}$/
export const LANDING_GRAMMAR_COUNT = 8
export const LANDING_SHADOW_COUNT = 3

export function isSafeContentId(id: string | undefined): id is string {
  return typeof id === 'string' && SAFE_ID.test(id)
}

export type FreeRoute = { kind: 'grammar' | 'shadow'; id: string }
export function freeRoute(lessonId: string | undefined): FreeRoute | null {
  if (!lessonId) return null
  if (lessonId.startsWith(SHADOW_PREFIX)) {
    const id = lessonId.slice(SHADOW_PREFIX.length)
    return isSafeContentId(id) ? { kind: 'shadow', id } : null
  }
  return isSafeContentId(lessonId) ? { kind: 'grammar', id: lessonId } : null
}

export const grammarPath = (id: string) => `/free/${id}`
export const shadowPath = (id: string) => `/free/${SHADOW_PREFIX}${id}`

const byOrder = <T extends { order: number }>(rows: T[]) => [...rows].sort((a, b) => a.order - b.order)
/** First A1 grammar topics in syllabus order. */
export function landingGrammar(rows: GrammarRow[]): GrammarRow[] {
  return byOrder(rows.filter(row => row.level === 'A1')).slice(0, LANDING_GRAMMAR_COUNT)
}
/** First shadowing sets in bundle order. */
export function landingShadowing(rows: ShadowRow[]): ShadowRow[] {
  return byOrder(rows).slice(0, LANDING_SHADOW_COUNT)
}

function bundleBase(): string { return `${import.meta.env.BASE_URL}offline` }

async function loadJson<T>(path: string): Promise<T> {
  const response = await fetch(path)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return await response.json() as T
}

export const loadGrammarIndex = () => loadJson<GrammarRow[]>(`${bundleBase()}/grammar/index.json`)
export function loadGrammarTopic(id: string): Promise<GrammarTopic> {
  if (!isSafeContentId(id)) return Promise.reject(new Error('invalid topic id'))
  return loadJson<GrammarTopic>(`${bundleBase()}/grammar/${id}.json`)
}
export const loadShadowIndex = () => loadJson<ShadowRow[]>(`${bundleBase()}/shadowing/index.json`)
export function loadShadowSet(id: string): Promise<ShadowSet> {
  if (!isSafeContentId(id)) return Promise.reject(new Error('invalid set id'))
  return loadJson<ShadowSet>(`${bundleBase()}/shadowing/${id}.json`)
}
