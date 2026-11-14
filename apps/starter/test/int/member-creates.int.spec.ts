import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { Forbidden, getPayload, type Payload } from 'payload'

import configPromise from '@/payload.config'

/**
 * A record an endpoint writes on a member's behalf is written by that
 * endpoint alone: it checks what the member may ask for (the price, the
 * room left, the waiver, the payment) before it writes. A member's own
 * `create` on the collection would skip every one of those checks, so the
 * collection refuses it, for a member and for a visitor. The access matrix
 * shows what each rule declares; this holds the rule for the collections
 * where a declared `create` is a hole, through Payload's own operation, so
 * a rule loosened by a change, a plugin or deny-by-default access fails here rather
 * than in a diff to read.
 */

/** Each collection an endpoint writes for a member, and what writes it. */
const WRITTEN_BY_AN_ENDPOINT: Record<string, string> = {
  donations: 'the Stripe webhook, after a checkout the donation module opened',
  orders: 'the store’s payment routes and the Stripe webhook',
  'pending-email-links': 'POST /api/users/request-add-email',
  'recurring-donations': 'the Stripe webhook, after a monthly checkout',
  reservations: 'POST /api/reservations/request',
  registrations: 'POST /api/registrations/request',
  subscribers: 'POST /api/subscribers/subscribe and /preferences',
  suppressions: 'an unsubscribe, a bounce or a complaint',
  transactions: 'the store’s payment routes',
  'user-merge-requests': 'POST /api/users/:id/merge-requests',
  'waiver-snapshots': 'a booking’s request, as it takes the waiver',
}

let payload: Payload
let member: { id: number | string }

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  member = await payload.create({
    collection: 'users',
    data: {
      email: `member-creates-${Date.now()}@example.test`,
      name: 'Member Creates',
    } as never,
    overrideAccess: true,
  })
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

describe('a record an endpoint writes for a member', () => {
  it('is in this site', () => {
    const slugs = new Set<string>(
      payload.config.collections.map(({ slug }) => slug),
    )
    expect(
      Object.keys(WRITTEN_BY_AN_ENDPOINT).filter((slug) => !slugs.has(slug)),
    ).toEqual([])
  })

  it.each(Object.entries(WRITTEN_BY_AN_ENDPOINT))(
    'is not created in %s by a member or a visitor directly (it is %s’s)',
    async (collection) => {
      for (const user of [member, undefined]) {
        const attempt = payload.create({
          collection: collection as never,
          data: {} as never,
          overrideAccess: false,
          ...(user ? { user: user as never } : {}),
        })
        // Refused before the data is read: a validation error would mean
        // the rule let the caller in.
        await expect(attempt).rejects.toBeInstanceOf(Forbidden)
      }
    },
  )
})
