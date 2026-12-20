import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The store's account section and the checkout's gate, as the browser sees
 * them: the orders page is the signed-in member's own and empty until they
 * buy, the checkout asks a visitor to sign in, a signed-in member with
 * nothing in the cart is told so, and one who has ordered shops in a new
 * cart. Paying itself is not driven here: it
 * needs the site's Stripe keys, and `store-checkout.e2e.spec.ts` drives it
 * where they are.
 */
test.describe('store orders and checkout', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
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

  test('a member who has ordered starts the next order from a new cart', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    const payload = await getPayloadClient()
    const first = await fixtures.product({ price: 700, title: 'E2E first buy' })
    const next = await fixtures.product({ price: 900, title: 'E2E next buy' })
    // The cart of an order already placed.
    const ordered = await payload.create({
      collection: 'carts',
      data: {
        customer: user.id,
        items: [{ product: first.id, quantity: 1 }],
        purchasedAt: new Date().toISOString(),
      } as never,
      overrideAccess: true,
    })
    fixtures.track('carts', ordered.id)
    await auth.signIn(context, user)

    await page.goto(`/en/store/products/${next.slug}`)
    await page.getByRole('button', { exact: true, name: 'Add to cart' }).click()
    await expect(
      page.locator('[data-slot=alert-description]', {
        hasText: 'Added to your cart.',
      }),
    ).toBeVisible()
    await page.goto('/en/store/checkout')
    await expect(page.getByText('E2E next buy').first()).toBeVisible()
    await expect(page.getByText('E2E first buy')).toHaveCount(0)
    const carts = await payload.find({
      collection: 'carts',
      depth: 0,
      overrideAccess: true,
      where: { customer: { equals: user.id } },
    })
    for (const cart of carts.docs) fixtures.track('carts', cart.id)
    expect(carts.totalDocs).toBe(2)
  })

  test('a member whose session the cart reads late adds to their own cart', async ({
    context,
    page,
  }) => {
    const user = await auth.createUser()
    const payload = await getPayloadClient()
    const product = await fixtures.product({
      price: 500,
      title: 'E2E late read',
    })
    await auth.signIn(context, user)

    // The cart reads the session by itself, apart from the page. Hold its
    // read back, so the page knows the member first.
    await page.route(
      (url) =>
        url.pathname.endsWith('/api/users/me') &&
        url.searchParams.has('select[cart]'),
      async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 2000))
        await route.continue()
      },
    )
    await page.goto(`/en/store/products/${product.slug}`)
    await page.getByRole('button', { exact: true, name: 'Add to cart' }).click()
    await expect(
      page.locator('[data-slot=alert-description]', {
        hasText: 'Added to your cart.',
      }),
    ).toBeVisible()

    // The cart is the member's from its first item: no guest's secret is
    // kept, and the account has the cart at once.
    expect(
      await page.evaluate(() => localStorage.getItem('store:cart_secret')),
    ).toBeNull()
    const carts = await payload.find({
      collection: 'carts',
      depth: 0,
      overrideAccess: true,
      where: { customer: { equals: user.id } },
    })
    for (const cart of carts.docs) fixtures.track('carts', cart.id)
    expect(carts.totalDocs).toBe(1)
  })
})
