import { getSafeRedirect } from 'payload/shared'

// Parsers for a variable a site's config and its boot report read
// alike: the raw string in, the option's type out, or `undefined` for a
// value it cannot use, so the plugin keeps its default.

const ZONES = new Set([...Intl.supportedValuesOf('timeZone'), 'UTC'])

/** A comma-separated list, each entry trimmed and the empty ones dropped. */
export const parseEnvList = (raw: string | undefined): string[] =>
  (raw ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)

/** A finite number; a blank or a typo is `undefined`. */
export const parseEnvNumber = (raw: string | undefined): number | undefined => {
  if (raw === undefined || raw.trim() === '') return undefined
  const parsed = Number(raw)
  return Number.isFinite(parsed) ? parsed : undefined
}

/** A positive whole number (hours, minutes, people); zero, a fraction or a typo is `undefined`. */
export const parseEnvCount = (raw: string | undefined): number | undefined => {
  const parsed = parseEnvNumber(raw)
  return parsed !== undefined && Number.isInteger(parsed) && parsed > 0
    ? parsed
    : undefined
}

/** `1`, `on`, `true`, `yes` or `0`, `off`, `false`, `no`, in any case; anything else is `undefined`, as `Boolean('false')` would be `true`. */
export const parseEnvBoolean = (
  raw: string | undefined,
): boolean | undefined => {
  const value = raw?.trim().toLowerCase()
  if (value === undefined) return undefined
  if (['1', 'on', 'true', 'yes'].includes(value)) return true
  if (['0', 'false', 'no', 'off'].includes(value)) return false
  return undefined
}

/** A billed switch, on for the word `true` alone: not a habitual `1` or `yes`. */
export const isExactlyTrue = (value: string | undefined): boolean =>
  value?.trim() === 'true'

/** Returns a zone as this runtime names it, or undefined for one it does not know. */
export const getRuntimezone = (name: string): string | undefined => {
  try {
    return new Intl.DateTimeFormat('en', { timeZone: name }).resolvedOptions()
      .timeZone
  } catch {
    return undefined
  }
}

/**
 * A time zone as this runtime lists it, or `UTC`; a mistyped one is
 * `undefined`. A name the runtime knows by another (`Asia/Kolkata` where
 * its ICU lists `Asia/Calcutta`, `US/Central`, any case) is given as listed,
 * since a zone field's options are that list.
 */
export const parseEnvTimezone = (
  raw: string | undefined,
): string | undefined => {
  const value = raw?.trim()
  if (!value) return undefined
  if (ZONES.has(value)) return value
  const listed = getRuntimezone(value)
  return listed && ZONES.has(listed) ? listed : undefined
}

/**
 * A same-origin path, with its query and hash, as Payload's
 * `getSafeRedirect` keeps one; a path that would leave the site, a blank or
 * a bare `/` is `undefined`.
 */
export const parseEnvRedirectPath = (
  raw: string | undefined,
): string | undefined => {
  const value = raw?.trim()
  if (!value) return undefined
  const path = getSafeRedirect({ fallbackTo: '', redirectTo: value })
  return path === '' || path === '/' ? undefined : path
}
