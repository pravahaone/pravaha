import { randomUUID } from 'node:crypto'
import { expect, type APIRequestContext } from '@playwright/test'

import {
  STRIPE_API_VERSION,
  STRIPE_WEBHOOK_PATH,
  stripeAdapter,
} from '@pravahaone/payload-payment/stripe'

import pravaha from '@/pravaha.config'

/** The same adapter the site under test built from its `.env`. */
export const stripeClient = () =>
  stripeAdapter({ secretKey: process.env.STRIPE_SECRET_KEY! }).client()

/**
 * Posts an event to the platform's webhook route, signed as Stripe signs
 * it, with the site's own secret: the route's signature check and
 * dispatch are under test, and no listener is needed for the run. Each
 * call is a new event, as a redelivery is.
 */
export const deliver = async (
  request: APIRequestContext,
  type: string,
  object: unknown,
) => {
  const stripe = stripeClient()
  const payload = JSON.stringify({
    id: `evt_e2e_${randomUUID().replaceAll('-', '')}`,
    object: 'event',
    api_version: STRIPE_API_VERSION,
    created: Math.floor(Date.now() / 1000),
    data: { object },
    livemode: false,
    pending_webhooks: 0,
    request: { id: null, idempotency_key: null },
    type,
  })
  const signature = stripe.webhooks.generateTestHeaderString({
    payload,
    secret: process.env.STRIPE_WEBHOOK_SECRET!,
  })
  return request.post(`/api${STRIPE_WEBHOOK_PATH}`, {
    data: payload,
    headers: {
      'Content-Type': 'application/json',
      'stripe-signature': signature,
    },
  })
}

/** Stripe's test instruments a payment here is made with. */
export type TestInstrument = 'pm_card_visa' | 'pm_usBankAccount_success'

/** The session's customer, or one made for a session that names none. */
const getCustomer = async (
  session: { customer: null | string | { id: string } },
  email: string,
): Promise<string> =>
  typeof session.customer === 'string'
    ? session.customer
    : (session.customer?.id ??
      (await stripeClient().customers.create({ email })).id)

/**
 * The payment Stripe's hosted page would have taken for a Checkout
 * Session, made through the API with one of Stripe's test instruments: a
 * card pays at once; a bank account goes to `processing` and clears
 * later, as a real debit does. What the platform then reads from the
 * charge is real.
 */
export const payThrough = async (
  instrument: TestInstrument,
  session: {
    amount_total: null | number
    customer: null | string | { id: string }
  },
  email: string,
) => {
  const stripe = stripeClient()
  const intent = await stripe.paymentIntents.create({
    amount: session.amount_total ?? 0,
    confirm: true,
    // The site's, as the session it pays was opened in.
    currency: pravaha.currency.toLowerCase(),
    customer: await getCustomer(session, email),
    ...(instrument === 'pm_usBankAccount_success'
      ? { mandate_data: { customer_acceptance: { type: 'offline' } } }
      : {}),
    payment_method: instrument,
    // Required by an intent that allows redirect-based methods, as the
    // browser's own confirm supplies; neither instrument here uses it.
    return_url: 'http://localhost:3000/en',
  })
  expect(['processing', 'succeeded']).toContain(intent.status)
  return intent
}
