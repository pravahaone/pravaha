import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createPayloadRequest, getPayload, type Payload } from 'payload'

import {
  getStripeWebhooks,
  type StripeWebhookHandler,
} from '@pravahaone/payload-payment/stripe'

import configPromise from '@/payload.config'

type HandlerArgs = Parameters<StripeWebhookHandler>[0]

/**
 * The platform's one Stripe route runs every module's handler for an
 * event, and each module tells its own payments from another's by what its
 * checkout wrote on them. Held here for the whole site: every
 * module's session or payment, as its own checkout makes it, is run
 * through every other module's handler for that event, which must write
 * nothing, queue nothing, call Stripe for nothing, and not fail (a failure
 * answers 500, and Stripe retries the event for days). A booking's donation is
 * the one payment two modules share, and its tests are the modules' own.
 */

let payload: Payload
let member: { id: number | string; publicId?: null | string }

type Fixture = {
  /** The module whose checkout made it. */
  owner: string
  what: string
  events: string[]
  object: Record<string, unknown>
}

const SESSION_EVENTS = [
  'checkout.session.async_payment_failed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.completed',
  'checkout.session.expired',
]

const fixtures = (): Fixture[] => {
  const session = (fields: Record<string, unknown>) => ({
    amount_total: 2500,
    client_reference_id: member.publicId,
    currency: 'usd',
    customer: 'cus_test_owner',
    id: 'cs_test_owner',
    object: 'checkout.session',
    payment_intent: 'pi_test_owner',
    payment_status: 'paid',
    status: 'complete',
    ...fields,
  })
  return [
    {
      events: SESSION_EVENTS,
      object: session({
        metadata: { paymentType: 'donation' },
        mode: 'payment',
      }),
      owner: 'donation',
      what: 'a one-time donation',
    },
    {
      events: SESSION_EVENTS,
      object: session({
        metadata: { paymentType: 'donation' },
        mode: 'subscription',
        payment_intent: null,
        subscription: 'sub_test_owner',
      }),
      owner: 'donation',
      what: 'a monthly donation',
    },
    {
      events: SESSION_EVENTS,
      object: session({
        metadata: {
          bookingCollection: 'registrations',
          bookingId: 'registration_test_owner',
          paymentType: 'event',
        },
        mode: 'payment',
      }),
      owner: 'reservation',
      what: 'a paid registration',
    },
    {
      events: SESSION_EVENTS,
      object: session({
        metadata: {
          bookingCollection: 'reservations',
          bookingId: 'stay_test_owner',
          paymentType: 'stay',
        },
        mode: 'payment',
      }),
      owner: 'reservation',
      what: 'a paid stay',
    },
    {
      events: [
        'payment_intent.amount_capturable_updated',
        'payment_intent.canceled',
        'payment_intent.succeeded',
      ],
      object: {
        amount: 2500,
        currency: 'usd',
        id: 'pi_test_owner',
        metadata: { paymentType: 'store' },
        object: 'payment_intent',
        status: 'succeeded',
      },
      owner: 'store',
      what: 'an order’s payment',
    },
    {
      events: ['charge.refunded'],
      object: {
        amount_refunded: 2500,
        id: 'ch_test_owner',
        object: 'charge',
        payment_intent: 'pi_test_owner',
        refunded: true,
      },
      // Refunds are the payment module's to read, for every module's
      // payments; it asks each module which of its records a payment paid.
      owner: 'payment',
      what: 'an order’s refund',
    },
    {
      events: ['refund.failed'],
      object: {
        amount: 2500,
        currency: 'usd',
        id: 're_test_owner',
        object: 'refund',
        payment_intent: 'pi_test_owner',
      },
      owner: 'payment',
      what: 'an order’s failed refund',
    },
    {
      events: [
        'charge.dispute.closed',
        'charge.dispute.created',
        'charge.dispute.funds_reinstated',
        'charge.dispute.funds_withdrawn',
      ],
      object: {
        amount: 2500,
        charge: 'ch_test_owner',
        currency: 'usd',
        id: 'dp_test_owner',
        object: 'dispute',
        payment_intent: 'pi_test_owner',
        reason: 'fraudulent',
        status: 'needs_response',
      },
      // Disputes are the payment module's to read too, the same way.
      owner: 'payment',
      what: 'an order’s dispute',
    },
  ]
}

const WRITE = /^(create|delete|duplicate|restore|update|upsert)/

/** `payload` as a handler sees it, with every write and every queued job recorded and refused. */
const watched = (target: Payload, writes: string[]): Payload => {
  const refuse =
    (name: string) =>
    async (args?: { collection?: string; slug?: string; task?: string }) => {
      writes.push(
        `${name} ${args?.collection ?? args?.slug ?? args?.task ?? ''}`,
      )
      throw new Error(`${name}: a handler wrote to a payment it does not own`)
    }
  const db = new Proxy(target.db, {
    get: (adapter, key, receiver) =>
      typeof key === 'string' && WRITE.test(key)
        ? refuse(`db.${key}`)
        : Reflect.get(adapter, key, receiver),
  })
  const jobs = new Proxy(target.jobs, {
    get: (queue, key, receiver) =>
      key === 'queue'
        ? refuse('jobs.queue')
        : Reflect.get(queue, key, receiver),
  })
  return new Proxy(target, {
    get: (instance, key, receiver) => {
      if (key === 'db') return db
      if (key === 'jobs') return jobs
      if (typeof key === 'string' && WRITE.test(key)) return refuse(key)
      const value = Reflect.get(instance, key, receiver)
      return typeof value === 'function' ? value.bind(instance) : value
    },
  })
}

/** Stripe as a handler that does not own the event must never reach. */
const untouchable = new Proxy({} as HandlerArgs['stripe'], {
  get: (_, key) => {
    throw new Error(
      `stripe.${String(key)}: a handler called Stripe for a payment it does not own`,
    )
  },
})

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  member = (await payload.create({
    collection: 'users',
    data: {
      email: `webhook-owners-${Date.now()}@example.test`,
      name: 'Webhook Owners',
    } as never,
    overrideAccess: true,
  })) as typeof member
})

afterAll(async () => {
  if (member) {
    await payload.delete({
      collection: 'users',
      id: member.id,
      overrideAccess: true,
    })
  }
})

describe('the Stripe route’s handlers', () => {
  it('are registered by the modules that take payments, and by the payment module for refunds', () => {
    expect(
      getStripeWebhooks(payload)
        .map(({ owner }) => owner)
        .sort(),
    ).toEqual(['donation', 'payment', 'reservation', 'store'])
  })

  it('leave every other module’s payments alone', async () => {
    const ran: string[] = []
    const wrong: string[] = []
    for (const fixture of fixtures()) {
      for (const type of fixture.events) {
        for (const { handlers, owner } of getStripeWebhooks(payload)) {
          const handler = handlers[type]
          if (!handler || owner === fixture.owner) continue
          const writes: string[] = []
          const req = await createPayloadRequest({ payload })
          req.payload = watched(payload, writes)
          const event = {
            data: { object: fixture.object },
            id: `evt_${owner}_${type}`,
            object: 'event',
            type,
          } as unknown as HandlerArgs['event']
          ran.push(`${owner} ← ${fixture.what} (${type})`)
          try {
            await handler({ event, req, stripe: untouchable })
          } catch (error) {
            wrong.push(
              `${owner} on ${fixture.what} (${type}): ${(error as Error).message}`,
            )
            continue
          }
          if (writes.length) {
            wrong.push(
              `${owner} on ${fixture.what} (${type}) wrote ${writes.join(', ')}`,
            )
          }
        }
      }
    }
    // Not vacuous: donation and reservation both handle a completed
    // session, so each sees the other's.
    expect(ran).toContain(
      'reservation ← a one-time donation (checkout.session.completed)',
    )
    expect(ran).toContain(
      'donation ← a paid registration (checkout.session.completed)',
    )
    expect(wrong).toEqual([])
  })
})
