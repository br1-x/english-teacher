import { reportServerReachable } from '../native.ts'
import { cachedResponse, clearOfflineData, isCacheable, isQueueable, queueOffline, storeResponse } from '../lib/offline.ts'

const API_BASE = import.meta.env.VITE_API_BASE ?? ''

export const OFFLINE_MESSAGE = 'Internetga ulanmagansiz. Ulanishni tekshirib, qayta urinib koʼring.'
export const SERVER_DOWN_MESSAGE = 'Serverga ulanib boʼlmadi. Birozdan soʼng qayta urinib koʼring.'

export class NetworkError extends Error {
  readonly offline: boolean
  constructor(offline: boolean) {
    super(offline ? OFFLINE_MESSAGE : SERVER_DOWN_MESSAGE)
    this.name = 'NetworkError'
    this.offline = offline
  }
}

/** Resolves a server path for elements that load URLs themselves (audio, img). */
export function apiUrl(path: string): string {
  return path.startsWith('/') && !path.startsWith('//') && API_BASE ? API_BASE + path : path
}

/** A cached GET body served while the network is down (lib/offline.ts). */
function offlineResponse(body: string) {
  return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json', 'X-SelfENG-Offline': '1' } })
}

export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  // Replays from the offline outbox must fail normally instead of queueing themselves again.
  const replay = headers.get('X-SelfENG-Replay') === '1'
  headers.delete('X-SelfENG-Replay')
  headers.set('X-SelfENG-Request', '1')
  // The native app bundles its assets, so API calls need the absolute backend origin.
  const url = typeof input === 'string' && input.startsWith('/') && API_BASE ? API_BASE + input : input
  const method = (init.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
  const path = typeof input === 'string' ? input : ''
  const cacheable = method === 'GET' && isCacheable(path)
  // Reads are safe to repeat; mobile networks drop single requests (handover, app resume, DNS),
  // so a GET only counts as offline after two quick retries. Writes are never repeated.
  const delays = method === 'GET' || method === 'HEAD' ? [600, 1800] : []
  let response: Response | undefined
  for (let attempt = 0; ; attempt++) {
    try {
      response = await fetch(url, { ...init, headers, credentials: API_BASE ? 'include' : 'same-origin' })
      break
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err
      if (init.signal?.aborted) throw err
      const delay = delays[attempt]
      if (delay !== undefined) { await new Promise(resolve => setTimeout(resolve, delay)); continue }
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false
      reportServerReachable(false)
      const cached = cacheable ? cachedResponse(path) : null
      if (cached !== null) return offlineResponse(cached)
      if (!replay && isQueueable(method, path) && typeof init.body === 'string') return queueOffline(path, init.body)
      throw new NetworkError(offline)
    }
  }
  // nginx answers 502-504 with HTML when the backend container is down.
  const gatewayDown = response.status >= 502 && response.status <= 504
    && !response.headers.get('content-type')?.includes('json')
  reportServerReachable(!gatewayDown)
  if (gatewayDown && cacheable) {
    const cached = cachedResponse(path)
    if (cached !== null) return offlineResponse(cached)
  }
  if (cacheable && response.ok) storeResponse(path, await response.clone().text())
  if (path === '/api/auth/logout' && response.ok) clearOfflineData()
  if (response.status === 401 && !String(input).startsWith('/api/auth/')) {
    window.dispatchEvent(new Event('selfeng-session-expired'))
  }
  return response
}
