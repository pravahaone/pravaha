import { expect, test } from './fixtures/test'

/**
 * Better Auth words its refusals in English; the page words them by their
 * code, in the visitor's language. A sign-in link that is not valid is
 * refused as `INVALID_TOKEN`, a code the problem page does not single out,
 * so what it shows is the shared `profile.authErrors` message.
 */
test.describe('what Better Auth refuses, in the visitor’s language', () => {
  const follow = (locale: string) =>
    `/api/auth/magic-link/verify?token=not-a-token&errorCallbackURL=${encodeURIComponent(`/${locale}/auth/error`)}`

  test('a refusal reads in Spanish on a Spanish page, never in English', async ({
    page,
  }) => {
    await page.goto(follow('es'))

    await expect(page).toHaveURL(/\/es\/auth\/error\?error=INVALID_TOKEN/)
    await expect(
      page.getByText('Este enlace no es válido. Solicita uno nuevo.'),
    ).toBeVisible()
    await expect(page.getByText(/not valid/i)).toHaveCount(0)
  })

  test('the same refusal reads in English on an English page', async ({
    page,
  }) => {
    await page.goto(follow('en'))

    await expect(
      page.getByText('This link is not valid. Ask for a new one.'),
    ).toBeVisible()
  })
})
