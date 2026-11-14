import { createPayloadRequest, strictObject } from 'payload'
import { defineCLICommand } from 'payload/cli'

import { seed } from '@/endpoints/seed/seed'
import { seedRefusal } from './seed-guard'

/**
 * `pnpm payload seed`: clear the collections the seed owns and load the demo
 * content. The command line is the only way in: whoever can run it already
 * holds the database's credentials. In production it refuses unless the
 * site sets the switch `seed-guard.ts` names. Named by
 * `payload.config.ts`'s `cli` map, by path.
 */
export const seedCommand = defineCLICommand({
  description:
    'Clear the collections and load the demo content. Refuses in production without PRAVAHA_ALLOW_SEED=wipe-and-seed.',
  examples: ['payload seed'],
  input: strictObject({}),
  handler: async ({ getPayload }) => {
    const refusal = seedRefusal(process.env)
    if (refusal) throw new Error(refusal)

    const payload = await getPayload()
    const req = await createPayloadRequest({ payload })
    await seed({ payload, req })
    payload.logger.info('Seed complete.')
    return { result: { seeded: true } }
  },
})
