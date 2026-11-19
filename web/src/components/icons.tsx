/**
 * Ikonalar — qo'lda yozilgan inline SVG.
 *
 * Nega `lucide-react` kabi paket emas? Ilova to'liq lokal ishlashi kerak
 * va har bir qo'shimcha bog'liqlik Docker build'ini ham, `npm ci` ni ham
 * sekinlashtiradi. Bu yerdagi 20 ta ikona uchun bitta paket ortiqcha.
 *
 * Uslub YAGONA bo'lishi kerak (aks holda menyu "yig'ilgan" ko'rinmaydi):
 *   - 24x24 ko'rinish maydoni
 *   - `stroke="currentColor"` — rangni ota-elementdan oladi
 *   - 1.75 qalinlik, yumaloq uchlar
 * Shuning uchun hammasi `Icon` qobig'i orqali chiziladi.
 */

import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

/** Umumiy qobiq — barcha ikonalar shu orqali chiziladi (uslub bir xil bo'lsin). */
function Icon({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  )
}

/* =============================================================================
 *  Bo'limlar (sidebar)
 * ========================================================================== */

/** Repetitor — bitiruv qalpog'i. */
export function IconTutor(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 4 2 9l10 5 10-5-10-5Z" />
      <path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5" />
      <path d="M22 9v5" />
    </Icon>
  )
}

/** Listening — quloqchin. */
export function IconListening(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
      <path d="M4 14h2.5a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5Z" />
      <path d="M20 14h-2.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1H19a1 1 0 0 0 1-1v-5Z" />
    </Icon>
  )
}

/** Reading — ochiq kitob. */
export function IconReading(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 6.5C10.5 5 8.5 4.5 5.5 4.5A1.5 1.5 0 0 0 4 6v11.5a1.5 1.5 0 0 0 1.5 1.5c3 0 5 .5 6.5 2 1.5-1.5 3.5-2 6.5-2a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5c-3 0-5 .5-6.5 2Z" />
      <path d="M12 6.5v15" />
    </Icon>
  )
}

/** Grammar — "A" harfi va tag chizig'i. */
export function IconGrammar(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 18 12 5l6 13" />
      <path d="M8.5 13.5h7" />
      <path d="M5 21.5h14" />
    </Icon>
  )
}

/** Vocabulary — ustma-ust kartochkalar (flashcard). */
export function IconVocabulary(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="7" width="14" height="14" rx="2.5" />
      <path d="M7 4.5h11A2.5 2.5 0 0 1 20.5 7v11" />
      <path d="M7 12.5h6" />
      <path d="M7 16.5h4" />
    </Icon>
  )
}

/** Writing — qalam va chiziq. */
export function IconWriting(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
      <path d="M14.5 5.5l3 3" />
      <path d="M4 22h16" />
    </Icon>
  )
}

/* =============================================================================
 *  Interfeys
 * ========================================================================== */

/** Streak — olov. */
export function IconFlame(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 2.5c2.5 3 5.5 5.5 5.5 9.5a5.5 5.5 0 0 1-11 0c0-1.8.8-3.2 1.8-4.4" />
      <path d="M12 21a3 3 0 0 0 3-3c0-1.5-1-2.4-1.8-3.3-.5.9-1.2 1.3-1.7 1.3-.8 0-1.5-.7-1.5-1.7-1 1-1.5 2-1.5 3.2A3 3 0 0 0 12 21Z" />
    </Icon>
  )
}

/** Maqsad — nishon. */
export function IconTarget(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </Icon>
  )
}

/** Vaqt / kunlik me'yor. */
export function IconClock(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Icon>
  )
}

/** Tasdiqlangan qadam / to'g'ri javob. */
export function IconCheck(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m4.5 12.5 5 5 10-11" />
    </Icon>
  )
}

/** Xato / noto'g'ri javob. */
export function IconClose(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Icon>
  )
}

/** Ogohlantirish. */
export function IconWarning(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M10.3 3.9 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4.5" />
      <path d="M12 17.2h.01" />
    </Icon>
  )
}

/** Yuklanmoqda — aylanadigan yoy (`animate-spin` bilan ishlatiladi). */
export function IconSpinner(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5" />
    </Icon>
  )
}

/** Keyingi qadam — o'ngga o'q. */
export function IconArrowRight(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4.5 12h15" />
      <path d="m13.5 6 6 6-6 6" />
    </Icon>
  )
}

/** Orqaga — chapga o'q. */
export function IconArrowLeft(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M19.5 12h-15" />
      <path d="m10.5 18-6-6 6-6" />
    </Icon>
  )
}

/** Yangilash / qayta urinish. */
export function IconRefresh(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1" />
      <path d="M20.5 4.5V10H15" />
    </Icon>
  )
}

/** Yorqinlik / AI belgisi — uchqun. */
export function IconSparkle(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3L14 9.5 20.5 11 14 12.5 12 19 10 12.5 3.5 11 10 9.5Z" />
      <path d="M19 4v2.5M17.75 5.25h2.5" />
    </Icon>
  )
}

/** Menyu ochish/yopish (mobil). */
export function IconMenu(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </Icon>
  )
}

/** Diagramma — taraqqiyot ko'rsatkichlari (ustunli + trend chizig'i). */
export function IconChart(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 20V4" />
      <path d="M4 20h16" />
      <path d="M8 20v-6" />
      <path d="M13 20V9" />
      <path d="M18 20v-7" />
      <path d="M8 14l5-5 5 2" strokeDasharray="1.5 1.5" />
    </Icon>
  )
}

/** O'sish chizig'i — band dinamikasi. */
export function IconTrendUp(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 18L9.5 11.5l4.5 3.5L20 7" />
      <path d="M15.5 7H20v4.5" />
    </Icon>
  )
}

/* =============================================================================
 *  Ovoz va media
 * ========================================================================== */

/** Ijro etish (pleyer). */
export function IconPlay(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M7 4.5v15l12-7.5Z" />
    </Icon>
  )
}

/** To'xtatib turish (pleyer). */
export function IconPause(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9 4.5v15M15 4.5v15" />
    </Icon>
  )
}

/** To'xtatish — yozib olishni ham, ijroni ham to'xtatadi. */
export function IconStop(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="6" y="6" width="12" height="12" rx="2.5" />
    </Icon>
  )
}

/** Ovoz / dinamik — matnni tinglash. */
export function IconSpeaker(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 9.5h3l4-3.5v12l-4-3.5H4Z" />
      <path d="M15 9a4 4 0 0 1 0 6" />
      <path d="M17.5 6.5a7.5 7.5 0 0 1 0 11" />
    </Icon>
  )
}

/* =============================================================================
 *  Amallar
 * ========================================================================== */

/** Qo'shish. */
export function IconPlus(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  )
}

/** O'chirish (savat). */
export function IconTrash(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 7h16" />
      <path d="M9.5 7V5.5a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5V7" />
      <path d="M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12" />
    </Icon>
  )
}

/** Tarix / vaqt bo'yicha ro'yxat. */
export function IconHistory(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
      <path d="M3.5 4.5V10H9" />
      <path d="M12 8v4.5l3 2" />
    </Icon>
  )
}

/** Maslahat / g'oya — "Yordam" tugmasi uchun. */
export function IconLightbulb(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9 17.5a6 6 0 1 1 6 0v2a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 9 19.5Z" />
      <path d="M9.5 17.5h5" />
    </Icon>
  )
}

/** Kitob — skriptni ochish / o'qish matni. */
export function IconBook(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10a2 2 0 0 1 2 2v13a1.5 1.5 0 0 0-1.5-1.5H4Z" />
      <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H14a2 2 0 0 0-2 2v13a1.5 1.5 0 0 1 1.5-1.5H20Z" />
    </Icon>
  )
}

/** Ko'z — yashirilganini ko'rsatish (skript, javob). */
export function IconEye(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </Icon>
  )
}

/** Qulf — javobdan keyin ochiladigan blok. */
export function IconLock(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </Icon>
  )
}

/** Foydalanuvchi profili — aylana inson. */
export function IconPerson(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
    </Icon>
  )
}

/** Chiqish — eshikdan o'q. */
export function IconLogOut(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <path d="M10 17l5-5-5-5" />
      <path d="M15 12H3" />
    </Icon>
  )
}

/** Quyosh — yorug' tema. */
export function IconSun(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
    </Icon>
  )
}

/** Oy — qorong'i tema. */
export function IconMoon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M20.5 14a8.5 8.5 0 0 1-10.5-10.5A8.5 8.5 0 1 0 20.5 14Z" />
    </Icon>
  )
}

/** Tahrirlash — qalam uchburchak. */
export function IconEdit(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4Z" />
    </Icon>
  )
}

/** Nishon — maqsad/goal. */
export function IconGoal(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 2v4m0 12v4M2 12h4m12 0h4" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </Icon>
  )
}

/** Ogohlantirish doirasi — uchburchakdan farqli, "e'tibor bering" ohangi. */
export function IconAlertCircle(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.75v5" />
      <path d="M12 16.25h.01" />
    </Icon>
  )
}
