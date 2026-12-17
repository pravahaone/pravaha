import type { Browser } from '@playwright/test'

import { AuthFixtures, throttleSignIn } from './fixtures/auth'
import { expect, test, type Page } from './fixtures/test'

/**
 * The second-step page's "I cannot use any of these" (`TwoFactorResetRequest`),
 * a button of the platform's own under the library's two-factor screen,
 * which posts `/two-factor/reset` through `authClient.$fetch` and replaces
 * itself with a sentence. Held to what the library's own actions do: the
 * request is one the server takes, and the outcome reaches a screen reader
 * without dropping focus on the body. The second test answers the request
 * itself, so the page's half is judged even while the first fails. Both
 * widths; the mail goes to the sink.
 */

const SIZES = [
  { height: 900, width: 1440 },
  { height: 844, width: 390 },
] as const

for (const size of SIZES) {
  test.describe(`lost second step at ${size.width}`, () => {
    const auth = new AuthFixtures()

    test.afterAll(async () => {
      await auth.cleanup()
    })

    /** Signs a two-factor member in up to the second-step page. */
    const reachSecondStep = async (page: Page, browser: Browser) => {
      const user = await auth.createUser()
      const setup = await browser.newContext()
      await auth.signIn(setup, user)
      await auth.enableTotp(setup, user)
      await setup.close()
      await page.setViewportSize(size)
      await page.goto('/en/login/sign-in')
      await page.locator('#email').fill(user.email)
      await page.locator('#password').fill(user.password)
      await throttleSignIn()
      await page.getByRole('button', { name: 'Sign in', exact: true }).click()
      await expect(page).toHaveURL(/\/en\/login\/two-factor/)
      return page.getByRole('button', { name: 'I cannot use any of these' })
    }

    test('the button sends a request the server accepts', async ({
      browser,
      page,
    }) => {
      const ask = await reachSecondStep(page, browser)
      const answered = page.waitForResponse((response) =>
        response.url().includes('/two-factor/reset'),
      )
      await ask.click()
      const response = await answered
      expect(
        response.status(),
        `the reset request is accepted: ${await response.text()}`,
      ).toBe(200)
      // `FormStatus` keeps its live regions on the page, empty until used.
      await expect(
        page.getByRole('alert').filter({ hasText: /\S/ }),
      ).toHaveCount(0)
    })

    test('with the request answered, the outcome is announced and focus stays on the page', async ({
      browser,
      page,
    }) => {
      const ask = await reachSecondStep(page, browser)
      await page.route('**/api/auth/two-factor/reset', (route) =>
        route.fulfill({ contentType: 'application/json', json: {} }),
      )
      await ask.focus()
      await page.keyboard.press('Enter')
      const words = /a link is on its way to the primary address/
      // Shown once, and said once by the polite live region.
      await expect(
        page.locator('[data-slot="alert-description"]', { hasText: words }),
      ).toBeVisible()
      await expect(
        page.getByRole('status').filter({ hasText: words }),
      ).toHaveCount(1)
      expect(
        await page.evaluate(() => document.activeElement?.tagName),
        'focus is not dropped on the body',
      ).not.toBe('BODY')
      // Held where focus is, so a second press sends nothing more.
      await expect(ask).toBeFocused()
      await expect(ask).toHaveAttribute('aria-disabled', 'true')
    })
  })
}
