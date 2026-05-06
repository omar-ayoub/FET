import { test, expect } from '@playwright/test'

test.describe('Offline Functionality (SC-005)', () => {
  test('app shell loads fully offline', async ({ page, context, browserName }) => {
    test.slow() // triples timeout — SW registration + offline reload needs extra time
    // WebKit's page.reload() after context.setOffline() throws an internal error —
    // this is a known Playwright/WebKit instrumentation limitation, not an app bug.
    // The offline test is covered on Chromium; WebKit real-device behaviour is manual.
    test.skip(browserName === 'webkit', 'WebKit page.reload() in offline mode is a known Playwright instrumentation limitation')

    await page.goto('/')
    await page.waitForLoadState('networkidle')

    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
    })

    await context.setOffline(true)
    await page.reload()

    await expect(page.locator('header')).toBeVisible()
    await expect(page.locator('nav')).toBeVisible()
    await expect(page.locator('h1')).toBeVisible()

    await page.goto('/expenses')
    await expect(page.locator('h1')).toBeVisible()

    await page.goto('/record')
    await expect(page.locator('h1')).toBeVisible()

    await page.goto('/settings')
    await expect(page.locator('h1')).toBeVisible()

    await context.setOffline(false)
  })
})
