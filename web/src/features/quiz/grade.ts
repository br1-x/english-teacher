/**
 * Javobni tekshirish — `backend/crud.py` dagi `check_answer` ning AYNAN
 * nusxasi (TypeScript'da).
 *
 * =============================================================================
 *  DIQQAT: TAKRORLANGAN MANTIQ (CLAUDE.md)
 * =============================================================================
 * Bu fayl ataylab `backend/crud.check_answer` ni takrorlaydi. Sabab:
 * frontend javobni DARHOL tekshirishi kerak (o'quvchi 3 soniya
 * kutmasligi kerak), backend esa natijani bazaga yozishdan oldin QAYTA
 * tekshiradi (`POST /api/progress/tests`).
 *
 * Shuning uchun ikkalasi BIR XIL qoidalarga bo'ysunishi shart. Bittasi
 * o'zgarsa — ikkinchisi ham o'sha o'zgarishni olishi kerak, aks holda
 * ekrandagi ball bilan bazadagi ball bir-biridan farq qiladi va
 * o'quvchi qaysi biriga ishonishini bilmaydi.
 *
 * Backend manbasi: `backend/crud.py` -> `_normalize`, `_canonical_tfng`,
 * `check_answer`.
 */

/* =============================================================================
 *  Normallashtirish
 * ========================================================================== */

/** Backend `_TFNG_DROP` bilan bir xil: bo'sh joy, qiyalik va apostroflar. */
const TFNG_DROP = /[\s/_-'’ʻ]/g

const TFNG_NOT_GIVEN = new Set([
  'ng',
  'ni',
  'notgiven',
  'noinformation',
  'noinfo',
  'berilmagan',
])
const TFNG_TRUE = new Set(['true', 't', 'yes', 'y', 'correct', 'togri'])
const TFNG_FALSE = new Set(['false', 'f', 'no', 'n', 'incorrect', 'notogri'])

/**
 * Javobni solishtirish uchun normallashtiradi (backend `_normalize`).
 *
 * `drag_drop` javobi obyekt bo'ladi va KALITLAR TARTIBI muhim emas:
 * `{i1: t2, i2: t1}` bilan `{i2: t1, i1: t2}` — bir xil javob. Shu
 * sababli kalitlar saralanadi va `k=v` ko'rinishida birlashtiriladi.
 */
export function normalize(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (Array.isArray(value)) return value.map((item) => String(item)).join('|')
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
    // JS obyekt kalitlari odatda allaqachon tartiblangan, lekin
    // raqamli kalitlar (`"10"`) oldinga o'tadi — shuning uchun ochiq
    // saralash ishlatamiz (Python `sorted()` bilan bir xil natija).
    return entries
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, item]) => `${key}=${String(item)}`)
      .join('|')
  }
  return String(value).trim().toLowerCase()
}

/**
 * True/False/Not Given javobini uchta holatdan biriga keltiradi.
 *
 * Model va o'quvchi bir xil holatni har xil yozadi: "NG", "N/G",
 * "not-given", "berilmagan". Noma'lum qiymat O'ZGARTIRILMASDAN
 * qaytariladi — noto'g'ri normallashtirish to'g'ri javobni "xato" qilib
 * ko'rsatishi mumkin, bu esa o'quvchini chalg'itadi.
 *
 * "ng" tekshiruvi "n" dan OLDIN keladi (Set'da ikkalasi ham bor, lekin
 * kalitlar to'qnashmaydi — `n` ≠ `ng`).
 */
export function canonicalTfng(value: unknown): string {
  const compact = normalize(value).replace(TFNG_DROP, '')
  if (TFNG_NOT_GIVEN.has(compact)) return 'not given'
  if (TFNG_TRUE.has(compact)) return 'true'
  if (TFNG_FALSE.has(compact)) return 'false'
  return normalize(value)
}

/* =============================================================================
 *  Asosiy tekshiruv
 * ========================================================================== */

/**
 * O'quvchi javobini to'g'ri javob bilan solishtiradi.
 *
 * Savol turlari bo'yicha qoidalar:
 *   - `drag_drop` / `matching_headings` — lug'at sifatida (tartib muhim emas)
 *   - `true_false_not_given` — uch holatga keltirilib solishtiriladi
 *   - `short_answer` — kalit so'zlarning ≥60%i topilsa to'g'ri
 *   - qolganlari — matn tengligi (bo'sh joy va harf registriga
 *     e'tibor bermaydi)
 *
 * `multiple_choice` uchun `expected` — variantning AYNAN matni (indeks
 * emas). Buni `_validate_payload` backendda kafolatlaydi.
 */
export function checkAnswer(kind: string, given: unknown, expected: unknown): boolean {
  if (given === null || given === undefined) return false

  if (kind === 'drag_drop' || kind === 'matching_headings') {
    return normalize(given) === normalize(expected)
  }

  if (kind === 'true_false_not_given') {
    return canonicalTfng(given) === canonicalTfng(expected)
  }

  if (kind === 'short_answer') {
    // Kutilgan javob massiv yoki "|" bilan ajratilgan satr bo'lishi mumkin.
    // `String(expected ?? '')` — backend `str(expected)` bilan bir xil:
    // `null` ham "" ga aylanadi va `[].length` 1 bo'ladi, ya'ni nolga
    // bo'lish xavfi yo'q (`Math.max(1, ...)` ham himoya qiladi).
    const keywords =
      Array.isArray(expected) ? expected : String(expected ?? '').split('|')
    const text = normalize(given)
    const hits = keywords.filter((keyword) => text.includes(normalize(keyword))).length
    return hits / Math.max(1, keywords.length) >= 0.6
  }

  // multiple_choice | fill_blank | true_false
  return normalize(given) === normalize(expected)
}
