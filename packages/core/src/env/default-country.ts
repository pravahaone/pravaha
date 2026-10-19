import { COUNTRY_CODES, type CountryCode } from '../lib/countries'
import {
  resolveEntry,
  type ConfigDescriber,
  type ConfigEntry,
  type ConfigWarning,
} from './report'

// The site-wide default country: what the address group's `country`
// select pre-fills, what the phone group reads national-format numbers
// against, and where the add-address picker opens. Read from the environment,
// not a CMS global: it has no editorial reason to be in `/admin`, no
// per-locale meaning, and it changes with a deploy, not a click.

const ENV_VAR = 'DEFAULT_COUNTRY'

/** No shared prefix beyond the exact variable name. */
const ENV_PREFIX = ENV_VAR

const FALLBACK: CountryCode = 'US'

const KNOWN_CODES = new Set<string>(COUNTRY_CODES)

// Uppercased before validating: unlike an IANA timezone id, a country code has
// no case convention, and a hand-written `.env` says `us` as often as `US`.
// Checked against the `COUNTRY_CODES` the address field and the add-address
// picker use, so a typo cannot ship an unrecognized default.
const envCountry = (raw: string | undefined): CountryCode | undefined => {
  if (raw === undefined) return undefined

  const value = raw.trim().toUpperCase()

  return value !== '' && KNOWN_CODES.has(value)
    ? (value as CountryCode)
    : undefined
}

/**
 * The effective default country, always a concrete code: every call site needs
 * one (the `country` field's `defaultValue`, `isValidPhoneNumber`), so the
 * fallback is the answer, not a sentinel. Read fresh on each call, which is
 * cheaper than memoizing and testable without a module reset.
 */
export const defaultCountry = (): CountryCode =>
  envCountry(process.env[ENV_VAR]) ?? FALLBACK

/** This domain's contribution to the boot-time effective-config report. */
export const describeDefaultCountry: ConfigDescriber = () => {
  const raw = process.env[ENV_VAR]
  const entries: ConfigEntry[] = []
  const warnings: ConfigWarning[] = []

  const { entry, warning } = resolveEntry<CountryCode>({
    envVar: ENV_VAR,
    fallback: FALLBACK,
    name: 'default country',
    parsed: envCountry(raw),
    raw,
    render: (value) => value,
  })

  entries.push(entry)
  if (warning) warnings.push(warning)

  return {
    domain: 'default country',
    entries,
    envPrefix: ENV_PREFIX,
    knownEnvVars: [ENV_VAR],
    warnings,
  }
}
