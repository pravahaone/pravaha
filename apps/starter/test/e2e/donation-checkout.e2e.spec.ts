import type { APIRequestContext } from '@playwright/test'

import { AuthFixtures, mailSink } from './fixtures/auth'
import { Fixtures, getPayloadClient } from './fixtures/content'
import { deliver, payThrough, stripeClient } from './fixtures/stripe'
import { expect, test } from './fixtures/test'

/**
 * A donation against Stripe's test mode (the `stripe` project in
 * `playwright.config.ts`, present only where the platform's keys are). The
 * checkout endpoint opens a real Checkout Session for the signed-in donor;
 * the payment Stripe's page would have taken is made here through the API
 * with Stripe's test instruments (a card, a bank account that succeeds);
 * what Stripe would then send is replayed from that session and that
 * payment, signed with the site's own webhook secret, and each event
 * is sent twice, as a redelivery would be. What it proves: the donation is
 * recorded once, against the donor the session names, as what paid it,
 * read from the real charge, with its receipt; a bank debit, which
 * completes the session unpaid, is recorded once it clears; a monthly
 * donation's plan is written from its session, each charge from its
 * invoice, once, as what paid the invoice, and its cancellation from the
 * subscription's end. Paying on Stripe's hosted page is Stripe's; the
 * session is paid here by the event that says so.
 */

/** The id Stripe gives a Checkout Session, out of the hosted page's address. */
const getSessionId = (url: string): string => {
  const id = /cs_(?:test|live)_[A-Za-z0-9]+/.exec(url)?.[0]
  if (!id) throw new Error(`no Checkout Session id in ${url}`)
  return id
}

test.describe('a card donation through Stripe', () => {
  const auth = new AuthFixtures()
  const fixtures = new Fixtures()
  const stamp = Date.now().toString(36)

  test.afterAll(async () => {
    await fixtures.cleanup()
    await auth.cleanup()
  })

  /** The rows a donor's donations left, for cleanup and for counting. */
  const getDonations = async (donor: number | string) => {
    const payload = await getPayloadClient()
    const { docs } = await payload.find({
      collection: 'donations',
      depth: 0,
      limit: 20,
      overrideAccess: true,
      where: { donor: { equals: donor } },
    })
    return docs as unknown as {
      amount: number
      externalReference?: null | string
      id: number | string
      method?: null | string
      processorMethod?: null | string
      receiptSent?: boolean | null
    }[]
  }

  /** The Checkout Session the endpoint opened for a signed-in donor. */
  const openSession = async (
    request: APIRequestContext,
    data: { amount: number; frequency: 'monthly' | 'once' },
  ) => {
    const opened = await request.post('/api/donations/checkout', {
      data: { ...data, locale: 'en' },
    })
    expect(opened.status()).toBe(200)
    const { url } = (await opened.json()) as { url: string }
    expect(url).toMatch(/^https:\/\/checkout\.stripe\.com\//)
    return stripeClient().checkout.sessions.retrieve(getSessionId(url))
  }

  test('once, by card: recorded once from the session as a card, with its receipt', async ({
    context,
  }) => {
    const donor = await auth.createUser()
    await auth.signIn(context, donor)
    const session = await openSession(context.request, {
      amount: 2500,
      frequency: 'once',
    })
    expect(session.mode).toBe('payment')
    expect(session.amount_total).toBe(2500)
    const marker = mailSink.latestFor(donor.email)?.file
    const intent = await payThrough('pm_card_visa', session, donor.email)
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

    const rows = await getDonations(donor.id)
    for (const row of rows) fixtures.track('donations', row.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      amount: 2500,
      externalReference: intent.id,
      method: 'card',
      processorMethod: 'card',
    })
    const receipt = await mailSink.waitFor(donor.email, { after: marker })
    expect(receipt.text).toContain('$25.00')
  })

  test('once, by card, as a visitor: recorded under the address Stripe took, with no account', async ({
    request,
  }) => {
    const email = `guest-giver-${stamp}@example.test`
    const opened = await request.post('/api/donations/checkout', {
      data: { amount: 1500, frequency: 'once', locale: 'en' },
      // The token the always-pass test secret accepts (see the config).
      headers: { 'x-captcha-response': 'XXXX.DUMMY.TOKEN.XXXX' },
    })
    expect(opened.status()).toBe(200)
    const { url } = (await opened.json()) as { url: string }
    const session = await stripeClient().checkout.sessions.retrieve(
      getSessionId(url),
    )
    // A guest's session names no account.
    expect(session.client_reference_id).toBeNull()
    const intent = await payThrough('pm_card_visa', session, email)
    const answered = await deliver(request, 'checkout.session.completed', {
      ...session,
      customer_details: { email, name: 'Guest Giver' },
      payment_intent: intent.id,
      payment_status: 'paid',
      status: 'complete',
    })
    expect(answered.status()).toBe(200)

    const payload = await getPayloadClient()
    const { docs } = await payload.find({
      collection: 'donations',
      depth: 0,
      overrideAccess: true,
      where: { externalReference: { equals: intent.id } },
    })
    for (const row of docs) fixtures.track('donations', row.id)
    expect(docs).toHaveLength(1)
    expect(docs[0]).toMatchObject({
      amount: 1500,
      email,
      name: 'Guest Giver',
    })
    expect(docs[0]!.donor ?? null).toBeNull()
    const receipt = await mailSink.waitFor(email)
    expect(receipt.text).toContain('$15.00')
  })

  test('once, by bank debit: nothing until it clears, then recorded once as a bank transfer', async ({
    context,
  }) => {
    const donor = await auth.createUser()
    await auth.signIn(context, donor)
    const session = await openSession(context.request, {
      amount: 3000,
      frequency: 'once',
    })
    const intent = await payThrough(
      'pm_usBankAccount_success',
      session,
      donor.email,
    )

    // The session completes unpaid: the debit is in flight, and no donation
    // is recorded yet.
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
    expect(await getDonations(donor.id)).toHaveLength(0)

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
    const rows = await getDonations(donor.id)
    for (const row of rows) fixtures.track('donations', row.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      amount: 3000,
      externalReference: intent.id,
      method: 'bank-transfer',
      processorMethod: 'us_bank_account',
    })
  })

  test('monthly: the plan from its session, each charge from its invoice, the end from Stripe', async ({
    context,
  }) => {
    const payload = await getPayloadClient()
    const donor = await auth.createUser()
    await auth.signIn(context, donor)
    const session = await openSession(context.request, {
      amount: 1800,
      frequency: 'monthly',
    })
    expect(session.mode).toBe('subscription')
    expect(typeof session.customer).toBe('string')
    const customer = session.customer as string

    const subscription = `sub_e2e_${stamp}`
    for (const attempt of [1, 2]) {
      const answered = await deliver(
        context.request,
        'checkout.session.completed',
        { ...session, status: 'complete', subscription },
      )
      expect(answered.status(), `delivery ${attempt}`).toBe(200)
    }
    const plans = await payload.find({
      collection: 'recurring-donations',
      depth: 0,
      overrideAccess: true,
      where: { processorReference: { equals: subscription } },
    })
    for (const plan of plans.docs)
      fixtures.track('recurring-donations', plan.id)
    expect(plans.docs).toHaveLength(1)
    expect(plans.docs[0]).toMatchObject({ amount: 1800, status: 'active' })

    // A month's invoice, paid by the card on the customer, as Billing
    // would pay it; the event carries the real invoice, which names no
    // subscription of its own, so the plan's is put on it.
    const stripe = stripeClient()
    const card = await stripe.paymentMethods.attach('pm_card_visa', {
      customer,
    })
    const drafted = await stripe.invoices.create({
      auto_advance: false,
      customer,
    })
    await stripe.invoiceItems.create({
      amount: 1800,
      currency: 'usd',
      customer,
      invoice: drafted.id,
    })
    await stripe.invoices.finalizeInvoice(drafted.id)
    const paidInvoice = await stripe.invoices.pay(drafted.id, {
      payment_method: card.id,
    })
    expect(paidInvoice.status).toBe('paid')
    expect(paidInvoice.amount_paid).toBe(1800)
    const invoice = {
      ...paidInvoice,
      parent: {
        subscription_details: { subscription },
        type: 'subscription_details',
      },
    }
    for (const attempt of [1, 2]) {
      const answered = await deliver(context.request, 'invoice.paid', invoice)
      expect(answered.status(), `delivery ${attempt}`).toBe(200)
    }
    const rows = await getDonations(donor.id)
    for (const row of rows) fixtures.track('donations', row.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      amount: 1800,
      externalReference: invoice.id,
      method: 'card',
      processorMethod: 'card',
    })

    const ended = await deliver(
      context.request,
      'customer.subscription.deleted',
      { id: subscription, object: 'subscription', status: 'canceled' },
    )
    expect(ended.status()).toBe(200)
    const plan = await payload.findByID({
      collection: 'recurring-donations',
      id: plans.docs[0]!.id,
      depth: 0,
      overrideAccess: true,
    })
    expect(plan.status).toBe('canceled')
  })
})
