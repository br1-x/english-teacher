import { useCallback, useEffect, useState } from 'react'

import { api, type HealthResponse } from './api/client.ts'

/* =============================================================================
 *  Phase 0 — "Simlar ulanganmi?" ekrani
 *
 *  Bu vaqtinchalik qobiq. Uning yagona vazifasi — quyidagilar ishlashini
 *  KO'Z BILAN ko'rsatish:
 *
 *    1. Vite SPA yig'ilyapti va FastAPI uni /app ostida tarqatyapti
 *    2. /api proksisi (dev) yoki bir xil origin (prod) ishlayapti
 *    3. Ollama, Whisper va baza holati ko'rinyapti
 *
 *  Phase 4'da bu fayl to'liq almashtiriladi (marshrutlash + modullar).
 * ========================================================================== */

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; data: HealthResponse }

/** Holat nuqtasi: yashil = ishlayapti, sariq = qisman, qizil = yo'q. */
function StatusDot({ state }: { state: 'ok' | 'warn' | 'off' }) {
  const color =
    state === 'ok'
      ? 'bg-emerald-400'
      : state === 'warn'
        ? 'bg-amber-400'
        : 'bg-rose-500'

  return (
    <span
      className={`inline-block size-2.5 shrink-0 rounded-full ${color}`}
      aria-hidden="true"
    />
  )
}

function Row({
  label,
  value,
  state,
}: {
  label: string
  value: string
  state: 'ok' | 'warn' | 'off'
}) {
  return (
    <div className="flex items-center gap-3 border-b border-white/5 py-2.5 last:border-0">
      <StatusDot state={state} />
      <span className="w-28 shrink-0 text-sm text-slate-400">{label}</span>
      <span className="truncate font-mono text-sm text-slate-100">{value}</span>
    </div>
  )
}

export default function App() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' })

  const load = useCallback(async () => {
    setState({ kind: 'loading' })
    try {
      setState({ kind: 'ready', data: await api.health() })
    } catch (error) {
      setState({
        kind: 'error',
        message: error instanceof Error ? error.message : String(error),
      })
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 p-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          🎓 Easy Vocabulary
        </h1>
        <span className="font-mono text-xs text-slate-500">
          Phase 0 — React qobig'i
        </span>
      </header>

      <section className="rounded-xl border border-white/10 bg-surface-800 p-5 shadow-xl">
        {state.kind === 'loading' && (
          <p className="py-6 text-center text-sm text-slate-400">
            Tekshirilmoqda…
          </p>
        )}

        {state.kind === 'error' && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <StatusDot state="off" />
              <span className="text-sm font-medium text-rose-300">
                Backend javob bermadi
              </span>
            </div>
            <p className="rounded-lg bg-black/30 p-3 font-mono text-xs break-all text-slate-300">
              {state.message}
            </p>
            <p className="text-xs text-slate-500">
              Backend ishlayaptimi?{' '}
              <code className="text-slate-300">docker compose ps</code>
            </p>
            <button
              type="button"
              onClick={() => void load()}
              className="rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white transition hover:brightness-110"
            >
              Qayta urinish
            </button>
          </div>
        )}

        {state.kind === 'ready' && (
          <>
            <div className="mb-4 flex items-center gap-3">
              <StatusDot state={state.data.status === 'ok' ? 'ok' : 'warn'} />
              <span className="font-medium">
                {state.data.student_name}
                {state.data.status === 'degraded' && (
                  <span className="ml-2 text-sm font-normal text-amber-300">
                    (qisman ishlayapti)
                  </span>
                )}
              </span>
            </div>

            <Row
              label="Ollama"
              value={
                state.data.ollama.reachable
                  ? `${state.data.ollama.model}${
                      state.data.ollama.model_available ? '' : ' (yuklanmagan)'
                    }`
                  : (state.data.ollama.error ?? 'ulanib bo\'lmadi')
              }
              state={
                state.data.ollama.reachable && state.data.ollama.model_available
                  ? 'ok'
                  : state.data.ollama.reachable
                    ? 'warn'
                    : 'off'
              }
            />
            <Row
              label="Whisper"
              value={`${state.data.whisper.model} / ${state.data.whisper.device}${
                state.data.whisper.loaded ? '' : ' (yuklanmoqda)'
              }`}
              state={state.data.whisper.loaded ? 'ok' : 'warn'}
            />
            <Row
              label="Baza"
              value={
                state.data.database.connected
                  ? 'ulandi'
                  : (state.data.database.error ?? 'xato')
              }
              state={state.data.database.connected ? 'ok' : 'off'}
            />
            <Row
              label="Versiya"
              value={`${state.data.version} — ${state.data.app}`}
              state="ok"
            />
          </>
        )}
      </section>

      <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-400">
        <a className="hover:text-slate-100" href="/docs">
          API hujjati (/docs)
        </a>
        <a className="hover:text-slate-100" href="/api/health">
          /api/health
        </a>
        <a className="hover:text-slate-100" href="/">
          Eski UI (hali ham ishlaydi)
        </a>
      </nav>
    </main>
  )
}
