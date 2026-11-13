import { describe, expect, it } from 'vitest'

import { shippingAddressLines } from '../../src/store/orders-section'

describe('an order’s shipping address', () => {
  it('prints in its country’s order', () => {
    expect(
      shippingAddressLines({
        addressLine1: '10 Downing St',
        city: 'London',
        country: 'GB',
        firstName: 'Ada',
        lastName: 'Lovelace',
        postalCode: 'SW1A 2AA',
      }),
    ).toEqual([
      'Ada Lovelace',
      '10 Downing St',
      'London',
      'SW1A 2AA',
      'United Kingdom',
    ])
    expect(
      shippingAddressLines({
        addressLine1: '123 Main St',
        addressLine2: 'Apt 4',
        city: 'Springfield',
        country: 'US',
        firstName: 'Sam',
        postalCode: '62701',
        state: 'IL',
      }),
    ).toEqual([
      'Sam',
      '123 Main St',
      'Apt 4',
      'Springfield, IL 62701',
      'United States',
    ])
  })
})
