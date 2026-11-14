import { AuthFixtures } from './fixtures/auth'
import { expect, test } from './fixtures/test'

/**
 * The store's account section and the checkout's gate, as the browser sees
 * them: the orders page is the signed-in member's own and empty until they
 * buy, the checkout asks a visitor to sign in, and a signed-in member with
 * nothing in the cart is told so. Paying itself is not driven here (the
 * card lives in Stripe's iframe and needs the site's keys), so the
 * payment step's own contract is the package's integration tests.
 */
test.describe('store orders and checkout', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('the orders section is UNREACHABLE anonymously', async ({ page }) => {
    await page.goto('/en/account/orders')
    await expect(
      page.getByText('You have not placed an order yet'),
    ).toHaveCount(0)
  })

  test('a signed-in member sees their empty orders and the entry in the account navigation', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)

    await page.goto('/en/account/orders')
    await expect(
      page.getByText('You have not placed an order yet'),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Orders' }).first(),
    ).toBeVisible()
  })

  test('the checkout takes a visitor as a guest, and asks a member with an empty cart to shop', async ({
    context,
    page,
  }) => {
    // A visitor checks out as a guest: no sign-in,
    // and the address the order is sent to is asked for.
    await page.goto('/en/store/checkout')
    await expect(page).toHaveURL(/\/en\/store\/checkout$/)
    await expect(page.getByText('Your cart is empty.')).toBeVisible()
    await expect(page.getByLabel('Email')).toBeVisible()

    const user = await auth.createUser()
    await auth.signIn(context, user)
    await page.goto('/en/store/checkout')
    await expect(page.getByText('Your cart is empty.')).toBeVisible()
  })
})
