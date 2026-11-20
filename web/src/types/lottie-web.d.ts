declare module 'lottie-web' {
  export interface AnimationItem {
    destroy(): void
    addEventListener(event: string, callback: () => void): void
    removeEventListener(event: string, callback: () => void): void
    play(): void
    pause(): void
    stop(): void
  }

  export interface AnimationConfig {
    container: HTMLElement
    animationData: object
    renderer?: 'svg' | 'canvas' | 'html'
    loop?: boolean
    autoplay?: boolean
    name?: string
  }

  interface LottieApi {
    loadAnimation(config: AnimationConfig): AnimationItem
  }

  const lottie: LottieApi
  export default lottie
}
