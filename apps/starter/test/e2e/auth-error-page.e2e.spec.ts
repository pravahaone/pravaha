import { expect, test } from './fixtures/test'

/**
 * The page a failed OAuth callback lands on words the code in the visitor's
 * language, falls back to a generic message for a code it does not know
 * (a provider's own error passes through as one), never shows the
 * provider's `error_description`, and leads back to sign-in.
 */
test.describe('the sign-in problem page', () => {
  const RAW = 'raw provider text that must not show'

  test('a known code reads in Hindi on a Hindi page', async ({ page }) => {
    await page.goto(
      `/hi/auth/error?error=invalid_code&error_description=${encodeURIComponent(RAW)}`,
    )

    await expect(
      page.getByRole('heading', { name: 'साइन इन में समस्या' }),
    ).toBeVisible()
    await expect(
      page.getByText(
        'उस साइन-इन लिंक की अवधि समाप्त हो चुकी है या वह पहले ही उपयोग हो चुका है। कृपया फिर से साइन इन करने का प्रयास करें।',
      ),
    ).toBeVisible()
    await expect(page.getByText(RAW)).toHaveCount(0)
    await expect(page.getByText(/expired or already been used/)).toHaveCount(0)

    await page.getByRole('link', { name: 'साइन इन पर वापस जाएँ' }).click()
    await expect(page).toHaveURL(/\/hi\/login\/sign-in/)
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
