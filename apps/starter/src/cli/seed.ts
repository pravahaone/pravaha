import { createPayloadRequest, strictObject } from 'payload'
import { defineCLICommand } from 'payload/cli'

import { seed } from '@/seed/seed'
import { getOccupiedDatabaseRefusal, getSeedRefusal } from './seed-guard'

/**
 * The `payload seed` command, which clears the collections the seed owns and
 * loads the demo content. Only the command line runs it, as whoever can run
 * it already holds the database's credentials. Against a database on another
 * machine, in production, or holding accounts the seed did not make, it
 * refuses unless the site sets `PRAVAHA_ALLOW_SEED` (`seed-guard.ts`).
 */
export const seedCommand = defineCLICommand({
  description:
    'Clear the collections and load the demo content. Refuses a remote database, production, or a database with accounts of its own, without PRAVAHA_ALLOW_SEED=wipe-and-seed.',
  examples: ['payload seed'],
  input: strictObject({}),
  handler: async ({ getPayload }) => {
    const refusal = getSeedRefusal(process.env)
    if (refusal) throw new Error(refusal)

    const payload = await getPayload()
    const occupied = await getOccupiedDatabaseRefusal(payload, process.env)
    if (occupied) throw new Error(occupied)
    const req = await createPayloadRequest({ payload })
    await seed({ payload, req })
    payload.logger.info('Seed complete.')
    return { result: { seeded: true } }
  },
})
