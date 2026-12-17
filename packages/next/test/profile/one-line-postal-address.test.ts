import { describe, expect, it } from 'vitest'

import { formatPostalAddressLines } from '@pravahaone/core/lib'

import { formatOneLinePostalAddress } from '../../src/profile/account/postal-address-fields'

const options = { defaultCountry: 'US', locale: 'en' }

describe('the one-line address', () => {
  it.each([
    [
      'Germany',
      {
        country: 'DE',
        locality: 'Berlin',
        postalCode: '10117',
        streetAddress: 'Unter den Linden 77',
      },
      '10117 Berlin',
    ],
    [
      'France',
      {
        country: 'FR',
        locality: 'Paris',
        postalCode: '75001',
        streetAddress: '1 Rue de Rivoli',
      },
      '75001 Paris',
    ],
  ])(
    'follows %s’s own order, postcode before the town',
    (_, address, expected) => {
      // The multi-line print, which follows each country's layout, agrees.
      expect(formatPostalAddressLines(address)).toContain(expected)
      expect(formatOneLinePostalAddress(address, options)).toContain(expected)
    },
  )

  it('names a listed state and a country that is not the default', () => {
    expect(
      formatOneLinePostalAddress(
        {
          country: 'US',
          locality: 'Springfield',
          postalCode: '62701',
          region: 'IL',
          streetAddress: '1 Main St',
        },
        { defaultCountry: 'GB', locale: 'en' },
      ),
    ).toBe('1 Main St, Springfield, Illinois 62701, United States')
  })
})
