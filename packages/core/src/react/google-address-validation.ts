import {
  validateAddress as validateWith,
  type AddressInput,
  type AddressValidationResult,
} from '@pravahaone/payload-fields/address/react'

import { isExactlyTrue } from '../env/parsers'

export type { AddressInput }

/**
 * Validates an address for a site's form with Google Address Validation, on the
 * site's browser key and its USPS CASS switch: `NEXT_PUBLIC_*` literals, which
 * Next inlines at build.
 */
export const validateAddress = (
  input: AddressInput,
): Promise<AddressValidationResult> =>
  validateWith(input, {
    apiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
    uspsCass: isExactlyTrue(process.env.NEXT_PUBLIC_GOOGLE_ADDRESS_USPS_CASS),
  })
