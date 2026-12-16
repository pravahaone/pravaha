'use client'

import { getBrowserZone, resolveReaderZone } from '@pravahaone/shared'

import { getRuntimezone } from '../env/parsers'
import { useCurrentUser } from './use-current-user'
import { useHydrated } from './use-hydrated'

/**
 * Returns the zone a signed-in reader's own acts are shown in: the account's,
 * else the browser's once hydrated, else `site` (UTC without one).
 */
export const useReaderZone = (site?: null | string): string => {
  const hydrated = useHydrated()
  const { user } = useCurrentUser()
  return resolveReaderZone({
    account: user?.timezone,
    browser: hydrated ? getBrowserZone() : null,
    site,
  })
}

/** Returns a zone as this runtime names it, an alias as its current name. */
const resolvedZone = (name: string): string => getRuntimezone(name) ?? name

/** Returns the zone's offset at `at`, as `Intl` writes it (`GMT+01:00`). */
const offsetAt = (timeZone: string, at: Date): string =>
  new Intl.DateTimeFormat('en', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find((part) => part.type === 'timeZoneName')?.value ?? ''

/**
 * Returns whether two zone names show the same clock: one name as the runtime
 * resolves each (`Asia/Calcutta`, `Asia/Kolkata`), or the same offsets
 * through the coming year.
 */
export const isSameTimezone = (a: string, b: string): boolean => {
  if (resolvedZone(a) === resolvedZone(b)) return true
  try {
    const now = Date.now()
    return Array.from({ length: 12 }, (_, month) => {
      const at = new Date(now + month * 30 * 24 * 60 * 60 * 1000)
      return offsetAt(a, at) === offsetAt(b, at)
    }).every(Boolean)
  } catch {
    return false
  }
}
