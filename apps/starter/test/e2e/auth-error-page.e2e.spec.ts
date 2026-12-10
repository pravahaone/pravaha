import { expect, test } from './fixtures/test'

/**
 * The page a failed OAuth callback lands on words the code in the visitor's
 * language: the profile plugin's own codes itself, every other as Better
 * Auth's UI library does, and one it does not know as a generic failure (a
 * provider's own error passes through as one). It never shows the
 * provider's `error_description`, and leads back to sign-in.
 */
test.describe('the sign-in problem page', () => {
  const RAW = 'raw provider text that must not show'

  test('a known code reads in Spanish on a Spanish page', async ({ page }) => {
    await page.goto(
      `/es/auth/error?error=invalid_code&error_description=${encodeURIComponent(RAW)}`,
    )

    await expect(
      page.getByRole('heading', { name: 'Problema al iniciar sesión' }),
    ).toBeVisible()
    await expect(
      page.getByText(
        'No se pudo verificar la respuesta. Vuelve a la pantalla de inicio de sesión e inténtalo de nuevo.',
      ),
    ).toBeVisible()
    await expect(page.getByText(RAW)).toHaveCount(0)
    await expect(page.getByText(/could not be verified/)).toHaveCount(0)

    // A press before the page hydrates is dropped: pressed until it leaves.
    await expect(async () => {
      if (page.url().includes('/es/auth/error')) {
        await page
          .getByRole('link', { name: 'Volver al inicio de sesión' })
          .click({ timeout: 2_000 })
      }
      await expect(page).toHaveURL(/\/es\/login\/sign-in/, { timeout: 5_000 })
    }).toPass({ timeout: 30_000 })
  })

  test('a code it does not know gets the generic message', async ({ page }) => {
    await page.goto('/en/auth/error?error=access_denied_by_the_provider')

    await expect(
      page.getByText(
        'We could not finish this request. Return to sign in and try again.',
      ),
    ).toBeVisible()
    await expect(page.getByText('access_denied_by_the_provider')).toHaveCount(0)
  })
})
