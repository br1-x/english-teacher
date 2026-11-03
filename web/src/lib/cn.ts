/**
 * `cn` — sinf nomlarini qo'shish.
 *
 * Alohida modul, chunki u deyarli har bir komponentda kerak bo'ladi va
 * uni har faylda qayta yozish (avvalgi holat) bir xil funksiyaning
 * o'nlab nusxasini yaratardi. Xatti-harakati ataylab sodda: `clsx`
 * kabi kutubxona bu yerda o'zini oqlamaydi (bitta shartli qo'shish
 * uchun butun bog'liqlik qo'shish arzimaydi).
 */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}
