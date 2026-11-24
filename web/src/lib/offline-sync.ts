/** Replays the offline outbox (lib/offline.ts) in order once the server answers again. */
import { authFetch, NetworkError } from '../api/auth-fetch.ts'
import { pendingWrites, removeWrite } from './offline.ts'

let flushing: Promise<number> | null = null

/** Server answers that will not change on a retry; anything else (401, 408, 429, 5xx) keeps the write queued. */
const final = (status: number) => (status >= 200 && status < 300) || (status >= 400 && status < 500 && ![401, 408, 429].includes(status))

/** Sends queued writes oldest first; stops at the first one that cannot be delivered. Returns how many were sent. */
export function flushOutbox(): Promise<number> {
  flushing ??= (async () => {
    let sent = 0
    try {
      for (const write of pendingWrites()) {
        const response = await authFetch(write.path, {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-SelfENG-Replay': '1' },
          body: write.body,
        })
        if (!final(response.status)) break
        removeWrite(write.id)
        if (response.ok) sent++
      }
    } catch (caught) {
      if (!(caught instanceof NetworkError)) throw caught
    } finally {
      flushing = null
    }
    return sent
  })()
  return flushing
}
