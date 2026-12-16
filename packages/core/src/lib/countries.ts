import type { CountryCode } from '@pravahaone/payload-fields/address'

/**
 * The country list and its names in a locale, from
 * `@pravahaone/payload-fields/address`.
 */
export {
  COUNTRY_CODES,
  getCountryLabel,
  getCountryOptions,
  type CountryCode,
} from '@pravahaone/payload-fields/address'

/**
 * Returns the country a new address starts in and a phone number without its
 * `+` code is read in: the site's country (`site.country`), or `US` where it
 * has none.
 */
export const getDefaultCountry = (country?: null | string): CountryCode =>
  (country || 'US') as CountryCode
