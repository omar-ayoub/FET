import { test, expect } from '@playwright/test'
import { chromium } from 'playwright'

test.describe('PWA Lighthouse Audit (SC-001)', () => {
  test('Lighthouse PWA score meets threshold (>= 90)', async () => {
    test.setTimeout(120000)

    const browser = await chromium.launch({
      args: ['--remote-debugging-port=9222']
    })
    const context = await browser.newContext()
    const page = await context.newPage()

    await page.goto('http://localhost:4173')
    await page.waitForLoadState('networkidle')

    try {
      const { default: playAudit } = await import('playwright-lighthouse')

      // playAudit throws automatically if thresholds aren't met
      await playAudit({
        page,
        port: 9222,
        thresholds: {
          pwa: 90
        }
      })
    } catch (error) {
      const code = (error as any).code
      if (code === 'MODULE_NOT_FOUND' || code === 'ERR_MODULE_NOT_FOUND') {
        console.log('playwright-lighthouse not available, skipping automated Lighthouse test')
        console.log('Manual verification required: run npx lighthouse http://localhost:4173 --only-categories=pwa')
        test.skip()
      } else {
        throw error
      }
    } finally {
      await browser.close()
    }
  })
})
