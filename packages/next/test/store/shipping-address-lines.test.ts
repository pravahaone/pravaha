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

  it('prints the name and the company where the country’s format puts them', () => {
    expect(
      shippingAddressLines({
        addressLine1: '123 Main St',
        city: 'Springfield',
        company: 'Example Organization',
        country: 'US',
        firstName: 'Sam',
        lastName: 'Smith',
        postalCode: '62701',
        state: 'IL',
      }),
    ).toEqual([
      'Sam Smith',
      'Example Organization',
      '123 Main St',
      'Springfield, IL 62701',
      'United States',
    ])
    // Austria writes the organization above the person.
    expect(
      shippingAddressLines({
        addressLine1: 'Musterstraße 1',
        city: 'Wien',
        company: 'Example Organization',
        country: 'AT',
        firstName: 'Sam',
        lastName: 'Smith',
        postalCode: '1010',
      }),
    ).toEqual([
      'Example Organization',
      'Sam Smith',
      'Musterstraße 1',
      '1010 Wien',
      'Austria',
    ])
  })
})
