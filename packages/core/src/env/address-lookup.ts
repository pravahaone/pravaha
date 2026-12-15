import { isExactlyTrue } from './parsers'
import type { ConfigDescriber } from './report'

const KEY_VAR = 'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'
const CASS_VAR = 'NEXT_PUBLIC_GOOGLE_ADDRESS_USPS_CASS'

/**
 * The browser key Google's lookup and Address Validation load with, which
 * the address fields hand their admin components; a public value, read here
 * so the server says the same as the browser.
 */
export const getGoogleMapsApiKey = (): string | undefined =>
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || undefined

/** Whether a US or Puerto Rico address is also put to USPS's CASS check. */
export const isUspsCassEnabled = (): boolean =>
  isExactlyTrue(process.env.NEXT_PUBLIC_GOOGLE_ADDRESS_USPS_CASS)

/** Whether the address fields offer Google's lookup, as a privacy policy says it. */
export const isAddressLookupEnabled = (): boolean =>
  Boolean(getGoogleMapsApiKey())

/** Google's lookup on the address fields: the key set or not, never the key, and CASS on or off. */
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
        // Billed per check, so only the exact word turns it on (`isExactlyTrue`).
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
