import type { AnchorHTMLAttributes, MouseEvent } from 'react'
import * as native from '../native.ts'

type Opener = (url: string) => unknown

/** Opens outside the app: system browser/Telegram in the APK, a new tab on the web. */
export function ExternalLink({ href, onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  function open(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event)
    const opener = (native as unknown as { openExternal?: Opener }).openExternal
    if (!opener || event.defaultPrevented) return
    event.preventDefault()
    void opener(href)
  }
  return <a href={href} target="_blank" rel="noopener noreferrer" onClick={open} {...props} />
}
