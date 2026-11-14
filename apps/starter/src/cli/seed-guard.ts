/**
 * The seed clears every collection before it writes, so it runs only where
 * that is meant. Under `NODE_ENV=production` it refuses unless the
 * site says, in these words, that it means it: the one vetted first
 * load of a new site. The value is a sentence and not `true` so that nobody
 * sets it out of habit and leaves it set.
 */
const SEED_SWITCH = 'PRAVAHA_ALLOW_SEED'
const SEED_SWITCH_VALUE = 'wipe-and-seed'

/** Why the seed may not run in this environment, or null when it may. */
export const seedRefusal = (
  env: Record<string, string | undefined>,
): null | string =>
  env.NODE_ENV === 'production' && env[SEED_SWITCH] !== SEED_SWITCH_VALUE
    ? `The seed clears every collection before it writes. In production it runs only with ${SEED_SWITCH}=${SEED_SWITCH_VALUE}, for the first load of a new site; unset it afterwards.`
    : null
