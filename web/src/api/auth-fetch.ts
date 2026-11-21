import { reportServerReachable } from '../native.ts'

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

export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set('X-SelfENG-Request', '1')
  // The native app bundles its assets, so API calls need the absolute backend origin.
  const url = typeof input === 'string' && input.startsWith('/') && API_BASE ? API_BASE + input : input
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new NetworkError(true)
  let response: Response
  try {
    response = await fetch(url, { ...init, headers, credentials: API_BASE ? 'include' : 'same-origin' })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    reportServerReachable(false)
    throw new NetworkError(offline)
  }
  // nginx answers 502-504 with HTML when the backend container is down.
  const gatewayDown = response.status >= 502 && response.status <= 504
    && !response.headers.get('content-type')?.includes('json')
  reportServerReachable(!gatewayDown)
  if (response.status === 401 && !String(input).startsWith('/api/auth/')) {
    window.dispatchEvent(new Event('selfeng-session-expired'))
  }
  return response
}
