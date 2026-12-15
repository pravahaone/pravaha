import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import { DONATION_PATHS } from '@pravahaone/payload-donation'

import config from '../../dev/donation.config'
import { getAccessRegistry, getAccessDeclaration } from '../../src/access'
import { GRANT_SUPERUSER_TEST_CONTEXT } from '../../src/access/testing'
import {
  getAccountNav,
  requirePravahaRegistry,
  getReservedPaths,
} from '../../src/plugin'

/**
 * The donation plugin under `pravaha()`: what the platform registers for
 * it, which the plugin tells it none of, and the account a donation names
 * read through the platform's people access.
 */

let payload: Payload
const stamp = Date.now().toString(36)

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

const account = async (name: string, roles: string[] = []) =>
  payload.create({
    collection: 'users',
    data: {
      email: `${name}-${stamp}@example.test`,
      grants: roles.map((role) => ({ note: 'test', role })),
      password: 'int-test-password-1',
    } as never,
    context: GRANT_SUPERUSER_TEST_CONTEXT,
    overrideAccess: true,
  })

describe('donationPlugin() under pravaha()', () => {
  it('declares the capabilities and roles', () => {
    const { capabilities, roles } = getAccessRegistry(payload)
    for (const key of ['donation.readDonations', 'donation.manageDonations']) {
      expect(capabilities.get(key)?.module, key).toBe('donation')
    }
    expect(roles.get('donation:recorder')?.grants).toEqual(
      [
        'core.panel',
        'donation.manageDonations',
        'donation.readDonations',
        'profile.find',
      ].sort(),
    )
    // The legal entities are the location module's; this role keeps them.
    expect(roles.get('donation:administrator')?.grants).toContain(
      'location.manageLegalEntities',
    )
    for (const key of ['donation:administrator', 'donation:recorder']) {
      expect(roles.get(key)?.requires.twoFactor, key).toBe(true)
    }
  })

  it('reserves its paths, registers its account navigation, and declares each ledger to the audit', () => {
    for (const path of DONATION_PATHS) {
      expect(getReservedPaths(payload.config)).toContainEqual([
        path,
        'donation',
      ])
    }
    expect(
      getAccountNav(payload.config, 'account').map((entry) => entry.href),
    ).toContain('/account/donations')
    const { own } = requirePravahaRegistry(payload.config).defaultAccess
    for (const slug of ['donations', 'recurring-donations'] as const) {
      expect(
        getAccessDeclaration(own.get(`collections.${slug}.read`)),
        slug,
      ).toEqual({
        capabilities: ['donation.readDonations', 'donation.manageDonations'],
        kind: 'owner',
      })
      expect(
        getAccessDeclaration(own.get(`collections.${slug}.update`)),
        slug,
      ).toEqual({
        capabilities: ['donation.manageDonations'],
        kind: 'capability',
      })
    }
  })

  it('shows the donation recorder a donor as a found person: a name, an email and a phone, and no more', async () => {
    const donor = await account('found-donor')
    const recorder = await account('finding-recorder', ['donation:recorder'])
    const location = await payload.create({
      collection: 'locations',
      data: { name: `Main ${stamp}`, slug: `main-${stamp}` } as never,
      overrideAccess: true,
    })
    const donation = await payload.create({
      collection: 'donations',
      data: {
        amount: 2500,
        currency: 'usd',
        donatedAt: new Date().toISOString(),
        donor: donor.id,
        location: location.id,
        method: 'check',
        status: 'completed',
      } as never,
      depth: 0,
      overrideAccess: true,
    })
    const withDonor = (await payload.findByID({
      collection: 'donations',
      id: donation.id,
      depth: 1,
      overrideAccess: false,
      user: recorder as never,
    })) as unknown as { donor: Record<string, unknown> }
    expect(withDonor.donor.email).toBe(`found-donor-${stamp}@example.test`)
    // Every account has a public id; a finder is not shown it. (A hidden
    // array comes back empty, not absent: that is Payload's way.)
    expect(withDonor.donor.publicId).toBeUndefined()
    expect(withDonor.donor.addresses ?? []).toEqual([])
    expect(withDonor.donor.grants ?? []).toEqual([])
  })
})
