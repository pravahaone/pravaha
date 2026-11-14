import { AuthFixtures } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { deliver, payThrough, stripeClient } from './fixtures/stripe'
import { expect, test } from './fixtures/test'

/**
 * A registration paid now, against Stripe's test mode (the `stripe`
 * project in `playwright.config.ts`, present only where the platform's
 * keys are). The request endpoint places the registration and opens a
 * real Checkout Session for it; the payment Stripe's page would have
 * taken is made here through the API with Stripe's test instruments, and
 * what Stripe would then send is replayed from that session and that
 * payment, signed with the site's own secret, each event twice, as a
 * redelivery would be. What it proves: a card pays the booking at once
 * and the ledger says a card paid it; a bank debit leaves the booking
 * `processing` (the account page says so and offers no Pay now, a second
 * checkout is refused) until it clears, when the ledger says a bank
 * transfer paid it.
 */
test.describe('a registration paid through Stripe', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  const stamp = Date.now().toString(36)
  let eventId: number | string
  let eventTitle: string
  let sessionIds: string[]

  test.beforeAll(async () => {
    const payload = await getPayloadClient()
    const waiver = await payload.find({
      collection: 'legal-documents',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: { slug: { equals: 'liability-waiver' } },
    })
    const location = await payload.create({
      collection: 'locations',
      data: {
        active: true,
        name: `Paid hall ${stamp}`,
        slug: `paid-hall-${stamp}`,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('locations', location.id)
    eventTitle = `Paid event ${stamp}`
    const start = new Date(Date.now() + 40 * 24 * 60 * 60 * 1000)
    const event = await payload.create({
      collection: 'events',
      data: {
        _status: 'published',
        attendance: 'any-sessions',
        location: location.id,
        pricing: {
          amount: 2500,
          currency: 'usd',
          mode: 'fixed',
          settlement: 'now',
          unit: 'per-person',
        },
        sessions: [
          {
            capacity: 10,
            endTime: new Date(
              start.getTime() + 2 * 60 * 60 * 1000,
            ).toISOString(),
            label: 'Morning',
            startTime: start.toISOString(),
          },
        ],
        slug: `paid-event-${stamp}`,
        title: eventTitle,
        waiver: waiver.docs[0]!.id,
      } as never,
      overrideAccess: true,
    })
    fixtures.track('events', event.id)
    eventId = event.id
    sessionIds = (event.sessions ?? []).map((session) => String(session.id))
  })

  test.afterAll(async () => {
    const payload = await getPayloadClient()
    const registrations = await payload.find({
      collection: 'registrations',
      depth: 0,
      limit: 50,
      overrideAccess: true,
      where: { event: { equals: eventId } },
    })
    for (const registration of registrations.docs)
      fixtures.track('registrations', registration.id)
    const snapshots = await payload.find({
      collection: 'waiver-snapshots',
      depth: 0,
      limit: 5,
      overrideAccess: true,
      where: { event: { equals: eventId } },
    })
    for (const snapshot of snapshots.docs) {
      fixtures.track('waiver-snapshots', snapshot.id)
    }
    await fixtures.cleanup()
    await auth.cleanup()
  })

  /** A registration placed by the signed-in member, and the session opened for it. */
  const register = async (request: Parameters<typeof deliver>[0]) => {
    const placed = await request.post('/api/registrations/request', {
      data: { eventId, locale: 'en', sessionIds, waiverAccepted: true },
    })
    expect(placed.status()).toBe(201)
    const { checkoutUrl, id } = (await placed.json()) as {
      checkoutUrl: string
      id: number | string
    }
    expect(checkoutUrl).toMatch(/^https:\/\/checkout\.stripe\.com\//)
    const sessionId = /cs_(?:test|live)_[A-Za-z0-9]+/.exec(checkoutUrl)?.[0]
    const session = await stripeClient().checkout.sessions.retrieve(sessionId!)
    expect(session.mode).toBe('payment')
    expect(session.amount_total).toBe(2500)
    expect(session.metadata).toMatchObject({
      bookingCollection: 'registrations',
      bookingId: String(id),
    })
    return { id, session }
  }

  /** The registration's money, as stored. */
  const paymentOf = async (id: number | string) => {
    const payload = await getPayloadClient()
    const registration = await payload.findByID({
      collection: 'registrations',
      depth: 0,
      id,
      overrideAccess: true,
    })
    return registration.payment!
  }

  test('by card: paid at booking, and the ledger says a card paid it', async ({
    context,
    page,
  }) => {
    const member = await auth.createUser({ named: true })
    await auth.signIn(context, member)
    const { id, session } = await register(context.request)
    const intent = await payThrough('pm_card_visa', session, member.email)
    expect(intent.status).toBe('succeeded')

    const paid = {
      ...session,
      payment_intent: intent.id,
      payment_status: 'paid',
      status: 'complete',
    }
    for (const attempt of [1, 2]) {
      const answered = await deliver(
        context.request,
        'checkout.session.completed',
        paid,
      )
      expect(answered.status(), `delivery ${attempt}`).toBe(200)
    }
    expect(await paymentOf(id)).toMatchObject({
      amountPaid: 2500,
      entries: [
        {
          amount: 2500,
          method: 'card',
          processorMethod: 'card',
          reference: intent.id,
          source: 'processor',
        },
      ],
      status: 'paid',
      stripePaymentIntentId: intent.id,
    })

    await page.goto('/en/account/registrations')
    const row = page.getByRole('listitem').filter({ hasText: eventTitle })
    await expect(row).toContainText('paid $25.00')
    await expect(row.getByRole('button', { name: 'Pay now' })).toHaveCount(0)
  })

  test('by bank debit: processing until it clears, nothing asked for twice, then paid as a bank transfer', async ({
    context,
    page,
  }) => {
    const member = await auth.createUser({ named: true })
    await auth.signIn(context, member)
    const { id, session } = await register(context.request)
    const intent = await payThrough(
      'pm_usBankAccount_success',
      session,
      member.email,
    )

    // The session completes unpaid: the debit is in flight.
    const completed = await deliver(
      context.request,
      'checkout.session.completed',
      {
        ...session,
        payment_intent: intent.id,
        payment_status: 'unpaid',
        status: 'complete',
      },
    )
    expect(completed.status()).toBe(200)
    expect(await paymentOf(id)).toMatchObject({
      amountPaid: 0,
      status: 'processing',
      stripeProcessingPaymentIntentId: intent.id,
    })

    // The account page says so and offers no way to pay again; the
    // checkout endpoint refuses one.
    await page.goto('/en/account/registrations')
    const row = page.getByRole('listitem').filter({ hasText: eventTitle })
    await expect(row).toContainText('$25.00 processing')
    // And when the money moves: a bank debit's few days, then nothing more.
    await expect(row).toContainText(
      'A bank debit takes a few business days to clear',
    )
    await expect(row.getByRole('button', { name: 'Pay now' })).toHaveCount(0)
    const again = await context.request.post(
      `/api/registrations/${id}/checkout`,
      {
        data: { locale: 'en' },
      },
    )
    expect(again.status()).toBe(409)

    // It clears: recorded once, as what the charge says paid it.
    const cleared = {
      ...session,
      payment_intent: intent.id,
      payment_status: 'paid',
      status: 'complete',
    }
    for (const attempt of [1, 2]) {
      const answered = await deliver(
        context.request,
        'checkout.session.async_payment_succeeded',
        cleared,
      )
      expect(answered.status(), `delivery ${attempt}`).toBe(200)
    }
    expect(await paymentOf(id)).toMatchObject({
      amountPaid: 2500,
      entries: [
        {
          amount: 2500,
          method: 'bank-transfer',
          processorMethod: 'us_bank_account',
          reference: intent.id,
          source: 'processor',
        },
      ],
      status: 'paid',
      stripeProcessingPaymentIntentId: null,
    })
    await page.reload()
    await expect(
      page.getByRole('listitem').filter({ hasText: eventTitle }),
    ).toContainText('paid $25.00')
  })
})
