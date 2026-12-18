/**
 * Suratdan so'zlar — sof yordamchilar (DOM yoki tarmoqqa bog'liq emas).
 *
 * Rasmni kichraytirish va base64 qilish PhotoWords.tsx da (canvas). Bu yerda
 * faqat sinovdan o'tkaziladigan mantiq: so'zni normalizatsiya qilish, tanlash
 * chegarasi (3 ta) va takrorlarni olib tashlash.
 */

/** Bir martada saqlash mumkin bo'lgan so'zlar soni. */
export const PHOTO_WORD_LIMIT = 3

/** Yuboriladigan rasmning eng katta tomoni (px). Backend 2400 gacha qabul qiladi. */
export const PHOTO_MAX_SIDE = 1600

/** Backend bank so'zi uchun eng katta uzunlik (VocabularyCreate.word). */
export const PHOTO_WORD_MAX_LENGTH = 120

const WORD_PATTERN = /^[a-z]+(?:[a-z' -]*[a-z])?$/

/**
 * So'zni saqlashga tayyorlaydi: kichik harf, bo'shliqlarni yig'ish, tipografik
 * apostrofni oddiyga almashtirish. Faqat ingliz harflari, apostrof, defis va
 * bo'shliq qabul qilinadi; boshqa belgili matn `null` qaytaradi (jim tuzatilmaydi).
 */
export function normalizeWord(raw: string): string | null {
  const word = raw
    .replace(/[‘’ʼ`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
  if (word === '' || word.length > PHOTO_WORD_MAX_LENGTH) return null
  return WORD_PATTERN.test(word) ? word : null
}

/**
 * Saqlashdan oldingi ro'yxat: har birini normalizatsiya qiladi, noto'g'rilarini
 * `invalid` ga ajratadi, takrorlarni olib tashlaydi va `limit` bilan cheklaydi.
 */
export function prepareWordsForSave(
  words: readonly string[],
  limit: number = PHOTO_WORD_LIMIT,
): { words: string[]; invalid: string[] } {
  const out: string[] = []
  const invalid: string[] = []
  for (const raw of words) {
    const word = normalizeWord(raw)
    if (word === null) {
      if (raw.trim() !== '') invalid.push(raw)
      continue
    }
    if (out.includes(word)) continue
    if (out.length >= limit) break
    out.push(word)
  }
  return { words: out, invalid }
}

/**
 * Aniqlangan so'z chipiga bosilganda tanlashni almashtiradi.
 * Limit to'lgan bo'lsa, yangi so'z qo'shilmaydi (massiv o'zgarmaydi).
 */
export function toggleWord(selected: readonly string[], word: string, limit: number = PHOTO_WORD_LIMIT): string[] {
  if (selected.includes(word)) return selected.filter((item) => item !== word)
  if (selected.length >= limit) return [...selected]
  return [...selected, word]
}

/** Qo'lda kiritilgan so'zni tanlovga qo'shadi. Xato bo'lsa, sababini qaytaradi. */
export function addManualWord(
  selected: readonly string[],
  raw: string,
  limit: number = PHOTO_WORD_LIMIT,
): { selected: string[]; error: string | null } {
  const word = normalizeWord(raw)
  if (word === null) {
    return { selected: [...selected], error: "Faqat ingliz harflari kiriting (masalan: pizza)." }
  }
  if (selected.includes(word)) return { selected: [...selected], error: null }
  if (selected.length >= limit) {
    return { selected: [...selected], error: `Eng ko'pi bilan ${limit} ta so'z tanlang.` }
  }
  return { selected: [...selected, word], error: null }
}

/**
 * Rasm o'lchamini `maxSide` ichiga sig'diradi (kattalashtirmaydi).
 * Canvas kengligi/balandligi uchun ishlatiladi.
 */
export function scaleToFit(
  width: number,
  height: number,
  maxSide: number = PHOTO_MAX_SIDE,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 }
  const scale = Math.min(1, maxSide / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}
