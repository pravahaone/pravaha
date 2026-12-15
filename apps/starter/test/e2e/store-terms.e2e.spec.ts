import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * The terms tick at checkout, with the site's terms published (the warm-up
 * publishes the seeded ones, version 1.0): the order is not started
 * without it, and the order records the version, which staff see. Driven
 * on an order paid at pickup, which needs no Stripe keys; a card order
 * ticks the same box (`store-checkout.e2e.spec.ts`).
 */
test.describe('the terms of use at checkout', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('an order needs the terms tick and records the version accepted', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const stamp = Date.now().toString(36)
    const location = await payload.create({
      collection: 'locations',
      data: {
        active: true,
        name: `Terms hall ${stamp}`,
        slug: `terms-hall-${stamp}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', location.id)
    // Opened by an admin through the API, as the panel does, so the
    // checkout is rebuilt with the location in its picker.
    await auth.signInAsAdmin(context)
    const opened = await context.request.patch(
      `/api/locations/${location.id}`,
      { data: { offersPickup: true } },
    )
    expect(opened.ok()).toBe(true)
    await context.clearCookies()

    const product = await fixtures.product({
      price: 800,
      title: `Terms book ${stamp}`,
    })
    const member = await auth.createUser()
    const cart = await payload.create({
      collection: 'carts',
      data: {
        customer: member.id,
        items: [{ product: product.id, quantity: 1 }],
      } as never,
      overrideAccess: true,
    })
    fixtures.track('carts', cart.id)
    const getOrders = () =>
      payload.find({
        collection: 'orders',
        depth: 0,
        overrideAccess: true,
        where: { customer: { equals: member.id } },
      })

    try {
      await auth.signIn(context, member)
      await page.goto('/en/store/checkout')
      await page.getByRole('radio', { name: 'Pick up in person' }).click()
      await page.getByLabel('Pick up at').click()
      await page.getByRole('option', { name: location.name }).click()
      await page.getByRole('radio', { name: 'When I collect it' }).check()

      // The checkout states no age, unlike the sign-up form.
      const tick = page.getByRole('checkbox', {
        name: 'I accept the terms of use. I have read the privacy policy.',
        exact: true,
      })
      await expect(tick).not.toBeChecked()
      await expect(
        page.getByRole('link', { name: 'terms of use', exact: true }),
      ).toHaveAttribute('href', /^\/en\/legal\//)

      // Without the tick the order is not started, and the tick says why.
      await page.getByRole('button', { name: 'Place order' }).click()
      await expect(
        page.locator('[data-slot=field-error]', {
          hasText: 'Accept the terms of use to place the order.',
        }),
      ).toBeVisible()
      await expect(tick).toBeFocused()
      expect((await getOrders()).totalDocs).toBe(0)

      await tick.check()
      await expect(page.locator('[data-slot=field-error]')).toHaveCount(0)
      await page.getByRole('button', { name: 'Place order' }).click()
      await page.waitForURL(/\/en\/account\/orders\?placed=/)

      const orders = await getOrders()
      expect(orders.totalDocs).toBe(1)
      const order = orders.docs[0]!
      expect(order.termsAcceptedVersion).toBe('1.0')
      expect(order.termsAcceptedVersionId).toBeTruthy()
      expect(order.termsAcceptedAt).toBeTruthy()

      // Staff see the version on the order, and cannot change it.
      await context.clearCookies()
      await auth.signInAsAdmin(context)
      await page.goto(`/admin/collections/orders/${order.id}`)
      const version = page.locator('#field-termsAcceptedVersion')
      await expect(version).toHaveValue('1.0')
      await expect(version).toBeDisabled()
    } finally {
      for (const order of (await getOrders()).docs) {
        fixtures.track('orders', order.id)
      }
      const transactions = await payload.find({
        collection: 'transactions',
        depth: 0,
        overrideAccess: true,
        where: { customer: { equals: member.id } },
      })
      for (const row of transactions.docs) {
        fixtures.track('transactions', row.id)
      }
    }
  })
})
