import { getSafeRedirect } from 'payload/shared'

const ZONES = new Set([...Intl.supportedValuesOf('timeZone'), 'UTC'])

/** Returns a comma-separated list's entries, trimmed, empty ones dropped. */
export const parseEnvList = (raw: string | undefined): string[] =>
  (raw ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)

/** Returns a finite number; a blank or a typo gives `undefined`. */
export const parseEnvNumber = (raw: string | undefined): number | undefined => {
  if (raw === undefined || raw.trim() === '') return undefined
  const parsed = Number(raw)
  return Number.isFinite(parsed) ? parsed : undefined
}

/** Returns a positive whole number; zero, a fraction or a typo is undefined. */
export const parseEnvCount = (raw: string | undefined): number | undefined => {
  const parsed = parseEnvNumber(raw)
  return parsed !== undefined && Number.isInteger(parsed) && parsed > 0
    ? parsed
    : undefined
}

/**
 * Returns `true` for `1`, `on`, `true`, `yes` and `false` for `0`, `off`,
 * `false`, `no`, in any case; else `undefined` (`Boolean('false')` is true).
 */
export const parseEnvBoolean = (
  raw: string | undefined,
): boolean | undefined => {
  const value = raw?.trim().toLowerCase()
  if (value === undefined) return undefined
  if (['1', 'on', 'true', 'yes'].includes(value)) return true
  if (['0', 'false', 'no', 'off'].includes(value)) return false
  return undefined
}

/** Returns whether a billed switch is on: for the word `true` alone. */
export const isExactlyTrue = (value: string | undefined): boolean =>
  value?.trim() === 'true'

/** Returns a zone as this runtime names it, or undefined if unknown. */
export const getRuntimezone = (name: string): string | undefined => {
  try {
    return new Intl.DateTimeFormat('en', { timeZone: name }).resolvedOptions()
      .timeZone
  } catch {
    return undefined
  }
}

/**
 * Returns a time zone as this runtime lists it, or `UTC`; a mistyped one is
 * `undefined`. Another name for a listed zone (`Asia/Kolkata`, any case) is
 * given as listed, since a zone field's options are that list.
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
 * Returns a same-origin path with its query and hash, as Payload's
 * `getSafeRedirect` keeps one; else, or for a bare `/`, `undefined`.
 */
export const parseEnvRedirectPath = (
  raw: string | undefined,
): string | undefined => {
  const value = raw?.trim()
  if (!value) return undefined
  const path = getSafeRedirect({ fallbackTo: '', redirectTo: value })
  return path === '' || path === '/' ? undefined : path
}
