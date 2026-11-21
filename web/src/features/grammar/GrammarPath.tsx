import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { GrammarCurriculum, GrammarTopic } from '../../api/client.ts'
import './path.css'

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const
const LEVEL_NAMES: Record<string, string> = { A1: 'Poydevor', A2: 'Kundalik muloqot', B1: 'Mustaqil fikr', B2: 'Murakkab tuzilmalar', C1: 'Erkin va aniq ifoda' }
const UNIT_REWARDS = ['🎁', '🏆', '💎', '🚀', '👑']
// Horizontal offsets of the winding path, in px from the centre.
const WAVE = [0, 52, 84, 52, 0, -52, -84, -52]

type NodeState = 'done' | 'current' | 'available' | 'locked'

export function topicState(topic: GrammarTopic, learnerLevel: string, nextId: string | null): NodeState {
  if (topic.completed) return 'done'
  if (topic.id === nextId) return 'current'
  // Only topics above the learner's level look locked; they still open after a confirmation.
  return LEVELS.indexOf(topic.level as typeof LEVELS[number]) <= LEVELS.indexOf(learnerLevel as typeof LEVELS[number]) ? 'available' : 'locked'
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
      return <section key={level} className="gp-unit" data-level={level} aria-label={`${level} boʼlimi`}>
        <header className="gp-banner">
          <div className="min-w-0 flex-1">
            <small>{unitIndex + 1}-boʼlim · {level}</small>
            <strong>{LEVEL_NAMES[level]}</strong>
            <div className="gp-banner-bar" aria-label={`${done} / ${topics.length} dars`}><i style={{ width: `${Math.round(done / topics.length * 100)}%` }} /></div>
          </div>
          <Link to="/grammar/handbook" className="gp-banner-link"><span aria-hidden="true">📖</span>Qoidalar</Link>
        </header>
        <div className="gp-track">
          {topics.map((topic, index) => {
            const state = topicState(topic, course.level, nextId)
            const offset = WAVE[index % WAVE.length]!
            const isOpen = openId === topic.id
            return <div key={topic.id} className="gp-step" data-gp-step data-current={state === 'current' || undefined} ref={state === 'current' ? current : undefined}
              style={{ zIndex: isOpen ? 25 : undefined }}>
              <div style={{ transform: `translateX(${offset}px)` }} className="relative">
                {state === 'current' && !isOpen && <span className="gp-start" aria-hidden="true">Boshlash</span>}
                <button type="button" className="gp-node" data-state={state} aria-expanded={isOpen}
                  aria-label={`${topic.title}${state === 'done' ? ', oʼzlashtirilgan' : state === 'locked' ? ', yuqori daraja' : ''}`}
                  onClick={() => setOpenId(isOpen ? null : topic.id)}>
                  <span aria-hidden="true">{ICONS[state]}</span>
                  {state === 'done' && <span className="gp-score">{topic.best_score}%</span>}
                </button>
                {state === 'current' && mascot && <span className="gp-mascot" style={{ [offset > 0 ? 'right' : 'left']: 'calc(100% + 28px)' }}>{mascot}</span>}
              </div>
              {isOpen && <TopicCard topic={topic} state={state} index={index} arrow={offset} onOpen={() => { setOpenId(null); onOpen(topic) }} />}
            </div>
          })}
          <div className="gp-step" aria-hidden="true"><span className="gp-chest" title="Boʼlim mukofoti">{done === topics.length ? '✅' : UNIT_REWARDS[unitIndex]}</span></div>
        </div>
      </section>
    })}
  </div>
}

function TopicCard({ topic, state, index, arrow, onOpen }: { topic: GrammarTopic; state: NodeState; index: number; arrow: number; onOpen: () => void }) {
  const [confirm, setConfirm] = useState(false)
  return <div className="gp-pop" data-state={state} role="dialog" aria-label={topic.title} style={{ ['--arrow' as string]: `${arrow}px` }}>
    <h3>{topic.title}</h3>
    <p>{state === 'done' ? `Oʼzlashtirilgan · eng yaxshi natija ${topic.best_score}%`
      : state === 'locked' ? 'Bu mavzu hozirgi darajangizdan yuqori. Xohlasangiz, baribir sinab koʼrishingiz mumkin.'
      : topic.best_score > 0 ? `${index + 1}-dars · oxirgi natija ${topic.best_score}%` : `${index + 1}-dars · misol, mashq, oʼz gapingiz va sinov`}</p>
    <div className="mt-3 space-y-2">
      {state === 'locked' && !confirm
        ? <button type="button" className="gp-btn gp-btn-primary" onClick={() => setConfirm(true)}>Baribir ochish</button>
        : <button type="button" className="gp-btn gp-btn-primary" onClick={onOpen}>
          {state === 'done' ? 'Takrorlash' : state === 'locked' ? 'Ha, boshlash' : topic.best_score > 0 ? 'Davom etish' : 'Boshlash'}
        </button>}
      <Link to={`/grammar/handbook/${topic.id}`} className="gp-btn gp-btn-ghost">Qoidani oʼqish</Link>
    </div>
  </div>
}
