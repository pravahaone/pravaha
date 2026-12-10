import { expect, test } from './fixtures/test'

/**
 * The page a failed OAuth callback lands on words the code in the visitor's
 * language, falls back to a generic message for a code it does not know
 * (a provider's own error passes through as one), never shows the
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
        'Ese enlace de inicio de sesión ha caducado o ya se usó. Intenta iniciar sesión de nuevo.',
      ),
    ).toBeVisible()
    await expect(page.getByText(RAW)).toHaveCount(0)
    await expect(page.getByText(/expired or already been used/)).toHaveCount(0)

    await page.getByRole('link', { name: 'Volver al inicio de sesión' }).click()
    await expect(page).toHaveURL(/\/es\/login\/sign-in/)
  })

  test('a code it does not know gets the generic message', async ({ page }) => {
    await page.goto('/en/auth/error?error=access_denied_by_the_provider')

    await expect(
      page.getByText(
        'Something went wrong signing you in. Please try again, or use another sign-in method.',
      ),
    ).toBeVisible()
    await expect(page.getByText('access_denied_by_the_provider')).toHaveCount(0)
  })
})
