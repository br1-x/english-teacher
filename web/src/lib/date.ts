/**
 * Sana va vaqtni ko'rsatish yordamchilari.
 *
 * `Intl`/`toLocaleString` ishlatilmaydi: brauzerlar orasida o'zbek
 * lokali har xil mavjud va natija kutilmaganda rus yoki ingliz
 * formatida chiqishi mumkin. Bu yerda format QO'LDA yozilgan —
 * natija hamma joyda bir xil.
 */

/** `2026-09-28T14:03:11` -> `28.09.2026 14:03`. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const pad = (value: number) => String(value).padStart(2, '0')
  return (
    `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  )
}

/** `2026-09-28T14:03:11` -> `28.09.2026`. */
export function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`
}

/**
 * Ikki sana orasidagi KALENDAR kunlar farqi.
 *
 * Soat emas, kun hisoblanadi: kechqurun soat 23:00 da "ertaga" deb
 * belgilangan so'z ertasi kuni ertalab "bugun" bo'lishi kerak, "20
 * soatdan keyin" emas.
 */
function calendarDaysBetween(target: Date, now: Date): number {
  const a = new Date(target.getFullYear(), target.getMonth(), target.getDate())
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((a.getTime() - b.getTime()) / 86_400_000)
}

/**
 * Takrorlash sanasini odam tilida yozadi.
 *
 * SRS uchun bu muhim: "2026-10-04" degan sana o'quvchiga hech narsa
 * demaydi, "3 kundan keyin" esa darhol tushunarli.
 */
export function formatDue(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso

  const days = calendarDaysBetween(date, new Date())
  if (days < 0) return `${-days} kun kechikdi`
  if (days === 0) return 'bugun'
  if (days === 1) return 'ertaga'
  return `${days} kundan keyin`
}
