/** Cookie sessions work for JSON, streaming, audio and ordinary media requests. */
export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set('X-SelfENG-Request', '1')
  const response = await fetch(input, { ...init, headers, credentials: 'same-origin' })
  const url = String(input)
  if (response.status === 401 && !url.startsWith('/api/auth/')) {
    window.dispatchEvent(new Event('selfeng-session-expired'))
  }
  return response
}
