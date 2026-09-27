/**
 * Bo'lim sahifasi — hali ko'chirilmagan olti bo'lim uchun.
 *
 * Repetitor bo'limi endi HAQIQIY sahifa (`TutorPage.tsx`), bu yerga
 * faqat Speaking, Listening, Reading, Grammar, Vocabulary va Writing
 * tushadi. Ular navbatda: har biri `features/` dagi umumiy dvigateldan
 * (suhbat oqimi, test kartochkasi, dars kartochkasi) quriladi, shuning
 * uchun ular alohida-alohida ko'chiriladi.
 *
 * Bu "TODO" ekrani EMAS. Har bir bo'lim uchun kelishilgan imkoniyatlar
 * ro'yxati (`app/nav.ts` dagi `planned`) ko'rsatiladi, va pastda eski
 * UI'ga havola turadi — u hozir ham ishlaydi (frontend/app.js).
 *
 * Nega shunday? Bo'sh sahifa "buzilgan" taassurotini beradi, "tez
 * orada" degan yozuv esa hech narsa aytmaydi. Reja ro'yxati esa
 * foydalanuvchiga nima kutayotganini aniq ko'rsatadi.
 */

import type { NavItem } from '../app/nav.ts'
import { IconArrowRight, IconSparkle } from '../components/icons.tsx'
import { Panel, SectionTitle } from '../components/ui.tsx'

export function ModulePage({ item }: { item: NavItem }) {
  const Icon = item.icon

  return (
    <div className="animate-rise space-y-6">
      <Panel className="overflow-hidden">
        <div className={`bg-linear-to-br ${item.glow} to-transparent p-6 lg:p-8`}>
          <div className="flex items-start gap-4">
            <span
              className={`grid size-12 shrink-0 place-items-center rounded-2xl
                bg-white/5 ${item.accent}`}
            >
              <Icon className="size-6" />
            </span>
            <div className="min-w-0">
              <h2 className="text-xl font-semibold tracking-tight text-mist-50">
                {item.label}
              </h2>
              <p className="mt-1 text-sm text-mist-400">{item.hint}</p>
              <p
                className="mt-3 inline-flex items-center gap-1.5 rounded-full
                  bg-white/5 px-3 py-1 text-xs text-mist-400"
              >
                <IconSparkle className="size-3.5" />
                Ko'chirilmoqda — Repetitor bo'limi tayyor
              </p>
            </div>
          </div>
        </div>
      </Panel>

      <Panel className="p-6">
        <SectionTitle
          title="Rejalashtirilgan imkoniyatlar"
          subtitle="Bu bo'lim shu ishlarni bajaradi."
        />
        <ul className="mt-5 space-y-3">
          {item.planned.map((feature) => (
            <li key={feature} className="flex items-start gap-3">
              <span
                className="mt-1.5 size-1.5 shrink-0 rounded-full bg-current opacity-60"
                aria-hidden="true"
              />
              <span className="text-sm leading-relaxed text-mist-200">
                {feature}
              </span>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel className="p-6">
        <SectionTitle
          title="Hozir nima ishlaydi?"
          subtitle="Backend tayyor — bu bo'limning API'si allaqachon mavjud."
        />
        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href="/docs"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10
              px-4 py-2.5 text-sm text-mist-200 transition
              hover:border-white/20 hover:bg-white/5"
          >
            API hujjati (/docs)
            <IconArrowRight className="size-4" />
          </a>
          <a
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10
              px-4 py-2.5 text-sm text-mist-200 transition
              hover:border-white/20 hover:bg-white/5"
          >
            Eski UI (hali ham ishlaydi)
            <IconArrowRight className="size-4" />
          </a>
        </div>
      </Panel>
    </div>
  )
}
