import { describe, expect, it } from 'vitest'

import { formatShippingAddressLines } from '../../src/store/orders-section'

describe('an order’s shipping address', () => {
  it('prints in its country’s order', () => {
    expect(
      formatShippingAddressLines({
        country: 'GB',
        locality: 'London',
        postalCode: 'SW1A 2AA',
        recipient: 'Ada Lovelace',
        streetAddress: '10 Downing St',
      }),
    ).toEqual([
      'Ada Lovelace',
      '10 Downing St',
      'London',
      'SW1A 2AA',
      'United Kingdom',
    ])
    expect(
      formatShippingAddressLines({
        country: 'US',
        extendedAddress: 'Apt 4',
        locality: 'Springfield',
        postalCode: '62701',
        recipient: 'Sam',
        region: 'IL',
        streetAddress: '123 Main St',
      }),
    ).toEqual([
      'Sam',
      '123 Main St',
      'Apt 4',
      'Springfield, IL 62701',
      'United States',
    ])
  })

  it('prints the district on its own line, where the country’s format puts it', () => {
    expect(
      formatShippingAddressLines({
        country: 'MX',
        dependentLocality: 'Centro',
        extendedAddress: 'Depto 4',
        locality: 'Ciudad de México',
        postalCode: '06000',
        recipient: 'Sam Smith',
        region: 'CMX',
        streetAddress: 'Calle 5 de Mayo 1',
      }),
    ).toEqual([
      'Sam Smith',
      'Calle 5 de Mayo 1',
      'Depto 4',
      'Centro',
      '06000 Ciudad de México, Ciudad de México',
      'Mexico',
    ])
  })

  it('prints the recipient and the organization where the country’s format puts them', () => {
    expect(
      formatShippingAddressLines({
        country: 'US',
        locality: 'Springfield',
        organization: 'Example Organization',
        postalCode: '62701',
        recipient: 'Sam Smith',
        region: 'IL',
        streetAddress: '123 Main St',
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
      formatShippingAddressLines({
        country: 'AT',
        locality: 'Wien',
        organization: 'Example Organization',
        postalCode: '1010',
        recipient: 'Sam Smith',
        streetAddress: 'Musterstraße 1',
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
