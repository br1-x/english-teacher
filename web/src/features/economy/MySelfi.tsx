import type { ComponentProps } from 'react'
import { Mascot, MascotBubble } from '../../components/mascot/Mascot.tsx'
import { useOutfit } from './store.ts'

/** The learner's own Selfi, wearing the outfit they equipped in the shop. */
export function MySelfi(props: Omit<ComponentProps<typeof Mascot>, 'outfit'>) {
  return <Mascot {...props} outfit={useOutfit()} />
}

export function MySelfiBubble(props: Omit<ComponentProps<typeof MascotBubble>, 'outfit'>) {
  return <MascotBubble {...props} outfit={useOutfit()} />
}
