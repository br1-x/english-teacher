import { useEffect, useState, type ComponentType, type ReactNode } from 'react'
import { sceneLoaderFor } from './scenes/lookup.ts'

/**
 * Shows the per-topic animated scene, code-split so each scene loads on demand.
 * While it loads, or when the topic has no scene (or the chunk fails), `fallback` is shown instead.
 */
export function TopicSceneLazy({ topicId, fallback }: { topicId: string; fallback: ReactNode }) {
  const [Scene, setScene] = useState<ComponentType | null>(null)

  useEffect(() => {
    let active = true
    setScene(null)
    const loader = sceneLoaderFor(topicId)
    if (loader) {
      loader()
        .then(module => { if (active) setScene(() => module.default) })
        .catch(() => { /* keep the fallback when the scene chunk cannot be loaded */ })
    }
    return () => { active = false }
  }, [topicId])

  return Scene ? <Scene /> : <>{fallback}</>
}
