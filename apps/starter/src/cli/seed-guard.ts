import type { Payload } from 'payload'

import { isDatabaseOnThisMachine } from '@pravahaone/core/env'

/**
 * The environment variable that lets the seed clear a database it would
 * otherwise refuse, and the words it must be set to: words, not `true`, so
 * that nobody sets it out of habit.
 */
const SEED_SWITCH = 'PRAVAHA_ALLOW_SEED'
const SEED_SWITCH_VALUE = 'wipe-and-seed'

/** The accounts the seed makes, and deletes again before it makes them. */
export const SEED_ACCOUNTS = [
  'demo-author@example.com',
  'demo-donor@example.com',
] as const

const isSeedSwitchSet = (env: Record<string, string | undefined>): boolean =>
  env[SEED_SWITCH] === SEED_SWITCH_VALUE

/** Returns why the seed may not run in this environment, or null if it may. */
export const getSeedRefusal = (
  env: Record<string, string | undefined>,
): null | string =>
  isSeedSwitchSet(env) ||
  (env.NODE_ENV !== 'production' && isDatabaseOnThisMachine(env.DATABASE_URL))
    ? null
    : `The seed clears every collection before it writes. Against a database on another machine, or in production, it runs only with ${SEED_SWITCH}=${SEED_SWITCH_VALUE}, for the first load of a new site; unset it afterwards.`

/**
 * Returns why the seed may not clear this database, or null when it may: a
 * database that holds an account the seed did not make is a site in use,
 * even on this machine, so it is cleared only with the switch set.
 */
export const getOccupiedDatabaseRefusal = async (
  payload: Payload,
  env: Record<string, string | undefined>,
): Promise<null | string> => {
  if (isSeedSwitchSet(env)) return null
  const { totalDocs } = await payload.count({
    collection: 'users',
    overrideAccess: true,
    trash: true,
    where: { email: { not_in: [...SEED_ACCOUNTS] } },
  })
  return totalDocs === 0
    ? null
    : `This database holds ${totalDocs} account(s) the seed did not make, and the seed clears every collection before it writes. To clear it anyway, set ${SEED_SWITCH}=${SEED_SWITCH_VALUE}, as a developer does once in their own environment file.`
}
