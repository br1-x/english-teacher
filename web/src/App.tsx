/**
 * Ilovaning ildizi — marshrutlash va onboarding darvozasi.
 *
 * Ikki rejim bor va ular bir-birini istisno qiladi:
 *
 *   1. ONBOARDING TUGALLANMAGAN  ->  faqat onboarding oqimi ko'rsatiladi
 *      (menyusiz). Sabab: menyudagi bo'limlar hali sozlanmagan
 *      foydalanuvchi uchun ma'nosiz, va eng muhimi — reja hali
 *      shakllanmagan.
 *
 *   2. ONBOARDING TUGALLANGAN    ->  ilova qobig'i (chap menyu +
 *      marshrutlar).
 *
 * Qaror SERVERDAN olinadi (`GET /api/onboarding/status`), `localStorage`
 * dan emas: holat shu kompyuterdagi bitta o'quvchiga tegishli va u
 * backendda (`users.onboarding_completed_at`) saqlanadi. Brauzer
 * keshini tozalash onboardingni qaytadan boshlamaydi.
 *
 * `basename` — SPA `/app` ostida tarqatiladi (`vite.config.ts` dagi
 * `base`), shuning uchun marshrutlar shunga bog'lanadi. Oxiridagi
 * qiyshiq chiziq olib tashlanadi: React Router `/app/` ni ham
 * tushunadi, lekin `/app` aniqroq.
 */

import type { ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom'

import { api } from './api/client.ts'
import { DEFAULT_PATH, NAV_ITEMS } from './app/nav.ts'
import { AppShell } from './components/AppShell.tsx'
import { ErrorBox, Loading } from './components/ui.tsx'
import { OnboardingFlow } from './features/onboarding/OnboardingFlow.tsx'
import { useAsync } from './hooks/useAsync.ts'
import { ModulePage } from './pages/ModulePage.tsx'
import { TutorPage } from './pages/TutorPage.tsx'

/** Ishlab chiqishda `/`, build'da `/app/`. */
const BASENAME = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

/** Menyusiz ekranlar (yuklanish / xato / onboarding) uchun markazlash. */
function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-10 mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-4 p-6">
      {children}
    </div>
  )
}

/** Noma'lum manzil (404). */
function NotFound() {
  return (
    <div className="animate-rise space-y-4 py-10 text-center">
      <p className="text-sm font-medium tracking-wide text-mist-500 uppercase">
        404
      </p>
      <h2 className="text-xl font-semibold tracking-tight text-mist-50">
        Bu sahifa topilmadi
      </h2>
      <p className="text-sm text-mist-400">
        Manzil o'zgargan yoki umuman bo'lmagan.
      </p>
      <Link
        to={DEFAULT_PATH}
        className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5
          text-sm font-medium text-white shadow-lg shadow-brand-900/40 transition
          hover:bg-brand-500"
      >
        Repetitorga qaytish
      </Link>
    </div>
  )
}

/** Marshrutlar — `nav.ts` dagi YAGONA ro'yxatdan quriladi. */
function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to={DEFAULT_PATH} replace />} />
        {NAV_ITEMS.map((item) => (
          <Route
            key={item.path}
            path={item.path}
            // Repetitor sahifasi HAQIQIY (suhbat + reja), qolgan oltitasi
            // hali ko'chirilmagan — ular uchun reja ko'rsatiladi
            // (`ModulePage`). Ikkalasi ham shu yerda — `nav.ts` ga qarab
            // qaysi biri ekani aniqlanadi.
            element={
              item.path === DEFAULT_PATH ? (
                <TutorPage />
              ) : (
                <ModulePage item={item} />
              )
            }
          />
        ))}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  const status = useAsync(() => api.onboarding.status(), [])
  const { state } = status

  if (state.kind === 'loading') {
    return (
      <Centered>
        <Loading label="Tayyorlanmoqda…" />
      </Centered>
    )
  }

  if (state.kind === 'error') {
    return (
      <Centered>
        <ErrorBox
          message={state.message}
          onRetry={status.reload}
          retryLabel="Qayta urinish"
        />
      </Centered>
    )
  }

  return (
    <BrowserRouter basename={BASENAME}>
      {state.data.completed ? (
        <AppRoutes />
      ) : (
        // Tugagach status QAYTA so'raladi — shundan keyingina menyu
        // ko'rinadi, ya'ni reja serverda haqiqatan yozilgan bo'ladi.
        <OnboardingFlow onComplete={status.reload} />
      )}
    </BrowserRouter>
  )
}
