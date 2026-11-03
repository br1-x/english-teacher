/**
 * Navigatsiya — 7 ta bo'limning YAGONA ro'yxati.
 *
 * Bu massiv ikki joyda ishlatiladi: chap menyu (`Sidebar`) va marshrutlar
 * (`App.tsx`). Yagona manba bo'lgani uchun yangi bo'lim qo'shish uchun
 * faqat shu yerga yozish kifoya — menyu va router birga yangilanadi.
 *
 * Phase 4 dan boshlab BARCHA bo'limlar haqiqiy sahifa. Ilgari bu yerda
 * `planned` ro'yxati bor edi va u ko'chirilmagan bo'limlar uchun "reja"
 * ko'rsatardi; endi o'sha ro'yxat bajarildi va maydon olib tashlandi.
 * Yo'l -> sahifa bog'lanishi `App.tsx` dagi `PAGES` jadvalida.
 *
 * `accent` sinflari Tailwind uchun TO'LIQ yozilgan bo'lishi shart
 * (dinamik qurilgan sinf nomi — masalan `text-${tone}-300` — Tailwind
 * skanerida topilmaydi va uslub jimgina yo'qoladi).
 */

import type { ComponentType, SVGProps } from 'react'

import {
  IconGrammar,
  IconTarget,
  IconListening,
  IconReading,
  IconSpeaking,
  IconTutor,
  IconVocabulary,
  IconWriting,
} from '../components/icons.tsx'

export interface NavItem {
  /** Marshrut yo'li (`react-router-dom` uchun). */
  path: string
  /** Menyudagi nom. */
  label: string
  /** Bir qatorli izoh — menyuda va sahifa sarlavhasida ko'rinadi. */
  hint: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  /** Faol holatdagi matn rangi. */
  accent: string
  /** Faol holatdagi fon (yumshoq nur). */
  glow: string
}

export const NAV_ITEMS: NavItem[] = [
  {
    path: '/today',
    label: 'Bugun',
    hint: 'Shaxsiy reja va bugungi mashg‘ulotlar',
    icon: IconTarget,
    accent: 'text-brand-300',
    glow: 'from-brand-500/25',
  },
  {
    path: '/tutor',
    label: 'Repetitor',
    hint: 'AI bilan suhbat va tushuntirish',
    icon: IconTutor,
    accent: 'text-brand-300',
    glow: 'from-brand-500/25',
  },
  {
    path: '/speaking',
    label: 'Speaking',
    hint: 'Talaffuz va ravonlik',
    icon: IconSpeaking,
    accent: 'text-rose-300',
    glow: 'from-rose-500/25',
  },
  {
    path: '/listening',
    label: 'Listening',
    hint: 'Tinglab tushunish, audio bilan',
    icon: IconListening,
    accent: 'text-amber-300',
    glow: 'from-amber-500/25',
  },
  {
    path: '/reading',
    label: 'Reading',
    hint: 'Matn ustida ishlash (co-pilot)',
    icon: IconReading,
    accent: 'text-accent-300',
    glow: 'from-accent-500/25',
  },
  {
    path: '/grammar',
    label: 'Grammar',
    hint: 'Zamonlar va gap tuzilishi',
    icon: IconGrammar,
    accent: 'text-emerald-300',
    glow: 'from-emerald-500/25',
  },
  {
    path: '/vocabulary',
    label: 'Vocabulary',
    hint: 'Kunlik 20 ta so‘z, yozish va takrorlash',
    icon: IconVocabulary,
    accent: 'text-violet-300',
    glow: 'from-violet-500/25',
  },
  {
    path: '/writing',
    label: 'Writing',
    hint: 'Task 1 / Task 2 va mezonlar tahlili',
    icon: IconWriting,
    accent: 'text-sky-300',
    glow: 'from-sky-500/25',
  },
  { path: '/profile', label: 'Profil', hint: 'Maqsad, kunlik vaqt va diagnostika', icon: IconTarget, accent: 'text-brand-300', glow: 'from-brand-500/25' },
]

/** Boshlang'ich sahifa — `/` shu yerga yo'naltiradi. */
export const DEFAULT_PATH = '/today'

/** Yo'l bo'yicha bo'limni topadi (sarlavha uchun). */
export function findNavItem(path: string): NavItem | undefined {
  // Eng uzun mos keladigan yo'lni olamiz: `/tutor/abc` ham `/tutor` ni
  // topsin, lekin kelajakda `/reading/co-pilot` qo'shilsa, u `/reading`
  // dan ustun turadi.
  return [...NAV_ITEMS]
    .sort((a, b) => b.path.length - a.path.length)
    .find((item) => path === item.path || path.startsWith(`${item.path}/`))
}
