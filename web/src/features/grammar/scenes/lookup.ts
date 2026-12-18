import type { ComponentType } from 'react'
import { SCENES } from './registry.ts'

export type SceneLoader = () => Promise<{ default: ComponentType }>

/** Returns the lazy loader for a topic's scene, or undefined when the topic has no scene yet. */
export function sceneLoaderFor(topicId: string): SceneLoader | undefined {
  return Object.hasOwn(SCENES, topicId) ? SCENES[topicId] : undefined
}
