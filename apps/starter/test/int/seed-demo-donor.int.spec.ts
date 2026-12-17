import { afterAll, describe, expect, it } from 'vitest'

import { createPayloadRequest, getPayload } from 'payload'

import { getAuth } from '@pravahaone/payload-profile/auth'

import configPromise from '@/payload.config'
import { seedDemoDonor } from '@/seed/demo-donor'

const payload = await getPayload({ config: configPromise })

afterAll(async () => {
  await payload.delete({
    collection: 'users',
    overrideAccess: true,
    where: { email: { equals: 'demo-donor@example.com' } },
  })
})

describe("the seed's demo donor", () => {
  it('cannot be signed in to with the password written in the seed', async () => {
    const location = await payload.create({
      collection: 'locations',
      context: { disableSideEffects: true },
      data: {
        active: true,
        name: 'Demo donor location',
        slug: `demo-donor-${Date.now().toString(36)}`,
      },
      overrideAccess: true,
    })
    await seedDemoDonor(
      payload,
      await createPayloadRequest({ payload }),
      location.id,
    )

    const donor = await payload.findOne({
      collection: 'users',
      depth: 0,
      overrideAccess: true,
      where: { email: { equals: 'demo-donor@example.com' } },
    })
    expect(donor).toBeTruthy()
    await expect(
      getAuth(payload).api.signInEmail({
        body: {
          email: 'demo-donor@example.com',
          password: 'seed-fixture-password-not-real',
        },
      }),
    ).rejects.toThrow()
  }, 60_000)
})
