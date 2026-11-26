import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { GrammarCurriculum, GrammarLevelStatus, GrammarTopic } from '../../api/client.ts'
import type { TopicMastery } from '../../api/grammar-extras.ts'
import { BossFace, bossFor } from './Boss.tsx'
import { masteryLabel, TopicCrowns, TopicMasteryLine } from './TopicCrowns.tsx'
import './path.css'

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const
export const LEVEL_NAMES: Record<string, string> = { A1: 'Poydevor', A2: 'Kundalik muloqot', B1: 'Mustaqil fikr', B2: 'Murakkab tuzilmalar', C1: 'Erkin va aniq ifoda' }
const UNIT_REWARDS = ['🎁', '🏆', '💎', '🚀', '👑']
// Horizontal offsets of the winding path, in px from the centre.
const WAVE = [0, 52, 84, 52, 0, -52, -84, -52]

type NodeState = 'done' | 'current' | 'available' | 'locked'
type Level = typeof LEVELS[number]

const levelIndex = (level: string) => LEVELS.indexOf(level as Level)
export const nextLevel = (level: string): Level | null => LEVELS[levelIndex(level) + 1] ?? null
export const levelTestPath = (targetLevel: string) => `/grammar/level-test/${targetLevel}`

/** Server-side lock of a level; null when the server predates level tests (soft locks only). */
export function levelStatus(course: GrammarCurriculum, level: string): GrammarLevelStatus | null {
  return course.levels?.find(item => item.level === level) ?? null
}

export function isLevelLocked(course: GrammarCurriculum, level: string) {
  return levelStatus(course, level)?.status === 'locked'
}

export function topicState(topic: GrammarTopic, course: GrammarCurriculum, nextId: string | null): NodeState {
  if (topic.completed) return 'done'
  if (course.levels) return isLevelLocked(course, topic.level) ? 'locked' : topic.id === nextId ? 'current' : 'available'
  if (topic.id === nextId) return 'current'
  // Old server: topics above the learner's level look locked but still open after a confirmation.
  return levelIndex(topic.level) <= levelIndex(course.level) ? 'available' : 'locked'
}

const ICONS: Record<NodeState, string> = { done: '👑', current: '⭐', available: '📘', locked: '🔒' }

export function GrammarPath({ course, nextId, onOpen, mascot }: {
  course: GrammarCurriculum
  nextId: string | null
  onOpen: (topic: GrammarTopic) => void
  mascot?: ReactNode
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  const current = useRef<HTMLDivElement>(null)
  const strict = Boolean(course.levels)

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const timer = setTimeout(() => current.current?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }), 250)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!openId) return
    const close = (event: PointerEvent) => {
      if (!(event.target as HTMLElement).closest('[data-gp-step]')) setOpenId(null)
    }
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpenId(null) }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', key) }
  }, [openId])

  return <div className="mx-auto max-w-xl space-y-10" aria-label="Grammatika yoʼli">
    {LEVELS.map((level, unitIndex) => {
      const topics = course.topics.filter(topic => topic.level === level).sort((a, b) => a.order - b.order)
      if (!topics.length) return null
      const done = topics.filter(topic => topic.completed).length
      const locked = strict && isLevelLocked(course, level)
      const jump = levelStatus(course, level)
      return <section key={level} className="gp-unit" data-level={level} data-locked={locked || undefined} aria-label={`${level} boʼlimi`}>
        <header className="gp-banner">
          <div className="min-w-0 flex-1">
            <small>{unitIndex + 1}-boʼlim · {level}{locked && ' · yopiq'}</small>
            <strong>{LEVEL_NAMES[level]}</strong>
            {locked
              ? <Link to={levelTestPath(level)} className="gp-jump"><span aria-hidden="true">🎯</span>Bu darajani tekshirib koʼrish</Link>
              : <div className="gp-banner-bar" aria-label={`${done} / ${topics.length} dars`}><i style={{ width: `${Math.round(done / topics.length * 100)}%` }} /></div>}
            {locked && jump && jump.best_test_percent > 0 && <span className="gp-jump-best">Eng yaxshi urinish: {jump.best_test_percent}%</span>}
          </div>
          {locked
            ? <span className="gp-banner-lock" aria-hidden="true">🔒</span>
            : <Link to="/grammar/handbook" className="gp-banner-link"><span aria-hidden="true">📖</span>Qoidalar</Link>}
        </header>
        <div className="gp-track">
          {topics.map((topic, index) => {
            const state = topicState(topic, course, nextId)
            const offset = WAVE[index % WAVE.length]!
            const isOpen = openId === topic.id
            const mastery = state === 'done' ? course.mastery?.[topic.id] : undefined
            return <div key={topic.id} className="gp-step" data-gp-step data-current={state === 'current' || undefined} ref={state === 'current' ? current : undefined}
              style={{ zIndex: isOpen ? 25 : undefined }}>
              <div style={{ transform: `translateX(${offset}px)` }} className="relative">
                {state === 'current' && !isOpen && <span className="gp-start" aria-hidden="true">Boshlash</span>}
                <button type="button" className="gp-node" data-state={state} aria-expanded={isOpen}
                  aria-label={`${topic.title}${state === 'done' ? ', oʼzlashtirilgan' : state === 'locked' ? (strict ? ', daraja yopiq' : ', yuqori daraja') : ''}${masteryLabel(mastery)}`}
                  data-cracked={mastery?.cracked || undefined}
                  onClick={() => setOpenId(isOpen ? null : topic.id)}>
                  <span aria-hidden="true">{ICONS[state]}</span>
                  {state === 'done' && !mastery?.cracked && <span className="gp-score">{topic.best_score}%</span>}
                  <TopicCrowns view={mastery} />
                </button>
                {state === 'current' && mascot && <span className="gp-mascot" style={{ [offset > 0 ? 'right' : 'left']: 'calc(100% + 28px)' }}>{mascot}</span>}
              </div>
              {isOpen && <TopicCard topic={topic} state={state} index={index} arrow={offset} hardLock={locked} mastery={mastery}
                onOpen={() => { setOpenId(null); onOpen(topic) }} />}
            </div>
          })}
          <div className="gp-step" aria-hidden="true"><span className="gp-chest" title="Boʼlim mukofoti">{done === topics.length ? '✅' : UNIT_REWARDS[unitIndex]}</span></div>
          {strict && <Checkpoint course={course} level={level} done={done} total={topics.length} locked={locked} />}
        </div>
      </section>
    })}
  </div>
}

/** End-of-level test: passing it opens the next level. */
function Checkpoint({ course, level, done, total, locked }: {
  course: GrammarCurriculum; level: Level; done: number; total: number; locked: boolean
}) {
  const navigate = useNavigate()
  const target = nextLevel(level)
  if (!target) return null
  const next = levelStatus(course, target)
  const passed = next ? next.status !== 'locked' : false
  const ready = !locked && !passed && done === total
  const state = locked ? 'locked' : passed ? 'passed' : ready ? 'ready' : 'open'
  const best = next?.best_test_percent ?? 0
  const caption = locked ? `${level} darajasi hali yopiq`
    : passed ? `Boss yengilgan · ${target} ochiq · qayta jang qilish mumkin`
    : ready ? `Barcha darslar tugadi! Bossni yengib, ${target} ni oching`
    : `${done}/${total} dars · Boss bilan hozir ham jang qilsa boʼladi`
  return <div className="gp-checkpoint" data-state={state}>
    {ready && <span className="gp-start gp-start-static" aria-hidden="true">Boss jangi</span>}
    <button type="button" className="gp-cp-node" disabled={locked} data-state={state}
      aria-label={`${level} Boss jangi${passed ? ', yengilgan' : ''}`} onClick={() => navigate(levelTestPath(target))}>
      {locked ? <span aria-hidden="true">🔒</span>
        : passed ? <span aria-hidden="true" className="gp-crown">👑</span>
        : <BossFace level={level} className="gp-boss-face" />}
    </button>
    <strong className="gp-cp-title">{level} Boss · {bossFor(level).name}</strong>
    <span className="gp-cp-caption">{caption}{best > 0 && !passed ? ` · eng yaxshi ${best}%` : ''}</span>
  </div>
}

function TopicCard({ topic, state, index, arrow, hardLock, mastery, onOpen }: {
  topic: GrammarTopic; state: NodeState; index: number; arrow: number; hardLock: boolean; onOpen: () => void
  mastery?: TopicMastery
}) {
  const [confirm, setConfirm] = useState(false)
  if (hardLock) return <div className="gp-pop" data-state="locked" role="dialog" aria-label={topic.title} style={{ ['--arrow' as string]: `${arrow}px` }}>
    <h3>{topic.title}</h3>
    <p>{topic.level} darajasi hali yopiq. Oldingi darajani tugatib testdan oʼting yoki shu darajani hoziroq tekshirib koʼring.</p>
    <div className="mt-3 space-y-2">
      <Link to={levelTestPath(topic.level)} className="gp-btn gp-btn-primary"><span aria-hidden="true">🎯</span>Bu darajani tekshirib koʼrish</Link>
      <Link to={`/grammar/handbook/${topic.id}`} className="gp-btn gp-btn-ghost">Qoidani oʼqish</Link>
    </div>
  </div>
  return <div className="gp-pop" data-state={state} role="dialog" aria-label={topic.title} style={{ ['--arrow' as string]: `${arrow}px` }}>
    <h3>{topic.title}</h3>
    <p>{state === 'done' ? `Oʼzlashtirilgan · eng yaxshi natija ${topic.best_score}%`
      : state === 'locked' ? 'Bu mavzu hozirgi darajangizdan yuqori. Xohlasangiz, baribir sinab koʼrishingiz mumkin.'
      : topic.best_score > 0 ? `${index + 1}-dars · oxirgi natija ${topic.best_score}%` : `${index + 1}-dars · misol, mashq, oʼz gapingiz va sinov`}</p>
    <TopicMasteryLine view={mastery} />
    <div className="mt-3 space-y-2">
      {state === 'locked' && !confirm
        ? <button type="button" className="gp-btn gp-btn-primary" onClick={() => setConfirm(true)}>Baribir ochish</button>
        : <button type="button" className="gp-btn gp-btn-primary" onClick={onOpen}>
          {state === 'done' ? 'Takrorlash' : state === 'locked' ? 'Ha, boshlash' : topic.best_score > 0 ? 'Davom etish' : 'Boshlash'}
        </button>}
      {state !== 'locked' && <Link to={`/grammar/story/${topic.id}`} className="gp-btn gp-btn-ghost"><span aria-hidden="true">📖</span>Selfi bilan hikoya</Link>}
      <Link to={`/grammar/handbook/${topic.id}`} className="gp-btn gp-btn-ghost">Qoidani oʼqish</Link>
    </div>
  </div>
}
