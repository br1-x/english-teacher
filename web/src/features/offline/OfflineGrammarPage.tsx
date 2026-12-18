import { useEffect, useState, type ReactNode } from 'react'

// Offline grammar reader. Teaching content only: no questions, drills or answer keys
// are ever shipped in web/public/offline/grammar (see backend/scripts/export_offline_grammar.py).

const BASE = `${import.meta.env.BASE_URL}offline/grammar`

type IndexRow = { id: string; level: string; title: string; order: number }

type Lesson = {
  id: string
  level: string
  title: string
  material?: string
  examples?: string[]
  teaching: {
    objective_uz?: string
    formula?: string
    usage_uz?: string
    explanation_uz?: string
    forms?: { label_uz?: string; pattern?: string; example?: string }[]
    usage_cases_uz?: string[]
    signal_words?: string[]
    examples?: { en?: string; uz?: string; note_uz?: string }[]
    mistakes?: { wrong?: string; right?: string; why_uz?: string }[]
    compare?: { topic?: string; explanation_uz?: string; examples?: { en?: string; uz?: string }[] }
    ielts_tip_uz?: string
  }
}

export function OfflineGrammarPage() {
  const [index, setIndex] = useState<IndexRow[] | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    fetch(`${BASE}/index.json`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status))
        return r.json() as Promise<IndexRow[]>
      })
      .then((rows) => active && setIndex(rows))
      .catch(() => active && setError('Mavzular ro‘yxatini yuklab bo‘lmadi.'))
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!selected) {
      setLesson(null)
      return
    }
    let active = true
    setLesson(null)
    fetch(`${BASE}/${selected}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status))
        return r.json() as Promise<Lesson>
      })
      .then((data) => active && setLesson(data))
      .catch(() => active && setError('Darsni yuklab bo‘lmadi.'))
    return () => {
      active = false
    }
  }, [selected])

  const wrap = 'mx-auto w-full max-w-2xl px-4 py-6 text-[15px] leading-relaxed'

  if (error) return <div className={wrap}><p role="alert">{error}</p></div>
  if (!index) return <div className={wrap}><p>Yuklanmoqda…</p></div>

  if (!selected) {
    const levels = Array.from(new Set(index.map((r) => r.level)))
    return (
      <main className={wrap}>
        <h1 className="mb-4 text-2xl font-semibold">Grammatika darslari (offline)</h1>
        {levels.map((level) => (
          <section key={level} className="mb-6">
            <h2 className="mb-2 text-lg font-semibold">{level}</h2>
            <ul className="space-y-2">
              {index
                .filter((r) => r.level === level)
                .map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(r.id)}
                      className="w-full rounded-lg border border-current/20 px-3 py-2 text-left"
                    >
                      <span className="mr-2 opacity-60">{r.order}.</span>
                      {r.title}
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </main>
    )
  }

  if (!lesson) {
    return (
      <div className={wrap}>
        <BackButton onClick={() => setSelected(null)} />
        <p>Yuklanmoqda…</p>
      </div>
    )
  }

  const t = lesson.teaching
  const paragraphs = (t.explanation_uz ?? '').split(/\n\s*\n/).filter(Boolean)

  return (
    <main className={wrap}>
      <BackButton onClick={() => setSelected(null)} />
      <p className="text-sm opacity-60">{lesson.level}</p>
      <h1 className="mb-3 text-2xl font-semibold">{lesson.title}</h1>

      {t.objective_uz && <Block title="Maqsad"><p>{t.objective_uz}</p></Block>}
      {t.formula && (
        <Block title="Formula">
          <p className="rounded bg-black/5 px-3 py-2 font-mono text-sm dark:bg-white/10">{t.formula}</p>
        </Block>
      )}
      {lesson.material && <Block title="Qisqacha"><p>{lesson.material}</p></Block>}
      {t.usage_uz && <Block title="Qachon ishlatiladi"><p>{t.usage_uz}</p></Block>}

      {paragraphs.length > 0 && (
        <Block title="Tushuntirish">
          {paragraphs.map((p, i) => <p key={i} className="mb-2">{p}</p>)}
        </Block>
      )}

      {t.forms && t.forms.length > 0 && (
        <Block title="Shakllar">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-current/20">
                  <th className="py-1 pr-2">Tur</th>
                  <th className="py-1 pr-2">Tuzilishi</th>
                  <th className="py-1">Misol</th>
                </tr>
              </thead>
              <tbody>
                {t.forms.map((f, i) => (
                  <tr key={i} className="border-b border-current/10 align-top">
                    <td className="py-1 pr-2">{f.label_uz}</td>
                    <td className="py-1 pr-2 font-mono">{f.pattern}</td>
                    <td className="py-1">{f.example}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Block>
      )}

      {t.usage_cases_uz && t.usage_cases_uz.length > 0 && (
        <Block title="Holatlar">
          <ul className="list-disc space-y-1 pl-5">
            {t.usage_cases_uz.map((c, i) => <li key={i}>{c}</li>)}
          </ul>
        </Block>
      )}

      {t.signal_words && t.signal_words.length > 0 && (
        <Block title="Signal so‘zlar">
          <p>{t.signal_words.join(', ')}</p>
        </Block>
      )}

      {t.examples && t.examples.length > 0 && (
        <Block title="Misollar">
          <ul className="space-y-3">
            {t.examples.map((e, i) => (
              <li key={i}>
                <p className="font-medium">{e.en}</p>
                <p className="opacity-80">{e.uz}</p>
                {e.note_uz && <p className="text-sm opacity-60">{e.note_uz}</p>}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {t.mistakes && t.mistakes.length > 0 && (
        <Block title="Ko‘p uchraydigan xatolar">
          <ul className="space-y-3">
            {t.mistakes.map((m, i) => (
              <li key={i}>
                <p><span className="line-through opacity-60">{m.wrong}</span></p>
                <p className="font-medium">{m.right}</p>
                {m.why_uz && <p className="text-sm opacity-70">{m.why_uz}</p>}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {t.compare && (
        <Block title={`Taqqoslash: ${t.compare.topic ?? ''}`}>
          {t.compare.explanation_uz && <p className="mb-2">{t.compare.explanation_uz}</p>}
          <ul className="space-y-2">
            {(t.compare.examples ?? []).map((e, i) => (
              <li key={i}>
                <p className="font-medium">{e.en}</p>
                <p className="opacity-80">{e.uz}</p>
              </li>
            ))}
          </ul>
        </Block>
      )}

      {t.ielts_tip_uz && <Block title="IELTS maslahati"><p>{t.ielts_tip_uz}</p></Block>}
    </main>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mb-4 text-sm underline">
      ← Mavzular ro‘yxati
    </button>
  )
}
