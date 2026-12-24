import { AuthFixtures, throttleSignIn } from './fixtures/auth'
import { atPanel, expect, panel, test } from './fixtures/test'

/**
 * The admin panel's own sign-in page. Its view and the panel's log out button
 * are the auth adapter's, found through the import map.
 */
test.describe('the admin sign-in page', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('signs staff in through its form and out again', async ({ page }) => {
    const user = await auth.createAdmin()

    await page.goto(panel())
    await expect(page).toHaveURL(atPanel('/login'))
    await page.getByLabel('Email', { exact: true }).fill(user.email)
    await page.getByLabel('Password', { exact: true }).fill(user.password)

    await throttleSignIn()
    await page.getByRole('button', { name: 'Sign In', exact: true }).click()
    await expect(page.locator('.dashboard')).toBeVisible({ timeout: 20_000 })
    // The form moves on without a page load, so the panel has to ask who
    // signed in; no reload before this.
    await expect(
      page.getByRole('button', { name: 'Account: E2E fixture user' }),
    ).toBeVisible()

    await page.getByRole('button', { name: /^Account/ }).click()
    // By class: the panel's own "Stay logged in" dialog has a button of the
    // same name.
    await page.locator('.nav__link', { hasText: 'Log out' }).click()
    await expect(page).toHaveURL(atPanel('/login'), { timeout: 20_000 })
    await expect(page.getByLabel('Email', { exact: true })).toBeVisible()
  })
})
