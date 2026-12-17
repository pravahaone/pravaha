import { AuthFixtures } from './fixtures/auth'
import { expect, test } from './fixtures/test'

/**
 * The Preferences tab holds what the server needs of an account: the
 * language of its mail and its time zone. Light or dark belongs to the
 * device and is chosen in the header, so the tab offers no such choice.
 */
test.describe('the Preferences tab', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('offers the language and time zone, and no light or dark choice', async ({
    context,
    page,
  }) => {
    await auth.signInAs(context, null)
    await page.goto('/en/account/preferences')

    await expect(page.locator('#account-regional')).toBeVisible()
    await expect(page.locator('#account-appearance')).toHaveCount(0)
    await expect(page.getByRole('main').getByRole('radio')).toHaveCount(0)
  })
})
