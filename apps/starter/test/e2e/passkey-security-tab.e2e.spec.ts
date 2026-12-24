import { AuthFixtures } from './fixtures/auth'
import { addAuthenticator, addPasskey } from './fixtures/passkey'
import { expect, test } from './fixtures/test'

const SIZES = [
  { height: 844, width: 390 },
  { height: 900, width: 1440 },
] as const

/**
 * The Security tab of a member whose one second step is a passkey, on a
 * phone and on a desktop: no form that takes a code the member does not
 * have, nothing wider than the page, and the app it offers is reached by
 * keyboard.
 */
test.describe("a passkey member's Security tab", () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  for (const size of SIZES) {
    test(`offers an app to add and no form that takes a code, at ${size.width} wide`, async ({
      context,
      page,
    }) => {
      await page.setViewportSize(size)
      await addAuthenticator(context, page)
      const member = await auth.createUser()
      await auth.signIn(context, member)
      await addPasskey(page)
      await page.reload()
      await expect(
        page.locator('#account-passkeys').getByText('E2E key'),
      ).toBeVisible({ timeout: 20_000 })

      const card = page.locator('#account-two-factor')
      await expect(
        card.getByText('Two-factor authentication is on'),
      ).toBeVisible({ timeout: 20_000 })
      await expect(
        page.getByText(
          'Two-step verification is on because you have a passkey. To turn it off, remove the passkey, then turn it off here.',
        ),
      ).toBeVisible()
      await expect(
        page.getByText('Turn off two-step verification'),
      ).toHaveCount(0)
      expect(
        await page.evaluate(() => {
          const root = document.documentElement
          return root.scrollWidth - root.clientWidth
        }),
        'nothing is wider than the page',
      ).toBe(0)

      // By keyboard: the button opens the app's set-up, and Escape gives
      // focus back to it.
      const app = page.getByRole('button', {
        name: 'Add an authenticator app',
        exact: true,
      })
      await expect(app).toHaveCount(1)
      await app.focus()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await expect(app).toBeFocused()
    })
  }
})
