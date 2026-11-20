const API_BASE = import.meta.env.VITE_API_BASE ?? ''

export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set('X-SelfENG-Request', '1')
  // In Capacitor native app, prepend absolute base URL for /api/* calls
  const url = typeof input === 'string' && input.startsWith('/') && API_BASE
    ? API_BASE + input
    : input
  const response = await fetch(url, { ...init, headers, credentials: API_BASE ? 'include' : 'same-origin' })
  const urlStr = String(input)
  if (response.status === 401 && !urlStr.startsWith('/api/auth/')) {
    window.dispatchEvent(new Event('selfeng-session-expired'))
  }
  return response
}
