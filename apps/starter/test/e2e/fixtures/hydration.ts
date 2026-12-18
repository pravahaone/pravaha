import type { Page } from '@playwright/test'

/**
 * Holds the page's own scripts until the returned function is called, so a
 * spec sees the page as the server drew it, before React has hydrated it.
 * Inline scripts run as always.
 */
export const holdScripts = async (page: Page): Promise<() => void> => {
  const held: (() => void)[] = []
  let open = false
  await page.route('**/_next/static/chunks/**', async (route) => {
    if (!open && route.request().url().endsWith('.js'))
      await new Promise<void>((resolve) => held.push(resolve))
    await route.continue()
  })
  return () => {
    open = true
    for (const resolve of held) resolve()
  }
}
