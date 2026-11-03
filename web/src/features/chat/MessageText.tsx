/**
 * Matnni xavfsiz ko'rinishga keltirish (mini-markdown).
 *
 * Model javobi markdown bo'ladi: `**qalin**`, `` `kod` ``, ro'yxatlar.
 * Uni xom matn sifatida ko'rsatsak, ekranda yulduzchalar qolib ketadi
 * va o'qish qiyinlashadi.
 *
 * =============================================================================
 *  NEGA `dangerouslySetInnerHTML` EMAS
 * =============================================================================
 * Model chiqishi — ISHONCHSIZ matn (u foydalanuvchi yozganini ham
 * takrorlashi mumkin). Uni HTML sifatida ichkariga qo'yish XSS eshigini
 * ochadi. Bu yerda esa matn React elementlariga aylantiriladi, ya'ni
 * `innerHTML` umuman ishlatilmaydi: `<script>` oddiy matn bo'lib qoladi.
 *
 * To'liq markdown kerak emas — kerakli qismi shu: qalin, kursiv, kod,
 * ro'yxat va satr ko'chirish.
 */

import type { ReactNode } from 'react'

/** Bir qatordagi belgilar: `**qalin**`, `*kursiv*`, `` `kod` ``. */
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  // Bitta regexp uchta holatni qamraydi — tartib muhim: `**` `*` dan
  // oldin tekshirilishi kerak, aks holda qalin matn kursiv bo'lib
  // qolardi.
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g
  const nodes: ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }

    const token = match[0]
    const key = `${keyPrefix}-${match.index}`

    if (token.startsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-mist-50">
          {token.slice(2, -2)}
        </strong>,
      )
    } else if (token.startsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-ink-950/40 px-1.5 py-0.5 font-mono text-[0.85em] text-accent-300"
        >
          {token.slice(1, -1)}
        </code>,
      )
    } else {
      nodes.push(
        <em key={key} className="text-mist-300 italic">
          {token.slice(1, -1)}
        </em>,
      )
    }

    lastIndex = pattern.lastIndex
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex))
  return nodes
}

/** Ro'yxat belgisi (`- `, `* `, `• `) yoki raqamli (`1. `). */
const BULLET = /^\s*[-*•]\s+(.*)$/
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/

/**
 * Matnni bloklarga ajratib chizadi.
 *
 * Bloklar: paragraf va ro'yxat. Ro'yxat ketma-ket satrlardan yig'iladi —
 * har bir elementni alohida `<li>` qilib, ularni bitta `<ul>` ichiga
 * olish uchun avval guruhlash kerak.
 */
export function MessageText({ text }: { text: string }) {
  const lines = text.split('\n')
  const blocks: ReactNode[] = []

  let listItems: string[] = []
  let listOrdered = false

  function flushList() {
    if (listItems.length === 0) return
    const items = listItems.map((item, index) => (
      <li key={index} className="leading-relaxed">
        {renderInline(item, `li-${blocks.length}-${index}`)}
      </li>
    ))
    blocks.push(
      listOrdered ? (
        <ol key={`list-${blocks.length}`} className="ml-5 list-decimal space-y-1">
          {items}
        </ol>
      ) : (
        <ul key={`list-${blocks.length}`} className="ml-5 list-disc space-y-1">
          {items}
        </ul>
      ),
    )
    listItems = []
  }

  lines.forEach((line, index) => {
    const bullet = BULLET.exec(line)
    const numbered = NUMBERED.exec(line)
    const match = bullet ?? numbered
    const ordered = bullet === null && numbered !== null

    if (match !== null) {
      // Tur almashsa (belgili -> raqamli) — oldingi ro'yxatni yopamiz.
      if (listItems.length > 0 && ordered !== listOrdered) flushList()
      listOrdered = ordered
      listItems.push(match[1] ?? '')
      return
    }

    flushList()

    if (line.trim() === '') return
    blocks.push(
      <p key={`p-${index}`} className="leading-relaxed">
        {renderInline(line, `p-${index}`)}
      </p>,
    )
  })

  flushList()

  return <div className="space-y-2.5 text-sm text-mist-200">{blocks}</div>
}
