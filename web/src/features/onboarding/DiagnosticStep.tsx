/** Server-graded placement, one question at a time with explicit uncertainty. */
import { useState } from 'react'
import type { DiagnosticTest } from '../../api/client.ts'
import { Button, ErrorBox, FIELD_CLASS, Panel } from '../../components/ui.tsx'
import { AnswerChoices, QuestionMap } from '../../components/LearningUI.tsx'
import { OnboardingLayout } from './OnboardingLayout.tsx'
import { AudioPlayer } from '../listening/AudioPlayer.tsx'

const UNKNOWN = '__unknown__'

export function DiagnosticStep({ test, answers, onAnswer, onSubmit, onBack, submitting, error }: {
  test: DiagnosticTest; answers: Record<string, string>; onAnswer: (questionId: number, value: string) => void
  onSubmit: () => void; onBack: () => void; submitting: boolean; error: string | null
}) {
  const [sectionIndex, setSectionIndex] = useState(0)
  const [questionIndex, setQuestionIndex] = useState(0)
  const section = test.sections[sectionIndex]
  const question = section?.questions[questionIndex]
  const all = test.sections.flatMap(item => item.questions)
  const answered = all.filter(item => Boolean(answers[String(item.id)]?.trim())).length
  const uncertain = all.filter(item => answers[String(item.id)] === UNKNOWN).length
  const isLast = sectionIndex === test.sections.length - 1
  function changeSection(index: number) { setSectionIndex(index); setQuestionIndex(0) }
  function next() {
    if (!section) return
    if (questionIndex < section.questions.length - 1) setQuestionIndex(index => index + 1)
    else if (!isLast) changeSection(sectionIndex + 1)
  }
  if (!section || !question) return <OnboardingLayout current="diagnostic" title="Test yuklanmadi"><ErrorBox message="Diagnostika savollari topilmadi." onRetry={onBack} retryLabel="Orqaga qaytish" /></OnboardingLayout>
  const value = answers[String(question.id)] || ''
  const remaining = section.questions.filter(item => !answers[String(item.id)]?.trim()).length
  return <OnboardingLayout current="diagnostic" title="Haqiqiy darajangizdan boshlaymiz" subtitle="Bu imtihon emas. Oson va qiyin savollar aralash keladi. Bilmagan savolingizda «Bilmayman» ni tanlang — bu sizga mos dars topishga yordam beradi."
    footer={<><div><p className="text-xs text-mist-400">{answered}/{all.length} savol ko‘rib chiqildi{uncertain > 0 && ` · ${uncertain} ta «Bilmayman»`}</p><div role="progressbar" aria-label="Diagnostika jarayoni" aria-valuemin={0} aria-valuemax={all.length} aria-valuenow={answered} className="mt-2 h-1.5 w-40 overflow-hidden rounded-full bg-mist-50/10 sm:w-64"><div className="h-full bg-brand-400 transition-all" style={{ width: `${all.length ? answered / all.length * 100 : 0}%` }} /></div></div><div className="flex flex-wrap gap-2"><Button variant="ghost" disabled={submitting} onClick={onBack}>Sozlamalarga qaytish</Button><Button disabled={answered < all.length} loading={submitting} onClick={onSubmit}>Natijamni ko‘rish →</Button></div></>}>
    <div className="space-y-5">
      {error && <ErrorBox message={error} />}
      <nav className="diagnostic-tabs" aria-label="Diagnostika bo‘limlari">{test.sections.map((item, index) => {
        const count = item.questions.filter(q => Boolean(answers[String(q.id)]?.trim())).length
        return <button type="button" key={item.skill} disabled={submitting} aria-current={index === sectionIndex ? 'step' : undefined} onClick={() => changeSection(index)}><span className="eyebrow">0{index + 1}</span><strong>{item.title_uz}</strong><span>{count}/{item.questions.length} savol {count === item.questions.length ? '✓' : ''}</span></button>
      })}</nav>
      {section.skill === 'listening' && test.listening_audio_url && <AudioPlayer src={test.listening_audio_url} title="Avval audioni tinglang. Istalgan payt qayta tinglashingiz mumkin." />}
      <div className={`grid items-start gap-5 ${section.skill === 'reading' ? 'lg:grid-cols-2' : ''}`}>
        {section.skill === 'reading' && <Panel className="p-5 sm:p-7 lg:sticky lg:top-24"><p className="eyebrow text-brand-300">O‘qish matni</p><div className="reading-text mt-4 max-h-[50vh] space-y-4 overflow-y-auto pr-2 text-mist-200">{test.reading_passage.split('\n\n').filter(p => p.trim()).map((p, index) => <p key={index}>{p}</p>)}</div><p className="mt-4 text-xs text-mist-500">Javobni shu matndan izlang.</p></Panel>}
        <Panel className="space-y-6 p-5 sm:p-8"><div className="flex items-center justify-between gap-3"><p className="eyebrow text-brand-300">{section.title_uz}</p><p className="text-xs text-mist-500">{questionIndex + 1} / {section.questions.length}-savol</p></div>
          {question.options.length > 0 ? <AnswerChoices id={`diagnostic-${question.id}`} prompt={question.prompt} options={question.options} value={value} onChange={answer => onAnswer(question.id, answer)} disabled={submitting} /> : <label className="block space-y-4 text-lg text-mist-100"><span>{question.prompt}</span><input aria-label="Javobingiz" value={value === UNKNOWN ? '' : value} disabled={submitting} onChange={event => onAnswer(question.id, event.target.value)} autoComplete="off" spellCheck={false} placeholder="Javobni yozing…" className={FIELD_CLASS} /></label>}
          <button type="button" disabled={submitting} aria-pressed={value === UNKNOWN} onClick={() => onAnswer(question.id, UNKNOWN)} className={`w-full rounded-xl border border-dashed px-4 py-3 text-left text-sm transition ${value === UNKNOWN ? 'border-warn-400 bg-warn-500/10 text-warn-400' : 'border-line/20 text-mist-500 hover:border-line/40'}`}>Bilmayman — buni o‘rganmoqchiman{value === UNKNOWN ? ' ✓' : ''}</button>
          <div className="flex flex-wrap justify-between gap-3 border-t border-line/10 pt-5"><Button variant="ghost" disabled={submitting || (sectionIndex === 0 && questionIndex === 0)} onClick={() => { if (questionIndex > 0) setQuestionIndex(index => index - 1); else { setSectionIndex(index => index - 1); setQuestionIndex(test.sections[sectionIndex - 1]!.questions.length - 1) } }}>← Oldingi</Button>{questionIndex < section.questions.length - 1 || !isLast ? <Button disabled={submitting} onClick={next}>{questionIndex === section.questions.length - 1 ? 'Keyingi bo‘lim' : 'Keyingi savol'} →</Button> : <Button disabled={answered < all.length} loading={submitting} onClick={onSubmit}>Darajani aniqlash</Button>}</div>
        </Panel>
      </div>
      <Panel className="space-y-4 p-5"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm font-medium text-mist-200">{section.title_uz}: savollar xaritasi</p><span className="text-xs text-mist-500">{remaining > 0 ? `${remaining} ta savol hali ko‘rib chiqilmagan` : 'Bu bo‘lim to‘liq ko‘rib chiqildi ✓'}</span></div><QuestionMap count={section.questions.length} current={questionIndex} answered={index => Boolean(answers[String(section.questions[index]!.id)]?.trim())} onSelect={index => { if (!submitting) setQuestionIndex(index) }} /><p className="text-xs leading-6 text-mist-500">Javoblar shu brauzer sessiyasida saqlanadi. Yakunlashdan oldin istalgan savolga qaytishingiz mumkin.</p></Panel>
    </div>
  </OnboardingLayout>
}
