import { useEffect, useState } from 'react'
import { isOnline, onConnectivity } from '../native.ts'

export function useOnline() {
  const [online, setOnline] = useState(isOnline)
  useEffect(() => onConnectivity(setOnline), [])
  return online
}

export function ConnectivityBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[60] flex items-center justify-center gap-2 bg-amber-400 px-4 pb-2 text-xs font-semibold text-amber-950 shadow-md"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.5rem)' }}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
        <path d="M2 2l20 20M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.8M19 12.9a10 10 0 0 0-2.3-1.6M1.4 9a15 15 0 0 1 4.3-2.8M22.6 9A15 15 0 0 0 10.7 5M12 20h.01" />
      </svg>
      Internetga ulanmagansiz — saqlangan boʼlimlar ochiladi, AI va server xizmatlari ishlamaydi
    </div>
  )
}
