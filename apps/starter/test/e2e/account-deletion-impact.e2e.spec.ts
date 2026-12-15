import { getContentMessages } from '@pravahaone/payload-content/messages'
import { getDonationMessages } from '@pravahaone/payload-donation/messages'
import { getPaymentMessages } from '@pravahaone/payload-payment/messages'
import { getProfileOptions } from '@pravahaone/payload-profile'
import { getHeldRecordFields } from '@pravahaone/payload-profile/account'
import { getProfileMessages } from '@pravahaone/payload-profile/messages'
import { getPublicationMessages } from '@pravahaone/payload-publication/messages'
import { getReservationMessages } from '@pravahaone/payload-reservation/messages'
import { getStoreMessages } from '@pravahaone/payload-store/messages'
import { getSubscriptionMessages } from '@pravahaone/payload-subscription/messages'

import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * `GET /api/users/account-deletion-impact`: what is at stake, shown on the
 * closure page before anyone types a password. The endpoint wraps
 * profile's `countProfileRecords`, the records registry's scan, whose
 * choice of collections and fields is the registry's to test. Held here: a
 * fresh account reports nothing, a seeded one reports the real count under
 * the real collection and field, every kind of record has words, and a
 * signed-out caller is refused.
 */

/** Whether a dotted message key leads to a string in a messages tree. */
const hasMessage = (messages: object, key: string): boolean =>
  typeof key
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        node && typeof node === 'object'
          ? (node as Record<string, unknown>)[part]
          : undefined,
      messages,
    ) === 'string'

test.describe('account deletion impact counts', () => {
  const auth = new AuthFixtures()

  test.afterAll(async () => {
    await auth.cleanup()
  })

  test('a fresh account has nothing at stake', async ({ context }) => {
    const user = await auth.createUser()
    await auth.signIn(context, user)

    const response = await context.request.get(
      '/api/users/account-deletion-impact',
    )
    expect(response.status()).toBe(200)

    const body = (await response.json()) as {
      counts?: { collection: string; count: number; field: string }[]
    }

    expect(
      body.counts,
      'a brand-new fixture account must not already have records attached',
    ).toEqual([])
  })

  test('a seeded record is reflected by collection, field and count', async ({
    context,
    page,
  }) => {
    const payload = await getPayloadClient()
    const user = await auth.createUser()
    await auth.signIn(context, user)

    // A real record through the Local API, not a mock of the scan, so a
    // change to `donations.donor` or its place in the registry shows here.
    await payload.create({
      collection: 'donations',
      // `as never`: `TestUser.id` is `number | string`, which the generated
      // `donor` type (`number | User`) does not accept.
      data: {
        amount: 2_500,
        currency: 'usd',
        donatedAt: new Date().toISOString(),
        donor: user.id,
        method: 'cash',
        status: 'completed',
      } as never,
      overrideAccess: true,
    })

    const response = await context.request.get(
      '/api/users/account-deletion-impact',
    )
    expect(response.status()).toBe(200)

    const body = (await response.json()) as {
      counts?: { collection: string; count: number; field: string }[]
    }

    // With the message key the donation module registered, so the page
    // words the row in the member's language.
    expect(body.counts).toContainEqual({
      collection: 'donations',
      count: 1,
      field: 'donor',
      label: 'donation.records.donations',
    })

    // The account loads in the browser and the page then asks for the scan
    // of every collection: two round trips before these words, and under a
    // full parallel run they have taken longer than the default five seconds.
    await page.goto('/en/account/delete-account')
    await expect(page.getByText('This account currently has:')).toBeVisible({
      timeout: 20_000,
    })
    await expect(
      page.getByRole('listitem').filter({ hasText: /^1 donation$/ }),
    ).toBeVisible()

    await page.goto('/es/account/delete-account')
    await expect(
      page.getByRole('listitem').filter({ hasText: /^1 donación$/ }),
    ).toBeVisible()
  })

  test('every kind of record a member can hold has words for it', async () => {
    // A row without a label reaches the member as a collection's slug. The
    // scan is the registry's own, so a collection added later is held to
    // this the day it relates to `users`, unless the site names the
    // row as kept about a person and not theirs to lose
    // (`incidentalRecords`), which keeps it off the page altogether.
    const payload = await getPayloadClient()
    const labels = getProfileOptions(payload).recordLabels
    const english = await Promise.all(
      [
        getContentMessages,
        getDonationMessages,
        getPaymentMessages,
        getSubscriptionMessages,
        getProfileMessages,
        getPublicationMessages,
        getReservationMessages,
        getStoreMessages,
      ].map((load) => load('en')),
    )

    const unworded = getHeldRecordFields(payload)
      .map(({ collection, field }) => `${collection}.${field}`)
      .filter((record) => {
        const key = labels[record]
        return !key || !english.some((messages) => hasMessage(messages, key))
      })

    expect(unworded).toEqual([])
  })

  test('signed out, the endpoint refuses rather than reporting nothing', async ({
    request,
  }) => {
    // 401, not an empty list: `{ counts: [] }` would read as an account with
    // nothing at stake, and a page fetching before its session resolves
    // would tell the member so.
    const response = await request.get('/api/users/account-deletion-impact', {
      failOnStatusCode: false,
    })

    expect(response.status()).toBe(401)
  })
})
