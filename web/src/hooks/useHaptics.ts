export function useHaptics() {
  async function impact(style: 'light' | 'medium' | 'heavy') {
    try {
      const { Haptics, ImpactStyle } = await import('@capacitor/haptics')
      await Haptics.impact({
        style:
          style === 'light'
            ? ImpactStyle.Light
            : style === 'heavy'
              ? ImpactStyle.Heavy
              : ImpactStyle.Medium,
      })
    } catch {
      // Web fallback: no haptics available
    }
  }

  return {
    correct: () => {
      void impact('light')
      setTimeout(() => void impact('light'), 120)
    },
    wrong: () => void impact('heavy'),
    tap: () => void impact('light'),
  }
}
