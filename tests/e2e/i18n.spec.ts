import { test, expect } from '@playwright/test'

test.describe('i18n and Language Switching', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await page.waitForLoadState('networkidle')
  })

  test('initial state is Arabic RTL (FR-007)', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  })

  test('language switch completes in less than 300ms (SC-004)', async ({ page }) => {
    const switcher = page.getByRole('button', { name: /english|العربية/i })

    const elapsed = await page.evaluate(async () => {
      const btn = document.querySelector('button')
      const start = performance.now()
      btn?.click()
      await new Promise(resolve => requestAnimationFrame(resolve))
      return performance.now() - start
    })

    expect(elapsed).toBeLessThan(300)
  })

  test('switching to English updates dir and lang attributes (FR-007)', async ({ page }) => {
    const switcher = page.getByRole('button', { name: /english|العربية/i })
    await switcher.click()

    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  })

  test('switching to English shows English labels (FR-008)', async ({ page }) => {
    const switcher = page.getByRole('button', { name: /english|العربية/i })
    await switcher.click()

    await expect(page.getByRole('link', { name: /home/i })).toBeVisible()
  })

  test('switching back to Arabic updates dir and lang attributes', async ({ page }) => {
    const switcher = page.getByRole('button', { name: /english|العربية/i })
    await switcher.click()
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')

    await switcher.click()
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  })

  test('switching back to Arabic shows Arabic labels (FR-008)', async ({ page }) => {
    const switcher = page.getByRole('button', { name: /english|العربية/i })
    await switcher.click()
    await switcher.click()

    await expect(page.getByRole('link', { name: /الرئيسية/i })).toBeVisible()
  })

  test('no Arabic-Indic numerals appear anywhere on the page (FR-009)', async ({ page }) => {
    const arabicIndicNumerals = /[٠-٩]/
    const pageText = await page.textContent('body')

    expect(pageText).not.toMatch(arabicIndicNumerals)
  })

  test('language switching works offline (FR-015)', async ({ page, context }) => {
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
    })

    await context.setOffline(true)

    const switcher = page.getByRole('button', { name: /english|العربية/i })
    await switcher.click()

    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')

    await context.setOffline(false)
  })
})
