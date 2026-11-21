import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAccount } from '../auth/AuthGate.tsx'
import { api, type DiagnosticTest, type Difficulty, type OnboardingResult } from '../../api/client.ts'
import { Button, ErrorBox, Loading, Panel, Segmented } from '../../components/ui.tsx'
import { DiagnosticStep } from './DiagnosticStep.tsx'
import { OnboardingLayout } from './OnboardingLayout.tsx'
import { ProfileStep, type Profile } from './ProfileStep.tsx'
import { ResultStep } from './ResultStep.tsx'

type Step = 'profile' | 'level' | 'diagnostic' | 'result'
const DRAFT_PREFIX = 'selfeng-onboarding-v5-'
interface Draft { profile: Profile | null; level: Difficulty; listening: 5 | 10; answers: Record<string, string>; test: DiagnosticTest | null }
function readDraft(storageKey: string): Draft {
  try {
    const raw = JSON.parse(sessionStorage.getItem(storageKey) || 'null') as Draft | null
    if (raw && ['A1', 'A2', 'B1', 'B2', 'C1'].includes(raw.level) && [5, 10].includes(raw.listening)) {
      if (raw.test && raw.test.calibration_version !== 3) return { ...raw, test: null, answers: {} }
      return raw
    }
  } catch { /* Eski yoki buzilgan qoralama yangi profilga xalaqit bermasin. */ }
  return { profile: null, level: 'A1', listening: 10, answers: {}, test: null }
}

export function OnboardingFlow({ onComplete, initialProfile, initialLevel }: {
  onComplete: () => void; initialProfile?: Profile; initialLevel?: Difficulty
}) {
  const account = useAccount()
  const STORAGE_KEY = DRAFT_PREFIX + account.id
  const [draft, setDraft] = useState<Draft>(() => {
    const saved = readDraft(STORAGE_KEY)
    return saved.profile ? saved : { ...saved, profile: initialProfile || null, level: initialLevel || saved.level }
  })
  const [step, setStep] = useState<Step>(() => draft.test ? 'diagnostic' : initialProfile ? 'profile' : draft.profile ? 'level' : 'profile')
  const [result, setResult] = useState<OnboardingResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [zero, setZero] = useState(false)
  const navigate = useNavigate()
  useEffect(() => { try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft)) } catch { /* Xotira band bo‘lsa joriy sessiyada davom etiladi. */ } }, [draft, STORAGE_KEY])

  async function prepare() {
    setBusy(true); setError(null); setStep('diagnostic')
    try {
      const test = await api.onboarding.diagnostic({ level: draft.level, listening_count: draft.listening })
      setDraft(old => ({ ...old, test, answers: old.test?.attempt_id === test.attempt_id ? old.answers : {} }))
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }
  async function submit() {
    if (!draft.profile || !draft.test || busy) return
    setBusy(true); setError(null)
    try {
      setResult(await api.onboarding.complete({ attempt_id: draft.test.attempt_id,
        name: draft.profile.name, target_band: draft.profile.targetBand,
        goal_type: draft.profile.goalType ?? 'ielts', goal_days: draft.profile.goalDays || 30, target_level: draft.profile.targetLevel || 'B2',
        daily_study_minutes: draft.profile.dailyMinutes, exam_date: draft.profile.examDate || null,
        answers: draft.answers }))
      sessionStorage.removeItem(STORAGE_KEY)
      setStep('result')
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }
  async function startFromZero() {
    if (!draft.profile || busy) return
    setBusy(true); setError(null)
    try {
      await api.onboarding.beginner({ name: draft.profile.name, target_band: draft.profile.targetBand,
        goal_type: draft.profile.goalType ?? 'ielts', goal_days: draft.profile.goalDays || 30, target_level: draft.profile.targetLevel || 'B2',
        daily_study_minutes: draft.profile.dailyMinutes, exam_date: draft.profile.examDate || null })
      try { sessionStorage.removeItem(STORAGE_KEY) } catch { /* Qoralama joriy sessiyada qolsa ham zarar yo‘q. */ }
      navigate('/today', { replace: true })
      onComplete()
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }
  if (step === 'result' && result) return <ResultStep result={result} onStart={onComplete} />
  if (step === 'profile') return <ProfileStep initial={draft.profile} onSubmit={profile => { setDraft(old => ({ ...old, profile })); setStep('level') }} />
  if (step === 'level') return <OnboardingLayout current="level" title="Hozirgi darajangizni tanlang" subtitle="Bu boshlang‘ich taxmin. Testda tanlangan darajadan yuqoriroq savollar ham bor; natija javoblaringizga qarab aniqlanadi.">
    <Panel className="mx-auto max-w-xl space-y-6 p-6">
      <div className="grid gap-3"><button type="button" aria-pressed={zero} className={`flex items-center gap-4 rounded-xl border p-4 text-left transition ${zero ? 'border-brand-400 bg-brand-500/10' : 'border-dashed border-line/20 hover:border-line/40'}`} onClick={() => { setZero(true); setError(null) }}><span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-500/15 text-lg font-semibold text-brand-300">0</span><span><strong className="block text-sm text-mist-100">Umuman bilmayman — 0 dan boshlayman</strong><span className="mt-1 block text-xs leading-5 text-mist-500">Test topshirmaysiz. Alifbo va eng oddiy so‘zlardan, A1 asoslaridan boshlaymiz. Darajani keyin Profildagi diagnostikada aniqlaysiz.</span></span></button>{([
        ['A1', 'Endi boshlayapman', 'Oddiy so‘zlar va juda qisqa gaplarni tushunaman.'],
        ['A2', 'Asoslar bilan tanishman', 'Kundalik mavzularda sodda gaplar tuza olaman.'],
        ['B1', 'Mustaqil gap tuzaman', 'Tanish mavzuda fikrim va sabablarini ayta olaman.'],
        ['B2', 'Murakkab matnni tushunaman', 'Turli mavzularda batafsil fikr bildira olaman.'],
        ['C1', 'Erkin va aniq ifodalayman', 'Akademik va murakkab mavzularda bemalol ishlayman.'],
      ] as const).map(([level, title, hint]) => <button type="button" key={level} aria-pressed={!zero && draft.level === level} className={`flex items-center gap-4 rounded-xl border p-4 text-left transition ${!zero && draft.level === level ? 'border-brand-400 bg-brand-500/10' : 'border-line/10 hover:border-line/30'}`} onClick={() => { setZero(false); setDraft(old => ({ ...old, level, test: null, answers: {} })) }}><span className="text-lg font-semibold text-brand-300">{level}</span><span><strong className="block text-sm text-mist-100">{title}</strong><span className="mt-1 block text-xs leading-5 text-mist-500">{hint}</span></span></button>)}</div>
      {!zero && <>
      <p className="text-sm leading-7 text-mist-400">Aniq bilmasangiz, A1 dan boshlang. 20 ta grammatika, 5 ta reading va tanlangan miqdorda listening savoli bo‘ladi. Quyi asoslar ham, yuqoriroq darajalar ham tekshiriladi; yakuniy darajani javoblaringiz belgilaydi.</p>
      <div className="space-y-3"><p className="text-sm text-mist-300">Listening savollari</p><Segmented value={String(draft.listening)} onChange={value => setDraft(old => ({ ...old, listening: Number(value) as 5 | 10, test: null, answers: {} }))} options={[{ value: '5', label: '5 ta' }, { value: '10', label: '10 ta' }]} /></div>
      </>}
      {zero && error && <ErrorBox message={error} onRetry={() => void startFromZero()} />}
      <div className="flex flex-wrap gap-3"><Button variant="outline" onClick={() => setStep('profile')}>Orqaga</Button>{zero ? <Button loading={busy} onClick={() => void startFromZero()}>0 dan boshlash</Button> : <Button onClick={() => void prepare()}>AI diagnostikasini boshlash</Button>}</div>
    </Panel>
  </OnboardingLayout>
  if (!draft.test) return <OnboardingLayout current="diagnostic" title="Aralash darajali test tayyorlanmoqda" subtitle="Tanlovingiz boshlang‘ich taxmin. AI yuqoriroq darajalarni ham tekshiradigan uch bo‘lim uchun savollar, o‘qish matni va tinglash audiosini tayyorlaydi. Bu biroz vaqt olishi mumkin.">
    {busy ? <Loading label="Grammatika, Reading va Listening tayyorlanmoqda…" /> : <div className="space-y-4">{error && <ErrorBox message={error} onRetry={() => void prepare()} />}<Button variant="outline" onClick={() => setStep('level')}>Darajaga qaytish</Button></div>}
  </OnboardingLayout>
  return <DiagnosticStep test={draft.test} answers={draft.answers}
    onAnswer={(id, value) => setDraft(old => ({ ...old, answers: { ...old.answers, [String(id)]: value } }))}
    onSubmit={() => void submit()} onBack={() => setStep('level')} submitting={busy} error={error} />
}
