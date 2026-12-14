import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { expect, panel, test } from './fixtures/test'

/**
 * An order open in the panel while it is cancelled elsewhere: the save
 * from the form opened before is refused with a message to reload, and
 * the order stays cancelled.
 */
test.describe('an order form opened before the order changed', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  test('is refused on save, and the order stays cancelled', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const product = await fixtures.product({
      price: 2000,
      title: `Stale order ${Date.now().toString(36)}`,
    })
    const member = await auth.createUser()
    const order = await payload.create({
      collection: 'orders',
      data: {
        amount: 2000,
        contactPhone: '+13125550100',
        currency: 'USD',
        customer: member.id,
        fulfillmentMethod: 'ship',
        items: [{ product: product.id, quantity: 1 }],
        lines: { subtotal: 2000, total: 2000 },
        shippingAddress: {
          addressLine1: '1 Main Street',
          city: 'Springfield',
          country: 'US',
          firstName: 'Ada',
          lastName: 'Customer',
          postalCode: '62701',
          state: 'IL',
        },
        status: 'processing',
      } as never,
      overrideAccess: true,
    })
    fixtures.track('orders', order.id)

    await auth.signIn(context, await auth.createAdmin())
    await page.goto(panel(`/collections/orders/${order.id}`))
    // An edit, and the form state it asks the server for, before the order
    // changes: the panel's own out-of-date notice is asked once, on the
    // first edit, and so stays out of the way. The contact phone is a
    // top-level text field, shown on the first screen whatever the
    // order's fulfillment status.
    const phone = page.locator('#field-contactPhone')
    await expect(phone).toBeVisible()
    const edited = page.waitForResponse((response) => {
      const request = response.request()
      return (
        request.method() === 'POST' &&
        request.headers()['next-action'] !== undefined &&
        (request.postData() ?? 'form-state').includes('form-state')
      )
    })
    await phone.fill('+13125550199')
    await edited

    await payload.update({
      collection: 'orders',
      id: order.id,
      data: { status: 'cancelled' } as never,
      overrideAccess: true,
    })

    await page.locator('#action-save').click()
    await expect(
      page.locator('[data-sonner-toast]', {
        hasText:
          'This order changed since you opened it. Reload and try again.',
      }),
    ).toBeVisible()
    const stored = await payload.findByID({
      collection: 'orders',
      depth: 0,
      id: order.id,
      overrideAccess: true,
    })
    expect(stored.status).toBe('cancelled')
    expect(stored.contactPhone).toBe('+13125550100')
  })
})
