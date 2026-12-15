import { describe, expect, it } from 'vitest'

import type { User } from '@pravahaone/payload-profile/types'

import { prefillCheckoutAddress } from '../../src/store/prefill-checkout-address'

const customer = (country: string) =>
  ({
    addresses: [
      {
        country,
        dependentLocality: 'Kothrud',
        extendedAddress: 'Flat 2',
        isPrimary: true,
        locality: 'Pune',
        postalCode: '411038',
        region: 'MH',
        streetAddress: '1 Lane',
      },
    ],
    givenName: 'Asha',
  }) as unknown as User

describe('the checkout address, from the profile', () => {
  it('carries every part of the address, and the country only where the checkout ships', () => {
    expect(prefillCheckoutAddress(customer('IN'), ['IN', 'US'])).toEqual({
      country: 'IN',
      dependentLocality: 'Kothrud',
      extendedAddress: 'Flat 2',
      locality: 'Pune',
      postalCode: '411038',
      recipient: 'Asha',
      region: 'MH',
      streetAddress: '1 Lane',
    })
    expect(
      prefillCheckoutAddress(customer('NP'), ['IN', 'US']).country,
    ).toBeUndefined()
    expect(prefillCheckoutAddress(customer('IN')).country).toBeUndefined()
  })

  it('names the recipient with the title from the site’s titles, and leaves out one not on them', () => {
    const titled = (honorificPrefix: string) =>
      ({ ...customer('IN'), familyName: 'Rao', honorificPrefix }) as User
    const titles = [{ label: 'Capt', value: 'capt' }]
    expect(prefillCheckoutAddress(titled('capt'), [], titles).recipient).toBe(
      'Capt Asha Rao',
    )
    expect(prefillCheckoutAddress(titled('rev'), [], titles).recipient).toBe(
      'Asha Rao',
    )
  })
})
