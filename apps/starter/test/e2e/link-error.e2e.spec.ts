import { expect, test } from './fixtures/test'

const EXPIRED_ES = 'Este enlace ha caducado. Solicita uno nuevo.'

/**
 * A link from an email that fails lands wherever it was sent back to with
 * `?error=<CODE>`; the site words the code in the page's language and takes
 * it out of the address, and leaves an `error` it does not know alone.
 */
test.describe('a failed email link', () => {
  test('is worded on the page it lands on, once', async ({ page }) => {
    await page.goto('/es?error=TOKEN_EXPIRED')
    await expect(page.getByText(EXPIRED_ES)).toBeVisible({ timeout: 20_000 })
    await expect(page).toHaveURL(/\/es$/)
  })

  test('leaves an error it does not know alone', async ({ page }) => {
    await page.goto('/en?error=something-else')
    await expect(page).toHaveURL(/\?error=something-else$/)
  })
})
