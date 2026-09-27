/**
 * Onboarding oqimi — uch qadamning boshqaruvchisi.
 *
 * Bu komponent BUTUN oqim holatini ushlab turadi va qadamlar orasida
 * ma'lumot uzatadi:
 *
 *     profile  ──(ism, maqsad band, vaqt, imtihon sanasi)──▶  diagnostic
 *                                                   │
 *                              (javoblar + profil)  │  POST /api/onboarding/complete
 *                                                   ▼
 *                                                 result
 *
 * Nega hammasi bitta joyda? Chunki javoblar va profil FAQAT yakuniy
 * so'rovda birga kerak bo'ladi (`OnboardingRequest` ikkalasini ham
 * kutadi). Ularni har bir qadamga alohida-alohida o'tkazib yurish
 * holatni uch joyga bo'lib tashlagan bo'lardi.
 *
 * Test OLDINDAN yuklanadi (foydalanuvchi ism yozayotganda), shuning uchun
 * "Keyingi" bosilganda kutish deyarli sezilmaydi.
 */

import { useState } from 'react'

import { api, type DiagnosticTest, type OnboardingResult } from '../../api/client.ts'
import { useAsync } from '../../hooks/useAsync.ts'
import { ErrorBox, Loading } from '../../components/ui.tsx'
import { DiagnosticStep } from './DiagnosticStep.tsx'
import { OnboardingLayout } from './OnboardingLayout.tsx'
import { ProfileStep, type Profile } from './ProfileStep.tsx'
import { ResultStep } from './ResultStep.tsx'

type Step = 'profile' | 'diagnostic' | 'result'

export function OnboardingFlow({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = useState<Step>('profile')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [result, setResult] = useState<OnboardingResult | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const test = useAsync(() => api.onboarding.diagnostic(), [])

  function handleProfile(next: Profile) {
    setProfile(next)
    setStep('diagnostic')
  }

  function handleAnswer(questionId: number, value: string) {
    // Kalit — savol ID'sining SATR ko'rinishi: JSON'da obyekt kaliti har
    // doim satr bo'ladi, backend ham shuni kutadi (`answers: dict[str, Any]`).
    setAnswers((previous) => ({ ...previous, [String(questionId)]: value }))
  }

  async function handleSubmit() {
    if (profile === null) return

    setSubmitting(true)
    setError(null)

    try {
      const next = await api.onboarding.complete({
        name: profile.name,
        target_band: profile.targetBand,
        daily_study_minutes: profile.dailyMinutes,
        // Reja uzunligi shu sanadan chiqadi — usiz backend `422` qaytaradi.
        exam_date: profile.examDate,
        answers,
      })
      setResult(next)
      setStep('result')
    } catch (caught) {
      // Xato bo'lsa javoblar YO'QOLMAYDI — foydalanuvchi qaytib qayta
      // yuborishi mumkin, qaytadan javob berishi shart emas.
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setSubmitting(false)
    }
  }

  /* --- 3-qadam: natija --- */
  if (step === 'result') {
    if (result === null) {
      // Bu holat amalda bo'lmaydi (`setResult` va `setStep` birga
      // chaqiriladi), lekin TypeScript uchun himoya.
      return (
        <OnboardingLayout current="result" title="Natija yo'q">
          <ErrorBox message="Natija olinmadi — sahifani yangilang." />
        </OnboardingLayout>
      )
    }
    // `onComplete` — ilova qobig'iga o'tish: ota-komponent statusni
    // qayta so'raydi va onboarding tugaganini ko'radi.
    return <ResultStep result={result} onStart={onComplete} />
  }

  /* --- 1-qadam: tanishuv --- */
  if (step === 'profile') {
    return <ProfileStep onSubmit={handleProfile} />
  }

  /* --- 2-qadam: diagnostika --- */
  if (test.state.kind === 'loading') {
    return (
      <OnboardingLayout
        current="diagnostic"
        title="Test tayyorlanmoqda"
        subtitle="Bir necha soniya — savollar yuklanmoqda."
      >
        <Loading label="Savollar yuklanmoqda…" />
      </OnboardingLayout>
    )
  }

  if (test.state.kind === 'error') {
    return (
      <OnboardingLayout current="diagnostic" title="Testni yuklab bo'lmadi">
        <ErrorBox
          message={test.state.message}
          onRetry={test.reload}
          retryLabel="Qayta urinish"
        />
      </OnboardingLayout>
    )
  }

  const diagnostic: DiagnosticTest = test.state.data

  return (
    <DiagnosticStep
      test={diagnostic}
      answers={answers}
      onAnswer={handleAnswer}
      onSubmit={() => void handleSubmit()}
      onBack={() => setStep('profile')}
      submitting={submitting}
      error={error}
    />
  )
}
