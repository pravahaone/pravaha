import {
  HONORIFIC_PREFIX_OPTIONS,
  getHonorificLabel,
  type HonorificOption,
} from '@pravahaone/payload-profile/labels'
import type { User } from '@pravahaone/payload-profile/types'
import type { ShippingAddressInput } from '@pravahaone/payload-store/lib'

/**
 * Initial values for the checkout's "add a new address" form: the order's
 * address parts (`ShippingAddressInput`), and the phone the order is
 * reached at.
 */
export type CheckoutAddressPrefill = Partial<ShippingAddressInput> & {
  phone?: string
}

/** The parts of a profile address the checkout form copies, by name. */
const COPIED_PARTS = [
  'streetAddress',
  'extendedAddress',
  'dependentLocality',
  'locality',
  'region',
  'postalCode',
] as const

/**
 * Returns the checkout address form prefilled from the signed-in customer's
 * profile: the recipient from their honorific and name, the primary phone
 * and every part of the primary address (the first when none is marked).
 * Empty for a customer with nothing saved; never throws.
 *
 * The country is prefilled only when it is among `countries`, the ones the
 * checkout ships to, since a wrong country is worse than an empty picker;
 * with no `countries`, no country is. The honorific is labeled from
 * `titles`, the site's (the built-in ones unless given).
 */
export const prefillCheckoutAddress = (
  user: User,
  countries: readonly string[] = [],
  titles: readonly HonorificOption[] = HONORIFIC_PREFIX_OPTIONS,
): CheckoutAddressPrefill => {
  const primaryAddress =
    (user.addresses ?? []).find((row) => row.isPrimary) ??
    (user.addresses ?? [])[0] ??
    null
  const primaryPhone =
    (user.phones ?? []).find((row) => row.isPrimary) ??
    (user.phones ?? [])[0] ??
    null

  const prefill: CheckoutAddressPrefill = {}

  const recipient = [
    getHonorificLabel(user.honorificPrefix, titles),
    user.givenName?.trim(),
    user.familyName?.trim(),
  ]
    .filter(Boolean)
    .join(' ')
  if (recipient) prefill.recipient = recipient
  if (primaryPhone?.number) prefill.phone = primaryPhone.number

  if (primaryAddress) {
    for (const part of COPIED_PARTS) {
      const value = primaryAddress[part]
      if (value) prefill[part] = value
    }
    if (primaryAddress.country && countries.includes(primaryAddress.country)) {
      prefill.country = primaryAddress.country
    }
  }

  return prefill
}
