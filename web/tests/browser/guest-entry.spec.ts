import { test, expect, type Page } from '@playwright/test'
import { GUEST_LESSONS } from '../../src/features/guest/lessons.ts'
import { GUEST_PROGRESS_KEY } from '../../src/features/guest/progress.ts'
import { BROKER_UPDATE } from '../../src/features/guest/broker.ts'

const origin = 'http://127.0.0.1:4183'
const seed = JSON.stringify({ version: 1, lessons: { 'tabiiy-inglizcha': { step: 3, choice: null, completed: true } } })
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

test.beforeEach(async ({ context }) => {
  // Every API is stubbed and every non-local request blocked: no production contact.
  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 401, json: { detail: 'signed out' } })
    if (url.origin === 'https://selfeng.app') {
      const response = await context.request.get(origin + url.pathname + url.search)
      return route.fulfill({ response })
    }
    if (url.origin === origin) return route.continue()
    return route.abort()
  })
})

test('root opens all four lessons; each completion shares a question, broker builds a factual update', async ({ page }, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (data: ShareData) => { (window as any).__shared = data } })
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { (window as any).__copied = text } } })
  })
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Bepul darsni boshlash' })).toBeVisible()
  await expect(page.locator('.guest-lesson-card')).toHaveCount(4)
  await noOverflow(page)
  for (const lesson of GUEST_LESSONS) {
    await page.locator(`.guest-lesson-card[href="/free/${lesson.id}"]`).click()
    for (let index = 0; index < lesson.steps.length; index++) {
      const step = lesson.steps[index]!
      await expect(page.getByRole('heading', { name: step.prompt, exact: true })).toBeVisible()
      if (step.builder) {
        for (let part = 0; part < step.builder.length; part++) {
          const spec = step.builder[part]!
          const group = page.locator('.guest-builder fieldset').nth(part)
          await group.getByRole('button').nth((spec.answer + 1) % 3).click()
          await expect(group.getByRole('status')).toContainText('Boshqa variantni sinang')
          await group.getByRole('button').nth(spec.answer).click()
          await expect(group.getByRole('status')).toContainText('To‘g‘ri')
        }
        await page.getByRole('button', { name: 'Matnni nusxalash' }).click()
        expect(await page.evaluate(() => (window as any).__copied)).toBe(BROKER_UPDATE)
        await page.screenshot({ path: testInfo.outputPath('broker-builder.png'), fullPage: true })
      } else {
        if (index === 0) {
          await page.locator('.guest-choice').nth((step.answer + 1) % 3).click()
          await page.reload()
          await page.getByRole('button', { name: 'Qayta urinish' }).click()
        }
        await page.locator('.guest-choice').nth(step.answer).click()
      }
      await expect(page.getByRole('heading', { name: 'Ha, aynan shunday!' })).toBeVisible()
      await noOverflow(page)
      await page.getByRole('button', { name: index === 2 ? 'Darsni yakunlash' : 'Keyingi qadam' }).click()
    }
    await expect(page.getByRole('heading', { name: 'Bitta qadam oldinga.' })).toBeVisible()
    await page.getByRole('button', { name: /Shu savolni ulashish/ }).click()
    const shared = await page.evaluate(() => (window as any).__shared)
    expect(shared.url).toBe(`https://selfeng.app/question/${lesson.id}/${lesson.steps[0]!.id}`)
    expect(shared.text).toBe(lesson.steps[0]!.prompt)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Bitta qadam oldinga.' })).toBeVisible()
    await noOverflow(page)
    await page.getByRole('link', { name: '← Barcha bepul darslar', exact: true }).click()
  }
  await expect(page.getByText('4 / 4 dars tugallangan', { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('fresh canonical shared link is answerable and never reads or changes lesson progress', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(({ key, value }) => {
    localStorage.setItem(key, value)
    const getItem = Storage.prototype.getItem
    ;(window as any).__guestReads = 0
    Storage.prototype.getItem = function (name) {
      if (name === key) (window as any).__guestReads++
      return getItem.call(this, name)
    }
  }, { key: GUEST_PROGRESS_KEY, value: seed })
  await page.goto('https://selfeng.app/question/mehmonxonada/bron')
  await expect(page.getByRole('heading', { name: 'Resepsionistga nima deysiz?' })).toBeVisible()
  await page.locator('.guest-choice').nth(1).click()
  await expect(page.getByRole('button', { name: 'Qayta urinish' })).toBeVisible()
  await page.getByRole('button', { name: 'Qayta urinish' }).click()
  await page.locator('.guest-choice').nth(0).click()
  await expect(page.getByRole('heading', { name: 'Ha, aynan shunday!' })).toBeVisible()
  expect(await page.evaluate(() => (window as any).__guestReads)).toBe(0)
  expect(await page.evaluate(key => localStorage.getItem(key), GUEST_PROGRESS_KEY)).toBe(seed)
  await page.getByRole('button', { name: 'Yana sinab ko‘rish' }).click()
  expect(await page.locator('.guest-choice:enabled').count()).toBe(3)
  await noOverflow(page)
  expect(errors).toEqual([])
})

test('shared question also works in a completely empty browser; invalid IDs stay public', async ({ page }) => {
  await page.goto('https://selfeng.app/question/kuchliroq-javob/sabab')
  await page.locator('.guest-choice').nth(1).click()
  await expect(page.getByRole('heading', { name: 'Ha, aynan shunday!' })).toBeVisible()
  expect(await page.evaluate(key => localStorage.getItem(key), GUEST_PROGRESS_KEY)).toBeNull()
  for (const path of ['/question/missing/bron', '/question/mehmonxonada/menga-maqul', '/question/too-short']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: 'Savol topilmadi.' })).toBeVisible()
    await expect(page.getByRole('link', { name: '← Barcha bepul darslar' })).toBeVisible()
    await noOverflow(page)
  }
})

test('share cancellation, clipboard fallback and manual copy are honest and do not navigate externally', async ({ page }) => {
  await page.addInitScript(({ key, value }) => {
    localStorage.setItem(key, value)
    Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { throw new DOMException('cancelled', 'AbortError') } })
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { (window as any).__copied = text } } })
  }, { key: GUEST_PROGRESS_KEY, value: seed })
  await page.goto('/free/tabiiy-inglizcha')
  const button = page.getByRole('button', { name: /Shu savolni ulashish/ })
  await button.click()
  await expect(page.getByText('Ulashish bekor qilindi.', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => (window as any).__copied)).toBeUndefined()
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }))
  await button.click()
  await expect(page.getByText('Savol va havola nusxalandi.', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => (window as any).__copied)).toContain('https://selfeng.app/question/tabiiy-inglizcha/menga-maqul')
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('denied') } }, configurable: true })
    document.execCommand = () => false
  })
  await button.click()
  await expect(page.getByRole('textbox', { name: 'Savolning ochiq havolasi' })).toHaveValue('https://selfeng.app/question/tabiiy-inglizcha/menga-maqul')
  await expect(page.getByText(/Nusxalash ishlamadi/)).toBeVisible()
  await noOverflow(page)
})

test('actual local audio plays normal first, then only the slow phrase; stopping and route cleanup work', async ({ page }, testInfo) => {
  await page.goto('/')
  await page.getByRole('link', { name: /Nega eshitmadim/ }).click()
  await expect(page.getByRole('heading', { name: 'Nega eshitmadim?' })).toBeVisible()
  await expect(page.locator('.guest-choice')).toHaveCount(0)
  await expect(page.locator('mark')).toHaveCount(0)
  await page.getByRole('button', { name: 'Tabiiy tezlikda tinglash' }).click()
  await page.getByRole('button', { name: 'To‘xtatish', exact: true }).click()
  await expect(page.locator('.guest-choice')).toHaveCount(0)
  await page.getByRole('button', { name: 'Tabiiy tezlikda tinglash' }).click()
  await expect(page.getByRole('heading', { name: 'Gap boshida qaysi ikki so‘z aytildi?' })).toBeVisible({ timeout: 10_000 })
  const normal = await page.locator('audio').nth(0).evaluate(audio => ({ duration: (audio as HTMLAudioElement).duration, ended: (audio as HTMLAudioElement).ended, rate: (audio as HTMLAudioElement).playbackRate }))
  expect(normal.duration).toBeGreaterThan(2)
  expect(normal.ended).toBe(true)
  expect(normal.rate).toBe(1)
  await page.locator('.guest-choice').nth(1).click()
  await page.getByRole('button', { name: 'Matn va izohni ochish' }).click()
  await expect(page.locator('mark')).toHaveText('Did you')
  await page.screenshot({ path: testInfo.outputPath('connected-speech.png'), fullPage: true })
  await page.getByRole('button', { name: 'Faqat “did you”ni sekin tinglash' }).click()
  await expect.poll(() => page.locator('audio').nth(1).evaluate(audio => !(audio as HTMLAudioElement).paused)).toBe(true)
  const phrase = await page.locator('audio').nth(1).evaluate(audio => ({ src: (audio as HTMLAudioElement).currentSrc, rate: (audio as HTMLAudioElement).playbackRate }))
  expect(phrase.src).toContain('did-you-slow-v1.mp3')
  expect(phrase.rate).toBe(1)
  expect(await page.locator('audio').nth(0).evaluate(audio => (audio as HTMLAudioElement).paused)).toBe(true)
  await page.getByRole('button', { name: 'Tabiiy tezlikda tinglash' }).click()
  expect(await page.locator('audio').nth(1).evaluate(audio => (audio as HTMLAudioElement).paused)).toBe(true)
  await page.evaluate(() => { (window as any).__oldAudio = document.querySelector('audio') })
  await page.getByRole('link', { name: '← Barcha bepul darslar', exact: true }).click()
  expect(await page.evaluate(() => (window as any).__oldAudio.paused)).toBe(true)
  expect(await page.evaluate(key => localStorage.getItem(key), GUEST_PROGRESS_KEY)).toBeNull()
})

test('failed audio offers a text path without trapping the learner', async ({ page, context }) => {
  await context.route('**/guest-audio/**', route => route.abort())
  await page.goto('/free/nega-eshitmadim')
  await page.getByRole('button', { name: 'Tabiiy tezlikda tinglash' }).click()
  await expect(page.getByRole('alert')).toContainText('Audio ijro etilmadi')
  await page.getByRole('button', { name: 'Ovozsiz, matn bilan davom etish' }).click()
  await expect(page.locator('mark')).toHaveText('Did you')
  await page.locator('.guest-choice').nth(1).click()
  await expect(page.getByRole('heading', { name: 'Ha, aynan shunday!' })).toBeVisible()
  await noOverflow(page)
})

test('private routes still need login and existing account onboarding still opens', async ({ page, context }) => {
  await page.goto('/grammar')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('textbox', { name: 'Login', exact: true })).toBeVisible()
  await context.route('**/api/auth/me', route => route.fulfill({ json: { id: 7, name: 'Guest smoke', username: 'smoke', is_admin: false } }))
  await context.route('**/api/onboarding/status', route => route.fulfill({ json: { completed: false } }))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'O‘quvchi profilini yarating' })).toBeVisible()
  await expect(page.locator('.guest')).toHaveCount(0)
  await context.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname
    return route.fulfill(path === '/api/auth/me' ? { json: { id: 7, name: 'Guest smoke', username: 'smoke', is_admin: false } } : path === '/api/onboarding/status' ? { json: { completed: true } } : { status: 503, json: { detail: 'test stub' } })
  })
  await page.goto('/learn/writing')
  await expect(page.locator('#main-content')).toBeVisible()
  await expect(page.getByRole('heading', { name: /Writing/ }).first()).toBeVisible()
  await expect(page.locator('.guest')).toHaveCount(0)
})
