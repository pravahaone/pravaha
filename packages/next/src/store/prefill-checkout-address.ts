import {
  HONORIFIC_PREFIX_OPTIONS,
  honorificLabel,
  type HonorificOption,
} from '@pravahaone/payload-profile/labels'
import type { User } from '@pravahaone/payload-profile/types'

/**
 * Initial values for the checkout's "add a new address" form, in the
 * ecommerce plugin's own `addresses` field names, which differ from the
 * profile's address rows and are not a shared type. The binding's, which
 * holds both: the store reads no profile.
 */
export type CheckoutAddressPrefill = {
  addressLine1?: string
  addressLine2?: string
  city?: string
  country?: string
  firstName?: string
  lastName?: string
  phone?: string
  postalCode?: string
  state?: string
  title?: string
}

/**
 * The checkout address form prefilled from the signed-in customer's
 * profile: their name and honorific, the primary phone and the primary
 * address (the first row when none is marked). Empty for a customer with
 * nothing saved; never throws. The country is prefilled only when it is
 * among `countries`, the ones the checkout ships to (the ecommerce
 * plugin's `defaultCountries`, which the address step reads), since a
 * silently wrong country is worse than a blank picker; none are given, no
 * country is. The title is labeled from `titles`, the site's (the
 * platform's own unless given). `company` has no profile analog.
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

  if (user.givenName?.trim()) prefill.firstName = user.givenName.trim()
  if (user.familyName?.trim()) prefill.lastName = user.familyName.trim()
  const honorificPrefixLabel = honorificLabel(user.honorificPrefix, titles)
  if (honorificPrefixLabel) prefill.title = honorificPrefixLabel
  if (primaryPhone?.number) prefill.phone = primaryPhone.number

  if (primaryAddress) {
    if (primaryAddress.streetAddress) {
      prefill.addressLine1 = primaryAddress.streetAddress
    }
    if (primaryAddress.extendedAddress) {
      prefill.addressLine2 = primaryAddress.extendedAddress
    }
    if (primaryAddress.city) prefill.city = primaryAddress.city
    if (primaryAddress.state) prefill.state = primaryAddress.state
    if (primaryAddress.postalCode)
      prefill.postalCode = primaryAddress.postalCode
    if (primaryAddress.country && countries.includes(primaryAddress.country)) {
      prefill.country = primaryAddress.country
    }
  }

  return prefill
}

/** Whether the customer has an address on their profile; when not, the checkout offers to save the one entered. */
export const hasSavedProfileAddress = (user: User): boolean =>
  (user.addresses ?? []).length > 0
