import { isExactlyTrue } from './parsers'
import type { ConfigDescriber } from './report'

const KEY_VAR = 'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'
const CASS_VAR = 'NEXT_PUBLIC_GOOGLE_ADDRESS_USPS_CASS'

/**
 * Returns the public browser key Google's lookup and Address Validation load
 * with, read here so the server says the same as the browser.
 */
export const getGoogleMapsApiKey = (): string | undefined =>
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || undefined

/** Returns whether a US or Puerto Rico address also gets USPS's CASS check. */
export const isUspsCassEnabled = (): boolean =>
  isExactlyTrue(process.env.NEXT_PUBLIC_GOOGLE_ADDRESS_USPS_CASS)

/** Returns whether the address fields offer Google's lookup. */
export const isAddressLookupEnabled = (): boolean =>
  Boolean(getGoogleMapsApiKey())

/** Returns the boot report's entry for the lookup: key set or not, and CASS. */
export const describeAddressLookup: ConfigDescriber = (env) => {
  const key = env[KEY_VAR]?.trim()
  return {
    domain: 'address lookup',
    entries: [
      {
        envVar: KEY_VAR,
        name: 'browser key',
        note: key ? undefined : 'the address fields offer no lookup',
        source: key ? 'env' : 'default',
        value: key ? '(set)' : '(unset)',
      },
      {
        envVar: CASS_VAR,
        name: 'USPS CASS',
        // Billed per check, so only the exact word turns it on
        // (`isExactlyTrue`).
        note: 'on only when set to true',
        source: env[CASS_VAR] === undefined ? 'default' : 'env',
        value: String(isExactlyTrue(env[CASS_VAR])),
      },
    ],
    envPrefix: 'NEXT_PUBLIC_GOOGLE_',
    knownEnvVars: [KEY_VAR, CASS_VAR],
    warnings: [],
  }
}
