import type { FrameLocator, Page } from '@playwright/test'

import { AuthFixtures, mailSink, type TestUser } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { deliver, stripeClient } from './fixtures/stripe'
import { expect, test } from './fixtures/test'

/**
 * The store's payment, end to end against Stripe's test mode (the
 * `stripe` project in `playwright.config.ts`, present only where the
 * platform's three keys are). What a unit test cannot prove: a card
 * entered in the Payment Element's iframe places a hold on a
 * PaymentIntent the server priced, the order the server records from it
 * is what the customer sees, and the customer's cancel releases the hold
 * on Stripe's side; a hold placed without the browser's confirm is turned
 * into the order by `payment_intent.amount_capturable_updated` on the
 * platform's webhook route, marking the order shipped captures it on
 * Stripe's side, and a refund made there comes back through
 * `charge.refunded` and marks the order. The
 * webhook events are signed here with the site's own secret and
 * posted to the route, so the route's signature check and dispatch are
 * under test and no listener is needed for the run; a `stripe listen`
 * that is also forwarding delivers the same events again, which the
 * handlers absorb.
 */

const CARD = '4242424242424242'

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

/**
 * The Payment Element's frame that holds the card fields. Stripe mounts
 * several iframes under the same title (an accessory frame beside the
 * one with the inputs), so the frame is found by what is inside it.
 */
const cardFrame = async (page: Page): Promise<FrameLocator> => {
  const frames = page.locator('iframe[title="Secure payment input frame"]')
  let found: FrameLocator | undefined
  await expect
    .poll(
      async () => {
        for (let i = 0; i < (await frames.count()); i += 1) {
          const candidate = frames.nth(i).contentFrame()
          if (await candidate.getByPlaceholder('1234 1234 1234 1234').count()) {
            found = candidate
            return true
          }
        }
        return false
      },
      {
        message: 'the Payment Element never showed a card number field',
        timeout: 20_000,
      },
    )
    .toBe(true)
  return found!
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

  /** A customer with a saved address and a cart holding two of the product. */
  const customerWithCart = async (user: TestUser) => {
    const payload = await payloadOf()
    const address = await payload.create({
      collection: 'addresses',
      data: {
        addressLine1: '1 Test Street',
        city: 'Springfield',
        country: 'US',
        customer: user.id,
        firstName: 'E2E',
        lastName: 'Customer',
        postalCode: '62701',
        state: 'IL',
      } as never,
      overrideAccess: true,
    })
    fixtures.track('addresses', address.id)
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

  test('a card paid in the Payment Element becomes the order the customer sees', async ({
    context,
    page,
  }) => {
    // Three round trips to Stripe and, on a dev server, the first compile
    // of the orders page and its API: this one needs longer than the rest.
    test.slow()
    const user = await auth.createUser()
    await auth.signIn(context, user)
    const { cart } = await customerWithCart(user)
    const mailMarker = mailSink.latestFor(user.email)?.file

    await page.goto('/en/store/checkout')
    await expect(page.getByText('E2E paid book')).toBeVisible()
    await page.getByLabel('Contact phone').fill('+13125550100')

    // The summary is the server's price: 2 × $12.50 plus the $4.00 rate.
    await expect(page.getByText('$29.00').first()).toBeVisible()
    await page.getByRole('button', { name: 'Continue to payment' }).click()

    const element = await cardFrame(page)
    await element.getByPlaceholder('1234 1234 1234 1234').fill(CARD)
    await element.getByPlaceholder('MM / YY').fill('12 / 34')
    await element.getByPlaceholder('CVC').fill('123')
    const zip = element.getByPlaceholder('12345')
    if (await zip.count()) await zip.fill('62701')

    // What the pay step said and did, for the failure that names nothing.
    const responses: string[] = []
    page.on('response', (response) => {
      const url = response.url()
      if (url.includes('/api/payments/')) {
        void response
          .text()
          .catch(() => '')
          .then((body) =>
            responses.push(`${response.status()} ${url} ${body.slice(0, 300)}`),
          )
      } else if (/stripe\.com\/v1\//.test(url)) {
        responses.push(`${response.status()} ${url}`)
      }
    })
    const consoleErrors: string[] = []
    page.on('console', (message) => {
      if (message.type() !== 'log') {
        consoleErrors.push(`[${message.type()}] ${message.text()}`)
      }
    })
    const paymentSection = page.locator('section', {
      has: page.getByRole('heading', { name: 'Payment' }),
    })

    // The site's header is sticky; a button scrolled to the viewport's top
    // edge sits under it, so the button is centered before the click.
    const pay = page.getByRole('button', { name: /^Pay \$29\.00$/ })
    await pay.evaluate((element) =>
      element.scrollIntoView({ block: 'center', behavior: 'instant' }),
    )
    await pay.click()
    const seen: string[] = []
    const placed = () => /\/en\/account\/orders\?placed=/.test(page.url())
    const deadline = Date.now() + 60_000
    while (!placed() && Date.now() < deadline) {
      await page.waitForTimeout(500)
      if (placed()) break
      // A bounded read: once the checkout navigates away the section is
      // gone, and an unbounded locator would wait for it forever.
      const text = await paymentSection
        .innerText({ timeout: 1_000 })
        .catch(() => '(gone)')
      if (seen.at(-1) !== text) seen.push(text)
    }
    if (!placed()) {
      await test.info().attach('after-pay', {
        body: await page.screenshot({ fullPage: true }),
        contentType: 'image/png',
      })
      throw new Error(
        [
          `No orders page after paying; the browser is at ${page.url()}.`,
          `Payment section over time:\n${seen.join('\n---\n')}`,
          `Payment section: ${await paymentSection.innerText({ timeout: 1_000 }).catch(() => '(gone)')}`,
          `Payment responses:\n${responses.join('\n') || '(none)'}`,
          `Console errors:\n${consoleErrors.join('\n') || '(none)'}`,
        ].join('\n\n'),
      )
    }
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
        cartID: cart.id,
        contactPhone: '+13125550100',
        currency: 'USD',
        fulfillment: { method: 'ship', addressId: String(address.id) },
      },
    })
    expect(opened.status()).toBe(200)
    const { paymentIntentID } = (await opened.json()) as {
      paymentIntentID: string
    }

    // Held on Stripe's side; the browser that would have confirmed is gone.
    const stripe = stripeClient()
    const held = await stripe.paymentIntents.confirm(paymentIntentID, {
      payment_method: 'pm_card_visa',
      // Required by an intent that allows redirect-based methods, as the
      // browser's own confirm supplies; a card never uses it.
      return_url: 'http://localhost:3000/en/store/checkout',
    })
    expect(held.status).toBe('requires_capture')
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
