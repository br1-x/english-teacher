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
 * dan emas: holat joriy hisobdagi o‘quvchiga tegishli va u
 * backendda (`users.onboarding_completed_at`) saqlanadi. Brauzer
 * keshini tozalash onboardingni qaytadan boshlamaydi.
 *
 * Dev va production bir xil `/` manzildan ishlaydi. Eski `/app/...`
 * manzillarni backend asosiy marshrutga yo‘naltiradi.
 */

import { lazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { setDeepLinkNavigator } from './native.ts'
import { OpenInAppBanner } from './components/OpenInAppBanner.tsx'
import { InstallIosBanner } from './components/InstallIosBanner.tsx'

import { api } from './api/client.ts'
import { DEFAULT_PATH, NAV_ITEMS } from './app/nav.ts'
import { AppShell } from './components/AppShell.tsx'
import { ErrorBox, Loading } from './components/ui.tsx'
import { DashboardPage } from './features/dashboard/DashboardPage.tsx'
import { OnboardingFlow } from './features/onboarding/OnboardingFlow.tsx'
import { useAsync } from './hooks/useAsync.ts'
import { AuthGate, useAccount } from './features/auth/AuthGate.tsx'
import { ConnectivityBanner } from './components/ConnectivityBanner.tsx'
import { NetworkError } from './api/auth-fetch.ts'
import { GuestLanding, GuestLessonPage } from './features/guest/GuestExperience.tsx'
import { ListeningDiscovery } from './features/guest/ListeningDiscovery.tsx'

const TutorPage = lazy(() => import('./features/chat/TutorPage.tsx').then(m => ({ default: m.TutorPage })))
const GrammarPage = lazy(() => import('./features/grammar/GrammarPage.tsx').then(m => ({ default: m.GrammarPage })))
const GrammarTestPage = lazy(() => import('./features/grammar/GrammarTestPage.tsx').then(m => ({ default: m.GrammarTestPage })))
const LevelTestPage = lazy(() => import('./features/grammar/LevelTestPage.tsx').then(m => ({ default: m.LevelTestPage })))
const HandbookPage = lazy(() => import('./features/grammar/HandbookPage.tsx').then(m => ({ default: m.HandbookPage })))
const ReviewSessionPage = lazy(() => import('./features/grammar/ReviewSessionPage.tsx').then(m => ({ default: m.ReviewSessionPage })))
const ListeningPage = lazy(() => import('./features/listening/ListeningPage.tsx').then(m => ({ default: m.ListeningPage })))
const ReadingPage = lazy(() => import('./features/reading/ReadingPage.tsx').then(m => ({ default: m.ReadingPage })))
const ProfilePage = lazy(() => import('./features/profile/ProfilePage.tsx').then(m => ({ default: m.ProfilePage })))
const VocabularyPage = lazy(() => import('./features/vocabulary/VocabularyPage.tsx').then(m => ({ default: m.VocabularyPage })))
const WritingPage = lazy(() => import('./features/writing/WritingPage.tsx').then(m => ({ default: m.WritingPage })))
const StatisticsPage = lazy(() => import('./features/progress/StatisticsPage.tsx').then(m => ({ default: m.StatisticsPage })))
const LearnHubPage = lazy(() => import('./features/learn/LearnHubPage.tsx').then(m => ({ default: m.LearnHubPage })))
const PractiseHubPage = lazy(() => import('./features/practise/PractiseHubPage.tsx').then(m => ({ default: m.PractiseHubPage })))
const AdminPage = lazy(() => import('./features/admin/AdminPage.tsx').then(m => ({ default: m.AdminPage })))
const ListeningGuide = lazy(() => import('./features/guides/routes.tsx').then(m => ({ default: m.ListeningGuide })))
const DbPage = lazy(() => import('./features/admin/DbPage.tsx').then(m => ({ default: m.DbPage })))
const DownloadPage = lazy(() => import('./features/download/DownloadPage.tsx').then(m => ({ default: m.DownloadPage })))
const OfflineGrammarPage = lazy(() => import('./features/offline/OfflineGrammarPage.tsx').then(m => ({ default: m.OfflineGrammarPage })))
const ListeningGuideSection = lazy(() => import('./features/guides/routes.tsx').then(m => ({ default: m.ListeningGuideSection })))
const ReadingGuide = lazy(() => import('./features/guides/routes.tsx').then(m => ({ default: m.ReadingGuide })))
const ReadingGuideSection = lazy(() => import('./features/guides/routes.tsx').then(m => ({ default: m.ReadingGuideSection })))
const WritingGuide = lazy(() => import('./features/guides/routes.tsx').then(m => ({ default: m.WritingGuide })))
const WritingGuideSection = lazy(() => import('./features/guides/routes.tsx').then(m => ({ default: m.WritingGuideSection })))
/**
 * After the first screen is up, fetch the main sections in the background so they open instantly and the
 * service worker caches their chunks for offline use (it only precaches the entry bundle on install).
 */
const MAIN_SECTIONS = [
  () => import('./features/grammar/GrammarPage.tsx'), () => import('./features/vocabulary/VocabularyPage.tsx'),
  () => import('./features/reading/ReadingPage.tsx'), () => import('./features/listening/ListeningPage.tsx'),
  () => import('./features/writing/WritingPage.tsx'), () => import('./features/profile/ProfilePage.tsx'),
  () => import('./features/learn/LearnHubPage.tsx'), () => import('./features/practise/PractiseHubPage.tsx'),
  () => import('./features/grammar/ReviewSessionPage.tsx'), () => import('./features/progress/StatisticsPage.tsx'),
]

function useWarmMainSections() {
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    const run = () => { for (const load of MAIN_SECTIONS) void load().catch(() => { /* retried on navigation */ }) }
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback
    if (idle) { idle(run, { timeout: 5000 }); return }
    const timer = window.setTimeout(run, 2500)
    return () => window.clearTimeout(timer)
  }, [])
}

const StoryPage = lazy(() => import('./features/grammar/StoryPage.tsx').then(m => ({ default: m.StoryPage })))
const LeaguePage = lazy(() => import('./features/gamification/LeaguePage.tsx').then(m => ({ default: m.LeaguePage })))
const MistakesPage = lazy(() => import('./features/gamification/MistakesPage.tsx').then(m => ({ default: m.MistakesPage })))
const SixtyGame = lazy(() => import('./features/gamification/SixtyGame.tsx').then(m => ({ default: m.SixtyGame })))
const PictureGame = lazy(() => import('./features/gamification/PictureGame.tsx').then(m => ({ default: m.PictureGame })))
const SpeakingPage = lazy(() => import('./features/speaking/SpeakingPage.tsx').then(m => ({ default: m.SpeakingPage })))
const SpeakingMockPage = lazy(() => import('./features/speaking/SpeakingMockPage.tsx').then(m => ({ default: m.SpeakingMockPage })))
const ShadowingPage = lazy(() => import('./features/speaking/ShadowingPage.tsx').then(m => ({ default: m.ShadowingPage })))
const PictureSpeakingPage = lazy(() => import('./features/speaking/PictureSpeakingPage.tsx').then(m => ({ default: m.PictureSpeakingPage })))
const Task2BankPage = lazy(() => import('./features/writing/Task2BankPage.tsx').then(m => ({ default: m.Task2BankPage })))
const ReadingTestsPage = lazy(() => import('./features/reading-bank/ReadingTestsPage.tsx').then(m => ({ default: m.ReadingTestsPage })))
const ReadingTestPage = lazy(() => import('./features/reading-bank/ReadingTestPage.tsx').then(m => ({ default: m.ReadingTestPage })))
const QuestionTypesPage = lazy(() => import('./features/reading-extras/QuestionTypesPage.tsx').then(m => ({ default: m.QuestionTypesPage })))
const DrillPage = lazy(() => import('./features/reading-extras/QuestionTypesPage.tsx').then(m => ({ default: m.DrillPage })))
const SkimmingPage = lazy(() => import('./features/reading-extras/SkimmingPage.tsx').then(m => ({ default: m.SkimmingPage })))
const WeeklyReadingPage = lazy(() => import('./features/reading-extras/WeeklyReadingPage.tsx').then(m => ({ default: m.WeeklyReadingPage })))
const ReadingChallengePage = lazy(() => import('./features/reading-extras/ReadingChallengePage.tsx').then(m => ({ default: m.ReadingChallengePage })))
const ReadingChallengesPage = lazy(() => import('./features/reading-extras/ReadingChallengePage.tsx').then(m => ({ default: m.ReadingChallengesPage })))
const DictationPage = lazy(() => import('./features/word-games/DictationPage.tsx').then(m => ({ default: m.DictationPage })))
const ParaphraseGame = lazy(() => import('./features/word-games/ParaphraseGame.tsx').then(m => ({ default: m.ParaphraseGame })))
const CollocationGame = lazy(() => import('./features/word-games/CollocationGame.tsx').then(m => ({ default: m.CollocationGame })))
const MockPage = lazy(() => import('./features/mock/MockPage.tsx').then(m => ({ default: m.MockPage })))
const DuelRoom = lazy(() => import('./features/game/DuelPage.tsx').then(m => ({ default: m.DuelRoom })))
const DuelListPage = lazy(() => import('./features/game/DuelPage.tsx').then(m => ({ default: m.DuelListPage })))
const CertificatesPage = lazy(() => import('./features/share/Certificates.tsx').then(m => ({ default: m.CertificatesPage })))
const ShopPage = lazy(() => import('./features/economy/ShopPage.tsx').then(m => ({ default: m.ShopPage })))
const YearReviewPage = lazy(() => import('./features/progress/YearReviewPage.tsx').then(m => ({ default: m.YearReviewPage })))
const CertificateWatcher = lazy(() => import('./features/share/Certificates.tsx').then(m => ({ default: m.CertificateWatcher })))

/**
 * Yo'l -> sahifa.
 *
 * Menyu ro'yxati (`nav.ts`) va sahifalar shu yerda bog'lanadi: `nav.ts`
 * "nima ko'rinadi" ni, bu jadval esa "nima ochiladi" ni biladi. Ikkalasi
 * ajratilgan, chunki `nav.ts` sof ma'lumot (ikonka, rang, izoh), sahifalar
 * esa og'ir komponentlar — ularni bir faylga tiqish ikkalasini ham
 * o'qishni qiyinlashtirardi.
 */
const PAGES: Record<string, ComponentType> = {
  '/statistics': StatisticsPage,
  '/profile': ProfilePage,
  '/today': DashboardPage,
  '/tutor': TutorPage,
  '/listening': ListeningPage,
  '/reading': ReadingPage,
  '/grammar': GrammarPage,
  '/vocabulary': VocabularyPage,
  '/writing': WritingPage,
}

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
        Bugungi rejaga qaytish
      </Link>
    </div>
  )
}

/** Marshrutlar — `nav.ts` dagi YAGONA ro'yxatdan quriladi. */
function AppRoutes() {
  useWarmMainSections()
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to={DEFAULT_PATH} replace />} />
        {NAV_ITEMS.map((item) => {
          const Page = PAGES[item.path]
          return (
            <Route
              key={item.path}
              path={item.path}
              // `PAGES` da yo'q bo'lsa — 404. Bu `nav.ts` ga bo'lim
              // qo'shib, sahifasini yozishni unutgan holatni JIMGINA
              // o'tkazib yubormaydi.
              element={Page === undefined ? <NotFound /> : <Page />}
            />
          )
        })}
        <Route path="/learn" element={<LearnHubPage />} />
        <Route path="/grammar/level-test/:targetLevel" element={<LevelTestPage />} />
        <Route path="/grammar/handbook" element={<HandbookPage />} />
        <Route path="/grammar/review" element={<ReviewSessionPage />} />
        <Route path="/grammar/story/:topicId" element={<StoryPage />} />
        <Route path="/grammar/handbook/:topicId" element={<HandbookPage />} />
        <Route path="/learn/listening" element={<ListeningGuide />} />
        <Route path="/learn/listening/:sectionId" element={<ListeningGuideSection />} />
        <Route path="/learn/reading" element={<ReadingGuide />} />
        <Route path="/learn/reading/:sectionId" element={<ReadingGuideSection />} />
        <Route path="/learn/writing" element={<WritingGuide />} />
        <Route path="/learn/writing/:sectionId" element={<WritingGuideSection />} />
        <Route path="/practise" element={<PractiseHubPage />} />
        <Route path="/grammar-test" element={<GrammarTestPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/league" element={<Suspense fallback={<Loading />}><LeaguePage /></Suspense>} />
        <Route path="/mistakes" element={<Suspense fallback={<Loading />}><MistakesPage /></Suspense>} />
        <Route path="/game" element={<Suspense fallback={<Loading />}><SixtyGame /></Suspense>} />
        <Route path="/game/pictures" element={<Suspense fallback={<Loading />}><PictureGame /></Suspense>} />
        <Route path="/practise/speaking" element={<Suspense fallback={<Loading />}><SpeakingPage /></Suspense>} />
        <Route path="/practise/speaking/mock" element={<Suspense fallback={<Loading />}><SpeakingMockPage /></Suspense>} />
        <Route path="/practise/speaking/shadowing" element={<Suspense fallback={<Loading />}><ShadowingPage /></Suspense>} />
        <Route path="/practise/speaking/picture" element={<Suspense fallback={<Loading />}><PictureSpeakingPage /></Suspense>} />
        <Route path="/writing/topics" element={<Suspense fallback={<Loading />}><Task2BankPage /></Suspense>} />
        <Route path="/practise/reading-tests" element={<Suspense fallback={<Loading />}><ReadingTestsPage /></Suspense>} />
        <Route path="/practise/reading-tests/:id" element={<Suspense fallback={<Loading />}><ReadingTestPage /></Suspense>} />
        <Route path="/practise/question-types" element={<Suspense fallback={<Loading />}><QuestionTypesPage /></Suspense>} />
        <Route path="/practise/question-types/:kind" element={<Suspense fallback={<Loading />}><DrillPage /></Suspense>} />
        <Route path="/practise/skimming" element={<Suspense fallback={<Loading />}><SkimmingPage /></Suspense>} />
        <Route path="/practise/reading-weekly" element={<Suspense fallback={<Loading />}><WeeklyReadingPage /></Suspense>} />
        <Route path="/practise/reading-challenges" element={<Suspense fallback={<Loading />}><ReadingChallengesPage /></Suspense>} />
        <Route path="/practise/reading-challenge/:challengeId" element={<Suspense fallback={<Loading />}><ReadingChallengePage /></Suspense>} />
        <Route path="/practise/dictation" element={<Suspense fallback={<Loading />}><DictationPage /></Suspense>} />
        <Route path="/practise/paraphrase" element={<Suspense fallback={<Loading />}><ParaphraseGame /></Suspense>} />
        <Route path="/practise/collocations" element={<Suspense fallback={<Loading />}><CollocationGame /></Suspense>} />
        <Route path="/game/duels" element={<Suspense fallback={<Loading />}><DuelListPage /></Suspense>} />
        <Route path="/game/duel/:duelId" element={<Suspense fallback={<Loading />}><DuelRoom /></Suspense>} />
        <Route path="/practise/mock" element={<Suspense fallback={<Loading />}><MockPage /></Suspense>} />
        <Route path="/practise/mock/:attemptId" element={<Suspense fallback={<Loading />}><MockPage /></Suspense>} />
        <Route path="/profile/certificates" element={<Suspense fallback={<Loading />}><CertificatesPage /></Suspense>} />
        <Route path="/shop" element={<Suspense fallback={<Loading />}><ShopPage /></Suspense>} />
        <Route path="/profile/year" element={<Suspense fallback={<Loading />}><YearReviewPage /></Suspense>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

function LearnerApp() {
  const account = useAccount()
  const onboardedKey = `_selfeng_onboarded_${account.id}`
  const status = useAsync(async () => {
    try {
      const data = await api.onboarding.status()
      try { localStorage.setItem(onboardedKey, data.completed ? '1' : '0') } catch { /* */ }
      return data
    } catch (caught) {
      // Offline: a learner who already finished onboarding still gets the menu and hubs.
      let cached: string | null = null
      try { cached = localStorage.getItem(onboardedKey) } catch { /* */ }
      if (caught instanceof NetworkError && cached === '1') return { completed: true } as Awaited<ReturnType<typeof api.onboarding.status>>
      throw caught
    }
  }, [onboardedKey])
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
    <>
      {state.data.completed ? (
        <>
          <AppRoutes />
          <Suspense fallback={null}><CertificateWatcher /></Suspense>
        </>
      ) : (
        // Tugagach status QAYTA so'raladi — shundan keyingina menyu
        // ko'rinadi, ya'ni reja serverda haqiqatan yozilgan bo'ladi.
        <OnboardingFlow onComplete={status.reload} />
      )}
    </>
  )
}

/** Lets app links (duels, shortcuts, notifications) navigate through the router. */
function DeepLinkBridge() {
  const navigate = useNavigate()
  useEffect(() => {
    setDeepLinkNavigator(path => navigate(path))
    return () => setDeepLinkNavigator(null)
  }, [navigate])
  return null
}

export default function App() {
  return <BrowserRouter><DeepLinkBridge /><OpenInAppBanner /><InstallIosBanner />
    <Routes>
      <Route path="/free/nega-eshitmadim" element={<ListeningDiscovery />} />
      <Route path="/free/:lessonId" element={<GuestLessonPage />} />
      <Route path="/download" element={<DownloadPage />} />
      <Route path="/db" element={<DbPage />} />
      <Route path="/offline/grammar" element={<OfflineGrammarPage />} />
      <Route path="*" element={<AuthGate guestLanding={<GuestLanding />}><ConnectivityBanner /><LearnerApp /></AuthGate>} />
    </Routes>
  </BrowserRouter>
}
