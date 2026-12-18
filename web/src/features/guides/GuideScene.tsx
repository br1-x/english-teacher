import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react'
import { SCENES } from './scenes/registry.ts'

const loaded = new Map<string, LazyExoticComponent<ComponentType>>()

function sceneFor(key: string): LazyExoticComponent<ComponentType> | null {
  const load = SCENES[key]
  if (!load) return null
  let Scene = loaded.get(key)
  if (!Scene) {
    Scene = lazy(load)
    loaded.set(key, Scene)
  }
  return Scene
}

// Lazily renders the illustration for one guide section. Unknown sections render nothing.
export function GuideScene({ guideId, sectionId }: { guideId: string; sectionId: string }) {
  const Scene = sceneFor(`${guideId}-${sectionId}`)
  if (!Scene) return null
  return (
    <Suspense fallback={<div className="gs-loader" aria-hidden="true" />}>
      <Scene />
    </Suspense>
  )
}
