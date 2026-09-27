/**
 * Navigatsiya — 7 ta bo'limning YAGONA ro'yxati.
 *
 * Bu massiv ikki joyda ishlatiladi: chap menyu (`Sidebar`) va marshrutlar
 * (`App.tsx`). Yagona manba bo'lgani uchun yangi bo'lim qo'shish uchun
 * faqat shu yerga yozish kifoya — menyu va router birga yangilanadi.
 *
 * `accent` sinflari Tailwind uchun TO'LIQ yozilgan bo'lishi shart
 * (dinamik qurilgan sinf nomi — masalan `text-${tone}-300` — Tailwind
 * skanerida topilmaydi va uslub jimgina yo'qoladi).
 */

import type { ComponentType, SVGProps } from 'react'

import {
  IconGrammar,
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
  /**
   * Shu bo'limda rejalashtirilgan imkoniyatlar.
   *
   * Hali ko'chirilmagan bo'limlarda sahifa bo'sh o'rin emas — reja shu
   * ro'yxatdan ko'rsatiladi (Phase 3'da shunday kelishilgan). Repetitor
   * bo'limi endi HAQIQIY sahifa (`TutorPage.tsx`), shuning uchun uning
   * ro'yxati bajarilgan ishlarni sanaydi — `ModulePage` faqat qolgan
   * oltitasiga ishlatiladi.
   */
  planned: string[]
}

export const NAV_ITEMS: NavItem[] = [
  {
    path: '/tutor',
    label: 'Repetitor',
    hint: 'AI bilan suhbat va tushuntirish',
    icon: IconTutor,
    accent: 'text-brand-300',
    glow: 'from-brand-500/25',
    planned: [
      'Oqimli (streaming) suhbat va tarixni tiklash',
      'Zaif tomonlarga qarab mashq tuzish',
      'Suhbat ichida interaktiv testlar ([[TEST]] shartnomasi)',
      "Dars bloklari: qoida, misollar, faol eslash ([[LESSON]])",
      'Imtihon sanasigacha bo\'lgan moslashuvchan reja',
    ],
  },
  {
    path: '/speaking',
    label: 'Speaking',
    hint: 'Talaffuz va ravonlik',
    icon: IconSpeaking,
    accent: 'text-rose-300',
    glow: 'from-rose-500/25',
    planned: [
      'Mikrofon orqali javob yozib olish (Whisper)',
      'IELTS Part 1/2/3 savollari bilan mashq',
      'Ravonlik, talaffuz va murakkab tuzilmalar tahlili',
      'AI javobni ovoz bilan qaytarishi (TTS)',
    ],
  },
  {
    path: '/listening',
    label: 'Listening',
    hint: 'Tinglab tushunish, audio bilan',
    icon: IconListening,
    accent: 'text-amber-300',
    glow: 'from-amber-500/25',
    planned: [
      'Matn + savol generatsiyasi va tayyor MP3',
      'Sekin/normal tezlikda qayta tinglash',
      'Skriptni keyin ochish (javobni tekshirgach)',
      'Xatolarni toifalash (comprehension)',
    ],
  },
  {
    path: '/reading',
    label: 'Reading',
    hint: 'Matn ustida ishlash (co-pilot)',
    icon: IconReading,
    accent: 'text-accent-300',
    glow: 'from-accent-500/25',
    planned: [
      "Co-pilot: chapda matn, o'ngda suhbat",
      'TRUE / FALSE / NOT GIVEN va matching headings',
      'Har bir savolga izoh: matnning qayeridan chiqadi',
      'Yuklangan maqolalar keshidan mashq tuzish',
    ],
  },
  {
    path: '/grammar',
    label: 'Grammar',
    hint: 'Zamonlar va gap tuzilishi',
    icon: IconGrammar,
    accent: 'text-emerald-300',
    glow: 'from-emerald-500/25',
    planned: [
      "Ko'nikma bo'yicha moslashuvchan qiyinlik (A2 → C1)",
      'Zamonlar, conditionals, passive, inversion',
      'Xatolar jurnalidan takrorlash mashqlari',
      "Har bir xato uchun o'zbekcha izoh",
    ],
  },
  {
    path: '/vocabulary',
    label: 'Vocabulary',
    hint: "Lug'at banki va takrorlash (SRS)",
    icon: IconVocabulary,
    accent: 'text-violet-300',
    glow: 'from-violet-500/25',
    planned: [
      'So\'z qo\'shish: tarjima, ta\'rif, misol, talaffuz',
      'SM-2 oralig\'i bo\'yicha takrorlash (1 → 3 → … → 180 kun)',
      'Bugun takrorlash kerak bo\'lgan so\'zlar',
      'Collocations va mavzu bo\'yicha guruhlash',
    ],
  },
  {
    path: '/writing',
    label: 'Writing',
    hint: 'Task 1 / Task 2 va mezonlar tahlili',
    icon: IconWriting,
    accent: 'text-sky-300',
    glow: 'from-sky-500/25',
    planned: [
      'Vazifa matnini generatsiya qilish (Task 1 / Task 2)',
      "To'rtta IELTS mezoni bo'yicha alohida band",
      "Mezonlar tarixi: vaqt o'tishi bilan qaysi mezon o'sdi",
      "Tuzatilgan misollar (asl → yaxshilangan + sabab)",
    ],
  },
]

/** Boshlang'ich sahifa — `/` shu yerga yo'naltiradi. */
export const DEFAULT_PATH = '/tutor'

/** Yo'l bo'yicha bo'limni topadi (sarlavha uchun). */
export function findNavItem(path: string): NavItem | undefined {
  // Eng uzun mos keladigan yo'lni olamiz: `/tutor/abc` ham `/tutor` ni
  // topsin, lekin kelajakda `/reading/co-pilot` qo'shilsa, u `/reading`
  // dan ustun turadi.
  return [...NAV_ITEMS]
    .sort((a, b) => b.path.length - a.path.length)
    .find((item) => path === item.path || path.startsWith(`${item.path}/`))
}
