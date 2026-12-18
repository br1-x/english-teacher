import type { ReactNode } from 'react'
import './visuals.css'

const ICON = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

/** 1. “That works for me”: a proposal slides into a time slot and gets a check. */
function ScheduleVisual() {
  return <div className="lv-slots">
    <div className="lv-slot"><b>5 PM</b></div>
    <div className="lv-slot is-target">
      <b>6 PM</b>
      <span className="lv-chip" lang="en">That works for me</span>
      <span className="lv-check"><svg {...ICON}><path d="M5 12.5l4.2 4.2L19 7" /></svg></span>
    </div>
    <div className="lv-slot"><b>7 PM</b></div>
  </div>
}

/** 2. Hotel check-in: a booking becomes reception, then a room key. */
function ReceptionVisual() {
  return <div className="lv-flow">
    <span className="lv-runner" />
    <div className="lv-node">
      <span className="lv-node-icon is-lit"><svg {...ICON}><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h5" /></svg></span>
      <strong lang="en">Reservation</strong><small lang="en">Under Ali Karimov</small>
    </div>
    <div className="lv-node">
      <span className="lv-node-icon is-lit lv-lit-2"><svg {...ICON}><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15L6 16z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg></span>
      <strong lang="en">Check-in</strong><small lang="en">Reception</small>
    </div>
    <div className="lv-node">
      <span className="lv-node-icon is-lit lv-lit-3"><svg {...ICON}><path d="M6 21V4h12v17" /><path d="M3 21h18" /><circle cx="15" cy="12" r="1" /></svg></span>
      <strong lang="en">Room 204</strong><small lang="en">Key card</small>
    </div>
  </div>
}

/** 3. Stronger answer: “like” is swapped for “enjoy”, then a reason and an example are added. */
function SentenceVisual() {
  return <div className="lv-blocks">
    <div className="lv-block lv-block-a">
      <span>FIKR</span>
      <p lang="en">I <span className="lv-swap"><span className="lv-weak">like</span><span className="lv-strong">enjoy</span></span> reading.</p>
    </div>
    <div className="lv-block lv-block-b">
      <span>SABAB</span>
      <p lang="en">because it helps me unwind.</p>
    </div>
    <div className="lv-block lv-block-c">
      <span>MISOL</span>
      <p lang="en">For example, I read a novel before bed.</p>
    </div>
  </div>
}

/** 4. Broker update: a fixed appointment, an old ETA and the next update time on one timeline. */
function UpdateVisual() {
  return <div className="lv-timeline">
    <span className="lv-now" />
    <div className="lv-tick" style={{ left: '16%' }}><i /><b lang="en">2:00 pm</b><small lang="en">Appointment</small></div>
    <div className="lv-tick is-old" style={{ left: '50%' }}><i /><b lang="en">2:40 pm</b><small lang="en">Old ETA</small></div>
    <div className="lv-tick is-next" style={{ left: '84%' }}><i /><b lang="en">3:15 pm</b><small lang="en">Next update</small></div>
  </div>
}

const VISUALS = new Map<string, { caption: string; art: ReactNode }>([
  ['tabiiy-inglizcha', {
    caption: 'Taklif qilingan vaqt bo‘sh slotga kiradi va “That works for me” rozilik sifatida tasdiqlanadi.',
    art: <ScheduleVisual />,
  }],
  ['mehmonxonada', {
    caption: 'Bron, resepsiyadagi ro‘yxatdan o‘tish va xona kaliti ketma-ket ko‘rsatiladi.',
    art: <ReceptionVisual />,
  }],
  ['kuchliroq-javob', {
    caption: 'Oddiy gapda “like” o‘rniga “enjoy” qo‘yiladi, keyin sabab va misol qo‘shiladi.',
    art: <SentenceVisual />,
  }],
  ['ish-uchun-ingliz-tili', {
    caption: 'Vaqt chizig‘ida eski ETA bekor, yangi appointment tasdiqlanmagan, keyingi xabar vaqti aniq ko‘rsatilgan.',
    art: <UpdateVisual />,
  }],
])

/** Animated explanation of one lesson idea. Unknown lesson ids render nothing. */
export function LessonVisual({ lessonId }: { lessonId: string }) {
  const visual = VISUALS.get(lessonId)
  if (!visual) return null
  return <figure className="lv-figure">
    <div className="lv-stage" aria-hidden="true">{visual.art}</div>
    <figcaption className="lv-sr">{visual.caption}</figcaption>
  </figure>
}
