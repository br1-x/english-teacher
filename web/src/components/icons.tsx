/**
 * Icons — hand-written inline SVG, no icon package.
 *
 * Two families share the same 24x24 box and props:
 *   - Glyphs (check, arrows, play, menu …) use `currentColor` with a bold 2.4 stroke,
 *     so they follow the surrounding text colour inside buttons and links.
 *   - Toy icons (subjects, streak, goals …) are colourful filled illustrations with a
 *     soft highlight, Duolingo-style. They keep their own palette wherever they are used.
 */

import type { ReactNode, SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

const C = {
  green: '#58cc02', greenDark: '#46a302', greenLight: '#89e219',
  blue: '#1cb0f6', blueDark: '#1899d6', blueLight: '#84d8ff',
  purple: '#ce82ff', purpleDark: '#a568cc',
  red: '#ff4b4b', redDark: '#ea2b2b',
  gold: '#ffc800', goldDark: '#e5a400',
  orange: '#ff9600', orangeDark: '#e08500',
  white: '#ffffff', ink: '#3c3c3c', grey: '#afafaf', greyLight: '#e5e5e5',
}

/** Glyph wrapper: stroke icons that take the text colour. */
function Icon({ children, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {children}
    </svg>
  )
}

/** Toy wrapper: filled, colourful, no stroke. */
function Toy({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props} fill="none" stroke="none">
      {children}
    </svg>
  )
}

const Shine = ({ d }: { d: string }) => <path d={d} fill={C.white} opacity={0.45} />

/* =============================================================================
 *  Subjects
 * ========================================================================== */

/** Tutor — graduation cap. */
export function IconTutor(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="M6 11.5v4.3c0 1.8 2.7 3.2 6 3.2s6-1.4 6-3.2v-4.3l-6 3-6-3Z" fill={C.purpleDark} />
      <path d="M12 3.5 1.5 8.8 12 14.1l10.5-5.3L12 3.5Z" fill={C.purple} />
      <Shine d="M12 5.2 5.4 8.6l1.4.7L12 6.6Z" />
      <path d="M21 9.3v5.2" stroke={C.gold} strokeWidth={1.8} strokeLinecap="round" />
      <circle cx="21" cy="15.4" r="1.5" fill={C.gold} />
    </Toy>
  )
}

/** Listening — headphones. */
export function IconListening(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="M3.5 14v-2a8.5 8.5 0 0 1 17 0v2" stroke={C.blueDark} strokeWidth={2.6} strokeLinecap="round" />
      <rect x="2.5" y="12.5" width="6" height="8.5" rx="2.6" fill={C.blue} />
      <rect x="15.5" y="12.5" width="6" height="8.5" rx="2.6" fill={C.blue} />
      <Shine d="M4.2 14.2a1 1 0 0 1 2 0v3.2a1 1 0 0 1-2 0Z" />
      <Shine d="M17.2 14.2a1 1 0 0 1 2 0v3.2a1 1 0 0 1-2 0Z" />
    </Toy>
  )
}

/** Reading — open book. */
export function IconReading(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="M12 6.5C9.6 4.8 6.3 4.2 2.5 4.6v14c3.8-.4 7.1.2 9.5 1.9Z" fill={C.red} />
      <path d="M12 6.5c2.4-1.7 5.7-2.3 9.5-1.9v14c-3.8-.4-7.1.2-9.5 1.9Z" fill={C.redDark} />
      <path d="M5 8.2c1.8-.1 3.4.2 4.7.9M5 11.4c1.8-.1 3.4.2 4.7.9M14.3 9.1c1.3-.7 2.9-1 4.7-.9" stroke={C.white} strokeWidth={1.3} strokeLinecap="round" opacity={0.75} />
    </Toy>
  )
}

/** Grammar — letter block. */
export function IconGrammar(props: IconProps) {
  return (
    <Toy {...props}>
      <rect x="3" y="4" width="18" height="17" rx="4.5" fill={C.greenDark} />
      <rect x="3" y="3" width="18" height="15.5" rx="4.5" fill={C.green} />
      <path d="M8.4 15 12 6.3 15.6 15M9.7 12h4.6" stroke={C.white} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" />
    </Toy>
  )
}

/** Vocabulary — stacked word cards. */
export function IconVocabulary(props: IconProps) {
  return (
    <Toy {...props}>
      <rect x="6.5" y="2.5" width="14" height="15" rx="3.2" fill={C.goldDark} transform="rotate(8 13.5 10)" />
      <rect x="3.5" y="5.5" width="14" height="15.5" rx="3.2" fill={C.gold} />
      <path d="M7 10.5h7M7 14h4.5" stroke={C.white} strokeWidth={2} strokeLinecap="round" />
      <Shine d="M5.3 7.4a1 1 0 0 1 1-1h2.2a.7.7 0 0 1 0 1.4H6.7a1 1 0 0 1-1.4-.4Z" />
    </Toy>
  )
}

/** Writing — pencil. */
export function IconWriting(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="m15.2 3.8 5 5L9 20H4v-5Z" fill={C.orange} />
      <path d="m17.7 6.3 2.5 2.5L9 20H6.5Z" fill={C.orangeDark} />
      <path d="m15.2 3.8 1.6-1.6a1.8 1.8 0 0 1 2.5 0l2.5 2.5a1.8 1.8 0 0 1 0 2.5l-1.6 1.6Z" fill={C.red} />
      <path d="M4 15v5h5Z" fill="#ffd8a8" />
      <path d="M4 18.3V20h1.7Z" fill={C.ink} />
    </Toy>
  )
}

/* =============================================================================
 *  Progress and motivation
 * ========================================================================== */

/** Streak — flame. */
export function IconFlame(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="M12 1.8c3.4 3.4 7 6.6 7 11.6a7 7 0 0 1-14 0c0-2.5 1.1-4.4 2.5-6 .3 1.8 1.2 3 2.4 3.3C10 7.4 10.6 4.4 12 1.8Z" fill={C.orange} />
      <path d="M12 22a4 4 0 0 0 4-4c0-2-1.4-3.3-2.5-4.6-.6 1.2-1.5 1.8-2.3 1.8-1 0-1.9-.9-1.9-2.2C8 14.3 8 15.8 8 18a4 4 0 0 0 4 4Z" fill={C.gold} />
      <Shine d="M8.6 10.6c.5-.9 1.1-1.6 1.6-2.1-.2.9-.2 1.8 0 2.6-.6.1-1.1 0-1.6-.5Z" />
    </Toy>
  )
}

/** Goal — target. */
export function IconTarget(props: IconProps) {
  return (
    <Toy {...props}>
      <circle cx="12" cy="12" r="10" fill={C.red} />
      <circle cx="12" cy="12" r="7" fill={C.white} />
      <circle cx="12" cy="12" r="4.3" fill={C.red} />
      <circle cx="12" cy="12" r="1.8" fill={C.white} />
    </Toy>
  )
}

/** Daily time. */
export function IconClock(props: IconProps) {
  return (
    <Toy {...props}>
      <circle cx="12" cy="12.8" r="9.5" fill={C.blueDark} />
      <circle cx="12" cy="12" r="9.5" fill={C.blue} />
      <circle cx="12" cy="12" r="6.8" fill={C.white} />
      <path d="M12 8v4.2l2.8 1.8" stroke={C.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Toy>
  )
}

/** Statistics — bar chart. */
export function IconChart(props: IconProps) {
  return (
    <Toy {...props}>
      <rect x="3" y="12" width="5" height="9" rx="1.8" fill={C.blue} />
      <rect x="9.5" y="7" width="5" height="14" rx="1.8" fill={C.green} />
      <rect x="16" y="3" width="5" height="18" rx="1.8" fill={C.purple} />
      <Shine d="M10.6 8.4h1v4h-1Z" />
    </Toy>
  )
}

/** Growth — rising arrow. */
export function IconTrendUp(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="m3 17 6-6 4 4 7.5-7.5" stroke={C.greenDark} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
      <path d="m3 16 6-6 4 4 7.5-7.5" stroke={C.green} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.5 5.5h6.5V12Z" fill={C.green} stroke={C.green} strokeWidth={1.4} strokeLinejoin="round" />
    </Toy>
  )
}

/** Sparkle — AI / new. */
export function IconSparkle(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="M10 2.5c.7 4 2.5 5.8 6.5 6.5-4 .7-5.8 2.5-6.5 6.5-.7-4-2.5-5.8-6.5-6.5 4-.7 5.8-2.5 6.5-6.5Z" fill={C.gold} />
      <path d="M18 13c.4 2.3 1.4 3.3 3.5 3.6-2.1.4-3.1 1.4-3.5 3.6-.4-2.2-1.4-3.2-3.5-3.6 2.1-.3 3.1-1.3 3.5-3.6Z" fill={C.orange} />
      <circle cx="4.5" cy="18.5" r="1.6" fill={C.purple} />
    </Toy>
  )
}

/** Idea / tip. */
export function IconLightbulb(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="M12 2a7 7 0 0 0-4.2 12.6c.8.6 1.2 1.4 1.2 2.4h6c0-1 .4-1.8 1.2-2.4A7 7 0 0 0 12 2Z" fill={C.gold} />
      <rect x="9" y="17" width="6" height="2.4" rx="1" fill={C.grey} />
      <rect x="10" y="19.6" width="4" height="2.2" rx="1" fill={C.ink} opacity={0.6} />
      <Shine d="M8.4 6.6a4 4 0 0 1 2.6-2.2c.5-.1.7.6.2.8a3 3 0 0 0-1.9 1.8c-.2.5-1 .2-.9-.4Z" />
    </Toy>
  )
}

/** Book / rules. */
export function IconBook(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="M5 3.5A1.5 1.5 0 0 1 6.5 2H19v17H6.5A1.5 1.5 0 0 0 5 20.5Z" fill={C.blue} />
      <path d="M5 20.5A1.5 1.5 0 0 1 6.5 19H19v3H6.5A1.5 1.5 0 0 1 5 20.5Z" fill={C.greyLight} />
      <rect x="9" y="5.5" width="7" height="3" rx="1.2" fill={C.white} opacity={0.85} />
      <path d="M5 3.5V20.5" stroke={C.blueDark} strokeWidth={2} />
    </Toy>
  )
}

/** Locked. */
export function IconLock(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5" stroke={C.grey} strokeWidth={2.6} strokeLinecap="round" />
      <rect x="4.5" y="10" width="15" height="11.5" rx="3.2" fill={C.goldDark} />
      <rect x="4.5" y="9.5" width="15" height="10.5" rx="3.2" fill={C.gold} />
      <path d="M12 13.3v3" stroke={C.ink} strokeWidth={2.2} strokeLinecap="round" opacity={0.7} />
    </Toy>
  )
}

/** Duel — crossed swords. */
export function IconSwords(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="M3.5 3.5 15 15" stroke={C.greyLight} strokeWidth={3} strokeLinecap="round" />
      <path d="M20.5 3.5 9 15" stroke={C.grey} strokeWidth={3} strokeLinecap="round" />
      <path d="M12.5 17.5 17.5 12.5M6.5 12.5l5 5" stroke={C.goldDark} strokeWidth={2.6} strokeLinecap="round" />
      <path d="m16.3 16.3 4 4M7.7 16.3l-4 4" stroke={C.red} strokeWidth={3} strokeLinecap="round" />
      <path d="M4.6 4.6 9 9" stroke={C.white} strokeWidth={1} strokeLinecap="round" opacity={0.8} />
    </Toy>
  )
}

/** Test — clipboard with a tick. */
export function IconQuiz(props: IconProps) {
  return (
    <Toy {...props}>
      <rect x="4" y="4" width="16" height="18" rx="3.2" fill={C.purpleDark} />
      <rect x="4" y="3.5" width="16" height="17" rx="3.2" fill={C.purple} />
      <rect x="6.6" y="6.6" width="10.8" height="11.4" rx="1.6" fill={C.white} />
      <rect x="8.5" y="1.8" width="7" height="3.8" rx="1.5" fill={C.grey} />
      <path d="m8.8 12.4 2.1 2.1 4.3-4.4" stroke={C.green} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" />
    </Toy>
  )
}

/** Mistakes notebook — notebook with a cross. */
export function IconNotebook(props: IconProps) {
  return (
    <Toy {...props}>
      <rect x="5" y="3" width="15" height="19" rx="3" fill={C.redDark} />
      <rect x="5" y="2.5" width="15" height="18" rx="3" fill={C.red} />
      <path d="M8 2.5v18" stroke={C.redDark} strokeWidth={1.6} />
      <path d="M3.5 6.5h3M3.5 11.5h3M3.5 16.5h3" stroke={C.greyLight} strokeWidth={1.8} strokeLinecap="round" />
      <path d="m11.5 8.5 5 5M16.5 8.5l-5 5" stroke={C.white} strokeWidth={2.4} strokeLinecap="round" />
    </Toy>
  )
}

/** Profile — person. */
export function IconPerson(props: IconProps) {
  return (
    <Toy {...props}>
      <circle cx="12" cy="8" r="4.5" fill={C.blue} />
      <path d="M3.5 21c.6-4.4 4-7 8.5-7s7.9 2.6 8.5 7Z" fill={C.blueDark} />
      <Shine d="M10 5.6a2.5 2.5 0 0 1 1.8-.9c.5 0 .5.7 0 .8a1.8 1.8 0 0 0-1.2.6c-.4.4-.9-.1-.6-.5Z" />
    </Toy>
  )
}

/** Goal — flag. */
export function IconGoal(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="M5 21.5V3" stroke={C.grey} strokeWidth={2.6} strokeLinecap="round" />
      <path d="M6 3.5h12.5l-2.8 4.2 2.8 4.3H6Z" fill={C.red} />
      <path d="M6 3.5h12.5l-1.4 2.1H6Z" fill={C.white} opacity={0.3} />
    </Toy>
  )
}

/** History / recent. */
export function IconHistory(props: IconProps) {
  return (
    <Toy {...props}>
      <circle cx="12.5" cy="12" r="9" fill={C.purple} />
      <circle cx="12.5" cy="12" r="6.2" fill={C.white} />
      <path d="M12.5 8.5V12l2.4 1.6" stroke={C.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M1.8 9.8 4.6 13l3-2.9" fill={C.purpleDark} stroke={C.purpleDark} strokeWidth={1.4} strokeLinejoin="round" />
    </Toy>
  )
}

/** Speaker — pronunciation. */
export function IconSpeaker(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="M3 9.2A1.2 1.2 0 0 1 4.2 8H7l5-4.3c.6-.5 1.5-.1 1.5.7v15.2c0 .8-.9 1.2-1.5.7L7 16H4.2A1.2 1.2 0 0 1 3 14.8Z" fill={C.blue} />
      <path d="M16.5 8.6a4.6 4.6 0 0 1 0 6.8M19.3 5.8a8.5 8.5 0 0 1 0 12.4" stroke={C.blueDark} strokeWidth={2.2} strokeLinecap="round" />
    </Toy>
  )
}

/** Light theme. */
export function IconSun(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="M12 1.8v2.4M12 19.8v2.4M4.2 4.2l1.7 1.7M18.1 18.1l1.7 1.7M1.8 12h2.4M19.8 12h2.4M4.2 19.8l1.7-1.7M18.1 5.9l1.7-1.7" stroke={C.orange} strokeWidth={2.2} strokeLinecap="round" />
      <circle cx="12" cy="12" r="5.6" fill={C.gold} />
      <Shine d="M9.6 10.2a2.8 2.8 0 0 1 2-1.6c.5 0 .6.6.1.8a2 2 0 0 0-1.3 1.1c-.2.4-.9.2-.8-.3Z" />
    </Toy>
  )
}

/** Dark theme. */
export function IconMoon(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="M20.5 14.6A8.8 8.8 0 1 1 9.4 3.5a7 7 0 0 0 11.1 11.1Z" fill={C.purple} />
      <circle cx="17.5" cy="5" r="1.3" fill={C.gold} />
      <circle cx="21" cy="9" r="0.9" fill={C.gold} />
    </Toy>
  )
}

/** Edit — pencil on paper. */
export function IconEdit(props: IconProps) {
  return (
    <Toy {...props}>
      <rect x="2.5" y="4" width="14" height="17" rx="3" fill={C.greyLight} />
      <path d="M5.5 9h6M5.5 12.5h4" stroke={C.grey} strokeWidth={1.8} strokeLinecap="round" />
      <path d="m18.6 3.6 1.8 1.8a1.6 1.6 0 0 1 0 2.3L12 16.1l-4 1 1-4 8.4-8.5a1.6 1.6 0 0 1 2.2 0Z" fill={C.orange} />
    </Toy>
  )
}

/** Delete. */
export function IconTrash(props: IconProps) {
  return (
    <Toy {...props}>
      <path d="M5 7h14l-1.2 12.6A2 2 0 0 1 15.8 21.5H8.2a2 2 0 0 1-2-1.9Z" fill={C.red} />
      <rect x="3" y="4.5" width="18" height="3.2" rx="1.4" fill={C.redDark} />
      <path d="M9.5 4.5V3.2c0-.5.4-.9.9-.9h3.2c.5 0 .9.4.9.9v1.3" stroke={C.redDark} strokeWidth={1.8} />
      <path d="M10 11v6M14 11v6" stroke={C.white} strokeWidth={1.8} strokeLinecap="round" opacity={0.8} />
    </Toy>
  )
}

/* =============================================================================
 *  Glyphs (currentColor)
 * ========================================================================== */

export function IconCheck(props: IconProps) {
  return <Icon strokeWidth={3} {...props}><path d="m4.5 12.5 5 5 10-11" /></Icon>
}

export function IconClose(props: IconProps) {
  return <Icon strokeWidth={2.8} {...props}><path d="M6 6l12 12M18 6 6 18" /></Icon>
}

export function IconWarning(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9.5v4" /><path d="M12 17h.01" strokeWidth={3} />
    </Icon>
  )
}

export function IconAlertCircle(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5" /><path d="M12 16.3h.01" strokeWidth={3} />
    </Icon>
  )
}

/** Loading arc (used with `animate-spin`). */
export function IconSpinner(props: IconProps) {
  return <Icon strokeWidth={3} {...props}><path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5" /></Icon>
}

export function IconArrowRight(props: IconProps) {
  return <Icon {...props}><path d="M5 12h14M13 6l6 6-6 6" /></Icon>
}

export function IconArrowLeft(props: IconProps) {
  return <Icon {...props}><path d="M19 12H5M11 6l-6 6 6 6" /></Icon>
}

export function IconRefresh(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M20 11a8 8 0 0 0-14.6-4.5L4 8.5" /><path d="M4 4v4.5h4.5" />
      <path d="M4 13a8 8 0 0 0 14.6 4.5L20 15.5" /><path d="M20 20v-4.5h-4.5" />
    </Icon>
  )
}

export function IconMenu(props: IconProps) {
  return <Icon {...props}><path d="M4 7h16M4 12h16M4 17h16" /></Icon>
}

export function IconPlay(props: IconProps) {
  return <Icon fill="currentColor" strokeWidth={2} {...props}><path d="M7.5 4.8c0-1 1-1.6 1.9-1.1l10.3 6.3c.8.5.8 1.6 0 2.1L9.4 18.4c-.9.5-1.9-.1-1.9-1.1Z" /></Icon>
}

export function IconPause(props: IconProps) {
  return <Icon fill="currentColor" strokeWidth={2} {...props}><rect x="6" y="4.5" width="4" height="15" rx="1.3" /><rect x="14" y="4.5" width="4" height="15" rx="1.3" /></Icon>
}

export function IconStop(props: IconProps) {
  return <Icon fill="currentColor" strokeWidth={2} {...props}><rect x="5.5" y="5.5" width="13" height="13" rx="2.5" /></Icon>
}

export function IconPlus(props: IconProps) {
  return <Icon strokeWidth={3} {...props}><path d="M12 5v14M5 12h14" /></Icon>
}

export function IconEye(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </Icon>
  )
}

export function IconLogOut(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9.5 20.5H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h3.5" />
      <path d="M16 16.5 20.5 12 16 7.5M20.5 12H9.5" />
    </Icon>
  )
}

/** Speaking — microphone. */
export function IconMic(props: IconProps) {
  return (
    <Toy {...props}>
      <rect x="8" y="3.2" width="8" height="12.5" rx="4" fill={C.redDark} />
      <rect x="8" y="2.4" width="8" height="12.5" rx="4" fill={C.red} />
      <path d="M10 5.5a2 2 0 0 1 2-1.6" stroke={C.white} strokeOpacity=".6" strokeWidth={1.4} strokeLinecap="round" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" stroke={C.grey} strokeWidth={2} strokeLinecap="round" />
      <path d="M12 18v3M8.5 21.2h7" stroke={C.grey} strokeWidth={2} strokeLinecap="round" />
    </Toy>
  )
}

/** Picture ↔ word game — framed picture. */
export function IconPicture(props: IconProps) {
  return (
    <Toy {...props}>
      <rect x="2.5" y="4.4" width="19" height="16" rx="3.5" fill={C.blueDark} />
      <rect x="2.5" y="3.6" width="19" height="16" rx="3.5" fill={C.blue} />
      <rect x="4.6" y="5.7" width="14.8" height="11.8" rx="2" fill={C.blueLight} />
      <circle cx="15.6" cy="9" r="1.9" fill={C.gold} />
      <path d="M4.6 15.5 9 11l3.4 3.4 2.2-2 4.8 4.4v.7a2 2 0 0 1-2 2H6.6a2 2 0 0 1-2-2z" fill={C.green} />
    </Toy>
  )
}
