import { AuthFixtures, mailSink, type TestUser } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { deliver, stripeClient } from './fixtures/stripe'
import { expect, test } from './fixtures/test'

/**
 * The store's payment, end to end against Stripe's test mode (the
 * `stripe` project in `playwright.config.ts`, present only where the
 * platform's three keys are). What a unit test cannot prove: the checkout
 * sends the customer to a real Checkout Session for the total the server
 * priced, a hold placed for it is turned into the order by
 * `payment_intent.amount_capturable_updated` on the platform's webhook
 * route, the page Stripe returns to lands the customer on that order, and
 * the customer's cancel releases the hold on Stripe's side; marking the
 * order shipped captures it there, and a refund made there comes back
 * through `charge.refunded` and marks the order. As in the donation and
 * booking specs, the payment Stripe's hosted page would take is made here
 * through the API with Stripe's test card, on an intent carrying the
 * session's metadata as the page's own would, and the hosted page itself
 * is not opened. The webhook events are signed here with the site's own
 * secret and posted to the route, so the route's signature check and
 * dispatch are under test and no listener is needed for the run; a
 * `stripe listen` that is also forwarding delivers the same events again,
 * which the handlers absorb.
 */

const payloadOf = getPayloadClient

/** The rules the checkout needs: one rate that ships anywhere, no tax. */
const rules = {
  shippingRates: [
    {
      label: 'E2E post',
      countries: [],
      bands: [{ upTo: 5000, amount: 400 }],
    },
  ],
  taxRates: [],
  volumeTiers: [],
}

/** The id Stripe gives a Checkout Session, out of the hosted page's address. */
const sessionIdOf = (url: string): string => {
  const id = /cs_(?:test|live)_[A-Za-z0-9]+/.exec(url)?.[0]
  if (!id) throw new Error(`no Checkout Session id in ${url}`)
  return id
}

/**
 * The hold Stripe's page would place for a Checkout Session: an intent for
 * its total, on its customer, with its metadata, confirmed with Stripe's
 * test card and left to be captured.
 */
const holdFor = async (sessionId: string) => {
  const stripe = stripeClient()
  const session = await stripe.checkout.sessions.retrieve(sessionId)
  const held = await stripe.paymentIntents.create({
    amount: session.amount_total ?? 0,
    capture_method: 'manual',
    confirm: true,
    currency: session.currency ?? 'usd',
    ...(typeof session.customer === 'string'
      ? { customer: session.customer }
      : {}),
    metadata: session.metadata ?? {},
    payment_method: 'pm_card_visa',
    allowed_payment_method_types: ['card'],
  })
  expect(held.status).toBe('requires_capture')
  return held
}

test.describe('the store takes payment through Stripe', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  let previousRules: Record<string, unknown> = {}
  let product: { id: number | string; slug: string; title: string }

  test.beforeAll(async () => {
    const payload = await payloadOf()
    const current = await payload.findGlobal({
      slug: 'store-settings',
      depth: 0,
      overrideAccess: true,
    })
    previousRules = {
      shippingRates: current.shippingRates ?? [],
      taxRates: current.taxRates ?? [],
      volumeTiers: current.volumeTiers ?? [],
    }
    await payload.updateGlobal({
      slug: 'store-settings',
      data: rules as never,
      overrideAccess: true,
    })
    product = await fixtures.product({ price: 1250, title: 'E2E paid book' })
  })

  test.afterAll(async () => {
    const payload = await payloadOf()
    await payload
      .updateGlobal({
        slug: 'store-settings',
        data: previousRules as never,
        overrideAccess: true,
      })
      .catch(() => {})
    await fixtures.cleanup()
    await auth.cleanup()
  })

  /** A customer with an address on their profile and a cart holding two of the product. */
  const customerWithCart = async (user: TestUser) => {
    const payload = await payloadOf()
    const profile = (await payload.update({
      collection: 'users',
      data: {
        addresses: [
          {
            city: 'Springfield',
            country: 'US',
            label: 'Home',
            postalCode: '62701',
            state: 'IL',
            streetAddress: '1 Test Street',
          },
        ],
        familyName: 'Customer',
        givenName: 'E2E',
      } as never,
      id: user.id,
      overrideAccess: true,
    })) as unknown as { addresses: { id: string }[] }
    const address = profile.addresses[0]!
    const cart = await payload.create({
      collection: 'carts',
      data: {
        customer: user.id,
        items: [{ product: product.id, quantity: 2 }],
      } as never,
      overrideAccess: true,
    })
    fixtures.track('carts', cart.id)
    return { address, cart }
  }

  test('a hold placed for the Checkout Session becomes the order the customer comes back to', async ({
    context,
    page,
  }) => {
    // Round trips to Stripe and, on a dev server, the first compile of the
    // orders page and its API: this one needs longer than the rest.
    test.slow()
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const { cart } = await customerWithCart(user)
    const mailMarker = mailSink.latestFor(user.email)?.file

    await page.goto('/en/store/checkout')
    await expect(page.getByText('E2E paid book')).toBeVisible()
    // The profile's address, by its label, is the one chosen.
    await expect(page.getByRole('radio', { name: /^Home/ })).toBeChecked()
    await page.getByLabel('Contact phone').fill('+13125550100')

    // The summary is the server's price: 2 × $12.50 plus the $4.00 rate.
    await expect(page.getByText('$29.00').first()).toBeVisible()
    // Stripe's hosted page is not opened: the browser stops at its address.
    await page.route('https://checkout.stripe.com/**', (route) =>
      route.fulfill({ body: 'Stripe Checkout', contentType: 'text/plain' }),
    )
    await page
      .getByRole('checkbox', { name: /accept the terms of use/ })
      .check()
    await page.getByRole('button', { name: 'Continue to payment' }).click()
    await page.waitForURL(/^https:\/\/checkout\.stripe\.com\//)
    const sessionId = sessionIdOf(page.url())
    const session = await stripeClient().checkout.sessions.retrieve(sessionId)
    expect(session.amount_total).toBe(2900)
    expect(session.mode).toBe('payment')

    // Held on Stripe's side, and Stripe's word on it delivered twice.
    const held = await holdFor(sessionId)
    for (const attempt of [1, 2]) {
      const answered = await deliver(
        context.request,
        'payment_intent.amount_capturable_updated',
        held,
      )
      expect(answered.status(), `delivery ${attempt}`).toBe(200)
    }

    // Stripe's page returns to the checkout with the session, which lands
    // the customer on the order.
    await page.goto(`/en/store/checkout?session_id=${sessionId}`)
    await page.waitForURL(/\/en\/account\/orders\?placed=/, {
      timeout: 60_000,
    })
    // The page reads `?placed=` and hands it to the section, which lists the
    // orders it fetches; the notice follows the fetch. `FormStatus` renders it twice,
    // once for screen readers, so the visible alert is the one asserted.
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: /Order [A-Z0-9]{8} is placed/ }),
    ).toHaveCount(1, { timeout: 30_000 })
    await expect(
      page
        .locator('[data-slot="alert-description"]')
        .filter({ hasText: /Order [A-Z0-9]{8} is placed/ }),
    ).toBeVisible()
    await expect(page.getByText('E2E paid book × 2').first()).toBeVisible()
    await expect(page.getByText('$29.00').first()).toBeVisible()

    // The details a customer checks a statement or a parcel against: the
    // card is held, not charged.
    await expect(page.getByText('Placed').first()).toBeVisible()
    await page.getByRole('button', { name: 'Details' }).first().click()
    await expect(page.getByText(/Visa ending 4242: held/)).toBeVisible()
    await expect(page.getByText('1 Test Street')).toBeVisible()
    await expect(page.getByText('Contact +13125550100')).toBeVisible()
    await expect(page.getByText('E2E post')).toBeVisible()

    const payload = await payloadOf()
    const orders = await payload.find({
      collection: 'orders',
      depth: 0,
      overrideAccess: true,
      where: { customer: { equals: user.id } },
    })
    expect(orders.totalDocs).toBe(1)
    const order = orders.docs[0]!
    fixtures.track('orders', order.id)
    expect(order.status).toBe('processing')
    expect(order.lines?.total).toBe(2900)
    expect(order.fulfillmentMethod).toBe('ship')
    expect(order.contactPhone).toBe('+13125550100')
    expect(order.shippingAddress?.city).toBe('Springfield')
    expect(order.payment?.cardBrand).toBe('visa')
    expect(order.payment?.cardLast4).toBe('4242')
    expect(order.payment?.method).toBe('card')
    expect(order.payment?.status).toBe('authorized')
    expect(order.payment?.captureBy).toBeTruthy()

    const transactions = await payload.find({
      collection: 'transactions',
      depth: 0,
      overrideAccess: true,
      where: { cart: { equals: cart.id } },
    })
    expect(transactions.totalDocs).toBe(1)
    const transaction = transactions.docs[0]!
    fixtures.track('transactions', transaction.id)
    expect(transaction.status).toBe('pending')
    expect(String(transaction.order)).toBe(String(order.id))
    const closed = await payload.findByID({
      collection: 'carts',
      id: cart.id,
      overrideAccess: true,
    })
    expect(closed.purchasedAt).toBeTruthy()

    const mail = await mailSink.waitFor(user.email, { after: mailMarker })
    expect(mail.subject).toMatch(/confirmed/)
    expect(mail.text).toContain('E2E paid book × 2')
    expect(mail.text).toContain('authorized')

    // The hold stands on Stripe's side until the customer cancels from
    // their orders, which releases it there.
    const stripe = stripeClient()
    const intentId = transaction.stripe?.paymentIntentID as string
    expect(intentId).toBe(held.id)
    expect(transaction.stripe?.checkoutSessionID).toBe(sessionId)
    expect((await stripe.paymentIntents.retrieve(intentId)).status).toBe(
      'requires_capture',
    )
    const cancelMarker = mailSink.latestFor(user.email)?.file
    await page.getByRole('button', { name: 'Cancel order' }).click()
    await page.getByRole('button', { name: 'Yes, cancel it' }).click()
    await expect(
      page
        .locator('[data-slot="alert-description"]')
        .filter({ hasText: /hold on your card has been released/ }),
    ).toBeVisible({ timeout: 30_000 })
    await expect(page.getByText('Cancelled').first()).toBeVisible()
    expect((await stripe.paymentIntents.retrieve(intentId)).status).toBe(
      'canceled',
    )
    const cancelled = await payload.findByID({
      collection: 'orders',
      depth: 0,
      id: order.id,
      overrideAccess: true,
    })
    expect(cancelled.status).toBe('cancelled')
    expect(cancelled.payment?.status).toBe('released')
    const released = await mailSink.waitFor(user.email, { after: cancelMarker })
    expect(released.subject).toMatch(/cancelled/)
    expect(released.text).toContain('released')
  })

  test('a hold placed without the browser is recorded by the webhook once, captured when shipped, and refunded from Stripe', async ({
    context,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const { address, cart } = await customerWithCart(user)

    // The checkout's first step, as the browser makes it.
    const opened = await context.request.post('/api/payments/stripe/initiate', {
      data: {
        acceptedTerms: true,
        cartID: cart.id,
        contactPhone: '+13125550100',
        currency: 'USD',
        fulfillment: { method: 'ship', addressId: String(address.id) },
      },
    })
    expect(opened.status()).toBe(200)
    const { sessionID } = (await opened.json()) as { sessionID: string }

    // Held on Stripe's side; the browser that would have come back is gone.
    const stripe = stripeClient()
    const held = await holdFor(sessionID)
    const paymentIntentID = held.id
    expect(held.amount).toBe(2900)

    const first = await deliver(
      context.request,
      'payment_intent.amount_capturable_updated',
      held,
    )
    expect(first.status()).toBe(200)
    const again = await deliver(
      context.request,
      'payment_intent.amount_capturable_updated',
      held,
    )
    expect(again.status()).toBe(200)

    const payload = await payloadOf()
    const orders = await payload.find({
      collection: 'orders',
      depth: 0,
      overrideAccess: true,
      where: { customer: { equals: user.id } },
    })
    expect(orders.totalDocs).toBe(1)
    const order = orders.docs[0]!
    fixtures.track('orders', order.id)
    expect(order.lines?.total).toBe(2900)
    expect(order.payment?.cardLast4).toBe('4242')
    expect(order.payment?.status).toBe('authorized')
    const transactions = await payload.find({
      collection: 'transactions',
      depth: 0,
      overrideAccess: true,
      where: { cart: { equals: cart.id } },
    })
    expect(transactions.totalDocs).toBe(1)
    fixtures.track('transactions', transactions.docs[0]!.id)
    expect(transactions.docs[0]!.status).toBe('pending')

    // Staff marking the order shipped charges the hold on Stripe's side.
    const shipped = await payload.update({
      collection: 'orders',
      data: { fulfillment: { status: 'shipped' } },
      depth: 0,
      id: order.id,
      overrideAccess: true,
    })
    expect(shipped.payment?.status).toBe('paid')
    expect(shipped.payment?.paidAt).toBeTruthy()
    expect((await stripe.paymentIntents.retrieve(paymentIntentID)).status).toBe(
      'succeeded',
    )
    const captured = await payload.findByID({
      collection: 'transactions',
      depth: 0,
      id: transactions.docs[0]!.id,
      overrideAccess: true,
    })
    expect(captured.status).toBe('succeeded')

    // A refund on Stripe's side comes back as `charge.refunded` and marks
    // the order; the event is the real refunded charge, signed here.
    await stripe.refunds.create({ payment_intent: paymentIntentID })
    const intent = await stripe.paymentIntents.retrieve(paymentIntentID, {
      expand: ['latest_charge'],
    })
    const charge = intent.latest_charge
    expect(typeof charge === 'object' && charge?.refunded).toBe(true)
    const delivered = await deliver(context.request, 'charge.refunded', charge)
    expect(delivered.status()).toBe(200)
    const refunded = await payload.findByID({
      collection: 'orders',
      depth: 0,
      id: order.id,
      overrideAccess: true,
    })
    expect(refunded.status).toBe('refunded')
    expect(refunded.payment?.status).toBe('refunded')
  })

  test('a checkout that cannot ship is refused before Stripe is asked', async ({
    context,
  }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const { address, cart } = await customerWithCart(user)
    const refused = await context.request.post(
      '/api/payments/stripe/initiate',
      {
        data: {
          cartID: cart.id,
          currency: 'USD',
          fulfillment: { method: 'ship', addressId: String(address.id) },
        },
      },
    )
    expect(refused.ok()).toBe(false)
    const payload = await payloadOf()
    const transactions = await payload.find({
      collection: 'transactions',
      depth: 0,
      overrideAccess: true,
      where: { cart: { equals: cart.id } },
    })
    expect(transactions.totalDocs).toBe(0)
  })
})
