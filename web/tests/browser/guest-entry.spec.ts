import { test, expect, type Page } from '@playwright/test'

const origin = 'http://127.0.0.1:4183'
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

test('landing lists real A1 grammar topics and shadowing sets; grammar page shows teaching without answer buttons', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await expect(page.locator('.guest-lesson-card.guest-coral')).toHaveCount(8)
  await expect(page.locator('.guest-lesson-card.guest-blue')).toHaveCount(3)
  await noOverflow(page)
  await page.locator('a[href="/free/a1-articles"]').click()
  await expect(page.getByRole('heading', { name: 'A / an / the artikllari' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Boshladik!' })).toBeVisible()
  await expect(page.locator('.guest-choice')).toHaveCount(0)
  await page.getByRole('button', { name: 'Boshladik!' }).click()
  await expect(page.getByText('FORMULA', { exact: true })).toBeVisible()
  await noOverflow(page)
  expect(errors).toEqual([])
})

test('shadowing set plays text through speech synthesis and moves between sentences without grading', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    (window as any).__spoken = []
    class FakeUtterance { text: string; lang = ''; rate = 1; onerror: unknown = null; constructor(text: string) { this.text = text } }
    ;(window as any).SpeechSynthesisUtterance = FakeUtterance
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u: { text: string }) { (window as any).__spoken.push(u.text) } } })
  })
  await page.goto('/free/shadow-a2-daily')
  await expect(page.getByRole('heading', { name: 'Tinglang, keyin takrorlang.' })).toBeVisible()
  await expect(page.locator('.guest-shadow-sentence')).toHaveCount(6)
  const first = await page.locator('.guest-speech-sentence').textContent()
  await page.getByRole('button', { name: 'Gapni eshitish' }).click()
  expect(await page.evaluate(() => (window as any).__spoken)).toEqual([first])
  await page.getByRole('button', { name: 'Keyingi gap →' }).click()
  await expect(page.getByText('GAP 2 / 6')).toBeVisible()
  await expect(page.locator('.guest-speech-sentence')).not.toHaveText(first ?? '')
  await expect(page.locator('.guest-choice')).toHaveCount(0)
  await noOverflow(page)
  expect(errors).toEqual([])
})

test('unknown or invalid free ids show the not-found page', async ({ page }) => {
  for (const path of ['/free/missing-topic', '/free/shadow-missing', '/free/shadow-A2']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: /topilmadi\.$/ })).toBeVisible()
    await noOverflow(page)
  }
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
  await expect.poll(() => page.evaluate(() => (window as any).__oldAudio.paused)).toBe(true)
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
