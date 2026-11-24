import { useEffect, useSyncExternalStore } from 'react'
import { economyApi, type Economy, type HeartsState, type OutfitId } from '../../api/economy.ts'

/** One shared copy of the learner's wallet so Selfi's outfit and the hearts agree on every screen. */
let current: Economy | null = null
let loading: Promise<void> | null = null
let loadedAt = 0
const listeners = new Set<() => void>()

function emit() { listeners.forEach(listener => listener()) }

export function getEconomy(): Economy | null { return current }

export function setEconomy(next: Economy) {
  current = next
  loadedAt = Date.now()
  emit()
}

export function setHearts(hearts: HeartsState) {
  if (!current) return
  current = { ...current, hearts: { ...current.hearts, ...hearts } }
  emit()
}

export function reloadEconomy(): Promise<void> {
  loading ??= economyApi.summary().then(setEconomy).catch(() => { /* keep the last known state */ }).finally(() => { loading = null })
  return loading
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** The wallet, fetched on first use and refreshed when the learner earns XP anywhere. */
export function useEconomy(): Economy | null {
  const data = useSyncExternalStore(subscribe, () => current, () => current)
  useEffect(() => {
    if (!current || Date.now() - loadedAt > 60_000) void reloadEconomy()
    const refresh = () => { void reloadEconomy() }
    window.addEventListener('selfeng-xp', refresh)
    window.addEventListener('selfeng-progress', refresh)
    return () => {
      window.removeEventListener('selfeng-xp', refresh)
      window.removeEventListener('selfeng-progress', refresh)
    }
  }, [])
  return data
}

/** The outfit Selfi wears for this learner (null: none). */
export function useOutfit(): OutfitId | null {
  return useEconomy()?.outfit ?? null
}
