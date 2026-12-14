import { describe, expect, it } from 'vitest'

import type { User } from '@pravahaone/payload-profile/types'

import { prefillCheckoutAddress } from '../../src/store/prefill-checkout-address'

const customer = (country: string) =>
  ({
    addresses: [
      { city: 'Pune', country, isPrimary: true, streetAddress: '1 Lane' },
    ],
    givenName: 'Asha',
  }) as unknown as User

describe('the checkout address, from the profile', () => {
  it('carries the country only where the checkout ships', () => {
    expect(prefillCheckoutAddress(customer('IN'), ['IN', 'US'])).toMatchObject({
      addressLine1: '1 Lane',
      city: 'Pune',
      country: 'IN',
      firstName: 'Asha',
    })
    expect(
      prefillCheckoutAddress(customer('NP'), ['IN', 'US']).country,
    ).toBeUndefined()
    expect(prefillCheckoutAddress(customer('IN')).country).toBeUndefined()
  })

  it('labels the title from the site’s titles, and leaves out one not on them', () => {
    const titled = (honorificPrefix: string) =>
      ({ ...customer('IN'), honorificPrefix }) as User
    const titles = [{ label: 'Capt', value: 'capt' }]
    expect(prefillCheckoutAddress(titled('capt'), [], titles).title).toBe(
      'Capt',
    )
    expect(
      prefillCheckoutAddress(titled('rev'), [], titles).title,
    ).toBeUndefined()
  })
})
